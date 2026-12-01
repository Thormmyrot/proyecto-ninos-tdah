package ec.gob.neuroaventura.estudiante;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.DhcpInfo;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.RouteInfo;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends BridgeActivity {

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    if (this.bridge != null && this.bridge.getWebView() != null) {
      WebView webView = this.bridge.getWebView();
      webView.addJavascriptInterface(new Object() {
        @JavascriptInterface
        public void exitApp() {
          runOnUiThread(() -> finish());
        }
      }, "NeuroAndroidBridge");

      webView.addJavascriptInterface(new LanSyncBridge(getApplicationContext()), "NeuroLanSync");
    }

    getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
      @Override
      public void handleOnBackPressed() {
        if (bridge != null && bridge.getWebView() != null) {
          bridge.getWebView().post(() ->
            bridge.getWebView().evaluateJavascript(
              "(function(){ if (window.__neuroHandleAndroidBack) { window.__neuroHandleAndroidBack(); } else { window.dispatchEvent(new CustomEvent('neuroaventura:android-back')); } })();",
              null
            )
          );
        }
      }
    });
  }

  private static class LanSyncBridge {
    private static final int UDP_DISCOVERY_PORT = 4215;
    private final Context appContext;

    LanSyncBridge(Context context) {
      this.appContext = context.getApplicationContext();
    }

    @JavascriptInterface
    public String getJson(String urlString, int timeoutMs) {
      return executeHttp("GET", urlString, null, Math.max(500, timeoutMs));
    }

    @JavascriptInterface
    public String postJson(String urlString, String jsonPayload, int timeoutMs) {
      return executeHttp("POST", urlString, jsonPayload != null ? jsonPayload : "{}", Math.max(1500, timeoutMs));
    }

    @JavascriptInterface
    public String discoverTeacher(int port, int timeoutMs, String savedIp) {
      JSONObject out = new JSONObject();
      try {
        out.put("found", false);
        Set<String> candidates = new LinkedHashSet<>();
        if (savedIp != null && !savedIp.trim().isEmpty()) {
          candidates.add(savedIp.trim());
        }

        String gatewayIp = resolveWifiGatewayIp();
        if (gatewayIp != null && !gatewayIp.isEmpty()) {
          candidates.add(gatewayIp);
        }
        candidates.add("192.168.43.1");
        candidates.add("192.168.137.1");
        candidates.add("172.20.10.1");

        // 1) Probar candidatos directos (Hotspot Gateway + IP guardada)
        for (String ip : candidates) {
          JSONObject ping = tryPing(ip, port, Math.min(900, Math.max(450, timeoutMs / 2)));
          if (ping != null) {
            ping.put("method", ip.equals(gatewayIp) ? "WIFI_HOTSPOT_GATEWAY" : "DIRECT_IP");
            return ping.toString();
          }
        }

        // 2) Sonda UDP Broadcast (funciona tanto en Hotspot como en Wi-Fi escolar con router)
        List<String> udpIps = probeUdpBroadcast(Math.max(800, timeoutMs));
        for (String ip : udpIps) {
          JSONObject ping = tryPing(ip, port, 900);
          if (ping != null) {
            ping.put("method", "UDP_DISCOVERY");
            return ping.toString();
          }
        }
      } catch (Exception e) {
        try {
          out.put("error", e.getMessage());
        } catch (Exception ignored) {}
      }
      return out.toString();
    }

    private JSONObject tryPing(String ip, int port, int timeoutMs) {
      try {
        String baseUrl = "http://" + ip + ":" + port;
        String raw = executeHttp("GET", baseUrl + "/api/ping", null, timeoutMs);
        JSONObject resp = new JSONObject(raw);
        if (resp.optBoolean("ok", false)) {
          JSONObject body = resp.optJSONObject("body");
          if (body != null && "neuroaventura-docente".equals(body.optString("service"))) {
            JSONObject found = new JSONObject();
            found.put("found", true);
            found.put("ip", ip);
            found.put("port", port);
            found.put("baseUrl", baseUrl);
            found.put("teacherName", body.optString("teacherName", "Docente"));
            found.put("institutionName", body.optString("institutionName", ""));
            return found;
          }
        }
      } catch (Exception ignored) {}
      return null;
    }

    private String resolveWifiGatewayIp() {
      try {
        ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm != null) {
          Network activeNet = cm.getActiveNetwork();
          if (activeNet != null) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(activeNet);
            if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
              LinkProperties lp = cm.getLinkProperties(activeNet);
              if (lp != null) {
                for (RouteInfo route : lp.getRoutes()) {
                  if (route.isDefaultRoute() && route.getGateway() instanceof Inet4Address) {
                    String host = route.getGateway().getHostAddress();
                    if (host != null && !"0.0.0.0".equals(host)) {
                      return host;
                    }
                  }
                }
              }
            }
          }
        }
      } catch (Exception ignored) {}

      try {
        WifiManager wm = (WifiManager) appContext.getSystemService(Context.WIFI_SERVICE);
        if (wm != null) {
          DhcpInfo dhcp = wm.getDhcpInfo();
          if (dhcp != null && dhcp.gateway != 0) {
            int gw = dhcp.gateway;
            return (gw & 0xFF) + "." + ((gw >> 8) & 0xFF) + "." + ((gw >> 16) & 0xFF) + "." + ((gw >> 24) & 0xFF);
          }
        }
      } catch (Exception ignored) {}
      return null;
    }

    private List<String> probeUdpBroadcast(int timeoutMs) {
      List<String> discovered = new ArrayList<>();
      WifiManager.MulticastLock lock = null;
      DatagramSocket socket = null;
      try {
        WifiManager wm = (WifiManager) appContext.getSystemService(Context.WIFI_SERVICE);
        if (wm != null) {
          lock = wm.createMulticastLock("neuroaventura_discovery");
          lock.setReferenceCounted(false);
          lock.acquire();
        }
        socket = new DatagramSocket();
        socket.setBroadcast(true);
        socket.setSoTimeout(timeoutMs);

        byte[] probe = "NEURO_DOCENTE_DISCOVER".getBytes(StandardCharsets.UTF_8);
        socket.send(new DatagramPacket(probe, probe.length, InetAddress.getByName("255.255.255.255"), UDP_DISCOVERY_PORT));

        byte[] buf = new byte[2048];
        DatagramPacket packet = new DatagramPacket(buf, buf.length);
        socket.receive(packet);
        String msg = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8);
        JSONObject json = new JSONObject(msg);
        if ("neuroaventura-docente".equals(json.optString("service"))) {
          String senderIp = packet.getAddress() != null ? packet.getAddress().getHostAddress() : null;
          if (senderIp != null && !senderIp.isEmpty()) discovered.add(senderIp);
          JSONArray ips = json.optJSONArray("ips");
          if (ips != null) {
            for (int i = 0; i < ips.length(); i++) {
              String candidate = ips.optString(i, "");
              if (!candidate.isEmpty() && !discovered.contains(candidate)) {
                discovered.add(candidate);
              }
            }
          }
        }
      } catch (Exception ignored) {
      } finally {
        if (socket != null) {
          try { socket.close(); } catch (Exception ignored) {}
        }
        if (lock != null && lock.isHeld()) {
          try { lock.release(); } catch (Exception ignored) {}
        }
      }
      return discovered;
    }

    private String executeHttp(String method, String urlString, String jsonPayload, int timeoutMs) {
      JSONObject result = new JSONObject();
      HttpURLConnection conn = null;
      try {
        URL url = new URL(urlString);
        conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(timeoutMs);
        conn.setReadTimeout(timeoutMs);
        conn.setRequestProperty("Accept", "application/json");
        if ("POST".equals(method)) {
          conn.setDoOutput(true);
          conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
          byte[] bytes = (jsonPayload != null ? jsonPayload : "{}").getBytes(StandardCharsets.UTF_8);
          conn.setFixedLengthStreamingMode(bytes.length);
          try (OutputStream os = conn.getOutputStream()) {
            os.write(bytes);
          }
        }

        int code = conn.getResponseCode();
        InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
        StringBuilder sb = new StringBuilder();
        if (stream != null) {
          try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
          }
        }
        String bodyText = sb.toString();
        result.put("ok", code >= 200 && code < 300);
        result.put("status", code);
        try {
          result.put("body", new JSONObject(bodyText));
        } catch (Exception e) {
          result.put("rawBody", bodyText);
        }
      } catch (Exception e) {
        try {
          result.put("ok", false);
          result.put("error", e.getMessage() != null ? e.getMessage() : "HTTP_ERROR");
        } catch (Exception ignored) {}
      } finally {
        if (conn != null) conn.disconnect();
      }
      return result.toString();
    }
  }
}
