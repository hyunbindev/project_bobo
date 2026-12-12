WITH recap AS (
  SELECT DATE '2026-08-13' AS start_date, DATE '2026-12-03' AS end_date
),
memberships AS (
  SELECT member.player_id, member.joined_at, member.left_at
  FROM clan_members AS member
  JOIN clans AS clan ON clan.id = member.clan_id
  WHERE clan.tag = 'BOBO'
),
bounds AS (
  -- Skip dates before the database first recorded a membership.
  SELECT
    GREATEST(recap.start_date, MIN((memberships.joined_at AT TIME ZONE 'Asia/Seoul')::date)) AS first_date,
    recap.end_date
  FROM recap
  CROSS JOIN memberships
  GROUP BY recap.start_date, recap.end_date
),
snapshots AS (
  SELECT LEAST(week_start::date + 6, bounds.end_date) AS snapshot_date
  FROM bounds
  CROSS JOIN LATERAL generate_series(
    date_trunc('week', bounds.first_date::timestamp),
    bounds.end_date::timestamp,
    INTERVAL '1 week'
  ) AS weeks(week_start)
  WHERE bounds.first_date <= bounds.end_date
),
cutoffs AS (
  SELECT snapshot_date, ((snapshot_date + 1)::timestamp AT TIME ZONE 'Asia/Seoul') AS cutoff
  FROM snapshots
)
SELECT
  TO_CHAR(cutoffs.snapshot_date, 'YYYY-MM-DD') AS date,
  COUNT(DISTINCT memberships.player_id)::integer AS members
FROM cutoffs
LEFT JOIN memberships ON memberships.joined_at < cutoffs.cutoff
  AND (memberships.left_at IS NULL OR memberships.left_at >= cutoffs.cutoff)
GROUP BY cutoffs.snapshot_date
ORDER BY cutoffs.snapshot_date;
