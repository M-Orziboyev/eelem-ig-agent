import fs from "node:fs";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import { config, requireEnv } from "../config.js";
import { log } from "../db.js";
import { alignmentSozlari, subtitrgaOtkaz, tegsiz, vazn, type Alignment } from "./speech.js";

export interface Soz {
  matn: string;
  b: number;
  o: number;
}

/** Uzluksiz ohang uchun: shu videoning oldingi sahnalari so'rov ID lari. */
export interface Davom {
  ids: string[];
}

/** eleven_v3 faqat 0 / 0.5 / 1 ni qabul qiladi va sahnalarni bog'lashni (stitching) qo'llamaydi. */
const v3 = () => config.ELEVENLABS_MODEL.startsWith("eleven_v3");
const barqarorlik = () => (v3() ? Math.round(config.ELEVENLABS_STABILITY * 2) / 2 : config.ELEVENLABS_STABILITY);

/**
 * ElevenLabs: nutq matni -> mp3 va (bo'lsa) harflarning aniq vaqti.
 * 429/5xx da qayta urinadi. Qo'shimcha sozlamalar rad etilsa (400/422),
 * ular bosqichma-bosqich olib tashlanadi: avval til va bog'lash, keyin ohang sozlamalari.
 */
export async function synthesize(
  nutq: string,
  outFile: string,
  { davom, voiceId = config.ELEVENLABS_VOICE_ID }: { davom?: Davom; voiceId?: string } = {},
): Promise<Alignment | null> {
  const { ELEVENLABS_API_KEY } = requireEnv("ELEVENLABS_API_KEY");
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_128`;
  let soddalik = 0;
  for (let attempt = 0; ; ) {
    const body: Record<string, unknown> = { text: nutq, model_id: config.ELEVENLABS_MODEL };
    if (soddalik < 2) body.voice_settings = { stability: barqarorlik(), similarity_boost: config.ELEVENLABS_SIMILARITY };
    if (soddalik < 1) {
      if (config.CONTENT_LANGUAGE) body.language_code = config.CONTENT_LANGUAGE;
      if (davom?.ids.length && !v3()) body.previous_request_ids = davom.ids.slice(-3);
    }
    const res = await fetch(url, {
      method: "POST",
      headers: { "xi-api-key": ELEVENLABS_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (res.ok) {
      const json = (await res.json()) as { audio_base64?: string; alignment?: Alignment | null };
      if (!json.audio_base64) throw new Error("ElevenLabs javobida ovoz yo'q");
      fs.writeFileSync(outFile, Buffer.from(json.audio_base64, "base64"));
      const id = res.headers.get("request-id");
      if (id) davom?.ids.push(id);
      return json.alignment ?? null;
    }
    const xato = (await res.text()).slice(0, 300);
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt++));
      continue;
    }
    if ((res.status === 400 || res.status === 422) && soddalik < 2) {
      log("warn", "ElevenLabs ovoz sozlamalarini qabul qilmadi, soddaroq so'rov yuborilmoqda", xato);
      soddalik++;
      continue;
    }
    throw new Error(`ElevenLabs ${res.status}: ${xato}`);
  }
}

function ffmpegStderr(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath as unknown as string, args);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", () => resolve(err));
  });
}

/**
 * Subtitr so'zlarining vaqti. Aniq manba: ElevenLabs bergan harf vaqtlari. U bo'lmasa ovozdagi
 * jimliklardan taxmin qilinadi (Remotion loyihasidagi vaqt.mjs bilan bir xil algoritm).
 */
export async function wordTimings(mp3: string, nutq: string, voiceover: string, alignment?: Alignment | null): Promise<{ oxiri: number; sozlar: Soz[] }> {
  const stderr = await ffmpegStderr(["-hide_banner", "-i", mp3, "-af", "silencedetect=noise=-38dB:d=0.18", "-f", "null", "-"]);
  const [, soat, daqiqa, son] = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr) ?? [];
  if (!son) throw new Error(`${mp3} o'qilmadi: ${stderr.slice(-300)}`);
  const uzunlik = Number(soat) * 3600 + Number(daqiqa) * 60 + Number(son);
  const jimlar = [...stderr.matchAll(/silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(
    (m) => [Math.max(0, Number(m[1])), Number(m[2])] as [number, number],
  );
  const boshi = jimlar[0] && jimlar[0][0] < 0.05 ? jimlar.shift()![1] : 0;
  const oxirgi = jimlar.at(-1);
  const oxiri = oxirgi && oxirgi[1] > uzunlik - 0.12 ? jimlar.pop()![0] : uzunlik;

  const aniq = alignmentSozlari(alignment);
  if (aniq && aniq.at(-1)!.o <= uzunlik + 0.5) {
    return { oxiri: Number(Math.max(oxiri, Math.min(uzunlik, aniq.at(-1)!.o)).toFixed(2)), sozlar: subtitrgaOtkaz(aniq, voiceover) };
  }

  const sozlar = tegsiz(nutq).split(/\s+/).filter(Boolean);
  const ajrat = (belgi: RegExp) => {
    const g: string[][] = [[]];
    sozlar.forEach((soz, i) => {
      g.at(-1)!.push(soz);
      if (belgi.test(soz) && i < sozlar.length - 1) g.push([]);
    });
    return g;
  };
  const gaplar = [/[.!?,:]$/, /[.!?]$/].map(ajrat).find((g) => jimlar.length >= g.length - 1);
  const pauzalar = gaplar
    ? [...jimlar].sort((a, b) => b[1] - b[0] - (a[1] - a[0])).slice(0, gaplar.length - 1).sort((a, b) => a[0] - b[0])
    : null;
  const guruhlar = pauzalar && gaplar ? gaplar : [sozlar];
  const oraliqlar: [number, number][] =
    pauzalar && gaplar ? gaplar.map((_, i) => [i ? pauzalar[i - 1][1] : boshi, pauzalar[i]?.[0] ?? oxiri]) : [[boshi, oxiri]];

  const natija = guruhlar.flatMap((gap, i) => {
    const [b, o] = oraliqlar[i];
    const jami = gap.reduce((a, s) => a + vazn(s), 0);
    let t = b;
    return gap.map((s) => {
      const bosh = t;
      t += ((o - b) * vazn(s)) / jami;
      return { matn: s, b: Number(bosh.toFixed(2)), o: Number(t.toFixed(2)) };
    });
  });
  return { oxiri: Number(oxiri.toFixed(2)), sozlar: subtitrgaOtkaz(natija, voiceover) };
}
