#include <WiFi.h>
#include <WiFiUdp.h>

// ======================================
// CONFIG
// ======================================

const char *ssid = "ExcursionKids";
const char *password = "12345678";

WiFiUDP udp;

IPAddress serverIP(255, 255, 255, 255);

const int udpPort = 4210;

// ======================================

unsigned long lastHeartbeat = 0;

const unsigned long heartbeatInterval = 2000;

// ======================================
// VARIABLES
// ======================================

String deviceID;

// ======================================
// OBTENER MAC
// ======================================

String getMacAddress() {

  uint64_t chipid = ESP.getEfuseMac();

  char mac[20];

  sprintf(mac, "%04X%08X", (uint16_t)(chipid >> 32), (uint32_t)chipid);

  return String(mac);
}

// ======================================
// CONECTAR WIFI
// ======================================

void connectWiFi() {

  // Ya conectado
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  Serial.println("");
  Serial.println("======================");
  Serial.println("INTENTANDO CONECTAR");
  Serial.println("======================");

  WiFi.disconnect(true);

  delay(1000);

  WiFi.mode(WIFI_STA);

  WiFi.begin(ssid, password);

  unsigned long startAttempt = millis();

  // Intentar 10 segundos
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 10000) {

    Serial.print(".");

    delay(500);
  }

  Serial.println("");

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("WIFI CONECTADO");

    Serial.print("IP: ");
    Serial.println(WiFi.localIP());

    Serial.print("RSSI: ");
    Serial.println(WiFi.RSSI());
  } else {

    Serial.println("NO SE PUDO CONECTAR");
  }
}

// ======================================
// HEARTBEAT
// ======================================

void sendHeartbeat() {

  int rssi = WiFi.RSSI();
  String payload = deviceID + "," + String(rssi);

  udp.beginPacket(serverIP, udpPort);

  udp.print(payload);

  udp.endPacket();

  Serial.println("");
  Serial.println("HEARTBEAT ENVIADO");

  Serial.print("Payload: ");
  Serial.println(payload);
}

// ======================================
// SETUP
// ======================================

void setup() {

  Serial.begin(115200);

  delay(2000);

  Serial.println("");
  Serial.println("======================");
  Serial.println("CLIENTE INICIANDO");
  Serial.println("======================");

  // ====================================

  deviceID = getMacAddress();

  Serial.print("DEVICE ID: ");
  Serial.println(deviceID);

  // ====================================

  connectWiFi();
}

// ======================================
// LOOP
// ======================================

void loop() {

  // ====================================
  // MANTENER WIFI VIVO
  // ====================================

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("");
    Serial.println("WIFI DESCONECTADO");

    connectWiFi();

    delay(1000);

    return;
  }

  // ====================================
  // HEARTBEAT
  // ====================================

  if (millis() - lastHeartbeat >= heartbeatInterval) {

    lastHeartbeat = millis();

    sendHeartbeat();
  }

  delay(10);
}