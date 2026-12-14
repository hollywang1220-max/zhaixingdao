// 宠物系统无头冒烟测试 v4（精确记账）
const fs = require('fs');
const path = require('path');

const mem = {};
global.localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; },
};
global.window = global;

eval(fs.readFileSync(path.join(__dirname, 'star_goal_web/js/store.js'), 'utf8'));
const S = global.window.Store;

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ FAIL: ' + name); }
}
S.seedIfEmpty();

console.log('== 1. 初始化 ==');
const pet1 = S.petState();
ok(pet1.pets.length === 1 && pet1.pets[0].hatched === false, '首只宠物是蛋');
ok(pet1.coins === 0 && pet1.rival.progress === 0, '币/对手进度初始为 0');

console.log('== 2. 打卡：币/孵化/成长分 ==');
const task = S.getTasks()[0];
S.doCheckin(task.id, null, 2);
ok(S.petState().coins === 2 && S.activePet().exp === 0 && S.activePet().hatchEnergy === 2, '独立×2：币+2 能量+2（蛋期经验冻结 exp=0）');

console.log('== 3. 扣分不扣币；撤销全扣回 ==');
S.addTask({ name: '测试扣分', icon: 'wake', stars: -1, days: [0,1,2,3,4,5,6], active: true });
const bad = S.getTasks().find(t => t.stars < 0);
S.doCheckin(bad.id);
ok(S.petState().coins === 2 && S.activePet().exp === 0, '扣分任务币不变、成长分冻结（蛋期）');
ok(S.undoCheckin(bad.id) === true, '撤销扣分任务成功');
ok(S.undoCheckin(task.id) === true, '撤销得星任务成功');
ok(S.petState().coins === 0 && S.activePet().exp === 0, '撤销后币与成长分归零');
ok(S.activePet().hatchEnergy === 2, '孵化能量不因撤销回退（累计 2）');

console.log('== 4. 孵化破壳（打卡→撤销 9 次，只累计能量）==');
for (let i = 0; i < 9; i++) {
  S.doCheckin(task.id, null, 1);
  if (i < 8) S.undoCheckin(task.id); // 最后一次留着
}
ok(S.activePet().hatched === true, '能量满 10 破壳（按星星数累积）');
ok(S.petStage(S.activePet()) === 2, '阶段=幼年');
ok(S.petState().coins === 1 && S.activePet().exp === 8, '币 1 / 分 8（撤销扣回，能量保留；exp 来自破壳后第 9 颗星）');

console.log('== 4b. 蛋期经验冻结 + 旧档钳零 ==');
{
  const ps0 = S.petState();
  const keep = JSON.parse(JSON.stringify(ps0.pets[0])); // 快照第 1 只（已破壳 exp8），块末恢复
  // ① 旧档修复：未孵化宠物 exp>0 → 读取时幂等钳 0
  ps0.pets.push({ id: 'pet_legacy', name: '旧蛋', species: 'rabbit', exp: 160, hatched: false, hatchEnergy: 4, maxStage: 1, mood: 100, hunger: 100, clean: 100, poopProgress: 0, poops: 0, lastTickAt: Date.now(), skins: ['skin_default'], equippedSkin: 'skin_default', equips: [], equippedEquips: [] });
  S.savePet(ps0);
  const legacy = () => S.petState().pets.find(x => x.id === 'pet_legacy');
  ok(legacy().exp === 0, '旧档未孵化宠物 exp 读取时钳为 0');
  ok(legacy().exp === 0, '钳零幂等（再次读取仍为 0）');
  // ② 蛋期得星只涨能量不涨经验
  S.setActivePet('pet_legacy');
  S.addExtraStars(2, '蛋期测试');
  ok(legacy().exp === 0 && legacy().hatchEnergy === 6 && legacy().hatched === false, '蛋期得星：能量+2、经验冻结 0');
  // ③ 破壳瞬间经验归零（Lv1 起步）
  { const q = S.petState(); q.pets.find(x => x.id === 'pet_legacy').hatchEnergy = 9; S.savePet(q); }
  S.addExtraStars(1, '破壳测试');
  ok(legacy().hatched === true && legacy().exp === 0 && legacy().maxStage === 2, '破壳瞬间 exp=0（Lv1 起步），maxStage=2');
  // ④ 已孵化宠物不受钳零影响 + 清理恢复
  ok(S.petState().pets.find(x => x.id === keep.id).exp === keep.exp, '已孵化宠物 exp 不受影响（' + keep.exp + '）');
  { const q = S.petState(); q.pets = q.pets.filter(x => x.id !== 'pet_legacy'); q.activePetId = keep.id; S.savePet(q); }
  ok(S.activePet().id === keep.id && S.petState().pets.length === 1, '清理临时蛋并恢复出战');
}

