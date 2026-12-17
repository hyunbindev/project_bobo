CREATE SCHEMA IF NOT EXISTS telemetry;
ALTER TABLE batch.telemetry_queue SET SCHEMA telemetry;
ALTER TABLE telemetry.telemetry_queue RENAME TO queue;
