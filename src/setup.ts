// Công thức setup: từ khối đã giải, làm chuỗi này thì ra đúng ca (hiện có F2L).
import { algToString, invertMoves, parseAlg } from './cube/model';
import { derotate } from './analyze';
import { getCase } from './store';

// Dựng từ công thức mặc định (cái dùng để vẽ hình ca), không theo công thức chính vì người dùng đổi được.
// Bỏ phép xoay y trước khi đảo để khối giữ nguyên hướng cầm từ đầu tới cuối.
export function setupFor(id: string): string | null {
  const { c, step } = getCase(id);
  if (step.view !== 'f2l') return null;
  const alg = derotate(c.algs[0]);
  return alg && algToString(invertMoves(parseAlg(alg)));
}
