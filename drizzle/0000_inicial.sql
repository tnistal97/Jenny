CREATE TYPE "public"."admin_role" AS ENUM('duena', 'soporte');--> statement-breakpoint
CREATE TYPE "public"."author_permission" AS ENUM('pendiente', 'autorizada', 'propia', 'rechazada');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('tentativa', 'confirmada', 'realizada', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."currency" AS ENUM('ARS', 'USD');--> statement-breakpoint
CREATE TYPE "public"."document_kind" AS ENUM('proyecto', 'categoria', 'servicio', 'pagina', 'pregunta', 'testimonio', 'publicacion', 'ajuste');--> statement-breakpoint
CREATE TYPE "public"."inquiry_kind" AS ENUM('clienta', 'produccion', 'manual');--> statement-breakpoint
CREATE TYPE "public"."inquiry_status" AS ENUM('nueva', 'contactada', 'presupuestada', 'confirmada', 'realizada', 'descartada');--> statement-breakpoint
CREATE TYPE "public"."site_event_type" AS ENUM('whatsapp_click', 'instagram_click', 'tiktok_click', 'email_click', 'formulario_inicio', 'consulta_enviada');--> statement-breakpoint
CREATE TYPE "public"."source_channel" AS ENUM('google_ads', 'google_organico', 'instagram', 'tiktok', 'facebook', 'recomendacion', 'directo', 'otro');--> statement-breakpoint
CREATE TYPE "public"."subject_permission" AS ENUM('pendiente', 'autorizada', 'no_aparece', 'rechazada');--> statement-breakpoint
CREATE TABLE "admin_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_invites_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "admin_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"mfa_pending" boolean DEFAULT false NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "admin_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "admin_role" DEFAULT 'duena' NOT NULL,
	"password_hash" text,
	"totp_secret" text,
	"totp_enabled_at" timestamp with time zone,
	"totp_last_step" integer,
	"recovery_codes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"disabled_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"entity" text,
	"entity_id" text,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "booking_status" DEFAULT 'tentativa' NOT NULL,
	"title" text NOT NULL,
	"inquiry_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"before_minutes" integer DEFAULT 0 NOT NULL,
	"after_minutes" integer DEFAULT 0 NOT NULL,
	"location" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_rango_valido" CHECK ("bookings"."ends_at" > "bookings"."starts_at"),
	CONSTRAINT "bookings_margenes" CHECK ("bookings"."before_minutes" between 0 and 1440 and "bookings"."after_minutes" between 0 and 1440)
);
--> statement-breakpoint
CREATE TABLE "document_photos" (
	"document_id" uuid NOT NULL,
	"photo_id" uuid NOT NULL,
	"side" text NOT NULL,
	CONSTRAINT "document_photos_document_id_photo_id_side_pk" PRIMARY KEY("document_id","photo_id","side")
);
--> statement-breakpoint
CREATE TABLE "document_versions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"document_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "document_kind" NOT NULL,
	"key" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"draft" jsonb NOT NULL,
	"published" jsonb,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"revision" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_clave" CHECK ("documents"."key" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("documents"."key") <= 80),
	CONSTRAINT "documents_publicado" CHECK (("documents"."published" is null) = ("documents"."published_at" is null)),
	CONSTRAINT "documents_papelera" CHECK ("documents"."archived_at" is null or "documents"."published" is null)
);
--> statement-breakpoint
CREATE TABLE "inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ref" text NOT NULL,
	"kind" "inquiry_kind" NOT NULL,
	"status" "inquiry_status" DEFAULT 'nueva' NOT NULL,
	"service" text,
	"event_date" date,
	"location" text,
	"people" integer,
	"brief" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"contact_name" text,
	"contact_phone" text,
	"contact_email" text,
	"contact_instagram" text,
	"message" text,
	"page" text,
	"notes" text,
	"quote_amount" numeric(14, 2),
	"quote_currency" "currency" DEFAULT 'ARS' NOT NULL,
	"quote_detail" text,
	"quote_valid_until" date,
	"source" "source_channel" DEFAULT 'directo' NOT NULL,
	"attribution" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"suspicious" boolean DEFAULT false NOT NULL,
	"received_at" timestamp with time zone,
	"privacy_accepted_at" timestamp with time zone,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiries_ref_unique" UNIQUE("ref"),
	CONSTRAINT "inquiries_personas" CHECK ("inquiries"."people" is null or "inquiries"."people" between 1 and 500)
);
--> statement-breakpoint
CREATE TABLE "inquiry_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inquiry_id" uuid NOT NULL,
	"actor_id" uuid,
	"from_status" "inquiry_status",
	"to_status" "inquiry_status",
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alt" text,
	"focal_x" smallint DEFAULT 50 NOT NULL,
	"focal_y" smallint DEFAULT 35 NOT NULL,
	"views" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"master_file" text,
	"share_file" text,
	"hash" text,
	"width" integer,
	"height" integer,
	"source_url" text,
	"subject_permission" "subject_permission" DEFAULT 'pendiente' NOT NULL,
	"author_permission" "author_permission" DEFAULT 'pendiente' NOT NULL,
	"permission_note" text,
	"provisional_until" date,
	"ads_allowed" boolean DEFAULT false NOT NULL,
	"shows_minor" boolean DEFAULT false NOT NULL,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_hash_unique" UNIQUE("hash"),
	CONSTRAINT "photos_constancia" CHECK ("photos"."permission_note" is not null or ("photos"."subject_permission" <> 'autorizada' and "photos"."author_permission" <> 'autorizada' and "photos"."provisional_until" is null)),
	CONSTRAINT "photos_menores" CHECK (not "photos"."shows_minor" or ("photos"."provisional_until" is null and "photos"."subject_permission" <> 'no_aparece')),
	CONSTRAINT "photos_foco" CHECK ("photos"."focal_x" between 0 and 100 and "photos"."focal_y" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "rate_limits_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "redirects" (
	"from_path" text PRIMARY KEY NOT NULL,
	"to_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"type" "site_event_type" NOT NULL,
	"path" text,
	"source" "source_channel" DEFAULT 'directo' NOT NULL,
	"campaign" text,
	"code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "time_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_blocks_rango_valido" CHECK ("time_blocks"."ends_at" > "time_blocks"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "admin_invites" ADD CONSTRAINT "admin_invites_user_id_admin_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."admin_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_user_id_admin_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."admin_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_inquiry_id_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."inquiries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_photos" ADD CONSTRAINT "document_photos_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_photos" ADD CONSTRAINT "document_photos_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_published_by_admin_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_events" ADD CONSTRAINT "inquiry_events_inquiry_id_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."inquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_events" ADD CONSTRAINT "inquiry_events_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_sessions_user" ON "admin_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_users_email_unico" ON "admin_users" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "audit_log_fecha" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_log_entidad" ON "audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "bookings_rango" ON "bookings" USING btree ("starts_at","ends_at");--> statement-breakpoint
CREATE INDEX "document_photos_foto" ON "document_photos" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "document_versions_documento" ON "document_versions" USING btree ("document_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_clave_unica" ON "documents" USING btree ("kind","key");--> statement-breakpoint
CREATE INDEX "documents_orden" ON "documents" USING btree ("kind","position");--> statement-breakpoint
CREATE INDEX "inquiries_estado" ON "inquiries" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "inquiries_telefono" ON "inquiries" USING btree ("contact_phone");--> statement-breakpoint
CREATE INDEX "inquiries_email" ON "inquiries" USING btree ("contact_email");--> statement-breakpoint
CREATE INDEX "inquiry_events_consulta" ON "inquiry_events" USING btree ("inquiry_id","created_at");--> statement-breakpoint
CREATE INDEX "rate_limits_window" ON "rate_limits" USING btree ("window_start");--> statement-breakpoint
CREATE INDEX "site_events_tipo" ON "site_events" USING btree ("type","created_at");--> statement-breakpoint
CREATE INDEX "site_events_codigo" ON "site_events" USING btree ("code");--> statement-breakpoint
CREATE INDEX "time_blocks_rango" ON "time_blocks" USING btree ("starts_at","ends_at");