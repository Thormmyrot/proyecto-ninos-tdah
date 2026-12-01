package ec.gob.neuroaventura.docente;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;

public class MainActivity extends BridgeActivity {
  private TeacherSyncServer syncServer;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    syncServer = new TeacherSyncServer(getApplicationContext());
    syncServer.setOnEnvelopeCallback(() -> {
      if (this.bridge != null && this.bridge.getWebView() != null) {
        this.bridge.getWebView().post(() ->
          this.bridge.getWebView().evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('neuroaventura:sync-received'));",
            null
          )
        );
      }
    });
    syncServer.start();

    if (this.bridge != null && this.bridge.getWebView() != null) {
      WebView webView = this.bridge.getWebView();
      webView.addJavascriptInterface(new TeacherServerBridge(), "NeuroTeacherServer");
    }
  }

  @Override
  public void onDestroy() {
    if (syncServer != null) {
      syncServer.stop();
    }
    super.onDestroy();
  }

  private class TeacherServerBridge {
    @JavascriptInterface
    public String getServerStatus() {
      return syncServer != null ? syncServer.getStatusJson().toString() : "{}";
    }

    @JavascriptInterface
    public String drainInbox() {
      return syncServer != null ? syncServer.drainInbox().toString() : "[]";
    }

    @JavascriptInterface
    public void updateMetadata(String teacherName, String institutionName) {
      if (syncServer != null) {
        syncServer.updateMetadata(teacherName, institutionName);
      }
    }

    @JavascriptInterface
    public boolean saveAndShareFile(String fileName, String base64Data, String mimeType) {
      try {
        File exportDir = new File(getCacheDir(), "reports");
        if (!exportDir.exists()) exportDir.mkdirs();
        File outFile = new File(exportDir, fileName);
        byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
          fos.write(bytes);
        }
        Uri contentUri = FileProvider.getUriForFile(
          MainActivity.this,
          getPackageName() + ".fileprovider",
          outFile
        );
        Intent shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.setType(mimeType != null ? mimeType : "application/pdf");
        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(() -> startActivity(Intent.createChooser(shareIntent, "Guardar o compartir reporte")));
        return true;
      } catch (Exception e) {
        return false;
      }
    }
  }
}
