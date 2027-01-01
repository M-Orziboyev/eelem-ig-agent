import fs from "node:fs";
import path from "node:path";
import { Bot, InlineKeyboard, InputFile } from "grammy";
import { config, requireEnv } from "../config.js";
import { getPost, ishlatilganImkoniyatlar, listPosts, log, updatePost, usedVideoPaths, type Post } from "../db.js";
import { nutqMatni } from "../video/speech.js";
import { synthesize } from "../video/tts.js";
import { approveAndPublish, createDraft, createNextDraft, reject } from "../agent.js";
import { IMKONIYATLAR, imkoniyatTop } from "../content/imkoniyatlar.js";

const OVOZ_NAMUNASI = "Kursni oldingiz. Ikkita dars ko'rdingiz. Keyin esdan chiqdi, to'g'rimi? Eelem'da hammasi bitta joyda turadi!";
const OVOZ_NAMUNASI_NUTQ =
  "[curious] Kursni oldingiz. Ikkita dars ko'rdingiz. Keyin... [sighs] ESDAN chiqdi, to'g'rimi? [warm] Eelem'da hammasi BITTA joyda turadi!";

let bot: Bot | undefined;

export function getBot(): Bot {
  if (!bot) bot = new Bot(requireEnv("TELEGRAM_BOT_TOKEN").TELEGRAM_BOT_TOKEN);
  return bot;
}

const isAdmin = (chatId?: number) => config.TELEGRAM_ADMIN_CHAT_ID && String(chatId) === config.TELEGRAM_ADMIN_CHAT_ID;

const keyboard = (id: number) =>
  new InlineKeyboard().text("✅ Tasdiqlash & Post qilish", `approve:${id}`).text("❌ Bekor qilish", `reject:${id}`);

const retryKeyboard = (id: number) =>
  new InlineKeyboard().text("🔁 Qayta urinish", `approve:${id}`).text("❌ Bekor qilish", `reject:${id}`);

/** Video + caption + 2 ta tugma bilan preview yuboradi. */
export async function sendPreview(post: Post): Promise<void> {
  const chatId = requireEnv("TELEGRAM_ADMIN_CHAT_ID").TELEGRAM_ADMIN_CHAT_ID;
  const b = getBot();
  const header = `🎬 Draft #${post.id}${config.DRY_RUN ? " (DRY_RUN)" : ""}\n📌 ${post.topic}`;

  if (post.script) await b.api.sendMessage(chatId, `${header}\n\n📝 Ssenariy:\n${post.script}`.slice(0, 4096));

  const caption = post.caption ?? "";
  const fitsInVideo = caption.length + header.length + 2 <= 1024; // Telegram video caption limiti
  const size = post.video_path ? fs.statSync(post.video_path).size : 0;

  let msgId: number;
  if (post.video_path && size <= 50 * 1024 * 1024) {
    const m = await b.api.sendVideo(chatId, new InputFile(post.video_path), {
      caption: fitsInVideo ? `${header}\n\n${caption}` : header,
      supports_streaming: true,
      reply_markup: fitsInVideo ? keyboard(post.id) : undefined,
    });
    msgId = m.message_id;
    if (!fitsInVideo) msgId = (await b.api.sendMessage(chatId, `📣 Caption:\n\n${caption}`, { reply_markup: keyboard(post.id) })).message_id;
  } else {
    msgId = (
      await b.api.sendMessage(chatId, `${header}\n⚠️ Video 50MB dan katta, preview yuborilmadi: ${post.video_path}\n\n${caption}`.slice(0, 4096), {
        reply_markup: keyboard(post.id),
      })
    ).message_id;
  }
  updatePost(post.id, { telegram_message_id: msgId });
  log("info", "Telegram preview yuborildi", { msgId }, post.id);
}

export async function notifyAdmin(text: string): Promise<void> {
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_ADMIN_CHAT_ID) return;
  await getBot().api.sendMessage(config.TELEGRAM_ADMIN_CHAT_ID, text.slice(0, 4096)).catch(() => {});
}

/** Agent qayta ishga tushganda uzilib qolgan postlar haqida xabar beradi. */
export async function notifyInterrupted(post: Post): Promise<void> {
  if (post.status !== "publishing") return notifyAdmin(`⚠️ Draft #${post.id} (${post.topic}) uzilib qoldi. Qaytadan yarating: /draft ${post.topic}`);
  if (!config.TELEGRAM_ADMIN_CHAT_ID) return;
  await getBot()
    .api.sendMessage(config.TELEGRAM_ADMIN_CHAT_ID, `⚠️ #${post.id} (${post.topic}) nashr paytida uzilib qoldi.`, { reply_markup: retryKeyboard(post.id) })
    .catch((e) => log("error", "Uzilgan post xabari yuborilmadi", e, post.id));
}

