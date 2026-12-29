ALTER TABLE "photos" ADD COLUMN "owner_decision" text;--> statement-breakpoint
-- Una foto que se veía en la primera versión se sigue mostrando si quien es dueño del sitio lo decidió. Un «no» o retirarla valen siempre.
-- La vista guarda la lista de columnas del día en que se creó: se vuelve a definir para que traiga la nueva.
CREATE OR REPLACE VIEW publishable_photos AS
  SELECT * FROM photos
  WHERE master_file IS NOT NULL AND alt IS NOT NULL AND views <> '[]'::jsonb AND retired_at IS NULL
    AND subject_permission <> 'rechazada' AND author_permission <> 'rechazada'
    AND (owner_decision IS NOT NULL OR (subject_permission IN ('autorizada', 'no_aparece') AND author_permission IN ('autorizada', 'propia'))
      OR provisional_until >= (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
