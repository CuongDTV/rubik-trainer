import { setSpaceBg } from './ui/spaceBg';
import './style.css';
import { h, clear, toast } from './ui/dom';
import { initSync, onSyncStatus, setOnRemoteChange, SyncStatus } from './sync';
import { initCloud } from './cloud';
import { libraryView } from './ui/library';
import { trainerView } from './ui/trainer';
import { recogView } from './ui/recog';
import { timerView } from './ui/timer';
import { settingsView } from './ui/settings';
import { scanView } from './ui/scan';
import { initSolver } from './solver';
import { data, save, methodsFor } from './store';
import { PUZZLES, puzzle } from './puzzles/registry';

// Trang chưa có nội dung cho loại cube đang chọn
function soon(what: string): HTMLElement {
  const pz = puzzle(data.settings.puzzle);
  return h('div', { class: 'view soon' }, h('div', { class: 'big' }, `${what} cho ${pz.name}: sắp có`),
    h('div', { class: 'muted' }, 'Timer đã dùng được cho loại này. Chọn 3x3 ở trên để luyện CFOP.'));
}
const needMethods = (f: () => HTMLElement, what: string) => () => (methodsFor(data.settings.puzzle).length ? f() : soon(what));

const TABS: [string, string, string, () => HTMLElement][] = [
  ['lib', '📖', 'Công thức', needMethods(libraryView, 'Công thức')],
  ['train', '🎯', 'Luyện công thức', needMethods(trainerView, 'Luyện công thức')],
  ['recog', '👁', 'Nhận diện', needMethods(recogView, 'Nhận diện')],
  ['scan', '📷', 'Quét', () => (data.settings.puzzle === '333' ? scanView() : soon('Quét cube'))],
  ['timer', '⏱', 'Timer', timerView],
  ['settings', '⚙', 'Cài đặt', () => settingsView(render)],
];

const app = document.getElementById('app')!;
const syncEl = h('span', { class: 'sync muted small' });
const SYNC_LABEL: Record<SyncStatus, [string, string]> = {
  off: ['', ''], connecting: ['⟳', 'Đang kết nối đồng bộ…'], ok: ['☁✓', 'Đã đồng bộ'],
  saving: ['☁…', 'Đang lưu lên mạng…'], offline: ['☁✕', 'Chưa kết nối được, dữ liệu vẫn lưu trên máy'], error: ['☁!', 'Lỗi đồng bộ, dữ liệu vẫn lưu trên máy'],
};
onSyncStatus((st) => { syncEl.textContent = SYNC_LABEL[st][0]; syncEl.title = SYNC_LABEL[st][1]; syncEl.className = 'sync small ' + st; });
const puzzleSel = h('select', {
  class: 'puzzle-sel', title: 'Loại cube',
  onchange: (e: Event) => { data.settings.puzzle = (e.target as HTMLSelectElement).value; save(); render(); },
}, ...PUZZLES.map((p) => h('option', { value: p.id, selected: p.id === data.settings.puzzle }, p.name)));
const nav = h('nav', { class: 'nav' });
const main = h('main', { class: 'main' });
app.append(
  h('header', { class: 'top' }, h('div', { class: 'brand' }, h('span', { class: 'logo' }), 'Rubik Trainer', puzzleSel, syncEl), nav),
  main,
);

function current() {
  const k = location.hash.slice(1);
  return TABS.find((t) => t[0] === k) ? k : 'lib';
}

function render() {
  const cur = current();
  clear(nav);
  for (const [k, icon, label] of TABS)
    nav.appendChild(h('a', { href: '#' + k, class: 'nav-item' + (k === cur ? ' active' : '') }, h('span', { class: 'ico' }, icon), h('span', { class: 'lbl' }, label)));
  clear(main);
  main.appendChild(TABS.find((t) => t[0] === cur)![3]());
}

window.addEventListener('hashchange', render);
render();
setTimeout(initSolver, 300);
setOnRemoteChange(() => {
  if (['lib', 'settings'].includes(current())) render();
  else if (current() === 'timer') window.dispatchEvent(new Event('remote-data'));
  else toast('Đã nhận dữ liệu mới từ thiết bị khác');
});
if ((window as any).claude?.use) initSync(); // bản trong claude.ai dùng kho riêng của artifact
else initCloud();
setSpaceBg(data.settings.spaceBg);
