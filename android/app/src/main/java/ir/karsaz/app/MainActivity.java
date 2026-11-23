package ir.karsaz.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // ثبت پلاگین‌های محلی پیش از ساخت Bridge
        registerPlugin(SmsGatewayPlugin.class);
        registerPlugin(TemplateFilePlugin.class);
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
