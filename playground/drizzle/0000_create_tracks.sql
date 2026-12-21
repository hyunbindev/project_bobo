CREATE SCHEMA IF NOT EXISTS "playground";--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "music";--> statement-breakpoint
CREATE TABLE "music"."tracks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"video_id" text NOT NULL,
	"title" text NOT NULL,
	"artist_name" text,
	"thumbnail_url" text,
	"duration_seconds" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tracks_provider_video_id_unique" UNIQUE("provider","video_id"),
	CONSTRAINT "tracks_duration_nonnegative" CHECK ("music"."tracks"."duration_seconds" >= 0)
);
