-- Imagen de la actividad elegida del carrusel (propuestas de usuarios, Valeria, 1 dic 2026).
-- Quien propone un evento o club elige una foto de la biblioteca en un carrusel. La elección viaja, como el resto
-- de los datos complementarios, en el pie de la descripción de la propuesta («Imagen elegida: <clave>»).
-- Al publicarse la propuesta, la clave se copia a actividad.imagen y la agenda pública la devuelve como «imagen».
-- Sin imagen elegida (o con una clave desconocida) la actividad usa la foto de su tipo, como hasta ahora.
-- Las claves son las fotos de Front/src/servicios/imagenesActividad.ts; si se agrega una foto, se agrega en ambos lados.
-- Se puede ejecutar más de una vez.

ALTER TABLE public.actividad ADD COLUMN IF NOT EXISTS imagen text;
ALTER TABLE public.actividad DROP CONSTRAINT IF EXISTS "ck_actividad_imagen";
ALTER TABLE public.actividad ADD CONSTRAINT "ck_actividad_imagen" CHECK (imagen IS NULL OR imagen IN (
 'sala-lectura','acervo-solon','area-infantil','recepcion','estanteria-circular',
 'vista-jardin','pasillo-acervo','mesas-infantiles','acervo-ventanal'));
COMMENT ON COLUMN public.actividad.imagen IS 'Clave de la foto del carrusel elegida para la actividad; NULL = foto de su tipo.';

