import fs from "node:fs";
import path from "node:path";
import cron from "node-cron";
import { config } from "./config.js";
import { log, listPosts } from "./db.js";
import { createDraft } from "./agent.js";
import { sendPreview, notifyAdmin } from "./telegram/bot.js";

const TOPICS_FILE = path.resolve("topics.json");

/** topics.json dagi mavzulardan oxirgi ishlatilmaganini aylanma tartibda tanlaydi. */
export function nextTopic(): string {
  const topics: string[] = JSON.parse(fs.readFileSync(TOPICS_FILE, "utf8"));
  if (!topics.length) throw new Error("topics.json bo'sh");
  const recent = new Set(listPosts(topics.length - 1).map((p) => p.topic));
  return topics.find((t) => !recent.has(t)) ?? topics[Math.floor(Math.random() * topics.length)];
}

export async function runScheduledDraft(): Promise<void> {
  const topic = nextTopic();
  log("info", "Rejalashtirilgan draft", { topic });
  try {
    await sendPreview(await createDraft({ topic }));
  } catch (e) {
    await notifyAdmin(`❌ Rejalashtirilgan draft xatosi (${topic}): ${(e as Error).message}`);
  }
}

export function startScheduler(): void {
  if (!cron.validate(config.CRON_SCHEDULE)) throw new Error(`CRON_SCHEDULE noto'g'ri: ${config.CRON_SCHEDULE}`);
  cron.schedule(config.CRON_SCHEDULE, () => void runScheduledDraft(), { timezone: config.CRON_TIMEZONE });
  log("info", "Scheduler yoqildi", { cron: config.CRON_SCHEDULE, tz: config.CRON_TIMEZONE });
}
