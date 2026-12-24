import BlocksWorker from './blocks.worker?worker&inline';
import type { BlockKind } from './blockSolver';
import type { State } from '../cube/nxn';

let w: Worker | null = null;
let seq = 0;
const pending = new Map<number, (r: any) => void>();
function call(msg: any): Promise<any> {
  if (!w) {
    try {
      w = new BlocksWorker();
      w.onmessage = (e) => { pending.get(e.data.id)?.(e.data); pending.delete(e.data.id); };
      w.onerror = () => { pending.forEach((cb) => cb({ ok: false })); pending.clear(); w = null; };
    } catch {
      return Promise.resolve({ ok: false });
    }
  }
  const id = ++seq;
  return new Promise((r) => { pending.set(id, r); w!.postMessage({ ...msg, id }); });
}
const ready: Partial<Record<BlockKind, Promise<boolean>>> = {};
export function prepareBlock(kind: BlockKind): Promise<boolean> {
  return (ready[kind] ??= call({ type: 'init', kind }).then((r) => !!r.ok));
}
export async function solveBlockAsync(kind: BlockKind, state: State, noEasy = false): Promise<{ sols: string[]; dist: number; easy?: any[] } | null> {
  const r = await call({ type: 'solve', kind, state, noEasy });
  return r.ok ? { sols: r.sols, dist: r.dist, easy: r.easy } : null;
}
export async function blockDistAsync(kind: BlockKind, state: State): Promise<number> {
  const r = await call({ type: 'dist', kind, state });
  return r.ok ? r.dist : -1;
}
export async function randomBlockState(kind: BlockKind, target: number): Promise<{ state: State; dist: number } | null> {
  await prepareBlock(kind);
  const r = await call({ type: 'random', kind, target });
  return r.ok ? { state: r.state, dist: r.dist } : null;
}
export async function randomBlockScramble(kind: BlockKind, target: number, len: number): Promise<string | null> {
  await prepareBlock(kind);
  const r = await call({ type: 'scramble', kind, target, len });
  return r.ok && r.scramble ? r.scramble : null;
}

export async function optimizeAsync(state: State, algs: import('../optimize').AlgSets, mode: import('../optimize').Mode): Promise<{ res: import('../optimize').OptSolution[] | { error: string }; dist: number } | null> {
  const r = await call({ type: 'optimize', state, algs, mode });
  return r.ok ? { res: r.res, dist: r.dist } : null;
}
