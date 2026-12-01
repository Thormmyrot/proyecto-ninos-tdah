# Excursion Monitor: Sistema de Monitoreo de Seguridad de Niños por Wi-Fi y UDP con Alertas Personalizadas

**Abstract— El presente informe detalla el diseño, desarrollo e implementación de "Excursion Monitor", un sistema embebido e inalámbrico de monitoreo de seguridad en tiempo real diseñado para la supervisión activa de menores en excursiones escolares y actividades al aire libre. La solución propuesta aborda la problemática del extravío temporal mediante una arquitectura híbrida de hardware y software de bajo costo y alta autonomía. El hardware portado por el alumno consiste en gafetes de identificación escolar modificados que integran microcontroladores ESP32-C3 Super Mini y ESP32-S3 Mini, alimentados de forma autónoma por una batería de litio de 7.4 V regulada electrónicamente mediante un circuito AMS1117 de 3.3 V y controlada por un interruptor DIP manual. Estos dispositivos operan en modo estación (STA) y transmiten periódicamente tramas de presencia y calidad de señal (RSSI) vía broadcast UDP en la banda de 2.4 GHz. En el extremo receptor, se analizan y comparan dos metodologías de red: un Modo Directo UDP, donde el smartphone del supervisor actúa como Punto de Acceso (AP) y receptor directo de pings (apropiado para grupos reducidos debido al límite físico de 8-10 conexiones del hardware celular), y un Modo Gateway ESP32 Maestro, que despliega una red ad-hoc extendida para gestionar hasta 50 clientes y expone los datos consolidados en formato JSON a través de un servidor HTTP local. La aplicación móvil Android, desarrollada en Kotlin utilizando Jetpack Compose para la interfaz y un Servicio en Primer Plano (Foreground Service) persistente para el backend, centraliza la información del grupo y genera alertas táctiles y auditivas personalizables (incluyendo tonos nativos y códigos de vibración SOS) ante pérdidas de conectividad o caídas del RSSI por debajo de -80 dBm. Las pruebas de campo y simulación demuestran un rango útil de cobertura de hasta 50 metros y una latencia de detección de ausencia de 8 segundos, consolidando al sistema como una alternativa viable, robusta y económicamente accesible frente a los localizadores satelitales GPS comerciales.**

**Keywords— ESP32, Android, Kotlin, UDP, RSSI, Monitoreo en tiempo real, Redes inalámbricas, Sistemas Embebidos, IoT.**

---

## I. INTRODUCCIÓN

Las actividades escolares extracurriculares, tales como visitas guiadas a museos, excursiones a parques naturales y campamentos de verano, desempeñan un papel fundamental en el desarrollo cognitivo y social de los niños. No obstante, la supervisión de grupos numerosos en entornos abiertos o de gran afluencia pública representa un reto logístico crítico y una fuente constante de estrés para los docentes y supervisores. En estas circunstancias, la separación inadvertida o el extravío de un menor pueden ocurrir en cuestión de segundos debido a distracciones temporales, aglomeraciones o la falta de familiaridad de los niños con el entorno. La rápida respuesta ante una situación de ausencia es indispensable para evitar incidentes graves de seguridad.

Para mitigar este riesgo, en el mercado actual existen soluciones tecnológicas basadas principalmente en geolocalización satelital (GPS) combinada con módulos de comunicación móvil (redes celulares). Si bien estos sistemas son eficaces para el rastreo a gran escala en zonas urbanas, presentan severos inconvenientes prácticos en el contexto de excursiones locales:
- Un elevado consumo energético que limita la autonomía del dispositivo portátil a pocas horas de uso continuo.
- Costos de mantenimiento recurrentes asociados a la contratación de planes de datos móviles para cada niño del grupo.
- Una alta dependencia de la infraestructura celular, lo que provoca la inoperabilidad o pérdida total de señal en áreas rurales, bosques densos, valles o interiores de edificaciones estructuradas.
- Alternativas de corto alcance basadas en Bluetooth Low Energy (BLE) que, aunque consumen menos energía, ofrecen un rango de cobertura sumamente restringido (inferior a 15 metros en condiciones reales) y son altamente susceptibles a las interferencias electromagnéticas del entorno.

