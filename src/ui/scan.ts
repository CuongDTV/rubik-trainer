// Quét cube bằng camera (hoặc chụp ảnh / tô tay) → sửa màu → phân tích lời giải CFOP từng bước.
import { h, clear } from './dom';
import { data, save } from '../store';
import { FACES, Face, State, applyAlg, solved, colorOf, parseAlg, normalize } from '../cube/model';
import { currentRot } from '../wca';
import { fingering, gripText, handsSVG } from '../fingers';
import { faceColor, caseSVG } from '../cube/render2d';
import { stateFromColors, caseAlgs } from '../analyze';
import { optimizeCFOP, OptSolution, OptStep, Mode } from '../optimize';
import { optimizeAsync, prepareBlock } from '../blocks/client';
import { solveBlock } from '../blocks/blockSolver';
import { algEl, fingerLine } from './algView';
import { openCase, caseThumb } from './caseView';
import { Cube3D } from '../cube/render3d';
import { detectFace, rotFace } from '../scanDetect';

const COLOR_NAME: Record<string, string> = { '#ffd500': 'vàng', '#e8112d': 'đỏ', '#1d5fe0': 'xanh dương', '#ffffff': 'trắng', '#ff8a00': 'cam', '#14a33a': 'xanh lá' };
const cname = (f: Face) => COLOR_NAME[faceColor(f).toLowerCase()] ?? f;
const ORDER: Face[] = ['F', 'R', 'B', 'L', 'U', 'D'];
const FACE_VI: Record<Face, string> = { U: 'trên', D: 'dưới', F: 'trước', B: 'sau', L: 'trái', R: 'phải' };
// Chụp khi cầm theo chuẩn WCA (trắng trên, xanh lá trước). Mặt theo hướng cầm (fw) ↔ mặt trong mô hình (vàng trên…)
const wcaPerm = () => { const P = applyAlg(solved(), currentRot().rot); const inv: number[] = []; P.forEach((j, i) => (inv[j] = i)); return { P, inv }; };
const toM = (fw: Face): Face => FACES[Math.floor(wcaPerm().inv[FACES.indexOf(fw) * 9 + 4] / 9)];
const toW = (fm: Face): Face => FACES.find((f) => toM(f) === fm)!;
const cnameW = (fw: Face) => cname(toM(fw));
function instr(f: Face): string {
  const U = cnameW('U'), F = cnameW('F');
  switch (f) {
    case 'F': return `Cầm ${U} trên, mặt ${F} hướng vào camera.`;
    case 'R': return `Xoay cả khối sang trái (y) để mặt ${cnameW('R')} hướng vào camera, ${U} vẫn ở trên.`;
    case 'B': return `Xoay tiếp sang trái: mặt ${cnameW('B')} vào camera, ${U} vẫn ở trên.`;
    case 'L': return `Xoay tiếp sang trái: mặt ${cnameW('L')} vào camera, ${U} vẫn ở trên.`;
    case 'U': return `Quay lại ${F} trước, rồi lật để mặt ${U} nhìn vào camera, mặt ${F} ở phía dưới khung.`;
    default: return `Lật ngược để mặt ${cnameW('D')} nhìn vào camera, mặt ${F} ở phía trên khung.`;
  }
}

// ===== màu: RGB → Lab, phân loại cân bằng 9 ô mỗi màu =====
type RGB = [number, number, number];
function lab([r, g, b]: RGB): RGB {
  const f = (c: number) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
}
const d2 = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 * 0.6 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
export function classify(raw: Record<string, RGB[]>): Face[] {
  const L: Record<string, RGB[]> = {};
  for (const f of FACES) L[f] = raw[f].map(lab);
  const ref: Record<string, RGB> = {};
  for (const f of FACES) ref[f] = L[f][4];
  const out: Face[] = new Array(54);
  const cnt: Record<string, number> = {};
  const pairs: [number, number, Face][] = [];
  FACES.forEach((f, fi) => L[f].forEach((c, k) => {
    const i = fi * 9 + k;
    if (k === 4) { out[i] = f; cnt[f] = (cnt[f] ?? 0) + 1; return; }
    for (const g of FACES) pairs.push([d2(c, ref[g]), i, g]);
  }));
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, i, g] of pairs) if (!out[i] && (cnt[g] ?? 0) < 9) { out[i] = g; cnt[g] = (cnt[g] ?? 0) + 1; }
  return out;
}
// lặp: lấy trung bình mỗi nhóm màu làm mốc mới rồi phân lại (tâm có logo/lóa cũng không sao)
export function classifyRefined(raw: Record<string, RGB[]>): Face[] {
  let out = classify(raw);
  for (let it = 0; it < 4; it++) {
    const sum: Record<string, number[]> = {};
    FACES.forEach((f, fi) => raw[f].forEach((c, k) => { const g = out[fi * 9 + k], l = lab(c); const s = (sum[g] ??= [0, 0, 0, 0]); s[0] += l[0]; s[1] += l[1]; s[2] += l[2]; s[3]++; }));
    const next = classifyWith(raw, Object.fromEntries(FACES.map((f) => { const s = sum[f]; return [f, [s[0] / s[3], s[1] / s[3], s[2] / s[3]] as RGB]; })));
    if (next.join() === out.join()) break;
    out = next;
  }
  return out;
}
function classifyWith(raw: Record<string, RGB[]>, ref: Record<string, RGB>): Face[] {
  const out: Face[] = new Array(54);
  const cnt: Record<string, number> = {};
  const pairs: [number, number, Face][] = [];
  FACES.forEach((f, fi) => raw[f].forEach((c, k) => {
    const i = fi * 9 + k;
    if (k === 4) { out[i] = f; cnt[f] = (cnt[f] ?? 0) + 1; return; }
    const l = lab(c);
    for (const g of FACES) pairs.push([d2(l, ref[g]), i, g]);
  }));
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, i, g] of pairs) if (!out[i] && (cnt[g] ?? 0) < 9) { out[i] = g; cnt[g] = (cnt[g] ?? 0) + 1; }
  return out;
}

