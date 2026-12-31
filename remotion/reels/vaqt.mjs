// ElevenLabs (yoki boshqa) mp3 larni public/ovoz/ ga shu nomlar bilan qo'ygach: npm run vaqt
// Almashgan fayllarda nutq boshi, oxiri va pauzalari topiladi, subtitr vaqti shunga moslanadi.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const { sahnalar } = JSON.parse(readFileSync('ssenariy.json', 'utf8'));
const VAQT = 'src/vaqt.json';
const vaqt = JSON.parse(readFileSync(VAQT, 'utf8'));
const vazn = soz => soz.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5;

for (const { id, matn } of sahnalar) {
  const fayl = `public/ovoz/${id}.mp3`;
  if (!existsSync(fayl)) throw new Error(`${fayl} topilmadi`);
  const hash = createHash('md5').update(readFileSync(fayl)).digest('hex');
  const sozlar = matn.split(/\s+/);
  const eskiMatn = vaqt[id]?.sozlar.map(s => s.matn).join(' ');
  if (vaqt[id]?.hash === hash && eskiMatn === sozlar.join(' ')) {
    console.log(`${id}: o'zgarmagan`);
    continue;
  }

  const { stderr } = spawnSync('npx', ['remotion', 'ffmpeg', '-i', fayl, '-af', 'silencedetect=noise=-38dB:d=0.18', '-f', 'null', '-'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const [, soat, daqiqa, son] = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr) ?? [];
  if (!son) throw new Error(`${fayl} o'qilmadi:\n${stderr.slice(-400)}`);
  const uzunlik = Number(soat) * 3600 + Number(daqiqa) * 60 + Number(son);
  const jimlar = [...stderr.matchAll(/silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(m => [Math.max(0, Number(m[1])), Number(m[2])]);
  const boshi = jimlar[0]?.[0] < 0.05 ? jimlar.shift()[1] : 0;
  const oxirgi = jimlar.at(-1);
  const oxiri = oxirgi && oxirgi[1] > uzunlik - 0.12 ? jimlar.pop()[0] : uzunlik;

  // Eng uzun pauzalar gaplar orasiga qo'yiladi. Vergulda pauza yetmasa, faqat gap oxirlari olinadi.
  const ajrat = belgi => {
    const g = [[]];
    sozlar.forEach((soz, i) => {
      g.at(-1).push(soz);
      if (belgi.test(soz) && i < sozlar.length - 1) g.push([]);
    });
    return g;
  };
  const gaplar = [/[.!?,:]$/, /[.!?]$/].map(ajrat).find(g => jimlar.length >= g.length - 1);
  const pauzalar = gaplar
    ? [...jimlar].sort((a, b) => b[1] - b[0] - (a[1] - a[0])).slice(0, gaplar.length - 1).sort((a, b) => a[0] - b[0])
    : null;
  const oraliqlar = pauzalar
    ? gaplar.map((_, i) => [i ? pauzalar[i - 1][1] : boshi, pauzalar[i]?.[0] ?? oxiri])
    : [[boshi, oxiri]];
  const natija = (pauzalar ? gaplar : [sozlar]).flatMap((gap, i) => {
    const [b, o] = oraliqlar[i];
    const jami = gap.reduce((a, s) => a + vazn(s), 0);
    let t = b;
    return gap.map(s => {
      const bosh = t;
      t += ((o - b) * vazn(s)) / jami;
      return { matn: s, b: Number(bosh.toFixed(2)), o: Number(t.toFixed(2)) };
    });
  });
  vaqt[id] = { hash, oxiri: Number(oxiri.toFixed(2)), sozlar: natija };
  console.log(`${id}: yangi ovoz, ${oxiri.toFixed(2)} s, ${pauzalar ? 'pauzalar topildi' : "pauza yetarli emas, so'zlar teng taqsimlandi"}`);
}
writeFileSync(VAQT, JSON.stringify(vaqt, null, 1));