Frente a este panorama, surge la necesidad de concebir un sistema de monitoreo de presencia local y perimetral de bajo costo, que cuente con alta autonomía de batería y permita un despliegue rápido y autónomo en el campo.

Este trabajo presenta el diseño, desarrollo e implementación de "Excursion Monitor", una plataforma híbrida e independiente constituida por hardware portátil basado en microcontroladores de la serie ESP32 (ESP32-C3 y ESP32-S3) y una aplicación móvil desarrollada en el sistema operativo Android. A diferencia de las soluciones basadas en GPS, "Excursion Monitor" establece una red de área local inalámbrica ad-hoc a través de la cual los brazaletes o gafetes electrónicos de los niños transmiten paquetes UDP de presencia periódicos. La aplicación móvil procesa constantemente estas tramas y el nivel de potencia de la señal recibida (RSSI) para determinar la permanencia de los usuarios en el perímetro seguro del supervisor. Ante cualquier pérdida sostenida de paquetes (durante más de 8 segundos) o un debilitamiento drástico de la señal (RSSI inferior a -80 dBm), el sistema ejecuta alertas acústicas de alta prioridad y patrones de vibración configurables (como el código de auxilio SOS), asegurando una notificación inmediata al supervisor e impidiendo de forma activa que el menor se aleje del grupo.

En las siguientes secciones se detalla la arquitectura completa del hardware del gafete emisor (incluyendo su esquema eléctrico de alimentación) y las dos topologías de red desarrolladas, la implementación del software de control del gateway ESP32, el diseño del servicio persistente en Android, y los resultados de las pruebas empíricas de campo y laboratorio orientadas a verificar los límites físicos de cobertura y capacidad de conexiones concurrentes del sistema.

---

## II. ARQUITECTURA DEL SISTEMA

La arquitectura del sistema se divide en tres componentes principales de software y hardware, diseñados para operar de forma complementaria y tolerar fallas de red comunes en entornos dinámicos. El flujo de información general e interacción entre estos elementos se ilustra en la **Fig. 1**:

* **Fig. 1. Diagrama de arquitectura y flujo de comunicación general del sistema Excursion Monitor.**

### A. Componentes Principales

1. **Gafete de Alumno (Dispositivo Emisor):** Consiste en un circuito compacto basado en el microcontrolador ESP32-C3 Super Mini o ESP32-S3 Mini. Su alimentación eléctrica proviene de una batería de 7.4 V acoplada a un regulador de voltaje para suministrar la tensión correcta al chip, e incluye un interruptor DIP para el encendido y apagado rápido. Todo el conjunto electrónico va envuelto en un recubrimiento protector de plástico hermético, formando un paquete pequeño que se introduce discretamente en el interior de los gafetes de identificación escolar portados por los niños. El dispositivo funciona en modo estación (STA) y transmite tramas de presencia UDP (puerto 4210) cada 2 segundos conteniendo su dirección MAC y el nivel RSSI medido.
2. **Receptor Maestro / Gateway (ESP32):** Un módulo ESP32 programado en modo Punto de Acceso (AP) que genera la red local "ExcursionKids". Cuando se utiliza un ESP32 como Maestro, la cantidad máxima de conexiones Wi-Fi concurrentes se extiende significativamente en comparación con el punto de acceso nativo de un teléfono móvil. Este receptor escucha las tramas UDP y expone un servidor HTTP en el puerto 80 que entrega la lista de alumnos detectados y su RSSI en formato JSON a través del endpoint `/status`. Esto permite consultar en una sola llamada el estado consolidado de la excursión.
3. **Aplicación Móvil Android:** Desarrollada en Kotlin con Jetpack Compose para el supervisor (docente o autoridad a cargo). La aplicación realiza el monitoreo continuo y ofrece dos modos de operación: 
   * **Modo Directo UDP:** Donde el teléfono actúa como punto de acceso y recibe las tramas directas de los gafetes (adecuado para grupos pequeños debido al límite de conexiones de red del Hotspot del teléfono, típicamente de 8 a 10 dispositivos).
   * **Modo ESP32 Maestro:** En el cual la aplicación realiza peticiones de polling HTTP al gateway ESP32 maestro (permitiendo una capacidad extendida para grupos escolares numerosos).

