// Scramble ngẫu nhiên theo nước đi cho các loại chưa có bộ giải trạng thái.
const rnd = (n: number) => Math.floor(Math.random() * n);
const SUF = ['', "'", '2'];

// NxN: các nước theo kiểu WCA (TNoodle): R L U D F B, Rw Uw Fw..., 3Rw...
export function scrambleNxN(n: number): string {
  const len = { 4: 40, 5: 60, 6: 80, 7: 100 }[n] ?? 25;
  const faces = ['R', 'L', 'U', 'D', 'F', 'B'];
  const axisOf: Record<string, number> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
  const pool: { s: string; axis: number }[] = [];
  for (const f of faces) {
    pool.push({ s: f, axis: axisOf[f] });
    if (n >= 4 && (n >= 5 || 'RUF'.includes(f))) pool.push({ s: f + 'w', axis: axisOf[f] });
    if (n >= 6 && (n >= 7 || 'RUF'.includes(f))) pool.push({ s: '3' + f + 'w', axis: axisOf[f] });
  }
  const out: string[] = [];
  let usedOnAxis = new Set<string>();
  let lastAxis = -1;
  while (out.length < len) {
    const m = pool[rnd(pool.length)];
    if (m.axis === lastAxis && usedOnAxis.has(m.s)) continue;
    if (m.axis !== lastAxis) { usedOnAxis = new Set(); lastAxis = m.axis; }
    usedOnAxis.add(m.s);
    out.push(m.s + SUF[rnd(3)]);
  }
  return out.join(' ');
}

export function scramblePyraminx(): string {
  const faces = ['U', 'L', 'R', 'B'];
  const out: string[] = [];
  let last = '';
  while (out.length < 10) {
    const f = faces[rnd(4)];
    if (f === last) continue;
    last = f;
    out.push(f + (rnd(2) ? "'" : ''));
  }
  for (const t of ['u', 'l', 'r', 'b']) {
    const k = rnd(3);
    if (k) out.push(t + (k === 2 ? "'" : ''));
  }
  return out.join(' ');
}

export function scrambleSkewb(): string {
  const faces = ['R', 'U', 'L', 'B'];
  const out: string[] = [];
  let last = '';
  while (out.length < 11) {
    const f = faces[rnd(4)];
    if (f === last) continue;
    last = f;
    out.push(f + (rnd(2) ? "'" : ''));
  }
  return out.join(' ');
}

// Megaminx kiểu Pochmann: 7 dòng, mỗi dòng 10 nước R/D rồi U hoặc U'
export function scrambleMegaminx(): string {
  const lines: string[] = [];
  for (let l = 0; l < 7; l++) {
    const mv: string[] = [];
    for (let i = 0; i < 10; i++) mv.push((i % 2 ? 'D' : 'R') + (rnd(2) ? '++' : '--'));
    mv.push(rnd(2) ? 'U' : "U'");
    lines.push(mv.join(' '));
  }
  return lines.join('\n');
}
