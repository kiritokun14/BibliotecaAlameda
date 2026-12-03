-- Las actividades históricas sin origen comprobable permanecen sin clasificar.
-- Las nuevas actividades creadas por el personal son internas; una propuesta
-- vinculada identifica una actividad externa, sin divulgar datos personales.
ALTER TABLE public.actividad ADD COLUMN IF NOT EXISTS origen text;
ALTER TABLE public.actividad ALTER COLUMN origen SET DEFAULT 'interna';
ALTER TABLE public.actividad ADD CONSTRAINT actividad_origen_valido
  CHECK (origen IS NULL OR origen IN ('interna', 'externa'));

CREATE OR REPLACE FUNCTION privado.agenda_publica(filtros jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE desde date; hasta date; pagina integer; limite integer; filas jsonb; total integer;
BEGIN
 IF jsonb_typeof(filtros) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(filtros) k WHERE k NOT IN ('identificador','desde','hasta','tipo','busqueda','pagina','limite'))
 THEN RAISE EXCEPTION 'Filtros inválidos' USING ERRCODE='22023'; END IF;
 desde:=(filtros->>'desde')::date; hasta:=(filtros->>'hasta')::date;
 pagina:=coalesce((filtros->>'pagina')::integer,0); limite:=coalesce((filtros->>'limite')::integer,20);
 IF pagina NOT BETWEEN 0 AND 5000 OR limite NOT BETWEEN 1 AND 50 OR desde>hasta OR length(filtros->>'busqueda')>100 OR length(filtros->>'tipo')>80
 THEN RAISE EXCEPTION 'Filtros inválidos' USING ERRCODE='22023'; END IF;
 WITH elegidas AS (
 SELECT a.*,min(s.inicio) primera FROM public.actividad a JOIN public."sesionActividad" s ON s."actividadId"=a.id
 WHERE a."estadoPublicacion"='publicada' AND nullif(btrim(a."referenciaAutorizacion"),'') IS NOT NULL AND nullif(btrim(a."referenciaPublicacion"),'') IS NOT NULL
 AND s.estado IN ('programada','en_curso','finalizada','cancelada')
 AND (desde IS NULL OR (s.inicio AT TIME ZONE 'America/Mazatlan')::date>=desde)
 AND (hasta IS NULL OR (s.inicio AT TIME ZONE 'America/Mazatlan')::date<=hasta)
 AND (nullif(filtros->>'identificador','') IS NULL OR a.folio=filtros->>'identificador' OR a.slug=filtros->>'identificador')
 AND (nullif(filtros->>'tipo','') IS NULL OR translate(lower(replace(a.categoria,'club_lectura','club')),'áéíóú','aeiou')=translate(lower(filtros->>'tipo'),'áéíóú','aeiou'))
 AND (nullif(btrim(filtros->>'busqueda'),'') IS NULL OR a.titulo ILIKE '%'||(filtros->>'busqueda')||'%')
 GROUP BY a.id
 ), pagina_datos AS (SELECT * FROM elegidas ORDER BY primera,id LIMIT limite OFFSET pagina*limite)
 SELECT (SELECT count(*) FROM elegidas),coalesce(jsonb_agg(
   privado.actividad_agenda(p0.a,true) || jsonb_build_object('origen',
     CASE WHEN EXISTS (SELECT 1 FROM public."propuestaEvento" p WHERE p."actividadId"=p0.id)
       THEN 'externa' ELSE (p0.a).origen END)
   ORDER BY p0.primera,p0.id),'[]'::jsonb)
 INTO total,filas FROM (SELECT (SELECT a FROM public.actividad a WHERE a.id=d.id) a,d.primera,d.id FROM pagina_datos d) p0;
 RETURN jsonb_build_object('total',total,'actividades',filas,'pagina',pagina);
END;
$$;
