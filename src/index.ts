import { config } from "./config.js";
import { log } from "./db.js";
import { startBot, getBot } from "./telegram/bot.js";
import { startScheduler } from "./scheduler.js";

async function main() {
  log("info", "eelem-ig-agent ishga tushmoqda", { dryRun: config.DRY_RUN, scheduler: config.SCHEDULER_ENABLED });
  await startBot();
  if (config.SCHEDULER_ENABLED) startScheduler();
  else log("info", "Scheduler o'chiq (SCHEDULER_ENABLED=true qiling)");
}

process.on("unhandledRejection", (e) => log("error", "unhandledRejection", e));
// Redeploy paytida eski nusxa polling'ni to'xtatsin (aks holda Telegram 409 Conflict beradi)
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, async () => {
    log("info", `${sig}: bot to'xtatilmoqda`);
    await getBot().stop().catch(() => {});
    process.exit(0);
  });
}
main().catch((e) => {
  log("error", "Ishga tushirishda xato", e);
  process.exit(1);
});
