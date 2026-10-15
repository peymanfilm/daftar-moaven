// مقایسه پیاده‌سازی فعلی با jalaali-js مرجع
import * as ref from "jalaali-js";

const { div, mod } = { div: (a: number, b: number) => Math.floor(a / b), mod: (a: number, b: number) => a - Math.floor(a / b) * b };

function jalCal(jy: number) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

for (const jy of [1403, 1404, 1405, 1406, 1408]) {
  const mine = jalCal(jy);
  console.log(
    `jalCal(${jy})  mine: leap=${mine.leap} march=${mine.march}   ref: leap=${ref.jalCal(jy).leap} march=${ref.jalCal(jy).march}`,
  );
}

// مقایسه تبدیل‌ها روی بازه‌ای از تاریخ‌ها
let bad = 0;
const g = new Date(2025, 0, 1);
for (let i = 0; i < 900; i++) {
  const d = new Date(g.getTime() + i * 86400000);
  const r = ref.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  // نسخه خودم:
  const jdn = (function g2d(gy: number, gm: number, gd: number) {
    let d2 = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d2 = d2 - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d2;
  })(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const mine = (function d2j(jdn2: number) {
    const g2d = function (gy: number, gm: number, gd: number) {
      let d2 = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
      d2 = d2 - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
      return d2;
    };
    const gy = (function d2g(jdn3: number) {
      let j = 4 * jdn3 + 139361631;
      j = j + div(div(4 * jdn3 + 183187720, 146097) * 3, 4) * 4 - 3908;
      const i2 = div(mod(j, 1461), 4) * 5 + 308;
      const gd = div(mod(i2, 153), 5) + 1;
      const gm = mod(div(i2, 153), 12) + 1;
      const gy2 = div(j, 1461) - 100100 + div(8 - gm, 6);
      return { gy: gy2, gm, gd };
    })(jdn2);
    let jy2 = gy.gy - 621;
    const r2 = jalCal(jy2);
    const jdn1f = g2d(gy.gy, 3, r2.march);
    let k = jdn2 - jdn1f;
    if (k >= 0) {
      if (k <= 185) return { jy: jy2, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
      k -= 186;
    } else {
      jy2 -= 1;
      k += 179;
      if (r2.leap === 1) k += 1;
    }
    return { jy: jy2, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
  })(jdn);
  if (mine.jy !== r.jy || mine.jm !== r.jm || mine.jd !== r.jd) {
    if (bad < 5) console.log("DIFF", d.toISOString().slice(0, 10), "mine:", JSON.stringify(mine), "ref:", JSON.stringify(r));
    bad++;
  }
}
console.log(bad === 0 ? "ALL 900 DAYS MATCH ✓" : `TOTAL DIFFS: ${bad}`);
