"""生成应用图标（纯 Python，无第三方依赖）。

用法：python gen_icons.py
输出：res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png
"""
import zlib, struct, os, math

HERE = os.path.dirname(os.path.abspath(__file__))


def png(path, w, h, pixels):
    raw = b''.join(b'\x00' + bytes(pixels[y]) for y in range(h))

    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr)
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def heart(x, y):
    yy = -y
    a = x * x + yy * yy - 1
    return a * a * a - x * x * yy * yy * yy


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make(size, path):
    W = H = size
    px = []
    SS = 3
    for y in range(H):
        row = bytearray()
        for x in range(W):
            r = g = b = 0
            for sy in range(SS):
                for sx in range(SS):
                    fx = (x + (sx + 0.5) / SS) / W
                    fy = (y + (sy + 0.5) / SS) / H
                    t = (fx * 0.6 + fy * 0.4)
                    bg = lerp((36, 16, 48), (10, 7, 15), min(1.0, t * 1.25))
                    d = math.hypot(fx - 0.5, fy - 0.45)
                    if d > 0.55:
                        bg = lerp(bg, (6, 4, 9), min(1.0, (d - 0.55) * 4))
                    hx = (fx - 0.5) * 2.6
                    hy = (fy - 0.47) * 2.6
                    col = bg
                    if heart(hx, hy) <= 0:
                        gt = min(1.0, max(0.0, (fx * 0.5 + (1 - fy) * 0.6)))
                        col = lerp((255, 214, 170), (255, 84, 138), gt)
                        col = lerp(col, (196, 130, 255), max(0.0, (fy - 0.5)) * 1.2)
                    r += col[0]; g += col[1]; b += col[2]
            n = SS * SS
            row += bytes((min(255, r // n), min(255, g // n), min(255, b // n), 255))
        px.append(row)
    png(path, W, H, px)


if __name__ == '__main__':
    for d, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        p = os.path.join(HERE, 'res', 'mipmap-' + d)
        os.makedirs(p, exist_ok=True)
        make(s, os.path.join(p, 'ic_launcher.png'))
        print('icon', d, s, '-> ok')
