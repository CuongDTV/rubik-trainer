# Tạo bản web app cài lên điện thoại (PWA) từ dist/index.html: manifest, icon, service worker (chạy offline).
# Chạy: npm run build && python3 scripts/make-pwa.py <thư mục ra>
import sys, os, json, re, hashlib
from PIL import Image, ImageDraw
out = sys.argv[1] if len(sys.argv) > 1 else 'pwa'
os.makedirs(out, exist_ok=True)
html = open('dist/index.html', encoding='utf-8').read()
# icon: mặt cube 3x3
def icon(n, pad_ratio=0.0):
    im = Image.new('RGB', (n, n), '#12141a'); d = ImageDraw.Draw(im)
    pad = int(n * (0.12 + pad_ratio)); s = (n - 2 * pad) / 3; g = max(2, int(s * 0.08))
    cols = ['#ffd500', '#e8112d', '#1d5fe0', '#14a33a', '#ffd500', '#ff8a00', '#ffffff', '#1d5fe0', '#ffd500']
    for i, c in enumerate(cols):
        x, y = pad + (i % 3) * s, pad + (i // 3) * s
        d.rounded_rectangle([x + g, y + g, x + s - g, y + s - g], radius=int(s * 0.18), fill=c)
    return im
icon(180).save(f'{out}/apple-touch-icon.png'); icon(192).save(f'{out}/icon-192.png'); icon(512).save(f'{out}/icon-512.png'); icon(512, 0.08).save(f'{out}/icon-maskable.png')
json.dump({'name': 'Rubik Trainer', 'short_name': 'Rubik', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#12141a', 'theme_color': '#12141a', 'lang': 'vi',
           'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                     {'src': 'icon-maskable.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]},
          open(f'{out}/manifest.webmanifest', 'w'), ensure_ascii=False)
ver = hashlib.sha1(html.encode()).hexdigest()[:10]
open(f'{out}/sw.js', 'w').write(f"""// cache toàn bộ app để chạy offline; đổi phiên bản khi có bản mới
const C = 'rubik-{ver}';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(C).then((c) => c.addAll(FILES))); self.skipWaiting(); }});
self.addEventListener('activate', (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k))))); self.clients.claim(); }});
self.addEventListener('fetch', (e) => {{
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // trang chính: lấy bản mới khi có mạng, mất mạng thì dùng bản đã lưu
  if (e.request.mode === 'navigate') {{ e.respondWith(fetch(e.request).then((r) => {{ const cp = r.clone(); caches.open(C).then((c) => c.put('./index.html', cp)); return r; }}).catch(() => caches.match('./index.html'))); return; }}
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
}});
""")
head = '''<link rel="manifest" href="manifest.webmanifest" />
<link rel="apple-touch-icon" href="apple-touch-icon.png" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="Rubik" />
'''
html = html.replace('</head>', head + '</head>', 1)
html = html.replace('</body>', "<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js'));</script>\n</body>", 1)
open(f'{out}/index.html', 'w', encoding='utf-8').write(html)
print('ok', out, ver)
