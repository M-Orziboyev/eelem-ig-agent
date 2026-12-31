import { config } from "./config.js";
import { createPost, getPost, updatePost, transition, log, type Post } from "./db.js";
import { generateReelContent, buildCaption, scriptToText, type ReelContent } from "./content/generator.js";
import { prepareVideo } from "./video/pipeline.js";
import { uploadVideo, deleteObject } from "./storage/r2.js";
import { publishReel, isContainerPublished } from "./instagram/publisher.js";

export interface DraftOptions {
  topic: string;
  videoPath?: string;
  context?: string;
  /** AI chaqirmasdan shablon matn ishlatish (test uchun). */
  noAi?: boolean;
  /** Navbatdagi videoni emas, Remotion bilan yangi video yasash. */
  forceRender?: boolean;
}

/** AI ishlatilmaganda (test) qo'llaniladigan shablon. */
function templateContent(topic: string): ReelContent {
  return {
    hook: `${config.BRAND_NAME}: ${topic}`,
    scenes: [
      { type: "Hook", on_screen_text: topic, accent: null, bullets: [], screen: "none", voiceover: `${topic}.`, seconds: 4 },
      { type: "Cta", on_screen_text: "Kurslar, kitoblar, darsliklar", accent: "Havola profilda", bullets: [], screen: "none", voiceover: "Profildagi havolaga kiring va bugunoq boshlang!", seconds: 4 },
    ],
    caption: `${config.BRAND_NAME} — ${topic}.\n\nBatafsil: ${config.BRAND_URL}`,
    hashtags: ["#eelem", "#onlaynkurs", "#taʼlim", "#uzbekistan"],
    cta: `Hoziroq sinab ko'ring: ${config.BRAND_URL}`,
  };
}

/** Draft yaratadi: AI kontent -> video -> DB. Telegram'ga yuborish chaqiruvchi zimmasida. */
export async function createDraft(opts: DraftOptions): Promise<Post> {
  const post = createPost(opts.topic);
  log("info", "Draft boshlandi", { topic: opts.topic }, post.id);
  try {
    const content = opts.noAi ? templateContent(opts.topic) : await generateReelContent(opts.topic, opts.context);
    const caption = buildCaption(content);
    updatePost(post.id, { script: scriptToText(content), caption });
    log("info", "Kontent yaratildi", { chars: caption.length, ai: !opts.noAi }, post.id);

    const videoPath = await prepareVideo(post.id, content, opts.videoPath, opts.forceRender);
    return updatePost(post.id, { video_path: videoPath, status: "pending_approval" });
  } catch (e) {
    log("error", "Draft xatosi", e, post.id);
    updatePost(post.id, { status: "failed", error: (e as Error).message });
    throw e;
  }
}

/**
 * Tasdiqlangan postni nashr qiladi. Atomik status o'tishi tufayli
 * bir post ikki marta nashr qilinmaydi.
 */
export async function approveAndPublish(id: number, onProgress: (m: string) => void = () => {}): Promise<Post> {
  const post = getPost(id);
  if (post && (!post.video_path || !post.caption)) throw new Error(`#${id}: video yoki caption yo'q`);
  // "approved" = DRY_RUN'da tasdiqlangan, keyin haqiqiy nashr qilish mumkin
  if (!post?.video_path || !post.caption || !transition(id, ["pending_approval", "approved", "failed"], "publishing")) {
    throw new Error(`#${id} nashrga tayyor emas (status: ${getPost(id)?.status ?? "topilmadi"})`);
  }

  if (config.DRY_RUN) {
    log("info", "DRY_RUN: R2 va Instagram o'tkazib yuborildi", { caption: post.caption.slice(0, 80) }, id);
    onProgress("🧪 DRY_RUN: R2 upload va Instagram publish o'tkazib yuborildi.");
    return updatePost(id, { status: "approved", error: null });
  }

  let r2Key: string | undefined;
  try {
    // Oldingi urinish aslida nashr qilingan bo'lsa, ikkinchi marta post qilmaymiz
    if (post.container_id && (await isContainerPublished(post.container_id))) {
      log("info", "Oldingi urinishda nashr qilingan ekan", { containerId: post.container_id }, id);
      return updatePost(id, { status: "published", error: null });
    }

    onProgress("☁️ Video R2 ga yuklanmoqda…");
    const up = await uploadVideo(post.video_path, id);
    r2Key = up.key;
    updatePost(id, { r2_key: up.key, video_url: up.url });
    log("info", "R2 upload tugadi", { key: up.key }, id);

    const res = await publishReel(up.url, post.caption, onProgress, (containerId) => updatePost(id, { container_id: containerId }));
    log("info", "Instagram'ga nashr qilindi", res, id);
    const done = updatePost(id, {
      status: "published",
      container_id: res.containerId,
      media_id: res.mediaId,
      permalink: res.permalink ?? null,
      error: null,
    });
    if (config.R2_DELETE_AFTER_PUBLISH && r2Key) await deleteObject(r2Key).catch(() => {});
    return done;
  } catch (e) {
    log("error", "Nashr xatosi", e, id);
    updatePost(id, { status: "failed", error: (e as Error).message });
    throw e;
  }
}

export function reject(id: number): boolean {
  const ok = transition(id, ["pending_approval", "approved", "failed"], "rejected");
  if (ok) log("info", "Rad etildi", undefined, id);
  return ok;
}