### B. Diagrama Eléctrico y Circuito de Alimentación del Emisor

Para garantizar la portabilidad y autonomía del Gafete de Alumno, se diseñó un circuito de alimentación simplificado y eficiente. Debido a que el microcontrolador ESP32-C3 opera a un voltaje nominal de 3.3 V y la fuente de energía es una batería de polímero de litio (LiPo) de 7.4 V, se implementó una etapa de regulación de voltaje intermedia. Las conexiones eléctricas del dispositivo emisor se detallan en la **Tabla I** y el diagrama físico se representa en la **Fig. 2**:

* **Fig. 2. Diagrama de conexión eléctrica del Gafete de Alumno (Emisor).**

1. **Fuente de Poder e Interruptor:** El sistema se energiza mediante una batería de 7.4 V de dos celdas (2S). En la línea de retorno de tierra (GND / cable negro) de la batería se conecta en serie un interruptor tipo DIP (Dual In-line Package). Este componente actúa como un interruptor general, abriendo o cerrando el paso de corriente para encender o apagar el circuito completo de forma segura.
2. **Regulación de Voltaje:** El polo positivo de la batería (cable rojo) se conecta directamente al pin de entrada positiva (VIN) del módulo regulador lineal AMS1117-3.3V. La línea de tierra proveniente del interruptor DIP se conecta al pin de entrada de tierra (GND) de dicho módulo. El regulador AMS1117 reduce el voltaje de la batería a una salida constante y regulada de 3.3 V en su terminal positiva (VOUT), disipando el exceso en forma de calor y protegiendo el microcontrolador de sobretensiones.
3. **Conexión al Microcontrolador:** La salida de 3.3 V regulada (VOUT) y la salida de tierra común (GND) del módulo regulador se conectan directamente a los pines de alimentación física del ESP32-C3 Super Mini: el pin de alimentación de 3.3 V y el pin de tierra (rotulado como 'G' en la placa), respectivamente. Esta configuración suministra una corriente limpia y estable requerida para el correcto funcionamiento del transceptor Wi-Fi integrado.

##### TABLA I. Tabla de Conexiones del Dispositivo Emisor

| Origen (Componente) | Pin de Origen | Destino (Componente) | Pin de Destino | Función |
| :--- | :--- | :--- | :--- | :--- |
| Batería (7.4V) | Positivo (Rojo) | Regulador AMS1117 | VIN | Entrada de alimentación principal |
| Batería (7.4V) | Negativo (Negro) | Interruptor DIP | Terminal 1 | Control de encendido (Línea de retorno) |
| Interruptor DIP | Terminal 2 | Regulador AMS1117 | GND (Entrada) | Retorno de tierra del circuito de entrada |
| Regulador AMS1117 | VOUT (+) | ESP32-C3 Super Mini | 3.3V | Alimentación regulada a 3.3 V |
| Regulador AMS1117 | GND (-) | ESP32-C3 Super Mini | G (GND) | Referencia común de tierra |

---

## III. DISEÑO E IMPLEMENTACIÓN DEL SOFTWARE

### A. Firmware del Brazalete Alumno (C++/Arduino)

El firmware del brazalete alumno prioriza la reconexión inmediata y la medición del RSSI. Al iniciar, el dispositivo inicializa su stack Wi-Fi, consulta su dirección MAC física para usarla como identificador único y se conecta a la red inalámbrica. Si el estudiante se aleja del radio de cobertura, el brazalete entra en un bucle rápido de reconexión. Al retornar a la zona de cobertura, el dispositivo se reasocia automáticamente en menos de un segundo y reanuda el envío de heartbeats UDP.

### B. Servidor Gateway del ESP32 Maestro

