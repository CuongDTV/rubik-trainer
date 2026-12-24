// Nền vũ trụ động: tinh vân mờ trôi chậm (CSS) + sao lấp lánh, sao băng (canvas, ~30 fps, dừng khi ẩn tab).
let root: HTMLElement | null = null;
let stop: (() => void) | null = null;

export function setSpaceBg(on: boolean) {
  document.body.classList.toggle('space', on);
  if (on && !root) start();
  if (!on && root) { stop?.(); root.remove(); root = null; }
}

function start() {
  root = document.createElement('div');
  root.className = 'space-bg';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="nebula n1"></div><div class="nebula n2"></div><div class="nebula n3"></div>';
  const cv = document.createElement('canvas');
  root.appendChild(cv);
  document.body.prepend(root);
  const ctx = cv.getContext('2d')!;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1;
  type Star = { x: number; y: number; r: number; a: number; tw: number; ph: number; z: number; c: string };
  let stars: Star[] = [];
  const TINTS = ['255,255,255', '255,255,255', '255,255,255', '200,220,255', '255,230,200', '210,200,255'];
  function resize() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(70, Math.min(260, Math.round((W * H) / 7000)));
    stars = Array.from({ length: n }, () => {
      const z = Math.random();
      return { x: Math.random() * W, y: Math.random() * H, r: 0.4 + z * 1.3, a: 0.35 + z * 0.6, tw: 0.5 + Math.random() * 2, ph: Math.random() * 6.28, z, c: TINTS[Math.floor(Math.random() * TINTS.length)] };
    });
    if (reduce) draw(0);
  }
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = performance.now() + 4000 + Math.random() * 6000;
  function draw(t: number) {
    ctx.clearRect(0, 0, W, H);
    const s = t / 1000;
    for (const st of stars) {
      if (!reduce) {
        st.x -= 0.02 + st.z * 0.06; // trôi chậm, sao gần trôi nhanh hơn
        if (st.x < -2) { st.x = W + 2; st.y = Math.random() * H; }
      }
      const a = reduce ? st.a : st.a * (0.6 + 0.4 * Math.sin(s * st.tw + st.ph));
      ctx.fillStyle = `rgba(${st.c},${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fill();
      if (st.r > 1.4) { ctx.fillStyle = `rgba(${st.c},${(a * 0.15).toFixed(3)})`; ctx.beginPath(); ctx.arc(st.x, st.y, st.r * 3, 0, 6.283); ctx.fill(); }
    }
    if (reduce) return;
    if (!shoot && t > nextShoot) {
      const ang = Math.PI * (0.15 + Math.random() * 0.15), sp = 9 + Math.random() * 5;
      shoot = { x: W * (0.2 + Math.random() * 0.7), y: H * Math.random() * 0.4, vx: -Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1 };
      nextShoot = t + 8000 + Math.random() * 10000;
    }
    if (shoot) {
      const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 10, shoot.y - shoot.vy * 10);
      g.addColorStop(0, `rgba(255,255,255,${shoot.life})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 10, shoot.y - shoot.vy * 10); ctx.stroke();
      shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.02;
      if (shoot.life <= 0 || shoot.x < -100 || shoot.y > H + 100) shoot = null;
    }
  }
  let raf = 0, last = 0, alive = true;
  const loop = (t: number) => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden || t - last < 33) return; // ~30 fps
    last = t;
    draw(t);
  };
  resize();
  window.addEventListener('resize', resize);
  if (!reduce) raf = requestAnimationFrame(loop);
  stop = () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
}
