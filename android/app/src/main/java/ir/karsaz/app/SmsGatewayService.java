package ir.karsaz.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.telephony.SmsManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * سرویس پیش‌زمینهٔ «درگاه پیامک» — قلب ارسال پیامک با سیم‌کارت گوشی شخصی.
 *
 * کارکرد: هر ۱۵ ثانیه صف پیامک سامانه را از سرور برمی‌دارد
 * (GET /api/sms/device/pending با توکن دستگاه)، هر پیام را با SmsManager
 * همان گوشی می‌فرستد و نتیجهٔ واقعی اندروید را به سرور گزارش می‌دهد
 * (POST /api/sms/device/report). هیچ موفقیتی جعل نمی‌شود؛ اگر اندروید
 * نتیجه نداد، صادقانه «گزارش دریافت نشد» ثبت می‌شود.
 *
 * سرویس پیش‌زمینهٔspecialUse است تا محدودیت ۶ ساعتهٔ dataSync در اندروید ۱۵
 * آن را وسط کار نکشد؛ بعد از ریبوت و بعد از به‌روزرسانی برنامه هم با
 * BootReceiver دوباره راه می‌افتد.
 */
public class SmsGatewayService extends Service {

    /** اکشن داخلی نتیجهٔ ارسال SMS — گیرندهٔ آن در همین سرویس ثبت می‌شود */
    public static final String ACTION_SENT = "ir.karsaz.app.SMS_GATEWAY_SENT";

    private static final String PREFS = "sms_gateway";
    private static final String KEY_SERVER = "serverUrl";
    private static final String KEY_TOKEN = "token";
    private static final String KEY_ENABLED = "enabled";

    private static final String CHANNEL_ID = "karsaz-sms-gateway";
    private static final int NOTIF_ID = 4210;

    /** فاصلهٔ عادی بررسی صف — پیامک‌ها معمولاً چند ثانیه بعد از ثبت برداشته می‌شوند */
    private static final long POLL_MS = 15_000L;
    /** حداکثر فاصله در خطای شبکه (backoff نمایی) */
    private static final long MAX_BACKOFF_MS = 5 * 60_000L;
    /** حداکثر انتظار برای نتیجهٔ اندروید پس از فراخوانی SmsManager */
    private static final long SEND_WAIT_MS = 90_000L;

    // ---- وضعیت زنده برای نمایش در رابط برنامه (خوانده‌شونده از پلاگین) ----
    private static volatile boolean alive = false;
    private static volatile long lastPollAt = 0L;
    private static volatile int sentOkCount = 0;
    private static volatile int sentFailedCount = 0;
    private static volatile String lastError = null;

    /** آیا سرویس در حال اجراست؟ (برای نمایش وضعیت در UI) */
    public static boolean isAlive() {
        return alive;
    }

    public static int sentOk() {
        return sentOkCount;
    }

    public static int sentFailed() {
        return sentFailedCount;
    }

    public static long lastPollAt() {
        return lastPollAt;
    }

    public static String lastError() {
        return lastError;
    }

    // ---- ردیابی نتیجهٔ هر پیام (بین اجرای SmsManager و رسیدن broadcast) ----
    private final Object sendLock = new Object();
    private final Object workerLock = new Object();
    private Thread worker;
    private final Map<String, Integer> expectedParts = new HashMap<>();
    private final Map<String, Integer> receivedParts = new HashMap<>();
    private final Map<String, Integer> errorParts = new HashMap<>();
    private final Map<String, String> partErrors = new HashMap<>();
    private final Map<String, Boolean> finished = new LinkedHashMap<>();
    /** گزارشی که ارسالش به سرور شکست خورد — در تیک بعدی دوباره تلاش می‌شود */
    private JSONObject pendingReport = null;