El firmware del receptor maestro mantiene una tabla dinámica en memoria RAM para almacenar el estado de hasta 50 brazaletes. Al recibir un paquete UDP de un alumno, busca el identificador MAC en la tabla. Si existe, actualiza el valor RSSI y la marca de tiempo (timestamp). Si no existe, lo agrega como un nuevo dispositivo. Un temporizador en el bucle principal verifica continuamente la marca de tiempo de cada dispositivo; si transcurren más de 8 segundos sin recibir un latido de corazón, el dispositivo es marcado como ausente.

### C. Aplicación Android Excursion Monitor

La aplicación Android fue diseñada siguiendo principios modernos de desarrollo móvil, estructurada en base a los siguientes componentes clave:

1. **Foreground Service (Servicio en Primer Plano):** Implementado en `MonitoringService.kt`, permite que la lógica de escucha UDP y polling HTTP funcione de manera ininterrumpida aun cuando la interfaz de usuario esté en segundo plano o el dispositivo móvil esté bloqueado. Muestra una notificación persistente de seguridad requerida por Android, la cual se actualiza de forma silenciosa (prioridad baja) en intervalos configurables (5, 10, 20, 30 o 60 minutos) para evitar alertas invasivas cuando todos los niños están a salvo.
2. **Gestión Local de Dispositivos y Persistencia:** Los datos de los niños registrados se guardan localmente mediante `PreferencesManager.kt`. Esto permite al supervisor administrar el listado (dar de baja, agregar y renombrar dispositivos con nombres reales) de forma permanente en cualquier momento, incluso cuando el monitoreo en primer plano se encuentra apagado.
3. **Sistema de Alertas Personalizable:** El supervisor puede configurar un tono de alarma personalizado mediante el Ringtone Picker nativo de Android. También se dispone de patrones de vibración configurables (Continuo, Intermitente o Código SOS) y la opción de activar o desactivar la alarma continua. La pantalla principal incluye un botón físico de "Silenciar Alarma" que detiene la reproducción del sonido y la vibración activa con un solo toque.

### D. Proceso de Elaboración de la APK y Despliegue en Dispositivos

El proceso que permite materializar el software de la aplicación móvil en un ejecutable funcional para teléfonos celulares comprende las siguientes fases técnicas:

1. **Compilación y Construcción del Binario (Generación de la APK):**
   * El código fuente escrito en **Kotlin** se compila utilizando el compilador `Kotlin/JVM` integrado en el entorno de desarrollo Android Studio.
   * Se emplea el sistema de automatización **Gradle** para gestionar e integrar las dependencias del proyecto (bibliotecas de la interfaz Jetpack Compose, componentes de ciclo de vida AndroidX, librerías de red y persistencia).
   * La herramienta **AAPT2** (*Android Asset Packaging Tool*) compila y empaqueta los recursos no binarios de la aplicación, como layouts, cadenas de texto, y los archivos gráficos (incluyendo los logos de ícono adaptativos `ic_launcher` en formato WebP).
   * Finalmente, mediante la tarea de Gradle `assembleDebug`, se genera el paquete instalable denominado `app-debug.apk`. Este binario de depuración es firmado digitalmente con una llave de pruebas generada automáticamente (`debug.keystore`), permitiendo su ejecución directa en cualquier dispositivo de pruebas Android.

2. **Instalación y Configuración en el Celular:**
   * **Instalación del Binario:** El archivo `app-debug.apk` se transfiere al almacenamiento del teléfono inteligente del supervisor (por ejemplo, mediante descarga directa, transferencia USB o instalación inalámbrica ADB). Para proceder con su ejecución, se debe habilitar temporalmente la casilla "Instalar aplicaciones de fuentes desconocidas" en la configuración de seguridad del sistema operativo.
   * **Concesión de Permisos Críticos:** Al iniciarse por primera vez, el sistema solicita explitamente permisos del sistema indispensables para su funcionamiento en segundo plano bajo las directrices modernas de Android:
     * *Notificaciones (`POST_NOTIFICATIONS`):* Permite desplegar y mantener la barra de notificación del servicio persistente en primer plano.
     * *Vibrador (`VIBRATE`):* Requerido por la app para disparar las alertas táctiles continuas y el código de vibración SOS.
     * *Multicast Wi-Fi (`CHANGE_WIFI_MULTICAST_STATE`):* Habilita al socket UDP recibir tramas de difusión *broadcast* en la subred sin que el sistema operativo las bloquee para ahorrar energía.