console.log('== 5. 等级曲线与战力 ==');
ok(S.petLevelInfo(79).level === 1 && S.petLevelInfo(80).level === 2, '80 分=Lv2，79 分=Lv1');
ok(S.petLevelInfo(2160).level === 10 && S.petLevelInfo(2560).level === 11, '2160=Lv10，之后每级+400');
ok(S.petPower(S.activePet()) === 10, '破壳 Lv1 无装备战力=10');
ok(S.petPower(S.petState().pets[0]) === 10, '同上（蛋期战力为 0 已在前面验证）');

console.log('== 6. 商店：门槛/购买/穿戴 ==');
S.addExtraStars(30, '测试'); // 币31 分248(Lv3)
let r = S.buyItem('eq_ribbon');
ok(r.ok === true, '买粉蝴蝶结(30币,Lv2)');
ok(S.petPower(S.activePet()) === 30 + 5, '战力=级分30+装备5=35');
r = S.buyItem('skin_dragon');
ok(r.ok === false && /Lv/.test(r.msg), '小龙装 Lv6 门槛拦截');
S.addExtraStars(50, '升级'); // 币51 分648(Lv5)
r = S.buyItem('skin_dragon');
ok(r.ok === false && /Lv/.test(r.msg), 'Lv5 仍被拦截');
S.addExtraStars(50, '再升级'); // 币101 分1048(Lv7)
S.addExtraStars(30, '补币');  // 币131 分1288(Lv7)
r = S.buyItem('skin_dragon');
ok(r.ok === true, 'Lv7+币足 → 买到小龙装');
ok(S.petEmoji(S.activePet()) === '🐲', '形象切换为 🐲');
ok(S.petPower(S.activePet()) === 70 + 5 + 4, '战力=级分70+蝴蝶结5+皮肤4=79');
r = S.equipItem('skin_default');
ok(r.ok === true && S.petEmoji(S.activePet()) === '🐰', '可切回默认皮肤');
r = S.equipItem('skin_dragon'); // 再穿上
ok(r.ok === true && S.petEmoji(S.activePet()) === '🐲', '重新穿上小龙装');
r = S.equipItem('skin_dragon'); // 对穿着中的皮肤点"脱下" → 应回默认
ok(r.ok === true && S.petEmoji(S.activePet()) === '🐰' && S.petPower(S.activePet()) === 70 + 5, '点"脱下"皮肤回原形象且战力-4');
r = S.equipItem('eq_ribbon'); // 装备"脱下"
ok(r.ok === true && S.petPower(S.activePet()) === 70, '装备"脱下"战力-5');
r = S.equipItem('eq_ribbon'); // 再穿上
ok(r.ok === true && S.petPower(S.activePet()) === 75, '装备重新穿上战力+5');

console.log('== 7. 领养 ==');
ok(S.adoptPrice() === 50, '第二只 50 币');
S.addExtraStars(50, '凑钱'); // 币11+50=61
const coinsBefore = S.petState().coins;
r = S.adoptEgg('团子', 'cat');
ok(r.ok === true && S.petState().pets.length === 2 && S.petEmoji(r.pet) === '🥚', '领养第二只蛋成功');
ok(S.petState().coins === coinsBefore - 50, '领养扣币正确');

