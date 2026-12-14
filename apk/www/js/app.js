// 摘星岛 · 主逻辑：星空小岛布局、打卡/撤销、星星瓶、家长端管理
(function () {
  const $ = id => document.getElementById(id);
  const WD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']; // days 值 1..7
  const WD_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  // ---------- 工具 ----------
  function openModal(html) {
    $('modal-box').innerHTML = html;
    $('modal-mask').classList.remove('hidden');
  }
  function closeModal() { $('modal-mask').classList.add('hidden'); }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }

  function flyStar(fromEl, toEl) {
    if (!fromEl || !toEl) return;
    const f = fromEl.getBoundingClientRect();
    const t = toEl.getBoundingClientRect();
    const s = document.createElement('div');
    s.className = 'fly-star'; s.textContent = '⭐';
    s.style.left = (f.left + f.width / 2) + 'px';
    s.style.top = (f.top + f.height / 2) + 'px';
    s.style.setProperty('--dx', (t.left + t.width / 2 - (f.left + f.width / 2)) + 'px');
    s.style.setProperty('--dy', (t.top + t.height / 2 - (f.top + f.height / 2)) + 'px');
    $('fly-layer').appendChild(s);
    setTimeout(() => s.remove(), 1000);
  }

  function confettiBurst() {
    const cv = $('confetti');
    cv.classList.remove('hidden');
    const ctx = cv.getContext('2d');
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    const colors = ['#f2c94c', '#ffd97a', '#6aa84f', '#8ba0dd', '#ffe9a8', '#c85a4f'];
    const parts = [];
    for (let i = 0; i < 130; i++) {
      parts.push({
        x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.3,
        s: 6 + Math.random() * 9, c: colors[i % colors.length],
        vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3.5,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      });
    }
    let frame = 0;
    (function draw() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
      });
      frame++;
      if (frame < 150) requestAnimationFrame(draw);
      else cv.classList.add('hidden');
    })();
  }

  function fmtTime(t) {
    if (!t || !t.start) return '';
    return t.start === t.end ? t.start : (t.start + '–' + t.end);
  }

  // ---------- 星空散点布局 ----------
  let sceneTasks = []; // 今日任务缓存，resize 重排用

  // 图标贴纸底（马卡龙色，贴近粘土 3D 图标风格）
  function tileBg(cat) {
    const M = {
      '学习课程': 'linear-gradient(145deg,#ffe3ec,#ffdfc6)',
      '学习作业': 'linear-gradient(145deg,#ddeeff,#d8f3ff)',
      '生活作息': 'linear-gradient(145deg,#def3e2,#eef9d6)',
      '运动': 'linear-gradient(145deg,#ffe8d1,#fff1c9)',
      '情绪': 'linear-gradient(145deg,#eedfff,#ffe0f0)',
      '家务': 'linear-gradient(145deg,#d9f3ec,#e2f6ff)',
      '行为习惯': 'linear-gradient(145deg,#ece8e2,#f6f1ea)',
      '小礼物': 'linear-gradient(145deg,#ffe0ec,#fff3d1)',
      '零食': 'linear-gradient(145deg,#fff1d1,#ffe0ec)',
      '陪伴': 'linear-gradient(145deg,#ffe8d9,#e2f0ff)',
      '旅行': 'linear-gradient(145deg,#d9ecff,#e5d9ff)',
      '活动': 'linear-gradient(145deg,#e8dcff,#d9f2ff)',
    };
    return M[cat] || 'linear-gradient(145deg,#fff1e0,#ffe6ef)';
  }
  function tileSpan(cat, emojiHtml) {
    return '<span class="ic-tile" style="background:' + tileBg(cat) + '">' + emojiHtml + '</span>';
  }

  // 确定性伪随机（0~1），保证每次重排位置稳定不跳动
  function rand(i) {
    const x = Math.sin(i * 127.1 + 13.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function layoutScene() {
    const scene = $('scene');
    const fruits = $('fruits');
    if (!scene || $('view-child').classList.contains('hidden')) return;
    const W = scene.clientWidth, H = scene.clientHeight;

    const areaTop = 130;
    const areaBottom = H * (W <= 700 ? 0.40 : 0.44);
    const areaH = Math.max(areaBottom - areaTop, 120);
    const xPad = Math.max(W * 0.07, 56);
    const xRight = W * (W <= 700 ? 0.12 : 0.24); // 右侧心愿屋前不摆任务
    const byId = {};
    sceneTasks.forEach(t => { byId[t.id] = t; });
    // 布局只排当前显示的待办任务（已完成的不占槽位）
    const doneNow = Store.doneTaskIds();
    const shown = sceneTasks.filter(t => doneNow.indexOf(t.id) < 0);
    const free = shown.filter(t => t.px == null); // 未手动摆放的任务走自动网格
    const els = fruits.querySelectorAll('.fruit');
    if (!els.length) return;

    // 自动网格（只排未手动定位的任务）
    const n = free.length;
    if (n) {
      let cols = Math.min(n, Math.max(2, Math.round(Math.sqrt(n * (W - xPad - xRight) / areaH))));
      if (W <= 700) cols = Math.min(cols, 2); // 手机窄屏最多两列，避免拥挤重叠
      const rows = Math.ceil(n / cols);
      const cw = (W - xPad - xRight) / cols;
      const ch = areaH / rows;
      free.forEach((t, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        let cx = xPad + cw * (c + 0.5);
        const lastCount = n - cols * (rows - 1);
        if (r === rows - 1 && lastCount < cols) cx += (cols - lastCount) * cw / 2;
        t._gx = Math.min(Math.max(cx, 70), W - 80);
        t._gy = Math.min(Math.max(areaTop + ch * r + ch / 2, 100), areaBottom);
      });
    }

    els.forEach(el => {
      const t = byId[el.getAttribute('data-id')];
      if (!t) return;
      if (t.px != null) {
        el.style.left = (t.px * W) + 'px';
        el.style.top = (t.py * H) + 'px';
      } else if (t._gx != null) {
        el.style.left = t._gx + 'px';
        el.style.top = t._gy + 'px';
      }

    });
  }

  // 拖拽摆放（未完成的任务）：松手后位置按百分比保存
  function makeDraggable(el, t) {
    el.addEventListener('pointerdown', (e) => {
      const done = el.classList.contains('done');
      const scene = $('scene');
      const W = scene.clientWidth, H = scene.clientHeight;
      const r = el.getBoundingClientRect();
      const offX = e.clientX - r.left, offY = e.clientY - r.top;
      const startX = e.clientX, startY = e.clientY;
      let moved = false;
      // 已完成任务：静置 0.6 秒触发长按撤销；一旦拖动则取消长按
      let pressTimer = null;
      if (done) {
        pressTimer = setTimeout(() => { pressTimer = null; undoFlow(t.id); }, 600);
      } else {
        el.classList.add('dragging');
      }
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      const move = (ev) => {
        if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 14) {
          moved = true;
          if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
          el.classList.add('dragging');
        }
        if (!moved) return;
        justDragged = true;
        const x = Math.min(Math.max(ev.clientX - offX, 70), W - 70);
        const y = Math.min(Math.max(ev.clientY - offY, 90), H - 70);
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        t.px = x / W; t.py = y / H;
      };
      const up = () => {
        el.classList.remove('dragging');
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        // 无论是否拖动都重置标记，防止 justDragged 卡死导致无法打卡
        setTimeout(() => { justDragged = false; }, 300);
        if (moved) {
          Store.updateTask(t.id, { px: t.px, py: t.py });
        }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }

  function renderBottle() {
    const stars = Store.availableStars();
    $('child-stars').textContent = stars;
    const g = $('bottle-stars');
    if (!g) return;
    const spots = [
      [60, 170], [85, 186], [70, 140], [100, 156], [52, 182], [92, 190], [115, 176],
      [66, 120], [98, 128], [122, 142], [46, 148], [80, 162], [108, 168], [127, 112],
    ];
    let svg = '';
    const n = Math.min(stars, spots.length);
    for (let i = 0; i < n; i++) {
      const delay = ((i * 0.37) % 2.4).toFixed(2);
      svg += '<text class="twinkle" style="animation-delay:' + delay + 's" x="' + spots[i][0] +
        '" y="' + spots[i][1] + '" font-size="14">⭐</text>';
    }
    if (stars > spots.length) {
      svg += '<text x="52" y="86" font-size="13" fill="#ffd97a" font-weight="bold">+' + (stars - spots.length) + '</text>';
    }
    g.innerHTML = svg;
  }

  function renderChild() {
    // 顶部姓名与日期
    const d = new Date();
    $('child-name').textContent = Store.getChildName();
    const verEl = $('app-ver');
    if (verEl && !verEl.textContent) verEl.textContent = 'v9.16 · ';
    $('today-date').textContent = ' · ' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD_FULL[d.getDay()];
    $('today-date').textContent = ' · ' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD_FULL[d.getDay()];

    // 孩子端天空只放得星任务；扣分任务藏在小屋里
    sceneTasks = Store.todayTasks().filter(t => t.stars >= 0);
    const doneIds = Store.doneTaskIds();
    // 已完成的任务直接从主页消失，只保留待办
    const todo = sceneTasks.filter(t => doneIds.indexOf(t.id) < 0);
    const fruits = $('fruits');
    const scene = $('scene');
    fruits.innerHTML = '';

    const tip = $('scene-tip'); if (tip) tip.remove();

    if (!todo.length) {
      scene.insertAdjacentHTML('beforeend',
        '<div class="scene-tip" id="scene-tip">' +
        (sceneTasks.length ? '🎉 今天的星星都摘完啦，明天见！' : '🌱 今天岛上还没有任务，开心玩吧！') +
        '</div>');
      layoutScene(); renderBottle(); updateDoneBadge(); renderPetChip(); return;
    }

    todo.forEach(t => {
      const fruit = document.createElement('div');
      fruit.className = 'fruit';
      fruit.setAttribute('data-id', t.id);
      const timeHtml = fmtTime(t) ? '<div class="fruit-time">🕐 ' + fmtTime(t) + '</div>' : '';
      const catTag = t.category === 'special' ? '🎯 ' : (t.category === 'holiday' ? '🏖️ ' : '');
      const timerHtml = (t.durationMin > 0) ? '<div class="fruit-timer" data-timer="' + t.id + '">' + timerHtmlFor(t) + '</div>' : '';
      fruit.innerHTML =
        '<div class="task-icon" style="background:' + tileBg(catOfTask(t.icon)) + '">' +
          '<span class="ti-emoji">' + iconEmoji(window.TASK_ICONS, t.icon) + '</span>' +
        '</div>' +
        timeHtml +
        '<div class="fruit-name">' + catTag + t.name + '</div>' +
        timerHtml;
      // 点击统一绑在外层：拖拽的 pointer capture 会把 click 目标重定向到 fruit，
      // 绑在内部图标上会收不到 click（电脑鼠标端打卡失效的根因）
      fruit.onclick = (e) => {
        if (justDragged) return;
        const tEl = e.target && e.target.closest ? e.target.closest('.fruit-timer') : null;
        if (tEl) { if (isAutoTimer(t)) { toast('⏳ 倒计时进行中～'); } else { toggleTimer(t, tEl); } return; }
        checkinFlow(t.id, fruit);
      };
      makeDraggable(fruit, t);
      fruits.appendChild(fruit);
    });
    layoutScene();
    renderBottle();
    updateDoneBadge();
    renderPetChip();
  }

  // ---------- 电子宠物：首页大宠物（真实陪伴） + 宠物小岛全屏 ----------
  function moodFace(p) {
    if (!p || !p.hatched) return '';
    if ((p.hunger || 0) < 30 || (p.mood || 0) < 20) return '😴';
    if ((p.hunger || 0) < 60 || (p.mood || 0) < 60) return '😟';
    return '😊';
  }

  const HP_SAY_HAPPY = ['今天也要一起加油呀！', '最喜欢你啦～', '陪我再玩一会儿嘛！', '你的小星星真闪！', '嘿嘿，被你发现啦～'];
  const HP_SAY_HUNGRY = ['肚子有点咕咕叫…', '想吃饭饭啦～', '有好吃的吗？'];
  const HP_SAY_SLEEPY = ['Zzz…好困呀…', '（打了个大哈欠）'];
  const HP_SAY_EGG = ['打卡集能量，我马上就出来！', '里面好暖和呀～', '咔嚓咔嚓，蛋壳裂开一点点啦！'];
  const HP_SAY_PAT = ['好开心～', '再摸摸嘛～', '蹭蹭你～', '嘿嘿，好痒呀～'];
  const HP_SAY_FEED = ['真好吃！', '谢谢你的零食～', '嘎吱嘎吱～', '还想再吃一颗！'];
  const HP_SAY_BATH = ['哗啦啦～好舒服呀！', '洗得香香的！', '泡泡真好玩～', '我又干干净净啦！'];
  const HP_SAY_SWEEP = ['呼～干净了！', '谢谢帮我打扫～', '嘿嘿，有点不好意思…', '小岛又香香的了！'];
  const HP_SAY_DIRTY = ['身上痒痒的，想洗澡澡…', '地上臭臭的，帮我打扫下嘛～', '咦，哪里不太干净了…'];
  const HP_SAY_LOCKED = ['小主人先完成任务，攒够 {n} 颗星星我就会出来玩啦～', '今天的星星还不够呀，先去打卡嘛～', '完成 {n} 颗小星星，我就从屋里出来咯！'];
  // 物种专属小屋主题：普通物种 = 纯 CSS 骨架 + emoji 装饰；特殊物种 = AI 插画小屋（v9.15，house 字段）
  const HOUSE_THEME = {
    rabbit: { deco: ['🥕', '🥬'] },
    cat:    { deco: ['🧶', '🐾'] },
    chick:  { deco: ['🌾', '🐓'] },
    panda:  { deco: ['🎋', '🎍'] },
    frog:   { deco: ['🪷', '🍃'] },
    fox:    { deco: ['🏮', '🍂'] },
    // 特殊物种：AI 插画小屋（img/pet/house_*.webp；删掉 house 字段即回退 CSS 骨架 + sp-special 动画）
    unicorn:{ house: 'img/pet/house_unicorn.webp' },
    deer:   { house: 'img/pet/house_deer.webp' },
    swan:   { house: 'img/pet/house_swan.webp' },
    dragon: { house: 'img/pet/house_dragon.webp' },
    phoenix:{ house: 'img/pet/house_phoenix.webp' },
  };
  const SPECIAL_SP = ['unicorn', 'deer', 'swan', 'dragon', 'phoenix'];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  // 破壳典礼播放期间置 true：首页宠物保持蛋的样子，典礼结束后才变身
  let hpHatchPending = false;
  function hpSay(p) {
    if (!p.hatched) return pick(HP_SAY_EGG);
    const f = moodFace(p);
    if (f === '😴') return pick(HP_SAY_SLEEPY);
    if (f === '😟') return pick(HP_SAY_HUNGRY);
    if ((p.poops || 0) > 0 || (p.clean == null ? 100 : p.clean) < 30) return pick(HP_SAY_DIRTY);
    return pick(HP_SAY_HAPPY);
  }

  // 首页大宠物：大图站在小岛上，带气泡/心情/饱食条/宠物币；家长端可隐藏
  function renderPetChip() {
    const hp = $('home-pet');
    if (!hp || $('view-child').classList.contains('hidden')) return;
    const pet = Store.petState();
    const p = Store.activePet(pet);
    if (!p || pet.homePetVisible === false) { hp.style.display = 'none'; return; }
    hp.style.display = 'flex';
    const lv = Store.petLevelInfo(p.exp);
    const stage = $('hp-stage'), hud = $('hp-hud'), lvrow = $('hp-lvrow');
    const showEgg = !p.hatched || hpHatchPending;
    // 每日互动门槛：打卡+加星达标才解锁（清扫豁免，在 sweepFlow 里不检查）
    const gate = Store.petGate();
    const gateMsg = pick(HP_SAY_LOCKED).replace('{n}', gate.need) + '（今日 ' + gate.today + '/' + gate.need + ' ⭐）';
    hp.classList.toggle('is-locked', !showEgg && gate.locked);
    renderHouse(hp, p, gate, showEgg);
    if (!showEgg && !gate.locked && gate.need > 0 && pet.lastUnlockDate !== Store.dateStr()) {
      Store.markUnlocked();
      setTimeout(() => { confettiBurst(); Sound.play('hatch'); toast('🏡 门开啦！' + p.name + ' 出来玩咯～'); }, 450);
    }
    // pending 期间数据已标记破壳，渲染时强制按"未破壳"画蛋
    const visP = showEgg ? Object.assign({}, p, { hatched: false }) : p;
    hp.classList.toggle('is-egg', showEgg);
    // 特殊宠物蛋期光环：稀有柔光星光 / 神兽金红强光环
    const rar = Store.petRarity(p);
    hp.classList.toggle('egg-rare', showEgg && rar === 'rare');
    hp.classList.toggle('egg-mythic', showEgg && rar === 'mythic');
    hp.classList.toggle('is-sleepy', !!p.hatched && !hpHatchPending && moodFace(p) === '😴');
    hp.classList.toggle('is-dirty', !showEgg && ((p.poops || 0) > 0 || (p.clean == null ? 100 : p.clean) < 30));
    // 便便渲染（最多 3 坨，位置错开），点便便可直接扫走
    let poopHtml = '';
    if (!showEgg) {
      for (let i = 0; i < Math.min(3, p.poops || 0); i++) poopHtml += '<span class="hp-poop pos-' + (i + 1) + '" title="点我扫走">💩</span>';
      if ((p.poops || 0) > 0 || (p.clean == null ? 100 : p.clean) < 30) poopHtml += '<span class="hp-fly">🪰</span>';
    }
    stage.innerHTML = petVisual(visP, 'hp-pet') + poopHtml;
    if (!showEgg) {
      hud.innerHTML =
        '<span class="hp-name">' + esc(p.name) + ' <b class="hp-lv">Lv.' + lv.level + '</b></span>' +
        '<span class="hp-coin" title="宠物币">🪙 ' + (pet.coins || 0) + '</span>' +
        '<span class="hp-bar" title="心情"><i>💗</i><span><b style="width:' + Math.round(p.mood || 0) + '%"></b></span></span>' +
        '<span class="hp-bar" title="饱食"><i>🍪</i><span><b style="width:' + Math.round(p.hunger || 0) + '%"></b></span></span>' +
        '<span class="hp-bar clean" title="清洁度"><i>🫧</i><span><b style="width:' + Math.round(p.clean == null ? 100 : p.clean) + '%"></b></span></span>';
      // 升级进度条：还差几颗星升到下一级（特殊宠物 1 星 = 5/4 成长分）
      const remain = Math.max(0, lv.nextAt - p.exp);
      const starsNeed = Math.ceil(remain / Store.petExpPerStar(p));
      const pct = Math.min(100, Math.round((p.exp - lv.prevAt) / Math.max(1, lv.nextAt - lv.prevAt) * 100));
      lvrow.style.display = 'flex';
      lvrow.innerHTML =
        '<span class="hp-lvbar"><b style="width:' + pct + '%"></b></span>' +
        '<span class="hp-lvtxt">升到 Lv.' + (lv.level + 1) + ' 还差 ' + starsNeed + ' ⭐</span>';
    } else {
      const eNeed = Store.petHatchNeed(p);
      hud.innerHTML =
        '<span class="hp-name">' + esc(p.name) + '</span>' +
        '<span class="hp-coin" title="宠物币">🪙 ' + (pet.coins || 0) + '</span>' +
        '<span class="hp-hatch">🥚 能量 ' + (p.hatchEnergy || 0) + '/' + eNeed + '</span>';
      const ePct = Math.min(100, Math.round((p.hatchEnergy || 0) / eNeed * 100));
      lvrow.style.display = 'flex';
      lvrow.innerHTML =
        '<span class="hp-lvbar egg"><b style="width:' + ePct + '%"></b></span>' +
        '<span class="hp-lvtxt">孵化能量 ' + (p.hatchEnergy || 0) + '/' + eNeed + '</span>';
    }
    const bubble = $('hp-bubble');
    if (bubble && !bubble.dataset.keep) bubble.textContent = (!showEgg && gate.locked) ? gateMsg : hpSay(visP);
  }

  // 物种专属小屋：普通物种 = CSS 骨架 + emoji 装饰；特殊物种 = AI 插画小屋 + 呼吸光层 + 开门叠加（v9.15）
  // 结构只在换物种时重建；门槛进度牌每次刷新文本
  function renderHouse(hp, p, gate, showEgg) {
    const house = $('hp-house');
    if (!house) return;
    const sp = HOUSE_THEME[p.species] ? p.species : 'rabbit';
    Object.keys(HOUSE_THEME).forEach(k => hp.classList.remove('sp-' + k));
    hp.classList.remove('sp-special');
    hp.classList.add('sp-' + sp);
    if (SPECIAL_SP.indexOf(sp) >= 0) hp.classList.add('sp-special');
    const th = HOUSE_THEME[sp];
    // 前景遮挡层（锁定期"探头"用）：与背景同一张插画，盖在宠物上方，宠物从屋后探出才有效果
    const front = $('hs-front');
    if (front) {
      if (th.house) front.setAttribute('src', th.house);
      else front.removeAttribute('src');
    }
    if (house.dataset.sp !== sp) {
      house.dataset.sp = sp;
      house.innerHTML = th.house
        ? '<div class="hs-glow"></div>' +
          '<img class="hs-art" src="' + th.house + '" alt="" onerror="this.style.display=\'none\'">' +
          '<div class="hs-door"></div>' +
          '<div class="hp-gate" id="hp-gate"></div>'
        : '<div class="hs-roof"></div><div class="hs-wall"></div><div class="hs-door"></div><div class="hs-window"></div>' +
          '<span class="hs-deco d1">' + th.deco[0] + '</span><span class="hs-deco d2">' + th.deco[1] + '</span>' +
          '<div class="hp-gate" id="hp-gate"></div>';
    }
    const gs = $('hp-gate');
    if (gs) {
      // 只在未达标时挂门牌；解锁后摘掉，保持画面干净
      gs.style.display = (gate.need > 0 && !showEgg && gate.locked) ? 'flex' : 'none';
      gs.textContent = '今日 ' + gate.today + '/' + gate.need + ' ⭐';
      gs.classList.remove('ok');
    }
  }

  // 门槛未达标：抖一抖 + 气泡提示（供摸头/喂食/洗澡流程调用；清扫豁免）
  function gateBlocked() {
    const g = Store.petGate();
    if (!g.locked) return false;
    const s = $('hp-stage');
    if (s) { s.classList.remove('hp-shake'); void s.offsetWidth; s.classList.add('hp-shake'); }
    hpReact(pick(HP_SAY_LOCKED).replace('{n}', g.need) + '（今日 ' + g.today + '/' + g.need + ' ⭐）');
    return true;
  }

  // 气泡临时反应（摸头/喂食后 2.2 秒恢复常态）
  let hpReactTimer = null;
  function hpReact(msg) {
    const bubble = $('hp-bubble');
    if (!bubble) return;
    bubble.textContent = msg;
    bubble.dataset.keep = '1';
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    clearTimeout(hpReactTimer);
    hpReactTimer = setTimeout(() => { delete bubble.dataset.keep; renderPetChip(); }, 2200);
  }

  // 漂浮爱心/零食粒子
  function heartsBurst(el, ch) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const chars = ch ? [ch, ch, ch] : ['💗', '💖', '✨'];
    for (let i = 0; i < 5; i++) {
      const s = document.createElement('span');
      s.className = 'hp-float';
      s.textContent = chars[i % chars.length];
      s.style.left = Math.round(rect.left + rect.width * (0.15 + Math.random() * 0.7)) + 'px';
      s.style.top = Math.round(rect.top + rect.height * 0.25) + 'px';
      s.style.animationDelay = (i * 0.09) + 's';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  // 通用庆祝链：得星后按宠物变化触发对应动画（破壳 > 进化 > 升级）
  // apBefore：得星前快照的出战宠物；delay：动画延迟 ms
  function petCelebrate(apBefore, delay) {
    const petNow = Store.petState();
    const ap = Store.activePet(petNow);
    if (!ap) return;
    const wasHatched = apBefore ? !!apBefore.hatched : true;
    const prevLevel = apBefore ? Store.petLevelInfo(apBefore.exp).level : 1;
    const prevStage = apBefore ? (Store.petStage(apBefore) || 1) : 1;
    if (!wasHatched && ap.hatched) {
      hpHatchPending = true; // 典礼播完前，首页左下角保持蛋
      setTimeout(() => hatchCeremony(ap), delay);
      return;
    }
    const nl = Store.petLevelInfo(ap.exp).level;
    const ns = Store.petStage(ap) || 2;
    if (ns > prevStage) setTimeout(() => evolveFx(ap, ns, prevStage, nl), delay);       // 形态进化：全套典礼
    else if (nl > prevLevel) setTimeout(() => { levelUpFx(ap, nl); Sound.play('levelup'); }, Math.min(delay, 600)); // 普通升级：恭喜动画
    else setTimeout(() => Sound.play('feed'), delay + 100);
  }

  // 摸头 / 喂食（破壳典礼播放期间按蛋处理）
  function patFlow() {
    const p = Store.activePet(Store.petState());
    if (!p) return;
    if (!p.hatched || hpHatchPending) { hpReact('咔嚓咔嚓…快孵化啦！'); return; }
    if (gateBlocked()) return;
    if (Store.patPet()) {
      Sound.play('pat');
      heartsBurst($('hp-stage'));
      hpReact(pick(HP_SAY_PAT));
    }
  }
  function feedFlow() {
    const p = Store.activePet(Store.petState());
    if (!p) return;
    if (!p.hatched || hpHatchPending) { hpReact('蛋蛋还不用吃饭哦，快去打卡集能量！'); return; }
    if (gateBlocked()) return;
    if (Store.feedPet()) {
      Sound.play('feed');
      heartsBurst($('hp-stage'), '🍪');
      hpReact(pick(HP_SAY_FEED));
      setTimeout(renderPetChip, 500); // 喂食可能攒满便便进度排出新便便，稍后刷新
    }
  }
  // 清扫：扫帚划过便便扫走（一次一坨）
  let sweepBusy = false;
  function sweepFlow(poopEl) {
    const p = Store.activePet(Store.petState());
    if (!p) return;
    if (!p.hatched || hpHatchPending) { hpReact('蛋蛋不会拉便便哦～'); return; }
    const stage = $('hp-stage');
    const target = (poopEl && poopEl.classList && poopEl.classList.contains('hp-poop')) ? poopEl : (stage && stage.querySelector('.hp-poop'));
    if (!target) { hpReact('干干净净的，没有便便要扫～'); return; }
    if (sweepBusy) return;
    sweepBusy = true;
    Sound.play('sweep');
    target.classList.add('poop-gone');
    const broom = document.createElement('span');
    broom.className = 'hp-broomfx ' + ((target.className.match(/pos-\d/) || [''])[0]);
    broom.textContent = '🧹';
    stage.appendChild(broom);
    setTimeout(() => {
      sweepBusy = false;
      if (Store.cleanPoop()) {
        hpReact(pick(HP_SAY_SWEEP));
        renderPetChip();
      }
    }, 700);
  }
  // 洗澡：淋浴动画（喷头+水滴+泡泡），结束后清洁度/心情回升
  function bathFlow() {
    const p = Store.activePet(Store.petState());
    if (!p) return;
    if (!p.hatched || hpHatchPending) { hpReact('蛋蛋不用洗澡哦～'); return; }
    if (gateBlocked()) return;
    const hp = $('home-pet');
    if (!hp || hp.querySelector('.shower-fx')) return;
    Sound.play('bath');
    const fx = document.createElement('div');
    fx.className = 'shower-fx';
    let inner = '<span class="sh-head">🚿</span>';
    for (let i = 0; i < 7; i++) inner += '<i class="sh-drop" style="left:' + (38 + i * 4) + '%;animation-delay:' + (i * 0.12) + 's"></i>';
    for (let i = 0; i < 3; i++) inner += '<i class="sh-bub" style="left:' + (18 + i * 26) + '%;animation-delay:' + (0.3 + i * 0.4) + 's">🫧</i>';
    fx.innerHTML = inner;
    hp.appendChild(fx);
    heartsBurst($('hp-stage'), '🫧');
    setTimeout(() => {
      if (Store.bathPet()) { hpReact(pick(HP_SAY_BATH)); renderPetChip(); }
      fx.remove();
    }, 1900);
  }

  // PK 对战区（只出现在宠物小岛里）：我方 vs 对手，战力高者戴皇冠
  function pkSectionHtml() {
    const pet = Store.petState();
    const p = Store.activePet(pet);
    const ri = Store.rivalInfo();
    const lv = p ? Store.petLevelInfo(p.exp) : { level: 1, prevAt: 0, nextAt: 80 };
    const childPow = p ? Store.petPower(p) : 0;
    const lead = childPow >= ri.power;

    // 我方卡片
    let pct = 100, sub = '';
    const myRar = p ? Store.petRarity(p) : 'normal';
    if (!p) { pct = 0; }
    else if (!p.hatched) {
      const eNeed = Store.petHatchNeed(p);
      pct = Math.round((p.hatchEnergy || 0) / eNeed * 100);
      sub = '🥚 孵化中 ' + (p.hatchEnergy || 0) + '/' + eNeed + ' · 打卡得几星就加几点能量';
    } else {
      pct = Math.min(100, Math.round((p.exp - lv.prevAt) / Math.max(1, lv.nextAt - lv.prevAt) * 100));
      sub = '⚔️ ' + childPow + ' · ' + moodFace(p) + ' · 🪙 ' + (pet.coins || 0);
    }
    const rarTag = myRar === 'rare' ? '<span class="rarity-tag rare">⭐稀有</span>'
      : myRar === 'mythic' ? '<span class="rarity-tag mythic">🌟神兽</span>' : '';
    const stageCls = p ? ('st' + (Store.petStage(p) || 1)) : 'st1';
    const zzz = (p && p.hatched && moodFace(p) === '😴') ? '<span class="pk-zzz"><i>Z</i><i>z</i><i>z</i></span>' : '';
    const childHtml = p ? (
      '<div class="pk-crown' + (lead ? ' on' : ' hidden') + '">👑</div>' +
      '<div class="pk-emoji ' + stageCls + ' pk-anim">' + petVisual(p) + zzz + '</div>' +
      '<div class="pk-info"><div class="pk-name">' + esc(p.name) + rarTag + ' <span class="pk-lv">' + (p.hatched ? 'Lv.' + lv.level : '') + '</span></div>' +
      '<div class="pk-bar-line"><i style="width:' + pct + '%"></i></div>' +
      '<div class="pk-sub">' + sub + '</div></div>'
    ) : '<div class="pk-info"><div class="pk-name">还没有宠物</div><div class="pk-sub">在下面免费领养一只吧</div></div>';

    // 对手卡片（用对手头像 emoji 反查物种，渲染对应插画）
    const rInfo = Store.petLevelInfo(ri.progress * Store.EXP_PER_STAR);
    const rPct = Math.min(100, Math.round((ri.progress * Store.EXP_PER_STAR - rInfo.prevAt) / Math.max(1, rInfo.nextAt - rInfo.prevAt) * 100));
    const rSpecies = Object.keys(Store.SPECIES).find(k => Store.SPECIES[k].emoji === (ri.avatar || '🦊')) || 'fox';
    const rivalPseudo = { species: rSpecies, hatched: true, exp: ri.progress * Store.EXP_PER_STAR,
      skins: ['skin_default'], equippedSkin: 'skin_default', equips: [], equippedEquips: [] };
    const rivalHtml =
      '<div class="pk-crown' + (!lead ? ' on' : ' hidden') + '">👑</div>' +
      '<div class="pk-emoji st' + (rInfo.level >= 9 ? 4 : rInfo.level >= 6 ? 3 : 2) + ' pk-anim2">' + petVisual(rivalPseudo) + '</div>' +
      '<div class="pk-info"><div class="pk-name">' + esc(ri.name) + ' <span class="pk-lv">Lv.' + rInfo.level + '</span></div>' +
      '<div class="pk-bar-line rival"><i style="width:' + rPct + '%"></i></div>' +
      '<div class="pk-sub">⚔️ ' + ri.power + '</div></div>';

    return '<div class="pet-pk">' +
      '<div class="pk-card">' + childHtml + '</div>' +
      '<div class="pk-vs">VS</div>' +
      '<div class="pk-card rival" id="pk-rival">' + rivalHtml + '</div>' +
      '</div>' +
      '<p class="m-note">⚔️ 战力高的一方戴 👑；' + esc(ri.name) + ' 每天都会自动成长，别被 TA 超过啦～</p>';
  }

  // 典礼粒子雨：稀有 = 星光；神兽 = 火焰/雷电/星光（12 个随机延时下落）
  function fxRainHtml(rar) {
    const chars = rar === 'mythic' ? ['🔥', '⚡', '✨', '🌟'] : ['✨', '⭐', '💫'];
    let html = '';
    for (let i = 0; i < 12; i++) {
      html += '<i style="left:' + (3 + i * 8) + '%;animation-delay:' + (Math.random() * 1.8).toFixed(2) + 's">' + chars[i % chars.length] + '</i>';
    }
    return html;
  }

  // 破壳全屏典礼：蛋摇晃 → 裂缝 → 爆壳宠物登场（点击可跳过）
  // 稀有/神兽挂 fx-rare / fx-mythic 视觉层（彩虹光环/星星雨、金红双光环/雷电），神兽时长 +1s
  function hatchCeremony(ap) {
    const ov = document.createElement('div');
    ov.id = 'hatch-fx';
    const rar = Store.petRarity(ap);
    if (rar === 'rare') ov.classList.add('fx-rare');
    if (rar === 'mythic') ov.classList.add('fx-mythic');
    const eggImg = Store.petEggImg(ap);
    const petImg = Store.petImage(ap) || '';
    const isSpecial = rar !== 'normal';
    let inner =
      '<div class="hf-stage">' +
        '<img class="hf-egg" src="' + eggImg + '" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'hf-egg\',textContent:\'🥚\'}))">' +
        '<div class="hf-crack">💥</div>' +
        (petImg ? '<img class="hf-pet" src="' + petImg + '" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'hf-pet\',textContent:\'' + Store.petEmoji(ap) + '\'}))">'
                : '<span class="hf-pet">' + Store.petEmoji(ap) + '</span>') +
        '<div class="hf-txt">蛋壳在发光……</div>' +
      '</div>';
    if (isSpecial) inner = '<div class="fx-rain">' + fxRainHtml(rar) + '</div>' + inner;
    ov.innerHTML = inner;
    document.body.appendChild(ov);
    const tx = () => ov.querySelector('.hf-txt');
    const finish = () => {
      if (!ov.parentNode) return;
      ov.remove();
      confettiBurst();
      toast(rar === 'mythic' ? '🌟 神兽 ' + ap.name + ' 降临！'
        : rar === 'rare' ? '✨ 稀有宠物 ' + ap.name + ' 破壳啦！'
        : '🐣 ' + ap.name + ' 破壳而出啦！');
      hpHatchPending = false; // 典礼结束，首页蛋才变身宠物
      renderPetChip();
    };
    const timers = [
      setTimeout(() => { ov.classList.add('crack'); Sound.play('pat'); if (tx()) tx().textContent = '咔嚓！裂缝出现了！'; }, 1300),
      setTimeout(() => {
        ov.classList.add('burst');
        Sound.play(isSpecial ? 'mythic' : 'hatch');
        confettiBurst();
        if (tx()) tx().textContent = rar === 'mythic' ? '🌟 ' + ap.name + ' 自星光中诞生！'
          : rar === 'rare' ? '✨ 稀有宠物 ' + ap.name + ' 破壳啦！'
          : '🐣 ' + ap.name + ' 出生啦！';
      }, 2100),
      setTimeout(finish, isSpecial ? 5000 : 4000),
    ];
    ov.onclick = () => { timers.forEach(clearTimeout); finish(); };
  }

  // 恭喜升级动画（每次升级）：弹跳宠物 + Lv 徽章卡片，约 2.6 秒
  function levelUpFx(ap, level) {
    const ov = document.createElement('div');
    ov.id = 'levelup-fx';
    const petImg = Store.petImage(ap) || '';
    ov.innerHTML =
      '<div class="lu-card">' +
        '<span class="lu-star" style="left:-26px;top:8px">⭐</span>' +
        '<span class="lu-star" style="right:-30px;top:36px;animation-delay:.4s">✨</span>' +
        '<span class="lu-star" style="left:-18px;bottom:26px;animation-delay:.8s">🌟</span>' +
        (petImg ? '<img class="lu-pet" src="' + petImg + '" alt="" onerror="this.style.display=\'none\'">'
                : '<span class="lu-pet" style="font-size:90px;display:flex;align-items:center;justify-content:center">' + Store.petEmoji(ap) + '</span>') +
        '<div class="lu-badge">Lv.' + level + '</div>' +
        '<div class="lu-txt">' + esc(ap.name) + ' 升级啦！</div>' +
      '</div>';
    document.body.appendChild(ov);
    const finish = () => { if (ov.parentNode) ov.remove(); };
    ov.onclick = finish;
    setTimeout(finish, 2600);
  }

  // 形态进化典礼（幼年→少年→成年）：旧形态发光颤抖 → 爆发光芒 → 新形态登场
  // 稀有/神兽挂 fx-rare / fx-mythic 视觉层，神兽时长 +1s
  function evolveFx(ap, newStage, oldStage, level) {
    const ov = document.createElement('div');
    ov.id = 'hatch-fx';
    const rar = Store.petRarity(ap);
    if (rar === 'rare') ov.classList.add('fx-rare');
    if (rar === 'mythic') ov.classList.add('fx-mythic');
    const sp = Store.SPECIES[ap.species] || Store.SPECIES.rabbit;
    const pickImg = (st) => (sp.img || [])[Math.max(0, Math.min(2, st - 2))] || '';
    const oldImg = pickImg(oldStage), newImg = pickImg(newStage) || Store.petImage(ap);
    const stageName = newStage >= 4 ? '成年' : '少年';
    const isSpecial = rar !== 'normal';
    let inner =
      '<div class="hf-stage">' +
        (oldImg ? '<img class="hf-egg" src="' + oldImg + '" alt="">'
                : '<span class="hf-egg" style="font-size:120px">' + Store.petEmoji(ap) + '</span>') +
        '<div class="hf-crack">✨</div>' +
        (newImg ? '<img class="hf-pet" src="' + newImg + '" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'hf-pet\',textContent:\'' + Store.petEmoji(ap) + '\'}))">'
                : '<span class="hf-pet">' + Store.petEmoji(ap) + '</span>') +
        '<div class="hf-txt">身体在发光……</div>' +
      '</div>';
    if (isSpecial) inner = '<div class="fx-rain">' + fxRainHtml(rar) + '</div>' + inner;
    ov.innerHTML = inner;
    document.body.appendChild(ov);
    const tx = () => ov.querySelector('.hf-txt');
    const finish = () => {
      if (!ov.parentNode) return;
      ov.remove();
      confettiBurst();
      toast(rar === 'mythic' ? '🌟 ' + ap.name + ' 羽化登仙！进化成' + stageName + '形态！'
        : '🌟 ' + ap.name + ' 进化成' + stageName + '形态啦！');
      renderPetChip();
    };
    const timers = [
      setTimeout(() => { ov.classList.add('crack'); Sound.play('pat'); if (tx()) tx().textContent = '光芒越来越亮了！'; }, 1500),
      setTimeout(() => { ov.classList.add('burst'); Sound.play(isSpecial ? 'mythic' : 'hatch'); confettiBurst(); if (tx()) tx().textContent = rar === 'mythic' ? '🌟 羽化登仙！进化成' + stageName + '形态！（Lv.' + level + '）' : '✨ 进化成' + stageName + '形态！（Lv.' + level + '）'; }, 2400),
      setTimeout(finish, isSpecial ? 5800 : 4800),
    ];
    ov.onclick = () => { timers.forEach(clearTimeout); finish(); };
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // 宠物可视化：插画 + 装备贴纸叠加；插画加载失败时回退 emoji（.pet-fallback 透出）
  function petVisual(p, cls) {
    const stageCls = p ? ('st' + (Store.petStage(p) || 1)) : 'st1';
    const em = Store.petEmoji(p);
    const img = p ? Store.petImage(p) : '';
    let stick = '';
    if (p && p.hatched) {
      const curLv = Store.petLevelInfo(p.exp).level;
      (p.equippedEquips || []).forEach(id => {
        const it = Store.SHOP.find(s => s.id === id);
        if (it && it.sticker && (p.equips || []).indexOf(id) >= 0 && curLv >= it.lv) {
          const px = it.px;
          if (px) {
            // v9.15：专属装备逐件精确内联定位（z:0 藏到宠物插画身后，如火冠只露冠顶）
            stick += '<img class="eq-sticker" src="' + it.sticker + '" alt="" style="width:' + px.w + '%;' +
              (px.bottom != null ? 'bottom:' + px.bottom + '%;' : 'top:' + (px.top || 0) + '%;') +
              'left:' + (px.left || 0) + '%;' +
              (px.rot ? 'transform:rotate(' + px.rot + 'deg);' : '') +
              (px.z != null ? 'z-index:' + px.z + ';' : '') + '" onerror="this.remove()">';
          } else {
            stick += '<img class="eq-sticker pos-' + (it.pos || 'top') + '" src="' + it.sticker + '" alt="" onerror="this.remove()">';
          }
        }
      });
    }
    return '<span class="pet-wrap ' + stageCls + (cls ? ' ' + cls : '') + '">' +
      '<span class="pet-fallback">' + em + '</span>' +
      (img ? '<img class="pet-img" src="' + img + '" alt="" onload="this.previousElementSibling.style.display=\'none\'" onerror="this.style.display=\'none\'">' : '') +
      stick + '</span>';
  }

  // 宠物小屋：信息 / 图鉴 / 衣橱商店 / 领养
  function openPetHouse() {
    Sound.unlock();
    const pet = Store.petState();
    const ap = Store.activePet(pet);
    const lv = ap ? Store.petLevelInfo(ap.exp) : null;
    const stageTxt = ['', '蛋', '幼年', '少年', '成年'][ap ? (Store.petStage(ap) || 1) : 1];

    // 状态条
    let statHtml = '';
    if (ap && ap.hatched) {
      statHtml =
        '<div class="pet-stat"><span>🍖 饱食</span><span class="pk-bar-line"><i style="width:' + Math.round(ap.hunger || 0) + '%"></i></span></div>' +
        '<div class="pet-stat"><span>💛 心情</span><span class="pk-bar-line"><i style="width:' + Math.round(ap.mood || 0) + '%"></i></span></div>';
    } else if (ap) {
      statHtml = '<p class="m-note">🥚 每完成一次打卡，蛋就多一分孵化能量（' + (ap.hatchEnergy || 0) + '/' + Store.petHatchNeed(ap) + '）</p>';
    } else {
      statHtml = '<p class="m-note">还没有宠物，先在下面免费领养第一只蛋吧～</p>';
    }

    // 图鉴
    const bookHtml = pet.pets.map(pp => {
      const pLv = Store.petLevelInfo(pp.exp).level;
      const on = pp.id === pet.activePetId;
      const pRar = Store.petRarity(pp);
      const pTag = pRar === 'rare' ? '<span class="rarity-tag rare">⭐</span>' : pRar === 'mythic' ? '<span class="rarity-tag mythic">🌟</span>' : '';
      return '<div class="pet-item' + (on ? ' on' : '') + '" data-pid="' + pp.id + '">' +
        '<span class="pe-emoji">' + petVisual(pp, 'sm') + '</span>' +
        '<span class="pe-name">' + esc(pp.name) + pTag + (pp.hatched ? ' · Lv.' + pLv : ' · 蛋') + (on ? ' · 出战中' : '') + '</span>' +
        (on ? '' : '<button class="mini-btn ok" data-use="' + pp.id + '">出战</button>') + '</div>';
    }).join('');

    // 领养区：物种按稀有度分组 + 选中物种条件预览（逐条 ✓/○）+ 稀有/神兽两段式确认
    const RAR_GROUPS = [
      { r: 'normal', label: '🐾 普通宠物' },
      { r: 'rare', label: '⭐ 稀有宠物' },
      { r: 'mythic', label: '🌟 神兽' },
    ];
    const byRar = { normal: [], rare: [], mythic: [] };
    Object.keys(Store.SPECIES).forEach(k => byRar[Store.SPECIES[k].rarity || 'normal'].push(k));
    const speciesSel = RAR_GROUPS.map(g => byRar[g.r].length ?
      '<optgroup label="' + g.label + '">' + byRar[g.r].map(k =>
        '<option value="' + k + '">' + Store.SPECIES[k].emoji + Store.SPECIES[k].label + (g.r === 'rare' ? ' ⭐' : g.r === 'mythic' ? ' 🌟' : '') + '</option>').join('') + '</optgroup>' : '').join('');
    const adoptHtml = '<div class="pet-adopt">' +
      '<span>🥚 领养新宠物蛋</span>' +
      '<input id="pet-newname" maxlength="6" placeholder="取个名字" style="width:90px">' +
      '<select id="pet-newspecies">' + speciesSel + '</select>' +
      '<button class="mini-btn ok" id="pet-adopt">领养</button></div>' +
      '<div class="adopt-cond" id="adopt-cond"></div>';

    // 商店/衣橱（speciesOnly：非本物种专属装备置灰不可买；本物种专属加角标）
    const shopHtml = Store.SHOP.filter(it => it.id !== 'skin_default').map(it => {
      const owned = it.kind === 'skin' ? ap.skins.indexOf(it.id) >= 0 : ap.equips.indexOf(it.id) >= 0;
      const wearing = it.kind === 'skin' ? ap.equippedSkin === it.id : (ap.equippedEquips || []).indexOf(it.id) >= 0;
      const curLv = lv ? lv.level : 1;
      const lvOk = curLv >= it.lv;
      const coinOk = (pet.coins || 0) >= it.price;
      const wrongSp = it.speciesOnly && ap.species !== it.speciesOnly;
      let btn = '';
      if (wearing) btn = '<button class="mini-btn del" data-equip="' + it.id + '">脱下</button>';
      else if (owned) btn = '<button class="mini-btn ok" data-equip="' + it.id + '">穿上</button>';
      else if (wrongSp) btn = '<span class="pet-lock">仅' + (Store.SPECIES[it.speciesOnly] || {}).label + '可穿戴</span>';
      else if (!lvOk) btn = '<span class="pet-lock">Lv.' + it.lv + ' 解锁</span>';
      else if (!coinOk) btn = '<span class="pet-lock">还差 ' + (it.price - (pet.coins || 0)) + ' 🪙</span>';
      else btn = '<button class="mini-btn edit" data-buy="' + it.id + '">' + it.price + ' 🪙 买</button>';
      const thumb = it.img || it.sticker;
      const exTag = it.speciesOnly === ap.species ? '<span class="si-exclusive">⭐专属</span>' : '';
      return '<div class="shop-item' + (wearing ? ' wearing' : owned ? ' owned' : '') + (wrongSp && !owned ? ' sp-locked' : '') + '">' +
        '<span class="si-emoji si-thumb">' + (it.emoji || '✨') +
        (thumb ? '<img src="' + thumb + '" alt="" onerror="this.remove()">' : '') + '</span>' +
        '<span class="si-name">' + it.name + exTag + '</span>' +
        '<span class="si-power">⚔️+' + it.power + '</span>' + btn + '</div>';
    }).join('');

    const apRar = ap ? Store.petRarity(ap) : 'normal';
    const apTag = apRar === 'rare' ? '<span class="rarity-tag rare">⭐稀有</span>' : apRar === 'mythic' ? '<span class="rarity-tag mythic">🌟神兽</span>' : '';
    $('spread').classList.remove('hidden');
    $('spread-body').innerHTML =
      '<h2 class="spread-title">🐾 ' + (ap ? esc(ap.name) + ' 的小岛' : '宠物小岛') + '</h2>' +
      (ap ? '<p class="spread-sub">' + apTag + esc(ap.name) +
        (ap.hatched ? ' · ' + stageTxt + ' · Lv.' + lv.level + ' · ⚔️ ' + Store.petPower(ap) : ' · 孵化中') +
        ' · 💰 ' + (pet.coins || 0) + ' 🪙</p>' : '<p class="spread-sub">&nbsp;</p>') +
      '<div class="pet-stat-box">' + statHtml +
      (ap && ap.hatched ? '<div class="modal-actions"><button class="btn-cancel" id="pet-pat">🤚 摸摸头</button></div>' : '') +
      '</div>' +
      '<h3 class="sec-h3">⚔️ 和对手比一比</h3>' + pkSectionHtml() +
      '<h3 class="sec-h3">📖 我的宠物图鉴</h3><div class="pet-list">' + bookHtml + '</div>' + adoptHtml +
      '<h3 class="sec-h3">🛍️ 星星衣橱 · 战力商店（宠物币购买）</h3>' +
      '<p class="m-note">皮肤换新形象，装备涨战力 ⚔️；等级越高，能买的越多；⭐专属装备只有对应宠物能穿</p>' +
      '<div class="shop-list">' + shopHtml + '</div>';

    // 领养条件预览：选中物种的解锁条件逐条 ✓/○（稀有/神兽显示破壳数与价格门槛）
    let adoptArmTimer = null;
    function adoptPreview() {
      const cond = $('adopt-cond');
      if (!cond) return;
      const sel = $('pet-newspecies').value;
      const chk = Store.canAdopt(sel);
      const coins = Store.petState().coins || 0;
      let html = '';
      if (chk.rarity !== 'normal') {
        const need = chk.rarity === 'rare' ? 3 : 5;
        const have = Store.petState().pets.filter(x => x.hatched).length;
        html += '<span class="' + (have >= need ? 'ok' : 'no') + '">' + (have >= need ? '✓' : '○') + ' 已破壳宠物 ' + have + '/' + need + '</span>';
      }
      html += '<span class="' + (coins >= chk.price ? 'ok' : 'no') + '">' + (coins >= chk.price ? '✓' : '○') + ' ' + (chk.price === 0 ? '免费' : chk.price + ' 🪙') + '</span>';
      if (chk.rarity === 'rare') html += '<span class="rarity-tag rare">⭐稀有 · 战力更强</span>';
      if (chk.rarity === 'mythic') html += '<span class="rarity-tag mythic">🌟神兽 · 战力最强</span>';
      cond.innerHTML = html;
      $('pet-adopt').textContent = '领养' + (chk.price === 0 ? '' : ' ' + chk.price + ' 🪙');
    }
    $('pet-newspecies').onchange = adoptPreview;
    adoptPreview();

    const pat = $('pet-pat');
    if (pat) pat.onclick = () => { if (Store.patPet()) { Sound.play('pat'); toast(ap.name + ' 开心地蹭了蹭你 💛'); openPetHouse(); } };
    document.querySelectorAll('#spread-body [data-use]').forEach(b => b.onclick = () => {
      Store.setActivePet(b.getAttribute('data-use'));
      toast('已经换它出战啦！');
      renderPetChip(); openPetHouse();
    });
    $('pet-adopt').onclick = () => {
      const sp = $('pet-newspecies').value;
      const chk = Store.canAdopt(sp);
      if (!chk.ok) { toast(chk.miss[0]); return; }
      // 稀有/神兽两段式确认：按钮先变「确认花 X🪙 领养？」，3 秒不点自动还原
      const btn = $('pet-adopt');
      if (chk.rarity !== 'normal' && !btn.dataset.arm) {
        btn.dataset.arm = '1';
        btn.textContent = '确认花 ' + chk.price + ' 🪙 领养？';
        btn.classList.add('arm');
        clearTimeout(adoptArmTimer);
        adoptArmTimer = setTimeout(() => { delete btn.dataset.arm; btn.classList.remove('arm'); adoptPreview(); }, 3000);
        return;
      }
      clearTimeout(adoptArmTimer);
      const nm = $('pet-newname').value.trim() || '蛋蛋';
      const r = Store.adoptEgg(nm, sp);
      if (!r.ok) { toast(r.msg); return; }
      Sound.play('star');
      toast(r.price === 0 ? '🥚 领养成功！' : '🥚 花了 ' + r.price + ' 🪙 领养成功！');
      renderPetChip(); openPetHouse();
    };
    document.querySelectorAll('#spread-body [data-buy]').forEach(b => b.onclick = () => {
      const r = Store.buyItem(b.getAttribute('data-buy'));
      if (!r.ok) { toast(r.msg); return; }
      Sound.play('feed'); confettiBurst();
      toast('买到 ' + r.item.name + '，已穿上！');
      renderPetChip(); openPetHouse();
    });
    document.querySelectorAll('#spread-body [data-equip]').forEach(b => b.onclick = () => {
      const r = Store.equipItem(b.getAttribute('data-equip'));
      if (!r.ok) { toast(r.msg); return; }
      Sound.play('star');
      renderPetChip(); openPetHouse();
    });
    // 滚到顶部（重复打开时保持从头浏览）
    $('spread').scrollTop = 0;
  }

  // ---------- 已完成列表（撤销入口） ----------
  function updateDoneBadge() {
    let badge = $('done-badge');
    const doneIds = Store.doneTaskIds();
    const n = Store.todayTasks().filter(t => doneIds.indexOf(t.id) >= 0).length;
    if (!badge) {
      badge = document.createElement('button');
      badge.id = 'done-badge';
      badge.className = 'done-badge';
      badge.onclick = openDoneList;
      document.body.appendChild(badge);
      const ex = document.createElement('button');
      ex.id = 'extra-badge';
      ex.className = 'done-badge extra';
      ex.textContent = '✨ 额外加星';
      ex.onclick = openExtraStars;
      document.body.appendChild(ex);
    }
    if (n > 0) { badge.style.display = 'flex'; badge.textContent = '✅ 已完成 ' + n; }
    else { badge.style.display = 'none'; }
  }
  function openExtraStars() {
    openModal(
      '<h2>✨ 额外加星</h2>' +
      '<div class="field"><label>加星事由（做了什么棒棒的事）</label><input id="ex-reason" maxlength="20" placeholder="例如：帮忙做家务"></div>' +
      '<div class="field"><label>加几颗星（1~50）</label><input id="ex-num" type="number" min="1" max="50" placeholder="例如：2"></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="ex-cancel">取消</button>' +
      '<button class="btn-save" id="ex-ok">加星 ⭐</button></div>'
    );
    $('ex-cancel').onclick = closeModal;
    $('ex-ok').onclick = () => {
      const stars = parseInt($('ex-num').value, 10);
      if (!stars || stars < 1) { toast('填一下加几颗星吧'); return; }
      const reason = $('ex-reason').value.trim();
      const apB = Store.activePet(Store.petState());
      Store.addExtraStars(stars, reason);
      closeModal();
      Sound.play('checkin'); confettiBurst();
      toast('额外加星 +' + stars + ' ⭐！');
      renderChild(); updateDoneBadge();
      petCelebrate(apB, 700);
    };
  }

  function openDoneList() {
    const list = Store.todayCheckins();
    if (!list.length) { toast('今天还没有完成记录'); return; }
    const tasks = Store.getTasks();
    openModal(
      '<h2>✅ 今天已完成（' + list.length + '）</h2>' +
      '<p class="m-note">点「撤销」可以退回星星，任务会重新出现在主页</p>' +
      '<div class="cal-list">' + list.map(c => {
        const t = tasks.find(x => x.id === c.taskId);
        if (!t) return '';
        if (!t && c.extra) {
          return '<div class="cal-task"><span class="ct-emoji">✨</span>' +
            '<span class="ct-name">额外加星' + (c.reason ? ' · ' + c.reason : '') + '</span>' +
            '<span class="ct-state">+' + c.stars + ' ⭐</span>' +
            '<button class="mini-btn del" data-ud="' + c.taskId + '">撤销</button></div>';
        }
        if (!t) return '';
        return '<div class="cal-task"><span class="ct-emoji">' + iconEmoji(window.TASK_ICONS, t.icon) + '</span>' +
          '<span class="ct-name">' + t.name + '</span>' +
          '<span class="ct-state">+' + c.stars + ' ⭐' + (c.mult === 2 ? '（独立×2）' : '') + '</span>' +
          '<button class="mini-btn del" data-ud="' + c.taskId + '">撤销</button></div>';
      }).join('') + '</div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="m-close">关闭</button></div>'
    );
    $('m-close').onclick = closeModal;
    document.querySelectorAll('[data-ud]').forEach(b => b.onclick = () => {
      if (undoFlow(b.getAttribute('data-ud'))) { closeModal(); updateDoneBadge(); }
    });
  }

  let justDragged = false; // 拖拽刚结束，抑制误触打卡

  // 学习课程 / 学习作业 / 运动类：完成时可选独立（×2）或协助（×1）
  const MODE_CATS = ['学习课程', '学习作业', '运动'];
  function catOfTask(icon) {
    const f = window.TASK_ICONS.find(i => i.key === icon);
    return f ? f.cat : '';
  }

  function checkinFlow(taskId, fruitEl) {
    Sound.unlock();
    const task = Store.getTasks().find(x => x.id === taskId);
    if (task && task.stars < 0 && !confirm('「' + task.name + '」要扣 ' + Math.abs(task.stars) + ' 颗星，确定吗？')) return;
    if (task && task.stars > 0 && MODE_CATS.indexOf(catOfTask(task.icon)) >= 0) { chooseMode(task, fruitEl); return; }
    finishCheckin(taskId, fruitEl, 1);
  }

  function chooseMode(task, fruitEl, backDate) {
    openModal(
      '<h2>' + iconEmoji(window.TASK_ICONS, task.icon) + ' ' + task.name + '</h2>' +
      '<p class="m-note" style="font-size:16px;font-weight:800">这颗星是怎么完成的？</p>' +
      '<div class="modal-actions"><button class="btn-save" id="m-solo">🌟 独立完成 · 星星×2</button></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="m-help" style="color:var(--text);font-weight:800">🤝 协助完成 · 星星×1</button></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="m-skip" style="background:transparent">先不打卡</button></div>'
    );
    const fin = (m) => {
      if (backDate) {
        const apB = Store.activePet(Store.petState());
        const stars = Store.doCheckin(task.id, backDate, m);
        if (stars === 0) { toast('这一天已经打过卡啦'); return; }
        Sound.play('checkin');
        toast('已补打卡，摘到 ' + stars + ' 颗星！⭐');
        petCelebrate(apB, 700);
        renderChild(); updateDoneBadge();
      } else finishCheckin(task.id, fruitEl, m);
    };
    $('m-solo').onclick = () => { closeModal(); fin(2); };
    $('m-help').onclick = () => { closeModal(); fin(1); };
    $('m-skip').onclick = closeModal;
  }

  function finishCheckin(taskId, fruitEl, mult) {
    const petBefore = Store.petState();
    const ap0 = Store.activePet(petBefore);
    const stars = Store.doCheckin(taskId, null, mult);
    if (stars === 0) return;
    if (stars > 0) {
      Sound.play('checkin');
      flyStar(fruitEl, $('bottle'));
      setTimeout(() => flyStar(fruitEl, ($('home-pet') && $('home-pet').style.display !== 'none') ? $('hp-stage') : $('bottle')), 260); // 喂食：一颗飞向宠物
      toast('摘到 ' + stars + ' 颗星！⭐' + (mult === 2 ? '（独立完成 ×2）' : '') + ' · 宠物币 +' + stars + ' 🪙');
      // 宠物反应：破壳 / 升级 / 普通喂食
      const petNow = Store.petState();
      const ap = Store.activePet(petNow);
      if (ap) {
        petCelebrate(ap0, 900);
      }
    } else {
      Sound.play('deduct');
      toast('− ' + Math.abs(stars) + ' ⭐');
    }
    const bc = document.querySelector('.bottle-count');
    bc.classList.remove('bump'); void bc.offsetWidth; bc.classList.add('bump');
    renderChild();
    const avail = Store.availableStars();
    if (Store.getWishes().some(w => w.cost <= avail)) setTimeout(() => Sound.play('canRedeem'), 450);
  }

  function undoFlow(taskId) {
    if (!confirm('撤销这次打卡吗？（星星会退回瓶子）')) return false;
    const ok = Store.undoCheckin(taskId);
    if (ok === false) { alert('这颗星已经兑换掉啦，不能撤销哦'); return false; }
    Sound.play('star');
    toast('已撤销 ↩');
    renderChild();
    return true;
  }

  // ---------- 倒计时 ----------
  let runningTimer = null; // { tid, endTs }
  try { runningTimer = JSON.parse(localStorage.getItem('sg_timer') || 'null'); } catch (e) {}

  function fmtRemain(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function isAutoTimer(t) { return t.category === 'special' || t.category === 'holiday'; }
  function fmtRemainLong(ms) {
    const sec = Math.floor(ms / 1000);
    if (sec >= 86400) {
      const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600);
      return d + ' 天' + (h ? ' ' + h + ' 小时' : '');
    }
    if (sec >= 3600) {
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
      return h + ' 小时' + (m ? ' ' + m + ' 分' : '');
    }
    return fmtRemain(ms);
  }
  function unitLabel(u) {
    return { min: '分钟', hour: '小时', day: '天', week: '周', month: '个月' }[u] || '分钟';
  }
  function timerHtmlFor(t) {
    if (isAutoTimer(t)) {
      const endTs = (t.countdownStart || Date.now()) + t.durationMin * 60000;
      const remain = endTs - Date.now();
      return remain <= 0 ? '⏰ 时间到！' : ('⏳ 还有 ' + fmtRemainLong(remain));
    }
    if (runningTimer && runningTimer.tid === t.id) {
      const remain = runningTimer.endTs - Date.now();
      return remain <= 0 ? '⏰ 时间到！' : ('⏳ ' + fmtRemain(remain));
    }
    return '▶ 开始 · ' + t.durationMin + ' 分钟';
  }
  function toggleTimer(t, el) {
    if (runningTimer && runningTimer.tid === t.id) {
      if (!confirm('结束这个倒计时吗？')) return;
      runningTimer = null;
      try { localStorage.removeItem('sg_timer'); } catch (e) {}
      el.innerHTML = '▶ 开始 · ' + t.durationMin + ' 分钟';
      return;
    }
    runningTimer = { tid: t.id, endTs: Date.now() + t.durationMin * 60000 };
    try { localStorage.setItem('sg_timer', JSON.stringify(runningTimer)); } catch (e) {}
    el.innerHTML = '⏳ ' + fmtRemain(runningTimer.endTs - Date.now());
    Sound.play('star');
  }
  const autoPlayed = {};
  setInterval(() => {
    // 手动倒计时（日常任务）
    if (runningTimer) {
      const el = document.querySelector('[data-timer="' + runningTimer.tid + '"]');
      if (el) {
        const remain = runningTimer.endTs - Date.now();
        if (remain <= 0) {
          el.innerHTML = '⏰ 时间到！';
          runningTimer = null;
          try { localStorage.removeItem('sg_timer'); } catch (e) {}
          Sound.play('celebrate');
          toast('⏰ 时间到，完成打卡吧！');
        } else {
          el.innerHTML = '⏳ ' + fmtRemain(remain);
        }
      }
    }
    // 自动倒计时（专项 / 假期任务，保存后自动开始）
    Store.getTasks().filter(t => t.active && t.showTimer && t.durationMin > 0 && isAutoTimer(t)).forEach(t => {
      const el = document.querySelector('[data-timer="' + t.id + '"]');
      if (!el) return;
      const endTs = (t.countdownStart || Date.now()) + t.durationMin * 60000;
      const remain = endTs - Date.now();
      if (remain <= 0) {
        el.innerHTML = '⏰ 时间到！';
        if (!autoPlayed[t.id]) { autoPlayed[t.id] = true; Sound.play('celebrate'); toast('⏰ ' + t.name + ' 时间到！'); }
      } else {
        el.innerHTML = '⏳ 还有 ' + fmtRemainLong(remain);
      }
    });
  }, 1000);

  // ---------- 房屋热区：已废弃图片热区方案，改用固定角标按钮（btn-wish / btn-deduct） ----------

  // ---------- 改名字 ----------
  function nameForm() {
    openModal(
      '<h2>✏️ 宝贝的名字</h2>' +
      '<div class="field"><label>写上孩子的名字或小名（最多 8 个字）</label><input id="f-cname" maxlength="8" value="' + Store.getChildName() + '"></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="f-cancel">取消</button>' +
      '<button class="btn-save" id="f-save">保存</button></div>'
    );
    $('f-cancel').onclick = closeModal;
    $('f-save').onclick = () => {
      const n = $('f-cname').value.trim();
      if (!n) { alert('请填写名字'); return; }
      Store.setChildName(n);
      closeModal(); renderChild();
      toast('你好呀，' + n + '！🌟');
    };
  }

  // ---------- 心愿屋 / 扣分小屋（全屏平铺） ----------
  function openSpread(kind) {
    Sound.unlock();
    const body = $('spread-body');
    const avail = Store.availableStars();
    if (kind === 'wish') {
      const wishes = Store.getWishes();
      body.innerHTML = '<h2 class="spread-title">🏠 心愿屋</h2>' +
        '<p class="spread-sub">瓶子里有 ' + avail + ' ⭐ · 点心愿就可以兑换</p>' +
        '<div class="spread-grid">' + wishes.map(w => {
          const ok = avail >= w.cost;
          return '<div class="spread-card' + (ok ? '' : ' locked') + '" data-wid="' + w.id + '">' +
            '<div class="sc-emoji">' + tileSpan(iconCat(window.WISH_ICONS, w.icon), iconEmoji(window.WISH_ICONS, w.icon)) + '</div>' +
            '<div class="sc-name">' + w.name + '</div>' +
            '<div class="sc-sub">' + w.cost + ' ⭐' + (ok ? '' : ' · 还差 ' + (w.cost - avail)) + '</div></div>';
        }).join('') + '</div>' +
        (wishes.length ? '' : '<p class="spread-empty">心愿屋里还空着，让爸爸妈妈去添加心愿吧 🎈</p>');
      body.querySelectorAll('[data-wid]').forEach(c => c.onclick = () => {
        const r = Store.createRedemption(c.getAttribute('data-wid'));
        if (!r) { toast('星星还不够哦'); return; }
        Sound.play('redeem');
        renderBottle();
        openModal(
          '<h2>🎉 摘星成功！</h2>' +
          '<p class="m-wish-name">' + iconEmoji(window.WISH_ICONS, r.wishIcon) + ' <b>' + r.wishName + '</b><br>' +
          '<span class="m-note">已从瓶子里取出 ' + r.cost + ' ⭐</span></p>' +
          '<p class="m-note">把下面的核销码给爸爸妈妈：</p>' +
          '<div class="redeem-code">' + r.code + '</div>' +
          '<p class="m-note">爸爸/妈妈在「核销台」点确认，就能兑现啦～</p>' +
          '<div class="modal-actions"><button class="btn-save" id="m-ok">知道啦</button></div>'
        );
        $('m-ok').onclick = () => { closeModal(); openSpread('wish'); };
      });
    } else {
      const deducts = Store.getTasks().filter(x => x.active && x.stars < 0);
      const doneIds = Store.doneTaskIds();
      body.innerHTML = '<h2 class="spread-title">🏠 小屋子</h2>' +
        '<p class="spread-sub">&nbsp;</p>' +
        '<div class="spread-grid">' + deducts.map(t => {
          const done = doneIds.indexOf(t.id) >= 0;
          return '<div class="spread-card deduct' + (done ? ' done' : '') + '" data-tid="' + t.id + '">' +
            '<div class="sc-emoji">' + tileSpan(iconCat(window.TASK_ICONS, t.icon), iconEmoji(window.TASK_ICONS, t.icon)) + '</div>' +
            '<div class="sc-name">' + t.name + '</div>' +
            '<div class="sc-sub">−' + Math.abs(t.stars) + ' ⭐' + (done ? ' · 已记录' : '') + '</div></div>';
        }).join('') + '</div>' +
        (deducts.length ? '' : '<p class="spread-empty">屋子里空空的 🎈</p>');
      body.querySelectorAll('[data-tid]').forEach(c => c.onclick = () => {
        const id = c.getAttribute('data-tid');
        if (doneIds.indexOf(id) >= 0) { toast('今天已经记录过啦'); return; }
        closeSpread();
        checkinFlow(id, null);
      });
    }
    $('spread').classList.remove('hidden');
  }
  function closeSpread() { $('spread').classList.add('hidden'); }

  // ---------- 家长端 ----------
  function switchTab(name) {
    document.querySelectorAll('.ptab').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === name));
    ['tasks', 'wishes', 'redeem', 'report', 'sync', 'pet'].forEach(n => {
      $('tab-' + n).classList.toggle('hidden', n !== name);
    });
    if (name === 'tasks') renderParentTasks();
    if (name === 'wishes') renderParentWishes();
    if (name === 'redeem') renderParentRedeem();
    if (name === 'report') renderParentReport();
    if (name === 'sync') renderParentSync();
    if (name === 'pet') renderParentPet();
  }

  // ---------- 家长端 · 宠物与对手设置 ----------
  function renderParentPet() {
    const pet = Store.petState();
    const ap = Store.activePet(pet);
    const r = pet.rival;
    const todayTarget = Store.rivalInfo();
    const box = $('parent-pet');
    box.innerHTML =
      '<div class="report-card"><h3>🐾 宠物概况</h3>' +
      '<div class="sub">出战：' + (ap ? petVisual(ap) + ' ' + esc(ap.name) + (ap.hatched ? ' · Lv.' + Store.petLevelInfo(ap.exp).level + ' · ⚔️ ' + Store.petPower(ap) : ' · 孵化中 ' + (ap.hatchEnergy || 0) + '/' + Store.petHatchNeed(ap)) : '未领养') +
      ' · 图鉴 ' + pet.pets.length + ' 只 · 宠物币 ' + (pet.coins || 0) + ' 🪙</div>' +
      '<div class="sub">孩子点右下角 🐾 按钮进入「宠物小岛」（图鉴 / 比拼 / 衣橱 / 商店 / 领养）；PK 对战只在小岛里展示，不出现在首页。</div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px"><input id="pet-homevis" type="checkbox" style="width:auto" ' + (pet.homePetVisible !== false ? 'checked' : '') + '> 在孩子首页显示宠物伙伴（取消勾选即隐藏，孩子仍可从 🐾 按钮进入小岛）</label></div>' +
      '<div class="field"><label>每日互动门槛：孩子当天打卡 + 加星满 <input id="pet-minstars" type="number" min="0" max="50" style="width:64px" value="' + (pet.minStars == null ? 3 : pet.minStars) + '"> 颗星后，宠物才出来互动（0 = 关闭；打扫便便不受门槛限制）</label></div>' +
      '<div class="field"><label>🧪 宠物币调试发放（当前 ' + (pet.coins || 0) + ' 🪙）</label>' +
      '<div class="day-chips">' +
      [50, 100, 500, 2000].map(v => '<button type="button" data-coin="+' + v + '">+' + v + '</button>').join('') +
      '<input id="pet-coin-n" type="number" style="width:80px" placeholder="数量" min="-99999" max="99999">' +
      '<button type="button" id="pet-coin-go">发放/扣除</button>' +
      '<button type="button" id="pet-coin-zero">清零</button></div>' +
      '<p class="m-note">测试用：输入负数即扣除。发放后孩子的商店/领养立即可用。</p></div></div>' +
      '<div class="report-card"><h3>🤖 虚拟对手设置</h3>' +
      '<div class="field"><label>对手名字</label><input id="rv-name" maxlength="6" value="' + esc(r.name) + '"></div>' +
      '<div class="field"><label>对手形象</label><div class="day-chips" id="rv-avatar">' +
      ['🐰', '🐢', '🦊', '🐼', '🐸'].map(a => '<button type="button" class="' + (r.avatar === a ? 'sel' : '') + '" data-av="' + a + '">' + a + '</button>').join('') + '</div></div>' +
      '<div class="field"><label>对手强度（每日自动完成的任务数基准）</label><div class="day-chips" id="rv-base">' +
      [{ v: 3, t: '🍼 温和 · 3' }, { v: 5, t: '⚖️ 均势 · 5' }, { v: 7, t: '🔥 好胜 · 7' }].map(o =>
        '<button type="button" class="' + ((r.base || 5) === o.v ? 'sel' : '') + '" data-bv="' + o.v + '">' + o.t + '</button>').join('') + '</div></div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px"><input id="rv-dyn" type="checkbox" style="width:auto" ' + (r.dynamicOn ? 'checked' : '') + '> 动态难度（按孩子近 7 天表现自动放水 / 施压，推荐开启）</label></div>' +
      '<div class="sub">对手当前：Lv.' + todayTarget.level + ' · ⚔️ ' + todayTarget.power + ' · 累计进度 ' + Math.round(r.progress || 0) + ' 星</div>' +
      '<div class="modal-actions" style="margin-top:10px">' +
      '<button class="btn-cancel" id="rv-reset">🔄 换一个对手（进度清零）</button>' +
      '<button class="btn-save" id="rv-save">保存设置</button></div></div>';
    let avatar = r.avatar, base = r.base || 5;
    const hv = $('pet-homevis');
    if (hv) hv.onchange = (e) => {
      const ps = Store.petState();
      ps.homePetVisible = e.target.checked;
      Store.savePet(ps);
      toast(e.target.checked ? '首页将显示宠物陪伴条 🐾' : '首页宠物已隐藏（孩子仍可从 🐾 按钮进入小岛）');
      renderPetChip();
    };
    const ms = $('pet-minstars');
    if (ms) ms.onchange = (e) => {
      const v = Store.setMinStars(e.target.value);
      e.target.value = v;
      toast(v > 0 ? '每日门槛已设为 ' + v + ' 颗星 ⭐' : '互动门槛已关闭');
      renderPetChip();
    };
    // 宠物币调试发放
    box.querySelectorAll('[data-coin]').forEach(b => b.onclick = () => {
      const nc = Store.grantCoins(parseInt(b.getAttribute('data-coin'), 10));
      toast('已发放，宠物币现在 ' + nc + ' 🪙');
      Sound.play('star');
      renderParentPet(); renderPetChip();
    });
    $('pet-coin-go').onclick = () => {
      const v = Math.round(Number($('pet-coin-n').value));
      if (!v) { toast('请先输入数量（负数为扣除）'); return; }
      const nc = Store.grantCoins(v);
      $('pet-coin-n').value = '';
      toast((v > 0 ? '已发放 ' + v : '已扣除 ' + (-v)) + '，宠物币现在 ' + nc + ' 🪙');
      Sound.play('star');
      renderParentPet(); renderPetChip();
    };
    $('pet-coin-zero').onclick = () => {
      if (!confirm('宠物币清零？')) return;
      const nc = Store.grantCoins(-999999);
      toast('宠物币已清零（' + nc + ' 🪙）');
      renderParentPet(); renderPetChip();
    };
    box.querySelectorAll('[data-av]').forEach(b => b.onclick = () => {
      avatar = b.getAttribute('data-av');
      box.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('sel', x === b));
    });
    box.querySelectorAll('[data-bv]').forEach(b => b.onclick = () => {
      base = parseInt(b.getAttribute('data-bv'), 10);
      box.querySelectorAll('[data-bv]').forEach(x => x.classList.toggle('sel', x === b));
    });
    $('rv-save').onclick = () => {
      Store.updateRival({ name: $('rv-name').value.trim() || r.name, avatar, base, dynamicOn: $('rv-dyn').checked });
      toast('对手设置已保存 ✅');
      renderParentPet(); renderPetChip();
    };
    $('rv-reset').onclick = () => {
      if (!confirm('换一个对手：进度清零、重新随机成长节奏。确定吗？')) return;
      Store.resetRival();
      toast('新对手已就位 🎴');
      renderParentPet(); renderPetChip();
    };
  }

  function renderParentTasks() {
    const tasks = Store.getTasks();
    const box = $('parent-tasks');
    box.innerHTML = tasks.map(t => {
      const tm = fmtTime(t) ? ' · 🕐 ' + fmtTime(t) : '';
      const catTxt = t.category === 'special' ? ' · 🎯专项' : (t.category === 'holiday' ? ' · 🏖️假期' : '');
      const periodTxt = (t.from || t.to) ? ' · ⛳ ' + (t.from || '…') + ' ~ ' + (t.to || '…') : '';
      const durTxt = t.durationMin ? ' · ⏳' + (t.durationUnit === 'min' ? t.durationMin + '分' : Math.round(t.durationMin / ({ hour: 60, day: 1440, week: 10080, month: 43200 }[t.durationUnit] || 1)) + unitLabel(t.durationUnit)) + (t.showTimer ? '(孩子可见)' : '') : '';
      return '<div class="manage-item">' +
        '<div class="mi-emoji">' + tileSpan(iconCat(window.TASK_ICONS, t.icon), iconEmoji(window.TASK_ICONS, t.icon)) + '</div>' +
        '<div class="mi-body"><div class="mi-name">' + t.name + '</div>' +
        '<div class="mi-sub">' + (t.stars < 0 ? '➖ 扣 ' + Math.abs(t.stars) : '+ ' + t.stars) + ' ⭐' + tm + catTxt + periodTxt + durTxt + (t.active ? '' : ' · 已停用') + '</div></div>' +
        '<div class="mi-actions">' +
        (t.px != null ? '<button class="mini-btn edit" data-reset="' + t.id + '">复位</button>' : '') +
        '<button class="mini-btn edit" data-edit="' + t.id + '">改</button>' +
        '<button class="mini-btn del" data-del="' + t.id + '">删</button></div></div>';
    }).join('');
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => taskForm(b.getAttribute('data-edit')));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      if (confirm('确定删除这个任务？')) { Store.deleteTask(b.getAttribute('data-del')); renderParentTasks(); renderChild(); }
    });
    box.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => {
      Store.updateTask(b.getAttribute('data-reset'), { px: null, py: null });
      renderParentTasks(); renderChild();
      toast('已恢复自动排列');
    });
  }

  function taskForm(id) {
    const isEdit = !!id;
    const t = isEdit ? Store.getTasks().find(x => x.id === id) : null;
    let icon = t ? t.icon : window.TASK_ICONS[0].key;
    let days = t ? t.days.slice() : [1, 2, 3, 4, 5, 6];
    let sign = t && t.stars < 0 ? -1 : 1;
    const absStars = t ? Math.abs(t.stars) : 1;
    const list = window.TASK_ICONS.map(i => Object.assign({}, i, { sel: i.key === icon }));
    openModal(
      '<h2>' + (isEdit ? '修改任务' : '新增任务') + '</h2>' +
      '<div class="field"><label>任务名称</label><input id="f-name" value="' + (t ? t.name : '') + '" placeholder="例如：计算作业"></div>' +
      '<div class="field"><label>任务类型</label><div class="day-chips" id="f-type">' +
      '<button type="button" class="' + (sign === 1 ? 'sel' : '') + '" data-tp="1">⭐ 得星任务</button>' +
      '<button type="button" class="' + (sign === -1 ? 'sel' : '') + '" data-tp="-1">➖ 扣星任务</button></div></div>' +
      '<div class="field"><label>选个图案（' + window.TASK_ICONS.length + ' 个可选，扣分任务看「行为习惯」类）</label><div id="f-icons">' + iconGridHTML(list) + '</div></div>' +
      '<div class="field"><label id="f-stars-label">每次得几颗星</label><input id="f-stars" type="number" min="1" max="20" value="' + absStars + '"></div>' +
      '<div class="field"><label>任务时间（几点到几点）</label>' +
      '<div class="time-row"><input id="f-start" type="time" value="' + (t && t.start ? t.start : '') + '"><span>至</span><input id="f-end" type="time" value="' + (t && t.end ? t.end : '') + '"></div></div>' +
      '<div class="field"><label>任务大类</label><div class="day-chips" id="f-cat">' +
      ['daily|🏠 日常任务', 'special|🎯 专项任务', 'holiday|🏖️ 假期任务'].map(s => {
        const p = s.split('|');
        const cur = t ? (t.category || 'daily') : 'daily';
        return '<button type="button" class="' + (cur === p[0] ? 'sel' : '') + '" data-cat="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>生效日期段（专项 / 假期任务用，可留空）</label>' +
      '<div class="time-row"><input id="f-from" type="date" value="' + (t && t.from ? t.from : '') + '"><span>至</span><input id="f-to" type="date" value="' + (t && t.to ? t.to : '') + '"></div></div>' +
      '<div class="field"><label>倒计时（留空或 0 = 不需要；专项/假期任务保存后自动开始倒数）</label>' +
      '<div class="time-row"><input id="f-dur" type="number" min="0" value="' + (t && t.durationMin ? (t.durationUnit === 'min' ? t.durationMin : Math.round(t.durationMin / ({ hour: 60, day: 1440, week: 10080, month: 43200 }[t.durationUnit] || 1))) : '') + '">' +
      '<div class="day-chips" id="f-dunit">' +
      ['min|分钟', 'hour|小时', 'day|天', 'week|周', 'month|月'].map(u => {
        const p = u.split('|');
        const cur = t && t.durationUnit ? t.durationUnit : 'min';
        return '<button type="button" class="' + (cur === p[0] ? 'sel' : '') + '" data-du="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div></div></div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px"><input id="f-showtimer" type="checkbox" style="width:auto" ' + (t && t.showTimer ? 'checked' : '') + '> 在孩子端显示这个倒计时</label></div>' +
      '<div class="field"><label>哪几天要做（可多选）</label><div class="day-chips" id="f-days">' +
      WD.map((w, i) => '<button type="button" class="' + (days.indexOf(i + 1) >= 0 ? 'sel' : '') + '" data-dy="' + (i + 1) + '">' + w + '</button>').join('') +
      '</div></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="f-cancel">取消</button>' +
      '<button class="btn-save" id="f-save">保存</button></div>'
    );
    $('f-cancel').onclick = closeModal;
    $('f-type').querySelectorAll('button').forEach(b => b.onclick = () => {
      sign = parseInt(b.getAttribute('data-tp'), 10);
      $('f-type').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
      $('f-stars-label').textContent = sign === 1 ? '每次得几颗星' : '每次扣几颗星';
    });
    let category = t ? (t.category || 'daily') : 'daily';
    $('f-cat').querySelectorAll('button').forEach(b => b.onclick = () => {
      category = b.getAttribute('data-cat');
      $('f-cat').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    $('f-icons').querySelectorAll('button').forEach(b => b.onclick = () => {
      icon = b.getAttribute('data-ic');
      $('f-icons').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    let durUnit = t && t.durationUnit ? t.durationUnit : 'min';
    $('f-dunit').querySelectorAll('button').forEach(b => b.onclick = () => {
      durUnit = b.getAttribute('data-du');
      $('f-dunit').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    $('f-days').querySelectorAll('button').forEach(b => b.onclick = () => {
      const d = parseInt(b.getAttribute('data-dy'), 10);
      const i = days.indexOf(d);
      if (i >= 0) days.splice(i, 1); else days.push(d);
      b.classList.toggle('sel');
    });
    $('f-save').onclick = () => {
      const name = $('f-name').value.trim();
      if (!name) { alert('请填写任务名称'); return; }
      const data = {
        name, icon,
        stars: sign * Math.max(1, parseInt($('f-stars').value, 10) || 1),
        start: $('f-start').value || '',
        end: $('f-end').value || '',
        category,
        from: $('f-from').value || '',
        to: $('f-to').value || '',
        durationMin: Math.round(Math.max(0, parseInt($('f-dur').value, 10) || 0) * ({ min: 1, hour: 60, day: 1440, week: 10080, month: 43200 }[durUnit] || 1)),
        durationUnit: durUnit,
        countdownStart: (t && t.durationMin && t.durationMin === Math.round(Math.max(0, parseInt($('f-dur').value, 10) || 0) * ({ min: 1, hour: 60, day: 1440, week: 10080, month: 43200 }[durUnit] || 1)) && t.countdownStart) ? t.countdownStart : Date.now(),
        showTimer: $('f-showtimer').checked,
        days: days.slice(), active: true,
      };
      if (isEdit) Store.updateTask(id, data); else Store.addTask(data);
      closeModal(); renderParentTasks(); renderChild();
    };
  }

  function renderParentWishes() {
    const wishes = Store.getWishes();
    const box = $('parent-wishes');
    box.innerHTML = wishes.map(w =>
      '<div class="manage-item"><div class="mi-emoji">' + tileSpan(iconCat(window.WISH_ICONS, w.icon), iconEmoji(window.WISH_ICONS, w.icon)) + '</div>' +
      '<div class="mi-body"><div class="mi-name">' + w.name + '</div>' +
      '<div class="mi-sub">需要 ' + w.cost + ' ⭐</div></div>' +
      '<div class="mi-actions"><button class="mini-btn edit" data-edit="' + w.id + '">改</button>' +
      '<button class="mini-btn del" data-del="' + w.id + '">删</button></div></div>').join('');
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => wishForm(b.getAttribute('data-edit')));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      if (confirm('确定删除这个心愿？')) { Store.deleteWish(b.getAttribute('data-del')); renderParentWishes(); }
    });
  }

  function wishForm(id) {
    const isEdit = !!id;
    const w = isEdit ? Store.getWishes().find(x => x.id === id) : null;
    let icon = w ? w.icon : window.WISH_ICONS[0].key;
    const list = window.WISH_ICONS.map(i => Object.assign({}, i, { sel: i.key === icon }));
    openModal(
      '<h2>' + (isEdit ? '修改心愿' : '新增心愿') + '</h2>' +
      '<div class="field"><label>心愿名称</label><input id="f-name" value="' + (w ? w.name : '') + '" placeholder="例如：去公园"></div>' +
      '<div class="field"><label>选个图案（' + window.WISH_ICONS.length + ' 个可选）</label><div id="f-icons">' + iconGridHTML(list) + '</div></div>' +
      '<div class="field"><label>需要几颗星</label><input id="f-cost" type="number" min="1" max="999" value="' + (w ? w.cost : 10) + '"></div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="f-cancel">取消</button>' +
      '<button class="btn-save" id="f-save">保存</button></div>'
    );
    $('f-cancel').onclick = closeModal;
    $('f-icons').querySelectorAll('button').forEach(b => b.onclick = () => {
      icon = b.getAttribute('data-ic');
      $('f-icons').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    $('f-save').onclick = () => {
      const name = $('f-name').value.trim();
      if (!name) { alert('请填写心愿名称'); return; }
      const data = { name, icon, cost: Math.max(1, parseInt($('f-cost').value, 10) || 1) };
      if (isEdit) Store.updateWish(id, data); else Store.addWish(data);
      closeModal(); renderParentWishes();
    };
  }

  function fmtDateTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    const p = n => String(n).padStart(2, '0');
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function renderParentRedeem() {
    const pend = Store.pendingRedemptions();
    const doneList = Store.allRedemptions().filter(r => r.status === 'done');
    const box = $('parent-redeem');
    let html = '<h3 class="sec-h3">⏳ 待核销（' + pend.length + '）</h3>';
    html += pend.length ? pend.map(r =>
      '<div class="manage-item"><div class="mi-emoji">' + tileSpan(iconCat(window.WISH_ICONS, r.wishIcon), iconEmoji(window.WISH_ICONS, r.wishIcon)) + '</div>' +
      '<div class="mi-body"><div class="mi-name">' + r.wishName + '</div>' +
      '<div class="mi-sub">核销码 <b class="code-txt">' + r.code + '</b> · ' + r.cost + ' ⭐ · ' + fmtDateTime(r.createdAt) + ' 兑换</div></div>' +
      '<div class="mi-actions"><button class="mini-btn ok" data-ok="' + r.id + '">已兑现</button>' +
      '<button class="mini-btn del" data-unredeem="' + r.id + '">撤销兑换</button></div></div>').join('')
      : '<p class="empty-tip">暂时没有待核销的心愿 🎈</p>';
    html += '<h3 class="sec-h3">✅ 已核销（' + doneList.length + '）</h3>';
    html += doneList.length ? doneList.map(r =>
      '<div class="manage-item done-item"><div class="mi-emoji">' + tileSpan(iconCat(window.WISH_ICONS, r.wishIcon), iconEmoji(window.WISH_ICONS, r.wishIcon)) + '</div>' +
      '<div class="mi-body"><div class="mi-name">' + r.wishName + '</div>' +
      '<div class="mi-sub">核销时间 ' + fmtDateTime(r.confirmedAt) + ' · ' + r.cost + ' ⭐</div></div>' +
      '<div class="mi-actions"><button class="mini-btn edit" data-unconfirm="' + r.id + '">撤销核销</button></div></div>').join('')
      : '<p class="empty-tip">还没有核销记录</p>';
    box.innerHTML = html;
    box.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => {
      Store.confirmRedemption(b.getAttribute('data-ok'));
      Sound.unlock(); Sound.play('celebrate'); confettiBurst();
      toast('🎉 心愿已兑现！');
      renderParentRedeem();
    });
    box.querySelectorAll('[data-unredeem]').forEach(b => b.onclick = () => {
      if (!confirm('撤销这笔兑换？星星会退回瓶子里。')) return;
      Store.deleteRedemption(b.getAttribute('data-unredeem'));
      toast('已撤销兑换，星星退回 ⭐');
      renderParentRedeem();
    });
    box.querySelectorAll('[data-unconfirm]').forEach(b => b.onclick = () => {
      if (!confirm('撤销核销？该心愿会回到待核销列表。')) return;
      Store.unconfirmRedemption(b.getAttribute('data-unconfirm'));
      toast('已撤销核销 ↩');
      renderParentRedeem();
    });
  }

  // ---------- 报表（日 / 月 / 年） ----------
  let rpMode = 'day';
  let rpKey = Store.dateStr();

  function rpDefaultKey() {
    const d = new Date();
    if (rpMode === 'day') return Store.dateStr(d);
    if (rpMode === 'month') return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    return String(d.getFullYear());
  }
  function rpShift(delta) {
    if (rpMode === 'day') {
      const d = new Date(rpKey + 'T00:00:00'); d.setDate(d.getDate() + delta);
      rpKey = Store.dateStr(d);
    } else if (rpMode === 'month') {
      const p = rpKey.split('-').map(Number);
      const d = new Date(p[0], p[1] - 1 + delta, 1);
      rpKey = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    } else {
      rpKey = String(parseInt(rpKey, 10) + delta);
    }
  }

  function renderParentReport() {
    const r = Store.reportStats(rpMode, rpKey);
    const label = rpMode === 'day' ? rpKey : (rpMode === 'month' ? rpKey.replace('-', '年') + '月' : rpKey + '年');
    const inputType = rpMode === 'day' ? 'date' : (rpMode === 'month' ? 'month' : 'number');
    $('parent-report').innerHTML =
      '<div class="rp-controls">' +
      ['day|日', 'month|月', 'year|年'].map(s => {
        const m = s.split('|');
        return '<button class="rp-chip' + (rpMode === m[0] ? ' on' : '') + '" data-rm="' + m[0] + '">' + m[1] + '</button>';
      }).join('') +
      '<button class="rp-nav" id="rp-prev">‹</button>' +
      '<input id="rp-input" class="rp-input" type="' + inputType + '" value="' + rpKey + '"' + (rpMode === 'year' ? ' min="2020" max="2100"' : '') + '>' +
      '<button class="rp-nav" id="rp-next">›</button>' +
      '</div>' +
      '<div class="report-card"><h3>📅 ' + label + ' 完成情况</h3><div class="report-big">' + r.rate + '%</div>' +
      '<div class="sub">完成 ' + r.done + ' / 应完成 ' + r.should + ' 天次</div></div>' +
      '<div class="report-card"><h3>⭐ 摘星</h3><div class="report-big">' + r.earned + ' ⭐</div></div>' +
      '<div class="report-card"><h3>🎁 兑换</h3><div class="report-big">' + r.redeemed + ' 次</div>' +
      '<div class="sub">用掉 ' + r.spent + ' ⭐</div></div>' +
      '<div class="report-card"><h3>📋 分任务完成情况（' + label + '）</h3><div class="ts-list">' +
      Store.taskStats(rpMode, rpKey).map(s => {
        const pct = s.should ? Math.round(s.done / s.should * 100) : 0;
        return '<div class="ts-row"><span class="ts-emoji">' + iconEmoji(window.TASK_ICONS, s.icon) + '</span>' +
          '<span class="ts-name">' + s.name + '</span>' +
          '<span class="ts-bar"><i style="width:' + pct + '%"></i></span>' +
          '<span class="ts-num">' + s.done + '/' + s.should + '</span></div>';
      }).join('') + '</div></div>';
    $('parent-report').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      rpMode = b.getAttribute('data-rm'); rpKey = rpDefaultKey(); renderParentReport();
    });
    $('rp-prev').onclick = () => { rpShift(-1); renderParentReport(); };
    $('rp-next').onclick = () => { rpShift(1); renderParentReport(); };
    $('rp-input').onchange = () => {
      const v = $('rp-input').value;
      if (rpMode === 'year') { rpKey = String(parseInt(v, 10) || rpKey); }
      else if (v) rpKey = v;
      renderParentReport();
    };
  }

  // ---------- 孩子端任务日历 ----------
  let calY, calM, calSel; // calM: 0-based

  function openCalendar() {
    const now = new Date();
    calY = now.getFullYear(); calM = now.getMonth(); calSel = Store.dateStr(now);
    renderCalendar();
  }
  function shiftCal(delta) {
    const d = new Date(calY, calM + delta, 1);
    calY = d.getFullYear(); calM = d.getMonth();
    renderCalendar();
  }
  function renderCalendar() {
    const first = new Date(calY, calM, 1);
    const days = new Date(calY, calM + 1, 0).getDate();
    const firstWd = (first.getDay() + 6) % 7; // 周一=0
    const today = Store.dateStr();
    let grid = ['一', '二', '三', '四', '五', '六', '日'].map(w => '<div class="cal-dow">' + w + '</div>').join('');
    for (let i = 0; i < firstWd; i++) grid += '<div class="cal-day empty"></div>';
    for (let d = 1; d <= days; d++) {
      const ds = calY + '-' + String(calM + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const has = Store.tasksForDate(ds).length > 0;
      const cls = 'cal-day' + (has ? ' has-task' : '') + (ds === today ? ' today' : '') + (ds === calSel ? ' sel' : '');
      grid += '<button class="' + cls + '" data-cal="' + ds + '">' + d + '</button>';
    }
    const tasks = Store.tasksForDate(calSel).filter(t => t.stars >= 0); // 日历不显示扣分任务
    const doneIds = Store.doneTaskIds(calSel);
    let list;
    if (!tasks.length) list = '<p class="empty-tip">这一天没有安排任务 🎈</p>';
    else list = tasks.map(t => {
      const done = doneIds.indexOf(t.id) >= 0;
      const tm = fmtTime(t) ? '🕐 ' + fmtTime(t) : '';
      const isPast = calSel <= today;
      const act = done
        ? '<button class="mini-btn del" data-undone="' + t.id + '">撤销</button>'
        : (isPast ? '<button class="mini-btn ok" data-backfill="' + t.id + '">补打卡</button>' : '');
      return '<div class="cal-task' + (done ? ' done' : '') + '">' +
        '<span class="ct-emoji">' + iconEmoji(window.TASK_ICONS, t.icon) + '</span>' +
        '<span class="ct-name">' + t.name + '</span>' +
        '<span class="ct-state">' + (done ? '已完成 ✓' : ('待办' + (tm ? ' · ' + tm : ''))) + '</span>' + act + '</div>';
    }).join('');
    openModal(
      '<h2>📅 任务日历</h2>' +
      '<div class="cal-head"><button class="rp-nav" id="cal-prev">‹</button>' +
      '<b class="cal-title">' + calY + '年' + (calM + 1) + '月</b>' +
      '<button class="rp-nav" id="cal-next">›</button></div>' +
      '<div class="cal-grid">' + grid + '</div>' +
      '<h3 class="sec-h3">' + calSel.slice(5).replace('-', '月') + '日 的任务</h3>' +
      '<div class="cal-list">' + list + '</div>' +
      '<div class="modal-actions"><button class="btn-cancel" id="m-close">关闭</button></div>'
    );
    $('m-close').onclick = closeModal;
    $('cal-prev').onclick = () => shiftCal(-1);
    $('cal-next').onclick = () => shiftCal(1);
    document.querySelectorAll('[data-undone]').forEach(b => b.onclick = () => {
      undoFlow(b.getAttribute('data-undone'));
      renderCalendar();
    });
    document.querySelectorAll('[data-backfill]').forEach(b => b.onclick = () => {
      const tid = b.getAttribute('data-backfill');
      const task = Store.getTasks().find(x => x.id === tid);
      if (task && task.stars > 0 && MODE_CATS.indexOf(catOfTask(task.icon)) >= 0) {
        chooseMode(task, null, calSel); return;
      }
      const apB = Store.activePet(Store.petState());
      const stars = Store.doCheckin(tid, calSel);
      if (stars === 0) { toast('这一天已经打过卡啦'); return; }
      Sound.play('checkin');
      toast((calSel === Store.dateStr() ? '打卡成功' : '已补打卡') + '，摘到 ' + stars + ' 颗星！⭐');
      petCelebrate(apB, 700);
      renderCalendar();
    });
    document.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => {
      calSel = b.getAttribute('data-cal');
      renderCalendar();
    });
  }

  // ---------- 数据存档 / 同步 ----------
  function renderParentSync() {
    const code = Store.exportData();
    $('parent-sync').innerHTML =
      '<div class="report-card" style="border-color:rgba(232,132,168,.5)"><h3>📲 安装到手机 / 平板（推荐）</h3>' +
      '<div class="sub" style="margin-bottom:10px">装成 App 后：桌面独立图标、打开全屏、<b>断网也能打卡</b>（联网自动同步缓存）。<br>' +
      '<b>荣耀手机/平板</b>：浏览器打开本页 → 右上角菜单 →「添加到主屏幕」；若菜单里有「安装应用」可直接点。<br>' +
      '<b>iPhone/iPad</b>：Safari 打开 → 分享按钮 →「添加到主屏幕」。</div>' +
      '<button class="btn-save" id="pwa-install" style="display:none;width:100%">📲 一键安装摘星岛</button></div>' +
      '<div class="report-card"><h3>☁️ 数据存档与同步</h3>' +
      '<div class="sub" style="margin-bottom:10px">导出的内容包含全部任务、心愿、打卡和星星记录。<br>' +
      '• <b>永久存档</b>：点「下载数据文件」存到电脑/网盘；<br>' +
      '• <b>换设备同步</b>：复制下面的同步码，到另一台设备「粘贴导入」。</div>' +
      '<textarea id="sync-code" readonly>' + code + '</textarea>' +
      '<div class="modal-actions" style="margin-top:10px">' +
      '<button class="btn-cancel" id="sync-copy">📋 复制同步码</button>' +
      '<button class="btn-save" id="sync-dl">⬇️ 下载数据文件</button></div></div>' +
      '<div class="report-card"><h3>📥 导入</h3>' +
      '<div class="sub" style="margin-bottom:10px">把另一台设备导出的同步码粘贴到这里，选一种导入方式：<br>' +
      '• <b>合并导入</b>：两台设备的记录并集合并，适合日常同步；<br>' +
      '• <b>覆盖导入</b>：<u>清空本机数据，完全以导入内容为准</u>——设备出现重复任务时用这个一次清理干净。</div>' +
      '<textarea id="sync-in" placeholder="粘贴同步码或选择数据文件"></textarea>' +
      '<div class="modal-actions" style="margin-top:10px">' +
      '<button class="btn-cancel" id="sync-file-btn">📁 选择数据文件</button>' +
      '<input type="file" id="sync-file" accept=".json,application/json" style="display:none">' +
      '<button class="btn-cancel" id="sync-import">📥 合并导入</button>' +
      '<button class="btn-save" id="sync-replace" style="background:linear-gradient(120deg,#e0824a,#e05a6e)">⚠️ 覆盖导入</button></div></div>';
    const pwaBtn = document.getElementById('pwa-install');
    if (pwaBtn) pwaBtn.onclick = () => {
      const ev = window.deferredInstall;
      if (ev) { ev.prompt(); ev.userChoice.then(() => { pwaBtn.style.display = 'none'; }); }
      else toast('请用浏览器菜单里的「添加到主屏幕」安装');
    };
    $('sync-copy').onclick = () => {
      const ta = $('sync-code');
      ta.select();
      try { document.execCommand('copy'); toast('已复制，发给另一台设备即可'); } catch (e) {}
      if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(() => {});
    };
    $('sync-dl').onclick = () => {
      const blob = new Blob([code], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '摘星岛数据-' + Store.dateStr() + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
      toast('已下载，妥善保存就是永久存档 📦');
    };
    $('sync-file-btn').onclick = () => $('sync-file').click();
    $('sync-file').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => { $('sync-in').value = r.result; toast('文件已读入，点「导入」完成同步'); };
      r.readAsText(file);
    };
    const doImport = (mode) => {
      const res = Store.importData($('sync-in').value, mode);
      if (res === 'OK') {
        toast(mode === 'replace' ? '覆盖导入完成，本机数据已替换 ✅' : '导入成功，数据已合并 ✅');
        Store.seedIfEmpty();
        renderParentSync(); renderChild();
      } else { alert(res); }
    };
    $('sync-import').onclick = () => doImport('merge');
    $('sync-replace').onclick = () => {
      if (confirm('覆盖导入将清空本机全部数据，完全以导入内容替换。\n建议先「下载数据文件」留个备份。确定继续吗？')) doImport('replace');
    };
  }

  // ---------- 角色切换 ----------
  let role = 'child';
  function setRole(r) {
    role = r;
    closeModal();
    $('view-child').classList.toggle('hidden', r !== 'child');
    $('view-parent').classList.toggle('hidden', r !== 'parent');
    $('btn-role').innerHTML = r === 'child'
      ? '👧 孩子'
      : '<img class="role-ic" src="img/icon-family.png" alt=""> 家长';
    if (r === 'child') { renderChild(); setTimeout(layoutScene, 50); }
    else switchTab('tasks');
  }

  // ---------- 绑定 ----------
  function bind() {
    const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
    on('btn-role', () => setRole(role === 'child' ? 'parent' : 'child'));
    on('btn-mute', () => {
      const m = Sound.toggleMute();
      $('btn-mute').textContent = m ? '🔕' : '🔔';
    });
    on('btn-wish', () => openSpread('wish'));
    on('btn-deduct', () => openSpread('deduct'));
    on('btn-pet', openPetHouse);
    // 首页大宠物交互：点宠物摸头（点便便则扫走）/ 各互动按钮
    on('hp-stage', (e) => {
      if (e && e.target && e.target.classList && e.target.classList.contains('hp-poop')) sweepFlow(e.target);
      else patFlow();
    });
    on('hp-pat', patFlow);
    on('hp-feed', feedFlow);
    on('hp-bath', bathFlow);
    on('hp-sweep', sweepFlow);
    on('spread-close', closeSpread);
    on('btn-calendar', openCalendar);
    on('child-name', nameForm);
    on('btn-add-task', () => taskForm(null));
    on('btn-add-wish', () => wishForm(null));
    document.querySelectorAll('.ptab').forEach(b => b.onclick = () => switchTab(b.getAttribute('data-tab')));
    on('modal-mask', (e) => { if (e.target === $('modal-mask')) closeModal(); });
    window.addEventListener('resize', () => { if (role === 'child') { layoutScene(); } });
  }

  // ---------- 启动 ----------
  window.PetFX = { hatchCeremony, levelUpFx, evolveFx }; // 调试/测试钩子
  Store.seedIfEmpty();
  Store.settleRival();   // 对手逐日补结算
  Store.settlePetTick(); // 宠物状态惰性衰减
  if (Store.persistent === false) {
    setTimeout(function () { toast('预览模式：数据暂存内存，正式使用请用浏览器打开链接'); }, 800);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      Store.settleRival(); Store.settlePetTick();
      if (role === 'child') renderPetChip();
    }
  });
  bind();
  setRole('child');
 
  window.addEventListener('load', () => { setTimeout(layoutScene, 100); });
})();
