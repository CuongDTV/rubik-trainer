// Tạo bản web app cài lên điện thoại (PWA) từ dist/index.html: manifest, icon, service worker (chạy offline).
// Chạy: npm run build && node scripts/make-pwa.mjs <thư mục ra>
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || 'pwa';
mkdirSync(out, { recursive: true });
let html = readFileSync('dist/index.html', 'utf8');
cpSync('assets/icons', out, { recursive: true });
const icon = (src, n, extra = {}) => ({ src, sizes: `${n}x${n}`, type: 'image/png', ...extra });
writeFileSync(`${out}/manifest.webmanifest`, JSON.stringify({
  name: 'Rubik Trainer', short_name: 'Rubik', start_url: './', scope: './', display: 'standalone',
  background_color: '#12141a', theme_color: '#12141a', lang: 'vi',
  icons: [icon('icon-192.png', 192), icon('icon-512.png', 512), icon('icon-maskable.png', 512, { purpose: 'maskable' })],
}));
const ver = createHash('sha1').update(html).update(readFileSync('assets/icon.png')).digest('hex').slice(0, 10);
writeFileSync(`${out}/sw.js`, `// cache toàn bộ app để chạy offline; đổi phiên bản khi có bản mới
const C = 'rubik-${ver}';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // trang chính: lấy bản mới khi có mạng, mất mạng thì dùng bản đã lưu
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put('./', cp)); return r; }).catch(() => caches.match('./'))); return; }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
`);
const head = `<link rel="manifest" href="manifest.webmanifest" />
<link rel="apple-touch-icon" href="apple-touch-icon.png" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black" />
<meta name="apple-mobile-web-app-title" content="Rubik" />
`;
html = html.replace('</head>', () => head + '</head>');
html = html.replace('</body>', () => "<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js'));</script>\n</body>");
writeFileSync(`${out}/index.html`, html);
console.log('ok', out, ver);
