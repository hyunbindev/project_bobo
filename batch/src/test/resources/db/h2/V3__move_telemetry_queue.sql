-- H2 lacks ALTER TABLE ... SET SCHEMA. Recreate the empty test fixture.
CREATE TABLE telemetry.queue AS SELECT * FROM batch.telemetry_queue;
ALTER TABLE telemetry.queue ALTER COLUMN id SET NOT NULL;
ALTER TABLE telemetry.queue ADD PRIMARY KEY (id);
ALTER TABLE telemetry.queue ADD UNIQUE (match_id);
ALTER TABLE telemetry.queue ADD FOREIGN KEY (match_id) REFERENCES public.matches(id);
DROP TABLE batch.telemetry_queue;