/** Polling bilan botni ishga tushiradi (tugmalar va buyruqlar). */
export async function startBot(): Promise<void> {
  const b = getBot();

  b.command("start", (ctx) =>
    ctx.reply(
      `Salom! Chat ID: ${ctx.chat.id}\n${isAdmin(ctx.chat.id) ? "✅ Siz admin sifatida sozlangansiz." : "Bu ID ni .env dagi TELEGRAM_ADMIN_CHAT_ID ga yozing."}\n\nBuyruqlar:\n/draft — navbatdagi imkoniyat haqida yangi video\n/draft <mavzu> — shu mavzuda yangi video\n/mavzular — Eelem imkoniyatlari ro'yxati\n/navbat <mavzu> — siz yuborgan navbatdagi .mp4 bilan draft\n/ovoz [voice_id] — ovoz namunasini tinglash\n/videos — navbatdagi videolar\n/status — oxirgi postlar\n\n🎬 Video yuborish: .mp4 ni botga jo'nating (caption = mavzu → darhol draft).`,
    ),
  );

  b.use(async (ctx, next) => {
    if (!isAdmin(ctx.chat?.id)) {
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
      return;
    }
    await next();
  });

  b.command(["draft", "render"], async (ctx) => {
    const topic = ctx.match?.trim();
    const imkoniyat = topic ? imkoniyatTop(topic) : undefined;
    await ctx.reply("🎬 Yangi video yasalmoqda: ssenariy → ovoz → render. Bu 5–8 daqiqa oladi…");
    void (topic ? createDraft({ topic: imkoniyat?.nom ?? topic, imkoniyat }) : createNextDraft())
      .then(sendPreview)
      .catch((e) => ctx.reply(`❌ Draft xatosi: ${(e as Error).message.slice(0, 1500)}`));
  });

  b.command("mavzular", async (ctx) => {
    const chiqqan = ishlatilganImkoniyatlar();
    const qatorlar = IMKONIYATLAR.map((x) => {
      const n = chiqqan.filter((id) => id === x.id).length;
      return `${n ? "✅" : "▫️"} ${x.nom}${n > 1 ? ` (${n} marta)` : ""}\n   /draft ${x.id}`;
    });
    await ctx.reply(`Har kuni shu ro'yxatdan navbatdagisi olinadi:\n\n${qatorlar.join("\n")}`);
  });

  b.command("navbat", async (ctx) => {
    const topic = ctx.match?.trim();
    if (!topic) return ctx.reply("Mavzu yozing: /navbat Eelem haqida");
    await ctx.reply("⏳ Navbatdagi video bilan draft tayyorlanmoqda…");
    void createDraft({ topic, navbatdan: true })
      .then(sendPreview)
      .catch((e) => ctx.reply(`❌ Draft xatosi: ${(e as Error).message}`));
  });

  // Video qabul qilish: botga .mp4 yuboring. Caption = mavzu -> darhol draft; caption yo'q -> navbatga (/navbat ishlatadi).
  b.on([":video", ":document"], async (ctx) => {
    const msg = ctx.message ?? ctx.channelPost;
    const file = msg?.video ?? msg?.document;
    if (!file) return;
    const mime = file.mime_type ?? "";
    if (msg?.document && !mime.startsWith("video/")) return ctx.reply("Faqat video (.mp4) qabul qilinadi.");
    if ((file.file_size ?? 0) > 20 * 1024 * 1024) {
      return ctx.reply(
        `⚠️ Video ${((file.file_size ?? 0) / 1048576).toFixed(1)} MB. Telegram botlar faqat 20 MB gacha yuklab oladi — videoni siqib qayta yuboring.`,
      );
    }

    const topic = msg?.caption?.trim();
    const status = await ctx.reply("📥 Video yuklab olinmoqda…");
    try {
      const tg = await ctx.api.getFile(file.file_id);
      const res = await fetch(`https://api.telegram.org/file/bot${config.TELEGRAM_BOT_TOKEN}/${tg.file_path}`);
      if (!res.ok) throw new Error(`Telegram fayl yuklab olinmadi: HTTP ${res.status}`);
      const dir = path.resolve(config.VIDEO_INPUT_DIR);
      fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, `tg-${Date.now()}.mp4`);
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      log("info", "Telegram'dan video qabul qilindi", { dest, size: file.file_size, topic });

      if (!topic) {
        await ctx.api.editMessageText(status.chat.id, status.message_id,
          "✅ Video navbatga qo'shildi. Uni /navbat <mavzu> bilan ishlatasiz.\n(Darhol draft uchun videoni caption'ga mavzu yozib yuboring.)");
        return;
      }
      await ctx.api.editMessageText(status.chat.id, status.message_id, "⏳ Draft tayyorlanmoqda (AI + video)…");
      // Uzoq ishni fonda bajaramiz, bot boshqa xabarlarga javob berishda davom etadi
      void createDraft({ topic, videoPath: dest })
        .then(sendPreview)
        .catch((e) => ctx.reply(`❌ Draft xatosi: ${(e as Error).message}`));
    } catch (e) {
      await ctx.reply(`❌ Video qabul qilinmadi: ${(e as Error).message}`);
    }
  });

  b.command("videos", async (ctx) => {
    const dir = path.resolve(config.VIDEO_INPUT_DIR);
    const used = usedVideoPaths();
    const queued = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".mp4") && !used.has(path.join(dir, f)))
      : [];
    await ctx.reply(queued.length ? `🎞 Navbatda ${queued.length} ta video:\n${queued.join("\n")}` : "Navbatda video yo'q. Botga .mp4 yuboring.");
  });

  // Ovozni quloq bilan tanlash uchun: to'liq video kutmasdan bir xil matnni istalgan ovozda eshitish
  b.command("ovoz", async (ctx) => {
    const voiceId = ctx.match?.trim() || config.ELEVENLABS_VOICE_ID;
    if (!/^[A-Za-z0-9]{10,40}$/.test(voiceId)) return ctx.reply("ElevenLabs voice ID yozing: /ovoz cjVigY5qzO86Huf0OWal");
    const fayl = path.join(path.resolve(config.DATA_DIR), `ovoz-${Date.now()}.mp3`);
    try {
      await synthesize(nutqMatni(OVOZ_NAMUNASI, OVOZ_NAMUNASI_NUTQ), fayl, { voiceId });
      const joriy = voiceId === config.ELEVENLABS_VOICE_ID;
      await ctx.replyWithAudio(new InputFile(fayl, `${voiceId}.mp3`), {
        caption: joriy ? `🎙 Hozirgi ovoz: ${voiceId}` : `🎙 ${voiceId}\nYoqsa, Railway'da ELEVENLABS_VOICE_ID=${voiceId} qiling.`,
      });
    } catch (e) {
      await ctx.reply(`❌ Ovoz xatosi: ${(e as Error).message}`);
    } finally {
      fs.rmSync(fayl, { force: true });
    }
  });

  b.command("status", async (ctx) => {
    const rows = listPosts(10).map((p) => `#${p.id} ${p.status} — ${p.topic}${p.permalink ? `\n   ${p.permalink}` : ""}`);
    await ctx.reply(rows.join("\n") || "Hali post yo'q");
  });

  b.callbackQuery(/^(approve|reject):(\d+)$/, async (ctx) => {
    const [, action, idStr] = ctx.match!;
    const id = Number(idStr);
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});

    if (action === "reject") {
      await ctx.reply(reject(id) ? `🗑 #${id} bekor qilindi.` : `#${id} allaqachon qayta ishlangan (${getPost(id)?.status}).`);
      return;
    }

    await ctx.reply(`🚀 #${id} nashr qilinmoqda…`);
    try {
      const p = await approveAndPublish(id, (m) => void ctx.reply(m).catch(() => {}));
      await ctx.reply(
        p.status === "published"
          ? `✅ #${id} Instagram'da!\n${p.permalink ?? (p.media_id ? `media_id: ${p.media_id}` : "Oldingi urinishda nashr qilingan ekan.")}`
          : `✅ #${id} tasdiqlandi (DRY_RUN). DRY_RUN=false qilgach, shu tugma bilan haqiqiy post qilasiz.`,
        p.status === "published" ? undefined : { reply_markup: keyboard(id) },
      );
    } catch (e) {
      await ctx.reply(`❌ #${id} nashr xatosi: ${(e as Error).message}`, {
        reply_markup: retryKeyboard(id),
      });
    }
  });

  b.catch((err) => log("error", "Telegram bot xatosi", err.error));
  await b.api.setMyCommands([
    { command: "draft", description: "Yangi video: /draft yoki /draft <mavzu>" },
    { command: "mavzular", description: "Eelem imkoniyatlari va qaysi biri chiqqani" },
    { command: "navbat", description: "Yuborilgan .mp4 bilan draft: /navbat <mavzu>" },
    { command: "ovoz", description: "Ovoz namunasi: /ovoz <voice_id>" },
    { command: "videos", description: "Navbatdagi videolar" },
    { command: "status", description: "Oxirgi postlar holati" },
  ]);
  void b.start({ onStart: (me) => log("info", `Telegram bot ishga tushdi: @${me.username}`) });
}
