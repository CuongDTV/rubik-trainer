// Tự tìm mặt cube trong ảnh: tìm các ô màu (sáng, tách nhau bởi viền tối), gom các ô cùng cỡ, lấy khung vuông bao quanh.
export type Box = { x0: number; y0: number; side: number };

// Cách 1 (dùng trước): cả mặt cube là một khối màu lớn gần vuông (đúng cho cube stickerless, và cube có viền đen
// sau khi lấp khe). Cách 2: gom các ô màu rời cùng cỡ.
export function detectFace(ctx: CanvasRenderingContext2D, W: number, H: number, res = 200): Box | null {
  return detectGrid(ctx, W, H, res) ?? detectBlock(ctx, W, H) ?? detectStickers(ctx, W, H);
}

// Dò lưới 3x3: thử mọi vị trí/cỡ khung vuông (ảnh thu nhỏ, ảnh tích phân), chấm điểm:
// 9 ô đều phải "giống ô màu" (đậm màu hoặc trắng sáng) và đồng màu ở phần giữa ô; viền ngay ngoài khung không được là ô màu.
function detectGrid(ctx: CanvasRenderingContext2D, W: number, H: number, res = 200): Box | null {
  const k = Math.min(1, res / Math.max(W, H));
  const w = Math.max(16, Math.round(W * k)), hh = Math.max(16, Math.round(H * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w, hh);
  const d = cx.getImageData(0, 0, w, hh).data;
  const W1 = w + 1;
  // ảnh tích phân: mask, R, G, B, R²+G²+B²
  const I = [0, 1, 2, 3, 4].map(() => new Float64Array(W1 * (hh + 1)));
  for (let y = 0; y < hh; y++) {
    const acc = [0, 0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4, r = d[p], g = d[p + 1], b = d[p + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
      // ô màu: rất đậm màu (loại da tay, gỗ) hoặc trắng rất sáng
      const m = (sat > 0.55 && mx > 90) || (sat < 0.22 && mx > 175) ? 1 : 0;
      const v = [m, r, g, b, r * r + g * g + b * b];
      for (let q = 0; q < 5; q++) { acc[q] += v[q]; I[q][(y + 1) * W1 + x + 1] = I[q][y * W1 + x + 1] + acc[q]; }
    }
  }
  const sum = (q: number, x0: number, y0: number, x1: number, y1: number) => {
    x0 = Math.max(0, Math.min(w, Math.round(x0))); x1 = Math.max(0, Math.min(w, Math.round(x1)));
    y0 = Math.max(0, Math.min(hh, Math.round(y0))); y1 = Math.max(0, Math.min(hh, Math.round(y1)));
    const A = I[q];
    return { s: A[y1 * W1 + x1] - A[y0 * W1 + x1] - A[y1 * W1 + x0] + A[y0 * W1 + x0], n: Math.max(0, (x1 - x0) * (y1 - y0)) };
  };
  const score = (x0: number, y0: number, side: number): number => {
    const cell = side / 3, m = cell * 0.27;
    let sc = 0, good = 0;
    const means: number[][] = [];
    for (let r = 0; r < 3; r++) for (let cc = 0; cc < 3; cc++) {
      const a = x0 + cc * cell + m, b = y0 + r * cell + m, a1 = x0 + (cc + 1) * cell - m, b1 = y0 + (r + 1) * cell - m;
      const M = sum(0, a, b, a1, b1);
      if (!M.n) return -1e9;
      const fr = M.s / M.n;
      const R = sum(1, a, b, a1, b1).s / M.n, G = sum(2, a, b, a1, b1).s / M.n, B = sum(3, a, b, a1, b1).s / M.n;
      const v = sum(4, a, b, a1, b1).s / M.n - (R * R + G * G + B * B);
      const uni = Math.exp(-Math.max(0, v) / (3 * 38 * 38));
      sc += fr * uni;
      if (fr > 0.75 && uni > 0.5) good++;
      means.push([R, G, B]);
    }
    // vòng ngoài khung (rộng 15% cạnh): càng ít ô màu càng tốt
    const g = side * 0.15;
    const out = sum(0, x0 - g, y0 - g, x0 + side + g, y0 + side + g), inn = sum(0, x0, y0, x0 + side, y0 + side);
    const ringN = out.n - inn.n;
    const ring = ringN > 0 ? (out.s - inn.s) / ringN : 0;
    // 9 ô giống hệt nhau (vd một mảng trắng) thì không phải cube
    const spread = Math.max(...[0, 1, 2].map((q) => Math.max(...means.map((x) => x[q])) - Math.min(...means.map((x) => x[q]))));
    if (spread < 40) return -1e9;
    return good < 6 ? -1e9 : sc - 4 * ring + side / Math.min(w, hh) * 0.5;
  };
  const short = Math.min(w, hh);
  let best = { sc: -1e9, x0: 0, y0: 0, side: 0 };
  for (let side = short * 0.18; side <= short * 0.98; side *= 1.06) {
    const step = Math.max(1, side * 0.04);
    for (let y0 = 0; y0 + side <= hh; y0 += step) for (let x0 = 0; x0 + side <= w; x0 += step) {
      const sc = score(x0, y0, side);
      if (sc > best.sc) best = { sc, x0, y0, side };
    }
  }
  if (best.sc < 0) return null;
  // tinh chỉnh quanh kết quả
  for (let it = 0; it < 2; it++) {
    const b0 = { ...best }, st = Math.max(0.5, b0.side * 0.015);
    for (const ds of [-2, -1, 0, 1, 2]) for (const dy of [-2, -1, 0, 1, 2]) for (const dx of [-2, -1, 0, 1, 2]) {
      const side = b0.side + ds * st, x0 = b0.x0 + dx * st, y0 = b0.y0 + dy * st;
      if (x0 < 0 || y0 < 0 || x0 + side > w || y0 + side > hh) continue;
      const sc = score(x0, y0, side);
      if (sc > best.sc) best = { sc, x0, y0, side };
    }
  }
  return { x0: best.x0 / k, y0: best.y0 / k, side: best.side / k };
}

function maskOf(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const k = Math.min(1, 220 / Math.max(W, H));
  const w = Math.max(8, Math.round(W * k)), hh = Math.max(8, Math.round(H * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w, hh);
  const d = cx.getImageData(0, 0, w, hh).data;
  const mask = new Uint8Array(w * hh);
  for (let i = 0; i < w * hh; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
    // ô màu: đậm màu và đủ sáng, hoặc trắng/kem rất sáng
    if ((s > 0.45 && mx > 0.35) || (s < 0.3 && mx > 0.72)) mask[i] = 1;
  }
  return { mask, w, hh, k };
}
function components(mask: Uint8Array, w: number, hh: number) {
  const lab = new Int32Array(w * hh).fill(-1);
  const out: { n: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * hh; i++) {
    if (!mask[i] || lab[i] >= 0) continue;
    const id = out.length, bl = { n: 0, x0: w, y0: hh, x1: 0, y1: 0 };
    lab[i] = id; stack.push(i);
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p / w) | 0;
      bl.n++; if (x < bl.x0) bl.x0 = x; if (x > bl.x1) bl.x1 = x; if (y < bl.y0) bl.y0 = y; if (y > bl.y1) bl.y1 = y;
      if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; stack.push(p - w); }
      if (y < hh - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; stack.push(p + w); }
    }
    out.push(bl);
  }
  return out;
}
function detectBlock(ctx: CanvasRenderingContext2D, W: number, H: number): Box | null {
  const { mask, w, hh, k } = maskOf(ctx, W, H);
  const short = Math.min(w, hh);
  // lấp khe giữa các ô (viền đen / khe stickerless): giãn rồi co
  const r = Math.max(1, Math.round(short * 0.025));
  const dil = new Uint8Array(w * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= hh) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx >= 0 && xx < w) dil[yy * w + xx] = 1; } }
  }
  let best: { score: number; box: Box } | null = null;
  for (const b of components(dil, w, hh)) {
    const bw = b.x1 - b.x0 + 1 - 2 * r, bh = b.y1 - b.y0 + 1 - 2 * r;
    if (bw <= 0 || bh <= 0) continue;
    const side = Math.max(bw, bh);
    if (side < short * 0.15 || side > short * 0.98 || bw / bh < 0.75 || bw / bh > 1.33) continue;
    // tỉ lệ điểm màu thật trong khung (mặt cube gần như kín màu)
    let n = 0;
    for (let y = b.y0 + r; y <= b.y1 - r; y++) for (let x = b.x0 + r; x <= b.x1 - r; x++) n += mask[y * w + x];
    const fill = n / (bw * bh);
    if (fill < 0.55) continue;
    const score = n * Math.min(bw, bh) / side * fill;
    if (!best || score > best.score) {
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      best = { score, box: { x0: (cx - side / 2) / k, y0: (cy - side / 2) / k, side: side / k } };
    }
  }
  if (!best) return null;
  const box = best.box;
  box.side = Math.min(box.side, W, H);
  box.x0 = Math.max(0, Math.min(box.x0, W - box.side));
  box.y0 = Math.max(0, Math.min(box.y0, H - box.side));
  return box;
}

