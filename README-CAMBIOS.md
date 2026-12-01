# Cambios de Biblioteca Alameda

Este documento resume los cambios del parche `biblioteca-alameda-ajustes.patch` y los ajustes posteriores en la rama `main`. El estado final del ranking muestra los nombres de pila del perfil.

## Inicio y ranking semanal

- Los bloques de Inicio alternan verde y guinda sobre fondos verde claro y crema. Se conserva el orden de las secciones, el espacio después de la portada y la alternancia de los adornos.
- El ranking usa un encabezado verde oscuro y una tabla crema. Muestra el periodo, hasta diez filas y las columnas Puesto, Nombre y Participaciones verificadas. Las cuentas con el mismo conteo comparten puesto. Si hay empate en el primer lugar, aparece «Empate en primer lugar» y ambas filas reciben el mismo distintivo dorado.
- El conteo semanal va del lunes al domingo en horario de Tepic. Entran automáticamente las cuentas adultas activas desde su primera participación verificada. Los menores quedan fuera de la clasificación pública. El reinicio semanal conserva las insignias acumuladas.
- La tabla muestra el nombre de pila registrado en el perfil y prescinde de apellidos, correos e identificadores. La vista con sesión marca la fila propia con «Tú», incluso si hay nombres repetidos. «Tu semana» muestra el puesto y el conteo personal aunque la cuenta quede fuera del top diez. En móvil aparece encima de la tabla y en escritorio, a la derecha.
- En «Mi progreso» se conserva la opción de compartir insignias y se puede activar «Ocultar mi posición del ranking». Ocultarse quita la fila de la clasificación pública y mantiene el conteo personal.
- El enlace a `/#ranking-semanal` desplaza Inicio hasta la clasificación.

Archivos principales en [Inicio](Front/src/pages/publico/inicio/), [Mi progreso](Front/src/pages/publico/perfil/CompartirInsignias.tsx), [servicio de progreso](Front/src/servicios/progreso.ts) y [API de recompensas](Back/recompensas.py).

## Propuestas y reservas de espacios

- Al pasar de una propuesta a la solicitud de espacio, se conserva el formulario en el flujo de regreso. Se puede volver a la propuesta y consultar el folio de la solicitud.
- Al preparar la publicación de una propuesta aprobada, el formulario consulta el folio `SE-…` en la base. La búsqueda exige que coincidan la persona proponente, el espacio, la fecha y las horas exactas de inicio y fin. Si la persona tiene varias reservas, el horario seleccionado determina cuál coincide.
- Al publicar, Supabase comprueba de nuevo la programación, vincula la reserva aprobada con la sesión y mantiene el bloqueo para otras ocupaciones. Reintentar la publicación devuelve la actividad existente y evita duplicados.
- El formulario muestra mensajes separados para una propuesta sin aprobación, una reserva incompatible, una versión desactualizada y un conflicto de horario.

Archivos principales en [Proponer](Front/src/pages/publico/proponer/), [Espacios](Front/src/pages/publico/espacios/), el [formulario de publicación](Front/src/pages/admin/atencion/propuestas/PublicarPropuesta.tsx), la [API de propuestas](Back/propuestas.py) y [las pruebas SQL](Supabase/pruebas_publicacion_propuestas.sql).

## Asistente móvil

- El chat permanece abierto al enviar una pregunta escrita o tocar una sugerida.
- Al abrir una fuente citada en móvil, el panel se minimiza. La conversación se conserva en la pestaña y, al reabrirlo, se recupera la posición de lectura.
- Se mantienen los controles manuales de minimizar y cerrar. En escritorio, un enlace abierto desde la ventana expandida conserva el comportamiento de contraer el panel.

Archivos principales en [el asistente](Front/src/components/asistente/) y [el botón del portal](Front/src/components/portal/BotonAsistente.tsx).

## Asistencia y pie de página

- En el panel de asistencia, «Todos presentes» y «Todos ausentes» se aplican a las marcas editables. La corrección de marcas registradas sigue su flujo con historial.
- En el pie, «Equipo de desarrollo» contiene solo los cinco nombres indicados. 

Archivos principales en [Asistencia.tsx](Front/src/pages/admin/actividades/Asistencia.tsx) y [Portal.tsx](Front/src/components/portal/Portal.tsx).

## Actualizaciones de Supabase

En una instalación existente, ejecuta cada script actualizado por separado y completo desde el SQL Editor de Supabase, según la función que quieras actualizar.

| Script | Qué actualiza | Requisitos |
| --- | --- | --- |
| [publicacion_propuestas.sql](Supabase/publicacion_propuestas.sql) | Consulta y vinculación automática de la reserva durante la publicación | Agenda de actividades, atención de espacios y resolución institucional de propuestas |
| [ranking_insignias.sql](Supabase/ranking_insignias.sql) | Ranking público con nombres de pila, resumen personal y opción de ocultarse | `insignias_progreso.sql` aplicado |

El script del ranking reemplaza las funciones, elimina la función antigua de autorización y activa RLS en las tablas privadas del ranking. Conserva las preferencias de ocultamiento, las participaciones verificadas y las insignias acumuladas. Para verificar el resultado después de aplicarlo, consulta `SELECT public.ranking_insignias_semanal();`. Debe devolver `inicio`, `fin` y `puestos`. Cada fila incluye `puesto`, `nombre` y `participaciones`.

## Verificación realizada

- Frontend. Pasaron el lint, la compilación y 424 pruebas. Se omitió una prueba.
- Backend. En la revisión general pasaron 330 de 350 pruebas. Se omitieron 20.
- PostgreSQL aislado. Pasaron las pruebas de publicación con reserva, reintento sin duplicados, progreso acumulado, reaplicación del ranking, empate, privacidad y nombres repetidos.
- Edge. Se probó Inicio en escritorio y a 390 px, incluidos el empate, un nombre largo sin desbordamiento, una cuenta fuera del top y la marca privada «Tú». Se probaron preguntas escritas y sugeridas, apertura de fuentes y restauración de la lectura en el chat móvil.
- La revisión general verificó el ranking público contra el backend local configurado antes del último cambio de alias a nombres. El contrato actualizado de nombres se verificó en PostgreSQL aislado y en el navegador con datos de prueba.
