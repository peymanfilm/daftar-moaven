// تولید پرترهٔ سازمانی مدیران برای آواتارهای اپلیکیشن
// خروجی: scripts/avatars_raw/{id}.png (بعداً به public/avatars/{id}.jpg کوچک می‌شود)
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/scripts/avatars_raw";
fs.mkdirSync(OUT, { recursive: true });

const BASE =
  "Professional corporate headshot portrait photograph, shoulders-up, front facing, looking at camera, " +
  "soft studio lighting, plain light neutral background, photorealistic, sharp focus, high quality";

const PEOPLE = [
  { id: "boss", p: "a distinguished Iranian man in his mid-50s, short dark hair with gray at temples, dark navy suit, white shirt, confident calm expression" },
  { id: "dg", p: "an Iranian man in his early 50s wearing rectangular glasses, charcoal gray suit, light blue shirt, authoritative thoughtful expression" },
  { id: "ali", p: "an Iranian man around 40 years old with a neatly trimmed beard, navy blazer over a light shirt, friendly professional expression" },
  { id: "maryam", p: "an Iranian woman in her mid-40s wearing an elegant dark mauve headscarf (hijab) and a maroon blazer, warm confident smile" },
  { id: "hossein", p: "an Iranian man in his mid-40s wearing glasses, dark blazer over a green-toned shirt, serious professional expression" },
  { id: "fateme", p: "an Iranian woman around 38 years old wearing a light beige headscarf (hijab) and an amber-toned blazer, poised professional expression" },
  { id: "sara", p: "a young Iranian professional woman around 30 years old wearing a modern teal headscarf (hijab) and a dark blazer, bright friendly expression" },
  { id: "mohammad", p: "a young Iranian man around 32 years old, clean shaven, indigo blue shirt without tie, approachable professional expression" },
  { id: "zahra", p: "an Iranian woman in her mid-30s wearing a dark navy headscarf (hijab) and a cyan-toned blazer, calm professional expression" },
];

const zai = await ZAI.create();

for (const person of PEOPLE) {
  const out = path.join(OUT, `${person.id}.png`);
  if (fs.existsSync(out) && fs.statSync(out).size > 10000) {
    console.log("skip (exists):", person.id);
    continue;
  }
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    try {
      const res = await zai.images.generations.create({
        prompt: `${person.p}, ${BASE}`,
        size: "1024x1024",
      });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      fs.writeFileSync(out, Buffer.from(b64, "base64"));
      console.log("OK:", person.id, Math.round(fs.statSync(out).size / 1024) + "KB");
      ok = true;
    } catch (e) {
      console.error(`attempt ${attempt} failed for ${person.id}:`, e.message);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  if (!ok) process.exitCode = 1;
}
console.log("done");
