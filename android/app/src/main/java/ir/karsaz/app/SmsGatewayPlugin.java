package ir.karsaz.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/**
 * پل جاوااسکریپت ↔ سرویس درگاه پیامک.
 *
 * با نصب APK، کاربر فقط یک بار از صفحهٔ تنظیمات «فعال‌سازی روی این گوشی» را
 * لمس می‌کند؛ این پلاگین توکن دستگاه را از پاسخ سرور می‌گیرد، در
 * SharedPreferences ذخیره می‌کند و سرویس پیش‌زمینه را راه می‌اندازد —
 * بدون Termux، بدون اسکریپت، بدون هیچ تنظیم دستی.
 *
 * مجوز SEND_SMS با @Permission ثبت شده تا checkPermissions/requestPermissions
 * به‌صورت خودکار از سمت جاوااسکریپت در دسترس باشند.
 */
@CapacitorPlugin(name = "SmsGateway", permissions = {
    @Permission(strings = { Manifest.permission.SEND_SMS }, alias = "sms")
})
public class SmsGatewayPlugin extends Plugin {

    /** پیکربندی درگاه — همان فایلی که سرویس و BootReceiver می‌خوانند */
    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("sms_gateway", Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String serverUrl = call.getString("serverUrl");
        String token = call.getString("token");
        if (serverUrl == null || serverUrl.trim().isEmpty() || token == null || token.trim().isEmpty()) {
            call.reject("serverUrl و token الزامی است");
            return;
        }
        prefs().edit()
                .putString("serverUrl", serverUrl.trim().replaceAll("/+$", ""))
                .putString("token", token.trim())
                .putBoolean("enabled", true)
                .apply();
        ContextCompat.startForegroundService(
                getContext(), new Intent(getContext(), SmsGatewayService.class));
        call.resolve(status());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        boolean clear = Boolean.TRUE.equals(call.getBoolean("clear"));
        if (clear) {
            prefs().edit().clear().apply();
        } else {
            prefs().edit().putBoolean("enabled", false).apply();
        }
        getContext().stopService(new Intent(getContext(), SmsGatewayService.class));
        call.resolve(status());
    }

    /**
     * اطمینان از روشن بودن سرویس — اگر پیکربندی ذخیره شده باشد و سرویس
     * نمرده باشد کاری نمی‌کند؛ در غیر این صورت دوباره راه می‌اندازد.
     * در شروع برنامه و پس از resume فراخوانی می‌شود (خودترمیم).
     */
    @PluginMethod
    public void ensureStarted(PluginCall call) {
        SharedPreferences p = prefs();
        boolean configured = p.getBoolean("enabled", false)
                && p.getString("serverUrl", null) != null
                && p.getString("token", null) != null;
        if (configured && !SmsGatewayService.isAlive()) {
            ContextCompat.startForegroundService(
                    getContext(), new Intent(getContext(), SmsGatewayService.class));
        }
        call.resolve(status());
    }

    @PluginMethod
    public void isRunning(PluginCall call) {
        call.resolve(status());
    }

    private JSObject status() {
        SharedPreferences p = prefs();
        boolean configured = p.getBoolean("enabled", false) && p.getString("serverUrl", null) != null;
        JSObject o = new JSObject();
        o.put("running", SmsGatewayService.isAlive());
        o.put("configured", configured);
        o.put("serverUrl", p.getString("serverUrl", null));
        o.put("sentOk", SmsGatewayService.sentOk());
        o.put("sentFailed", SmsGatewayService.sentFailed());
        o.put("lastPollAt", SmsGatewayService.lastPollAt());
        return o;
    }
}
