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

export function usedVideoPaths(): Set<string> {
  const rows = db
    .prepare("SELECT video_path FROM posts WHERE video_path IS NOT NULL AND status NOT IN ('rejected', 'failed')")
    .all() as { video_path: string }[];
  return new Set(rows.map((r) => path.resolve(r.video_path)));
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
