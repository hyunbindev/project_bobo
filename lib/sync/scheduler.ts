import cron from "node-cron";

import { schedulerLogger } from "@/lib/logger";

const MATCH_SYNC_SCHEDULE = "* * * * *";

export default function schedulerCronJob(runMatchSync: () => Promise<void> | undefined) {
  const task = cron.schedule(MATCH_SYNC_SCHEDULE, runMatchSync);

  schedulerLogger.info(
    {
      event: "match_sync.scheduler_registered",
      schedule: MATCH_SYNC_SCHEDULE,
    },
    "Match sync scheduler registered",
  );
  return task;
}