    /** گیرندهٔ نتیجهٔ ارسال — از سیم‌کارت/اندروید می‌آید (RECEIVER_EXPORTED لازم است) */
    private final BroadcastReceiver sentReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (!ACTION_SENT.equals(intent.getAction())) return;
            String id = intent.getStringExtra("msgId");
            if (id == null) return;
            int rc = getResultCode();
            synchronized (sendLock) {
                Integer exp = expectedParts.get(id);
                if (exp == null) return; // پیام قبلاً نتیجه‌گذاری و پاکسازی شده
                receivedParts.put(id, receivedParts.getOrDefault(id, 0) + 1);
                if (rc != android.app.Activity.RESULT_OK) {
                    errorParts.put(id, errorParts.getOrDefault(id, 0) + 1);
                    partErrors.put(id, describeResult(rc, intent));
                }
                if (receivedParts.getOrDefault(id, 0) >= exp) {
                    boolean ok = errorParts.getOrDefault(id, 0) == 0;
                    finished.put(id, ok);
                    if (!ok) lastError = partErrors.get(id);
                }
            }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        alive = true;
        IntentFilter filter = new IntentFilter(ACTION_SENT);
        // broadcast ارسال از سمت سیستم می‌آید → RECEIVER_EXPORTED طبق مستندات اندروید ۱۳+
        ContextCompat.registerReceiver(this, sentReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences p = prefs();
        String server = p.getString(KEY_SERVER, null);
        String token = p.getString(KEY_TOKEN, null);
        startForegroundCompat(buildNotification());
        if (!p.getBoolean(KEY_ENABLED, false) || server == null || token == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (worker == null || !worker.isAlive()) {
            synchronized (workerLock) {
                if (worker == null || !worker.isAlive()) {
                    worker = new Thread(this::loop, "karsaz-sms-gateway");
                    worker.start();
                }
            }
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        alive = false;
        try {
            unregisterReceiver(sentReceiver);
        } catch (Exception ignored) {
            // گیرنده ثبت نشده بود
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ------------------------------------------------------------------
    // حلقهٔ اصلی — برداشتن صف، ارسال، گزارش
    // ------------------------------------------------------------------

    private void loop() {
        long backoff = POLL_MS;
        PowerManager.WakeLock wl = ((PowerManager) getSystemService(POWER_SERVICE))
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "karsaz:sms-gateway");
        wl.setReferenceCounted(false);

        while (alive) {
            SharedPreferences p = prefs();
            String server = p.getString(KEY_SERVER, null);
            String token = p.getString(KEY_TOKEN, null);
            if (!p.getBoolean(KEY_ENABLED, false) || server == null || token == null) {
                stopSelf();
                return;
            }
            wl.acquire(180_000L);
            boolean netOk = false;
            try {
                // ۱) اگر گزارش دور قبل نرسیده بود، اول آن را می‌فرستیم
                flushPendingReport(server, token);
                // ۲) برداشتن صف و ارسال
                int claimed = pollOnce(server, token);
                netOk = true;
                if (claimed > 0) continue; // صف بیشتری هست — بدون انتظار ادامه بده
            } catch (Exception e) {
                lastError = safeMsg(e);
            } finally {
                try {
                    wl.release();
                } catch (Exception ignored) {
                    // قفل آزاد نشده بود
                }
            }
            sleep(backoff);
            // فقط خطای شبکه/سرور backoff نمایی می‌گیرد؛ خطای ارسال پیامک تأثیری ندارد
            backoff = netOk ? POLL_MS : Math.min(backoff * 2, MAX_BACKOFF_MS);
        }
    }

    private void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** یک دور: برداشتن پیامک‌های در صف + ارسال با سیم‌کارت + گزارش نتیجه */
    private int pollOnce(String server, String token) throws Exception {
        JSONObject res = httpJson(joinUrl(server, "/api/sms/device/pending?limit=10"), "GET", token, null);
        lastError = null; // ارتباط با سرور برقرار شد — خطای قدیمی پاک می‌شود
        JSONObject data = res.optJSONObject("data");
        JSONArray messages = data == null ? null : data.optJSONArray("messages");
        lastPollAt = System.currentTimeMillis();
        if (messages == null || messages.length() == 0) return 0;

        List<String> ids = new ArrayList<>();
        for (int i = 0; i < messages.length(); i++) {
            JSONObject m = messages.getJSONObject(i);
            String id = m.optString("id", null);
            String phone = m.optString("phone", null);
            String body = m.optString("message", null);
            if (id == null || phone == null || body == null) continue;
            sendSms(id, phone, body);
            ids.add(id);
        }
        if (ids.isEmpty()) return 0;

        // انتظار برای نتیجهٔ واقعی اندروید (تا ۹۰ ثانیه)
        waitForResults(ids);

        JSONArray results = new JSONArray();
        synchronized (sendLock) {
            for (String id : ids) {
                Boolean ok = finished.remove(id);
                JSONObject r = new JSONObject();
                r.put("id", id);
                if (ok == null) {
                    r.put("ok", false);
                    r.put("error", "گزارش ارسال از اندروید دریافت نشد");
                    sentFailedCount++;
                } else if (ok) {
                    r.put("ok", true);
                    sentOkCount++;
                } else {
                    r.put("ok", false);
                    String err = partErrors.remove(id);
                    r.put("error", err == null ? "ارسال در دستگاه ناموفق بود" : err);
                    sentFailedCount++;
                }
                expectedParts.remove(id);
                receivedParts.remove(id);
                errorParts.remove(id);
                results.put(r);
            }
        }

        JSONObject report = new JSONObject();
        report.put("results", results);
        if (!postReport(server, token, report)) {
            pendingReport = report; // دور بعد دوباره تلاش می‌شود
        }
        return ids.size();
    }

    /** تلاش دوباره برای گزارشی که ارسال نشد — تا پیام‌ها سرگردان نمانند */
    private void flushPendingReport(String server, String token) {
        JSONObject rep = pendingReport;
        if (rep == null) return;
        if (postReport(server, token, rep)) {
            pendingReport = null;
        }
    }

    private boolean postReport(String server, String token, JSONObject report) {
        try {
            httpJson(joinUrl(server, "/api/sms/device/report"), "POST", token, report);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // ------------------------------------------------------------------
    // ارسال با سیم‌کارت
    // ------------------------------------------------------------------

    private void sendSms(String id, String phone, String body) {
        SmsManager sm = smsManager();
        int parts = 1;
        try {
            parts = Math.max(1, sm.divideMessage(body).size());
        } catch (Exception ignored) {
            // پیام خالی/نامعتبر — در ارسال خطا می‌گیرد و صادقانه گزارش می‌شود
        }
        synchronized (sendLock) {
            expectedParts.put(id, parts);
            receivedParts.put(id, 0);
            errorParts.put(id, 0);
        }

        Intent sent = new Intent(ACTION_SENT);
        sent.setPackage(getPackageName());
        sent.putExtra("msgId", id);
        PendingIntent pi = PendingIntent.getBroadcast(this, id.hashCode(), sent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        try {
            if (parts <= 1) {
                sm.sendTextMessage(phone, null, body, pi, null);
            } else {
                ArrayList<String> chunks = sm.divideMessage(body);
                ArrayList<PendingIntent> pis = new ArrayList<>();
                for (int i = 0; i < chunks.size(); i++) pis.add(pi);
                sm.sendMultipartTextMessage(phone, null, chunks, pis, null);
            }
        } catch (Exception e) {
            synchronized (sendLock) {
                finished.put(id, false);
                partErrors.put(id, "ارسال انجام نشد: " + safeMsg(e));
            }
        }
    }

    @SuppressWarnings("deprecation")
    private SmsManager smsManager() {
        if (Build.VERSION.SDK_INT >= 31) {
            SmsManager sm = getSystemService(SmsManager.class);
            if (sm != null) return sm;
        }
        return SmsManager.getDefault();
    }

    private void waitForResults(List<String> ids) {
        long deadline = System.currentTimeMillis() + SEND_WAIT_MS;
        while (System.currentTimeMillis() < deadline) {
            synchronized (sendLock) {
                boolean all = true;
                for (String id : ids) {
                    if (!finished.containsKey(id)) {
                        all = false;
                        break;
                    }
                }
                if (all) return;
            }
            sleep(400L);
        }
    }

    private String describeResult(int rc, Intent intent) {
        switch (rc) {
            case SmsManager.RESULT_ERROR_GENERIC_FAILURE: {
                int code = intent.getIntExtra("errorCode", -1);
                return "ارسال ناموفق — خطای شبکهٔ موبایل" + (code != -1 ? " (کد " + code + ")" : "");
            }
            case SmsManager.RESULT_ERROR_NO_SERVICE:
                return "ارسال ناموفق — سرویس شبکهٔ موبایل در دسترس نیست";
            case SmsManager.RESULT_ERROR_NULL_PDU:
                return "ارسال ناموفق — خطای PDU";
            case SmsManager.RESULT_ERROR_RADIO_OFF:
                return "ارسال ناموفق — رادیو موبایل خاموش است";
            default:
                return "ارسال ناموفق — کد " + rc;
        }
    }

    // ------------------------------------------------------------------
    // اعلان پیش‌زمینه
    // ------------------------------------------------------------------

    private Notification buildNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "درگاه پیامک",
                    NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("نشان فعال بودن ارسال پیامک سامانه با سیم‌کارت این گوشی");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pi = open != null
                ? PendingIntent.getActivity(this, 1, open,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
                : null;
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_karsaz)
                .setContentTitle("درگاه پیامک کارساز فعال است")
                .setContentText("پیامک‌های سامانه با سیم‌کارت این گوشی ارسال می‌شود")
                .setOngoing(true)
                .setContentIntent(pi)
                .build();
    }

    private void startForegroundCompat(Notification n) {
        if (Build.VERSION.SDK_INT >= 34) {
            // اندروید ۱۴+: نوع specialUse — بدون محدودیت زمانی (برخلاف dataSync)
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    // ------------------------------------------------------------------
    // HTTP و ابزار
    // ------------------------------------------------------------------

    private static String joinUrl(String base, String path) {
        return base.replaceAll("/+$", "") + path;
    }

    private String safeMsg(Throwable t) {
        String m = t.getMessage();
        return m == null || m.trim().isEmpty() ? t.getClass().getSimpleName() : m;
    }

    /**
     * یک درخواست JSON به سرور — پاسخ استاندارد {ok, data} تجزیه می‌شود.
     * در خطای HTTP (۴xx/۵xx) استثنا با متن خطای فارسی سرور پرتاب می‌شود.
     */
    private JSONObject httpJson(String urlStr, String method, String token, JSONObject body) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setConnectTimeout(15_000);
            conn.setReadTimeout(25_000);
            conn.setRequestMethod(method);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Accept", "application/json");
            if (body != null) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] out = body.toString().getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(out.length);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(out);
                }
            }
            int code = conn.getResponseCode();
            InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }
            if (code >= 400) {
                throw new IllegalStateException("پاسخ سرور " + code + " — " + excerpt(sb.toString()));
            }
            return new JSONObject(sb.length() > 0 ? sb.toString() : "{}");
        } finally {
            conn.disconnect();
        }
    }

    private static String excerpt(String s) {
        return s.length() > 180 ? s.substring(0, 180) : s;
    }
}
