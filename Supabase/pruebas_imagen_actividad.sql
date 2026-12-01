-- Pruebas de imagen_actividad.sql. Todo se deshace al final (ROLLBACK); no deja datos.
-- Ejecutar después de imagen_actividad.sql. Si algo falla, se detiene con el mensaje de la prueba.
BEGIN;
DO $$
DECLARE pid uuid; act public.actividad%ROWTYPE; prop uuid; r jsonb;
BEGIN
 -- 1. Lectura de la clave en el pie de la descripción
 IF privado.imagen_de_propuesta(E'Texto\n\nDatos de la propuesta:\nParticipantes estimados: 5\nImagen elegida: vista-jardin\nPersona responsable: X')
    IS DISTINCT FROM 'vista-jardin' THEN RAISE EXCEPTION 'Prueba 1: no leyó la clave'; END IF;
 IF privado.imagen_de_propuesta(E'Texto\n\nDatos de la propuesta:\nImagen elegida: otra-cosa') IS NOT NULL
    THEN RAISE EXCEPTION 'Prueba 2: aceptó una clave desconocida'; END IF;
 IF privado.imagen_de_propuesta(E'Imagen elegida: pasillo-acervo en el texto del usuario') IS NOT NULL
    THEN RAISE EXCEPTION 'Prueba 3: leyó la clave fuera del pie'; END IF;
 IF privado.imagen_de_propuesta(NULL) IS NOT NULL THEN RAISE EXCEPTION 'Prueba 4: NULL'; END IF;

 -- 2. La columna solo admite claves del carrusel
 SELECT * INTO act FROM public.actividad ORDER BY "creadoEn" LIMIT 1;
 BEGIN
  UPDATE public.actividad SET imagen='no-existe' WHERE id=act.id;
  RAISE EXCEPTION 'Prueba 5: aceptó una imagen inválida';
 EXCEPTION WHEN check_violation THEN NULL; END;

 -- 3. Al enlazar la propuesta con la actividad (lo que hace publicar_propuesta) se copia la imagen
 UPDATE public.actividad SET imagen=NULL WHERE id=act.id;
 SELECT id INTO pid FROM public.perfil LIMIT 1;
 INSERT INTO public."propuestaEvento"("tituloPropuesta",descripcion,"tipoPropuesta","publicoDirigido","necesidadEspacio",
  "estadoRevision","propuestoPor","frecuenciaReunion","diasSolicitados","horarioSolicitado")
 VALUES('Prueba imagen',E'Algo\n\nDatos de la propuesta:\nParticipantes estimados: 5\nImagen elegida: mesas-infantiles',
  'Evento','Todo público','Por acordar','en_revision',pid,'Única','Por acordar','Por acordar') RETURNING id INTO prop;
 UPDATE public."propuestaEvento" SET "actividadId"=act.id WHERE id=prop;
 IF (SELECT imagen FROM public.actividad WHERE id=act.id) IS DISTINCT FROM 'mesas-infantiles'
    THEN RAISE EXCEPTION 'Prueba 6: no copió la imagen a la actividad'; END IF;

 -- 4. La agenda (pública y de gestión) devuelve «imagen»
 SELECT * INTO act FROM public.actividad WHERE id=act.id;
 r:=privado.actividad_agenda(act,true);
 IF r->>'imagen' IS DISTINCT FROM 'mesas-infantiles' THEN RAISE EXCEPTION 'Prueba 7: la agenda pública no trae la imagen'; END IF;
 IF NOT (privado.actividad_agenda(act,false) ? 'imagen') THEN RAISE EXCEPTION 'Prueba 8: gestión sin imagen'; END IF;
 RAISE NOTICE 'Pruebas de imagen_actividad: 8 de 8 correctas';
END $$;
ROLLBACK;
