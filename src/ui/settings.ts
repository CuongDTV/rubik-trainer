import { h, toast, ask } from './dom';
import { data, save, exportJSON, importJSON, normalizeData, resetAll } from '../store';
import { applyDoc, mergeDocs, toDoc } from '../merge';
import { cloudInfo, cloudOn, connect, disconnect, syncNow } from '../cloud';
import { onSyncStatus } from '../sync';
import { SCHEMES } from '../cube/render2d';
import { setSpaceBg } from './spaceBg';

// Đang đồng bộ thì Nhập sẽ gộp thêm vào, vì thay toàn bộ sẽ xoá luôn dữ liệu ở các máy khác
function importData(text: string): string {
  if (!cloudOn()) { importJSON(text); return 'Đã nhập dữ liệu'; }
  const d = JSON.parse(text);
  if (d.version !== 1) throw new Error('Sai định dạng');
  applyDoc(data, mergeDocs(null, toDoc(data), toDoc(normalizeData(d))));
  save();
  return 'Đã gộp dữ liệu nhập vào dữ liệu đang có';
}

// App đã chuyển sang Cloudflare; bản GitHub Pages còn giữ để lấy dữ liệu cũ
const NEW_HOME = 'rubik-trainer.vietcuong-tin.workers.dev';
const onOldHome = location.hostname.endsWith('.github.io');
const onServer = location.hostname.endsWith('.workers.dev');

function cloudSection(rerender: () => void): HTMLElement {
  const box = h('div', { class: 'cloud-sync' }, h('h3', {}, 'Đồng bộ giữa các máy'));
  if (onOldHome) box.append(h('p', {}, 'App đã chuyển sang ', h('a', { href: `https://${NEW_HOME}/`, target: '_blank', rel: 'noopener' }, NEW_HOME),
    cloudOn() ? '. Chép mã dưới đây, mở địa chỉ mới, dán mã vào mục này là có lại dữ liệu.' : '. Bật đồng bộ ở đây trước, rồi dán mã đồng bộ vào app ở địa chỉ mới để mang dữ liệu sang.'));
  if (!cloudOn()) {
    const inp = h('input', { type: 'text', class: 'cloud-in', placeholder: 'Mã đồng bộ', value: onServer ? '' : NEW_HOME, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Địa chỉ Cloudflare hoặc mã đồng bộ' });
    const msg = h('p', { class: 'small bad' });
    const btn = h('button', { class: 'btn primary', onclick: async () => {
      btn.disabled = true; msg.textContent = '';
      try { await connect(inp.value.trim() || location.host); toast('Đã bật đồng bộ'); rerender(); } catch (e) { msg.textContent = (e as Error).message; }
      btn.disabled = false;
    } }, 'Bật đồng bộ');
    box.append(
      h('p', { class: 'muted small' }, (onServer ? 'Máy đầu tiên: để trống ô này. ' : 'Máy đầu tiên: giữ nguyên địa chỉ trong ô. ') + 'Máy thứ hai: dán mã đồng bộ chép từ máy đầu tiên. Dữ liệu đang có ở hai máy sẽ được gộp lại.'),
      h('div', { class: 'row' }, inp, btn), msg);
    return box;
  }
  const { pairCode } = cloudInfo();
  let shown = false;
  const stEl = h('p', { class: 'small' });
  const off = onSyncStatus((s) => {
    if (shown && !stEl.isConnected) { off(); return; }
    const { lastOk, lastError } = cloudInfo();
    stEl.textContent = s === 'saving' || s === 'connecting' ? 'Đang đồng bộ…' : lastError || (lastOk ? 'Đã đồng bộ lúc ' + new Date(lastOk).toLocaleTimeString('vi-VN') : '');
    stEl.classList.toggle('bad', !!lastError && s !== 'saving');
  });
  setTimeout(() => { shown = true; }, 0);
  box.append(
    h('p', { class: 'muted small' }, 'Công thức, tiến độ và lần giải tự đồng bộ. Để thêm máy khác, chép mã dưới đây rồi dán vào mục này trên máy đó. Ai có mã đều xem và sửa được dữ liệu, nên đừng gửi cho người khác.'),
    h('div', { class: 'row' },
      h('input', { type: 'text', class: 'cloud-in', readOnly: true, value: pairCode, 'aria-label': 'Mã đồng bộ', onclick: (e: Event) => (e.target as HTMLInputElement).select() }),
      h('button', { class: 'btn', onclick: () => navigator.clipboard?.writeText(pairCode).then(() => toast('Đã chép mã đồng bộ'), () => toast('Hãy chọn và chép mã trong ô')) }, 'Chép mã')),
    stEl,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => syncNow() }, 'Đồng bộ ngay'),
      h('button', { class: 'btn', onclick: async () => {
        if (await ask('Tắt đồng bộ trên máy này? Dữ liệu vẫn còn trên máy và trên Cloudflare. Hãy chép mã trước nếu đây là máy duy nhất đang giữ mã.', 'Tắt đồng bộ')) { disconnect(); rerender(); }
      } }, 'Tắt trên máy này')));
  return box;
}

