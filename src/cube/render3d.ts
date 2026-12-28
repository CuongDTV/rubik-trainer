// Cube 3D (three.js): xoay bằng chuột/ngón tay, chạy animation công thức.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CUBE3 } from './model';
import { NxN, State, Move, Face } from './nxn';
import { stickerColor } from './render2d';
import type { ViewKind } from '../data/types';

interface Piece {
  obj: THREE.Object3D;
  home: THREE.Vector3;
}

export class Cube3D {
  el: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  root = new THREE.Group();
  cubies: Piece[] = [];
  stickers: { mesh: THREE.Mesh; home: THREE.Vector3; homeQ: THREE.Quaternion }[] = [];
  g: NxN;
  state: State;
  view: ViewKind = 'full';
  // ẩn (tô xám) các sticker có id thoả điều kiện, vd để tập theo dõi viên khi xoay
  hide: ((id: number) => boolean) | null = null;
  // màu riêng theo mặt gốc (vd cầm hướng khác); null = màu theo cài đặt
  colors: ((f: Face) => string) | null = null;
  private queue: { m: Move; resolve: () => void }[] = [];
  private anim: { pivot: THREE.Group; axis: number; target: number; t: number; dur: number; m: Move; done: () => void; objs: THREE.Object3D[] } | null = null;
  speed = 4; // nước / giây
  private alive = true;
  private ro: ResizeObserver;

  constructor(el: HTMLElement, g: NxN = CUBE3) {
    this.el = el;
    this.g = g;
    this.state = g.solved();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.resetCamera();
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enableDamping = true;
    this.scene.add(this.root);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2);
    dl.position.set(3, 6, 4);
    this.scene.add(dl);
    this.build();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    const loop = (t: number) => {
      if (!this.alive) return;
      if (!this.el.isConnected) {
        this.dispose();
        return;
      }
      this.tick(t);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resetCamera() {
    this.camera.position.set(4.6, 5.0, 7.4);
    this.camera.lookAt(0, 0, 0);
  }

  private build() {
    const body = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    const geo = new THREE.BoxGeometry(0.97, 0.97, 0.97);
    const n = this.g.n, h = (n - 1) / 2;
    this.root.scale.setScalar(3 / n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < n; k++) {
          const x = i - h, y = j - h, z = k - h;
          if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < h) continue;
          const m = new THREE.Mesh(geo, body);
          m.position.set(x, y, z);
          this.root.add(m);
          this.cubies.push({ obj: m, home: m.position.clone() });
        }
    const sg = roundedSquare(0.84, 0.12);
    this.g.facelets.forEach((f) => {
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
      const mesh = new THREE.Mesh(sg, mat);
      const n = new THREE.Vector3(...f.normal);
      mesh.position.set(...f.pos).addScaledVector(n, 0.49);
      mesh.lookAt(mesh.position.clone().add(n));
      this.root.add(mesh);
      this.stickers.push({ mesh, home: mesh.position.clone(), homeQ: mesh.quaternion.clone() });
    });
    this.paint();
  }

  private paint() {
    this.stickers.forEach((st, i) => {
      (st.mesh.material as THREE.MeshStandardMaterial).color.set(this.hide && this.hide(this.state[i]) ? '#3a3f4d' : this.colors ? this.colors(this.g.colorOf(this.state[i])) : stickerColor(this.state, i, this.view, this.g));
    });
  }

  setState(s: State, view: ViewKind = this.view) {
    this.cancel();
    this.state = s.slice();
    this.view = view;
    this.paint();
  }

  repaint() {
    this.paint();
  }

  // vị trí sticker nằm dưới điểm chạm trên màn hình, null nếu không trúng sticker nào
  stickerAt(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const hit = ray.intersectObjects([...this.stickers.map((x) => x.mesh), ...this.cubies.map((x) => x.obj)], false)[0];
    const i = hit ? this.stickers.findIndex((x) => x.mesh === hit.object) : -1;
    return i < 0 ? null : i;
  }

  cancel() {
    if (this.anim) {
      this.finishAnim(false);
    }
    this.queue.forEach((q) => q.resolve());
    this.queue = [];
  }

  get busy() {
    return !!this.anim || this.queue.length > 0;
  }

  play(m: Move): Promise<void> {
    return new Promise((resolve) => {
      this.queue.push({ m, resolve });
    });
  }

  private tick(now: number) {
    if (!this.anim && this.queue.length) {
      const { m, resolve } = this.queue.shift()!;
      const def = this.g.moveDef(m.base);
      if (!def) { resolve(); return; }
      const pivot = new THREE.Group();
      this.root.add(pivot);
      const objs: THREE.Object3D[] = [];
      const inLayer = (v: number) => def.layers.some((l) => Math.abs(l - v) < 0.01);
      for (const c of this.cubies) if (inLayer(c.home.getComponent(def.axis))) objs.push(c.obj);
      this.stickers.forEach((s, i) => {
        if (inLayer(this.g.facelets[i].pos[def.axis])) objs.push(s.mesh);
      });
      objs.forEach((o) => pivot.attach(o));
      const q = m.amount === 3 ? -1 : m.amount;
      const target = (-def.dir * q * Math.PI) / 2;
      const dur = (1000 / this.speed) * (m.amount === 2 ? 1.4 : 1);
      this.anim = { pivot, axis: def.axis, target, t: now, dur, m, done: resolve, objs };
    }
    if (this.anim) {
      const a = this.anim;
      const k = Math.min(1, (now - a.t) / a.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const ang = a.target * e;
      a.pivot.rotation.set(a.axis === 0 ? ang : 0, a.axis === 1 ? ang : 0, a.axis === 2 ? ang : 0);
      if (k >= 1) this.finishAnim(true);
    }
  }

  private finishAnim(apply: boolean) {
    const a = this.anim!;
    this.anim = null;
    a.objs.forEach((o) => this.root.attach(o));
    this.root.remove(a.pivot);
    // đặt lại vị trí gốc, chỉ đổi màu theo trạng thái mới
    this.cubies.forEach((c) => {
      c.obj.position.copy(c.home);
      c.obj.rotation.set(0, 0, 0);
    });
    this.stickers.forEach((s) => {
      s.mesh.position.copy(s.home);
      s.mesh.quaternion.copy(s.homeQ);
    });
    if (apply) this.state = this.g.applyMove(this.state, a.m);
    this.paint();
    a.done();
  }

  private resize() {
    const w = this.el.clientWidth || 300;
    const h = this.el.clientHeight || w;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.alive = false;
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function roundedSquare(size: number, r: number): THREE.ShapeGeometry {
  const s = size / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-s + r, -s);
  sh.lineTo(s - r, -s);
  sh.quadraticCurveTo(s, -s, s, -s + r);
  sh.lineTo(s, s - r);
  sh.quadraticCurveTo(s, s, s - r, s);
  sh.lineTo(-s + r, s);
  sh.quadraticCurveTo(-s, s, -s, s - r);
  sh.lineTo(-s, -s + r);
  sh.quadraticCurveTo(-s, -s, -s + r, -s);
  return new THREE.ShapeGeometry(sh);
}
