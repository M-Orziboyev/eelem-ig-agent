import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

fs.mkdirSync(config.DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(config.DATA_DIR, "agent.db"));
const jsonLogPath = path.join(config.DATA_DIR, "events.jsonl");

db.exec(`
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic TEXT NOT NULL,
  status TEXT NOT NULL,           -- draft | pending_approval | approved | publishing | published | rejected | failed
  script TEXT,
  caption TEXT,
  video_path TEXT,
  imkoniyat TEXT,                 -- imkoniyatlar.ts dagi id (rejali videolar)
  source_path TEXT,               -- navbatdan olingan asl fayl (VIDEO_INPUT_DIR)
  video_url TEXT,
  r2_key TEXT,
  container_id TEXT,
  media_id TEXT,
  permalink TEXT,
  telegram_message_id INTEGER,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  data TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

const ustunlar = new Set(db.prepare("PRAGMA table_info(posts)").all().map((c) => c.name));
if (!ustunlar.has("imkoniyat")) db.exec("ALTER TABLE posts ADD COLUMN imkoniyat TEXT");

// Eski bazalar uchun migratsiya: ustun qo'shiladi va "Video tayyor" loglaridan to'ldiriladi
if (!ustunlar.has("source_path")) {
  db.exec(`
    ALTER TABLE posts ADD COLUMN source_path TEXT;
    UPDATE posts SET source_path = (
      SELECT json_extract(e.data, '$.source') FROM events e
      WHERE e.post_id = posts.id AND e.message = 'Video tayyor' ORDER BY e.id DESC LIMIT 1
    );
  `);
}

export type PostStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "publishing"
  | "published"
  | "rejected"
  | "failed";

export interface Post {
  id: number;
  topic: string;
  status: PostStatus;
  script: string | null;
  caption: string | null;
  video_path: string | null;
  imkoniyat: string | null;
  source_path: string | null;
  video_url: string | null;
  r2_key: string | null;
  container_id: string | null;
  media_id: string | null;
  permalink: string | null;
  telegram_message_id: number | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export function createPost(topic: string): Post {
  const r = db.prepare("INSERT INTO posts (topic, status) VALUES (?, 'draft')").run(topic);
  return getPost(Number(r.lastInsertRowid))!;
}

export function getPost(id: number): Post | undefined {
  return db.prepare("SELECT * FROM posts WHERE id = ?").get(id) as Post | undefined;
}

export function listPosts(limit = 10): Post[] {
  return db.prepare("SELECT * FROM posts ORDER BY id DESC LIMIT ?").all(limit) as unknown as Post[];
}

/** Videosi chiqqan imkoniyatlar, eskisidan yangisiga. Yiqilgan draft hisoblanmaydi: ertaga o'sha mavzu qaytadan olinadi. */
export function ishlatilganImkoniyatlar(): string[] {
  const rows = db.prepare("SELECT imkoniyat FROM posts WHERE imkoniyat IS NOT NULL AND video_path IS NOT NULL ORDER BY id").all();
  return rows.map((r) => String(r.imkoniyat));
}

/** Oxirgi ssenariylarning hooklari (script matnidagi "HOOK:" qatori). */
export function oxirgiHooklar(limit = 12): string[] {
  return listPosts(limit).flatMap((p) => /^HOOK: (.+)$/m.exec(p.script ?? "")?.[1] ?? []);
}

/**
 * Band qilingan navbat videolari. Rad etilgan yoki draft bosqichida yiqilgan postning videosi navbatga qaytadi;
 * nashrda yiqilgani (video_path bor) band qoladi, chunki uni "Qayta urinish" bilan nashr qilish mumkin.
 */
export function usedVideoPaths(): Set<string> {
  const rows = db
    .prepare(
      `SELECT source_path FROM posts WHERE source_path IS NOT NULL
       AND status != 'rejected' AND NOT (status = 'failed' AND video_path IS NULL)`,
    )
    .all() as { source_path: string }[];
  return new Set(rows.map((r) => path.resolve(r.source_path)));
}

/** Jarayon to'xtaganda yarim yo'lda qolgan postlarni "failed" qiladi. Faqat agent ishga tushganda chaqiriladi. */
export function recoverInterrupted(): Post[] {
  const rows = db.prepare("SELECT * FROM posts WHERE status IN ('draft', 'publishing')").all() as unknown as Post[];
  for (const p of rows) updatePost(p.id, { status: "failed", error: "Agent qayta ishga tushgani uchun uzilib qoldi" });
  return rows;
}

type Updatable = Partial<Omit<Post, "id" | "created_at" | "updated_at">>;

export function updatePost(id: number, fields: Updatable): Post {
  const keys = Object.keys(fields) as (keyof Updatable)[];
  if (keys.length) {
    const sets = keys.map((k) => `${k} = ?`).join(", ");
    const values = keys.map((k) => (fields[k] ?? null) as string | number | null);
    db.prepare(`UPDATE posts SET ${sets}, updated_at = datetime('now') WHERE id = ?`).run(...values, id);
  }
  return getPost(id)!;
}

/** Atomik status o'tishi: ikki marta bosilgan tugma ikki marta post qilmasligi uchun. */
export function transition(id: number, from: PostStatus[], to: PostStatus): boolean {
  const placeholders = from.map(() => "?").join(",");
  const r = db
    .prepare(`UPDATE posts SET status = ?, updated_at = datetime('now') WHERE id = ? AND status IN (${placeholders})`)
    .run(to, id, ...from);
  return Number(r.changes) === 1;
}

export function log(level: "info" | "warn" | "error", message: string, data?: unknown, postId?: number) {
  const entry = { at: new Date().toISOString(), level, postId, message, data };
  const line = `[${entry.at}] ${level.toUpperCase()}${postId ? ` #${postId}` : ""} ${message}`;
  (level === "error" ? console.error : console.log)(line, data !== undefined ? safeJson(data) : "");
  fs.appendFileSync(jsonLogPath, JSON.stringify(entry) + "\n");
  db.prepare("INSERT INTO events (post_id, level, message, data) VALUES (?, ?, ?, ?)").run(
    postId ?? null,
    level,
    message,
    data === undefined ? null : safeJson(data),
  );
}

function safeJson(v: unknown): string {
  if (v instanceof Error) return JSON.stringify({ name: v.name, message: v.message });
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}