-- Lee la clave del pie de la descripción; NULL si no hay o no es una foto válida.
CREATE OR REPLACE FUNCTION privado.imagen_de_propuesta(descripcion text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT CASE WHEN c IN ('sala-lectura','acervo-solon','area-infantil','recepcion','estanteria-circular',
  'vista-jardin','pasillo-acervo','mesas-infantiles','acervo-ventanal') THEN c END
 FROM (SELECT (regexp_match(split_part(coalesce(descripcion,''),E'\n\nDatos de la propuesta:',2),
  E'\\nImagen elegida: ([a-z-]+)'))[1] c) x;
$$;
REVOKE ALL ON FUNCTION privado.imagen_de_propuesta(text) FROM PUBLIC,anon,authenticated;

-- publicar_propuesta enlaza la actividad creada con la propuesta; en ese momento se copia la imagen.
-- statement_timestamp() no cambia dentro de la misma llamada, así que «actualizadoEn» de la actividad no se mueve.
CREATE OR REPLACE FUNCTION privado.copiar_imagen_propuesta()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE clave text;
BEGIN
 clave:=privado.imagen_de_propuesta(NEW.descripcion);
 IF clave IS NOT NULL THEN
  UPDATE public.actividad SET imagen=clave WHERE id=NEW."actividadId" AND imagen IS DISTINCT FROM clave;
 END IF;
 RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION privado.copiar_imagen_propuesta() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS copiar_imagen_propuesta ON public."propuestaEvento";
CREATE TRIGGER copiar_imagen_propuesta AFTER UPDATE OF "actividadId" ON public."propuestaEvento"
 FOR EACH ROW WHEN (NEW."actividadId" IS NOT NULL AND OLD."actividadId" IS DISTINCT FROM NEW."actividadId")
 EXECUTE FUNCTION privado.copiar_imagen_propuesta();

-- Propuestas ya publicadas antes de este script (solo si alguna traía imagen elegida).
UPDATE public.actividad a SET imagen=privado.imagen_de_propuesta(p.descripcion)
FROM public."propuestaEvento" p
WHERE p."actividadId"=a.id AND a.imagen IS NULL AND privado.imagen_de_propuesta(p.descripcion) IS NOT NULL;

-- Igual que la versión vigente, con «imagen» agregada (pública y de gestión).
CREATE OR REPLACE FUNCTION privado.actividad_agenda(a public.actividad, publica boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
 SELECT jsonb_build_object('folio',a.folio,'slug',a.slug,'nombre',a.titulo,'tipo',CASE lower(a.categoria) WHEN 'club_lectura' THEN 'Club' ELSE initcap(replace(a.categoria,'_',' ')) END,
 'descripcion',a.descripcion,'publico',a.audiencia,'materiales',a.requerimientos,
 'responsable',a.responsable,'inscripcion',a."requiereInscripcion",'imagen',a.imagen,
 'estado',replace(CASE WHEN EXISTS(SELECT 1 FROM public."sesionActividad" t WHERE t."actividadId"=a.id) AND NOT EXISTS(SELECT 1 FROM public."sesionActividad" t WHERE t."actividadId"=a.id AND t.estado<>'cancelada') THEN 'cancelada' WHEN a."estadoPublicacion"='retirada' THEN 'archivada' ELSE a."estadoPublicacion" END,'_','-'),
 'fecha',CASE WHEN a."estadoPublicacion"='borrador' AND m."datosBorrador" ? 'fecha' THEN coalesce(m."datosBorrador"->>'fecha','') ELSE coalesce(to_char(s.inicio AT TIME ZONE 'America/Mazatlan','YYYY-MM-DD'),m."datosBorrador"->>'fecha','') END,
 'inicio',CASE WHEN a."estadoPublicacion"='borrador' AND m."datosBorrador" ? 'inicio' THEN coalesce(m."datosBorrador"->>'inicio','') ELSE coalesce(to_char(s.inicio AT TIME ZONE 'America/Mazatlan','HH24:MI'),m."datosBorrador"->>'inicio','') END,
 'fin',CASE WHEN a."estadoPublicacion"='borrador' AND m."datosBorrador" ? 'fin' THEN coalesce(m."datosBorrador"->>'fin','') ELSE coalesce(to_char(s.fin AT TIME ZONE 'America/Mazatlan','HH24:MI'),m."datosBorrador"->>'fin','') END,
 'espacio',CASE WHEN a."estadoPublicacion"='borrador' AND m."datosBorrador" ? 'espacio' THEN coalesce(m."datosBorrador"->>'espacio','') ELSE coalesce(e.nombre,m."datosBorrador"->>'espacio','') END,
 'cupo',CASE WHEN a."estadoPublicacion"='borrador' AND m."datosBorrador" ? 'cupo' THEN coalesce(m."datosBorrador"->>'cupo','') ELSE coalesce(s.capacidad::text,m."datosBorrador"->>'cupo','') END,
 'actualizado',a."actualizadoEn",'publicadaEl',m."publicadoEn",
 'sesiones',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ss.id,'fecha',to_char(ss.inicio AT TIME ZONE 'America/Mazatlan','YYYY-MM-DD'),
  'inicio',to_char(ss.inicio AT TIME ZONE 'America/Mazatlan','HH24:MI'),'fin',to_char(ss.fin AT TIME ZONE 'America/Mazatlan','HH24:MI'),
  'espacio',ee.nombre,'cupo',ss.capacidad,'estado',ss.estado,'registroAbierto',ss."registroAbierto") ORDER BY ss.inicio,ss.id)
 FROM public."sesionActividad" ss JOIN public.espacio ee ON ee.id=ss."espacioId" WHERE ss."actividadId"=a.id
 AND (NOT publica OR ss.estado IN ('programada','en_curso','finalizada','cancelada'))),'[]'::jsonb))
 || CASE WHEN publica THEN '{}'::jsonb ELSE jsonb_build_object('creadoPor',a."creadoPor",
 'autorizo',CASE WHEN nullif(a."referenciaAutorizacion",'') IS NOT NULL THEN jsonb_build_object('quien',a."referenciaAutorizacion",'fecha',a."actualizadoEn") END,
 'inscritos',(SELECT count(*) FROM public.inscripcion i JOIN public."sesionActividad" ss ON ss.id=i."sesionId" WHERE ss."actividadId"=a.id AND i.status='confirmada'),
 'espera',0,'historial',coalesce((SELECT jsonb_agg(jsonb_build_object('accion',h.accion,'motivo',h.motivo,'referencia',h.referencia,'fecha',h.fecha) ORDER BY h.fecha,h.id)
 FROM privado."historialActividad" h WHERE h."actividadId"=a.id),'[]'::jsonb)) END
 FROM (SELECT 1) base LEFT JOIN LATERAL (SELECT * FROM public."sesionActividad" ss WHERE ss."actividadId"=a.id
 AND (NOT publica OR ss.estado IN ('programada','en_curso','finalizada','cancelada')) ORDER BY ss.inicio,ss.id LIMIT 1) s ON true
 LEFT JOIN public.espacio e ON e.id=s."espacioId" LEFT JOIN privado."estadoAgenda" m ON m."actividadId"=a.id;
$function$;
