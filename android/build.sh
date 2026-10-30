#!/usr/bin/env bash
# 《我们之间》APK 构建脚本 —— 不依赖 Gradle / Android Studio
#
# 依赖：JDK 17、Android build-tools（含 aapt2/d8/zipalign）、android.jar、python3
# 可用环境变量覆盖：
#   JDK_HOME      JDK 根目录
#   ANDROID_SDK   SDK 根目录（需含一个带 aapt2 + android.jar 的 android-XX 目录）
#   PYTHON        python 可执行文件
#
# 用法：bash build.sh [输出目录]，默认输出到 ./build
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="${1:-$HERE/build}"

JDK_HOME="${JDK_HOME:-$ROOT/_build/tools/jdk-17.0.20.1+1}"
ANDROID_SDK="${ANDROID_SDK:-$ROOT/_build/tools/sdk}"
PYTHON="${PYTHON:-python3}"

# ---------- 定位 build-tools / android.jar ----------
pick_buildtools() {  # 含 aapt2 的目录
  for d in "$ANDROID_SDK"/android-*; do
    [ -f "$d/aapt2" ] || [ -f "$d/aapt2.exe" ] && echo "$d" && return
  done
}
BT="$(pick_buildtools || true)"
[ -n "$BT" ] || { echo "❌ 找不到 build-tools（需要含 aapt2 的目录）"; exit 1; }

AJ=""
for d in "$ANDROID_SDK"/android-*/android.jar; do [ -f "$d" ] && AJ="$d"; done
[ -n "$AJ" ] || AJ="$BT/../../platforms/android-35/android.jar"
[ -f "$AJ" ] || { echo "❌ 找不到 android.jar"; exit 1; }

EXE=""; [ -f "$BT/aapt2.exe" ] && EXE=".exe"

# ---------- 准备资源 ----------
echo "== 准备前端与资源"
rm -rf "$HERE/assets" && mkdir -p "$HERE/assets"
cp -r "$ROOT/remake/www" "$HERE/assets/www"

if [ ! -f "$HERE/res/mipmap-xxhdpi/ic_launcher.png" ]; then
  echo "== 生成图标"
  "$PYTHON" "$HERE/gen_icons.py"
fi

echo "== 清理输出"
rm -rf "$OUT" && mkdir -p "$OUT/dex" "$OUT/classes"

# ---------- 构建 ----------
echo "== aapt2 compile"
"$BT/aapt2$EXE" compile --dir "$HERE/res" -o "$OUT/res.zip"

echo "== aapt2 link"
"$BT/aapt2$EXE" link -o "$OUT/base.apk" \
  -I "$AJ" \
  --manifest "$HERE/AndroidManifest.xml" \
  -A "$HERE/assets" \
  --min-sdk-version 21 --target-sdk-version 34 \
  --version-code 1 --version-name 1.0.0 \
  "$OUT/res.zip"

echo "== javac"
"$JDK_HOME/bin/javac" -source 8 -target 8 -nowarn \
  -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$OUT/classes" \
  $(find "$HERE/java" -name '*.java')

echo "== d8"
"$JDK_HOME/bin/java" -Xmx1024M -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 \
  --release --lib "$AJ" --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

echo "== 合并 dex + 修正条目名"
cp "$OUT/dex/classes.dex" "$OUT/classes.dex"
(cd "$OUT" && "$BT/aapt$EXE" add base.apk classes.dex >/dev/null)
"$PYTHON" "$HERE/fix_apk.py" "$OUT/base.apk" "$OUT/fixed.apk"

echo "== zipalign"
"$BT/zipalign$EXE" -p -f 4 "$OUT/fixed.apk" "$OUT/aligned.apk"

# ---------- 签名 ----------
KS="$HERE/.keystore/betweenus.keystore"
if [ ! -f "$KS" ]; then
  echo "== 生成签名密钥（首次）"
  mkdir -p "$(dirname "$KS")"
  "$JDK_HOME/bin/keytool" -genkeypair -keystore "$KS" \
    -alias betweenus -keyalg RSA -keysize 2048 -validity 10950 \
    -storepass betweenus2026 -keypass betweenus2026 \
    -dname "CN=Between Us, OU=Couple Game, O=NightCard, C=CN"
fi

echo "== apksigner"
APK="$OUT/BetweenUs_v1.0.0.apk"
"$JDK_HOME/bin/java" -jar "$BT/lib/apksigner.jar" sign \
  --ks "$KS" --ks-pass pass:betweenus2026 --key-pass pass:betweenus2026 \
  --out "$APK" "$OUT/aligned.apk"
"$JDK_HOME/bin/java" -jar "$BT/lib/apksigner.jar" verify --print-certs "$APK"

echo
echo "✅ BUILD OK -> $APK"
ls -la "$APK"