// gán ảnh → mặt theo màu ô tâm (chọn cách ghép tổng khoảng cách nhỏ nhất)
const hexRGB = (x: string): RGB => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)) as RGB;
export function assignFaces(centres: RGB[], allowed: Face[] = [...FACES]): Face[] | null {
  if (centres.length > allowed.length) return null;
  const C = centres.map(lab), R = allowed.map((f) => lab(hexRGB(faceColor(f))));
  let best: { c: number; p: number[] } | null = null;
  const used: boolean[] = [], cur: number[] = [];
  const go = (i: number, c: number) => {
    if (best && c >= best.c) return;
    if (i === C.length) { best = { c, p: [...cur] }; return; }
    for (let j = 0; j < R.length; j++) if (!used[j]) { used[j] = true; cur.push(j); go(i + 1, c + d2(C[i], R[j])); cur.pop(); used[j] = false; }
  };
  go(0, 0);
  return best ? (best as { p: number[] }).p.map((j) => allowed[j]) : null;
}

// khung lưới: góc trên-trái + cạnh (px ảnh). Mặc định: vuông 70% cạnh ngắn, giữa ảnh
type Box = { x0: number; y0: number; side: number };
const defBox = (w: number, hgt: number): Box => { const side = Math.min(w, hgt) * 0.7; return { x0: (w - side) / 2, y0: (hgt - side) / 2, side }; };
const med = (a: number[]) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
// màu mỗi ô = trung vị vùng giữa ô (bỏ qua vệt lóa / viền đen)
function sample(ctx: CanvasRenderingContext2D, w: number, hgt: number, box: Box = defBox(w, hgt)): RGB[] {
  const { x0, y0, side } = box, cell = side / 3;
  const out: RGB[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const sz = cell * 0.45, x = x0 + c * cell + (cell - sz) / 2, y = y0 + r * cell + (cell - sz) / 2;
    const d = ctx.getImageData(Math.round(x), Math.round(y), Math.max(1, Math.round(sz)), Math.max(1, Math.round(sz))).data;
    const R: number[] = [], G: number[] = [], B: number[] = [];
    for (let p = 0; p < d.length; p += 4) { R.push(d[p]); G.push(d[p + 1]); B.push(d[p + 2]); }
    out.push([med(R), med(G), med(B)]);
  }
  return out;
}
function drawGrid(ctx: CanvasRenderingContext2D, w: number, hgt: number, box: Box = defBox(w, hgt), k0 = 1) {
  const { x0, y0, side } = { x0: box.x0 * k0, y0: box.y0 * k0, side: box.side * k0 }, cell = side / 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(2, side / 110);
  ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
  for (let k = 0; k <= 3; k++) {
    ctx.beginPath(); ctx.moveTo(x0 + k * cell, y0); ctx.lineTo(x0 + k * cell, y0 + side); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, y0 + k * cell); ctx.lineTo(x0 + side, y0 + k * cell); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  void w; void hgt;
}
const rgbCss = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;

// trạng thái giữ lại khi đổi tab
let colors: Face[] = solved().map((id) => colorOf(id));
let raw: Partial<Record<Face, RGB[]>> = {};

