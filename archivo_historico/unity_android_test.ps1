$ErrorActionPreference = "Stop"
$serial = "10892373C79572E7"
$pkg = "com.neuroaventura.miradorballenas"
$apkPath = "unity_neuroaventura\Builds\Neuroaventura_WhaleLookout.apk"
$outDir = "artifacts\android-device"

Write-Host "=== TEST E2E ANDROID UNITY: MIRADOR DE BALLENAS ==="
if (!(Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

# 1. Wake & unlock device
Write-Host "[1/7] Despertando y desbloqueando dispositivo $serial..."
adb -s $serial shell input keyevent 26
Start-Sleep -Seconds 1
adb -s $serial shell wm dismiss-keyguard

# 2. Check APK
if (!(Test-Path $apkPath)) {
    Write-Error "No se encontró el APK en $apkPath"
    exit 1
}

$apkSize = (Get-Item $apkPath).Length
Write-Host "[2/7] APK encontrado: $apkSize bytes. Instalando..."
adb -s $serial install -r -d $apkPath

# 3. Limpiar logcat y lanzar app
Write-Host "[3/7] Limpiando logs y lanzando aplicación..."
adb -s $serial logcat -c
adb -s $serial shell monkey -p $pkg -c android.intent.category.LAUNCHER 1

# 4. Esperar arranque inicial (Unity Splash + Intro)
Write-Host "[4/7] Esperando carga inicial de Unity..."
Start-Sleep -Seconds 6

# Captura de pantalla de inicio / instrucciones
$shot1 = Join-Path $outDir "unity_01_instructions.png"
adb -s $serial exec-out screencap -p > $shot1
Write-Host "Captura guardada: $shot1 ($( (Get-Item $shot1).Length ) bytes)"

# 5. Tap botón ¡ZARPAR! (En pantalla 2460x1080 landscape, centro aprox X=1230, Y=740)
Write-Host "[5/7] Tocando botón ¡ZARPAR!..."
adb -s $serial shell input tap 1230 740
Start-Sleep -Seconds 2

# Captura de gameplay activo
$shot2 = Join-Path $outDir "unity_02_gameplay.png"
adb -s $serial exec-out screencap -p > $shot2
Write-Host "Captura guardada: $shot2 ($( (Get-Item $shot2).Length ) bytes)"

# 6. Simular toques en las posiciones de spawn de ballenas durante la sesión
Write-Host "[6/7] Simulando interacción de observación y toques de ballenas en el mar..."
$tapPositions = @(
    @{ X=450; Y=620 },
    @{ X=880; Y=560 },
    @{ X=1230; Y=660 },
    @{ X=1600; Y=570 },
    @{ X=2000; Y=630 }
)

for ($i = 0; $i -lt 12; $i++) {
    $pos = $tapPositions[$i % $tapPositions.Length]
    adb -s $serial shell input tap $pos.X $pos.Y
    Start-Sleep -Seconds 2
}

Start-Sleep -Seconds 3

# Captura de pantalla de resultados
$shot3 = Join-Path $outDir "unity_03_results.png"
adb -s $serial exec-out screencap -p > $shot3
Write-Host "Captura guardada: $shot3 ($( (Get-Item $shot3).Length ) bytes)"

# 7. Extraer logs de telemetría de Unity
Write-Host "[7/7] Inspeccionando telemetría en Logcat..."
$logs = adb -s $serial logcat -d | Select-String "TelemetryManager|GameManager|WhaleSceneBuilder|Unity" | Select-Object -Last 30
$logs | ForEach-Object { Write-Host $_.Line }

Write-Host "=== TEST ANDROID FINALIZADO EXITOSAMENTE ==="
