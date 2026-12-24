// Đồng hồ kiểu stackmat: giữ Space (hoặc chạm giữ) rồi thả để chạy, bấm bất kỳ để dừng.
import { h, fmtTime, isTyping, modalOpen } from './dom';

export type TimerState = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running' | 'stopped';

export class StackTimer {
  el: HTMLElement;
  display: HTMLElement;
  state: TimerState = 'idle';
  start = 0;
  elapsed = 0;
  private holdT = 0;
  private raf = 0;
  enabled = true;
  onStop: (ms: number, penalty: 0 | 2 | -1) => void = () => {};
  // Quan sát 15 giây theo luật WCA
  inspection = false;
  private inspStart = 0;
  private ignoreUp = false;
  penalty: 0 | 2 | -1 = 0;
  hintEl!: HTMLElement;
  private hintText = '';
  onStart: () => void = () => {};
  holdMs = 300;

  constructor(hint = 'Giữ Space hoặc chạm giữ, thả ra để bắt đầu') {
    this.display = h('div', { class: 'timer-display' }, '0.00');
    this.hintText = hint;
    this.hintEl = h('div', { class: 'timer-hint' }, hint);
    this.el = h('div', { class: 'timer-area', tabindex: 0 }, this.display, this.hintEl);
    this.el.addEventListener('touchstart', (e) => { e.preventDefault(); this.down(); }, { passive: false });
    this.el.addEventListener('touchend', (e) => { e.preventDefault(); this.up(); }, { passive: false });
    this.el.addEventListener('mousedown', (e) => { if (e.button === 0) this.down(); });
    this.el.addEventListener('mouseup', () => this.up());
    document.addEventListener('keydown', this.kd);
    document.addEventListener('keyup', this.ku);
  }

  private kd = (e: KeyboardEvent) => {
    if (!this.el.isConnected) return this.destroy();
    if (!this.enabled || modalOpen() || isTyping(e)) return;
    if (this.state === 'running') {
      e.preventDefault();
      this.stop();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.down();
    }
  };
  private ku = (e: KeyboardEvent) => {
    if (!this.enabled || modalOpen()) return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.up();
    }
  };

  private setCls() {
    this.el.dataset.state = this.state;
  }

  down() {
    if (!this.enabled) return;
    if (this.state === 'running') {
      this.stop();
      return;
    }
    if (this.inspection && (this.state === 'idle' || this.state === 'stopped')) {
      this.state = 'inspecting';
      this.inspStart = performance.now();
      this.ignoreUp = true;
      this.setCls();
      this.inspLoop();
      return;
    }
    if (this.state === 'idle' || this.state === 'stopped' || this.state === 'inspecting') {
      if (this.state !== 'inspecting') this.display.textContent = '0.00';
      this.state = 'holding';
      this.holdT = performance.now();
      this.setCls();
      const check = () => {
        if (this.state !== 'holding') return;
        if (performance.now() - this.holdT >= this.holdMs) {
          this.state = 'ready';
          this.setCls();
        } else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    }
  }

  private inspLoop() {
    if (!this.inspStart || !['inspecting', 'holding', 'ready'].includes(this.state)) return;
    const t = (performance.now() - this.inspStart) / 1000;
    this.display.textContent = t < 15 ? String(Math.ceil(15 - t)) : t < 17 ? '+2' : 'DNF';
    this.hintEl.textContent = t >= 12 && t < 15 ? '12 giây!' : t >= 8 && t < 12 ? '8 giây!' : 'Đang quan sát: giữ rồi thả để bắt đầu giải';
    this.el.dataset.warn = t >= 8 ? '1' : '';
    requestAnimationFrame(() => this.inspLoop());
  }

  up() {
    if (this.ignoreUp) {
      this.ignoreUp = false;
      return;
    }
    if (this.state === 'ready') {
      this.penalty = 0;
      if (this.inspStart) {
        const t = (performance.now() - this.inspStart) / 1000;
        this.penalty = t > 17 ? -1 : t > 15 ? 2 : 0;
        this.inspStart = 0;
        this.el.dataset.warn = '';
        this.hintEl.textContent = this.hintText;
      }
      this.state = 'running';
      this.start = performance.now();
      this.setCls();
      this.onStart();
      const loop = () => {
        if (this.state !== 'running') return;
        this.display.textContent = fmtTime(performance.now() - this.start).replace(/(\.\d)\d$/, '$1');
        this.raf = requestAnimationFrame(loop);
      };
      loop();
    } else if (this.state === 'holding') {
      if (this.inspStart) {
        this.state = 'inspecting';
      } else {
        this.state = 'idle';
        this.display.textContent = fmtTime(this.elapsed);
      }
      this.setCls();
    } else if (this.state === 'stopped') {
      // nhả phím sau khi dừng
    }
  }

  stop() {
    if (this.state !== 'running') return;
    this.elapsed = performance.now() - this.start;
    cancelAnimationFrame(this.raf);
    this.state = 'stopped';
    this.display.textContent = fmtTime(this.elapsed);
    this.setCls();
    if (this.penalty === 2) this.display.textContent += '+';
    if (this.penalty === -1) this.display.textContent = 'DNF';
    this.onStop(this.elapsed, this.penalty);
  }

  reset() {
    cancelAnimationFrame(this.raf);
    this.inspStart = 0;
    this.penalty = 0;
    this.hintEl.textContent = this.hintText;
    this.state = 'idle';
    this.elapsed = 0;
    this.display.textContent = '0.00';
    this.setCls();
  }

  destroy() {
    document.removeEventListener('keydown', this.kd);
    document.removeEventListener('keyup', this.ku);
  }
}
