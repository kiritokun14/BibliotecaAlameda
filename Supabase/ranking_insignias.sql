-- Aplicar después de insignias_progreso.sql. Muestra el nombre de pila y conserva las preferencias de privacidad.
BEGIN;

CREATE TABLE IF NOT EXISTS privado."rankingInsignias" (
    "usuarioId" uuid PRIMARY KEY REFERENCES public.perfil(id) ON DELETE CASCADE,
    alias uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
ALTER TABLE privado."rankingInsignias" ADD COLUMN IF NOT EXISTS oculta boolean NOT NULL DEFAULT false;
ALTER TABLE privado."rankingInsignias" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON privado."rankingInsignias" FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS privado."claveRankingInsignias" (
    unica boolean PRIMARY KEY DEFAULT true CHECK (unica),
    semilla uuid NOT NULL DEFAULT gen_random_uuid()
);
INSERT INTO privado."claveRankingInsignias" DEFAULT VALUES ON CONFLICT DO NOTHING;
ALTER TABLE privado."claveRankingInsignias" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON privado."claveRankingInsignias" FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.preferencia_ranking_insignias(boolean);

CREATE OR REPLACE FUNCTION privado.ranking_insignias_semana(actor uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
    WITH calendario AS (
        SELECT date_trunc('week', timezone('America/Mazatlan', statement_timestamp()))::date AS inicio,
               timezone('America/Mazatlan', statement_timestamp())::date AS hoy
    ), conteos AS (
        SELECT pp."usuarioId", count(*) AS total
        FROM calendario c
        JOIN public."sesionActividad" s
          ON s.inicio >= c.inicio::timestamp AT TIME ZONE 'America/Mazatlan'
         AND s.inicio < (c.inicio + 7)::timestamp AT TIME ZONE 'America/Mazatlan'
         AND s.inicio <= statement_timestamp()
        JOIN privado."participacionProgreso" pp ON pp."sesionId" = s.id AND pp.cuenta
        GROUP BY pp."usuarioId"
    ), elegibles AS (
        SELECT p.id, btrim(p.nombres) AS nombre, t.total, coalesce(r.oculta, false) AS oculta,
               'Lector ' || upper(CASE
                   WHEN r.alias IS NULL OR r.alias = huella.valor::uuid THEN left(huella.valor, 16)
                   ELSE left(replace(r.alias::text, '-', ''), 11)
               END) AS alias
        FROM calendario c
        JOIN public.perfil p ON p.estatus = 'activo' AND btrim(p.nombres) <> ''
          AND p."fechaNacimiento" <= (c.hoy - interval '18 years')::date
        JOIN conteos t ON t."usuarioId" = p.id
        LEFT JOIN privado."rankingInsignias" r ON r."usuarioId" = p.id
        CROSS JOIN privado."claveRankingInsignias" k
        CROSS JOIN LATERAL (SELECT md5(k.semilla::text || p.id::text) AS valor) huella
    ), clasificacion AS (
        SELECT id, nombre, alias, total, dense_rank() OVER (ORDER BY total DESC) AS puesto
        FROM elegibles WHERE NOT oculta
    ), primeros AS (
        SELECT *, row_number() OVER (ORDER BY puesto, alias, id) AS fila
        FROM clasificacion ORDER BY puesto, alias, id LIMIT 10
    )
    SELECT jsonb_build_object(
        'inicio', c.inicio,
        'fin', c.inicio + 6,
        'puestos', coalesce((SELECT jsonb_agg(jsonb_build_object(
            'puesto', puesto, 'nombre', nombre, 'participaciones', total
        ) ORDER BY fila) FROM primeros), '[]'::jsonb)
    ) || CASE WHEN actor IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('miSemana', jsonb_build_object(
        'participaciones', coalesce((SELECT total FROM conteos WHERE "usuarioId" = actor), 0),
        'puesto', (SELECT 1 + (SELECT count(DISTINCT v.total) FROM clasificacion v WHERE v.total > m.total)
                   FROM elegibles m WHERE m.id = actor),
        'fila', (SELECT fila FROM primeros WHERE id = actor),
        'oculta', coalesce((SELECT oculta FROM privado."rankingInsignias" WHERE "usuarioId" = actor), false)
    )) END
    FROM calendario c;
$$;
REVOKE ALL ON FUNCTION privado.ranking_insignias_semana(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ranking_insignias_semanal()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
    SELECT privado.ranking_insignias_semana(NULL::uuid);
$$;

CREATE OR REPLACE FUNCTION public.mi_ranking_insignias_semanal()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
    SELECT privado.ranking_insignias_semana(privado.comprobar_sesion_cuenta());
$$;

CREATE OR REPLACE FUNCTION public.ocultar_posicion_ranking(ocultar boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE actor uuid := privado.comprobar_sesion_cuenta();
BEGIN
    IF ocultar IS NULL THEN RAISE EXCEPTION 'Preferencia requerida' USING ERRCODE = '22023'; END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.perfil p WHERE p.id = actor AND p.estatus = 'activo'
          AND p."fechaNacimiento" <= (timezone('America/Mazatlan', statement_timestamp())::date - interval '18 years')::date
    ) THEN RAISE EXCEPTION 'Esta opción es para cuentas adultas activas' USING ERRCODE = '42501'; END IF;

    -- Conserva el alias que ya se mostraba al ocultar o volver a mostrar la posición.
    INSERT INTO privado."rankingInsignias" ("usuarioId", alias, oculta)
    SELECT actor, md5(k.semilla::text || actor::text)::uuid, ocultar
    FROM privado."claveRankingInsignias" k
    ON CONFLICT ("usuarioId") DO UPDATE SET oculta = EXCLUDED.oculta;
    RETURN jsonb_build_object('oculta', ocultar);
END;
$$;

REVOKE ALL ON FUNCTION public.ranking_insignias_semanal(), public.mi_ranking_insignias_semanal(),
    public.ocultar_posicion_ranking(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ranking_insignias_semanal() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mi_ranking_insignias_semanal(), public.ocultar_posicion_ranking(boolean) TO authenticated;

COMMIT;
