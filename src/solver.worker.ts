// Web worker: bộ giải Kociemba (cubejs) để tạo scramble "thật" cho một trạng thái bất kỳ.
// @ts-ignore
import Cube from 'cubejs';

let ready = false;
self.onmessage = (e: MessageEvent) => {
  const { id, type, facelets } = e.data;
  try {
    if (!ready) {
      Cube.initSolver();
      ready = true;
    }
    if (type === 'init') {
      (self as any).postMessage({ id, ok: true });
      return;
    }
    const cube = type === 'random' ? Cube.random() : Cube.fromString(facelets);
    const sol: string = cube.solve();
    (self as any).postMessage({ id, ok: true, solution: sol });
  } catch (err) {
    (self as any).postMessage({ id, ok: false, error: String(err) });
  }
};
