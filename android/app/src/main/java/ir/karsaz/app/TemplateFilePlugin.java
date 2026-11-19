package ir.karsaz.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;

@CapacitorPlugin(name = "TemplateFile")
public class TemplateFilePlugin extends Plugin {
    private static final String MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        String data = call.getString("data");
        if (name == null || !name.matches("assignment-(note|council|memo|verbal)-v1\\.xlsx") || data == null || data.length() > 2_800_000) {
            call.reject("نام یا محتوای قالب معتبر نیست");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(MIME_TYPE);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "onFileSelected");
    }

    @ActivityCallback
    private void onFileSelected(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("ذخیره قالب لغو شد");
            return;
        }
        Uri uri = result.getData().getData();
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
            if (output == null) throw new IllegalStateException("فایل انتخاب‌شده قابل نوشتن نیست");
            output.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
            output.flush();
            call.resolve();
        } catch (Exception error) {
            call.reject("ذخیره قالب ناموفق بود", error);
        }
    }
}