console.log('== 8. 出战切换 ==');
S.setActivePet(S.petState().pets[1].id);
ok(S.activePet().name === '团子', '切换出战成功');
S.setActivePet(S.petState().pets[0].id);

console.log('== 9. 对手结算：跨天补齐 + 确定性 + 战力 ==');
S.updateRival({ lastSettleDate: S.dateStr(new Date(Date.now() - 3 * 86400000)) });
S.settleRival();
ok(S.petState().rival.progress > 0, '跨 3 天补结算 progress=' + S.petState().rival.progress + ' 星');
const p1 = S.petState().rival.progress;
S.settleRival();
ok(S.petState().rival.progress === p1, '同日重复结算不加分');
const ri = S.rivalInfo();
ok(ri.power === ri.level * 10 + Math.floor(ri.level / 2) * 8, '对手战力公式');
const avg = S.petState().rival.hist.reduce((s, h) => s + h.got, 0) / S.petState().rival.hist.length;
ok(avg >= 1 && avg <= 5 * 1.45, '动态难度日均目标在区间内 (' + avg.toFixed(2) + ')');

console.log('== 10. 状态衰减（须先落盘再结算）==');
const cur = S.petState();
const star = cur.pets[0];
star.hunger = 100; star.mood = 100; star.clean = 100; star.poops = 0; star.poopProgress = 0; star.lastTickAt = Date.now() - 3 * 3600000;
S.savePet(cur);
S.settlePetTick();
const after = S.petState().pets[0];
ok(after.hunger < 100 && after.mood < 100, '3 小时衰减 hunger=' + after.hunger.toFixed(1) + ' mood=' + after.mood.toFixed(1));
ok(after.hunger > 90, '衰减温和（约 -2/h）');
ok(after.clean > 90 && after.clean < 100, '清洁度自然轻微衰减（-0.2/h）clean=' + after.clean.toFixed(1));

console.log('== 10b. 清洁系统：喂食排便 / 清扫 / 洗澡 / 联动衰减 ==');
// 重置状态后测喂食排便
const c2 = S.petState();
c2.pets[0].hunger = 50; c2.pets[0].mood = 50; c2.pets[0].clean = 100; c2.pets[0].poops = 0; c2.pets[0].poopProgress = 0;
c2.pets[0].lastTickAt = Date.now(); c2.pets[0].hatched = true; c2.pets[0].maxStage = 2;
S.savePet(c2);
ok(S.feedPet() === true && S.activePet().poopProgress === 1, '喂食 1 次便便进度 +1');
S.feedPet(); S.feedPet();
ok(S.activePet().poops === 1 && S.activePet().poopProgress === 0, '喂满 3 次排出 1 坨便便');
ok(S.cleanPoop() === true && S.activePet().poops === 0, '清扫后便便 -1');
const cBefore = S.activePet().clean, mBefore = S.activePet().mood;
S.bathPet();
ok(S.activePet().clean === Math.min(100, cBefore + 40), '洗澡清洁度 +40');
ok(S.activePet().mood === Math.min(100, mBefore + 8), '洗澡+8 心情入账（清扫+3 已在 mBefore 内）');
S.bathPet();
ok(S.activePet().clean === 100, '清洁度 100 封顶');
// 脏状态衰减：3 坨便便 + 低清洁 → 心情加速
const c3 = S.petState();
c3.pets[0].mood = 80; c3.pets[0].clean = 20; c3.pets[0].poops = 3; c3.pets[0].lastTickAt = Date.now() - 2 * 3600000;
S.savePet(c3);
S.settlePetTick();
const d3 = S.petState().pets[0];
// mood 期望：-1.2*2 - 0(hunger>=30?) - 0.5*2 = -3.4（hunger 约 46 未饿）+ clean 20<30 额外
ok(d3.clean < 20 - (0.2 + 0.8 * 3) * 2 + 0.01, '有便便时清洁度加速衰减 clean=' + d3.clean.toFixed(1));
ok(d3.poops === 3, '便便满 3 坨不再排便');
ok(d3.mood < 80 - 1.2 * 2 - 0.5 * 2 + 0.01 && d3.mood > 80 - 1.2 * 2 - 0.5 * 2 - 0.1, '清洁度<30 心情额外加速衰减 mood=' + d3.mood.toFixed(1));
// 时间兜底排便：每 10 小时攒 1 进度，满 3 自动排出
const c4 = S.petState();
c4.pets[0].poops = 0; c4.pets[0].poopProgress = 0; c4.pets[0].lastTickAt = Date.now() - 35 * 3600000;
S.savePet(c4);
S.settlePetTick();
ok(S.activePet().poops === 1 && S.activePet().poopProgress >= 0.4, '35 小时时间兜底攒 3.5 进度并自动排出 1 坨');

