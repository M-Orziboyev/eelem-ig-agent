import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import ffmpeg from "ffmpeg-static";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ig-agent-"));
const inbox = path.join(tmp, "inbox");
Object.assign(process.env, {
  DATA_DIR: path.join(tmp, "data"), VIDEO_INPUT_DIR: inbox, REMOTION_PROJECT_DIR: "", DRY_RUN: "true",
  IG_USER_ID: "1", IG_ACCESS_TOKEN: "test", R2_ACCOUNT_ID: "", R2_BUCKET: "",
});

let db: typeof import("../src/db.js");
let agent: typeof import("../src/agent.js");
let config: typeof import("../src/config.js").config;

before(async () => {
  fs.mkdirSync(inbox);
  execFileSync(ffmpeg as unknown as string, [
    "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=720x1280:d=3.2:r=30", "-f", "lavfi", "-i", "sine=d=3.2",
    "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(inbox, "a.mp4"),
  ]);
  fs.copyFileSync(path.join(inbox, "a.mp4"), path.join(inbox, "b.mp4"));
  fs.utimesSync(path.join(inbox, "a.mp4"), 1, 1);

  // Eski sxemadagi baza: "old" post a.mp4 ni ishlatgan, buni faqat log biladi
  fs.mkdirSync(process.env.DATA_DIR!);
  const old = new DatabaseSync(path.join(process.env.DATA_DIR!, "agent.db"));
  old.exec(`CREATE TABLE posts (id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL, status TEXT NOT NULL, script TEXT, caption TEXT,
    video_path TEXT, video_url TEXT, r2_key TEXT, container_id TEXT, media_id TEXT, permalink TEXT, telegram_message_id INTEGER, error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER, level TEXT NOT NULL, message TEXT NOT NULL, data TEXT,
    at TEXT NOT NULL DEFAULT (datetime('now')));
    INSERT INTO posts (topic, status, video_path) VALUES ('old', 'published', 'x.reels.mp4');`);
  old.prepare("INSERT INTO events (post_id, level, message, data) VALUES (1, 'info', 'Video tayyor', ?)").run(JSON.stringify({ source: path.join(inbox, "a.mp4") }));
  old.close();

  db = await import("../src/db.js");
  agent = await import("../src/agent.js");
  ({ config } = await import("../src/config.js"));
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test("navbatdagi video bir marta ishlatiladi, rad etilsa qaytadi", async () => {
  const p = await agent.createDraft({ topic: "t", noAi: true });
  assert.equal(p.source_path, path.join(inbox, "b.mp4")); // a.mp4 migratsiyadan band
  await assert.rejects(agent.createDraft({ topic: "t2", noAi: true }), /Video topilmadi/);
  agent.reject(p.id);
  const again = await agent.createDraft({ topic: "t3", noAi: true });
  assert.equal(again.source_path, path.join(inbox, "b.mp4"));
});

const ready = (extra = {}) => db.updatePost(db.createPost("p").id, { status: "pending_approval", video_path: "v.mp4", caption: "c", ...extra });

test("DRY_RUN'da tasdiqlangan postni keyin haqiqiy nashr qilish mumkin", async () => {
  const p = ready();
  assert.equal((await agent.approveAndPublish(p.id)).status, "approved");
  config.DRY_RUN = false;
  // R2 sozlanmagan: demak nashr bosqichiga yetib bordi
  await assert.rejects(agent.approveAndPublish(p.id), /R2_BUCKET/);
  assert.equal(db.getPost(p.id)!.status, "failed");
});

test("videosiz post publishing'da qotib qolmaydi", async () => {
  const p = ready({ video_path: null });
  await assert.rejects(agent.approveAndPublish(p.id), /video yoki caption/);
  assert.equal(db.getPost(p.id)!.status, "pending_approval");
});

test("uzilgan post tiklanadi va ikki marta nashr qilinmaydi", async (t) => {
  config.DRY_RUN = false;
  const p = ready({ status: "publishing", container_id: "c1" });
  assert.deepEqual(db.recoverInterrupted().map((x) => x.id), [p.id]);
  assert.equal(db.getPost(p.id)!.status, "failed");
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (_u: string, o: RequestInit) => {
    calls.push(o.method!);
    return new Response(JSON.stringify({ status_code: "PUBLISHED" }));
  });
  assert.equal((await agent.approveAndPublish(p.id)).status, "published");
  assert.deepEqual(calls, ["GET"]);
});
