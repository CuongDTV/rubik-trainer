import SolverWorker from './solver.worker?worker&inline';
import { State, toFaceletString, invertAlg, normalize, parseAlg, algToString, simplify, Move } from './cube/model';

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, (r: any) => void>();
let failed = false;
export let solverReady = false;

function getWorker(): Worker | null {
  if (failed) return null;
  if (!worker) {
    try {
      worker = new SolverWorker();
      worker.onmessage = (e) => {
        const cb = pending.get(e.data.id);
        pending.delete(e.data.id);
        cb?.(e.data);
      };
      worker.onerror = () => {
        failed = true;
        pending.forEach((cb) => cb({ ok: false }));
        pending.clear();
      };
    } catch {
      failed = true;
      return null;
    }
  }
  return worker;
}

function call(msg: any, timeout = 20000): Promise<any> {
  const w = getWorker();
  if (!w) return Promise.resolve({ ok: false });
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    w.postMessage({ ...msg, id });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        resolve({ ok: false });
      }
    }, timeout);
  });
}

export function initSolver() {
  call({ type: 'init' }, 60000).then((r) => (solverReady = !!r.ok));
}

// Scramble đưa cube đã giải về trạng thái s (hướng chuẩn). null nếu bộ giải không chạy được.
export async function scrambleFor(s: State): Promise<string | null> {
  const r = await call({ type: 'solve', facelets: toFaceletString(normalize(s)) });
  if (!r.ok) return null;
  return invertAlg(r.solution);
}

const FACES_ = ['R', 'L', 'U', 'D', 'F', 'B'];
export function randomMoveScramble(n = 22): string {
  const out: Move[] = [];
  let lastAxis = -1, prevAxis = -1;
  while (out.length < n) {
    const f = Math.floor(Math.random() * 6);
    const axis = f >> 1;
    if (axis === lastAxis && axis === prevAxis) continue;
    if (out.length && out[out.length - 1].base === FACES_[f]) continue;
    prevAxis = lastAxis;
    lastAxis = axis;
    out.push({ base: FACES_[f], amount: 1 + Math.floor(Math.random() * 3) });
  }
  return algToString(out);
}

export async function randomStateScramble(): Promise<string> {
  const r = await call({ type: 'random' });
  if (r.ok) return invertAlg(r.solution);
  return randomMoveScramble();
}

export function cleanAlg(a: string) {
  return algToString(simplify(parseAlg(a)));
}
