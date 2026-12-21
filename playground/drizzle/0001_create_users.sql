CREATE TABLE "playground"."users"
(
    "id"              uuid PRIMARY KEY                       NOT NULL,
    "discord_user_id" text                                   NOT NULL,
    "created_at"      timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "users_discord_user_id_unique" UNIQUE ("discord_user_id")
);
