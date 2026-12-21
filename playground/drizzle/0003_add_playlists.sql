CREATE TYPE "music"."playlist_kind" AS ENUM('default', 'custom');--> statement-breakpoint
CREATE TABLE "music"."playlist_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"playlist_id" uuid NOT NULL,
	"track_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "playlist_items_playlist_track_unique" UNIQUE("playlist_id","track_id"),
	CONSTRAINT "playlist_items_playlist_position_unique" UNIQUE("playlist_id","position"),
	CONSTRAINT "playlist_items_position_nonnegative" CHECK ("music"."playlist_items"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "music"."playlists" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" "music"."playlist_kind" DEFAULT 'custom' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "playlists_name_nonblank" CHECK (btrim("music"."playlists"."name") <> '')
);
--> statement-breakpoint
ALTER TABLE "music"."tracks" DROP CONSTRAINT "tracks_duration_nonnegative";--> statement-breakpoint
ALTER TABLE "music"."playlist_items" ADD CONSTRAINT "playlist_items_playlist_id_playlists_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "music"."playlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music"."playlist_items" ADD CONSTRAINT "playlist_items_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "music"."tracks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music"."playlists" ADD CONSTRAINT "playlists_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "playground"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "playlist_items_track_id_idx" ON "music"."playlist_items" USING btree ("track_id");--> statement-breakpoint
CREATE INDEX "playlists_owner_user_id_idx" ON "music"."playlists" USING btree ("owner_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "playlists_one_default_per_owner" ON "music"."playlists" USING btree ("owner_user_id") WHERE "music"."playlists"."kind" = 'default';--> statement-breakpoint
ALTER TABLE "music"."tracks" DROP COLUMN "thumbnail_url";--> statement-breakpoint
ALTER TABLE "music"."tracks" DROP COLUMN "duration_seconds";--> statement-breakpoint
ALTER TABLE "music"."tracks" DROP COLUMN "created_at";