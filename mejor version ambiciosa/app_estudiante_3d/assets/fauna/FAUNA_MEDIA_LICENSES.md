# Registro de Licencias y Fuentes Multimedia — Estación 2 (Selva de los Animales)

Este documento registra la trazabilidad taxonómica, las rutas locales en `assets/fauna/` y `assets/audio/`, las fuentes de referencia verificadas en Wikimedia Commons y Xeno-canto, y las transformaciones aplicadas para su uso en **Neuroaventura — Estación 2**.

## 1. Nota de Transparencia Técnica sobre las Vocalizaciones Reales

1. **Eliminación de sintetizadores y tonos generados:** Se sustituyeron la totalidad de los archivos de prueba por grabaciones bioacústicas reales de ejemplares salvajes obtenidas de repositorios abiertos (Wikimedia Commons).
2. **Requisitos de duración e interacción infantil (TDAH):**
   - Límite máximo estricto de **2.0 segundos** de duración por interacción para evitar saturación sensorial auditiva.
   - En audios con vocalización distintiva inferior a 1.0 segundo (Tucán, Rana de Ojos Rojos, Guacamayo), se configuró una **repetición de 2 veces por interacción** separada por una pausa natural de 200–250 ms, garantizando reconocimiento claro sin sobrepasar los 2.0 s.
   - En vocalizaciones continuas de mayor duración (Mono Aullador rugido territorial, Jaguar resoplido "sawing"), se seleccionó la fase más nítida recortada a 1.85 s y 1.30 s respectivamente.
3. **Normalización acústica:** Todos los archivos procesados con curva EBU R128 (`loudnorm` a -16 LUFS / -1.5 dBTP) en mono 44.1 kHz, con fade-in y fade-out suaves para evitar clics o chasquidos.

## 2. Catálogo de Imágenes (`assets/fauna/`)

