package com.bobo.batch;

import com.bobo.batch.match.Match;
import com.bobo.batch.match.MatchRepository;
import org.junit.jupiter.api.Test;
import org.quartz.Scheduler;
import org.quartz.SchedulerException;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
	"spring.datasource.url=jdbc:h2:mem:batch",
	"spring.datasource.username=sa",
	"spring.datasource.password=",
	"spring.flyway.default-schema=BATCH",
	"spring.flyway.schemas=BATCH,TELEMETRY"
})
class BatchApplicationTests {

	@Test
	@Transactional
	void readsLatestMatchesWithTelemetry(@Autowired MatchRepository matches, @Autowired JdbcTemplate jdbc) {
		jdbc.update("""
			insert into public.matches (id, pubg_match_id, played_at, telemetry_url) values
			(random_uuid(), 'older', '2026-12-01 00:00:00+00', 'https://example.org/older'),
			(random_uuid(), 'latest', '2026-12-02 00:00:00+00', 'https://example.org/latest'),
			(random_uuid(), 'missing', '2026-12-03 00:00:00+00', null),
			(random_uuid(), 'blank', '2026-12-04 00:00:00+00', '  ')
			""");

		assertThat(matches.findWithTelemetry(PageRequest.of(0, 1)))
				.extracting(Match::getTelemetryUrl).containsExactly("https://example.org/latest");
		assertThat(matches.findWithTelemetry(PageRequest.of(1, 1)))
				.extracting(Match::getPubgMatchId).containsExactly("older");
	}

	@Test
	void startsSchedulerAndBatchRepository(@Autowired Scheduler scheduler,
			@Autowired JobRepository repository) throws SchedulerException {
		assertThat(scheduler.isStarted()).isTrue();
		assertThat(repository.getJobNames()).isEmpty();
	}

}
