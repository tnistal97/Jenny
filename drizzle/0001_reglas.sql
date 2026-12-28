-- Reglas que la base hace cumplir aunque falle el código de la aplicación.

-- 1) Las únicas fotos que el sitio puede leer: con archivo, descripción y los dos permisos, o ya publicadas
--    en el sitio anterior y dentro del plazo para conseguir la constancia.
CREATE VIEW publishable_photos AS
  SELECT * FROM photos
  WHERE master_file IS NOT NULL AND alt IS NOT NULL AND views <> '[]'::jsonb AND retired_at IS NULL
    AND subject_permission <> 'rechazada' AND author_permission <> 'rechazada'
    AND ((subject_permission IN ('autorizada', 'no_aparece') AND author_permission IN ('autorizada', 'propia'))
      OR provisional_until >= (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
--> statement-breakpoint
-- 2) Cada documento anota qué fotos usa, en el borrador y en lo publicado. Al publicar, todas tienen que
--    poder mostrarse, y queda guardada una versión.
CREATE FUNCTION documents_after_save() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM document_photos WHERE document_id = NEW.id;
  INSERT INTO document_photos (document_id, photo_id, side)
    SELECT DISTINCT NEW.id, (r.v #>> '{}')::uuid, r.side FROM (
      SELECT jsonb_path_query(NEW.draft, 'strict $.**.photoId') AS v, 'draft' AS side
      UNION ALL
      SELECT jsonb_path_query(NEW.published, 'strict $.**.photoId'), 'published'
    ) r WHERE jsonb_typeof(r.v) = 'string';
  IF NEW.published IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.published IS DISTINCT FROM OLD.published) THEN
    IF EXISTS (SELECT 1 FROM document_photos d WHERE d.document_id = NEW.id AND d.side = 'published'
               AND NOT EXISTS (SELECT 1 FROM publishable_photos p WHERE p.id = d.photo_id)) THEN
      RAISE EXCEPTION 'Hay una foto que no se puede publicar' USING ERRCODE = 'check_violation', CONSTRAINT = 'documents_fotos_publicables';
    END IF;
    INSERT INTO document_versions (document_id, data, actor_id) VALUES (NEW.id, NEW.published, NEW.published_by);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER documents_after_save AFTER INSERT OR UPDATE OF draft, published ON documents
  FOR EACH ROW EXECUTE FUNCTION documents_after_save();
--> statement-breakpoint
-- 3) Un testimonio solo se publica con la constancia de quien lo dio.
ALTER TABLE documents ADD CONSTRAINT documents_testimonio_autorizado CHECK (
  kind <> 'testimonio' OR published IS NULL
  OR (coalesce(published->>'authorized', '') = 'true' AND length(coalesce(published->>'permissionNote', '')) > 0));
--> statement-breakpoint
-- 4) Dos trabajos confirmados nunca se superponen, ni siquiera si se guardan al mismo tiempo. Las tentativas
--    sí: en producciones es normal guardar una fecha en segunda opción hasta que un pedido confirma.
ALTER TABLE bookings ADD CONSTRAINT bookings_sin_superposicion
  EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&)
  WHERE (status IN ('confirmada', 'realizada'));
--> statement-breakpoint
-- 5) El registro de acciones se agrega, no se corrige.
CREATE FUNCTION audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.actor_id IS NULL AND (to_jsonb(NEW) - 'actor_id') = (to_jsonb(OLD) - 'actor_id') THEN
    RETURN NEW; -- se borró a la persona: el registro queda sin nombre
  END IF;
  RAISE EXCEPTION 'El registro de acciones no se modifica';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only BEFORE UPDATE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
