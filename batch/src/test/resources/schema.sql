CREATE TABLE public.matches (
    id UUID PRIMARY KEY,
    pubg_match_id TEXT NOT NULL UNIQUE,
    played_at TIMESTAMP WITH TIME ZONE NOT NULL,
    telemetry_url TEXT
);