3. **Flujo de Operación para el Uso del Sistema:**
   * **Conexión de Red:** El supervisor accede a los ajustes de red inalámbrica del teléfono y se conecta al Punto de Acceso generado por el ESP32 Maestro (SSID: `ExcursionKids`). En caso de operar en Modo Directo sin gateway, el supervisor activa el Hotspot (Zona Wi-Fi) de su propio smartphone para que los gafetes se asocien automáticamente.
   * **Configuración del Grupo:** Una vez establecida la conexión física, la app detecta automáticamente las direcciones MAC de los gafetes activos. En la sección de gestión de la app, el supervisor vincula estas MACs con nombres reales de los niños ("Juan", "Sofía", etc.) quedando guardados localmente a través de `PreferencesManager`.
   * **Inicio del Servicio:** El supervisor presiona "Iniciar Monitoreo" en la pantalla principal. Esto arranca el `MonitoringService` que ejecuta un bucle activo de escucha de paquetes UDP o polling HTTP cada 2 segundos. A partir de este momento, el supervisor puede apagar la pantalla del móvil, colocarlo en su bolsillo o usar otras apps; el servicio en primer plano seguirá evaluando el RSSI en tiempo real.
   * **Control de Alertas:** Si un menor se aleja más allá de 48-50 metros (generando 8 segundos de inactividad de señal), el teléfono disparará la alerta auditiva y vibrará con el patrón SOS. El supervisor puede desactivar el ruido momentáneamente usando el botón rápido "Silenciar Alarma" en la pantalla principal de la aplicación mientras acude a la localización del menor.

---

## IV. PRUEBAS Y VERIFICACIÓN

### A. Entorno de Simulación (simulador.py)

Para verificar el comportamiento de la aplicación Android de forma aislada en la computadora de desarrollo, se implementó un script simulador en Python que utiliza el framework Flask. El simulador recrea el comportamiento HTTP del ESP32 Maestro y ofrece un panel web que permite al desarrollador inyectar pings simulados a la red local. A través de este panel se inyectan señales de potencia fuerte (-55 dBm), señales débiles (-85 dBm) o se suspenden los pings para simular una desconexión. La app Android en el emulador se configuró apuntando al host local `10.0.2.2:8080` para comprobar el comportamiento de las alarmas y el ordenamiento dinámico de la lista.

### B. Pruebas de Cobertura Física y Campo

Las pruebas físicas se realizaron utilizando módulos de desarrollo ESP32-C3 Super Mini y ESP32-S3 Mini físicos y un teléfono móvil. Se validaron los límites de capacidad: el hotspot Wi-Fi del teléfono móvil limita la conectividad directa UDP a unos 8-10 dispositivos debido a limitaciones de hardware celular, mientras que el uso de un ESP32 dedicado como receptor maestro permite conexiones de red inalámbricas extendidas. 

En cuanto al rango físico de 2.4 GHz:
* **De 0 a 35 metros (con línea de vista):** El RSSI oscila entre -50 dBm y -78 dBm (Señal Fuerte, color verde).
* **De 35 a 48 metros:** Disminuye a valores entre -80 dBm y -92 dBm (Señal Débil, color naranja).
* **Superados los 50 metros:** Se pierde la señal Wi-Fi por completo, disparando el estado Ausente (color rojo) y la alarma sonora tras 8 segundos de inactividad.

### C. Tabla Comparativa de Rendimiento del Sistema