console.log('== 10c. 每日互动门槛（打卡+加星计入；0=关闭；蛋期不锁）==');
// 先重置：今天的打卡记录会影响门槛，清掉
{
  const all = JSON.parse(S.exportData());
  // 用公开接口清当日打卡：撤销所有今日记录
  S.todayCheckins().forEach(c => { if (c.stars > 0) S.undoCheckin(c.taskId, c.date); });
}
ok(S.petGate().need === 3 && S.petGate().today === 0 && S.petGate().locked === true, '默认门槛 3，当天无星 → 锁定');
ok(S.petGate().locked === true, '未达标宠物锁定');
S.setMinStars(2);
const p0 = S.petState().pets[0];
p0.hatched = true; p0.maxStage = 2; S.savePet(S.petState());
ok(S.petGate().locked === true && S.petGate().need === 2, '门槛调为 2 生效');
S.addExtraStars(1, '测试'); // 加星 1 颗 → today=1
ok(S.petGate().today === 1 && S.petGate().locked === true, '额外加星计入门槛进度（1/2 仍锁定）');
{
  const t = S.getTasks()[0];
  const savedStars = t.stars;
  S.updateTask(t.id, Object.assign({}, t, { stars: 1 }));
  const r = S.doCheckin(t.id);
  ok(r === 1 && S.petGate().today === 2 && S.petGate().locked === false, '打卡 1 星累计到 2 → 解锁');
  S.markUnlocked();
  ok(S.petState().lastUnlockDate === S.dateStr(), 'markUnlocked 记录当天日期');
  S.undoCheckin(t.id);
  S.updateTask(t.id, Object.assign({}, t, { stars: savedStars }));
}
S.setMinStars(0);
ok(S.petGate().locked === false && S.petGate().need === 0, '门槛设 0 → 关闭（永远解锁）');
S.setMinStars(50);
ok(S.petGate().locked === true, '门槛上限 50 生效');
S.setMinStars(3);
{ // 蛋期不锁
  const ps = S.petState();
  ps.pets[0].hatched = false; ps.pets[0].maxStage = 1; S.savePet(ps);
  ok(S.petGate().locked === false, '蛋期不锁（无互动可锁，不影响攒能量）');
  ps.pets[0].hatched = true; ps.pets[0].maxStage = 2; S.savePet(ps);
}
// 扣分任务（负星）不计入门槛：创建负星任务并打卡
{
  const negId = 'neg_' + Date.now();
  S.addTask({ id: negId, name: '扣分测试', icon: '🐱', stars: -2 });
  const before = S.petGate().today;
  const got = S.doCheckin(negId);
  ok(got === -2 && S.petGate().today === before, '扣分任务负星不计入门槛进度');
  S.undoCheckin(negId);
}

console.log('== 11. 导出/导入 ==');
const exp1 = JSON.parse(S.exportData());
ok(exp1.settings.pet && exp1.settings.pet.pets.length === 2, '导出含宠物');
S.importData(S.exportData(), 'merge');
ok(S.petState().pets.length === 2 && S.petState().coins > 0, '合并导入宠物与币不丢');

