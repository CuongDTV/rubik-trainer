import { h, toast, ask } from './dom';
import { data, save, exportJSON, importJSON, resetAll } from '../store';
import { SCHEMES } from '../cube/render2d';
import { setSpaceBg } from './spaceBg';

export function settingsView(rerender: () => void): HTMLElement {
  const root = h('div', { class: 'view settings' });
  const ioBox = h('textarea', { id: 'io-box', rows: 6, hidden: true, placeholder: 'Dữ liệu JSON' }) as HTMLTextAreaElement;
  const fileIn = h('input', {
    type: 'file', accept: '.json,application/json', style: { display: 'none' },
    onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        importJSON(await f.text());
        toast('Đã nhập dữ liệu');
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
    h('h3', {}, 'Dữ liệu'),
    h('p', { class: 'muted small' }, 'Dữ liệu (công thức đã sửa, tiến độ, lần giải) lưu trong trình duyệt này. Dùng Xuất/Nhập để chuyển giữa máy tính và điện thoại.'),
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
        try { importJSON(ioBox.value); toast('Đã nhập dữ liệu'); rerender(); } catch (err) { toast('Dữ liệu không hợp lệ: ' + err); }
      } }, '📋 Nhập từ văn bản dán'),
      h('button', { class: 'btn danger', onclick: async () => { if (await ask('Xoá toàn bộ dữ liệu (công thức đã sửa, tiến độ, lần giải)?', 'Xoá toàn bộ')) { resetAll(); rerender(); } } }, 'Xoá toàn bộ'),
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
