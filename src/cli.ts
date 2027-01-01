import fs from "node:fs";
import { parseArgs } from "node:util";
import { config } from "./config.js";
import { createDraft, createNextDraft, approveAndPublish } from "./agent.js";
import { imkoniyatTop } from "./content/imkoniyatlar.js";
import { sendPreview } from "./telegram/bot.js";
import { listPosts } from "./db.js";
import { probe, validateForReels } from "./video/pipeline.js";
import { checkToken, exchangeToken } from "./instagram/token.js";

const HELP = `Foydalanish: npm run cli -- <buyruq> [opsiyalar]
  draft      [--topic T] [--video F] [--no-ai] [--no-telegram]  Draft yaratib Telegram'ga yuborish
  dry-run    [--topic T] [--video F] [--no-ai]                  DRY_RUN rejimida draft + Telegram preview
  publish    --id N                                             Tasdiqlab nashr qilish (Telegram'siz)
  probe      --video F                                          Videoni Reels talablariga tekshirish
  status                                                        Oxirgi postlar
  token-check                                                   Access token va IG akkauntni tekshirish
  token-exchange [--token T]                                    .env dagi SHORT_TOKEN -> muddatsiz Page token, .env ga yozadi`;

/** .env dagi kalitlarni yangilaydi (undefined -> qatorni o'chiradi). */
function setEnv(values: Record<string, string | undefined>) {
  let text = fs.readFileSync(".env", "utf8");
  for (const [k, v] of Object.entries(values)) {
    const re = new RegExp(`^${k}=.*$\\n?`, "m");
    if (v === undefined) text = text.replace(re, "");
    else if (re.test(text)) text = text.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`);
    else text += `${text.endsWith("\n") ? "" : "\n"}${k}=${v}\n`;
  }
  fs.writeFileSync(".env", text);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { values: o } = parseArgs({
    args: rest,
    options: {
      topic: { type: "string" },
      video: { type: "string" },
      id: { type: "string" },
      token: { type: "string" },
      "no-ai": { type: "boolean" },
      "no-telegram": { type: "boolean" },
    },
  });

  switch (cmd) {
    case "dry-run":
      config.DRY_RUN = true;
    // fallthrough
    case "draft": {
      const ops = { videoPath: o.video, noAi: o["no-ai"] };
      const imkoniyat = o.topic ? imkoniyatTop(o.topic) : undefined;
      const post = o.topic ? await createDraft({ ...ops, topic: imkoniyat?.nom ?? o.topic, imkoniyat }) : await createNextDraft(ops);
      console.log(`\n✅ Draft #${post.id} tayyor\nVideo: ${post.video_path}\n\n--- SSENARIY ---\n${post.script}\n\n--- CAPTION ---\n${post.caption}\n`);
      if (!o["no-telegram"]) {
        await sendPreview(post);
        console.log("📨 Telegram'ga preview yuborildi. Tasdiqlash uchun agent ishlab turishi kerak: npm run dev");
      }
      break;
    }
    case "publish": {
      const p = await approveAndPublish(Number(o.id), console.log);
      console.log(p.status, p.permalink ?? p.media_id ?? "");
      break;
    }
    case "probe": {
      const info = await probe(o.video!);
      console.log(info, validateForReels(info));
      break;
    }
    case "status":
      console.table(listPosts(20).map(({ id, status, topic, permalink, error }) => ({ id, status, topic, permalink, error })));
      break;
    case "token-check":
      console.log(await checkToken());
      break;
    case "token-exchange": {
      // Token .env dagi SHORT_TOKEN dan (yoki --token) olinadi; natija ekranga chiqmaydi, .env ga yoziladi.
      const short = o.token ?? process.env.SHORT_TOKEN;
      if (!short) throw new Error("SHORT_TOKEN .env da yo'q (yoki --token bering)");
      const r = await exchangeToken(short);
      const page = r.pages.find((p) => p.igUserId && (!config.FB_PAGE_ID || p.pageId === config.FB_PAGE_ID)) ?? r.pages.find((p) => p.igUserId);
      if (!page?.igUserId) throw new Error(`IG ulangan Page topilmadi. Page'lar: ${r.pages.map((p) => p.pageName).join(", ") || "yo'q"}`);
      setEnv({ FB_PAGE_ID: page.pageId, IG_USER_ID: page.igUserId, IG_ACCESS_TOKEN: page.pageToken, SHORT_TOKEN: undefined });
      console.log(`✅ .env yangilandi: Page "${page.pageName}" (${page.pageId}), IG @${page.igUsername} (${page.igUserId}), Page token saqlandi (${page.pageToken.length} belgi). SHORT_TOKEN o'chirildi.`);
      break;
    }
    default:
      console.log(HELP);
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("❌", e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
