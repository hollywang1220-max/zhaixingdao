# 摘星岛 APK 云编译指南

> 目标：不用在本机装 Android Studio / JDK，借 GitHub 云端把网页版打成安卓安装包。
> 本文件夹（`apk/`）+ 根目录 `.github/workflows/build-apk.yml` 已把一切准备好。

## 原理

- 用 **Capacitor**（Ionic 出品，WebView 套壳）把 `star_goal_web/` 整个打包进 APK，
  **网页文件内置在 APK 里，完全离线可用**（数据照旧存手机本地 localStorage）。
- 编译在 **GitHub Actions** 云端完成（那里有完整的 Android SDK 与 Google 访问权），
  产出 Debug 签名 APK——家庭自用无需发布商店，直接安装即可。

## 操作步骤（只需做一次，约 10 分钟）

1. **注册/登录 GitHub**（github.com）。
2. **新建一个私有仓库**（New repository → Private → 名字随意如 `zhaixingdao`，不要勾选任何初始化选项）。
3. **把整个项目文件夹推上去**。在本目录打开终端：
   ```bash
   git init
   git add .
   git commit -m "摘星岛 v9.7 + APK 云编译脚手架"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/zhaixingdao.git
   git push -u origin main
   ```
   （第一次推送会弹 GitHub 登录窗口，授权即可。）
4. 打开仓库页面 → 顶部 **Actions** 标签 → 左侧 **Build APK** → 右上 **Run workflow** → 点绿色按钮。
5. 等 3~5 分钟，该次运行页面底部 **Artifacts** 出现 `zhaixingdao-apk`，点击下载 zip。
6. 解压得到 `app-debug.apk`，传到荣耀平板（微信文件传输助手即可），点开安装
   （提示"未知来源"时允许一次）。

## 以后更新版本

改完代码 → `git add . && git commit -m "更新" && git push` → Actions 会自动重新编译
（或手动 Run workflow）。**注意改代码必须同步改 `?v=` 版本号**（见开发说明第四节铁律）。

## 平板上装好后的效果

- 全屏运行、无地址栏，桌面有「摘星岛」图标
- 完全离线可用（图片、音效全部内置）
- 数据存在应用内；**卸载重装会丢数据**——重要节点先用家长端「☁️存档」导出备份

## 常见问题

| 问题 | 处理 |
|------|------|
| Actions 运行失败 | 点进失败步骤看日志；最常见是 npm 源抖动，重跑一次即可 |
| 想要发布到应用商店的正式签名包 | 需生成 keystore 并改 assembleRelease，届时再聊 |
| 想换应用图标 | 把 1024x1024 图标给开发者，用 @capacitor/assets 一条命令生成全套 |
| 推送提示认证失败 | 用浏览器登录 GitHub → Settings → Developer settings → Personal access token 生成 token 当密码 |

## 三条路对比（为何选 GitHub Actions）

| 路线 | 本机要装什么 | 难度 | 结论 |
|------|-------------|------|------|
| **GitHub Actions 云编译（本方案）** | 只需 git | ★★ | ✅ 零 SDK 安装，已配好 |
| 本机 Android Studio | ~1.5GB（JDK+SDK+IDE） | ★★★ | 备选：网络通时也行 |
| pwa2apk.com 网页生成 | 无 | ★ | 需要它能访问你的部署 URL，且拿的是远程 TWA 包，离线不如内置方案 |
