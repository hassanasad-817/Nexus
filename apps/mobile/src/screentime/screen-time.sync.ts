import { triggerSync } from "@/sync/worker";

/**
 * Placeholder for Screen Time / Digital Wellbeing ingestion.
 * Triggers the upload worker so queued usage records are flushed.
 */
export async function syncScreenTime(): Promise<void> {
  await triggerSync();
}
