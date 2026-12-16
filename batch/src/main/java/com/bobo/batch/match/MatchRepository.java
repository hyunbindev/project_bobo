package com.bobo.batch.match;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.transaction.annotation.Transactional;

@Transactional(readOnly = true)
public interface MatchRepository extends Repository<Match, UUID> {

	@Query("""
		SELECT match FROM Match match
		WHERE match.telemetryUrl IS NOT NULL
		AND trim(match.telemetryUrl) <> ''
		ORDER BY match.playedAt DESC, match.id DESC
		""")
	List<Match> findWithTelemetry(Pageable pageable);
}
