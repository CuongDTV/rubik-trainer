// Sinh bộ công thức Pyraminx/Skewb bằng BFS trên trạng thái (đã che các sticker không quan tâm).
import { pyraminx, skewb, Twisty } from '../src/puzzles/twisty';
import { writeFileSync } from 'fs';

type St = number[];
function bfs(t: Twisty, gens: string[], key: (s: St) => string, maxD = 30) {
  const moves = gens.flatMap((g) => [g, g + "'"]);
  const ap = (s: St, m: string) => t.applyAlg(s, m);
  const s0 = t.solved();
  const tab = new Map<string, { path: string; s: St }>([[key(s0), { path: '', s: s0 }]]);
  let fr = [s0], pathOf = new Map<St, string>([[s0, '']]);
  for (let d = 0; d < maxD && fr.length; d++) {
    const nx: St[] = [];
    const np = new Map<St, string>();
    for (const s of fr) {
      const p = pathOf.get(s)!;
      for (const m of moves) {
        const n = ap(s, m), k = key(n);
        if (tab.has(k)) continue;
        const path = (p + ' ' + m).trim();
        tab.set(k, { path, s: n });
        nx.push(n); np.set(n, path);
      }
    }
    fr = nx; pathOf = np;
  }
  return tab;
}
const inv = (alg: string) => alg.split(' ').filter(Boolean).reverse().map((m) => (m.endsWith("'") ? m.slice(0, -1) : m + "'")).join(' ');

function gen(t: Twisty, cfg: {
  mask: (i: number) => boolean; target: (s: St) => boolean; rots: string[]; gensList: string[][]; name: string;
}) {
  if (process.env.ONLY && process.env.ONLY !== cfg.name) return [];
  const key = (s: St) => s.map((x, i) => (cfg.mask(i) ? t.colorOf(x) : '.')).join('');
  const tabs = cfg.gensList.map((g) => bfs(t, g, key));
  const full = tabs[0];
  const seen = new Set<string>();
  const out: { algs: string[]; len: number }[] = [];
  const ents = [...full.values()].filter((e) => cfg.target(e.s)).sort((a, b) => a.path.split(' ').length - b.path.split(' ').length);
  for (const e of ents) {
    const k = key(e.s);
    if (seen.has(k)) continue;
    // các biến thể xoay (liên hợp)
    const sol = inv(e.path);
    const variants = cfg.rots.map((r) => key(t.applyAlg(t.solved(), `${r} ${e.path} ${r ? inv(r) : ''}`)));
    // trạng thái của r^-1 X r ... chỉ cần cùng lớp
    variants.forEach((v) => seen.add(v));
    seen.add(k);
    const algs = [sol];
    for (const tb of tabs.slice(1)) {
      for (const v of variants) { const x = tb.get(v); if (x) { const a = inv(x.path); if (!algs.includes(a) && a.split(' ').length <= sol.split(' ').length + 4) { algs.push(a); } break; } }
    }
    out.push({ algs, len: sol.split(' ').length });
  }
  writeFileSync(`scripts/gen-${cfg.name}.json`, JSON.stringify(out));
  console.log(cfg.name, 'cases', out.length, 'targets', ents.length, 'tab', full.size, out.map((o) => o.algs.join(' | ')).join('\n'));
  return out;
}

// ===== Pyraminx =====
const P = pyraminx();
const layers = ['U', 'L', 'R', 'B'];
const cnt = P.stickers.map((_, i) => layers.filter((m) => P.perms.get(m)![i] !== i).length);
const isTip = (i: number) => P.stickers[i].kind === 'tip';
const isEdge = (i: number) => !isTip(i) && cnt[i] === 2;
const inU = (i: number) => P.perms.get('U')![i] !== i;
const okP = (s: St, i: number) => P.colorOf(s[i]) === P.stickers[i].face;
// L3E: mọi thứ (trừ tip, trừ 3 cạnh trên) đúng
const ONLY = process.env.ONLY;
const l3e = gen(P, {
  name: 'L3E', mask: (i) => !isTip(i), rots: ['', 'y', "y'"], gensList: [['R', 'L', 'U', 'B'], ['R', 'L'], ['R', 'U']],
  target: (s) => s.some((_, i) => !isTip(i) && !okP(s, i)) && s.every((_, i) => isTip(i) || (isEdge(i) && inU(i)) || okP(s, i)),
});
// L4E: tâm đúng hết, 2 cạnh đáy phía sau (chạm đỉnh B) đúng
const touchesB = (i: number) => isEdge(i) && P.perms.get('B')![i] !== i && !inU(i);
const l4e = gen(P, {
  name: 'L4E', mask: (i) => !isTip(i), rots: [''], gensList: [['R', 'L', 'U', 'B'], ['R', 'L', 'U'], ['R', 'U']],
  target: (s) => s.some((_, i) => !isTip(i) && !okP(s, i)) && s.every((_, i) => isTip(i) || (isEdge(i) && !touchesB(i)) || okP(s, i)),
});

// ===== Skewb =====
const S = skewb();
const okS = (s: St, i: number) => S.colorOf(s[i]) === S.stickers[i].face;
const isCorner = (i: number) => S.stickers[i].kind === 'corner';
const isDLayer = (i: number) => S.stickers[i].c[1] < -0.3 || (S.stickers[i].kind === 'center' && S.stickers[i].face === 'D');
const isDcorner = (i: number) => isCorner(i) && S.stickers[i].c[1] < -0.3;
// góc: tâm bỏ qua (trừ D), mọi sticker góc lớp D đúng, ít nhất 1 góc trên sai
// sticker góc thuộc góc đáy: có toạ độ y < 0 (các tam giác ở nửa dưới mặt bên + mặt D)
const skc = gen(S, {
  name: 'SKC', mask: (i) => isCorner(i) || (S.stickers[i].face === 'D' && !isCorner(i)), rots: ['', 'y', 'y2', "y'"], gensList: [['R', 'L', 'U', 'B', 'x', 'y', 'z']],
  target: (s) => s.some((_, i) => isCorner(i) && !okS(s, i)) && s.every((_, i) => !(isDcorner(i) || (S.stickers[i].face === 'D')) || okS(s, i)),
});
const skx = gen(S, {
  name: 'SKX', mask: () => true, rots: ['', 'y', 'y2', "y'"], gensList: [['R', 'L', 'U', 'B'], ['R', 'U'], ['R', 'L']],
  target: (s) => s.some((_, i) => !okS(s, i)) && s.every((_, i) => !(isCorner(i) || S.stickers[i].face === 'D') || okS(s, i)),
});
void isDLayer;
void l3e; void l4e; void skc; void skx;
