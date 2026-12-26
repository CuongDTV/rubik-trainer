# Tạo các cỡ icon trong assets/icons từ assets/icon.png. Chạy lại khi đổi icon (cần Pillow), rồi commit kết quả.
from PIL import Image
out = 'assets/icons'
# icon: thu nhỏ từ assets/icon.png (vuông, nền đặc vì iOS không nhận nền trong suốt)
src = Image.open('assets/icon.png').convert('RGB')
def icon(n, pad_ratio=0.0):
    im = Image.new('RGB', (n, n), src.getpixel((0, 0)))
    s = round(n * (1 - 2 * pad_ratio)); im.paste(src.resize((s, s), Image.LANCZOS), ((n - s) // 2, (n - s) // 2))
    return im
icon(180).save(f'{out}/apple-touch-icon.png'); icon(192).save(f'{out}/icon-192.png'); icon(512).save(f'{out}/icon-512.png'); icon(512, 0.08).save(f'{out}/icon-maskable.png')
