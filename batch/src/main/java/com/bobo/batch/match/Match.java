package com.bobo.batch.match;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(schema = "public", name = "matches")
public class Match {

	@Id
	private UUID id;

	@Column(name = "pubg_match_id", nullable = false)
	private String pubgMatchId;

	@Column(name = "played_at", nullable = false)
	private Instant playedAt;

	@Column(name = "telemetry_url")
	private String telemetryUrl;

	protected Match() {
	}

	public UUID getId() {
		return id;
	}

	public String getPubgMatchId() {
		return pubgMatchId;
	}

	public Instant getPlayedAt() {
		return playedAt;
	}

	public String getTelemetryUrl() {
		return telemetryUrl;
	}
}
