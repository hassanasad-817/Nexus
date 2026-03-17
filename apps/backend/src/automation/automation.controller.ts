import { Router, Request, Response } from "express";
import { pg } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { addToQueue, cancelJob } from "../agent/scheduler.js";
import { bustContextCache } from "../agent/context-assembler.js";

const router = Router();

router.use(requireAuth);

router.get("/", async (req: Request, res: Response) => {
  const userId = req.userId!;
  const result = await pg.query(
    `
    SELECT id, user_id, name, schedule, action, is_active, created_at, updated_at, config
    FROM automations
    WHERE user_id = $1
    ORDER BY created_at DESC
    `,
    [userId],
  );
  res.json({ automations: result.rows });
});

router.patch("/:id", async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { id } = req.params;
  const { name, schedule, action, is_active } = req.body ?? {};

  const existingRes = await pg.query(
    `
    SELECT id, user_id, name, schedule, action, is_active, config
    FROM automations
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId],
  );
  const existing = existingRes.rows[0];
  if (!existing) {
    res.status(404).json({ error: "Automation not found" });
    return;
  }

  const newSchedule = schedule ?? existing.schedule;
  const newName = name ?? existing.name;
  const newAction = action ?? existing.action;
  const newActive =
    typeof is_active === "boolean" ? is_active : existing.is_active;

  await pg.query(
    `
    UPDATE automations
    SET name = $3,
        schedule = $4,
        action = $5,
        is_active = $6,
        updated_at = NOW()
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId, newName, newSchedule, newAction, newActive],
  );

  await cancelJob(id);
  if (newActive && newSchedule) {
    await addToQueue({
      automationId: id,
      userId,
      schedule: newSchedule,
      action: newAction,
    });
  }

  await bustContextCache(userId);

  const updatedRes = await pg.query(
    `
    SELECT id, user_id, name, schedule, action, is_active, created_at, updated_at, config
    FROM automations
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId],
  );
  res.json({ automation: updatedRes.rows[0] });
});

router.delete("/:id", async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { id } = req.params;

  const existingRes = await pg.query(
    `
    SELECT id FROM automations
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId],
  );
  if (!existingRes.rows[0]) {
    res.status(404).json({ error: "Automation not found" });
    return;
  }

  await cancelJob(id);
  await pg.query(
    `
    DELETE FROM automations
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId],
  );
  await bustContextCache(userId);
  res.json({ success: true });
});

router.get("/:id/runs", async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { id } = req.params;

  const runsRes = await pg.query(
    `
    SELECT id, created_at, status
    FROM notification_log
    WHERE automation_id = $1
      AND user_id = $2
    ORDER BY created_at DESC
    LIMIT 10
    `,
    [id, userId],
  );
  res.json({ runs: runsRes.rows });
});

router.post("/:id/run", async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { id } = req.params;

  const autoRes = await pg.query(
    `
    SELECT id, user_id, config
    FROM automations
    WHERE id = $1 AND user_id = $2
    `,
    [id, userId],
  );
  const automation = autoRes.rows[0];
  if (!automation) {
    res.status(404).json({ error: "Automation not found" });
    return;
  }

  const config = (automation.config ?? {}) as any;
  const title = config.notification_title ?? "Automation run";
  const body = config.notification_body ?? "Your automation was executed.";

  await pg.query(
    `
    INSERT INTO notification_log (user_id, automation_id, type, title, body, created_at)
    VALUES ($1, $2, 'automation', $3, $4, NOW())
    `,
    [userId, id, title, body],
  );

  res.json({ success: true, message: "Notification sent" });
});

export const automationRouter = router;

