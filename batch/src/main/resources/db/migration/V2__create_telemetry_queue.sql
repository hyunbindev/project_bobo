CREATE TABLE batch.telemetry_queue (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'DEAD')),
    retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    next_retry_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    lease_until TIMESTAMP WITH TIME ZONE,
    claim_token UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX telemetry_queue_status_created_idx ON batch.telemetry_queue (status, created_at);
