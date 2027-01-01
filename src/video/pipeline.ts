import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import ffprobe from "ffprobe-static";
import { config } from "../config.js";
import { usedVideoPaths, updatePost, log } from "../db.js";
import type { ReelContent } from "../content/generator.js";
import { nutqMatni } from "./speech.js";
import { synthesize, wordTimings, type Davom } from "./tts.js";

function run(cmd: string, args: string[], cwd?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code, signal) =>
      code === 0
        ? resolve(out)
        : reject(
            new Error(
              `${path.basename(cmd)} ${signal ? `signal ${signal} (ehtimol xotira yetmadi)` : `exit ${code}`}: ${err.slice(-800)}`,
            ),
          ),
    );
  });
}

export interface VideoInfo {
  durationSec: number;
  width: number;
  height: number;
  videoCodec: string;
  audioCodec?: string;
  sizeBytes: number;
}

export async function probe(file: string): Promise<VideoInfo> {
  const json = JSON.parse(
    await run(ffprobe.path, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file]),
  );
  const v = json.streams.find((s: any) => s.codec_type === "video");
  const a = json.streams.find((s: any) => s.codec_type === "audio");
  return {
    durationSec: Number(json.format.duration),
    width: v?.width,
    height: v?.height,
    videoCodec: v?.codec_name,
    audioCodec: a?.codec_name,
    sizeBytes: Number(json.format.size),
  };
}

/** Instagram Reels talablari: 3s–15min, H.264/HEVC, AAC, ≤300MB, tavsiya 9:16 1080x1920. */
export function validateForReels(info: VideoInfo): string[] {
  const issues: string[] = [];
  if (info.durationSec < 3 || info.durationSec > 900) issues.push(`davomiylik ${info.durationSec.toFixed(1)}s (3s–15min bo'lishi kerak)`);
  if (info.sizeBytes > 300 * 1024 * 1024) issues.push("hajm 300MB dan katta");
  if (!["h264", "hevc"].includes(info.videoCodec)) issues.push(`video codec ${info.videoCodec}`);
  if (info.audioCodec && info.audioCodec !== "aac") issues.push(`audio codec ${info.audioCodec}`);
  const ratio = info.width / info.height;
  if (Math.abs(ratio - 9 / 16) > 0.02) issues.push(`nisbat ${info.width}x${info.height} (9:16 tavsiya etiladi)`);
  return issues;
}

/**
 * IG uchun normallashtiradi: 9:16 (kichik videolar 720x1280, kattalari 1080x1920), 30fps, H.264, yuv420p, AAC 48k, faststart.
 * Serverdagi RAM cheklovi uchun: veryfast preset, 2 thread.
 */
export async function normalizeForReels(input: string, output: string, srcWidth = 1080): Promise<void> {
  if (!ffmpegPath) throw new Error("ffmpeg-static bu platformada topilmadi");
  const [w, h] = srcWidth >= 1080 ? [1080, 1920] : [720, 1280];
  await run(ffmpegPath as unknown as string, [
    "-y", "-hide_banner", "-loglevel", "error", "-threads", "2", "-i", input,
    "-vf", `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black,fps=30,format=yuv420p`,
    "-c:v", "libx264", "-profile:v", "high", "-preset", "veryfast", "-crf", "21", "-maxrate", "8M", "-bufsize", "16M",
    "-threads", "2",
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
    "-movflags", "+faststart",
    output,
  ]);
}

/**
 * Remotion AiReels render: har sahna uchun ElevenLabs ovozi -> so'z vaqtlari -> props -> render -> loudnorm.
 * Ovozlar Remotion'ning public/ai/post-N/ papkasiga yoziladi va render tugagach o'chiriladi.
 */
