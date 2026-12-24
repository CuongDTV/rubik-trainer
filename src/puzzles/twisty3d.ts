// 3D cho Pyraminx, Skewb, Megaminx: mỗi sticker là một đa giác phẳng, quay theo trục của nước đi.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Twisty } from './twisty';

type V3 = [number, number, number];
export class Twisty3D {
  el: HTMLElement;
  t: Twisty;
  colors: Record<string, string>;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  controls: OrbitControls;
  root = new THREE.Group();
  items: { obj: THREE.Object3D; mat: THREE.MeshStandardMaterial }[] = [];
  state: number[];
  speed = 4;
  mask: ((i: number, color: string) => string) | null = null;
  private queue: { name: string; k: number; resolve: () => void }[] = [];
  private anim: { pivot: THREE.Group; axis: THREE.Vector3; target: number; t0: number; dur: number; name: string; k: number; objs: THREE.Object3D[]; done: () => void } | null = null;
  private alive = true;
  private ro: ResizeObserver;

  constructor(el: HTMLElement, t: Twisty, colors: Record<string, string>, camPos: V3 = [3.2, 3.0, 5.2]) {
    this.el = el; this.t = t; this.colors = colors;
    this.state = t.solved();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(this.renderer.domElement);
    this.camera.position.set(...camPos);
    this.camera.lookAt(0, 0, 0);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false; this.controls.enableZoom = false; this.controls.enableDamping = true;
    this.scene.add(this.root);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(3, 6, 4); this.scene.add(dl);
    // chuẩn hoá kích thước
    const r = Math.max(...t.stickers.flatMap((s) => s.poly3!.map((p) => Math.hypot(...p))));
    this.root.scale.setScalar(1.5 / r);
    const body = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, side: THREE.DoubleSide });
    t.stickers.forEach((s) => {
      const g = new THREE.Group();
      const c = s.c;
      const n = new THREE.Vector3(...c).normalize();
      const mk = (shrink: number, lift: number, mat: THREE.Material) => {
        const pts = s.poly3!.map((p) => new THREE.Vector3(c[0] + (p[0] - c[0]) * shrink, c[1] + (p[1] - c[1]) * shrink, c[2] + (p[2] - c[2]) * shrink).addScaledVector(n, lift));
        const geo = new THREE.BufferGeometry();
        const pos: number[] = [];
        for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray());
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, mat);
      };
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, side: THREE.DoubleSide });
      g.add(mk(1.0, 0.0, body));
      g.add(mk(0.9, 0.01, mat));
      this.root.add(g);
      this.items.push({ obj: g, mat });
    });
    this.paint();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    const loop = (now: number) => {
      if (!this.alive) return;
      if (!this.el.isConnected) { this.dispose(); return; }
      this.tick(now);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  paint() {
    this.items.forEach((it, i) => {
      const c = this.t.colorOf(this.state[i]);
      it.mat.color.set(this.mask ? this.mask(i, c) : this.colors[c]);
    });
  }
  setState(s: number[]) { this.cancel(); this.state = s.slice(); this.paint(); }
  resetCamera() { this.camera.position.set(3.2, 3.0, 5.2); this.camera.lookAt(0, 0, 0); }
  get busy() { return !!this.anim || this.queue.length > 0; }
  cancel() {
    if (this.anim) this.finish(false);
    this.queue.forEach((q) => q.resolve()); this.queue = [];
  }
  // name: tên nước; k: số lần quay theo chiều kim đồng hồ (âm = ngược)
  play(name: string, k: number): Promise<void> {
    return new Promise((resolve) => this.queue.push({ name, k, resolve }));
  }
  private tick(now: number) {
    if (!this.anim && this.queue.length) {
      const { name, k, resolve } = this.queue.shift()!;
      const spec = this.t.specs.get(name);
      if (!spec) { resolve(); return; }
      const pivot = new THREE.Group();
      this.root.add(pivot);
      const objs: THREE.Object3D[] = [];
      this.t.stickers.forEach((s, i) => { if (spec.sel(s)) objs.push(this.items[i].obj); });
      objs.forEach((o) => pivot.attach(o));
      const o = this.t.order(name);
      const kk = ((k % o) + o) % o;
      const q = kk > o / 2 ? kk - o : kk; // đi đường ngắn
      const axis = new THREE.Vector3(...(spec.axis as V3)).normalize();
      const dur = (1000 / this.speed) * (Math.abs(q) > 1 ? 1.4 : 1);
      this.anim = { pivot, axis, target: spec.angle * q, t0: now, dur, name, k: kk, objs, done: resolve };
    }
    if (this.anim) {
      const a = this.anim;
      const x = Math.min(1, (now - a.t0) / a.dur);
      const e = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      a.pivot.setRotationFromAxisAngle(a.axis, a.target * e);
      if (x >= 1) this.finish(true);
    }
  }
  private finish(apply: boolean) {
    const a = this.anim!;
    this.anim = null;
    a.objs.forEach((o) => this.root.attach(o));
    this.root.remove(a.pivot);
    this.items.forEach((it) => { it.obj.position.set(0, 0, 0); it.obj.rotation.set(0, 0, 0); });
    if (apply) for (let i = 0; i < a.k; i++) this.state = this.t.apply1(this.state, a.name);
    this.paint();
    a.done();
  }
  private resize() {
    const w = this.el.clientWidth || 300, h = this.el.clientHeight || w;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  dispose() {
    this.alive = false;
    this.ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}
