# T-115 · Entorno de despliegue del portal

Sprint 6. Titular Luis, apoyo Roberto y revisión de Aldahir. Predecesora T-112.

## Construcción de una versión

Prepara un directorio por versión desde el commit aprobado. Conserva el commit, los archivos compilados y la configuración con la que se publicó. Ejecuta los siguientes comandos en PowerShell desde la raíz de esa versión. Se usan las dependencias fijadas en `Back/requirements.txt` y `Front/package-lock.json`.

```powershell
uv venv --python 3.15.1 .venv
uv pip sync --python .\.venv\Scripts\python.exe Back\requirements.txt
uv pip check --python .\.venv\Scripts\python.exe
cd Front
npm.cmd ci
npm.cmd run build
cd ..
```

El resultado del frontend es `Front/dist`. Inyecta las variables de Supabase del entorno en el backend. Los ejemplos de ambos componentes describen las integraciones opcionales. Configura `FRONTEND_URL` con el origen HTTPS del portal y autoriza en Supabase Auth los retornos de confirmación y recuperación para ese origen. Para la compilación, `VITE_KOHA_URL` corresponde a la dirección pública del catálogo cuando está disponible. [Compilación de Vite](https://vite.dev/guide/static-deploy.html) · [Retornos de Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)

## Arranque y salud

```powershell
.\.venv\Scripts\python.exe -m uvicorn Back.despliegue:app --host 127.0.0.1 --port 8000 --access-log
```

Ese proceso sirve el frontend y la API desde el mismo origen. El frontend compilado se busca en `Front/dist`, o en `PORTAL_DIST` cuando se configura otra ruta. Las rutas del portal cargan el frontend y `/api/*` conserva las respuestas de FastAPI. El proxy HTTPS del alojamiento debe reenviar las solicitudes conservando `/api` en la ruta. Uvicorn también admite un certificado y una clave mediante `--ssl-certfile` y `--ssl-keyfile`. [Opciones de Uvicorn](https://uvicorn.dev/settings/)

| Comprobación | Resultado que habilita la versión |
|---|---|
| `GET /` y una ruta interna como `/eventos` | HTTP 200 con HTML, y la ruta interna abre al recargar. |
| Un archivo JavaScript referenciado por la portada | HTTP 200 con el tipo de contenido del archivo. |
| `GET /api/salud` | HTTP 200 con `estado: disponible`. |
| `GET /api/salud/bd` | HTTP 200 con `estado: conectada`. Un 503 indica que la conexión debe revisarse. |
| `GET /api/actividades/publicas?limite=1` | HTTP 200 con respuesta JSON de la agenda. |
| `GET /api/ruta-inexistente` | HTTP 404 en JSON. |
| Logs del proceso | Inicio de Uvicorn y estados de las solicitudes de salud en stdout y stderr. |

## Reversión

1. Mantén preparada la última versión verificada, con su frontend compilado, sus dependencias y sus variables. Registra qué versión atiende tráfico antes del cambio.
2. Arranca la candidata como una sola unidad de frontend y API. Comprueba HTTPS, los endpoints de salud y una consulta pública en el mismo origen. Registra la identificación del artefacto y los resultados de los logs.
3. Si una comprobación falla tras promover la candidata, dirige el tráfico de nuevo a la versión previa. En una instalación con un solo proceso, detén el proceso candidato y vuelve a ejecutar el comando de arranque desde el directorio de la versión previa, con el mismo puerto y las variables de esa versión.
4. Repite las comprobaciones de inicio, salud y agenda. Verifica que el HTML vuelva a referenciar los archivos compilados de la versión previa. Conserva los logs de ambas versiones para localizar el fallo. Si el cambio incluye SQL, verifica por separado que el esquema instalado admita ambas versiones de aplicación.

## Evidencia del 29 de noviembre de 2026

El ensayo se hizo en un proceso aislado de Uvicorn sobre `127.0.0.1`. Se compiló `28e7405` y `0d71c24` desde archivos limpios, con el mismo punto de arranque T-115 para ambas versiones. Se usó la clave publicable de Supabase para comprobar la agenda real y la salud de la base mediante lecturas. La configuración de prueba dejó desactivado el procesador SMTP.

| Criterio | Resultado observado |
|---|---|
| Build y arranque reproducibles | `npm ci` y `npm run build` pasaron para las dos versiones con Node 26.13.1 y npm 11.20.0. Una instalación limpia con Python 3.15.1 instaló las 41 dependencias fijadas. `uv pip check` y el arranque de Uvicorn pasaron. |
| HTTPS en el entorno disponible | El cliente verificó el nombre del servidor y la cadena contra una autoridad temporal de pruebas. Las tres etapas usaron el mismo origen HTTPS y negociaron TLS 1.3. |
| Frontend, API y salud | El HTML, el JavaScript y una ruta interna respondieron 200. Tanto `/api/salud` como `/api/salud/bd` respondieron 200 en las tres etapas. La agenda devolvió JSON con una actividad. Los logs registraron el arranque, las respuestas y el cierre de cada proceso. Ante una base inaccesible en el ensayo adicional, liveness conservó 200 y `/api/salud/bd` respondió 503. |
| Reversión ensayada | El orden fue `28e7405` → `0d71c24` → `28e7405`. El SHA-256 del JavaScript cambió de `0bb11fe95061…` a `c4213c50818b…` y volvió a `0bb11fe95061…`. Una consulta anónima a la ruta de HU-22 respondió `404 → 401 → 404`, lo que confirmó también el cambio de API. Tras la reversión, la agenda y los dos controles de salud respondieron 200. |

Las cuatro pruebas específicas del arranque pasaron. En la suite general del backend pasaron 325 pruebas y se omitieron 20 casos de inscripciones que requieren `HU19_TEST_DSN`.

Quedan la revisión de Aldahir y repetir la comprobación de HTTPS y salud cuando esté disponible la URL del alojamiento de T-112. La evidencia anterior corresponde al ensayo local.