console.log('== 12. 稀有/神兽体系：元数据/领养门槛/孵化/成长分（v9.16 降难度后口径） ==');
ok(S.SPECIES.unicorn.rarity === 'rare' && S.SPECIES.unicorn.hatchNeed === 20 && S.SPECIES.unicorn.expPerStar === 7 && S.SPECIES.unicorn.adoptPrice === 500, '独角兽：稀有/20能量/1星7分/500币');
ok(S.SPECIES.dragon.rarity === 'mythic' && S.SPECIES.dragon.hatchNeed === 30 && S.SPECIES.dragon.expPerStar === 6 && S.SPECIES.dragon.adoptPrice === 1200, '中国龙：神兽/30能量/1星6分/1200币');
ok(S.petRarity({ species: 'rabbit' }) === 'normal' && S.petHatchNeed({ species: 'rabbit' }) === 10 && S.petExpPerStar({ species: 'rabbit' }) === 8, '普通物种默认值回退（10/8）');
ok(S.petEggImg({ species: 'unicorn' }) === 'img/pet/egg_rare.webp' && S.petEggImg({ species: 'fox' }) === 'img/pet/egg.webp', '特殊物种专属蛋图，普通用原蛋');
const fakeHatched = (nm, sp) => ({ id: 't_' + nm, name: nm, species: sp, exp: 0, hatched: true, hatchEnergy: 10, maxStage: 2, mood: 100, hunger: 100, clean: 100, poopProgress: 0, poops: 0, lastTickAt: Date.now(), skins: ['skin_default'], equippedSkin: 'skin_default', equips: [], equippedEquips: [] });
ok(S.canAdopt('unicorn').ok === false && /破壳/.test(S.canAdopt('unicorn').miss[0]), '稀有需 2 只破壳宠物（不足被拦）');
{
  const ps = S.petState();
  ps.pets.push(fakeHatched('甲', 'cat'));
  ps.coins = 100;
  S.savePet(ps);
}
ok(S.canAdopt('unicorn').ok === false && /宠物币/.test(S.canAdopt('unicorn').miss[0]), '破壳数够了但币不足');
{ const ps = S.petState(); ps.coins = 1200; S.savePet(ps); }
ok(S.canAdopt('unicorn').ok === true && S.canAdopt('unicorn').price === 500, '稀有条件达标 → 500 币可领养');
ok(S.canAdopt('dragon').ok === false && /3 只/.test(S.canAdopt('dragon').miss[0]), '神兽需 3 只破壳被拦');
{
  const ps = S.petState();
  ps.pets.push(fakeHatched('乙', 'frog'));
  S.savePet(ps);
}
ok(S.canAdopt('dragon').ok === true && S.canAdopt('dragon').price === 1200, '神兽条件达标 → 1200 币可领养');
r = S.adoptEgg('小独角', 'unicorn');
ok(r.ok === true && S.petState().coins === 1200 - 500, '领养独角兽扣 500');
const uniId = r.pet.id;
ok(S.petRarity(r.pet) === 'rare' && S.petHatchNeed(r.pet) === 20 && S.petEggImg(r.pet) === 'img/pet/egg_rare.webp', '独角兽蛋稀有属性/专属蛋图');
r = S.adoptEgg('龙龙', 'dragon');
ok(r.ok === false, '币不足领养神兽被拒');
{ const ps = S.petState(); ps.coins = 1200; S.savePet(ps); }
r = S.adoptEgg('龙龙', 'dragon');
ok(r.ok === true && S.petState().coins === 0, '领养神兽扣 1200');
const draId = r.pet.id;
// 孵化能量按物种（普通 10 / 稀有 20 / 神兽 30）
S.setActivePet(uniId);
{ const ps = S.petState(); const u = ps.pets.find(x => x.id === uniId); u.hatchEnergy = 19; u.hatched = false; u.maxStage = 1; S.savePet(ps); }
S.addExtraStars(1, '孵化独角兽');
{ const u = S.petState().pets.find(x => x.id === uniId); ok(u.hatched === true && u.hatchEnergy === 20 && u.exp === 0, '独角兽 20 能量破壳（蛋期经验冻结 exp=0）'); }
S.setActivePet(draId);
{ const ps = S.petState(); const d = ps.pets.find(x => x.id === draId); d.hatchEnergy = 29; d.hatched = false; d.maxStage = 1; S.savePet(ps); }
S.addExtraStars(1, '孵化神龙');
{ const d = S.petState().pets.find(x => x.id === draId); ok(d.hatched === true && d.hatchEnergy === 30 && d.exp === 0, '神龙 30 能量破壳（蛋期经验冻结 exp=0）'); }
// 分物种进化阈值：普通 Lv6/Lv9、稀有 Lv6/Lv9（与普通相同）、神兽 Lv7/Lv10
ok(S.petStage({ species: 'rabbit', hatched: true, exp: 800 }) === 3 && S.petStage({ species: 'rabbit', hatched: true, exp: 799 }) === 2, '普通 Lv6 进少年');
ok(S.petStage({ species: 'unicorn', hatched: true, exp: 799 }) === 2 && S.petStage({ species: 'unicorn', hatched: true, exp: 800 }) === 3, '稀有 Lv6 进少年（与普通相同）');
ok(S.petStage({ species: 'dragon', hatched: true, exp: 1079 }) === 2 && S.petStage({ species: 'dragon', hatched: true, exp: 1080 }) === 3 && S.petStage({ species: 'dragon', hatched: true, exp: 2160 }) === 4, '神兽 Lv7 少年 / Lv10 成年');

