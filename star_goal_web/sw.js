// 摘星岛 Service Worker v3
// 策略：网络优先（有网总是最新版，彻底解决“更新不同步”），失败时回退缓存（离线也能打卡）
const CACHE = 'star-goal-v3';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/icons.js',
  './js/sound.js',
  './js/store.js',
  './js/app.js',
  './img/island-bg.png',
  './img/icon-pinyin.png',
  './img/icon-calc.png',
  './img/icon-lego.png',
  './img/icon-thinking.png',
  './img/icon-english.png',
  './img/icon-companion.png',
  './img/icon-family.png',
  './img/pwa-192.png',
  './img/pwa-512.png',
  './img/pet/egg.webp',
  './img/pet/rabbit_baby.webp', './img/pet/rabbit_juv.webp', './img/pet/rabbit_adult.webp',
  './img/pet/cat_baby.webp', './img/pet/cat_juv.webp', './img/pet/cat_adult.webp',
  './img/pet/chick_baby.webp', './img/pet/chick_juv.webp', './img/pet/chick_adult.webp',
  './img/pet/panda_baby.webp', './img/pet/panda_juv.webp', './img/pet/panda_adult.webp',
  './img/pet/frog_baby.webp', './img/pet/frog_juv.webp', './img/pet/frog_adult.webp',
  './img/pet/fox_baby.webp', './img/pet/fox_juv.webp', './img/pet/fox_adult.webp',
  './img/pet/skin_squirrel.webp', './img/pet/skin_penguin.webp', './img/pet/skin_butterfly.webp',
  './img/pet/skin_koala.webp', './img/pet/skin_unicorn.webp', './img/pet/skin_dragon.webp',
  './img/pet/eq_ribbon.webp', './img/pet/eq_cap.webp', './img/pet/eq_scarf.webp', './img/pet/eq_glasses.webp',
  './img/pet/eq_bag.webp', './img/pet/eq_shield.webp', './img/pet/eq_wand.webp', './img/pet/eq_crown.webp',
  './img/pet/egg_rare.webp', './img/pet/egg_mythic.webp',
  './img/pet/house_unicorn.webp', './img/pet/house_deer.webp', './img/pet/house_swan.webp',
  './img/pet/house_dragon.webp', './img/pet/house_phoenix.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // 拿到网络响应就顺手更新缓存
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))
      )
  );
});
