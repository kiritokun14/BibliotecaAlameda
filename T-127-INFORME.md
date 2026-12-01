# T-127 · Tiempos de respuesta y consumo del portal

Sprint 6. Titular Luis, apoyo Roberto y revisión de Valeria. Predecesoras T-115 y T-120.

## Entorno de medición

- Portal compilado desde `boba` en `0d71c24`, con el arranque local de [T-115](T-115-INFORME.md). El archivo inicial de JavaScript es `index-DnAWL1v_.js`.
- Windows, compilación 26200, AMD Ryzen 7 3700X, 16 procesadores lógicos y 31.92 GiB de RAM. Python 3.15.1 y Node 26.13.1.
- Ambos ensayos usan datos de prueba y conexiones dentro del equipo. Se ejecutan por separado para evitar competencia de recursos. El ensayo del servidor conserva el flujo HTTP del portal hacia un Supabase simulado. El del navegador mide la compilación del frontend con respuestas de prueba y excluye las dependencias de red externas.
- El ensayo mide las rutas públicas de la carga descrita. Medir la latencia remota de Supabase, la autenticación y otros recorridos requiere el entorno integrado de T-120.

## Cómo leer los resultados

- **Servidor.** P50 es la mediana. P95 es el tiempo en el que terminó el 95 % de las solicitudes medidas. Las solicitudes por segundo corresponden al escenario ensayado. La memoria del proceso se mide como RSS, es decir, memoria residente.
- **Navegador.** Se mide la descarga de una visita sin caché y otra consecutiva con caché. LCP es el tiempo hasta que Chrome dibuja el elemento de contenido más grande de la vista. El heap es la memoria utilizada por JavaScript en la pestaña. El tiempo del hilo principal mide procesamiento durante la navegación. El perfil móvil es una emulación de pantalla, red y CPU en el mismo equipo. [Métricas de Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/tot/Performance/) · [Emulación de CPU](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate)

## Reproducción

Compila `Front/dist` e instala las dependencias de Python con la receta de [T-115](T-115-INFORME.md). Ejecuta los ensayos en turnos separados, desde la raíz del repositorio.

```powershell
.\.venv\Scripts\python.exe tools\medir_servidor.py --dist Front\dist --segundos 4

$dependenciasT127 = Join-Path $env:TEMP 't127-dependencias'
npm.cmd install --prefix $dependenciasT127 --no-save --no-package-lock --ignore-scripts playwright-core@1.65.1
$env:T127_PLAYWRIGHT_DIR = Join-Path $dependenciasT127 'node_modules\playwright-core'
$env:T127_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node tools\medir_navegador.mjs Front\dist 3
```

El ensayo de Chrome usa `playwright-core` 1.65.1 instalado aparte. El script de servidor guarda el resumen y las solicitudes individuales en el directorio temporal que imprime. El script de navegador devuelve el resumen y sus muestras como JSON por la salida estándar.

## Resultados del servidor · 29 de noviembre de 2026

Se inició Uvicorn con un proceso y HTTP/1.1 local. Tras un segundo de calentamiento, cada nivel duró unos cuatro segundos. Cada cliente alternó la agenda, el HTML, el JavaScript inicial y `/api/salud`, con tres consultas de agenda en cada ciclo de seis solicitudes. El PostgREST simulado respondió con 12 actividades y una demora fija de 15 ms en la agenda. La memoria residente después del calentamiento fue de **106.59 MiB**.

| Clientes concurrentes | Solicitudes | Errores | Solicitudes/s | P50 (ms) | P95 (ms) | P95 agenda (ms) | CPU promedio del proceso (% de 1 lógico) | RSS pico (MiB) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 159 | 0 | 39.48 | 42.95 | 61.92 | 68.25 | 67.13 | 114.43 |
| 5 | 611 | 0 | 149.36 | 47.94 | 75.69 | 91.93 | 292.96 | 167.60 |
| 10 | 926 | 0 | 228.13 | 53.54 | 91.83 | 118.80 | 473.10 | 196.23 |
| 20 | 1 169 | 0 | 284.45 | 72.63 | 159.74 | 197.09 | 626.20 | 305.23 |

