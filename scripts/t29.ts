// Kiểm tra gộp dữ liệu hai máy (src/merge.ts)
import assert from 'node:assert/strict';
import { mergeDocs, canon, toDoc, applyDoc, SyncDoc } from '../src/merge';
import { getCase, METHODS, normalizeData } from '../src/store';

const id = METHODS[0].steps[1].cases[0].id, id2 = METHODS[0].steps[1].cases[1].id;
const def = getCase(id).c.algs;
const empty = (): SyncDoc => ({ algs: {}, progress: {}, solves: {}, selections: {}, settings: {} });
const doc = (o: Partial<SyncDoc>): SyncDoc => ({ ...empty(), ...o });
const prog = (o: any = {}) => ({ status: 'learning', box: 1, due: 1000, reps: 1, lapses: 0, times: [], recogN: 0, recogOk: 0, recogTimes: [], confusions: {}, ...o }) as any;
const sv = (t: number, penalty: any = 0) => ({ t, ms: 20000 + t, scramble: 'R U', penalty });
const same = (a: unknown, b: unknown, m: string) => { assert.equal(canon(a), canon(b), m); console.log('ok', m); };

// sửa ở hai máy khác ca nhau → giữ cả hai
same(mergeDocs(empty(), doc({ algs: { [id]: { a: ['R'] } } }), doc({ algs: { [id2]: { a: ['U'] } } })).algs, { [id]: { a: ['R'] }, [id2]: { a: ['U'] } }, 'algs khác ca');
// cùng ca: giữ công thức của cả hai, công thức chính theo bản trên mạng
same(mergeDocs(empty(), doc({ algs: { [id]: { a: ['A', ...def] } } }), doc({ algs: { [id]: { a: [...def, 'B'], m: def.length } } })).algs[id], { a: [...def, 'B', 'A'], m: def.length }, 'algs cùng ca');
// đặt lại về mặc định ở một máy, máy kia không đổi → xoá
{ const b = doc({ algs: { [id]: { a: ['X'] } } }); same(mergeDocs(b, empty(), b).algs, {}, 'đặt lại mặc định'); }
// xoá một công thức ở máy này trong khi máy kia thêm công thức
{ const b = doc({ algs: { [id]: { a: ['X', 'Y'] } } }); same(mergeDocs(b, doc({ algs: { [id]: { a: ['Y'] } } }), doc({ algs: { [id]: { a: ['X', 'Y', 'Z'] } } })).algs[id].a, ['Y', 'Z'], 'xoá + thêm'); }
// tiến độ: cộng phần thêm của mỗi máy
{
  const b = prog({ reps: 5, times: [1, 2, 3] });
  const m = mergeDocs(doc({ progress: { [id]: b } }), doc({ progress: { [id]: prog({ reps: 7, times: [1, 2, 3, 4, 5] }) } }), doc({ progress: { [id]: prog({ reps: 6, times: [1, 2, 3, 9], box: 2, due: 9e9, status: 'known' }) } })).progress[id];
  same([m.reps, m.times, m.box, m.status], [8, [1, 2, 3, 9, 4, 5], 2, 'known'], 'cộng tiến độ');
}
// ghép lần đầu hai bản giống nhau (đã Xuất/Nhập) → không nhân đôi
{
  const l = doc({ progress: { [id]: prog({ reps: 5, times: [1, 2] }) }, solves: { '333': [sv(1), sv(2)] } });
  same(mergeDocs(null, l, structuredClone(l)), l, 'lần đầu, bản sao');
  same(mergeDocs(null, doc({ ...l, solves: { '333': [sv(1), sv(3)] } }), l).solves['333'].map((s) => s.t), [1, 2, 3], 'lần đầu, gộp lần giải');
  // xoá một lần giải + sửa phạt + thêm mới
  same(mergeDocs(l, doc({ solves: { '333': [sv(2, 2)] } }), doc({ solves: { '333': [sv(1), sv(2), sv(4)] } })).solves['333'].map((s) => [s.t, s.penalty]), [[2, 2], [4, 0]], 'xoá/sửa/thêm lần giải');
}
// ghi rồi đọc lại không đổi, cài đặt riêng máy giữ nguyên
{
  const d = normalizeData({ settings: { puzzle: '222', spaceBg: false } });
  const x = doc({ algs: { [id]: { a: ['R', 'U'], m: 1 } }, progress: { [id]: prog() }, solves: { '333': [sv(1)] }, settings: { ...toDoc(d).settings, animSpeed: 7 } });
  applyDoc(d, x);
  same(toDoc(d), x, 'áp dụng rồi đọc lại');
  same([d.settings.puzzle, d.settings.spaceBg], ['222', false], 'cài đặt riêng máy');
}
