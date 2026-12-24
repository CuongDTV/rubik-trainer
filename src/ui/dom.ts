type Child = Node | string | number | null | undefined | false | Child[];
type Attrs = Record<string, any>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && typeof v !== 'string') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: HTMLElement) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

let modalStack: HTMLElement[] = [];
export function openModal(content: HTMLElement, onClose?: () => void): () => void {
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'modal' }, h('button', { class: 'modal-x', 'aria-label': 'Đóng', onclick: () => close() }, '×'), content);
  back.appendChild(box);
  back.addEventListener('mousedown', (e) => {
    if (e.target === back) close();
  });
  document.body.appendChild(back);
  modalStack.push(back);
  function close() {
    if (!back.isConnected) return;
    back.remove();
    modalStack = modalStack.filter((m) => m !== back);
    onClose?.();
  }
  (back as any)._close = close;
  return close;
}
export function modalOpen() {
  return modalStack.length > 0;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalStack.length) (modalStack[modalStack.length - 1] as any)._close();
});

export function fmtTime(ms: number): string {
  if (!isFinite(ms)) return '–';
  const s = ms / 1000;
  if (s < 60) return s.toFixed(2);
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`;
}

export function toast(msg: string) {
  const t = h('div', { class: 'toast' }, msg);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2200);
}

export function isTyping(e: Event) {
  const t = e.target as HTMLElement;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

// Hộp xác nhận trong trang (không dùng confirm() vì một số môi trường chặn)
export function ask(msg: string, okLabel = 'Đồng ý'): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: boolean) => { if (!done) { done = true; resolve(v); close(); } };
    const box = h('div', { class: 'ask' }, h('p', {}, msg),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => finish(true) }, okLabel),
        h('button', { class: 'btn', onclick: () => finish(false) }, 'Huỷ')));
    const close = openModal(box, () => { if (!done) { done = true; resolve(false); } });
  });
}