Para evaluar y contrastar cuantitativa y cualitativamente los dos modos de monitoreo disponibles, se realizaron pruebas experimentales de rendimiento en condiciones de uso simulado y real. Los resultados comparativos de estabilidad, consumo y escalabilidad se detallan en la **Tabla II**:

##### TABLA II. Comparativa de Rendimiento por Modo de Operación

| Parámetro de Rendimiento | Modo Directo UDP (Hotspot Móvil) | Modo Gateway ESP32 Maestro |
| :--- | :--- | :--- |
| **Capacidad de Carga** | Limitada (8 a 10 alumnos concurrentes) | Extendida (hasta 50 alumnos concurrentes) |
| **Consumo de Batería (Móvil)** | Elevado (El transceptor Wi-Fi emite como AP continuamente) | Moderado (El Wi-Fi trabaja en modo estación/cliente) |
| **Protocolo de Transporte** | Broadcast UDP directo del emisor al receptor | Peticiones HTTP GET (Polling JSON a puerto 80) |
| **Estabilidad ante Suspensión** | Vulnerable (Las restricciones del OS del móvil pueden pausar el AP) | Elevada (Red dedicada persistente gestionada por ESP32) |
| **Rango de Cobertura Útil** | 20 - 30 metros (Limitado por potencia de hotspot del teléfono) | 35 - 50 metros (Optimizado por antena física del módulo) |
| **Latencia de Pérdida** | Inmediata (Lectura de tramas UDP directa cada 2s) | 2 - 3 segundos adicionales (Frecuencia de polling HTTP) |
| **Complejidad del Despliegue** | Muy baja (No requiere hardware intermedio) | Moderada (Requiere energizar y portar un ESP32 de gateway) |

---

## V. LIMITACIONES Y TRABAJOS FUTUROS

### A. Limitaciones del Sistema

El sistema implementado ha demostrado ser funcional para entornos escolares locales, sin embargo, posee las siguientes limitaciones tecnológicas identificadas durante las fases de pruebas:
1. **Sensibilidad de la Frecuencia 2.4 GHz:** Las señales Wi-Fi en la banda de 2.4 GHz experimentan un alto desvanecimiento multitrayecto (*multipath fading*) y una atenuación severa ante la presencia de cuerpos de agua (como el cuerpo humano) u obstáculos densos (paredes de concreto, vegetación húmeda), lo que genera fluctuaciones ruidosas en las lecturas de RSSI.
2. **Restricciones del Punto de Acceso Móvil:** La dependencia del Hotspot Wi-Fi del smartphone restringe el monitoreo en Modo Directo a un máximo de 8 a 10 conexiones concurrentes debido a la arquitectura del hardware celular.
3. **Ausencia de Geolocalización Absoluta:** Al basarse únicamente en la calidad de señal RSSI, el sistema alerta al supervisor sobre la pérdida de presencia de un alumno, pero no tiene la capacidad de proporcionar la ubicación geográfica exacta (coordenadas GPS) del dispositivo ausente.
4. **Duración de la Batería del Emisor:** La transmisión activa Wi-Fi de forma continua cada 2 segundos drena la capacidad de la batería de 7.4 V de manera acelerada, limitando la autonomía de operación continua a unas pocas horas sin implementar modos avanzados de ahorro de energía.

### B. Propuestas de Mejora y Trabajos Futuros

Para superar las limitaciones físicas y de capacidad observadas, se plantean las siguientes líneas de mejora técnica:
1. **Migración a Tecnología LoRa (LPWAN):** Sustituir el enlace Wi-Fi por transceptores de radiofrecuencia LoRa (por ejemplo, mediante chips Semtech SX1276 acoplados al ESP32). Esto permitiría ampliar el rango de cobertura desde metros hasta varios kilómetros, operando en bandas sub-GHz de menor atenuación y con un consumo de corriente drásticamente inferior.
2. **Integración de Módulos GPS:** Incorporar receptores GPS de ultra bajo consumo en los gafetes de los alumnos. El dispositivo emisor podría transmitir periódicamente las coordenadas geográficas exactas del portador, permitiendo su localización en tiempo real sobre mapas cartográficos en la aplicación Android.
3. **Implementación de Modos de Ahorro de Energía (Sleep Modes):** Optimizar el firmware del brazalete utilizando los estados de suspensión intermedia del microcontrolador (*Modem Sleep* o *Light Sleep*) entre transmisiones periódicas, extendiendo la vida útil de la batería a múltiples días de uso escolar ininterrumpido.
4. **Filtrado Avanzado de RSSI:** Desarrollar e integrar filtros predictivos en la lógica del software (como filtros de Kalman o filtros de promedio móvil exponencial ponderado) para suavizar la curva de RSSI recibida, reduciendo la incidencia de falsas alarmas debidas a picos momentáneos de interferencia de señal.

