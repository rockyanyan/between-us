<div align="center">

<img src="docs/banner.png" alt="我们之间 · Between Us" width="100%" />

<img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="badge" />
<img src="https://img.shields.io/badge/v1.0.0-2ea44f?style=for-the-badge&logo=github&logoColor=white" alt="badge" />
<img src="https://img.shields.io/badge/20%20files-0ea5e9?style=for-the-badge&logo=files&logoColor=white" alt="badge" />
<img src="https://img.shields.io/badge/android-6366f1?style=for-the-badge" alt="badge" />
<img src="https://img.shields.io/badge/couple--game-6366f1?style=for-the-badge" alt="badge" />
<img src="https://img.shields.io/badge/no--permissions-6366f1?style=for-the-badge" alt="badge" />

</div>

---

# 我们之间 · Between Us

一个**纯本地、零权限、零联网**的情侣互动小游戏（真心话 / 大冒险 / 默契考验）。

这是对某款 Google Play 情侣游戏 APK 的一次**教学性逆向分析 + 完全重写**：原版 31 MB、15+ 权限、React Native + Firebase + 订阅内购；本重制版 **50 KB**、无任何权限、无任何第三方 SDK，题库全部原创。

> 原版题库受版权保护，本项目**未复制任何原文内容**，135 张中文卡全部重新撰写。

---

## 截图

| 开局设置 | 抽卡 | 默契考验 |
|---|---|---|
| ![](screenshots/setup.png) | ![](screenshots/play.png) | ![](screenshots/quiz.png) |

## 直接安装

下载根目录下的 [`我们之间_v1.0.0.apk`](./我们之间_v1.0.0.apk)（50 KB），传到手机安装，首次需允许"未知来源"。

- 包名 `com.nightcard.betweenus`，版本 `1.0.0`
- 兼容 Android 5.0 (API 21) ~ 最新，仅竖屏
- 权限：**无**

## 在线试玩

用浏览器直接打开 [`remake/www/index.html`](./remake/www/index.html) 即可，效果与 APK 内一致。手机访问时加个本地静态服务器体验更好：

```bash
cd remake/www && python -m http.server 8080
```

## 玩法

- **双人轮流**：玩家 A / B 称呼自定义，自动轮换
- **三种模式**：真心话 60 张 / 大冒险 60 张 / 默契考验 15 张（双方各自作答后翻牌对比）/ 混合
- **四档尺度**：清新 → 微醺 → 心跳 → 深夜，按关系阶段（暧昧中 / 热恋中 / 老夫老妻）自动推荐题池
- **倒计时卡**：部分卡片带全屏倒计时 + 震动提醒
- 收藏夹、换一张、牌堆不重复、已抽进度统计
- 所有数据只存在本机 `localStorage`，不联网、不上传

## 目录结构

```
.
├── remake/www/              前端（原生 HTML/CSS/JS，无框架、无构建）
│   ├── index.html
│   ├── styles.css           深色渐变玻璃拟态
│   ├── app.js               状态机 / 抽卡 / 手势 / 倒计时 / 本地存储
│   └── content.js           原创题库（135 卡，按类型 + 尺度分组）
├── android/                 Android 壳工程（WebView + 原生倒计时桥）
│   ├── AndroidManifest.xml
│   ├── java/com/nightcard/betweenus/MainActivity.java
│   ├── res/                 图标 / 主题 / 字符串
│   ├── gen_icons.py         用 Python 标准库生成各密度图标
│   ├── fix_apk.py           修正 aapt2 在 Windows 下写反斜杠的 assets 路径
│   └── build.sh             一键构建（无 Gradle）
├── screenshots/
└── 重制版分析报告.md          原版 APK 逆向分析记录
```

## 自己构建 APK

不依赖 Gradle / Android Studio，一条 shell pipeline：`aapt2 → javac → d8 → zipalign → apksigner`。

**依赖**：JDK 17、Android build-tools（含 `aapt2` / `d8` / `zipalign` / `apksigner`）、`android.jar`、Python 3。

```bash
export JDK_HOME=/path/to/jdk-17
export ANDROID_SDK=/path/to/android-sdk
export PYTHON=python3

bash android/build.sh            # 产物 -> android/build/BetweenUs_v1.0.0.apk
```

`JDK_HOME` / `ANDROID_SDK` / `PYTHON` 也可不设，脚本会尝试从 `_build/tools/` 下查找。

首次运行会自动生成签名密钥到 `android/.keystore/`（密码 `betweenus2026`，**请自行替换**，该目录已在 `.gitignore` 中）。

## 改题库

编辑 `remake/www/content.js`，往对应数组里加对象即可：

```js
{ lv: 2, q: '你手机相册里最新一张照片是什么？' },                 // 真心话 / 大冒险
{ lv: 1, q: '二选一：海边还是山里？', opts: ['海边', '山里'] }    // 默契考验
```

`lv` 为尺度等级 1~4。改完重跑 `bash android/build.sh` 出新包，或直接刷新浏览器预览。

## 原版分析结论（摘要）

| 项 | 结果 |
|---|---|
| 原版包名 | `com.antoinehabert.actionverite` v2.12，targetSdk 34 |
| 技术栈 | React Native + Hermes 字节码，Firebase 全家桶，Google Billing 6.2.1 + Purchasely 订阅，Helpshift / Facebook SDK |
| 内容 | 内置 SQLite（伪装为 `assets/app.yml`）：661 张卡 × 16 种语言，带难度 / 计时 / 性别定向 / 偏好标签字段，内容字符串加密 |
| 体积 | 31 MB（4 套 ABI + 13 MB dex） |
| 权限 | 15+ 项，含广告 ID 与大量数据采集开关 |

完整记录见 [重制版分析报告.md](./重制版分析报告.md)。

## 说明

- 本项目仅用于学习 Android 逆向分析与打包流程，原版应用及其内容版权归原作者所有。
- 代码以 MIT 协议开源；原创题库内容同样以 MIT 提供，欢迎自行增删改写。
