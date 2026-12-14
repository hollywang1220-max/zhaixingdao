// 把 ../star_goal_web 的全部静态文件复制进 www/（Capacitor 的 webDir）
// 排除测试与历史备份文件，保持 APK 瘦身
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'star_goal_web');
const DST = path.join(__dirname, 'www');
// 排除的文件/目录（相对 star_goal_web 根）
const EXCLUDE_FILES = new Set([
  'island-bg-v1.png', 'island-bg-v2.png',            // 历史备份背景
]);
const EXCLUDE_DIRS = new Set([
  'img/pet_src',       // 1024 原图存档（仅本地留底，不进 APK）
  'img/pet_preview',   // 风格样图
]);

fs.rmSync(DST, { recursive: true, force: true });
fs.mkdirSync(DST, { recursive: true });

let files = 0, bytes = 0;
function walk(dir, rel) {
  if (EXCLUDE_DIRS.has(rel.replace(/\\/g, '/').replace(/\/$/, ''))) return;
  for (const name of fs.readdirSync(dir)) {
    if (EXCLUDE_FILES.has(name)) continue;
    const s = path.join(dir, name);
    const d = path.join(DST, rel, name);
    const st = fs.statSync(s);
    if (st.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      walk(s, path.join(rel, name));
    } else {
      fs.copyFileSync(s, d);
      files++; bytes += st.size;
    }
  }
}
walk(SRC, '');
// 删除排除后遗留的空目录
(function rmEmpty(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { rmEmpty(p); if (!fs.readdirSync(p).length) fs.rmdirSync(p); }
  }
})(DST);
console.log('[prepare-web] copied ' + files + ' files (' + (bytes / 1024 / 1024).toFixed(2) + ' MB) -> www/');
