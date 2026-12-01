package ec.gob.neuroaventura.docente;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class TeacherSyncServer {
  public static final int HTTP_PORT = 8765;
  public static final int UDP_PORT = 4215;
  private static final int MAX_BODY_BYTES = 15 * 1024 * 1024;
  private static final long NEARBY_TTL_MS = 90_000L;

  private final Context context;
  private final File inboxFile;
  private final List<JSONObject> memoryInbox = Collections.synchronizedList(new ArrayList<>());
  private final Map<String, JSONObject> nearbyDevices = new ConcurrentHashMap<>();
  private final ExecutorService executor = Executors.newCachedThreadPool();

  private volatile boolean running = false;
  private ServerSocket serverSocket;
  private DatagramSocket udpSocket;
  private volatile String teacherName = "Docente Supervisor";
  private volatile String institutionName = "Escuela Particular Jacobo Rousseau";
  private Runnable onEnvelopeCallback;

  public TeacherSyncServer(Context context) {
    this.context = context.getApplicationContext();
    this.inboxFile = new File(this.context.getFilesDir(), "pending_sync_inbox.jsonl");
    loadPersistedInbox();
  }

  public void setOnEnvelopeCallback(Runnable cb) {
    this.onEnvelopeCallback = cb;
  }

  public void updateMetadata(String teacher, String institution) {
    if (teacher != null && !teacher.trim().isEmpty()) {
      this.teacherName = teacher.trim();
    }
    if (institution != null && !institution.trim().isEmpty()) {
      this.institutionName = institution.trim();
    }
  }

  public synchronized void start() {
    if (running) return;
    running = true;

    executor.execute(this::runHttpServerLoop);
    executor.execute(this::runUdpDiscoveryLoop);
  }

  public synchronized void stop() {
    running = false;
    if (serverSocket != null) {
      try { serverSocket.close(); } catch (Exception ignored) {}
      serverSocket = null;
    }
    if (udpSocket != null) {
      try { udpSocket.close(); } catch (Exception ignored) {}
      udpSocket = null;
    }
  }

  public JSONObject getStatusJson() {
    JSONObject obj = new JSONObject();
    try {
      obj.put("listening", running);
      obj.put("port", HTTP_PORT);
      obj.put("udpPort", UDP_PORT);
      obj.put("ips", new JSONArray(getLocalIpv4Addresses()));
      obj.put("nearbyDevices", getActiveNearbyDevicesJson());
      obj.put("pendingCount", memoryInbox.size());
      obj.put("teacherName", teacherName);
      obj.put("institutionName", institutionName);
    } catch (Exception ignored) {}
    return obj;
  }

  private void recordNearbyDevice(String ip, String via, String deviceId) {
    if (ip == null || ip.isEmpty() || "127.0.0.1".equals(ip)) return;
    try {
      JSONObject prev = nearbyDevices.get(ip);
      JSONObject entry = new JSONObject();
      entry.put("ip", ip);
      entry.put("via", via);
      entry.put("lastSeenMs", System.currentTimeMillis());
      entry.put("lastSeenIso", nowIso());
      if (deviceId != null && !deviceId.isEmpty()) {
        entry.put("deviceId", deviceId);
      } else if (prev != null && prev.has("deviceId")) {
        entry.put("deviceId", prev.optString("deviceId"));
      }
      nearbyDevices.put(ip, entry);
    } catch (Exception ignored) {}
  }

  private JSONArray getActiveNearbyDevicesJson() {
    JSONArray arr = new JSONArray();
    long cutoff = System.currentTimeMillis() - NEARBY_TTL_MS;
    for (Map.Entry<String, JSONObject> e : nearbyDevices.entrySet()) {
      JSONObject val = e.getValue();
      if (val != null && val.optLong("lastSeenMs", 0L) >= cutoff) {
        arr.put(val);
      } else {
        nearbyDevices.remove(e.getKey());
      }
    }
    return arr;
  }

  public JSONArray drainInbox() {
    JSONArray out = new JSONArray();
    synchronized (memoryInbox) {
      for (JSONObject item : memoryInbox) {
        out.put(item);
      }
      memoryInbox.clear();
      if (inboxFile.exists()) {
        //noinspection ResultOfMethodCallIgnored
        inboxFile.delete();
      }
    }
    return out;
  }

  private void loadPersistedInbox() {
    if (!inboxFile.exists()) return;
    synchronized (memoryInbox) {
      try (BufferedReader br = new BufferedReader(new InputStreamReader(new FileInputStream(inboxFile), StandardCharsets.UTF_8))) {
        String line;
        while ((line = br.readLine()) != null) {
          String trimmed = line.trim();
          if (trimmed.isEmpty()) continue;
          try {
            memoryInbox.add(new JSONObject(trimmed));
          } catch (Exception ignored) {}
        }
      } catch (Exception ignored) {}
    }
  }

  private void appendToInbox(JSONObject envelope) {
    synchronized (memoryInbox) {
      memoryInbox.add(envelope);
      try (FileOutputStream fos = new FileOutputStream(inboxFile, true)) {
        byte[] bytes = (envelope.toString() + "\n").getBytes(StandardCharsets.UTF_8);
        fos.write(bytes);
      } catch (Exception ignored) {}
    }
    if (onEnvelopeCallback != null) {
      onEnvelopeCallback.run();
    }
  }

  private void runHttpServerLoop() {
    try {
      serverSocket = new ServerSocket(HTTP_PORT);
      serverSocket.setReuseAddress(true);
      while (running) {
        Socket client = serverSocket.accept();
        executor.execute(() -> handleHttpClient(client));
      }
    } catch (Exception ignored) {
      if (running) running = false;
    }
  }

  private void runUdpDiscoveryLoop() {
    try {
      udpSocket = new DatagramSocket(UDP_PORT);
      udpSocket.setBroadcast(true);
      byte[] buf = new byte[1024];
      while (running) {
        DatagramPacket packet = new DatagramPacket(buf, buf.length);
        udpSocket.receive(packet);
        String msg = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8).trim();
        if (msg.startsWith("NEURO_DOCENTE_DISCOVER")) {
          String devId = null;
          int pipeIdx = msg.indexOf('|');
          if (pipeIdx >= 0 && pipeIdx + 1 < msg.length()) {
            devId = msg.substring(pipeIdx + 1).trim();
          }
          String senderIp = packet.getAddress() != null ? packet.getAddress().getHostAddress() : "";
          recordNearbyDevice(senderIp, "UDP_DISCOVER", devId);
          JSONObject reply = new JSONObject();
          reply.put("service", "neuroaventura-docente");
          reply.put("protocol", "neuroaventura.lan.sync.v1");
          reply.put("port", HTTP_PORT);
          reply.put("ips", new JSONArray(getLocalIpv4Addresses()));
          reply.put("teacherName", teacherName);
          reply.put("institutionName", institutionName);
          byte[] outBytes = reply.toString().getBytes(StandardCharsets.UTF_8);
          DatagramPacket respPacket = new DatagramPacket(outBytes, outBytes.length, packet.getAddress(), packet.getPort());
          udpSocket.send(respPacket);
        }
      }
    } catch (Exception ignored) {}
  }

  private void handleHttpClient(Socket client) {
    try (Socket sock = client) {
      sock.setSoTimeout(10000);
      BufferedInputStream in = new BufferedInputStream(sock.getInputStream());
      OutputStream out = sock.getOutputStream();

      String requestLine = readAsciiLine(in);
      if (requestLine == null || requestLine.isEmpty()) return;
      String[] parts = requestLine.split(" ");
      String method = parts.length > 0 ? parts[0].toUpperCase(Locale.US) : "GET";
      String fullPath = parts.length > 1 ? parts[1] : "/";
      String path = fullPath;
      String queryDeviceId = null;
      int qIdx = fullPath.indexOf('?');
      if (qIdx >= 0) {
        path = fullPath.substring(0, qIdx);
        String qs = fullPath.substring(qIdx + 1);
        for (String kv : qs.split("&")) {
          int eq = kv.indexOf('=');
          if (eq > 0 && "deviceId".equals(kv.substring(0, eq))) {
            queryDeviceId = java.net.URLDecoder.decode(kv.substring(eq + 1), "UTF-8");
          }
        }
      }

      int contentLength = 0;
      String headerLine;
      while ((headerLine = readAsciiLine(in)) != null && !headerLine.isEmpty()) {
        int colon = headerLine.indexOf(':');
        if (colon > 0) {
          String key = headerLine.substring(0, colon).trim().toLowerCase(Locale.US);
          String val = headerLine.substring(colon + 1).trim();
          if ("content-length".equals(key)) {
            try { contentLength = Integer.parseInt(val); } catch (NumberFormatException ignored) {}
          }
        }
      }

      if ("OPTIONS".equals(method)) {
        writeHttpResponse(out, 204, "No Content", "");
        return;
      }

      if ("GET".equals(method) && "/api/ping".equals(path)) {
        String remoteIp = sock.getInetAddress() != null ? sock.getInetAddress().getHostAddress() : "";
        recordNearbyDevice(remoteIp, "HTTP_PING", queryDeviceId);
        JSONObject ping = new JSONObject();
        ping.put("ok", true);
        ping.put("service", "neuroaventura-docente");
        ping.put("protocol", "neuroaventura.lan.sync.v1");
        ping.put("port", HTTP_PORT);
        ping.put("ips", new JSONArray(getLocalIpv4Addresses()));
        ping.put("teacherName", teacherName);
        ping.put("institutionName", institutionName);
        ping.put("serverTimeIso", nowIso());
        writeHttpResponse(out, 200, "OK", ping.toString());
        return;
      }

      if ("POST".equals(method) && "/api/sync".equals(path)) {
        if (contentLength <= 0 || contentLength > MAX_BODY_BYTES) {
          writeHttpResponse(out, 400, "Bad Request", "{\"ok\":false,\"error\":\"Content-Length invalido\"}");
          return;
        }
        byte[] bodyBytes = readExactBytes(in, contentLength);
        String bodyStr = new String(bodyBytes, StandardCharsets.UTF_8);
        JSONObject payload = new JSONObject(bodyStr);
        String remoteIp = sock.getInetAddress() != null ? sock.getInetAddress().getHostAddress() : "tablet";

        JSONObject envelope = new JSONObject();
        envelope.put("envelopeId", "ENV_" + System.currentTimeMillis());
        envelope.put("receivedAtIso", nowIso());
        envelope.put("remoteIp", remoteIp);
        envelope.put("payload", payload);

        appendToInbox(envelope);

        JSONObject ack = new JSONObject();
        ack.put("ok", true);
        ack.put("envelopeId", envelope.getString("envelopeId"));
        ack.put("receivedAtIso", envelope.getString("receivedAtIso"));
        writeHttpResponse(out, 200, "OK", ack.toString());
        return;
      }

      writeHttpResponse(out, 404, "Not Found", "{\"ok\":false,\"error\":\"Not Found\"}");
    } catch (Exception e) {
      try {
        OutputStream out = client.getOutputStream();
        writeHttpResponse(out, 400, "Bad Request", "{\"ok\":false,\"error\":\"Error procesando solicitud\"}");
      } catch (Exception ignored) {}
    }
  }

  private static String readAsciiLine(InputStream in) throws IOException {
    ByteArrayOutputStream baos = new ByteArrayOutputStream();
    int b;
    while ((b = in.read()) != -1) {
      if (b == '\n') break;
      if (b != '\r') baos.write(b);
    }
    if (b == -1 && baos.size() == 0) return null;
    return baos.toString(StandardCharsets.US_ASCII.name());
  }

  private static byte[] readExactBytes(InputStream in, int length) throws IOException {
    byte[] data = new byte[length];
    int offset = 0;
    while (offset < length) {
      int read = in.read(data, offset, length - offset);
      if (read == -1) throw new IOException("EOF inesperado");
      offset += read;
    }
    return data;
  }

  private static void writeHttpResponse(OutputStream out, int status, String reason, String jsonBody) throws IOException {
    byte[] bodyBytes = jsonBody.getBytes(StandardCharsets.UTF_8);
    String headers =
      "HTTP/1.1 " + status + " " + reason + "\r\n" +
      "Content-Type: application/json; charset=utf-8\r\n" +
      "Content-Length: " + bodyBytes.length + "\r\n" +
      "Access-Control-Allow-Origin: *\r\n" +
      "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
      "Access-Control-Allow-Headers: Content-Type, Accept\r\n" +
      "Connection: close\r\n\r\n";
    out.write(headers.getBytes(StandardCharsets.US_ASCII));
    if (bodyBytes.length > 0) {
      out.write(bodyBytes);
    }
    out.flush();
  }

  private static String nowIso() {
    SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
    sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
    return sdf.format(new Date());
  }

  public static List<String> getLocalIpv4Addresses() {
    List<String> ips = new ArrayList<>();
    try {
      Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
      while (ifaces != null && ifaces.hasMoreElements()) {
        NetworkInterface iface = ifaces.nextElement();
        if (!iface.isUp() || iface.isLoopback()) continue;
        Enumeration<InetAddress> addrs = iface.getInetAddresses();
        while (addrs.hasMoreElements()) {
          InetAddress addr = addrs.nextElement();
          if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
            String host = addr.getHostAddress();
            if (host != null && !ips.contains(host)) {
              ips.add(host);
            }
          }
        }
      }
    } catch (Exception ignored) {}
    return ips;
  }
}
