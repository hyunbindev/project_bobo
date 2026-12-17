package com.bobo.batch.telemetry.queue;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(schema = "telemetry", name = "queue")
public class TelemetryQueue {

	public enum Status {
		PENDING, PROCESSING, COMPLETED, FAILED, DEAD
	}

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(nullable = false, unique = true)
	private UUID matchId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Status status = Status.PENDING;

	private int retryCount;
	private Instant nextRetryAt;
	private String lastError;
	private Instant leaseUntil;
	private UUID claimToken;

	@CreationTimestamp
	private Instant createdAt;

	@UpdateTimestamp
	private Instant updatedAt;

	protected TelemetryQueue() {
	}

	public TelemetryQueue(UUID matchId) {
		this.matchId = matchId;
	}
}
