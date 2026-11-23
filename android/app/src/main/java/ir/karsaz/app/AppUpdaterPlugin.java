package ir.karsaz.app;

import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * نصب به‌روزرسانی از داخل خود اپ — دانلود APK از سرور دفتر و اجرای نصب‌کنندهٔ اندروید
 * (هم‌تراز با درخواست «وقتی نسخهٔ جدید تولید می‌شود، از خود اپلیکیشن بشود نصب کرد»).
 *
 * جریان: جاوااسکریپت url نسخهٔ فعال را می‌دهد → فایل در cache/apk_updates دانلود
 * می‌شود (رویداد progress با درصد) → با FileProvider و Intent ACTION_VIEW نصب‌کنندهٔ
 * سیستم باز می‌شود. اگر مجوز «نصب برنامه‌های ناشناس» داده نشده باشد، call با کد
 * install-permission رد می‌شود تا جاوااسکریپت صفحهٔ تنظیمات را باز کند.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    /** پوشهٔ دانلود در cache اپ — با cache-path نام apk_updates در file_paths.xml هم‌خوان */
    private static final String APK_DIR = "apk_updates";
    private static final String APK_NAME = "karsaz-update.apk";
    private static final String APK_PART = "karsaz-update.part";
    private static final String APK_MIME = "application/vnd.android.package-archive";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    /** جلوگیری از دو دانلود هم‌زمان — لغو دانلود جاری با فراخوانی دوباره */
    private final AtomicBoolean downloading = new AtomicBoolean(false);

    /** آیا اپ اجازهٔ نصب بستهٔ ناشناس دارد (اندروید ۸+)؟ */
    @PluginMethod
    public void canInstall(PluginCall call) {
        boolean can;
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            can = getContext().getPackageManager().canRequestPackageInstalls();
        } else {
            can = true; // پیش از اندروید ۸ مجوز مانیفست کافی است
        }
        JSObject res = new JSObject();
        res.put("can", can);
        call.resolve(res);
    }

    /** باز کردن صفحهٔ «نصب برنامه‌های ناشناس» برای همین اپ */
    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        try {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                Intent intent = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("بازکردن تنظیمات مجوز نصب ناموفق بود", error);
        }
    }

    /**
     * دانلود APK و باز کردن نصب‌کنندهٔ سیستم. رویدادهای progress:
     * {phase: "download"|"install", percent, received, total}
     */
    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("http")) {
            call.reject("آدرس دانلود نامعتبر است");
            return;
        }
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            call.reject("install-permission");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("دانلود دیگری در جریان است");
            return;
        }
        executor.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), APK_DIR);
                if (!dir.exists()) dir.mkdirs();
                File apk = new File(dir, APK_NAME);
                File part = new File(dir, APK_PART);

                long received = 0L;
                HttpURLConnection conn = null;
                try {
                    conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setInstanceFollowRedirects(true);
                    conn.connect();
                    int status = conn.getResponseCode();
                    if (status < 200 || status >= 300) {
                        throw new IOException("پاسخ سرور: " + status);
                    }
                    long total = Math.max(0L, conn.getContentLengthLong());

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(part)) {
                        byte[] buf = new byte[16384];
                        int n;
                        int lastPercent = -1;
                        while ((n = in.read(buf)) != -1) {
                            out.write(buf, 0, n);
                            received += n;
                            if (total > 0) {
                                int percent = (int) Math.min(100L, received * 100L / total);
                                if (percent != lastPercent) {
                                    lastPercent = percent;
                                    emitProgress("download", percent, received, total);
                                }
                            }
                        }
                        out.flush();
                    }
                    if (total > 0 && received < total) {
                        throw new IOException("دانلود ناقص شد (" + received + " از " + total + ")");
                    }
                    // جای‌گذاری فایل نهایی پس از دانلود کامل
                    if (apk.exists()) apk.delete();
                    if (!part.renameTo(apk)) throw new IOException("جابه‌جایی فایل دانلودشده ناموفق بود");
                } finally {
                    if (conn != null) conn.disconnect();
                }

                // باز کردن نصب‌کنندهٔ اندروید با FileProvider
                emitProgress("install", 100, received, received);
                Uri uri = FileProvider.getUriForFile(
                        getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, APK_MIME);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getContext().startActivity(intent);
                call.resolve();
            } catch (Exception error) {
                call.reject("دانلود یا اجرای نصب ناموفق بود: " + error.getMessage(), error);
            } finally {
                downloading.set(false);
            }
        });
    }

    private void emitProgress(String phase, int percent, long received, long total) {
        JSObject data = new JSObject();
        data.put("phase", phase);
        data.put("percent", percent);
        data.put("received", received);
        data.put("total", total);
        notifyListeners("progress", data);
    }
}
