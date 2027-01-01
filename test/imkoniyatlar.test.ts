import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { burchak, EKRANLAR, IMKONIYATLAR, imkoniyatTop, keyingiImkoniyat } from "../src/content/imkoniyatlar.js";
import type { Faktlar } from "../src/content/facts.js";

const hammasiBor: Faktlar = { matn: "", click: true, payme: true, aiVideoKurs: true, tezKunda: true, bepulKitob: true, shpargalkalar: true };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ig-imkoniyat-"));
let db: typeof import("../src/db.js");
let agent: typeof import("../src/agent.js");

before(async () => {
  Object.assign(process.env, { DATA_DIR: tmp, VIDEO_INPUT_DIR: path.join(tmp, "inbox"), REMOTION_PROJECT_DIR: "" });
  db = await import("../src/db.js");
  agent = await import("../src/agent.js");
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test("hamma imkoniyat chiqmaguncha hech biri takrorlanmaydi, keyin boshqa tomondan keladi", () => {
  const n = IMKONIYATLAR.length;
  const chiqqan: string[] = [];
  const mavzular: string[] = [];
  for (let i = 0; i < n * 3; i++) {
    const x = keyingiImkoniyat(chiqqan, hammasiBor);
    mavzular.push(`${x.id}: ${burchak(x, chiqqan)}`);
    chiqqan.push(x.id);
  }
  for (let i = 0; i + n <= chiqqan.length; i++) assert.equal(new Set(chiqqan.slice(i, i + n)).size, n);
  assert.equal(new Set(mavzular).size, n * 3);
});

test("saytda yo'q narsa navbatga kirmaydi", () => {
  const yoq = { ...hammasiBor, click: false, payme: false, aiVideoKurs: false, tezKunda: false, bepulKitob: false, shpargalkalar: false };
  const chiqqan: string[] = [];
  for (let i = 0; i < 30; i++) chiqqan.push(keyingiImkoniyat(chiqqan, yoq).id);
  for (const id of ["ai-video-kurs", "tez-kunda", "python-kitob", "shpargalkalar", "pul-qaytarish"]) assert.ok(!chiqqan.includes(id), id);
});

test("katalog to'g'ri: id'lar yagona, har ekranning rasmi va video shablonida o'rni bor", () => {
  assert.equal(new Set(IMKONIYATLAR.map((x) => x.id)).size, IMKONIYATLAR.length);
  assert.equal(imkoniyatTop(" Sertifikat ")?.id, "sertifikat");
  const shablon = fs.readFileSync("remotion/reels/src/AiReels.tsx", "utf8");
  for (const e of Object.keys(EKRANLAR)) {
    assert.ok(fs.existsSync(`remotion/reels/public/ekran/${e}.jpg`), e);
    assert.match(shablon, new RegExp(`^  '?${e}'?: \\{ dan`, "m"));
  }
});

test("yiqilgan draft imkoniyatni sarflamaydi, hooklar ssenariydan olinadi", async () => {
  const [x] = IMKONIYATLAR;
  await assert.rejects(agent.createDraft({ topic: x.nom, imkoniyat: x, noAi: true }), /Video topilmadi/);
  assert.deepEqual(db.ishlatilganImkoniyatlar(), []);
  db.updatePost(db.listPosts(1)[0].id, { video_path: "v.mp4" });
  assert.deepEqual(db.ishlatilganImkoniyatlar(), [x.id]);
  assert.match(db.listPosts(1)[0].topic, /^Dars yonidagi qaydlar: Daftarga/);
  assert.match(db.oxirgiHooklar()[0], /^Eelem: Dars yonidagi/);
});