// mở tab Quét với một scramble (vd từ Timer) để xem lời giải tối ưu
export function openScanScramble(scr: string, wca = true) {
  try { sessionStorage.setItem('scanScramble', JSON.stringify({ scr, wca })); } catch { /* */ }
  location.hash = 'scan';
}
function scrambleState(scr: string, wca: boolean): State | string {
  const t = scr.replace(/[\u2019`´]/g, "'").replace(/\s+/g, ' ').trim();
  if (!t) return 'Chưa có scramble.';
  const badTok = t.split(' ').find((k) => !/^\(?([URFDLB]w?|[urfdlbMESxyz])(2'|'2|2|')?\)?$/.test(k));
  if (badTok) return `Không hiểu nước "${badTok}". Dùng ký hiệu chuẩn như R U' F2 Rw.`;
  let mv;
  try { mv = parseAlg(t); } catch { return 'Scramble có ký tự lạ, kiểm tra lại.'; }
  if (!mv.length) return 'Scramble trống hoặc sai ký hiệu.';
  const rot = wca ? currentRot().rot : '';
  try { return normalize(applyAlg(solved(), rot ? `${rot} ${t} ${rot}` : t)); } catch { return 'Scramble sai ký hiệu.'; }
}
export function scanView(): HTMLElement {
  const root = h('div', { class: 'view scan' });
  const camBox = h('div', { class: 'scan-cam' });
  const steps = h('div', { class: 'scan-steps' });
  const netBox = h('div', { class: 'scan-net' });
  const palette = h('div', { class: 'scan-palette' });
  const msg = h('div', { class: 'scan-msg' });
  const resBox = h('div', { class: 'scan-result' });
  let pick: Face = 'U';
  let curFace: Face = ORDER.find((f) => !raw[toM(f)]) ?? 'F';
  // lưu 9 màu chụp của mặt fw (theo hướng cầm WCA) vào đúng mặt + đúng thứ tự ô trong mô hình
  const putW = (fw: Face, cs: RGB[]) => {
    const { inv } = wcaPerm(); const out: RGB[] = new Array(9);
    cs.forEach((c, k) => { const i = inv[FACES.indexOf(fw) * 9 + k]; out[i % 9] = c; });
    raw[FACES[Math.floor(inv[FACES.indexOf(fw) * 9 + 4] / 9)]] = out;
  };
  let stream: MediaStream | null = null;
  let raf = 0;
  const canvas = h('canvas', { class: 'scan-canvas' }) as HTMLCanvasElement;
  const video = h('video', { playsinline: true, muted: true, autoplay: true }) as HTMLVideoElement;
  video.setAttribute('playsinline', ''); video.muted = true;
  const live = h('div', { class: 'scan-live' });
  const instrEl = h('div', { class: 'scan-instr' });
  const fileIn = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none', onchange: (e: Event) => onFile((e.target as HTMLInputElement).files?.[0]) }) as HTMLInputElement;
  // chọn nhiều ảnh trong thư viện: app tự nhận mặt theo màu tâm
  const galIn = h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none', onchange: (e: Event) => onFiles([...((e.target as HTMLInputElement).files ?? [])]) }) as HTMLInputElement;
  galIn.multiple = true;
  // ảnh vừa nhận tự động, để căn lại nếu sai
  let last: { src: HTMLCanvasElement; box: Box; face: Face } | null = null;
  let queue: HTMLCanvasElement[] = [];
  const loadImg = (f: File) => new Promise<HTMLCanvasElement | null>((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(img.src); res(null); };
    img.src = URL.createObjectURL(f);
  });
  const ctxOf = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;
  async function onFiles(files: File[]) {
    galIn.value = '';
    if (!files.length) return;
    msg.textContent = `Đang đọc ${files.length} ảnh…`;
    const found: { src: HTMLCanvasElement; box: Box; cs: RGB[] }[] = [];
    const fail: HTMLCanvasElement[] = [];
    for (const f of files.slice(0, 6)) {
      const c = await loadImg(f); if (!c) continue;
      const b = detectFace(ctxOf(c), c.width, c.height);
      if (b) found.push({ src: c, box: b, cs: sample(ctxOf(c), c.width, c.height, b) }); else fail.push(c);
    }
    // đủ 6 ảnh thì gán vào cả 6 mặt; ít hơn thì chỉ gán vào các mặt chưa quét
    const free = found.length + fail.length >= 6 ? [...FACES] : FACES.filter((f) => !raw[f]);
    const faces = assignFaces(found.map((x) => x.cs[4]), free.length >= found.length ? free : [...FACES]);
    if (found.length + fail.length >= 6) raw = {};
    found.forEach((x, i) => { putW(toW(faces![i]), x.cs); last = { src: x.src, box: x.box, face: toW(faces![i]) }; });
    queue = fail;
    setFace(null);
    const names = found.map((_, i) => FACE_VI[toW(faces![i])]).join(', ');
    if (found.length) msg.textContent = `Đã tự nhận ${found.length} ảnh (mặt ${names}).` + (fail.length ? ` Còn ${fail.length} ảnh chưa tìm được cube, bạn căn tay giúp.` : '') + (FACES.every((f) => raw[f]) ? ' Kiểm tra hình bên dưới rồi bấm "Phân tích".' : '');
    nextQueued();
  }
  function nextQueued() {
    const c = queue.shift();
    if (!c) return;
    align = { src: c, box: defBox(c.width, c.height), auto: false, pickFace: true };
    renderCam();
  }

  let frame = 0, miss = 0;
  let liveBox: Box | null = null;
  const liveTag = h('div', { class: 'muted small' });
  function stopCam() { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); stream = null; }
  async function startCam() {
    msg.textContent = '';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream;
      await video.play();
      renderCam();
      loop();
    } catch (err) {
      stream = null;
      msg.textContent = 'Không mở được camera ở đây (trình duyệt chặn hoặc bạn chưa cho phép). Bạn vẫn có thể bấm "Chụp ảnh" để dùng camera của điện thoại, hoặc tô màu tay ở hình bên dưới.';
      renderCam();
    }
  }
  function loop() {
    if (!root.isConnected) { stopCam(); return; }
    if (stream && video.videoWidth) {
      const w = video.videoWidth, hh = video.videoHeight;
      if (canvas.width !== w) { canvas.width = w; canvas.height = hh; }
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(video, 0, 0, w, hh);
      // tự tìm cube khoảng 4 lần/giây, làm mượt để lưới không rung
      if (++frame % 12 === 0) {
        const b = detectFace(ctx, w, hh, 120);
        if (b) { liveBox = liveBox ? { x0: liveBox.x0 * 0.5 + b.x0 * 0.5, y0: liveBox.y0 * 0.5 + b.y0 * 0.5, side: liveBox.side * 0.5 + b.side * 0.5 } : b; miss = 0; }
        else if (++miss > 3) liveBox = null;
      }
      const box = liveBox ?? defBox(w, hh);
      const cs = sample(ctx, w, hh, box);
      ctx.save(); if (liveBox) ctx.filter = 'none';
      drawGrid(ctx, w, hh, box);
      ctx.restore();
      liveTag.textContent = liveBox ? '🎯 Đã thấy cube, lưới tự bám theo' : 'Chưa thấy cube: đưa cube vào giữa khung, đủ sáng';
      live.innerHTML = cs.map((c) => `<span style="background:${rgbCss(c)}"></span>`).join('');
    }
    raf = requestAnimationFrame(loop);
  }
  function capture() {
    if (!canvas.width) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setFace(sample(ctx, canvas.width, canvas.height, liveBox ?? defBox(canvas.width, canvas.height)));
  }
  function onFile(f?: File) {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      // thu nhỏ ảnh lớn cho nhẹ (cạnh dài ≤ 1600 px)
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      fileIn.value = '';
      const auto = detectFace(ctx, c.width, c.height);
      if (auto) { last = { src: c, box: auto, face: curFace }; setFace(sample(ctx, c.width, c.height, auto)); return; }
      align = { src: c, box: defBox(c.width, c.height), auto: false };
      renderCam();
    };
    img.src = URL.createObjectURL(f);
  }
  function setFace(cs: RGB[] | null, face: Face = curFace) {
    if (cs) putW(face, cs);
    // chỉ phân màu khi đã đủ 6 tâm; trước đó hình hiện đúng màu chụp được
    if (FACES.every((f) => raw[f])) { colors = classifyRefined(raw as Record<string, RGB[]>); msg.textContent = 'Đã quét đủ 6 mặt. Kiểm tra hình bên dưới (chấm nhỏ trong mỗi ô là màu chụp được), bấm vào ô sai để sửa, rồi bấm "Phân tích".'; }
    else msg.textContent = `Đã quét ${FACES.filter((f) => raw[f]).length}/6 mặt. App sẽ phân màu khi đủ 6 mặt.`;
    curFace = ORDER.find((f) => !raw[toM(f)]) ?? curFace;
    renderSteps(); renderNet(); renderCam();
    clear(resBox);
  }

  // căn lưới trên ảnh đã chụp: kéo để di chuyển, thanh trượt để phóng to/thu nhỏ
  let align: { src: HTMLCanvasElement; box: Box; auto?: boolean; pickFace?: boolean; face?: Face } | null = null;
  function renderAlign() {
    const A = align!;
    const W = A.src.width, H = A.src.height;
    const view = h('canvas', { class: 'scan-canvas align' }) as HTMLCanvasElement;
    const sw = h('div', { class: 'scan-live' });
    const maxW = Math.min(520, (camBox.clientWidth || 360) - 24);
    const k = maxW / W;
    view.width = Math.round(W * k); view.height = Math.round(H * k);
    const sctx = A.src.getContext('2d', { willReadFrequently: true })!;
    const draw = () => {
      const ctx = view.getContext('2d')!;
      ctx.drawImage(A.src, 0, 0, view.width, view.height);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      const b = A.box;
      ctx.fillRect(0, 0, view.width, b.y0 * k); ctx.fillRect(0, (b.y0 + b.side) * k, view.width, view.height);
      ctx.fillRect(0, b.y0 * k, b.x0 * k, b.side * k); ctx.fillRect((b.x0 + b.side) * k, b.y0 * k, view.width, b.side * k);
      drawGrid(ctx, view.width, view.height, b, k);
      sw.innerHTML = sample(sctx, W, H, b).map((c) => `<span style="background:${rgbCss(c)}"></span>`).join('');
    };
    const clampBox = () => { const b = A.box; b.side = Math.max(30, Math.min(b.side, W, H)); b.x0 = Math.max(0, Math.min(b.x0, W - b.side)); b.y0 = Math.max(0, Math.min(b.y0, H - b.side)); };
    let drag: { x: number; y: number; bx: number; by: number } | null = null;
    view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, bx: A.box.x0, by: A.box.y0 }; view.setPointerCapture(e.pointerId); e.preventDefault(); });
    view.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const r = view.getBoundingClientRect(), s = view.width / r.width / k;
      A.box.x0 = drag.bx + (e.clientX - drag.x) * s; A.box.y0 = drag.by + (e.clientY - drag.y) * s;
      clampBox(); draw();
    });
    view.addEventListener('pointerup', () => (drag = null));
    view.addEventListener('pointercancel', () => (drag = null));
    const short = Math.min(W, H);
    const slider = h('input', { type: 'range', min: '15', max: '100', value: String(Math.round((100 * A.box.side) / short)), class: 'grow', oninput: (e: Event) => {
      const cx = A.box.x0 + A.box.side / 2, cy = A.box.y0 + A.box.side / 2;
      A.box.side = (short * +(e.target as HTMLInputElement).value) / 100;
      A.box.x0 = cx - A.box.side / 2; A.box.y0 = cy - A.box.side / 2;
      clampBox(); draw();
    } });
    camBox.append(
      h('div', { class: 'small ' + (A.auto ? 'ok' : 'muted') }, A.auto ? '🎯 App đã tự tìm cube. Nếu lưới chưa khớp, kéo lưới hoặc chỉnh cỡ bằng thanh trượt.' : 'Chưa tự tìm được cube: kéo lưới cho 9 ô khớp đúng 9 ô màu, chỉnh cỡ bằng thanh trượt.'),
      h('div', { class: 'scan-frame' }, view),
      h('label', { class: 'row field small' }, 'Cỡ lưới ', slider),
      sw,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: () => {
          const cs = sample(sctx, W, H, A.box);
          let face = A.face ?? curFace;
          if (A.pickFace) { const free = FACES.filter((f) => !raw[f]); face = toW(assignFaces([cs[4]], free.length ? free : [...FACES])![0]); }
          last = { src: A.src, box: { ...A.box }, face };
          align = null; setFace(cs, face); nextQueued();
        } }, A.pickFace ? '✓ Dùng ảnh này' : `✓ Dùng ảnh này cho mặt ${FACE_VI[A.face ?? curFace]}`),
        h('button', { class: 'btn', onclick: () => { const b = detectFace(sctx, W, H); if (b) { A.box = b; A.auto = true; } renderCam(); } }, '🎯 Tự căn'),
        h('button', { class: 'btn', onclick: () => fileIn.click() }, 'Chụp lại'),
        h('button', { class: 'btn', onclick: () => { align = null; renderCam(); nextQueued(); } }, 'Huỷ')),
    );
    requestAnimationFrame(draw);
  }

  function renderCam() {
    clear(camBox);
    if (align) {
      camBox.append(h('div', { class: 'scan-instr' }, align.pickFace ? 'Ảnh chưa tự tìm được cube' : `Mặt ${FACE_VI[align.face ?? curFace]} (tâm ${cnameW(align.face ?? curFace)})`));
      renderAlign();
      camBox.append(fileIn);
      return;
    }
    instrEl.textContent = FACES.every((f) => raw[f]) ? 'Đã quét xong. Có thể quét lại mặt nào đó bằng cách chọn nó ở danh sách.' : `Mặt ${FACE_VI[curFace]} (tâm ${cnameW(curFace)}): ${instr(curFace)}`;
    camBox.append(instrEl);
    if (stream) camBox.append(h('div', { class: 'scan-frame' }, canvas), liveTag, live,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: capture }, `📸 Chụp mặt ${FACE_VI[curFace]}`), h('button', { class: 'btn', onclick: () => { stopCam(); renderCam(); } }, 'Tắt camera')));
    else camBox.append(h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', onclick: () => fileIn.click() }, `📸 Chụp mặt ${FACE_VI[curFace]}`),
      h('button', { class: 'btn', onclick: () => galIn.click() }, '🖼 Chọn 6 ảnh có sẵn'),
      h('button', { class: 'btn', onclick: startCam }, '🎥 Camera trực tiếp')),
      h('div', { class: 'muted small' }, 'Chụp xong app tự nhận cube và chuyển sang mặt kế tiếp. Hoặc chụp sẵn 6 mặt bằng app camera rồi chọn cả 6 ảnh một lần, thứ tự nào cũng được (mỗi mặt vẫn cầm đúng hướng như hướng dẫn).'));
    if (last && !stream) {
      const L = last;
      camBox.append(h('div', { class: 'row wrap small' }, h('span', { class: 'muted' }, `Vừa nhận mặt ${FACE_VI[L.face]}.`),
        h('button', { class: 'btn small', onclick: () => { align = { src: L.src, box: { ...L.box }, auto: true, face: L.face }; renderCam(); } }, 'Căn lại ảnh này')));
    }
    camBox.append(fileIn, galIn);
  }
  function renderSteps() {
    clear(steps);
    for (const f of ORDER) steps.appendChild(h('button', {
      class: 'chip small' + (f === curFace ? ' active' : '') + (raw[toM(f)] ? ' done' : ''), title: instr(f),
      onclick: () => { curFace = f; renderSteps(); renderCam(); },
    }, h('span', { class: 'dot', style: `background:${faceColor(toM(f))}` }), ` ${FACE_VI[f]}${raw[toM(f)] ? ' ✓' : ''}`));
    steps.appendChild(h('button', { class: 'chip small', onclick: () => { raw = {}; last = null; queue = []; colors = solved().map((id) => colorOf(id)); curFace = 'F'; msg.textContent = ''; clear(resBox); renderSteps(); renderNet(); renderCam(); } }, '↺ Làm lại'));
  }
  function renderNet() {
    clear(netBox);
    const off: Record<string, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
    const all = FACES.every((f) => raw[f]), someRaw = FACES.some((f) => raw[f]);
    const grid = h('div', { class: 'net-grid' + (all ? ' with-raw' : '') });
    // hiện theo hướng cầm WCA (trắng trên, xanh lá trước), giống hình ở Timer và lúc chụp
    const { inv } = wcaPerm();
    FACES.forEach((fw, fwi) => {
      const [ox, oy] = off[fw];
      for (let kw = 0; kw < 9; kw++) {
        const i = inv[fwi * 9 + kw], f = FACES[Math.floor(i / 9)], k = i % 9;
        const cell = h('button', {
          class: 'net-cell' + (k === 4 ? ' center' : ''), title: k === 4 ? `Tâm mặt ${FACE_VI[fw]}` : 'Bấm để tô màu đang chọn',
          style: `grid-column:${ox * 3 + (kw % 3) + 1};grid-row:${oy * 3 + Math.floor(kw / 3) + 1};background:${!all && someRaw ? (raw[f] ? rgbCss(raw[f]![k]) : '#3a3f4d') : faceColor(colors[i])}${all && raw[f] ? `;--raw:${rgbCss(raw[f]![k])}` : ''}`,
          onclick: () => { if (k === 4 || (!all && someRaw)) return; colors[i] = pick; cell.style.background = faceColor(pick); renderCounts(); clear(resBox); },
        });
        grid.appendChild(cell);
      }
    });
    netBox.append(grid);
    renderCounts();
  }
  const countsEl = h('div', { class: 'muted small' });
  function renderCounts() {
    const cnt: Record<string, number> = {};
    colors.forEach((c) => (cnt[c] = (cnt[c] ?? 0) + 1));
    const bad = FACES.filter((f) => cnt[f] !== 9);
    countsEl.textContent = bad.length ? `Số ô mỗi màu phải là 9. Đang lệch: ${bad.map((f) => `${cname(f)} ${cnt[f] ?? 0}`).join(', ')}` : 'Đủ 9 ô mỗi màu.';
    countsEl.className = 'small ' + (bad.length ? 'bad' : 'muted');
  }
  function renderPalette() {
    clear(palette);
    palette.append(h('span', { class: 'muted small' }, 'Màu tô:'));
    for (const f of FACES) palette.appendChild(h('button', {
      class: 'pal' + (f === pick ? ' on' : ''), title: cname(f), style: `background:${faceColor(f)}`,
      onclick: () => { pick = f; renderPalette(); },
    }));
  }

  let scrNote: HTMLElement | null = null;
  const scrIn = h('input', { type: 'text', class: 'grow', placeholder: "Dán scramble, vd: R U R' F2 D' L2 ...", autocomplete: 'off', spellcheck: false, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') useScramble(scrIn.value, scrWca.checked); } }) as HTMLInputElement;
  const scrWca = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
  function useScramble(scr: string, wca: boolean) {
    const st = scrambleState(scr, wca);
    if (typeof st === 'string') { msg.textContent = '✗ ' + st; return; }
    scrIn.value = scr; scrWca.checked = wca;
    stopCam(); align = null; queue = []; last = null; raw = {};
    colors = st.map((id) => colorOf(id));
    renderSteps(); renderNet(); renderCam();
    msg.textContent = 'Đã dựng cube từ scramble.';
    scrNote = h('div', { class: 'muted small' }, `Scramble: ${scr.trim()}`, h('br'), wca ? `Tráo theo chuẩn WCA (cầm ${'trắng'} trên, ${'xanh lá'} trước), xong cầm ${cname('U')} trên, ${cname('F')} trước rồi giải theo các bước dưới đây.` : `Tráo khi cầm ${cname('U')} trên, ${cname('F')} trước.`);
    analyze(true);
  }
  const scrBox = h('div', { class: 'scan-scr' },
    h('b', {}, '⌨️ Hoặc dán scramble'),
    h('div', { class: 'row wrap' }, scrIn, h('button', { class: 'btn primary', onclick: () => useScramble(scrIn.value, scrWca.checked) }, 'Giải scramble này')),
    h('label', { class: 'field small' }, scrWca, ' Scramble chuẩn WCA (trắng trên, xanh lá trước). Bỏ chọn nếu scramble theo hướng luyện của bạn.'));

  async function analyze(fromScramble = false) {
    if (!fromScramble) scrNote = null;
    clear(resBox);
    let rotNote: HTMLElement | null = null;
    let b = stateFromColors(colors);
    if (!b.ok && !b.error.startsWith('Mỗi màu') && !b.error.startsWith('Tâm')) {
      // có thể một vài mặt bị chụp lệch hướng: thử xoay lưới từng mặt, ưu tiên ít mặt bị xoay nhất
      const combos: number[][] = [];
      for (let m = 1; m < 4096; m++) combos.push(FACES.map((_, i) => (m >> (2 * i)) & 3));
      combos.sort((p, q) => p.filter(Boolean).length - q.filter(Boolean).length);
      for (const rot of combos) {
        if (rot.filter(Boolean).length > 3) break;
        const c2 = [...colors];
        rot.forEach((r, fi) => { let f = c2.slice(fi * 9, fi * 9 + 9); for (let k = 0; k < r; k++) f = rotFace(f); c2.splice(fi * 9, 9, ...f); });
        const t = stateFromColors(c2);
        if (t.ok) {
          colors = c2;
          rot.forEach((r, fi) => { const f = FACES[fi]; if (r && raw[f]) { let a = raw[f]!; for (let k = 0; k < r; k++) a = rotFace(a); raw[f] = a; } });
          renderNet();
          b = t;
          rotNote = (h('div', { class: 'ok small' }, `↻ Có mặt bị chụp lệch hướng (${rot.map((r, fi) => (r ? `mặt ${FACE_VI[FACES[fi]]} ${r * 90}°` : '')).filter(Boolean).join(', ')}). App đã tự xoay lại cho đúng.`));
          break;
        }
      }
    }
    if (!b.ok) { resBox.append(h('div', { class: 'bad' }, '✗ ' + b.error)); return; }
    lastStart = b.state; lastRot = rotNote;
    await solveAll();
  }
  let lastStart: State | null = null, lastRot: HTMLElement | null = null;
  let mode: Mode = (localStorage.getItem('scanMode') as Mode) || 'ergo';
  async function solveAll() {
    const start = lastStart!;
    clear(resBox);
    if (lastRot) resBox.append(lastRot);
    if (scrNote) resBox.append(scrNote);
    resBox.append(h('div', { class: 'muted' }, '⏳ Đang tìm lời giải tốt nhất: thử nhiều cross, mọi thứ tự F2L, các công thức OLL/PLL… (vài giây)'));
    const algs = { f2l: caseAlgs('f2l'), oll: caseAlgs('oll'), pll: caseAlgs('pll') };
    await prepareBlock('cross');
    let r = await optimizeAsync(start, algs, mode);
    if (!r) r = { res: optimizeCFOP(start, solveBlock('cross', start, 6), algs, { mode }), dist: 0 };
    if (start !== lastStart) return;
    clear(resBox);
    if (lastRot) resBox.append(lastRot);
    if (scrNote) resBox.append(scrNote);
    if ('error' in r.res) { resBox.append(h('div', { class: 'bad' }, '✗ ' + r.res.error)); return; }
    renderResult(start, r.res, 0, r.dist);
  }
  // gọi tên cặp theo chiều kim đồng hồ nhìn từ trên: trước-phải, phải-sau, sau-trái, trái-trước
  const RING: Face[] = ['F', 'R', 'B', 'L'];
  const pairTxt = (p: [Face, Face]) => { const [a, b] = RING[(RING.indexOf(p[0]) + 1) % 4] === p[1] ? p : [p[1], p[0]]; return `${cname(a)}-${cname(b)}`; };
  const pairName = (st: OptStep) => (st.pair ? ` · ${pairTxt(st.pair)}` : '');
  const orderText = (x: OptSolution) => x.order.map(pairTxt).join(' → ');

  function renderResult(start: State, sols: OptSolution[], pick: number, crossOpt: number) {
    const a = sols[pick];
    const box3d = h('div', { class: 'scan-3d' });
    const nowEl = h('div', { class: 'scan-now small' }, 'Trạng thái sau khi quét');
    const handEl = h('div', { class: 'scan-hand' }, 'Bắt đầu: 2 tay ở home grip');
    const gripEl = h('div', { class: 'muted small' });
    const handsEl = h('div', { class: 'scan-hands', html: handsSVG(null, 240) });
    let cube: Cube3D | null = null;
    const stateAt = (k: number) => a.steps.slice(0, k).reduce((s, x) => applyAlg(s, x.play), start);
    let playing = 0;
    const rows: HTMLElement[] = [];
    const mark = (k: number) => rows.forEach((r, i) => r.classList.toggle('playing', i === k));
    const play = async (from: number, to: number) => {
      const my = ++playing;
      if (!cube) cube = new Cube3D(box3d);
      cube.cancel();
      cube.speed = data.settings.animSpeed;
      cube.setState(stateAt(from), 'full');
      for (let k = from; k < to; k++) {
        if (my !== playing) return;
        mark(k);
        const st = a.steps[k];
        const mv = parseAlg(st.play);
        for (let j = 0; j < mv.length; j++) {
          if (my !== playing) return;
          const fm = fingering(st.play).moves[j];
          nowEl.textContent = `${st.label}${st.caseName ? ' · ' + st.caseName : ''} · nước ${Math.min(j + 1, st.moves || 1)}/${st.moves}`;
          if (fm) handsEl.innerHTML = handsSVG(fm, 240);
          if (fm) { handEl.textContent = `${fm.regrip ? '⚠ ' + fm.regrip + ' rồi ' : ''}${fm.move}: ${fm.finger}`; gripEl.textContent = `✋ ${gripText(fm)}`; }
          await cube.play(mv[j]);
        }
      }
      if (my === playing && to > from) { nowEl.textContent = to >= a.steps.length ? '✓ Giải xong' : `Xong: ${a.steps[to - 1].label}`; mark(-1); }
    };
    const stop = () => { playing++; cube?.cancel(); mark(-1); };
    const list = h('div', { class: 'scan-steps-list' }, ...a.steps.map((st, k) => {
      const row = h('div', { class: 'scan-step', onclick: (e: Event) => { if ((e.target as HTMLElement).closest('.thumb')) return; play(k, k + 1); } },
        h('button', { class: 'btn icon small', title: 'Xem 3D bước này' }, '▶'),
        st.caseId ? h('span', { class: 'thumb', title: 'Xem ca này', html: caseThumb(st.caseId, st.kind === 'pll' ? 'pll' : st.kind === 'oll' ? 'oll' : 'f2l', 40), onclick: () => openCase(st.caseId!) }) : h('span', { class: 'thumb', html: caseSVG(stateAt(k), 'full', 40) }),
        h('div', { class: 'col' },
          h('div', {}, h('b', {}, st.label + pairName(st as OptStep)), st.caseName ? h('span', { class: 'muted' }, ` · ${st.caseName}`) : null, h('span', { class: 'muted small' }, ` · ${st.moves} nước`)),
          st.alg ? h('div', { class: 'alg-line' }, algEl(st.alg)) : h('div', { class: 'muted small' }, 'Bỏ qua'),
          st.alg ? fingerLine(st.alg) : null,
          st.note ? h('div', { class: 'muted small' }, st.note) : null));
      rows.push(row);
      return row;
    }));
    const panel = h('div', { class: 'scan-3d-panel' }, box3d, nowEl, handsEl, handEl, gripEl,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small primary', onclick: () => play(0, a.steps.length) }, '▶ Cả lời giải'),
        h('button', { class: 'btn small', onclick: stop }, '⏹ Dừng'),
        h('button', { class: 'btn small', onclick: () => { stop(); cube?.setState(start, 'full'); nowEl.textContent = 'Trạng thái sau khi quét'; } }, '↺ Về đầu')),
      h('label', { class: 'row field small' }, '🐢', h('input', { type: 'range', min: 0.5, max: 10, step: 0.5, value: data.settings.animSpeed, class: 'grow', title: 'Tốc độ xoay', oninput: (e: Event) => { data.settings.animSpeed = +(e.target as HTMLInputElement).value; if (cube) cube.speed = data.settings.animSpeed; save(); } }), '🐇'));
    const modeChip = (m: Mode, label: string, tip: string) => h('button', { class: 'chip small' + (mode === m ? ' active' : ''), title: tip, onclick: () => { if (mode === m) return; mode = m; try { localStorage.setItem('scanMode', m); } catch { /* */ } stop(); solveAll(); } }, label);
    const alts = h('details', { class: 'scan-alts' }, h('summary', {}, `Các phương án khác (${sols.length})`),
      ...sols.map((x, i) => h('div', { class: 'scan-alt' + (i === pick ? ' active' : ''), onclick: () => { stop(); clear(resBox); if (lastRot) resBox.append(lastRot); if (scrNote) resBox.append(scrNote); renderResult(start, sols, i, crossOpt); } },
        h('b', {}, `${i + 1}. ${x.total} nước`), h('span', { class: 'muted small' }, ` · ${x.rots} lần xoay khối · điểm ${x.cost}`),
        h('div', { class: 'small' }, `F2L: ${orderText(x)}`),
        h('div', { class: 'small muted' }, `${x.oll === 'skip' ? 'OLL bỏ qua' : x.oll} · PLL ${x.pll === 'skip' ? 'bỏ qua' : x.pll}`))));
    if (pick > 0) alts.setAttribute('open', '');
    resBox.append(
      h('div', { class: 'res-head' }, h('b', {}, `Lời giải CFOP${pick ? ` (phương án ${pick + 1})` : ''} · ${a.total} nước`), h('span', { class: 'muted' }, ` · ${a.rots} lần xoay khối · cross tối ưu ${crossOpt} nước`)),
      h('div', { class: 'row wrap' }, h('span', { class: 'small muted' }, 'Ưu tiên:'),
        modeChip('ergo', '🖐 Dễ bấm nhất', 'Mô phỏng 2 tay từ home grip: tính ngón bấm từng nước, cộng thêm mỗi lần phải đổi tay cầm; xoay y rẻ hơn bấm F'),
        modeChip('moves', '🔢 Ít nước nhất', 'Ít nước nhất, xoay cả khối gần như miễn phí')),
      h('div', { class: 'muted small' }, `Bắt đầu cầm ${cname('U')} trên, ${cname('F')} trước${currentRot().rot ? ` (từ hướng WCA lúc chụp/tráo, lật ${currentRot().rot})` : ''}. Hướng cầm không cố định: x y z trong lời giải là xoay cả khối thật, bước sau làm tiếp từ hướng mới. App đã thử mọi thứ tự ghép 4 cặp F2L và chọn OLL/PLL hợp nhất với kết quả.`),
      alts,
      h('div', { class: 'scan-res-grid' }, panel, list),
    );
    play(0, 0);
    resBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  renderPalette();
  renderSteps();
  renderNet();
  renderCam();
  root.append(
    h('div', { class: 'muted' }, `Quét 6 mặt cube để app chỉ cách giải theo CFOP: cross, 4 cặp F2L, OLL, PLL. Chụp khi cầm theo chuẩn WCA: ${cnameW('U')} trên, ${cnameW('F')} trước (giống lúc tráo).`),
    steps, camBox, scrBox, msg,
    h('div', { class: 'scan-edit' }, h('div', { class: 'col' }, h('b', {}, 'Kiểm tra / sửa màu'), palette, countsEl), netBox),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => analyze() }, '🔍 Phân tích')),
    resBox,
  );
  try {
    const pend = sessionStorage.getItem('scanScramble');
    if (pend) { sessionStorage.removeItem('scanScramble'); const { scr, wca } = JSON.parse(pend); setTimeout(() => useScramble(scr, wca), 50); }
  } catch { /* */ }
  return root;
}
