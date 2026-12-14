// 数据存储层 v2（localStorage）：任务带时间、可撤销打卡、种子贴合每周日程
window.Store = (function () {
  const P = 'sg_';
  const K = {
    tasks: P + 'tasks', checkins: P + 'checkins', wishes: P + 'wishes',
    redemptions: P + 'redemptions', settings: P + 'settings',
    seeded: P + 'seeded', seedVer: P + 'seed_ver',
  };
  const SEED_VER = 11;

  // 安全存储访问器：预览面板沙箱 / 无痕模式下 localStorage 不可用（访问即抛异常）时，
  // 自动降级为内存存储，保证界面可以正常渲染（数据不落盘）。
  let LSOK = true;
  const LS = (function () {
    try {
      const probe = P + '__probe';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    } catch (e) {
      LSOK = false;
      const mem = {};
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
        setItem: function (k, v) { mem[k] = String(v); },
        removeItem: function (k) { delete mem[k]; },
        clear: function () { for (const k in mem) delete mem[k]; }
      };
    }
  })();

  function read(key, def) {
    try { const v = LS.getItem(key); return v ? JSON.parse(v) : def; }
    catch (e) { return def; }
  }
  function write(key, val) {
    try { LS.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function dateStr(d) {
    d = d || new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  // 周一=1 ... 周六=6，周日=0（休息日）
  // 周几：周日=0，周一=1 … 周六=6（与任务 days 数组 [1..6] 对应）
  function weekdayNum(d) { d = d || new Date(); return d.getDay(); }

  // 种子任务：按《每周日程表》在家部分（周日含每日作息；同类任务合并为一项，日期在周几里勾选）
  function seedTasks() {
    const t = (name, icon, days, start, end) => ({ id: uid(), name, icon, stars: 1, days, start: start || '', end: end || '', active: true });
    const D7 = [1, 2, 3, 4, 5, 6, 7];
    return [
      t('7:20前起床', 'wake', [1, 2, 3, 4, 5], '07:20', '07:20'),
      t('英语', 'english', [2, 5, 6], '20:00', '20:30'),
      t('拼音作业', 'pinyin', [3], '20:00', '20:30'),
      t('计算作业', 'oral', [1], '20:00', '20:30'),
      t('数学计算', 'math', [4], '20:00', '20:30'),
      t('百花思维', 'thinking', [2, 5, 6], '20:45', '21:15'),
      t('舞蹈', 'dance', [6], '16:00', '17:00'),
      t('洗澡', 'bath', D7, '21:30', '21:30'),
      t('上床准备睡觉', 'sleep', D7, '22:00', '22:00'),
      t('中文阅读', 'reading', D7, '22:10', '22:10'),
    ];
  }
  function seedWishes() {
    const w = (name, icon, cost) => ({ id: uid(), name, icon, cost });
    return [
      w('冰淇淋', 'icecream', 5),
      w('去公园', 'park', 10),
      w('看动画片', 'cartoon', 12),
      w('新画笔', 'paint', 20),
      w('游乐园', 'park2', 30),
      w('去海边', 'beach', 50),
    ];
  }

  function seedIfEmpty() {
    const ver = parseInt(LS.getItem(K.seedVer) || '0', 10);
    if (!LS.getItem(K.seeded)) {
      write(K.tasks, seedTasks());
      write(K.wishes, seedWishes());
      write(K.checkins, []);
      write(K.redemptions, []);
      write(K.settings, { childName: '宝贝' });
      LS.setItem(K.seeded, '1');
      LS.setItem(K.seedVer, String(SEED_VER));
      return;
    }
    if (ver < 3) {
      // v3：按《每周日程表》重建在家任务清单；同名任务保留原 id（打卡记录衔接）
      const cur = read(K.tasks, []);
      const alias = { '思维作业 / 百花思维': '百花思维·周五' };
      const fresh = seedTasks().map(t => {
        const old = cur.find(c => c.name === t.name || c.name === alias[t.name]);
        return old ? Object.assign({}, t, { id: old.id }) : t;
      });
      write(K.tasks, fresh);
      LS.setItem(K.seedVer, '3');
    }
    if (ver < 4) {
      // v4：工作日增加「7:20前起床」（不覆盖用户已有任务）
      const cur = read(K.tasks, []);
      if (!cur.some(c => c.name === '7:20前起床' || c.name === '起床')) {
        cur.unshift({ id: uid(), name: '7:20前起床', icon: 'wake', stars: 1, days: [1, 2, 3, 4, 5], start: '07:20', end: '07:20', active: true });
        write(K.tasks, cur);
      }
      LS.setItem(K.seedVer, '4');
    }
    if (ver < 5) {
      // v5：清理测试兑换导致的负星数（清掉未核销的兑换单，星数归正）
      const rs = read(K.redemptions, []);
      const pend = rs.filter(r => r.status === 'pending');
      if (pend.length) write(K.redemptions, rs.filter(r => r.status !== 'pending'));
      LS.setItem(K.seedVer, '5');
    }
    if (ver < 6) {
      // v6：① 修正星瓶不归零——清掉指向已不存在任务的"孤儿"打卡和未核销的测试兑换单；
      //     ② 记录正式使用开始日（统计分母的起点）
      const cur = read(K.tasks, []);
      const ids = {};
      cur.forEach(t => { ids[t.id] = 1; });
      write(K.checkins, read(K.checkins, []).filter(c => ids[c.taskId]));
      write(K.redemptions, read(K.redemptions, []).filter(r => r.status !== 'pending'));
      const st = read(K.settings, { childName: '宝贝' });
      if (!st.startDate) { st.startDate = dateStr(); write(K.settings, st); }
      LS.setItem(K.seedVer, '6');
    }
    if (ver < 8) {
      // v8：①周日加入每日作息；②英语/百花思维等同类合并为一项（打卡迁移到合并后的任务）；
      //     ③不在清单内的自建任务原样保留
      const cur = read(K.tasks, []);
      const alias = {
        '英语': ['英语·周二', '英语·周五', '英语·周六'],
        '百花思维': ['百花思维·周二', '思维作业 / 百花思维', '百花思维·周六'],
      };
      const fresh = seedTasks();
      const byName = {};
      cur.forEach(c => { byName[c.name] = c; });
      const mergedIds = {};
      const next = fresh.map(t => {
        const names = [t.name].concat(alias[t.name] || []);
        let old = null;
        for (let i = 0; i < names.length; i++) { if (byName[names[i]]) { old = byName[names[i]]; break; } }
        if (old) {
          mergedIds[old.id] = t.id;
          return Object.assign({}, t, { id: old.id, px: old.px, py: old.py, stars: old.stars || t.stars });
        }
        return t;
      });
      const freshNames = {};
      fresh.forEach(t => { freshNames[t.name] = 1; (alias[t.name] || []).forEach(a => { freshNames[a] = 1; }); });
      cur.forEach(c => { if (!freshNames[c.name] && !mergedIds[c.id]) next.push(c); });
      write(K.tasks, next);
      write(K.checkins, read(K.checkins, []).map(c => mergedIds[c.taskId] ? Object.assign({}, c, { taskId: mergedIds[c.taskId] }) : c));
      LS.setItem(K.seedVer, '8');
    }
    if (ver < 9) {
      // v9：合并后的英语/百花思维补上代表时段（否则排队尾，界面看起来没按时间排）
      write(K.tasks, read(K.tasks, []).map(t => {
        if (t.name === '英语' && !t.start) return Object.assign({}, t, { start: '20:00', end: '20:30' });
        if (t.name === '百花思维' && !t.start) return Object.assign({}, t, { start: '20:45', end: '21:15' });
        return t;
      }));
      LS.setItem(K.seedVer, '9');
    }
    if (ver < 10) {
      // v10：电子宠物系统上线——为旧档惰性初始化宠物（含首只免费蛋）与虚拟对手
      petState();
      LS.setItem(K.seedVer, String(SEED_VER));
    }
    if (ver < 2) {
      // 旧数据升级：按名字补时间，不覆盖用户改过的其他字段
      const map = {
        '计算作业': ['20:00', '20:30'], '英语': ['20:00', '20:30'],
        '拼音作业': ['20:00', '20:30'], '百花思维': ['20:45', '21:15'],
        '中文阅读': ['22:10', '22:10'], '舞蹈': ['16:00', '17:00'],
        '洗澡': ['21:30', '21:30'], '上床准备睡觉': ['22:00', '22:00'],
      };
      const tasks = read(K.tasks, []).map(tk => {
        if (tk.start) return tk;
        const m = map[tk.name];
        return m ? Object.assign({}, tk, { start: m[0], end: m[1] }) : tk;
      });
      write(K.tasks, tasks);
      LS.setItem(K.seedVer, String(SEED_VER));
    }
  }

  // ---- 任务 ----
  function getTasks() { return read(K.tasks, []); }
  function addTask(tk) { const l = getTasks(); l.push(Object.assign({ id: uid(), active: true, start: '', end: '' }, tk)); write(K.tasks, l); }
  function updateTask(id, patch) {
    const l = getTasks().map(x => x.id === id ? Object.assign({}, x, patch) : x);
    write(K.tasks, l);
  }
  function deleteTask(id) { write(K.tasks, getTasks().filter(x => x.id !== id)); }

  // 任务生效日期段（专项/假期任务）：from/to 可选
  function inTaskPeriod(t, ds) {
    if (t.from && ds < t.from) return false;
    if (t.to && ds > t.to) return false;
    return true;
  }

  function todayTasks() {
    const today = dateStr();
    const wd = weekdayNum();
    // 按开始时间排序，无时间靠后
    return getTasks().filter(x => x.active && x.days.indexOf(wd) >= 0 && inTaskPeriod(x, today))
      .sort((a, b) => (a.start || '99') === (b.start || '99') ? (a.name < b.name ? -1 : 1) : ((a.start || '99') < (b.start || '99') ? -1 : 1));
  }

  // ---- 打卡 ----
  function isDoneToday(taskId, date) {
    const d = date || dateStr();
    return read(K.checkins, []).some(c => c.taskId === taskId && c.date === d);
  }
  function doneTaskIds(date) {
    const d = date || dateStr();
    return read(K.checkins, []).filter(c => c.date === d).map(c => c.taskId);
  }
  // 自由加星：当天额外完成的事（不挂在任何任务上，可单独撤销）
  function addExtraStars(n, reason, date) {
    const d = date || dateStr();
    const l = read(K.checkins, []);
    const rec = { id: uid(), taskId: 'extra-' + uid(), date: d, stars: Math.max(1, Math.min(50, n)), extra: true, reason: String(reason || '').slice(0, 30) };
    l.push(rec); write(K.checkins, l);
    grantStars(rec.stars);
    return rec.stars;
  }
  // 今日打卡明细（含实际得星与完成方式），供「已完成」撤销列表使用
  function todayCheckins() {
    const d = dateStr();
    return read(K.checkins, []).filter(c => c.date === d);
  }
  // mult：完成方式倍数（独立完成 ×2），仅对得星任务生效
  function doCheckin(taskId, date, mult) {
    const d = date || dateStr();
    const list = read(K.checkins, []);
    if (list.some(c => c.taskId === taskId && c.date === d)) return 0;
    const task = getTasks().find(x => x.id === taskId);
    let stars = task ? task.stars : 1;
    if (stars > 0 && mult) stars = stars * mult;
    list.push({ id: uid(), taskId, date: d, stars, mult: stars > 0 ? (mult || 1) : undefined });
    write(K.checkins, list);
    grantStars(stars); // 宠物币入账 + 出战宠物喂食/孵化/成长分
    return stars;
  }
  // 撤销打卡（防误点）：移除当日记录；已兑换掉的星不允许撤（否则星数会变负）
  function undoCheckin(taskId, date) {
    const d = date || dateStr();
    const target = read(K.checkins, []).find(c => c.taskId === taskId && c.date === d);
    if (!target) return false;
    if (earnedStars() - target.stars - spentStars() < 0) return false;
    write(K.checkins, read(K.checkins, []).filter(c => !(c.taskId === taskId && c.date === d)));
    revokeStars(target.stars); // 撤销同步扣回宠物币与成长分
    return true;
  }

  // ---- 心愿 ----
  function getWishes() { return read(K.wishes, []); }
  function addWish(w) { const l = getWishes(); l.push(Object.assign({ id: uid() }, w)); write(K.wishes, l); }
  function updateWish(id, patch) {
    const l = getWishes().map(x => x.id === id ? Object.assign({}, x, patch) : x);
    write(K.wishes, l);
  }
  function deleteWish(id) { write(K.wishes, getWishes().filter(x => x.id !== id)); }

  // ---- 星数 ----
  function earnedStars() { return read(K.checkins, []).reduce((s, c) => s + c.stars, 0); }
  function spentStars() { return read(K.redemptions, []).reduce((s, r) => s + r.cost, 0); }
  function availableStars() { return Math.max(0, earnedStars() - spentStars()); }

  function createRedemption(wishId) {
    const w = getWishes().find(x => x.id === wishId);
    if (!w) return null;
    if (availableStars() < w.cost) return null;
    const code = Math.random().toString(36).slice(2, 6).toUpperCase();
    const r = { id: uid(), wishId, wishName: w.name, wishIcon: w.icon, cost: w.cost, code, createdAt: Date.now(), status: 'pending' };
    const l = read(K.redemptions, []); l.push(r); write(K.redemptions, l);
    return r;
  }
  function pendingRedemptions() { return read(K.redemptions, []).filter(r => r.status === 'pending'); }
  function allRedemptions() { return read(K.redemptions, []).slice().sort((a, b) => b.createdAt - a.createdAt); }
  function confirmRedemption(id) {
    const l = read(K.redemptions, []).map(r => r.id === id ? Object.assign({}, r, { status: 'done', confirmedAt: Date.now() }) : r);
    write(K.redemptions, l);
  }
  // 撤销核销：已兑现 → 回到待核销
  function unconfirmRedemption(id) {
    const l = read(K.redemptions, []).map(r => r.id === id ? Object.assign({}, r, { status: 'pending', confirmedAt: null }) : r);
    write(K.redemptions, l);
  }
  // 撤销兑换：删除兑换单，星星退回瓶中
  function deleteRedemption(id) {
    write(K.redemptions, read(K.redemptions, []).filter(r => r.id !== id));
  }

  // 某日应做的任务（日历查询用）
  function tasksForDate(ds) {
    const wd = weekdayNum(new Date(ds + 'T00:00:00'));
    return getTasks().filter(t => t.active && t.days.indexOf(wd) >= 0 && inTaskPeriod(t, ds))
      .sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);
  }

  // ================= 电子宠物系统 =================
  // 玩法：打卡得星时同步获得宠物币（1:1）并喂食出战宠物；
  // 蛋集满孵化能量破壳（能量与星星数 1:1，特殊宠物 30/50）；成长分=破壳后星×8 升级（蛋期经验冻结，破壳从 Lv1 起）；
  // 虚拟对手按「家长可调基准 + 动态难度 + 确定性波动」每日累进，与孩子宠物比战力。
  const HATCH_NEED = 10;            // 普通宠物孵化所需能量（保留导出兼容；特殊宠物用 petHatchNeed）
  const EXP_PER_STAR = 8;           // 普通宠物 1 星 = 8 成长分（特殊宠物用 petExpPerStar）
  const ADOPT_PRICES = [0, 50, 100, 200, 300]; // 普通物种阶梯价：第1只免费，其后递增（超出一律 300）
  const LV_THRESH = [80, 200, 360, 560, 800, 1080, 1400, 1760, 2160]; // 升到 2~10 级的累计成长分（全物种共用）
  const SPECIES = {
    // 普通物种（rarity 默认 normal）
    rabbit: { emoji: '🐰', label: '小兔', img: ['img/pet/rabbit_baby.webp', 'img/pet/rabbit_juv.webp', 'img/pet/rabbit_adult.webp'] },
    cat:    { emoji: '🐱', label: '小猫', img: ['img/pet/cat_baby.webp', 'img/pet/cat_juv.webp', 'img/pet/cat_adult.webp'] },
    chick:  { emoji: '🐤', label: '小鸡', img: ['img/pet/chick_baby.webp', 'img/pet/chick_juv.webp', 'img/pet/chick_adult.webp'] },
    panda:  { emoji: '🐼', label: '熊猫', img: ['img/pet/panda_baby.webp', 'img/pet/panda_juv.webp', 'img/pet/panda_adult.webp'] },
    frog:   { emoji: '🐸', label: '小蛙', img: ['img/pet/frog_baby.webp', 'img/pet/frog_juv.webp', 'img/pet/frog_adult.webp'] },
    fox:    { emoji: '🦊', label: '小狐', img: ['img/pet/fox_baby.webp', 'img/pet/fox_juv.webp', 'img/pet/fox_adult.webp'] },
    // 稀有宠物：稍难孵（20 能量）成长稍慢（1星=7分）进化稍晚（Lv6/Lv9），战力倍率更高（v9.16 降难度）
    unicorn:{ emoji: '🦄', label: '独角兽', rarity: 'rare', hatchNeed: 20, expPerStar: 7, stageThresh: [6, 9], levelPower: 15, adoptPrice: 500,
      img: ['img/pet/unicorn_baby.webp', 'img/pet/unicorn_juv.webp', 'img/pet/unicorn_adult.webp'], egg: 'img/pet/egg_rare.webp' },
    deer:   { emoji: '🦌', label: '小鹿', rarity: 'rare', hatchNeed: 20, expPerStar: 7, stageThresh: [6, 9], levelPower: 15, adoptPrice: 500,
      img: ['img/pet/deer_baby.webp', 'img/pet/deer_juv.webp', 'img/pet/deer_adult.webp'], egg: 'img/pet/egg_rare.webp' },
    swan:   { emoji: '🦢', label: '天鹅', rarity: 'rare', hatchNeed: 20, expPerStar: 7, stageThresh: [6, 9], levelPower: 15, adoptPrice: 500,
      img: ['img/pet/swan_baby.webp', 'img/pet/swan_juv.webp', 'img/pet/swan_adult.webp'], egg: 'img/pet/egg_rare.webp' },
    // 神兽：更难孵（30 能量）成长更慢（1星=6分）进化更晚（Lv7/Lv10），战力最高（v9.16 降难度）
    dragon: { emoji: '🐉', label: '中国龙', rarity: 'mythic', hatchNeed: 30, expPerStar: 6, stageThresh: [7, 10], levelPower: 20, adoptPrice: 1200,
      img: ['img/pet/dragon_baby.webp', 'img/pet/dragon_juv.webp', 'img/pet/dragon_adult.webp'], egg: 'img/pet/egg_mythic.webp' },
    phoenix:{ emoji: '🦚', label: '凤凰', rarity: 'mythic', hatchNeed: 30, expPerStar: 6, stageThresh: [7, 10], levelPower: 20, adoptPrice: 1200,
      img: ['img/pet/phoenix_baby.webp', 'img/pet/phoenix_juv.webp', 'img/pet/phoenix_adult.webp'], egg: 'img/pet/egg_mythic.webp' },
  };
  // 稀有度平权加成：保证同星星数下特殊宠物战力不低于普通（等级落后普通一级时仅靠
  // levelPower 倍率会反低，故加固定分兜底；expPerStar 调整后已复算 10~270 星区间恒成立）
  const RARITY_POWER_FLAT = { normal: 0, rare: 15, mythic: 30 };
  // 稀有/神兽领养门槛：需已破壳宠物数量 + 固定价（普通走 ADOPT_PRICES 阶梯不受影响；v9.16 降低）
  const ADOPT_UNLOCK = { rare: { hatched: 2, price: 500 }, mythic: { hatched: 3, price: 1200 } };
  const EGG_IMG = 'img/pet/egg.webp';
  // 商店目录：kind: skin=皮肤（整套形象）| equip=装备（可多穿，战力主力）
  // img=皮肤插画；sticker=装备贴纸；pos=贴纸叠加位置（top/face/collar/side/bottom）
  const SHOP = [
    { id: 'skin_default',  kind: 'skin',  emoji: '',   name: '本命原装', price: 0,   lv: 1, power: 0 },
    { id: 'skin_squirrel', kind: 'skin',  emoji: '🐿️', name: '松鼠服',   price: 40,  lv: 2, power: 2, img: 'img/pet/skin_squirrel.webp' },
    { id: 'skin_penguin',  kind: 'skin',  emoji: '🐧', name: '企鹅装',   price: 50,  lv: 2, power: 2, img: 'img/pet/skin_penguin.webp' },
    { id: 'skin_butterfly',kind: 'skin',  emoji: '🦋', name: '蝴蝶裙',   price: 60,  lv: 3, power: 2, img: 'img/pet/skin_butterfly.webp' },
    { id: 'skin_koala',    kind: 'skin',  emoji: '🐨', name: '考拉装',   price: 60,  lv: 3, power: 2, img: 'img/pet/skin_koala.webp' },
    { id: 'skin_unicorn',  kind: 'skin',  emoji: '🦄', name: '独角兽',   price: 80,  lv: 4, power: 3, img: 'img/pet/skin_unicorn.webp' },
    { id: 'skin_dragon',   kind: 'skin',  emoji: '🐲', name: '小龙装',   price: 120, lv: 6, power: 4, img: 'img/pet/skin_dragon.webp' },
    { id: 'eq_ribbon',  kind: 'equip', emoji: '🎀', name: '粉蝴蝶结', price: 30,  lv: 2, power: 5, sticker: 'img/pet/eq_ribbon.webp', pos: 'topleft' },
    { id: 'eq_cap',     kind: 'equip', emoji: '🧢', name: '小黄帽',   price: 30,  lv: 2, power: 6, sticker: 'img/pet/eq_cap.webp', pos: 'top' },
    { id: 'eq_scarf',   kind: 'equip', emoji: '🧣', name: '暖暖围巾', price: 45,  lv: 3, power: 8, sticker: 'img/pet/eq_scarf.webp', pos: 'collar' },
    { id: 'eq_glasses', kind: 'equip', emoji: '👓', name: '星光镜',   price: 50,  lv: 3, power: 10, sticker: 'img/pet/eq_glasses.webp', pos: 'face' },
    { id: 'eq_bag',     kind: 'equip', emoji: '🎒', name: '勇者背包', price: 60,  lv: 4, power: 12, sticker: 'img/pet/eq_bag.webp', pos: 'side' },
    { id: 'eq_shield',  kind: 'equip', emoji: '🛡️', name: '勇气盾牌', price: 90,  lv: 5, power: 14, sticker: 'img/pet/eq_shield.webp', pos: 'bottom' },
    { id: 'eq_wand',    kind: 'equip', emoji: '🪄', name: '魔法杖',   price: 100, lv: 5, power: 16, sticker: 'img/pet/eq_wand.webp', pos: 'side' },
    { id: 'eq_crown',   kind: 'equip', emoji: '👑', name: '荣耀王冠', price: 120, lv: 6, power: 20, sticker: 'img/pet/eq_crown.webp', pos: 'top' },
    // 专属装备（speciesOnly：仅对应物种可买可穿；稀有/神兽专属战力远高于普通装备）
    // px：逐件精确内联定位（v9.15，百分比相对 .pet-wrap 的 1em 盒；w 宽 / top|bottom / left 左沿 / rot 旋转 / z 层级，0=藏插画身后）
    { id: 'eq_rcrystal', kind: 'equip', emoji: '💎', name: '星梦水晶', price: 180, lv: 7, power: 25, speciesOnly: 'unicorn', sticker: 'img/pet/eq_rcrystal.webp', pos: 'topleft', px: { w: 40, top: -8, left: 8, rot: -12 } },
    { id: 'eq_rcape',    kind: 'equip', emoji: '🌈', name: '虹光披风', price: 220, lv: 8, power: 30, speciesOnly: 'unicorn', sticker: 'img/pet/eq_rcape.webp', pos: 'side', px: { w: 46, top: 34, left: 56, rot: 4, z: 0 } },
    { id: 'eq_dbell',    kind: 'equip', emoji: '🔔', name: '森灵铃铛', price: 170, lv: 7, power: 25, speciesOnly: 'deer', sticker: 'img/pet/eq_dbell.webp', pos: 'collar', px: { w: 30, top: 60, left: 30 } },
    { id: 'eq_dleaf',    kind: 'equip', emoji: '🍁', name: '枫叶小帽', price: 210, lv: 8, power: 30, speciesOnly: 'deer', sticker: 'img/pet/eq_dleaf.webp', pos: 'top', px: { w: 44, top: -12, left: 26, rot: -6 } },
    { id: 'eq_sveil',    kind: 'equip', emoji: '🪶', name: '云羽轻纱', price: 180, lv: 7, power: 25, speciesOnly: 'swan', sticker: 'img/pet/eq_sveil.webp', pos: 'topleft', px: { w: 42, top: -6, left: 10, rot: -10 } },
    { id: 'eq_spearl',   kind: 'equip', emoji: '📿', name: '珍珠项链', price: 220, lv: 8, power: 30, speciesOnly: 'swan', sticker: 'img/pet/eq_spearl.webp', pos: 'collar', px: { w: 34, top: 56, left: 32 } },
    { id: 'eq_dhorn',    kind: 'equip', emoji: '⚡', name: '苍雷龙角', price: 260, lv: 9, power: 35, speciesOnly: 'dragon', sticker: 'img/pet/eq_dhorn.webp', pos: 'top', px: { w: 46, top: -16, left: 26 } },
    { id: 'eq_darmor',   kind: 'equip', emoji: '🐉', name: '龙鳞宝甲', price: 320, lv: 10, power: 45, speciesOnly: 'dragon', sticker: 'img/pet/eq_darmor.webp', pos: 'bottom', px: { w: 52, top: 40, left: 20 } },
    { id: 'eq_pwing',    kind: 'equip', emoji: '🦚', name: '涅槃羽扇', price: 260, lv: 9, power: 35, speciesOnly: 'phoenix', sticker: 'img/pet/eq_pwing.webp', pos: 'side', px: { w: 44, top: 36, left: 56, z: 0 } },
    { id: 'eq_pflame',   kind: 'equip', emoji: '🔥', name: '永燃火冠', price: 320, lv: 10, power: 45, speciesOnly: 'phoenix', sticker: 'img/pet/eq_pflame.webp', pos: 'top', px: { w: 46, top: -14, left: 26, z: 0 } },
  ];

  // 等级：返回 { level, prevAt, nextAt }（prevAt/nextAt 为当前/下一级累计成长分门槛）
  function petLevelInfo(exp) {
    exp = Math.max(0, exp || 0);
    let level = 1, prevAt = 0, nextAt = LV_THRESH[0];
    for (let k = 0; k < LV_THRESH.length; k++) {
      if (exp >= LV_THRESH[k]) { level = k + 2; prevAt = LV_THRESH[k]; nextAt = k + 1 < LV_THRESH.length ? LV_THRESH[k + 1] : LV_THRESH[LV_THRESH.length - 1] + 400; }
    }
    while (exp >= nextAt) { level++; prevAt = nextAt; nextAt += 400; }
    return { level, prevAt, nextAt };
  }
  // ---- 物种稀有度派生 helper（默认值用字面量回退，旧档普通物种行为逐字节不变） ----
  function petRarity(p) { return (p && SPECIES[p.species] && SPECIES[p.species].rarity) || 'normal'; }
  function petHatchNeed(p) { return (p && SPECIES[p.species] && SPECIES[p.species].hatchNeed) || 10; }
  function petExpPerStar(p) { return (p && SPECIES[p.species] && SPECIES[p.species].expPerStar) || 8; }
  function petStageThresh(p) { return (p && SPECIES[p.species] && SPECIES[p.species].stageThresh) || [6, 9]; }
  function petLevelPower(p) { return (p && SPECIES[p.species] && SPECIES[p.species].levelPower) || 10; }
  function petEggImg(p) { return (p && SPECIES[p.species] && SPECIES[p.species].egg) || EGG_IMG; }
  // 阶段：1 蛋 → 2 幼年(破壳) → 3 少年 → 4 成年；阈值分物种（普通 Lv6/Lv9、稀有 Lv8/Lv11、神兽 Lv9/Lv12）
  function petStage(p) {
    if (!p.hatched) return 1;
    const lv = petLevelInfo(p.exp).level;
    const th = petStageThresh(p);
    return lv >= th[1] ? 4 : (lv >= th[0] ? 3 : 2);
  }
  function petPower(p) {
    if (!p) return 0;
    if (!p.hatched) return 0;
    const lv = petLevelInfo(p.exp).level;
    // 等级分 × 物种倍率 + 稀有度平权加成（稀有+15 / 神兽+30），保证同星数不低于普通
    let pw = lv * petLevelPower(p) + (RARITY_POWER_FLAT[petRarity(p)] || 0);
    (p.equippedEquips || []).forEach(id => {
      const it = SHOP.find(s => s.id === id);
      if (it && p.equips.indexOf(id) >= 0 && petLevelInfo(p.exp).level >= it.lv) pw += it.power;
    });
    if (p.equippedSkin && p.equippedSkin !== 'skin_default') {
      const it = SHOP.find(s => s.id === p.equippedSkin);
      if (it && p.skins.indexOf(it.id) >= 0 && petLevelInfo(p.exp).level >= it.lv) pw += it.power;
    }
    return pw;
  }
  function petEmoji(p) {
    if (!p) return '🥚';
    if (!p.hatched) return '🥚';
    if (p.equippedSkin && p.equippedSkin !== 'skin_default') {
      const it = SHOP.find(s => s.id === p.equippedSkin);
      if (it && it.emoji) return it.emoji;
    }
    return (SPECIES[p.species] || SPECIES.rabbit).emoji;
  }
  // 插画路径：蛋期→物种专属蛋（普通 egg）；穿皮肤→皮肤图；否则按物种+阶段取图（st2幼年 st3少年 st4成年）
  // 插画文件缺失时由调用方回退 petEmoji
  function petImage(p) {
    if (!p || !p.hatched) return petEggImg(p);
    if (p.equippedSkin && p.equippedSkin !== 'skin_default') {
      const it = SHOP.find(s => s.id === p.equippedSkin);
      if (it && it.img) return it.img;
    }
    const sp = SPECIES[p.species] || SPECIES.rabbit;
    const idx = Math.min(2, Math.max(0, (petStage(p) || 2) - 2));
    return sp.img ? sp.img[idx] : '';
  }

  function defaultPetState(today) {
    return {
      coins: 0, activePetId: '', pets: [],
      rival: { name: '跳跳', avatar: '🦊', base: 5, dynamicOn: true, progress: 0, lastSettleDate: today, salt: uid(), hist: [] },
    };
  }
  function newEgg(name, species) {
    return { id: 'pet_' + uid(), name: String(name || '蛋蛋').slice(0, 6), species: SPECIES[species] ? species : 'rabbit',
      exp: 0, hatched: false, hatchEnergy: 0, maxStage: 1, mood: 100, hunger: 100, clean: 100, poopProgress: 0, poops: 0, lastTickAt: Date.now(),
      skins: ['skin_default'], equippedSkin: 'skin_default', equips: [], equippedEquips: [] };
  }
  // 惰性初始化：老档首次读取时自动补默认宠物（首只免费蛋）与对手
  function petState() {
    const s = read(K.settings, { childName: '宝贝' });
    if (!s.pet) {
      s.pet = defaultPetState(dateStr());
      const p = newEgg('星星', 'rabbit');
      s.pet.pets = [p]; s.pet.activePetId = p.id;
      write(K.settings, s);
    }
    if (!s.pet.rival.hist) s.pet.rival.hist = [];
    // v11 兼容：旧档宠物补清洁系统默认字段（清洁度满、无便便）
    s.pet.pets.forEach(p => {
      if (p.clean == null) p.clean = 100;
      if (p.poopProgress == null) p.poopProgress = 0;
      if (p.poops == null) p.poops = 0;
      // v9.15：蛋期经验冻结——旧档未孵化宠物可能残留经验（历史 bug 所致），读取时幂等钳零
      // （只动未孵化，已孵化 exp 不动；读时重算不写盘，与 v11 兼容块同模式，不升 SEED_VER）
      if (!p.hatched && p.exp) p.exp = 0;
    });
    if (s.pet.minStars == null) s.pet.minStars = 3; // 每日互动门槛（0=关闭）
    return s.pet;
  }
  function savePet(pet) { const s = read(K.settings, {}); s.pet = pet; write(K.settings, s); }
  function activePet(pet) { pet = pet || petState(); return pet.pets.find(p => p.id === pet.activePetId) || pet.pets[0] || null; }

  // 得星奖励结算：宠物币 1:1 + 出战宠物成长分/喂食/孵化（扣分与撤销不触发）
  function grantStars(stars) {
    if (!stars || stars <= 0) return;
    const pet = petState();
    pet.coins = (pet.coins || 0) + stars;
    const ap = activePet(pet);
    if (ap) {
      if (ap.hatched) {
        // 破壳后才涨经验：蛋期只攒孵化能量，经验恒 0（v9.15 起，破壳统一从 Lv1 开始）
        ap.exp = (ap.exp || 0) + stars * petExpPerStar(ap); // 特殊宠物成长更慢（1星=5/4分）
        const st = petStage(ap);
        if (st > ap.maxStage) ap.maxStage = st;
        ap.hunger = Math.min(100, (ap.hunger || 0) + 30);
        ap.mood = Math.min(100, (ap.mood || 0) + 15);
        ap.lastTickAt = Date.now();
      } else {
        // 孵化能量与星星数一致：几星任务就积累几点能量（特殊宠物需要 30/50 点）
        ap.hatchEnergy = Math.min(petHatchNeed(ap), (ap.hatchEnergy || 0) + stars);
        if (ap.hatchEnergy >= petHatchNeed(ap)) { ap.hatched = true; ap.exp = 0; ap.maxStage = Math.max(ap.maxStage || 1, 2); }
      }
    }
    savePet(pet);
  }
  function revokeStars(stars) {
    if (!stars || stars <= 0) return;
    const pet = petState();
    pet.coins = Math.max(0, (pet.coins || 0) - stars);
    const ap = activePet(pet);
    if (ap && ap.hatched) ap.exp = Math.max(0, (ap.exp || 0) - stars * petExpPerStar(ap)); // 近似：扣当前出战宠（蛋期经验恒 0 无需扣）
    savePet(pet);
  }

  // ---- 对手 ----
  // 对手每日目标：家长基准 base × 动态难度（孩子近7天完成率）× 追赶系数 × 确定性日波动
  function calcRivalTarget(ds) {
    const pet = petState();
    const r = pet.rival;
    const base = r.base || 5;
    let target = base;
    if (r.dynamicOn) {
      const checkins = read(K.checkins, []);
      let should = 0, done = 0, childStars = 0;
      for (let i = 1; i <= 7; i++) {
        const d = new Date(ds + 'T00:00:00'); d.setDate(d.getDate() - i);
        const s = dateStr(d);
        tasksForDate(s).forEach(t => {
          if (t.stars <= 0) return;
          should++;
          if (checkins.some(c => c.taskId === t.id && c.date === s && c.stars > 0)) done++;
        });
        checkins.forEach(c => { if (c.date === s && c.stars > 0) childStars += c.stars; });
      }
      const rate7 = should ? done / should : 0.5;
      target = base * (0.55 + 0.9 * rate7);
      const hist = r.hist || [];
      const rAvg = hist.length ? hist.reduce((s2, h) => s2 + h.got, 0) / hist.length : base * 0.7;
      const diff = childStars / 7 - rAvg;
      if (diff > 1.5) target *= 1.2;
      else if (diff > 0.5) target *= 1.08;
      else if (diff < -1.5) target *= 0.82;
      else if (diff < -0.5) target *= 0.92;
    }
    // 确定性波动：同一天结果固定，刷新/重开不跳变
    let hsh = 0; const str = ds + '|' + (r.salt || '');
    for (let i = 0; i < str.length; i++) hsh = (hsh * 31 + str.charCodeAt(i)) >>> 0;
    target = Math.round(target * (0.88 + (hsh % 25) / 100));
    return Math.max(1, Math.min(base * 2, target || 1));
  }
  // 对手结算：从上次结算日（不含）逐日补到今天，防挂机数日对手原地踏步
  function settleRival() {
    const pet = petState();
    const today = dateStr();
    if (!pet.rival.lastSettleDate) { pet.rival.lastSettleDate = today; savePet(pet); return; }
    if (pet.rival.lastSettleDate >= today) return;
    const d = new Date(pet.rival.lastSettleDate + 'T00:00:00');
    const todayD = new Date(today + 'T00:00:00');
    while (d < todayD) {
      d.setDate(d.getDate() + 1);
      const ds = dateStr(d);
      const got = calcRivalTarget(ds);
      pet.rival.progress = (pet.rival.progress || 0) + got;
      pet.rival.hist = (pet.rival.hist || []).filter(h => h.ds !== ds).concat({ ds, got }).slice(-7);
    }
    pet.rival.lastSettleDate = today;
    savePet(pet);
  }
  function rivalInfo() {
    const pet = petState();
    const r = pet.rival;
    const info = petLevelInfo((r.progress || 0) * EXP_PER_STAR);
    // 对手战力 = 等级基础 + 模拟装备（每 2 级一件 8 分），保证孩子靠打卡+合理消费可保持领先
    return { level: info.level, power: info.level * 10 + Math.floor(info.level / 2) * 8, progress: r.progress || 0, name: r.name, avatar: r.avatar };
  }

  // ---- 状态衰减（纯正向：只会难过/睡觉，不会死） ----
  function settlePetTick() {
    const pet = petState();
    let changed = false;
    const now = Date.now();
    pet.pets.forEach(p => {
      if (!p.hatched) return;
      const h = (now - (p.lastTickAt || now)) / 3600000;
      if (h > 0.05) {
        p.hunger = Math.max(0, (p.hunger || 100) - 2 * h);
        // 心情：基础衰减 + 饿肚子加速 + 脏兮兮加速
        p.mood = Math.max(0, (p.mood || 100) - 1.2 * h - (p.hunger < 30 ? 0.8 * h : 0) - ((p.clean == null ? 100 : p.clean) < 30 ? 0.5 * h : 0));
        // 清洁度：自然变脏 + 便便加速（每坨 -0.8/h）
        p.clean = Math.max(0, ((p.clean == null ? 100 : p.clean)) - (0.2 + 0.8 * (p.poops || 0)) * h);
        // 便便时间兜底：每 10 小时攒 1 进度；满 3 排一坨（最多同时 3 坨）
        if ((p.poops || 0) < 3) {
          p.poopProgress = (p.poopProgress || 0) + h / 10;
          while (p.poopProgress >= 3 && (p.poops || 0) < 3) { p.poopProgress -= 3; p.poops = (p.poops || 0) + 1; }
        }
        p.lastTickAt = now; changed = true;
      }
    });
    if (changed) savePet(pet);
  }
  function patPet() {
    const pet = petState();
    const ap = activePet(pet);
    if (!ap || !ap.hatched) return false;
    ap.mood = Math.min(100, (ap.mood || 0) + 2);
    savePet(pet);
    return true;
  }
  // 首页喂食：免费小零食（纯正向），饱食+22 心情+8
  function feedPet() {
    const pet = petState();
    const ap = activePet(pet);
    if (!ap || !ap.hatched) return false;
    ap.hunger = Math.min(100, (ap.hunger || 0) + 22);
    ap.mood = Math.min(100, (ap.mood || 0) + 8);
    // 喂得多拉得多：每次喂食攒 1 便便进度，满 3 排一坨（最多同时 3 坨）
    if ((ap.poops || 0) < 3) {
      ap.poopProgress = (ap.poopProgress || 0) + 1;
      if (ap.poopProgress >= 3) { ap.poopProgress = 0; ap.poops = (ap.poops || 0) + 1; }
    }
    ap.lastTickAt = Date.now();
    savePet(pet);
    return true;
  }
  // 洗澡：免费，清洁度 +40 心情 +8
  function bathPet() {
    const pet = petState();
    const ap = activePet(pet);
    if (!ap || !ap.hatched) return false;
    ap.clean = Math.min(100, (ap.clean == null ? 100 : ap.clean) + 40);
    ap.mood = Math.min(100, (ap.mood || 0) + 8);
    ap.lastTickAt = Date.now();
    savePet(pet);
    return true;
  }
  // 清扫：扫走一坨便便，清洁度 +12 心情 +3
  function cleanPoop() {
    const pet = petState();
    const ap = activePet(pet);
    if (!ap || !ap.hatched || !(ap.poops > 0)) return false;
    ap.poops = ap.poops - 1;
    ap.clean = Math.min(100, (ap.clean == null ? 100 : ap.clean) + 12);
    ap.mood = Math.min(100, (ap.mood || 0) + 3);
    savePet(pet);
    return true;
  }

  // ---- 每日互动门槛（打卡+加星达标才解锁宠物互动；0=关闭；只管破壳后） ----
  function petGate() {
    const pet = petState();
    const ap = activePet(pet);
    const need = Math.max(0, Math.min(50, pet.minStars == null ? 3 : pet.minStars));
    // 当天所有正向入账（打卡 + 额外加星；扣分任务为负不算）
    const today = todayCheckins().reduce((s, c) => s + (c.stars > 0 ? c.stars : 0), 0);
    const locked = !!(ap && ap.hatched) && need > 0 && today < need;
    return { locked, today, need };
  }
  function setMinStars(n) {
    const pet = petState();
    pet.minStars = Math.max(0, Math.min(50, Math.round(Number(n) || 0)));
    savePet(pet);
    return pet.minStars;
  }
  // 家长端调试：直接增减宠物币（正数发放 / 负数扣除，下限 0）
  function grantCoins(n) {
    const pet = petState();
    pet.coins = Math.max(0, (pet.coins || 0) + Math.round(Number(n) || 0));
    savePet(pet);
    return pet.coins;
  }
  // 记录当天已庆祝过解锁（防刷新重复播开门动画）
  function markUnlocked() {
    const pet = petState();
    pet.lastUnlockDate = dateStr();
    savePet(pet);
  }

  // ---- 图鉴 / 商店 / 穿戴 ----
  // 领养价：普通物种走只数阶梯；稀有/神兽走固定物种价（不与阶梯叠加）。无参调用保持原阶梯语义。
  function adoptPrice(species) {
    const sp = species && SPECIES[species];
    if (sp && sp.adoptPrice != null) return sp.adoptPrice;
    return ADOPT_PRICES[Math.min(petState().pets.length, ADOPT_PRICES.length - 1)];
  }
  // 领养条件校验：稀有需 ≥2 只已破壳宠物、神兽需 ≥3 只（v9.16 降低）；价格不足一并提示（miss 为可 toast 文案）
  function canAdopt(species) {
    const sp = SPECIES[species] || SPECIES.rabbit;
    const rarity = sp.rarity || 'normal';
    const pet = petState();
    const price = adoptPrice(species);
    const miss = [];
    if (rarity !== 'normal') {
      const need = ADOPT_UNLOCK[rarity].hatched;
      const have = pet.pets.filter(x => x.hatched).length;
      if (have < need) miss.push('需要先拥有 ' + need + ' 只已破壳宠物（现有 ' + have + ' 只）');
    }
    if ((pet.coins || 0) < price) miss.push('宠物币还差 ' + (price - (pet.coins || 0)) + ' 🪙');
    return { ok: miss.length === 0, miss, price, rarity };
  }
  function adoptEgg(name, species) {
    const chk = canAdopt(species);
    if (!chk.ok) return { ok: false, msg: chk.miss[0] };
    const pet = petState();
    pet.coins -= chk.price;
    const p = newEgg(name, species);
    pet.pets.push(p);
    savePet(pet);
    return { ok: true, pet: p, price: chk.price };
  }
  function setActivePet(id) {
    const pet = petState();
    if (!pet.pets.some(p => p.id === id)) return false;
    pet.activePetId = id;
    savePet(pet);
    return true;
  }
  function renameActivePet(name) {
    const pet = petState();
    const ap = activePet(pet);
    if (!ap) return false;
    ap.name = String(name || ap.name).slice(0, 6);
    savePet(pet);
    return true;
  }
  function buyItem(itemId) {
    const it = SHOP.find(s => s.id === itemId);
    if (!it) return { ok: false, msg: '没有这个商品' };
    const pet = petState();
    const ap = activePet(pet);
    if (!ap) return { ok: false, msg: '先领养一只宠物吧' };
    const lv = petLevelInfo(ap.exp).level;
    if (it.speciesOnly && ap.species !== it.speciesOnly) return { ok: false, msg: it.name + ' 仅' + (SPECIES[it.speciesOnly] || {}).label + '可穿戴' };
    if (lv < it.lv) return { ok: false, msg: it.name + ' 需要 Lv.' + it.lv + ' 才能买' };
    const owned = it.kind === 'skin' ? ap.skins : ap.equips;
    if (owned.indexOf(it.id) >= 0) return { ok: false, msg: '已经拥有啦' };
    if ((pet.coins || 0) < it.price) return { ok: false, msg: '宠物币不够，还差 ' + (it.price - pet.coins) + ' 🪙' };
    pet.coins -= it.price;
    owned.push(it.id);
    if (it.kind === 'skin') ap.equippedSkin = it.id;
    else ap.equippedEquips = (ap.equippedEquips || []).concat(it.id);
    savePet(pet);
    return { ok: true, item: it };
  }
  function equipItem(itemId) {
    const it = SHOP.find(s => s.id === itemId);
    if (!it) return { ok: false, msg: '没有这个商品' };
    const pet = petState();
    const ap = activePet(pet);
    if (!ap) return { ok: false, msg: '先领养一只宠物吧' };
    if (it.speciesOnly && ap.species !== it.speciesOnly) return { ok: false, msg: it.name + ' 仅' + (SPECIES[it.speciesOnly] || {}).label + '可穿戴' };
    const owned = it.kind === 'skin' ? ap.skins : ap.equips;
    if (owned.indexOf(it.id) < 0) return { ok: false, msg: '还没有拥有它' };
    if (it.kind === 'skin') {
      if (ap.equippedSkin === it.id) {
        // 再点一次 = 脱下，换回默认皮肤（原形象）
        ap.equippedSkin = 'skin_default';
      } else {
        ap.equippedSkin = it.id; // 切换到这件皮肤
      }
    } else {
      const arr = (ap.equippedEquips || []).slice();
      const i = arr.indexOf(it.id);
      if (i >= 0) arr.splice(i, 1); else arr.push(it.id);
      ap.equippedEquips = arr;
    }
    savePet(pet);
    return { ok: true, item: it };
  }

  // ---- 家长端对手设置 ----
  function updateRival(patch) {
    const pet = petState();
    Object.assign(pet.rival, patch);
    savePet(pet);
  }
  function resetRival() {
    const pet = petState();
    pet.rival.progress = 0;
    pet.rival.lastSettleDate = dateStr();
    pet.rival.hist = [];
    pet.rival.salt = uid();
    savePet(pet);
  }

  // ---- 设置 ----
  function getChildName() { return read(K.settings, { childName: '宝贝' }).childName || '宝贝'; }
  function setChildName(n) { const s = read(K.settings, { childName: '宝贝' }); s.childName = n; write(K.settings, s); }

  // ---- 报表 ----
  function report() {
    const earned = earnedStars(), spent = spentStars(), avail = earned - spent;
    const wd = weekdayNum();
    const checkins = read(K.checkins, []);
    let weekDone = 0, weekTotal = 0;
    if (wd >= 1) {
      for (let i = 1; i <= wd; i++) {
        const dt = new Date(); dt.setDate(dt.getDate() - (wd - i));
        const ds = dateStr(dt);
        const should = getTasks().filter(x => x.active && x.days.indexOf(i) >= 0).length;
        weekTotal += should;
        weekDone += checkins.filter(c => c.date === ds).length;
      }
    }
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const ds = dateStr(dt);
      if (checkins.some(c => c.date === ds)) streak++;
      else break;
    }
    return { earned, spent, avail, weekDone, weekTotal, streak };
  }

  // 时段工具：返回时段起止日期，并按「正式使用开始日」和「今天」夹紧（统计分母只算真正使用的天数）
  function periodRange(mode, key) {
    let s, e;
    if (mode === 'day') { s = key; e = key; }
    else if (mode === 'month') {
      const p = key.split('-').map(Number);
      s = key + '-01';
      e = key + '-' + String(new Date(p[0], p[1], 0).getDate()).padStart(2, '0');
    } else { s = key + '-01-01'; e = key + '-12-31'; }
    const st = read(K.settings, {});
    const today = dateStr();
    const start = (st.startDate && st.startDate > s) ? st.startDate : s;
    const end = today < e ? today : e;
    return { start, end, hasDays: start <= end };
  }
  function inPeriod(ds, mode, key) {
    if (mode === 'day') return ds === key;
    if (mode === 'month') return ds.slice(0, 7) === key;
    return ds.slice(0, 4) === key;
  }

  // 按日 / 月 / 年统计任务完成情况
  // key: 'YYYY-MM-DD'（day）| 'YYYY-MM'（month）| 'YYYY'（year）
  // 月/年视图的分母从「正式使用开始日」起算，且只统计到今天为止
  function reportStats(mode, key) {
    const tasks = getTasks().filter(t => t.active);
    const checkins = read(K.checkins, []);
    const redemptions = read(K.redemptions, []);
    const pr = periodRange(mode, key);
    let should = 0;
    if (pr.hasDays) {
      const cur = new Date(pr.start + 'T00:00:00');
      const end = new Date(pr.end + 'T00:00:00');
      while (cur <= end) {
        const wd = cur.getDay();
        const ds = dateStr(cur);
        if (wd !== 0) should += tasks.filter(t => t.days.indexOf(wd) >= 0 && inTaskPeriod(t, ds)).length;
        cur.setDate(cur.getDate() + 1);
      }
    }
    const pc = checkins.filter(c => inPeriod(c.date, mode, key) && c.date >= pr.start && c.date <= pr.end);
    const prd = redemptions.filter(r => { const ds = dateStr(new Date(r.createdAt)); return inPeriod(ds, mode, key) && ds >= pr.start && ds <= pr.end; });
    return {
      should, done: pc.length,
      earned: pc.reduce((s, c) => s + c.stars, 0),
      rate: should ? Math.round(pc.length / should * 100) : 0,
      redeemed: prd.length,
      spent: prd.reduce((s, r) => s + r.cost, 0),
    };
  }

  // 分任务统计（同一时段）：每个任务完成次数 / 应完成次数 / 完成率
  function taskStats(mode, key) {
    const tasks = getTasks().filter(t => t.active);
    const checkins = read(K.checkins, []);
    const pr = periodRange(mode, key);
    return tasks.map(t => {
      let should = 0;
      if (pr.hasDays) {
        const cur = new Date(pr.start + 'T00:00:00');
        const end = new Date(pr.end + 'T00:00:00');
        while (cur <= end) {
          const wd = cur.getDay();
          const ds = dateStr(cur);
          if (wd !== 0 && t.days.indexOf(wd) >= 0 && inTaskPeriod(t, ds)) should++;
          cur.setDate(cur.getDate() + 1);
        }
      }
      const done = checkins.filter(c => c.taskId === t.id && inPeriod(c.date, mode, key) && c.date >= pr.start && c.date <= pr.end).length;
      return { id: t.id, name: t.name, icon: t.icon, done, should, rate: should ? Math.round(done / should * 100) : 0 };
    });
  }

  // 数据导出 / 导入（永久存档 + 跨设备同步）
  function exportData() {
    return JSON.stringify({
      app: 'star-goal', ver: 1, exportedAt: new Date().toISOString(),
      childName: getChildName(),
      tasks: read(K.tasks, []), wishes: read(K.wishes, []),
      checkins: read(K.checkins, []), redemptions: read(K.redemptions, []),
      settings: read(K.settings, {}),
    });
  }
  // mode: 'merge' 按名字对齐合并（默认）；'replace' 清空本机、完全以导入数据为准
  function importData(text, mode) {
    try {
      const json = JSON.parse(String(text).trim());
      if (!json || !Array.isArray(json.tasks)) return '格式不对：缺少任务数据';

      // 覆盖导入：直接整套替换（本机 startDate 保留，避免统计起点重置）
      if (mode === 'replace') {
        write(K.tasks, json.tasks.map(t => Object.assign({}, t)));
        write(K.wishes, (json.wishes || []).map(w => Object.assign({}, w)));
        write(K.checkins, (json.checkins || []).map(c => Object.assign({}, c)));
        write(K.redemptions, (json.redemptions || []).map(r => Object.assign({}, r)));
        if (json.settings) {
          const cur = read(K.settings, {});
          write(K.settings, Object.assign({}, json.settings, { startDate: cur.startDate || json.settings.startDate }));
        }
        return 'OK';
      }

      // ① 本机任务先按名字去重（清理历史导入产生的重复；重复任务的打卡迁移到保留项）
      const localTasks0 = read(K.tasks, []);
      const seen = {}; const localTasks = []; const dupMap = {};
      localTasks0.forEach(t => {
        if (seen[t.name]) { dupMap[t.id] = seen[t.name]; }
        else { seen[t.name] = t.id; localTasks.push(t); }
      });

      // ② 导入任务与本机任务按「名字」对齐：本机已有 → 保留本机 id、更新内容；导入独有 → 新增
      const nameIdx = {};
      localTasks.forEach(t => { nameIdx[t.name] = t.id; });
      const idMap = {}; // 导入侧 taskId → 本机 taskId（打卡记录迁移用）
      const merged = json.tasks.map(t => {
        const lid = nameIdx[t.name];
        if (lid) { idMap[t.id] = lid; return Object.assign({}, t, { id: lid, px: t.px != null ? t.px : null, py: t.py != null ? t.py : null }); }
        return t;
      });
      const importedNames = {};
      json.tasks.forEach(t => { importedNames[t.name] = 1; });
      localTasks.forEach(t => { if (!importedNames[t.name]) merged.push(t); }); // 本机独有的自建任务保留
      write(K.tasks, merged);

      // ③ 心愿同理按名字对齐
      const localW0 = read(K.wishes, []);
      const wSeen = {}; const localW = []; const wDup = {};
      localW0.forEach(w => {
        if (wSeen[w.name]) { wDup[w.id] = wSeen[w.name]; }
        else { wSeen[w.name] = w.id; localW.push(w); }
      });
      const wIdx = {};
      localW.forEach(w => { wIdx[w.name] = w.id; });
      const wMap = {};
      const newWishes = (json.wishes || []).map(w => {
        const lid = wIdx[w.name];
        if (lid) { wMap[w.id] = lid; return Object.assign({}, w, { id: lid }); }
        return w;
      });
      const impWNames = {};
      (json.wishes || []).forEach(w => { impWNames[w.name] = 1; });
      localW.forEach(w => { if (!impWNames[w.name]) newWishes.push(w); });
      write(K.wishes, newWishes);

      // ④ 打卡：按记录 id 并集；taskId 做双重迁移（本机重复任务 + 导入同名任务）
      const remap = (tid) => (dupMap[tid] || idMap[tid] || tid);
      const m = {};
      read(K.checkins, []).forEach(c => { m[c.id] = Object.assign({}, c, { taskId: remap(c.taskId) }); });
      (json.checkins || []).forEach(c => {
        const copy = Object.assign({}, c, { taskId: remap(c.taskId) });
        m[c.id] = copy;
      });
      write(K.checkins, Object.values(m));

      // ⑤ 核销记录：id 并集 + 心愿 id 迁移
      const rMap = {};
      read(K.redemptions, []).forEach(r => { rMap[r.id] = Object.assign({}, r, { wishId: wDup[r.wishId] || wMap[r.wishId] || r.wishId }); });
      (json.redemptions || []).forEach(r => {
        const copy = Object.assign({}, r, { wishId: wDup[r.wishId] || wMap[r.wishId] || r.wishId });
        rMap[r.id] = copy;
      });
      write(K.redemptions, Object.values(rMap));

      if (json.settings) {
        const cur = read(K.settings, {});
        const merged = Object.assign({}, cur, json.settings, { startDate: cur.startDate || json.settings.startDate });
        // 宠物状态防回滚：合并导入时保留 lastTickAt 较新的一方
        if (cur.pet && json.settings.pet) {
          const a = cur.pet, b = json.settings.pet;
          const aT = a.pets && a.pets[0] ? (a.pets[0].lastTickAt || 0) : 0;
          const bT = b.pets && b.pets[0] ? (b.pets[0].lastTickAt || 0) : 0;
          merged.pet = bT > aT ? b : a;
        }
        write(K.settings, merged);
      }
      return 'OK';
    } catch (e) { return '解析失败：请粘贴完整的导出内容'; }
  }

  return {
    persistent: LSOK,
    dateStr, weekdayNum, seedIfEmpty, getChildName, setChildName,
    getTasks, addTask, updateTask, deleteTask, todayTasks, tasksForDate,
    isDoneToday, doneTaskIds, todayCheckins, doCheckin, undoCheckin,
    getWishes, addWish, updateWish, deleteWish,
    availableStars, createRedemption, pendingRedemptions, allRedemptions,
    confirmRedemption, unconfirmRedemption, deleteRedemption,
    report, reportStats, taskStats, addExtraStars, exportData, importData,
    // 宠物系统
    HATCH_NEED, EXP_PER_STAR, ADOPT_PRICES, SPECIES, SHOP,
    petState, savePet, activePet, petLevelInfo, petStage, petPower, petEmoji, petImage,
    petRarity, petHatchNeed, petExpPerStar, petStageThresh, petLevelPower, petEggImg, canAdopt,
    rivalInfo, settleRival, settlePetTick, patPet, feedPet, bathPet, cleanPoop, petGate, setMinStars, markUnlocked, grantCoins,
    adoptPrice, adoptEgg, setActivePet, renameActivePet, buyItem, equipItem,
    updateRival, resetRival,
  };
})();