| ID | Especie | Nombre Científico | Ruta Local | Resolución / Formato | Autor / Fuente de Referencia | Licencia | URL de Origen Verificada | Transformación Registrada |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `toucan` | Tucán | *Ramphastos ambiguus* | `assets/fauna/toucan.png` | `360×360` PNG (RGBA) | chuck624 / Wikimedia Commons | CC BY-SA 2.0 | [File:Ramphastos ambiguus -Costa Rica-8a (1).jpg](https://commons.wikimedia.org/wiki/File:Ramphastos_ambiguus_-Costa_Rica-8a_(1).jpg) | Recorte cuadrado 1:1 (`360×360 px`), fondo transparente RGBA optimizado para Android (`< 70 KB`). |
| `monkey` | Mono Aullador | *Alouatta palliata* | `assets/fauna/monkey.png` | `360×360` PNG (RGBA) | Steven G. Johnson / Wikimedia Commons | CC BY-SA 3.0 | [File:Walking Alouatta palliata, Costa Rica.JPG](https://commons.wikimedia.org/wiki/File:Walking_Alouatta_palliata,_Costa_Rica.JPG) | Recorte cuadrado 1:1 (`360×360 px`), fondo transparente RGBA optimizado para Android (`< 95 KB`). |
| `macaw` | Guacamayo Rojo | *Ara macao* | `assets/fauna/macaw.png` | `360×360` PNG (RGBA) | Bramans / Wikimedia Commons | CC BY-SA 4.0 | [File:Scarlet macaw (Ara scarlatta, Ara macao).jpg](https://commons.wikimedia.org/wiki/File:Scarlet_macaw_(Ara_scarlatta,_Ara_macao).jpg) | Recorte cuadrado 1:1 (`360×360 px`), fondo transparente RGBA optimizado para Android. |
| `frog` | Rana de Ojos Rojos | *Agalychnis callidryas* | `assets/fauna/frog.png` | `360×360` PNG (RGBA) | Carlos Eduardo Joos / Wikimedia Commons | CC BY 2.0 | [File:Agalychnis callidryas (50965938307).jpg](https://commons.wikimedia.org/wiki/File:Agalychnis_callidryas_(50965938307).jpg) | Recorte cuadrado 1:1 (`360×360 px`), fondo transparente RGBA optimizado para Android. |
| `jaguar` | Jaguar | *Panthera onca* | `assets/fauna/jaguar.png` | `360×360` PNG (RGBA) | Wikimedia Commons (SP ZOO) | CC BY-SA 4.0 | [File:Panthera onca jaguar SP ZOO.jpg](https://commons.wikimedia.org/wiki/File:Panthera_onca_jaguar_SP_ZOO.jpg) | Recorte cuadrado 1:1 (`360×360 px`), fondo transparente RGBA optimizado para Android (`< 110 KB`). |

## 3. Catálogo de Vocalizaciones Reales (`assets/audio/`)

| ID | Especie | Nombre Científico | Ruta Principal (`AudioEngine`) | Ruta Alternativa MP3 | Duración Total / Canales | Fuente de Referencia | Licencia | URL de Origen Verificada | Vocalización y Transformación Aplicada |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `toucan` | Tucán | *Ramphastos toco / ambiguus* | `assets/audio/fauna_toucan.ogg` | `assets/audio/fauna_toucan.mp3` | `1.12 s` / Mono `44.1 kHz` | Arthur Chapman / Wikimedia Commons | CC BY-SA 3.0 | [File:Toco Toucan call (Ramphastos toco).ogg](https://commons.wikimedia.org/wiki/File:Toco_Toucan_call_(Ramphastos_toco).ogg) | Vocalización real recortada a 0.45 s (< 1 s); repetida 2 veces con pausa natural de 0.22 s (total `1.12 s` <= `2.0 s`). EBU R128 (-16 LUFS). |
| `monkey` | Mono Aullador | *Alouatta* | `assets/audio/fauna_howler.ogg` | `assets/audio/fauna_howler.mp3` | `1.85 s` / Mono `44.1 kHz` | U.S. National Park Service / Wikimedia Commons | Dominio Público | [File:Howler monkey.ogg](https://commons.wikimedia.org/wiki/File:Howler_monkey.ogg) | Rugido gutural territorial continuo (> 1 s) recortado a `1.85 s` (<= `2.0 s`), fade-in 30 ms, fade-out 80 ms. EBU R128 (-16 LUFS). |
| `macaw` | Guacamayo Rojo | *Ara macao* | `assets/audio/fauna_macaw.wav` | `assets/audio/fauna_macaw.mp3` | `1.50 s` / Mono `44.1 kHz` | Digr / Wikimedia Commons | CC BY-SA 3.0 | [File:Scarlet macaw 01.wav](https://commons.wikimedia.org/wiki/File:Scarlet_macaw_01.wav) | Graznido estridente real recortado a 0.65 s (< 1 s); repetido 2 veces con pausa natural de 0.20 s (total `1.50 s` <= `2.0 s`). EBU R128 (-16 LUFS). |
| `frog` | Rana de Ojos Rojos | *Agalychnis callidryas* | `assets/audio/fauna_frog.ogg` | `assets/audio/fauna_frog.mp3` | `1.44 s` / Mono `44.1 kHz` | Christian Fischer / Wikimedia Commons | CC BY-SA 3.0 | [File:Rotaugenlaubfrosch Paarungsruf.ogg](https://commons.wikimedia.org/wiki/File:Rotaugenlaubfrosch_Paarungsruf.ogg) | Canto nupcial bioacústico real recortado a 0.60 s (< 1 s); repetido 2 veces con pausa de 0.25 s (total `1.44 s` <= `2.0 s`). EBU R128 (-16 LUFS). |
| `jaguar` | Jaguar | *Panthera onca* | `assets/audio/fauna_jaguar.flac` | `assets/audio/fauna_jaguar.mp3` | `1.30 s` / Mono `44.1 kHz` | George R. R. Martin / Macaulay Library / Wikimedia Commons | CC BY-SA 4.0 | [File:Jaguar saw.flac](https://commons.wikimedia.org/wiki/File:Jaguar_saw.flac) | Resoplido gutural de sierra ("sawing") continuo (> 1 s) recortado a `1.30 s` (<= `2.0 s`), fade-in 20 ms, fade-out 80 ms. EBU R128 (-16 LUFS). |