console.log('== 12b. 战力平权：等级分倍率 + 平权加成 + 专属装备 ==');
ok(S.petPower({ species: 'rabbit', hatched: true, exp: 0 }) === 10, '普通 Lv1 战力=10');
ok(S.petPower({ species: 'unicorn', hatched: true, exp: 0 }) === 15 + 15, '稀有 Lv1 = 15×1+平权15=30');
ok(S.petPower({ species: 'dragon', hatched: true, exp: 0 }) === 20 + 30, '神兽 Lv1 = 20×1+平权30=50');
// 专属装备：买/穿/跨物种拦截
S.setActivePet(uniId);
{ const ps = S.petState(); const u = ps.pets.find(x => x.id === uniId); u.exp = 1080; u.hatched = true; u.maxStage = 2; ps.coins = 500; S.savePet(ps); }
r = S.buyItem('eq_rcrystal');
ok(r.ok === true, '独角兽 Lv7 买星梦水晶（25战力）');
{ const u = S.petState().pets.find(x => x.id === uniId); ok(S.petPower(u) === 105 + 15 + 25, '独角兽战力 = 7×15+15+25=145'); }
r = S.buyItem('eq_dbell');
ok(r.ok === false && /仅小鹿/.test(r.msg), '森灵铃铛跨物种拦截');
S.setActivePet(draId);
{ const ps = S.petState(); const d = ps.pets.find(x => x.id === draId); d.exp = 2160; d.hatched = true; d.maxStage = 2; S.savePet(ps); }
r = S.buyItem('eq_rcrystal');
ok(r.ok === false && /仅独角兽/.test(r.msg), '神龙买独角兽专属被拦');
{ const ps = S.petState(); ps.coins = 300; S.savePet(ps); }
r = S.buyItem('eq_darmor');
ok(r.ok === false && /宠物币/.test(r.msg), '龙鳞宝甲 320 币不足被拦');
{ const ps = S.petState(); ps.coins = 320; S.savePet(ps); }
r = S.buyItem('eq_darmor');
ok(r.ok === true, '神龙 Lv10 买龙鳞宝甲（45战力）');
{ const d = S.petState().pets.find(x => x.id === draId); ok(S.petPower(d) === 200 + 30 + 45, '神龙战力 = 10×20+30+45=275'); }
r = S.equipItem('eq_darmor');
ok(r.ok === true && S.petPower(S.petState().pets.find(x => x.id === draId)) === 200 + 30, '专属装备可脱下（-45）');
r = S.equipItem('eq_darmor');
ok(r.ok === true && S.petPower(S.petState().pets.find(x => x.id === draId)) === 200 + 30 + 45, '专属装备可再穿上');

