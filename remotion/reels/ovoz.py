"""Qoralama ovoz (edge-tts) va har so'zning vaqti: python ovoz.py. ElevenLabs uchun vaqt.mjs ga qarang."""
import asyncio
import hashlib
import json
from pathlib import Path

import edge_tts

S = json.loads(Path("ssenariy.json").read_text(encoding="utf-8"))
PAPKA = Path("public/ovoz")
VAQT = Path("src/vaqt.json")


async def main():
    PAPKA.mkdir(parents=True, exist_ok=True)
    vaqt = {}
    for s in S["sahnalar"]:
        matn, mp3, qismlar = s.get("aytilishi", s["matn"]), bytearray(), []
        async for q in edge_tts.Communicate(matn, S["ovoz"], rate=S["tezlik"], boundary="WordBoundary").stream():
            if q["type"] == "audio":
                mp3 += q["data"]
            else:
                qismlar.append([q["offset"] / 1e7, (q["offset"] + q["duration"]) / 1e7])
        (PAPKA / f"{s['id']}.mp3").write_bytes(mp3)
        sozlar = s["matn"].split()
        if len(sozlar) != len(qismlar):
            raise SystemExit(f"{s['id']}: {len(sozlar)} so'z, {len(qismlar)} vaqt")
        vaqt[s["id"]] = {
            "hash": hashlib.md5(mp3).hexdigest(),
            "oxiri": round(qismlar[-1][1], 2),
            "sozlar": [{"matn": w, "b": round(b, 2), "o": round(o, 2)} for w, (b, o) in zip(sozlar, qismlar)],
        }
        print(s["id"], vaqt[s["id"]]["oxiri"], "s")
    VAQT.write_text(json.dumps(vaqt, ensure_ascii=False, indent=1), encoding="utf-8")


asyncio.run(main())
