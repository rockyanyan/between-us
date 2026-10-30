"""修正 APK 内 zip 条目名：Windows 上 aapt2 会把 assets 路径写成反斜杠。

用法：python fix_apk.py in.apk out.apk
"""
import sys, zipfile

src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(dst, 'w') as zout:
    for info in zin.infolist():
        name = info.filename.replace('\\', '/')
        data = zin.read(info.filename)
        ni = zipfile.ZipInfo(name, date_time=info.date_time)
        ni.compress_type = info.compress_type          # 保住 resources.arsc 的 STORED
        ni.external_attr = info.external_attr
        ni.internal_attr = info.internal_attr
        ni.create_system = info.create_system
        zout.writestr(ni, data, compress_type=info.compress_type)
print('entries normalized ->', dst)