console.log('== 13. 战力平权专项：同星数稀有≥普通、神兽≥稀有（10~270 星全区间）==');
{
  let pwOk = true, worstN = null, worstM = null;
  const pts = [];
  for (let s = 10; s <= 270; s += 5) pts.push(s);
  [16, 25, 45, 50, 100, 270].forEach(s => { if (pts.indexOf(s) < 0) pts.push(s); });
  pts.sort((a, b) => a - b);
  pts.forEach(s => {
    const mk = (species, stars) => ({ species, hatched: true, exp: stars * (species === 'unicorn' || species === 'deer' || species === 'swan' ? 7 : species === 'dragon' || species === 'phoenix' ? 6 : 8),
      skins: ['skin_default'], equippedSkin: 'skin_default', equips: [], equippedEquips: [] });
    const pn = S.petPower(mk('rabbit', s));
    const pr = S.petPower(mk('unicorn', s));
    const pm = S.petPower(mk('dragon', s));
    if (s >= 10 && pr < pn && pwOk) { pwOk = false; worstN = 'r' + s; }
    if (s >= 10 && pm < pn && pwOk) { pwOk = false; worstN = 'm' + s; }
    if (s >= 10 && pm < pr && pwOk) { pwOk = false; worstM = s; }
  });
  ok(pwOk, '全部星数区间：稀有≥普通、神兽≥普通且≥稀有' + (worstN ? '（首违 ' + worstN + '）' : '') + (worstM ? '（神兽<稀有@' + worstM + '）' : ''));
  // 穿公共装备（eq_crown +20，Lv6）再验一轮
  let eqOk = true;
  [50, 80, 120, 180, 270].forEach(s => {
    const mk = (species, stars) => ({ species, hatched: true, exp: stars * (species === 'unicorn' ? 7 : species === 'dragon' ? 6 : 8),
      skins: ['skin_default'], equippedSkin: 'skin_default', equips: ['eq_crown'], equippedEquips: ['eq_crown'] });
    const pn = S.petPower(mk('rabbit', s)), pr = S.petPower(mk('unicorn', s)), pm = S.petPower(mk('dragon', s));
    if (pr < pn || pm < pn || pm < pr) eqOk = false;
  });
  ok(eqOk, '穿戴公共装备后平权依然成立');
}

console.log('== 13b. 旧档导出/导入兼容（含特殊宠物）==');
{
  const n0 = S.petState().pets.length;
  S.importData(S.exportData(), 'merge');
  ok(S.petState().pets.length === n0, '合并导入后宠物数量不变（' + n0 + ' 只）');
  ok(S.petState().pets.some(x => x.species === 'dragon') && S.petState().pets.some(x => x.species === 'unicorn'), '稀有/神兽宠物随导出导入保留');
}

// ==14 家长端宠物币调试发放 ==
{
  const c0 = S.petState().coins;
  S.grantCoins(500);
  ok(S.petState().coins === c0 + 500, 'grantCoins +500');
  S.grantCoins(-200);
  ok(S.petState().coins === c0 + 300, 'grantCoins -200 扣除');
  S.grantCoins(-999999);
  ok(S.petState().coins === 0, 'grantCoins 巨额扣除下限为 0');
  S.grantCoins(0.5);
  ok(S.petState().coins === 1, 'grantCoins 小数四舍五入取整');
  S.grantCoins(-999999);
}

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
