import cron from "node-cron";
import { config } from "./config.js";
import { log } from "./db.js";
import { createNextDraft } from "./agent.js";
import { sendPreview, notifyAdmin } from "./telegram/bot.js";

export async function runScheduledDraft(): Promise<void> {
  log("info", "Rejalashtirilgan draft");
  try {
    await sendPreview(await createNextDraft());
  } catch (e) {
    await notifyAdmin(`❌ Rejalashtirilgan draft xatosi: ${(e as Error).message}`);
  }
}

export function startScheduler(): void {
  if (!cron.validate(config.CRON_SCHEDULE)) throw new Error(`CRON_SCHEDULE noto'g'ri: ${config.CRON_SCHEDULE}`);
  cron.schedule(config.CRON_SCHEDULE, () => void runScheduledDraft(), { timezone: config.CRON_TIMEZONE });
  log("info", "Scheduler yoqildi", { cron: config.CRON_SCHEDULE, tz: config.CRON_TIMEZONE });
}