function detectStickers(ctx: CanvasRenderingContext2D, W: number, H: number): Box | null {
  // thu nhỏ để chạy nhanh
  const k = Math.min(1, 220 / Math.max(W, H));
  const w = Math.max(8, Math.round(W * k)), hh = Math.max(8, Math.round(H * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w, hh);
  const d = cx.getImageData(0, 0, w, hh).data;
  // mặt nạ "ô màu": đủ sáng và (đậm màu hoặc trắng); viền nhựa đen bị loại
  const mask = new Uint8Array(w * hh);
  let vSum = 0;
  for (let i = 0; i < w * hh; i++) vSum += Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const vMean = vSum / (w * hh) / 255;
  const vMin = Math.max(0.28, Math.min(0.45, vMean * 0.6));
  for (let i = 0; i < w * hh; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
    if (mx > vMin && (s > 0.38 || (s < 0.28 && mx > 0.62))) mask[i] = 1;
  }
  // tách vùng liên thông
  const lab = new Int32Array(w * hh).fill(-1);
  const blobs: { n: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * hh; i++) {
    if (!mask[i] || lab[i] >= 0) continue;
    const id = blobs.length;
    const bl = { n: 0, x0: w, y0: hh, x1: 0, y1: 0 };
    lab[i] = id; stack.push(i);
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p / w) | 0;
      bl.n++; if (x < bl.x0) bl.x0 = x; if (x > bl.x1) bl.x1 = x; if (y < bl.y0) bl.y0 = y; if (y > bl.y1) bl.y1 = y;
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= w * hh || lab[q] >= 0 || !mask[q]) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === w - 1)) continue;
        lab[q] = id; stack.push(q);
      }
    }
    blobs.push(bl);
  }
  const short = Math.min(w, hh);
  const cand = blobs.filter((b) => {
    const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
    const side = Math.sqrt(bw * bh);
    return side > short * 0.05 && side < short * 0.34 && bw / bh > 0.55 && bw / bh < 1.8 && b.n / (bw * bh) > 0.55;
  });
  if (cand.length < 4) return null;
  // nhóm cùng cỡ lớn nhất (cỡ trong khoảng 0.6–1.6 lần nhau), ưu tiên nhóm 9 ô nằm gần nhau
  const size = (b: (typeof cand)[0]) => Math.sqrt((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1));
  let best: typeof cand = [];
  for (const r of cand) {
    const s0 = size(r);
    const g = cand.filter((b) => size(b) > s0 * 0.6 && size(b) < s0 * 1.6);
    // giữ các ô gần ô r (trong phạm vi 1 mặt cube = ~3.6 lần cỡ ô)
    const cxr = (r.x0 + r.x1) / 2, cyr = (r.y0 + r.y1) / 2;
    const near = g.filter((b) => Math.abs((b.x0 + b.x1) / 2 - cxr) < s0 * 3 && Math.abs((b.y0 + b.y1) / 2 - cyr) < s0 * 3);
    if (Math.abs(near.length - 9) < Math.abs(best.length - 9) || (near.length === best.length && near.length > 0 && size(near[0]) > size(best[0]))) best = near;
  }
  if (best.length < 4) return null;
  let x0 = Math.min(...best.map((b) => b.x0)), y0 = Math.min(...best.map((b) => b.y0));
  let x1 = Math.max(...best.map((b) => b.x1)), y1 = Math.max(...best.map((b) => b.y1));
  const s = best.reduce((a, b) => a + size(b), 0) / best.length;
  // khung phải gần vuông và cỡ ≈ 3 ô; nếu thiếu ô (vd ô bị lóa) thì nới theo cỡ ô
  let side = Math.max(x1 - x0, y1 - y0) + s * 0.12;
  side = Math.max(side, s * 2.9);
  if (side > s * 3.9) return null;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  x0 = mx - side / 2; y0 = my - side / 2; x1 = x0 + side; y1 = y0 + side;
  void x1; void y1;
  const box = { x0: x0 / k, y0: y0 / k, side: side / k };
  box.side = Math.min(box.side, W, H);
  box.x0 = Math.max(0, Math.min(box.x0, W - box.side));
  box.y0 = Math.max(0, Math.min(box.y0, H - box.side));
  return box;
}

// xoay lưới 3x3 của một mặt 90° theo chiều kim đồng hồ (tâm giữ nguyên)
export const rotFace = <T,>(a: T[]): T[] => [a[6], a[3], a[0], a[7], a[4], a[1], a[8], a[5], a[2]];
