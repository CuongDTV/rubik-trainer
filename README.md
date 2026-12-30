# Rubik Trainer (3x3 CFOP)

Mở **Rubik Trainer.html** bằng trình duyệt (Chrome/Edge) là dùng được, không cần cài gì, không cần mạng.
Dữ liệu (công thức đã sửa, tiến độ, lần giải) lưu trong trình duyệt; dùng Cài đặt → Xuất/Nhập để chuyển máy, hoặc bật đồng bộ (bên dưới).

## Tính năng
- **Công thức**: F2L 41 ca, OLL 57, PLL 21 (bộ Wang Yiheng / Bằng SpeedCuber), cube 3D chạy công thức, sửa/thêm công thức (tự kiểm tra công thức có giải đúng ca không), chọn công thức chính, trạng thái học.
- **Tra F2L theo vị trí** (nút trong tab F2L): chạm vào chỗ có mặt trắng của góc và mặt màu của cạnh, app trả về công thức cho cả 4 ô, kể cả khi viên kẹt trong ô khác. Thêm cặp định làm tiếp thì app so các cách giải cặp đầu (xoay cube, dùng F, đường vòng) và báo trước cặp sau sẽ nằm ở đâu. Kiểm tra: `npx vite-node scripts/t30.ts`.
- **F2L nâng cao**: 6 ca keyhole và 9 ca viên kẹt ở ô khác, cần thêm một ô còn trống; hình có cả mặt sau.
- **Setup F2L**: mỗi ca F2L và F2L nâng cao có chuỗi xoay từ khối đã giải ra đúng ca để tập (`src/setup.ts`). Kiểm tra: `npx vite-node scripts/t31.ts`.
- **Luyện công thức**: scramble ngẫu nhiên (bộ giải Kociemba) đưa cube về đúng ca, bấm giờ kiểu stackmat, tự chấm 1/2/3, ôn tập ngắt quãng (Leitner).
- **Nhận diện**: PLL 2 mặt (và OLL), đo độ chính xác/thời gian, thống kê ca hay nhầm.
- **Timer**: scramble trạng thái ngẫu nhiên, ao5/ao12/ao100.

## Mã nguồn (thư mục source)
Cần Node.js 18+.
```
cd source
npm install
npm run dev      # chạy thử http://localhost:5173
npm run build    # tạo dist/index.html (1 file duy nhất)
npm run verify   # kiểm tra mọi công thức bằng mô phỏng
```
Cấu trúc: `src/cube` (mô hình cube, vẽ 2D/3D), `src/data` (Phương pháp → Bước → Ca; thêm Roux = thêm 1 file dữ liệu như `cfop.ts`), `src/ui` (các màn hình), `src/store.ts` (lưu trữ, ôn tập ngắt quãng).

## Chạy trên Cloudflare, đồng bộ giữa các máy
App và máy chủ đồng bộ (`server/index.js`, Workers + Durable Object, gói miễn phí) chạy chung tại https://rubik-trainer.vietcuong-tin.workers.dev/. Mỗi lần đẩy lên `main`, Cloudflare tự build (`npm run build:site`) và cập nhật. Bản GitHub Pages là địa chỉ cũ.

Bật đồng bộ: app → Cài đặt → Đồng bộ giữa các máy → "Bật đồng bộ" ở máy đầu tiên, rồi dán mã đồng bộ của máy đó vào máy khác.

Máy chủ chỉ nhận một mã. Mất hết mã thì đổi `SPACE` trong `wrangler.jsonc` rồi bật lại từ đầu.
Cách gộp dữ liệu nằm ở `src/merge.ts`, luồng đồng bộ ở `src/cloud.ts`.
Đổi icon: thay `assets/icon.png` rồi chạy `python3 scripts/make-icons.py`.
Kiểm tra: `npx vite-node scripts/t29.ts`; `npx wrangler dev --port 8787` rồi `node scripts/e2e34.cjs` và `node scripts/e2e35.cjs`.
