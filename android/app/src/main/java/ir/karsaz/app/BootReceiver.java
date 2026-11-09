package ir.karsaz.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.content.ContextCompat;

/**
 * راه‌اندازی مجدد خودکار درگاه پیامک:
 *  • بعد از ریبوت گوشی (BOOT_COMPLETED)
 *  • بعد از به‌روزرسانی خود برنامه (MY_PACKAGE_REPLACED)
 * تا فعال‌سازی یک‌ضربه‌ای کاربر همیشه برقرار بماند و پیامکی در صف نماند.
 */
public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            return;
        }
        SharedPreferences p = context.getSharedPreferences("sms_gateway", Context.MODE_PRIVATE);
        boolean configured = p.getBoolean("enabled", false)
                && p.getString("serverUrl", null) != null
                && p.getString("token", null) != null;
        if (configured) {
            ContextCompat.startForegroundService(
                    context, new Intent(context, SmsGatewayService.class));
        }
    }
}
