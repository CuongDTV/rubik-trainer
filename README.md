# Rubik Trainer (3x3 CFOP)

Mở **Rubik Trainer.html** bằng trình duyệt (Chrome/Edge) là dùng được, không cần cài gì, không cần mạng.
Dữ liệu (công thức đã sửa, tiến độ, lần giải) lưu trong trình duyệt; dùng Cài đặt → Xuất/Nhập để chuyển máy.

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