export function settingsView(rerender: () => void): HTMLElement {
  const root = h('div', { class: 'view settings' });
  const ioBox = h('textarea', { id: 'io-box', rows: 6, hidden: true, placeholder: 'Dữ liệu JSON' }) as HTMLTextAreaElement;
  const fileIn = h('input', {
    type: 'file', accept: '.json,application/json', style: { display: 'none' },
    onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        toast(importData(await f.text()));
        rerender();
      } catch (err) {
        toast('Không đọc được file: ' + err);
      }
    },
  });
  root.append(
    h('h2', {}, 'Cài đặt'),
    h('label', { class: 'field block' }, 'Màu cube ',
      h('select', { onchange: (e: Event) => { data.settings.scheme = (e.target as HTMLSelectElement).value; save(); rerender(); } },
        ...Object.entries(SCHEMES).map(([k, v]) => h('option', { value: k, selected: data.settings.scheme === k }, v.name)))),
    h('label', { class: 'field block' },
      h('input', { type: 'checkbox', checked: data.settings.realScramble, onchange: (e: Event) => { data.settings.realScramble = (e.target as HTMLInputElement).checked; save(); } }),
      ' Scramble ngẫu nhiên (bộ giải Kociemba) cho trainer. Tắt thì dùng nghịch đảo công thức (nhanh hơn nhưng dễ đoán ca).'),
    h('label', { class: 'field block' },
      h('input', { type: 'checkbox', checked: data.settings.spaceBg, onchange: (e: Event) => { data.settings.spaceBg = (e.target as HTMLInputElement).checked; save(); setSpaceBg(data.settings.spaceBg); } }),
      ' Nền vũ trụ động (tắt nếu điện thoại nóng hoặc chậm)'),
    (window as any).claude?.use ? '' : cloudSection(rerender),
    h('h3', {}, 'Dữ liệu'),
    h('p', { class: 'muted small' }, 'Dữ liệu (công thức đã sửa, tiến độ, lần giải) lưu trong trình duyệt này. Dùng Xuất/Nhập để sao lưu hoặc chuyển máy khi không bật đồng bộ.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => {
        ioBox.value = exportJSON();
        ioBox.hidden = false;
        ioBox.select();
        navigator.clipboard?.writeText(ioBox.value).then(() => toast('Đã chép dữ liệu vào bộ nhớ tạm'), () => toast('Hãy chép nội dung trong ô bên dưới'));
        // app ngoài màn hình chính iPhone (không tải file được): mở bảng Chia sẻ để lưu vào Tệp / gửi đi
        const fname = `rubik-trainer-${new Date().toISOString().slice(0, 10)}.json`;
        try {
          const f = new File([ioBox.value], fname, { type: 'application/json' });
          if ((matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone) && navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f], title: fname }).catch(() => {}); return; }
        } catch { /* */ }
        try {
          const blob = new Blob([ioBox.value], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: `rubik-trainer-${new Date().toISOString().slice(0, 10)}.json` });
          document.body.appendChild(a); a.click(); a.remove();
        } catch { /* trình duyệt chặn tải file */ }
      } }, '⬇ Xuất dữ liệu'),
      h('button', { class: 'btn', onclick: () => fileIn.click() }, '⬆ Nhập từ file'),
      h('button', { class: 'btn', onclick: async () => {
        if (ioBox.hidden || !ioBox.value.trim()) { ioBox.hidden = false; ioBox.value = ''; ioBox.focus(); toast('Dán dữ liệu vào ô bên dưới rồi bấm lại'); return; }
        try { toast(importData(ioBox.value)); rerender(); } catch (err) { toast('Dữ liệu không hợp lệ: ' + err); }
      } }, '📋 Nhập từ văn bản dán'),
      h('button', { class: 'btn danger', onclick: async () => { if (await ask('Xoá toàn bộ dữ liệu (công thức đã sửa, tiến độ, lần giải)?' + (cloudOn() ? ' Dữ liệu trên Cloudflare và các máy đang đồng bộ cũng bị xoá theo.' : ''), 'Xoá toàn bộ')) { resetAll(); rerender(); } } }, 'Xoá toàn bộ'),
      fileIn),
    ioBox,
    h('h3', {}, 'Hướng dẫn nhanh'),
    h('ul', { class: 'muted small' },
      h('li', {}, 'Công thức: bấm vào một ca để xem cube 3D chạy công thức, sửa/thêm công thức, chọn công thức chính và đánh dấu trạng thái học.'),
      h('li', {}, 'Luyện công thức: làm theo scramble trên cube thật, giữ Space (hoặc chạm giữ vùng đồng hồ) rồi thả để bắt đầu, bấm để dừng, sau đó tự chấm 1/2/3. Ca hay quên sẽ xuất hiện lại nhiều hơn.'),
      h('li', {}, 'Nhận diện: nhìn 2 mặt bên của cube và chọn tên ca càng nhanh càng tốt. Bảng thống kê cho biết ca nào bạn chậm hoặc hay nhầm.'),
      h('li', {}, 'Ký hiệu: R U F L D B (mặt), r u f l d b (2 lớp), M E S (lớp giữa), x y z (xoay cả khối).')),
  );
  return root;
}
