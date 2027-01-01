import "dotenv/config";
import { z } from "zod";

const bool = z
  .string()
  .optional()
  .transform((v) => v === "1" || v?.toLowerCase() === "true");

const schema = z.object({
  // --- AI ---
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: z.string().default("claude-opus-5-5"),
  BRAND_NAME: z.string().default("Eelem"),
  BRAND_URL: z.string().default("https://eelem-client.vercel.app"),
  /** Ssenariyga haqiqiy kurs/kitob/to'lov holati shu yerdan olinadi. */
  EELEM_API_URL: z.string().default("https://eelem.onrender.com"),
  CONTENT_LANGUAGE: z.string().default("uz"),

  // --- Meta / Instagram ---
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  FB_PAGE_ID: z.string().optional(),
  IG_USER_ID: z.string().optional(),
  IG_ACCESS_TOKEN: z.string().optional(),
  GRAPH_API_VERSION: z.string().default("v27.0"),

  // --- Cloudflare R2 ---
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  /** Bucketga public domen ulangan bo'lsa (masalan https://media.eelem.uz). Bo'lmasa presigned URL ishlatiladi. */
  R2_PUBLIC_BASE_URL: z.string().optional(),
  R2_DELETE_AFTER_PUBLISH: bool,

  // --- Telegram ---
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_ADMIN_CHAT_ID: z.string().optional(),

  // --- Video ---
  /** Tayyor videolar papkasi (Remotion `out/`). Navbatdagi ishlatilmagan .mp4 olinadi. */
  VIDEO_INPUT_DIR: z.string().default("./out"),
  /** Ixtiyoriy: Remotion loyihasi. Berilsa har draft uchun yangi video render qilinadi. */
  REMOTION_PROJECT_DIR: z.string().optional(),
  REMOTION_COMPOSITION: z.string().default("AiReels"),
  REMOTION_CONCURRENCY: z.coerce.number().default(2),

  // --- ElevenLabs (Remotion voiceover) ---
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().default("cjVigY5qzO86Huf0OWal"), // Eric — launch reel'dagi ovoz
  ELEVENLABS_MODEL: z.string().default("eleven_v4"),
  /** 0-1. Past = jonli va o'zgaruvchan ohang, baland = bir xil (robotga o'xshash). ElevenLabs standarti 0.5. */
  ELEVENLABS_STABILITY: z.coerce.number().min(0).max(1).default(0.35),
  ELEVENLABS_SIMILARITY: z.coerce.number().min(0).max(1).default(0.75),

  // --- Scheduler ---
  CRON_SCHEDULE: z.string().default("0 10 * * 1,3,5"),
  CRON_TIMEZONE: z.string().default("Asia/Tashkent"),
  SCHEDULER_ENABLED: bool,

  DRY_RUN: bool,
  DATA_DIR: z.string().default("./data"),
});

export const config = schema.parse(process.env);
export type Config = typeof config;

export function requireEnv<K extends keyof Config>(...keys: K[]): { [P in K]: NonNullable<Config[P]> } {
  const missing = keys.filter((k) => config[k] === undefined || config[k] === "");
  if (missing.length) throw new Error(`.env da yetishmayapti: ${missing.join(", ")}`);
  return Object.fromEntries(keys.map((k) => [k, config[k]])) as { [P in K]: NonNullable<Config[P]> };
}