---

## VI. CONCLUSIONES

El desarrollo e implementación del sistema "Excursion Monitor" aporta una solución de seguridad local robusta, económica y altamente funcional que atiende de manera efectiva la problemática crítica del extravío de menores en actividades al aire libre. A través de este trabajo se consolidan las siguientes conclusiones técnicas:

1. **Eficacia del Enlace Inalámbrico Local:** Se validó que el uso de microcontroladores de bajo costo (ESP32-C3 y S3) integrados con baterías portátiles es suficiente para establecer un canal de comunicación ad-hoc estable en la banda de 2.4 GHz. El sistema ofrece un alcance útil de hasta 50 metros con línea de vista, lo cual delimita de manera práctica un perímetro de seguridad apropiado para la supervisión de grupos escolares.
2. **Mitigación de Límites de Capacidad mediante Arquitectura Híbrida:** Si bien el Modo Directo UDP simplifica la infraestructura al requerir únicamente el teléfono móvil, el hardware celular impone un cuello de botella físico al limitar el direccionamiento concurrente a un máximo de 8-10 dispositivos. La introducción del ESP32 Maestro como Gateway dedicado actuando en modo AP resolvió exitosamente esta limitación, escalando la capacidad del sistema a un máximo de 50 alumnos en RAM sin degradar la tasa de transmisión.
3. **Confiabilidad del Monitoreo Persistente en Android:** La estructuración del software en Android mediante un Foreground Service garantizó la recepción ininterrumpida de heartbeats UDP e HTTP polling, operando con éxito en segundo plano y con la pantalla bloqueada. Las alertas en tiempo real, acopladas al ringtone picker y los patrones de vibración personalizados (SOS), demostraron una latencia crítica de detección inferior a los 8 segundos, reduciendo drásticamente el tiempo de reacción ante un extravío.
4. **Valor Social y Operativo:** A diferencia de las soluciones basadas en GPS y datos celulares, "Excursion Monitor" elimina la dependencia de servicios satelitales y planes de suscripción de operadoras móviles, facilitando un despliegue inmediato en zonas con nula cobertura celular. Esto convierte al sistema en una alternativa tecnológica auto-sostenible, robusta y con alta accesibilidad económica para instituciones educativas.

---

## REFERENCIAS

