export {};
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
(globalThis as any).window = globalThis;
const { toWca, SCHEME_ROT } = await import('../src/wca');
const { data } = await import('../src/store');
const { applyAlg, solved, normalize, sameColors } = await import('../src/cube/model');
const algs = ["R U F' D2 L B' r u' f d' l b M E S' x y z'", "U2 B2 R' F D' L2"];
let bad = 0;
for (const sch of Object.keys(SCHEME_ROT)) { data.settings.scheme = sch; for (const a of algs) {
  const w = toWca(a); const r = SCHEME_ROT[sch].rot;
  // cube tráo theo WCA, sau đó xoay r; so với: xoay r trước? Thực tế: trạng thái nhìn ở hướng luyện
  const viaWca = normalize(applyAlg(applyAlg(solved(), w), r));
  const direct = normalize(applyAlg(applyAlg(solved(), r), a));
  if (!sameColors(viaWca, direct)) { bad++; console.log('BAD', sch, a, '=>', w); }
}}
console.log('bad', bad);