En total respondieron **2 865 solicitudes sin errores**. De 10 a 20 clientes, el rendimiento aumentó un 25 % y el p95 de la mezcla subió un 74 %. El escenario de 20 clientes consumió el equivalente a **6.26 procesadores lógicos**, alrededor del **39 %** del equipo de prueba. Los picos de RSS corresponden al mismo proceso, muestreado cada 50 ms durante la secuencia. Una prueba sostenida queda pendiente para evaluar memoria a largo plazo o capacidad operativa.

**Defecto del instrumento detectado y corregido.** El primer intento tomó el PID del lanzador de Python en Windows. El ensayo definitivo usa el PID que Uvicorn registra como proceso servidor. Los recursos de la tabla provienen de ese proceso. El log registró un cierre normal.

## Resultados del navegador · 29 de noviembre de 2026

Se midieron Inicio (`/`) y Agenda (`/eventos`) en Chrome 158.0.8127.38. El perfil de escritorio usó 1366 × 768 píxeles con CPU y red sin límites adicionales. El perfil móvil emuló una pantalla táctil de 390 × 844 con densidad 2×, CPU ralentizada 4×, 80 ms de latencia, 4 Mbps de descarga y 1 Mbps de subida. La Agenda usó seis actividades de prueba y cada recorrido comprobó que su contenido principal estuviera visible.

Cada fila muestra la mediana de tres visitas equivalentes. Cada pareja de visita y recarga compartió caché y empezó en un contexto nuevo de Chrome. La transferencia incluye el documento y recursos locales informados por `transferSize`. El servidor de prueba no comprime las respuestas y permite que Chrome revalide los archivos en caché. El proxy de aislamiento rechazó la fuente externa de Google Fonts, por lo que Chrome usó las fuentes disponibles localmente.

| Perfil | Página | Caché | Transferencia | LCP (s) | Tiempo del hilo principal (ms) | Heap de JavaScript (MiB) |
|---|---|---|---:|---:|---:|---:|
| Escritorio | Inicio | Primera visita | 1.64 MiB | 0.260 | 392.5 | 5.74 |
| Escritorio | Inicio | Recarga | 5.52 KiB | 0.104 | 208.0 | 9.34 |
| Escritorio | Agenda | Primera visita | 1.78 MiB | 0.536 | 251.0 | 5.76 |
| Escritorio | Agenda | Recarga | 4.60 KiB | 0.420 | 118.9 | 10.01 |
| Móvil emulado | Inicio | Primera visita | 1.64 MiB | 3.968 | 1 857.0 | 5.97 |
| Móvil emulado | Inicio | Recarga | 5.52 KiB | 0.824 | 969.5 | 9.84 |
| Móvil emulado | Agenda | Primera visita | 1.78 MiB | 3.492 | 1 489.4 | 6.41 |
| Móvil emulado | Agenda | Recarga | 4.60 KiB | 0.676 | 640.6 | 9.98 |

Las **24 navegaciones** completaron el recorrido con métricas de renderizado, sin errores HTTP locales ni excepciones de JavaScript. La mayor demora observada por escenario fue la primera visita móvil a Inicio. Al recargar con caché, el LCP móvil quedó por debajo de un segundo en la mediana de ambas páginas. El tiempo del hilo principal incluye el efecto de la ralentización emulada y el heap es una instantánea de JavaScript después de cada navegación.

**Defectos del instrumento detectados y corregidos.** Se corrigió el patrón con el que DevTools aplica los límites de red. El ensayo definitivo esperó las mediciones de primer contenido visible y LCP antes de recoger cada muestra.

## Peso de los recursos iniciales

Los archivos JavaScript y CSS que declara el HTML inicial suman **1 074 846 bytes** sin compresión. De ellos, **527 499 bytes** son CSS. Una prueba de gzip hecha sobre esos mismos archivos produjo **234 148 bytes**. Esa cifra estima únicamente la compresión de los recursos iniciales y deja las imágenes, las consultas de API y los encabezados a la medición de la navegación.

## Estado de revisión

El informe y los scripts reproducibles quedan en `boba`. Los ensayos locales terminaron con datos sintéticos. Quedan pendientes la revisión de Valeria y la validación en el entorno integrado de T-120. La medición del dispositivo corresponde a Chrome emulado, con memoria de JavaScript y tiempo de procesamiento. Una prueba en un teléfono físico permitiría medir también la memoria total del navegador y el consumo de batería.
