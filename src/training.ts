// Dựng trạng thái luyện tập cho một ca + tạo scramble.
import { State, solved, applyAlg, invertAlg, centerFaces, normalize, ROTATIONS, algToString, parseAlg, simplify, invertMoves } from './cube/model';
import { solvesWithAuf } from './cube/cases';
import { getCase, getStep, algsOf, mainAlg, cubeOfCase } from './store';
import { twCfg, twSolvesWithAuf, twVariant } from './puzzles/twistyCases';
import { scrambleFor } from './solver';
import { data } from './store';

const AUF = ['', 'U', 'U2', "U'"];
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// áp nghịch đảo alg lên base, chọn hướng ban đầu sao cho tâm về chuẩn; trả về state + chuỗi setup
export function applyInverse(base: State, alg: string, target = 'URFDLB'): { s: State; setup: string } {
  const inv = invertAlg(alg);
  for (const m of ['', 'M', 'M2', "M'"])
    for (const r of ROTATIONS) {
      const t = applyAlg(applyAlg(applyAlg(base, r), inv), m);
      if (centerFaces(t) === target) return { s: t, setup: `${r} ${inv} ${m}`.trim() };
    }
  return { s: applyAlg(base, inv), setup: inv };
}

// Trạng thái 6 cạnh cuối ngẫu nhiên (chỉ dùng M và U), tâm đúng chỗ
export function randomLSE(base: State = solved()): { s: State; setup: string } {
  const mv: string[] = [];
  for (let i = 0; i < 14; i++) mv.push((i % 2 ? 'U' : 'M') + rnd(['', "'", '2']));
  let s = applyAlg(base, mv.join(' '));
  for (const m of ['', 'M', 'M2', "M'"]) {
    const t = applyAlg(s, m);
    if (centerFaces(t) === 'URFDLB') { s = t; mv.push(m); break; }
  }
  return { s, setup: mv.join(' ') };
}

function stepAlgs(stepId: string): string[] {
  return getStep(stepId).cases.map((c) => algsOf(c.id)[0]).filter(Boolean);
}

// ô F2L → xoay cả khối để đưa ô FR tới ô đó (ca dựng bằng "xoay · nghịch đảo · xoay lại")
export const F2L_SLOTS: Record<string, { rot: string; name: string }> = {
  FR: { rot: '', name: 'trước-phải' },
  FL: { rot: "y'", name: 'trước-trái' },
  BR: { rot: 'y', name: 'sau-phải' },
  BL: { rot: 'y2', name: 'sau-trái' },
};
const ROT_INV: Record<string, string> = { '': '', y: "y'", "y'": 'y', y2: 'y2' };

export interface Drill {
  slot?: string; // F2L: ô chứa ca
  caseId: string;
  state: State; // trạng thái cube sau scramble
  scramble: string;
  real: boolean; // scramble từ bộ giải (không lộ công thức)
}

export async function makeDrill(caseId: string): Promise<Drill> {
  const { step } = getCase(caseId);
  const alg = mainAlg(caseId) || algsOf(caseId)[0];
  const tc = twCfg(getCase(caseId).method.puzzle);
  if (tc) {
    const v = twVariant(tc, alg);
    return { caseId, state: v.state, scramble: v.setup, real: false };
  }
  const g = cubeOfCase(caseId);
  if (g.n !== 3) {
    // cube lớn: scramble = AUF + nghịch đảo công thức + AUF
    const setupN = `${rnd(AUF)} ${invertAlg(alg)} ${rnd(AUF)}`;
    const mv = simplify(parseAlg(setupN));
    return { caseId, state: g.applyAlg(g.solved(), mv), scramble: algToString(mv, true), real: false };
  }
  let base = solved();
  let setup = '';
  const add = (alg2: string) => {
    const r = applyInverse(base, alg2);
    base = r.s;
    setup += ' ' + r.setup;
  };
  // lớp trên ngẫu nhiên cho F2L/OLL để giống lúc giải thật
  if (step.view === 'f2l') {
    add(rnd(stepAlgs('pll')));
    add(rnd(stepAlgs('oll')));
    const u = rnd(AUF);
    base = applyAlg(base, u);
    setup += ' ' + u;
  } else if (step.view === 'oll') {
    add(rnd(stepAlgs('pll')));
  } else if (step.view === 'cmll') {
    const r = randomLSE(base);
    base = r.s;
    setup += ' ' + r.setup;
  }
  const pre = rnd(AUF);
  base = applyAlg(base, pre);
  setup += ' ' + pre;
  let slot: string | undefined;
  if (step.id === 'f2l') {
    const slots = data.settings.f2lSlots?.filter((x) => x in F2L_SLOTS);
    slot = rnd(slots?.length ? slots : ['FR']);
  }
  const rot = slot ? F2L_SLOTS[slot].rot : '';
  if (rot) {
    // xoay để ô cần luyện về vị trí FR, dựng ca, rồi chuẩn hoá hướng (tâm về chuẩn)
    const b2 = applyAlg(base, rot);
    base = normalize(applyAlg(applyInverse(b2, alg, centerFaces(b2)).s, ROT_INV[rot]));
    setup += ` ${rot} ${invertAlg(alg)} ${ROT_INV[rot]}`;
  } else add(alg);
  const post = rnd(AUF);
  base = applyAlg(base, post);
  setup += ' ' + post;

  if (data.settings.realScramble) {
    const sc = await scrambleFor(base);
    if (sc) return { caseId, state: base, scramble: sc, real: true, slot };
  }
  return { caseId, state: base, scramble: algToString(simplify(parseAlg(setup))), real: false, slot };
}

// AUF cần làm trước khi thực hiện alg (để hiển thị)
export function preAuf(caseId: string, s: State, alg: string): string | null {
  const tc = twCfg(getCase(caseId).method.puzzle);
  if (tc) return twSolvesWithAuf(tc, getCase(caseId).step.view, s, alg);
  return solvesWithAuf(getCase(caseId).step.view, s, alg, cubeOfCase(caseId), getCase(caseId).c.free);
}

export { invertMoves };

// Một biến thể ngẫu nhiên của ca (AUF trước/sau, hoán vị lớp trên ngẫu nhiên với OLL, xoay màu y)
export function variantState(caseId: string, rotateColors = true): State {
  const { step, c, method } = getCase(caseId);
  const tc = twCfg(method.puzzle);
  if (tc) return twVariant(tc, algsOf(caseId)[0] ?? c.algs[0]).state;
  if ((method.cube ?? 3) !== 3) {
    const g = cubeOfCase(caseId);
    return g.applyAlg(g.applyAlg(g.applyAlg(g.solved(), rnd(AUF)), invertAlg(c.algs[0])), rnd(AUF));
  }
  let base = applyAlg(solved(), rnd(AUF));
  if (step.view === 'oll') base = applyInverse(base, rnd(stepAlgs('pll'))).s;
  if (step.view === 'cmll') base = randomLSE(base).s;
  base = applyAlg(base, rnd(AUF));
  let s = applyInverse(base, c.algs[0]).s;
  s = applyAlg(s, rnd(AUF));
  if (rotateColors && step.view !== 'cmll' && step.view !== 'f2l') s = applyAlg(s, rnd(['', 'y', 'y2', "y'"]));
  return s;
}
