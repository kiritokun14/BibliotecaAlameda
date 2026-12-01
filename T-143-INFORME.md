# T-143 · Despliegue y verificación de la versión aprobada

Sprint 7 · 30 de noviembre de 2026 · Titular Luis · Apoyo Valeria · Revisor Roberto.

## Versión y destino

| Campo | Registro |
|---|---|
| Versión aprobada en T-142 | `main` en `1aee5de72277914a8d0aa1937d31b067a9d0efce`, confirmada por Luis el 30/11/2026. Incluye `0d71c24` de `boba`. |
| Base de datos y autenticación | CECANbd, proyecto `wggybysntrpnkfaefvxj`. [Panel del proyecto](https://supabase.com/dashboard/project/wggybysntrpnkfaefvxj) |
| Servidor de aplicación | Pendiente. El equipo confirmó que dispone de Supabase. El repositorio requiere un servidor Python para FastAPI y un origen web HTTPS para la compilación de Vite. |
| URL pública del portal | Pendiente de alojamiento y publicación. |
| Entorno de verificación | Pendiente de un proyecto o rama de pruebas con esquema vigente, Auth y datos ficticios propios. |
| T-138 y revisión | T-138 y T-142 son las predecesoras oficiales. Queda pendiente adjuntar la evidencia de T-138 y registrar la revisión de Roberto. |

El proyecto administrado de Supabase cubre Postgres, Auth y Storage. Sus Edge Functions ejecutan TypeScript en Deno. El backend de este commit arranca con Uvicorn y el frontend solicita `/api` en el mismo origen. Para publicar el artefacto aprobado se necesita un alojamiento que ejecute FastAPI y sirva el frontend o un proxy que reúna ambos. [Edge Functions de Supabase](https://supabase.com/docs/guides/functions) · [Dominios de Supabase](https://supabase.com/docs/guides/platform/custom-domains) · [Arranque del repositorio](README.md) · [Cliente web](Front/src/servicios/api.ts)

## Preparación de la publicación

1. Construir el frontend con `npm ci` y `npm run build` desde el commit aprobado. Para el backend, instalar `Back/requirements.txt` y arrancar `Back.main:app` con Uvicorn.
2. Configurar el servidor HTTPS para servir `Front/dist` y devolver `index.html` en rutas internas del portal. Enviar `/api/*` a FastAPI con el prefijo público `/api` y ajustar cómo se reenvía según el proxy. La API debe conservar sus errores JSON y el frontend debe cargar al recargar una ruta interna.
3. Configurar el origen publicado en `FRONTEND_URL` y los retornos de Supabase Auth de ese entorno. Inyectar credenciales desde el alojamiento y confirmar el nivel del esquema con el equipo de base de datos. Verificar que la compilación y los logs estén libres de secretos. [Retornos de Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls) · [Migraciones del repositorio](Supabase/README.md)
4. Ejecutar el guion con un proyecto o rama aislada sin datos de CECANbd. Preparar dos cuentas lectoras ficticias, una cuenta ficticia de personal con el permiso efectivo necesario, una actividad ficticia publicada y otra en borrador. Puede usarse la semilla del repositorio en una base vacía de pruebas. En CECANbd, el repositorio indica reservar las semillas y sus scripts de limpieza para las bases de pruebas. [Datos de prueba y migraciones](Supabase/README.md#datos-de-prueba) · [Aislamiento de ramas en Supabase](https://supabase.com/docs/guides/deployment/branching)
5. Registrar la versión previa y el mecanismo de regreso del alojamiento antes de promover. Después de publicar, repetir salud, carga de portada y el guion de los tres perfiles. Si falla una comprobación bloqueante, recuperar la versión previa y repetir salud y la agenda. El punto de arranque de T-115 queda fuera del SHA aprobado y se verificó aparte. La receta de reversión de T-115 sirve de referencia para el alojamiento que se elija. [Informe T-115](T-115-INFORME.md#reversión)

## Guion de aceptación en la URL publicada

Usar una compilación de producción y sesiones independientes. Grabar el resultado esperado y observado de cada fila, fecha, URL, SHA y captura o estado HTTP. Guardar capturas solo de las entidades ficticias y omitir cookies, credenciales y encabezados de autorización.

| Caso | Recorrido con datos ficticios | Resultado que acredita el caso | Estado en el alojamiento |
|---|---|---|---|
| D01 · Plataforma | Abrir `/`, recargar `/eventos`, solicitar el JS de la portada y consultar `/api/salud`, `/api/salud/bd` y `/api/ruta-inexistente`. | HTTPS válido, portada y activo 200, dos controles de salud 200 y ruta de API inexistente 404 en JSON. Verificar los logs de arranque. | Pendiente |
| V01 · Visitante | Sin sesión, abrir `/eventos`, seleccionar la actividad publicada y recargar su ficha. Comparar con `/api/actividades/publicas` en el entorno aislado. | La actividad publicada aparece con horario y sala de la semilla. El borrador se excluye. La ficha abre al recargar. | Pendiente |
| V02 · Visitante | Abrir una sección de cuenta y una ruta de personal desde una sesión anónima. | El portal solicita iniciar sesión o bloquea el acceso. La API protegida rechaza la consulta sin credenciales. | Pendiente |
| C01 · Cuenta | Ingresar en `/iniciar-sesion` como cuenta de pruebas A. En `/mi-perfil/datos`, cambiar un contacto ficticio, recargar y restaurar el valor inicial. | El cambio persiste en A después de recargar y el perfil conserva sus permisos. | Pendiente |
| C02 · Cuenta | Abrir `/mi-perfil/eventos` como A. Cerrar sesión, entrar como B y repetir. Intentar acceder al panel como B. | A ve su inscripción ficticia y B solo sus datos. B queda sin acceso al panel de personal. | Pendiente |
| P01 · Personal | Entrar con la cuenta ficticia autorizada a `/admin/actividades/asistencia`. Abrir la sesión ficticia asignada, registrar una asistencia y comprobarla después de recargar. | El personal ve el ámbito asignado, guarda la asistencia y vuelve a leer el cambio. | Pendiente |
| P02 · Personal | Con una cuenta ficticia autorizada a estadísticas, abrir `/admin/administracion/estadisticas`, elegir el periodo de la actividad y descargar el CSV. Preparar inscritos y asistentes distintos. | Las dos cifras aparecen separadas y el CSV solo incluye agregados, sin datos personales. | Pendiente |

El Resumen general del panel aún contiene datos de demostración para varios roles. La evidencia de personal debe salir de asistencia o estadísticas con las cuentas ficticias del entorno de pruebas. El parámetro de simulación funciona en desarrollo. [Resumen del panel](Front/src/pages/admin/resumen/Resumen.tsx#L94) · [Control de simulación](Front/src/servicios/simulacion.ts)

## Evidencia y estado de entrega

Se extrajo el SHA aprobado a una carpeta temporal y se ensayó con Python 3.15.1, Node 26.13.1 y npm 11.20.0. Se usó el archivo de dependencias fijadas, con el backend apuntado a una dirección local de prueba. Las suites usaron datos de prueba y dependencias simuladas.

| Comprobación local del SHA aprobado | Resultado |
|---|---|
| Instalación limpia del frontend y compilación | `npm ci` y `npm run build` correctos. El HTML inicial referencia `assets/index-iydMkzOl.js`. |
| Backend | 333 pruebas aprobadas. 20 pruebas de inscripciones se omitieron porque requieren un PostgreSQL de pruebas. |
| Frontend | 430 pruebas aprobadas. Se omitió la medición manual de latencia que requiere una sesión de prueba. |
| SHA-256 de `dist/index.html` | `EAE4E0A26446A2BE778AC7D9050002D6B683F1D2632A2E4DFA7BB9DE72C6E6A0` |
| SHA-256 de `dist/assets/index-iydMkzOl.js` | `FEAE5EBA93FA6B2FD948D97723C236DF22A680110B4CF2AA789BDA28BD260AFB` |

La aceptación en navegador sobre la URL publicada se registra en el guion de arriba cuando exista el alojamiento. Las pruebas locales cubrieron contratos de agenda, registro, edición propia, acceso al panel, asistencia y estadísticas.

**Bloqueo de publicación.** Falta un servidor que ejecute Python/FastAPI y sirva el frontend en HTTPS. La URL de despliegue y las filas de aceptación siguen pendientes. CECANbd queda identificado como el servicio de datos y Auth. La sesión de trabajo no ejecutó migraciones, semillas ni cambios de configuración en ese proyecto.

**Revisión de Roberto pendiente.** Adjuntar este informe a la tarjeta y registrar la revisión junto con el SHA, la URL de publicación y los resultados del guion cuando se habilite el servidor.

Fuentes de alcance. [Lista oficial · fila de T-143](https://docs.google.com/spreadsheets/d/1usYlWgiBeOwlDf1NIwQe5tK2_5Gt2qr7ATMrRmLq4oU/edit#gid=1241699155&range=A145:K145) · [Diagrama de red](https://drive.google.com/file/d/1kR7ow9PLDXGeYUVTbA911axrxoU55zvF/view)
