import { Queue } from "bullmq";
import { pg, redis } from "../config/db.js";

interface AddToQueueInput {
  automationId: string;
  userId: string;
  schedule: string;
  action: string;
}

const queue = new Queue("automation-jobs", {
  // reuse existing Redis connection instance
  connection: redis as any,
});

export async function addToQueue(input: AddToQueueInput): Promise<void> {
  const { automationId, userId, schedule, action } = input;

  await queue.add(
    `automation:${automationId}`,
    { automationId, userId, action },
    {
      repeat: { pattern: schedule } as { pattern: string },
      removeOnComplete: true,
      removeOnFail: false,
    },
  );
}

export async function cancelJob(automationId: string): Promise<void> {
  const res = await pg.query(
    `SELECT schedule FROM automations WHERE id = $1`,
    [automationId],
  );
  const row = res.rows[0] as { schedule: string } | undefined;
  if (!row?.schedule) return;

  await queue.removeRepeatable(`automation:${automationId}`, {
    pattern: row.schedule,
  } as { pattern: string });
}