async function renderWithRemotion(postId: number, content: ReelContent, outFile: string): Promise<void> {
  const dir = path.resolve(config.REMOTION_PROJECT_DIR!);
  const rel = `ai/post-${postId}-${Date.now()}`;
  const audioDir = path.join(dir, "public", rel);
  fs.mkdirSync(audioDir, { recursive: true });
  const propsFile = path.join(path.dirname(outFile), `props-${postId}.json`);
  const rawFile = outFile.replace(/\.mp4$/, ".noloud.mp4");
  try {
    const sahnalar = [];
    const davom: Davom = { ids: [] };
    for (const [i, sc] of content.scenes.entries()) {
      const mp3 = path.join(audioDir, `${i + 1}.mp3`);
      const nutq = nutqMatni(sc.voiceover, sc.speech);
      const alignment = await synthesize(nutq, mp3, { davom });
      const t = await wordTimings(mp3, nutq, sc.voiceover, alignment);
      sahnalar.push({
        tur: sc.type,
        sarlavha: sc.on_screen_text,
        urgu: sc.accent,
        bandlar: sc.bullets,
        ekran: sc.screen === "none" ? null : sc.screen,
        ovoz: `${rel}/${i + 1}.mp3`,
        ...t,
      });
    }
    log("info", "Ovozlar tayyor (ElevenLabs)", { sahnalar: sahnalar.length, soniya: sahnalar.reduce((a, s) => a + s.oxiri, 0).toFixed(1) }, postId);
    fs.writeFileSync(propsFile, JSON.stringify({ sahnalar, korinish: postId }));
    // npx/shell'siz: bo'sh joyli yo'llar ("New Era") buzilmasin, Linux va Windows'da bir xil ishlasin
    await run(
      process.execPath,
      [
        path.join(dir, "node_modules", "@remotion", "cli", "remotion-cli.js"), "render", "src/index.ts", config.REMOTION_COMPOSITION, rawFile,
        `--props=${propsFile}`, `--concurrency=${config.REMOTION_CONCURRENCY}`, "--crf=18", "--log=error",
      ],
      dir,
    );
    // Instagram uchun ovoz balandligi: -14 LUFS (launch reel bilan bir xil)
    await run(ffmpegPath as unknown as string, [
      "-y", "-hide_banner", "-loglevel", "error", "-i", rawFile, "-c:v", "copy",
      "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", outFile,
    ]);
  } finally {
    fs.rmSync(audioDir, { recursive: true, force: true });
    fs.rmSync(propsFile, { force: true });
    fs.rmSync(rawFile, { force: true });
  }
}

function pickReadyVideo(): string | undefined {
  const dir = path.resolve(config.VIDEO_INPUT_DIR);
  if (!fs.existsSync(dir)) return undefined;
  const used = usedVideoPaths();
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".mp4") && !f.includes(".reels."))
    .map((f) => path.join(dir, f))
    .filter((f) => !used.has(path.resolve(f)))
    .sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs)[0];
}

/**
 * Video manbasi: aniq berilgan fayl, `navbatdan` so'ralsa botga yuborilgan .mp4, aks holda Remotion bilan yangi video.
 * Remotion sozlanmagan bo'lsa navbatdagi .mp4 olinadi.
 * Natija har doim IG talablariga moslab normallashtirilgan fayl.
 */
export async function prepareVideo(postId: number, content: ReelContent, explicitPath?: string, navbatdan = false): Promise<string> {
  const workDir = path.resolve(config.DATA_DIR, "videos");
  fs.mkdirSync(workDir, { recursive: true });

  let source = explicitPath ? path.resolve(explicitPath) : navbatdan || !config.REMOTION_PROJECT_DIR ? pickReadyVideo() : undefined;
  if (navbatdan && !source) throw new Error("Navbatda video yo'q: botga .mp4 yuboring.");
  // Darhol band qilamiz: keyingi yoki parallel draft shu videoni olmasin
  if (source) updatePost(postId, { source_path: source });
  if (!source && config.REMOTION_PROJECT_DIR) {
    source = path.join(workDir, `post-${postId}.raw.mp4`);
    log("info", "Remotion render boshlandi", { composition: config.REMOTION_COMPOSITION }, postId);
    const t0 = Date.now();
    await renderWithRemotion(postId, content, source);
    log("info", "Remotion render tugadi", { soniya: Math.round((Date.now() - t0) / 1000) }, postId);
  }
  if (!source || !fs.existsSync(source)) {
    throw new Error("Video topilmadi: botga .mp4 yuboring yoki REMOTION_PROJECT_DIR ni sozlang.");
  }

  const before = await probe(source);
  const issues = validateForReels(before);
  // 9:16, H.264/AAC va kamida 720p bo'lsa — qayta kodlamaymiz (IG 720x1280 ni ham qabul qiladi; upscale sifat bermaydi, faqat RAM yeydi)
  const isCompliant = issues.length === 0 && before.width >= 720;
  const finalPath = path.join(workDir, `post-${postId}.reels.mp4`);

  if (isCompliant) {
    fs.copyFileSync(source, finalPath);
  } else {
    log("info", "Video normallashtirilmoqda (ffmpeg)", { source, issues, before }, postId);
    await normalizeForReels(source, finalPath, before.width);
  }
  const after = await probe(finalPath);
  const remaining = validateForReels(after);
  if (remaining.length) throw new Error(`Video Reels talablariga mos emas: ${remaining.join("; ")}`);
  log("info", "Video tayyor", { source, finalPath, after }, postId);
  return finalPath;
}
