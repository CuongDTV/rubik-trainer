# Rubik Trainer (3x3 CFOP)

Mở **Rubik Trainer.html** bằng trình duyệt (Chrome/Edge) là dùng được, không cần cài gì, không cần mạng.
Dữ liệu (công thức đã sửa, tiến độ, lần giải) lưu trong trình duyệt; dùng Cài đặt → Xuất/Nhập để chuyển máy, hoặc bật đồng bộ (bên dưới).

## Tính năng
- **Công thức**: F2L 41 ca, OLL 57, PLL 21 (bộ Wang Yiheng / Bằng SpeedCuber), cube 3D chạy công thức, sửa/thêm công thức (tự kiểm tra công thức có giải đúng ca không), chọn công thức chính, trạng thái học.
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

## Đồng bộ giữa các máy (Cloudflare)
App chạy ở GitHub Pages; `server/index.js` là máy chủ đồng bộ chạy trên tài khoản Cloudflare của bạn (Workers + Durable Object, gói miễn phí).
1. Cloudflare → Workers & Pages → Create application → GitHub → chọn repo này → giữ các ô có sẵn → Save and Deploy. Mỗi lần đẩy lên `main` Cloudflare tự cập nhật.
2. Máy đầu tiên: app → Cài đặt → Đồng bộ giữa các máy → dán địa chỉ `….workers.dev`.
3. Máy khác: dán mã đồng bộ chép từ máy đầu tiên.

Máy chủ chỉ nhận một mã. Mất hết mã thì đổi `SPACE` trong `wrangler.jsonc` rồi bật lại từ đầu.
Cách gộp dữ liệu nằm ở `src/merge.ts`, luồng đồng bộ ở `src/cloud.ts`.
Kiểm tra: `npx vite-node scripts/t29.ts`; `npm run build && npx wrangler dev --port 8787` rồi `node scripts/e2e34.cjs`.
