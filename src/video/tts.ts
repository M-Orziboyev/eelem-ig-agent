import fs from "node:fs";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import { config, requireEnv } from "../config.js";

export interface Soz {
  matn: string;
  b: number;
  o: number;
}

/** ElevenLabs: matn -> mp3. 429/5xx da qayta urinadi. */
export async function synthesize(text: string, outFile: string): Promise<void> {
  const { ELEVENLABS_API_KEY } = requireEnv("ELEVENLABS_API_KEY");
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${config.ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "xi-api-key": ELEVENLABS_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: config.ELEVENLABS_MODEL }),
      signal: AbortSignal.timeout(120_000),
    });
    if (res.ok) {
      fs.writeFileSync(outFile, Buffer.from(await res.arrayBuffer()));
      return;
    }
    const body = (await res.text()).slice(0, 300);
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt));
      continue;
    }
    throw new Error(`ElevenLabs ${res.status}: ${body}`);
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

const vazn = (soz: string) => soz.replace(/[^\p{L}\p{N}]/gu, "").length + 1.5;

/**
 * Ovozdagi jimliklarni topib, har so'zning boshlanish/tugash vaqtini taxmin qiladi
 * (Remotion loyihasidagi vaqt.mjs bilan bir xil algoritm). Subtitr shu vaqtlarga moslanadi.
 */
export async function wordTimings(mp3: string, text: string): Promise<{ oxiri: number; sozlar: Soz[] }> {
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

  const sozlar = text.split(/\s+/).filter(Boolean);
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
  return { oxiri: Number(oxiri.toFixed(2)), sozlar: natija };
}
