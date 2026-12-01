#include <WiFi.h>
#include <WiFiUdp.h>
#include <WebServer.h>

// =====================================================
// WIFI
// =====================================================

const char* ssid = "ExcursionKids";
const char* password = "12345678";

// =====================================================

WiFiUDP udp;
WebServer server(80);

const int udpPort = 4210;

char incomingPacket[255];

// =====================================================
// CONFIG
// =====================================================

unsigned long timeoutLimit = 8000;

// =====================================================
// CLIENTES
// =====================================================

#include "esp_wifi.h"

struct ChildDevice {

  String mac;

  String name;

  IPAddress ip;

  unsigned long lastHeartbeat;

  bool connected;

  bool registered;

  int rssi;
};

int getClientRSSI(String macStr) {
  String cleanMac = macStr;
  cleanMac.replace(":", "");
  cleanMac.replace("-", "");
  cleanMac.toUpperCase();
  if (cleanMac.length() != 12) return -127;
  
  uint8_t mac[6];
  for (int i = 0; i < 6; i++) {
    String part = cleanMac.substring(i * 2, i * 2 + 2);
    mac[i] = (uint8_t) strtol(part.c_str(), NULL, 16);
  }
  
  wifi_sta_list_t stationList;
  esp_err_t err = esp_wifi_ap_get_station_list(&stationList);
  if (err == ESP_OK) {
    for (int i = 0; i < stationList.num; i++) {
      bool match = true;
      for (int j = 0; j < 6; j++) {
        if (stationList.sta[i].mac[j] != mac[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        return stationList.sta[i].rssi;
      }
    }
  }
  return -127;
}

// =====================================================

const int MAX_CLIENTS = 50;

ChildDevice clients[MAX_CLIENTS];

int clientCount = 0;

// =====================================================
// BUSCAR CLIENTE
// =====================================================

int findClientByMAC(String mac) {

  for(int i = 0; i < clientCount; i++) {

    if(clients[i].mac == mac) {

      return i;
    }
  }

  return -1;
}

// =====================================================
// CONTADORES
// =====================================================

int getRegisteredCount() {

  int count = 0;

  for(int i = 0; i < clientCount; i++) {

    if(clients[i].registered) {

      count++;
    }
  }

  return count;
}

// =====================================================

int getAbsentCount() {

  int count = 0;

  for(int i = 0; i < clientCount; i++) {

    if(clients[i].registered &&
       !clients[i].connected) {

      count++;
    }
  }

  return count;
}

// =====================================================

int getConnectedCount() {

  int count = 0;

  for(int i = 0; i < clientCount; i++) {

    if(clients[i].connected) {

      count++;
    }
  }

  return count;
}

// =====================================================
// AGREGAR CLIENTE
// =====================================================

void addClient(String mac, IPAddress ip, int rssi) {

  if(clientCount >= MAX_CLIENTS) {

    return;
  }

  clients[clientCount].mac = mac;

  clients[clientCount].name =
  "Cliente " + String(clientCount + 1);

  clients[clientCount].ip = ip;

  clients[clientCount].lastHeartbeat = millis();

  clients[clientCount].connected = true;

  clients[clientCount].registered = false;

  clients[clientCount].rssi = rssi;

  Serial.println("");
  Serial.println("========================");
  Serial.println("NUEVO CLIENTE");

  Serial.print("MAC: ");
  Serial.println(mac);

  Serial.print("IP: ");
  Serial.println(ip);

  Serial.print("RSSI: ");
  Serial.println(rssi);

  Serial.println("========================");

  clientCount++;
}

// =====================================================
// JSON STATUS
// =====================================================

String createJSON() {

  String json = "{";

  json += "\"registered\":";
  json += String(getRegisteredCount());
  json += ",";

  json += "\"absent\":";
  json += String(getAbsentCount());
  json += ",";

  json += "\"connected\":";
  json += String(getConnectedCount());
  json += ",";

  json += "\"timeout\":";
  json += String(timeoutLimit);
  json += ",";

  json += "\"clients\":[";

  for(int i = 0; i < clientCount; i++) {

    unsigned long secondsAgo =
    (millis() - clients[i].lastHeartbeat) / 1000;

    json += "{";

    json += "\"id\":";
    json += String(i);
    json += ",";

    json += "\"name\":\"";
    json += clients[i].name;
    json += "\",";
    
    json += "\"mac\":\"";
    json += clients[i].mac;
    json += "\",";
    
    json += "\"ip\":\"";
    json += clients[i].ip.toString();
    json += "\",";
    
    json += "\"connected\":";
    json += clients[i].connected ? "true" : "false";
    json += ",";

    json += "\"registered\":";
    json += clients[i].registered ? "true" : "false";
    json += ",";

    json += "\"seconds\":";
    json += String(secondsAgo);
    json += ",";

    json += "\"rssi\":";
    json += String(clients[i].rssi);

    json += "}";

    if(i < clientCount - 1) {

      json += ",";
    }
  }

  json += "]";

  json += "}";

  return json;
}

// =====================================================
// HTML
// =====================================================

String createHTML() {

  String html = "";

  html += "<!DOCTYPE html>";

  html += "<html>";

  html += "<head>";

  html += "<meta charset='UTF-8'>";

  html += "<meta name='viewport' content='width=device-width, initial-scale=1'>";

  html += "<title>Excursion Monitor</title>";

  // ===================================================
  // CSS
  // ===================================================

  html += "<style>";

  html += "body{";
  html += "margin:0;";
  html += "padding:0;";
  html += "font-family:Arial;";
  html += "background:#edf2f7;";
  html += "}";

  html += ".header{";
  html += "background:#111827;";
  html += "color:white;";
  html += "padding:20px;";
  html += "font-size:30px;";
  html += "font-weight:bold;";
  html += "text-align:center;";
  html += "}";

  html += ".toolbar{";
  html += "background:white;";
  html += "padding:20px;";
  html += "position:sticky;";
  html += "top:0;";
  html += "z-index:999;";
  html += "box-shadow:0 2px 10px rgba(0,0,0,0.1);";
  html += "}";

  html += ".button{";
  html += "padding:14px 20px;";
  html += "font-size:18px;";
  html += "font-weight:bold;";
  html += "border:none;";
  html += "border-radius:12px;";
  html += "background:#2563eb;";
  html += "color:white;";
  html += "}";

  html += ".stats{";
  html += "margin-top:15px;";
  html += "font-size:18px;";
  html += "font-weight:bold;";
  html += "line-height:1.8;";
  html += "}";

  html += ".timeoutBox{";
  html += "margin-top:15px;";
  html += "}";

  html += ".timeoutInput{";
  html += "padding:10px;";
  html += "font-size:18px;";
  html += "width:120px;";
  html += "border-radius:10px;";
  html += "}";

  html += ".container{";
  html += "padding:20px;";
  html += "}";

  html += ".card{";
  html += "max-width:430px;";
  html += "margin:auto;";
  html += "margin-bottom:25px;";
  html += "padding:22px;";
  html += "border-radius:25px;";
  html += "color:white;";
  html += "box-shadow:0 5px 15px rgba(0,0,0,0.2);";
  html += "}";

  html += ".name{";
  html += "font-size:32px;";
  html += "font-weight:bold;";
  html += "}";

  html += ".status{";
  html += "font-size:24px;";
  html += "margin-top:10px;";
  html += "}";

  html += ".info{";
  html += "margin-top:10px;";
  html += "font-size:17px;";
  html += "}";

  html += ".renameArea{";
  html += "margin-top:20px;";
  html += "}";

  html += ".renameInput{";
  html += "padding:12px;";
  html += "font-size:16px;";
  html += "border:none;";
  html += "border-radius:10px;";
  html += "width:180px;";
  html += "}";

  html += ".renameButton{";
  html += "padding:12px 15px;";
  html += "border:none;";
  html += "border-radius:10px;";
  html += "font-weight:bold;";
  html += "background:#111827;";
  html += "color:white;";
  html += "margin-left:5px;";
  html += "}";

  html += ".alert{";
  html += "background:red;";
  html += "padding:15px;";
  html += "text-align:center;";
  html += "font-size:28px;";
  html += "font-weight:bold;";
  html += "color:white;";
  html += "animation:blink 1s infinite;";
  html += "}";

  html += "@keyframes blink{";
  html += "50%{opacity:0.4;}";
  html += "}";

  html += "</style>";

  // ===================================================
  // JAVASCRIPT
  // ===================================================

  html += "<script>";

  html += "let editing=false;";

  html += "let alarmEnabled=true;";

  html += "let audioStarted=false;";

  html += "let previousAlert=false;";

  html += "let audioContext;";

  // ===================================================
  // INICIAR AUDIO
  // ===================================================

  html += "function initAudio(){";

  html += "if(audioStarted)return;";

  html += "audioStarted=true;";

  html += "audioContext=new(window.AudioContext||window.webkitAudioContext)();";

  html += "}";

  // ===================================================
  // SONIDO
  // ===================================================

  html += "function playAlarm(){";

  html += "if(!audioContext)return;";

  html += "let osc=audioContext.createOscillator();";

  html += "let gain=audioContext.createGain();";

  html += "osc.connect(gain);";

  html += "gain.connect(audioContext.destination);";

  html += "osc.type='square';";

  html += "osc.frequency.value=1000;";

  html += "gain.gain.value=0.15;";

  html += "osc.start();";

  html += "setTimeout(()=>{osc.stop();},700);";

  html += "}";

  // ===================================================
  // TOGGLE ALERTAS
  // ===================================================

  html += "function toggleAlerts(){";

  html += "alarmEnabled=!alarmEnabled;";

  html += "localStorage.setItem('alarmEnabled',alarmEnabled);";

  html += "updateButton();";

  html += "}";

  html += "function updateButton(){";

  html += "let btn=document.getElementById('alertBtn');";

  html += "if(alarmEnabled){";
  html += "btn.innerHTML='ALERTAS ACTIVAS';";
  html += "btn.style.background='#16a34a';";
  html += "}";

  html += "else{";
  html += "btn.innerHTML='ALERTAS DESACTIVADAS';";
  html += "btn.style.background='#dc2626';";
  html += "}";

  html += "}";

  // ===================================================
  // ACTUALIZAR DATOS
  // ===================================================

  html += "async function updateData(){";

  html += "if(editing)return;";

  html += "let response=await fetch('/data');";

  html += "let data=await response.json();";

  // ================================================
  // STATS
  // ================================================

  html += "document.getElementById('registered').innerHTML=data.registered;";

  html += "document.getElementById('absent').innerHTML=data.absent;";

  html += "document.getElementById('connected').innerHTML=data.connected;";

  // ================================================
  // ALERTA
  // ================================================

  html += "let currentAlert=data.absent>0;";

  html += "if(currentAlert && alarmEnabled){";

  html += "navigator.vibrate([300,150,300]);";

  html += "playAlarm();";

  html += "}";

  html += "previousAlert=currentAlert;";

  // ================================================
  // CLIENTES
  // ================================================

  html += "let html='';";

  html += "if(data.absent>0){";
  html += "html+=\"<div class='alert'>⚠ NIÑO DESCONECTADO ⚠</div>\";";
  html += "}";

  html += "for(let c of data.clients){";

  html += "let color=c.connected ? '#16a34a' : '#dc2626';";

  html += "let status=c.connected ? 'CONECTADO' : 'DESCONECTADO';";

  html += "html+=`";

  html += "<div class='card' style='background:${color}'>";

  html += "<div class='name'>${c.name}</div>";

  html += "<div class='status'>${status}</div>";

  html += "<div class='info'>IP: ${c.ip}</div>";

  html += "<div class='info'>Heartbeat: ${c.seconds}s</div>";

  html += "<div class='info'>MAC: ${c.mac}</div>";

  html += "<div class='renameArea'>";

  html += "<input class='renameInput' ";

  html += "id='name${c.id}' ";

  html += "placeholder='Nombre del niño' ";

  html += "onfocus='editing=true'>";

  html += "<button class='renameButton' ";

  html += "onclick='renameClient(${c.id})'>Guardar</button>";

  html += "</div>";

  html += "</div>";

  html += "`;";

  html += "}";

  html += "document.getElementById('cards').innerHTML=html;";

  html += "}";

  // ===================================================
  // RENOMBRAR
  // ===================================================

  html += "async function renameClient(id){";

  html += "let value=document.getElementById('name'+id).value;";

  html += "await fetch('/rename?id='+id+'&name='+encodeURIComponent(value));";

  html += "editing=false;";

  html += "updateData();";

  html += "}";

  // ===================================================
  // TIMEOUT
  // ===================================================

  html += "async function saveTimeout(){";

  html += "let value=document.getElementById('timeoutInput').value;";

  html += "await fetch('/settimeout?value='+value);";

  html += "}";

  // ===================================================
  // START
  // ===================================================

  html += "window.onload=function(){";

  html += "let saved=localStorage.getItem('alarmEnabled');";

  html += "if(saved!==null){";
  html += "alarmEnabled=(saved==='true');";
  html += "}";

  html += "updateButton();";

  html += "document.body.addEventListener('click',initAudio,{once:true});";

  html += "updateData();";

  html += "setInterval(updateData,1000);";

  html += "}";

  html += "</script>";

  html += "</head>";

  html += "<body>";

  html += "<div class='header'>";
  html += "MONITOR DE EXCURSION";
  html += "</div>";

  html += "<div class='toolbar'>";

  html += "<button ";
  html += "id='alertBtn' ";
  html += "class='button' ";
  html += "onclick='toggleAlerts()'>";
  html += "ALERTAS ACTIVAS";
  html += "</button>";

  html += "<div class='stats'>";

  html += "Clientes registrados: ";
  html += "<span id='registered'>0</span>";

  html += "<br>";

  html += "Clientes ausentes: ";
  html += "<span id='absent'>0</span>";

  html += "<br>";

  html += "Clientes conectados: ";
  html += "<span id='connected'>0</span>";

  html += "</div>";

  html += "<div class='timeoutBox'>";

  html += "Tiempo alarma (ms): ";

  html += "<input ";
  html += "id='timeoutInput' ";
  html += "class='timeoutInput' ";
  html += "type='number' ";
  html += "value='8000'>";

  html += "<button ";
  html += "class='renameButton' ";
  html += "onclick='saveTimeout()'>";
  html += "Guardar";
  html += "</button>";

  html += "</div>";

  html += "</div>";

  html += "<div id='cards' class='container'></div>";

  html += "</body>";

  html += "</html>";

  return html;
}

// =====================================================
// HANDLERS
// =====================================================

void handleRoot() {

  server.send(200, "text/html", createHTML());
}

// =====================================================

void handleData() {

  server.send(200, "application/json", createJSON());
}

// =====================================================

void handleRename() {

  if(server.hasArg("id") &&
     server.hasArg("name")) {

    int id =
    server.arg("id").toInt();

    String newName =
    server.arg("name");

    if(id >= 0 &&
       id < clientCount &&
       newName.length() > 0) {

      clients[id].name = newName;

      clients[id].registered = true;
    }
  }

  server.send(200, "text/plain", "OK");
}

// =====================================================

void handleSetTimeout() {

  if(server.hasArg("value")) {

    timeoutLimit =
    server.arg("value").toInt();
  }

  server.send(200, "text/plain", "OK");
}

// =====================================================
// SETUP
// =====================================================

void setup() {

  Serial.begin(115200);

  delay(2000);

  WiFi.mode(WIFI_AP);

  WiFi.softAP(ssid, password);

  Serial.println("");
  Serial.println("======================");
  Serial.println("SERVIDOR INICIADO");

  Serial.print("IP: ");
  Serial.println(WiFi.softAPIP());

  udp.begin(udpPort);

  server.on("/", handleRoot);

  server.on("/data", handleData);

  server.on("/rename", handleRename);

  server.on("/settimeout", handleSetTimeout);

  server.enableCORS();

  server.begin();

  Serial.println("WEB SERVER OK");
}

// =====================================================
// LOOP
// =====================================================

void loop() {

  server.handleClient();

  // ===================================================
  // UDP
  // ===================================================

  int packetSize =
  udp.parsePacket();

  if(packetSize) {

    int len =
    udp.read(incomingPacket, 255);

    if(len > 0) {

      incomingPacket[len] = 0;
    }

    String payload = String(incomingPacket);
    String receivedMAC = payload;
    int rssi = -127;

    int commaIdx = payload.indexOf(',');
    if (commaIdx != -1) {
      receivedMAC = payload.substring(0, commaIdx);
      rssi = payload.substring(commaIdx + 1).toInt();
    }

    receivedMAC.trim();
    receivedMAC.toUpperCase();

    // If packet didn't contain RSSI (old client firmware), try to query station list as fallback
    if (rssi == -127) {
      rssi = getClientRSSI(receivedMAC);
    }

    IPAddress senderIP =
    udp.remoteIP();

    int index =
    findClientByMAC(receivedMAC);

    // =================================================

    if(index == -1) {

      addClient(receivedMAC, senderIP, rssi);
    }

    else {

      clients[index].lastHeartbeat =
      millis();

      clients[index].ip =
      senderIP;

      clients[index].connected =
      true;

      clients[index].rssi =
      rssi;
    }
  }

  // ===================================================
  // TIMEOUTS
  // ===================================================

  for(int i = 0; i < clientCount; i++) {

    if(clients[i].connected) {

      if(millis() -
         clients[i].lastHeartbeat >
         timeoutLimit) {

        clients[i].connected = false;

        Serial.println("");

        Serial.print("DESCONECTADO: ");

        Serial.println(clients[i].name);
      }
    }
  }

  delay(10);
}