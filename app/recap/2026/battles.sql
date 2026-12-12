WITH clan_participants AS (
  SELECT DISTINCT participant.match_id, participant.pubg_roster_id, participant.player_id,
                  participant.kills, participant.dbnos, participant.damage_dealt, participant.team_rank,
                  participant.walk_distance + participant.ride_distance + participant.swim_distance AS distance_m,
                  match.played_at, participant.time_survived
  FROM matches AS match
  JOIN match_participants AS participant ON participant.match_id = match.id
  JOIN clan_members AS membership ON membership.player_id = participant.player_id
    AND membership.joined_at <= match.played_at
    AND (membership.left_at IS NULL OR match.played_at < membership.left_at)
  JOIN clans AS clan ON clan.id = membership.clan_id AND clan.tag = 'BOBO'
  WHERE match.played_at >= TIMESTAMPTZ '2026-08-13 00:00:00 Asia/Seoul'
    AND match.played_at < TIMESTAMPTZ '2026-12-04 00:00:00 Asia/Seoul'
    AND participant.pubg_roster_id IS NOT NULL
),
roster_members AS (
  SELECT clan_participants.*,
         COUNT(*) OVER (PARTITION BY match_id, pubg_roster_id) AS clan_member_count
  FROM clan_participants
),
qualifying AS (
  SELECT * FROM roster_members WHERE clan_member_count >= 2
),
battle_totals AS (
  SELECT
    COUNT(DISTINCT match_id)::integer AS "matchCount",
    COUNT(DISTINCT match_id) FILTER (WHERE team_rank = 1)::integer AS "chickenCount",
    COALESCE(SUM(kills), 0)::integer AS kills,
    COALESCE(SUM(dbnos), 0)::integer AS knocks,
    ROUND(COALESCE(SUM(damage_dealt), 0))::integer AS damage,
    ROUND(COALESCE(SUM(distance_m), 0) / 1000.0)::integer AS "distanceKm",
    ROUND(COALESCE(SUM(time_survived), 0))::integer AS "playedSeconds"
  FROM qualifying
),
weekly_counts AS (
  SELECT DATE_TRUNC('week', played_at AT TIME ZONE 'Asia/Seoul') AS week_start,
         COUNT(DISTINCT match_id)::integer AS matches,
         COUNT(DISTINCT match_id) FILTER (WHERE team_rank = 1)::integer AS chickens,
         COALESCE(SUM(time_survived), 0) AS played_seconds
  FROM qualifying
  GROUP BY 1
),
weekly_progress AS (
  SELECT weeks.week_start,
         COALESCE(weekly_counts.matches, 0) AS matches,
         COALESCE(weekly_counts.chickens, 0) AS chickens,
         COALESCE(weekly_counts.played_seconds, 0) AS played_seconds,
         SUM(COALESCE(weekly_counts.matches, 0)) OVER by_week AS cumulative_matches,
         SUM(COALESCE(weekly_counts.chickens, 0)) OVER by_week AS cumulative_chickens,
         SUM(COALESCE(weekly_counts.played_seconds, 0)) OVER by_week AS cumulative_played_seconds
  FROM GENERATE_SERIES(
    (SELECT MIN(week_start) FROM weekly_counts),
    TIMESTAMP '2026-12-03',
    INTERVAL '1 week'
  ) AS weeks(week_start)
  LEFT JOIN weekly_counts USING (week_start)
  WINDOW by_week AS (ORDER BY weeks.week_start)
),
weekly_battles AS (
  SELECT JSONB_AGG(
    JSONB_BUILD_OBJECT(
      'date', TO_CHAR(LEAST(week_start::date + 6, DATE '2026-12-03'), 'YYYY-MM-DD'),
      'matches', matches,
      'cumulativeMatches', cumulative_matches,
      'chickens', chickens,
      'cumulativeChickens', cumulative_chickens,
      'playedSeconds', played_seconds,
      'cumulativePlayedSeconds', cumulative_played_seconds
    )
    ORDER BY week_start
  ) AS entries
  FROM weekly_progress
),
map_counts AS (
  SELECT m.map_name, COUNT(DISTINCT q.match_id)::integer AS matches
  FROM qualifying q
  JOIN matches m ON m.id = q.match_id
  GROUP BY m.map_name
  ORDER BY matches DESC, m.map_name
  LIMIT 3
),
rosters AS (
  SELECT match_id, ARRAY_AGG(player_id ORDER BY player_id) AS player_ids
  FROM qualifying
  GROUP BY match_id, pubg_roster_id
),
pair_counts AS (
  SELECT a.player_id AS first_id, b.player_id AS second_id,
         COUNT(DISTINCT roster.match_id)::integer AS matches
  FROM rosters roster
  CROSS JOIN LATERAL UNNEST(roster.player_ids) AS a(player_id)
  CROSS JOIN LATERAL UNNEST(roster.player_ids) AS b(player_id)
  WHERE a.player_id < b.player_id
  GROUP BY a.player_id, b.player_id
),
top_pairs AS (
  SELECT ARRAY[LEAST(a.name, b.name), GREATEST(a.name, b.name)] AS names, pair.matches
  FROM pair_counts pair
  JOIN players a ON a.id = pair.first_id
  JOIN players b ON b.id = pair.second_id
  ORDER BY pair.matches DESC, names, pair.first_id, pair.second_id
  LIMIT 5
)
SELECT battle_totals.*,
       COALESCE(weekly_battles.entries, '[]'::jsonb) AS "weeklyMatches",
       COALESCE((
         SELECT JSONB_AGG(JSONB_BUILD_OBJECT('mapName', map_name, 'matches', matches)
                          ORDER BY matches DESC, map_name)
         FROM map_counts
       ), '[]'::jsonb) AS "favoriteMaps",
       COALESCE((
         SELECT JSONB_AGG(JSONB_BUILD_OBJECT('names', names, 'matches', matches) ORDER BY matches DESC, names)
         FROM top_pairs
       ), '[]'::jsonb) AS "favoritePairs"
FROM battle_totals
CROSS JOIN weekly_battles;
