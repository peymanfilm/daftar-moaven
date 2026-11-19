package ir.karsaz.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // ثبت پلاگین محلی درگاه پیامک پیش از ساخت Bridge
        registerPlugin(SmsGatewayPlugin.class);
        registerPlugin(TemplateFilePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