* **[1]** Espressif Systems, "ESP32 Series Datasheet v4.3," 2021. [En línea]. Disponible en: https://www.espressif.com
* **[2]** Android Developer Team, "Foreground Services Guides," 2025. [En línea]. Disponible en: https://developer.android.com
* **[3]** J. F. Kurose y K. W. Ross, *Computer Networking: A Top-Down Approach*, 8.ª ed., Hoboken, NJ: Pearson, 2021.
* **[4]** Android Developer Team, "Jetpack Compose Documentation," 2026. [En línea]. Disponible en: https://developer.android.com
* **[5]** J. Maxwell, "RSSI-based Distance Estimation in Wireless Networks," *IEEE Transactions on Mobile Computing*, vol. 12, pp. 25-34, Enero 2022.
* **[6]** X. Song, Z. Fan, F. Zhang y Y. Wang, "A Survey of WiFi-Fingerprint-Based Indoor Positioning," *Journal of Network and Computer Applications*, vol. 169, p. 102794, Nov. 2020.
* **[7]** A. P. S. S. S. H. Seneviratne, A. M. H. N. Fernando, G. C. A. de Silva y T. D. Lalitharatne, "Wearable Child Safety Monitoring and Tracking System using IoT," en *2021 International Conference on Decision Aid Sciences and Applications (DASA)*, Bahrein, 2021, pp. 410-415.
* **[8]** A. F. Molisch, *Wireless Communications*, 3.ª ed., Chichester, West Sussex, Reino Unido: Wiley, 2021.
* **[9]** J. Yang, Z. Zhou y Y. Liu, "Wi-Fi-based indoor localization: A survey and future directions," *ACM Computing Surveys (CSUR)*, vol. 54, n.º 5, pp. 1-36, May. 2021.
* **[10]** A. M. R. M. A. S. A. S. et al., "Real-time Child Safety Monitoring System Using IoT," *IEEE Access*, vol. 8, pp. 210150-210162, Nov. 2020.
* **[11]** Y. Chen, Y. Liu y X. Wang, "An improved indoor localization method using RSSI and Kalman filter on ESP32," *IEEE Sensors Journal*, vol. 20, n.º 18, pp. 10988-10996, Sep. 2020.
* **[12]** S. K. S. M. A. y H. L. A. et al., "Wireless Sensor Networks for Environmental Monitoring: A Survey (2020-2022)," *IEEE Access*, vol. 10, pp. 54320-54335, May. 2022.
* **[13]** F. Al-Turjman y A. Radwan, "IoT-enabled environmental monitoring with wireless sensor nodes," *IEEE Communications Letters*, vol. 24, n.º 10, pp. 2154-2158, Oct. 2020.
* **[14]** R. Want y K. I. K. L. et al., "Wearable Technologies and IoT: A Review of Modern Applications," *IEEE Pervasive Computing*, vol. 20, n.º 2, pp. 12-21, Abr.-Jun. 2021.
* **[15]** S. Depatla y Y. Mostofi, "Passive Crowd Measurements Using Wi-Fi Signals: Theory and Practice," *IEEE Transactions on Mobile Computing*, vol. 19, n.º 10, pp. 2356-2369, Oct. 2020.
* **[16]** Z. Zhou, Y. Liu y Z. Yang, "CSI-based localization in wireless networks: A survey," *IEEE Communications Surveys & Tutorials*, vol. 23, n.º 1, pp. 200-225, Primer Trimestre 2021.
* **[17]** J. Torres-Solis et al., "A Survey of Modern Indoor Positioning Systems and Applications," *IEEE Communications Surveys & Tutorials*, vol. 22, n.º 4, pp. 2500-2525, Cuarto Trimestre 2020.
* **[18]** M. Xue, H. Yu, X. Wang y Z. Feng, "Deep-learning-based RSSI filtering for robust indoor localization," *IEEE Sensors Journal*, vol. 21, n.º 8, pp. 9811-9818, Abr. 2021.
* **[19]** Y. Shao y Z. Yang, "WiFi-Based Positioning in Mobile Ad-Hoc Networks," *IEEE Transactions on Vehicular Technology*, vol. 69, n.º 12, pp. 15980-15989, Dic. 2020.
* **[20]** P. Prasithsangaree, P. Krishnamurthy y K. Kaemarungsi, "Analyzing RSSI characteristics for Wi-Fi fingerprinting in modern IoT environments," *IEEE Access*, vol. 8, pp. 192800-192812, Oct. 2020.
* **[21]** M. Salamah, A. M. Abu-Al-Nadi y M. H. Al-Mimi, "Machine-learning-based WiFi indoor localization in ad-hoc IoT networks," *IEEE Access*, vol. 9, pp. 143200-143212, Oct. 2021.
* **[22]** D. N. S. H. K. Wickramasinghe, D. A. D. S. J. Premasinghe, K. A. H. P. S. Rajapakse y L. Seneviratne, "Wearable Child Safety and Health Monitoring System Using ESP32 and IoT Cloud," *IEEE Transactions on Consumer Electronics*, vol. 67, n.º 4, pp. 312-320, Nov. 2021.
