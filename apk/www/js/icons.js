// 儿童图标库（emoji，零图片资源，孩子免识字）
// 任务图标：覆盖 学习课程 / 学习作业 / 生活作息 / 情绪 / 家务 / 运动
window.TASK_ICONS = [
  // 学习·课程
  { key: 'chinese',   emoji: '📖', label: '语文',     cat: '学习课程' },
  { key: 'math',      img: 'img/icon-calc.png', emoji: '🔢', label: '数学',     cat: '学习课程' },
  { key: 'pinyin',    img: 'img/icon-pinyin.png', emoji: '🅰️', label: '拼音',     cat: '学习课程' },
  { key: 'english',   img: 'img/icon-english.png', emoji: '🐱', label: '英语',     cat: '学习课程' },
  { key: 'thinking',  img: 'img/icon-thinking.png', emoji: '🧩', label: '思维',     cat: '学习课程' },
  { key: 'dance',     emoji: '💃', label: '舞蹈',     cat: '学习课程' },
  { key: 'art',       emoji: '🎨', label: '美术',     cat: '学习课程' },
  { key: 'music',     emoji: '🎵', label: '音乐',     cat: '学习课程' },
  { key: 'swim',      emoji: '🏊', label: '游泳课',   cat: '学习课程' },
  { key: 'pe',        emoji: '⚽', label: '体育',     cat: '学习课程' },
  // 学习·作业
  { key: 'homework',  emoji: '✏️', label: '写作业',   cat: '学习作业' },
  { key: 'reading',   emoji: '📖', label: '阅读',     cat: '学习作业' },
  { key: 'copy',      emoji: '📝', label: '抄写',     cat: '学习作业' },
  { key: 'oral',      img: 'img/icon-calc.png', emoji: '🧮', label: '口算',     cat: '学习作业' },
  { key: 'aloud',     emoji: '🦜', label: '朗读',     cat: '学习作业' },
  { key: 'cards',     emoji: '🎴', label: '识字卡',   cat: '学习作业' },
  { key: 'hand',      emoji: '✍️', label: '练字',     cat: '学习作业' },
  // 生活作息
  { key: 'wake',      emoji: '🌅', label: '早起',     cat: '生活作息' },
  { key: 'teeth',     emoji: '🪥', label: '刷牙',     cat: '生活作息' },
  { key: 'meal',      emoji: '🍚', label: '好好吃饭', cat: '生活作息' },
  { key: 'bath',      emoji: '🛁', label: '洗澡',     cat: '生活作息' },
  { key: 'sleep',     emoji: '😴', label: '睡觉',     cat: '生活作息' },
  { key: 'bag',       emoji: '🎒', label: '整理书包', cat: '生活作息' },
  { key: 'clock',     emoji: '⏰', label: '守时',     cat: '生活作息' },
  { key: 'vitamin',   emoji: '💊', label: '营养品',   cat: '生活作息' },
  // 情绪
  { key: 'happy',     emoji: '😊', label: '好心情',   cat: '情绪' },
  { key: 'calm',      emoji: '😌', label: '深呼吸',   cat: '情绪' },
  { key: 'share',     emoji: '🤝', label: '分享',     cat: '情绪' },
  { key: 'thanks',    emoji: '🙏', label: '说谢谢',   cat: '情绪' },
  { key: 'brave',     emoji: '💪', label: '勇敢表达', cat: '情绪' },
  { key: 'hug',       emoji: '🤗', label: '爱的抱抱', cat: '情绪' },
  // 家务
  { key: 'sweep',     emoji: '🧹', label: '扫地',     cat: '家务' },
  { key: 'dishes',    emoji: '🍽️', label: '摆碗筷',   cat: '家务' },
  { key: 'wipe',      emoji: '🧽', label: '擦桌子',   cat: '家务' },
  { key: 'plant',     emoji: '🪴', label: '浇花',     cat: '家务' },
  { key: 'laundry',   emoji: '🧺', label: '收衣服',   cat: '家务' },
  { key: 'bed',       emoji: '🛏️', label: '叠被子',   cat: '家务' },
  { key: 'trash',     emoji: '🗑️', label: '倒垃圾',   cat: '家务' },
  // 运动
  { key: 'rope',      emoji: '🤸', label: '跳绳',     cat: '运动' },
  { key: 'bike',      emoji: '🚴', label: '骑车',     cat: '运动' },
  { key: 'run',       emoji: '🏃', label: '跑步',     cat: '运动' },
  { key: 'ball',      emoji: '⚽', label: '踢球',     cat: '运动' },
  { key: 'stretch',   emoji: '🙆', label: '拉伸',     cat: '运动' },
  { key: 'climb',     emoji: '🐒', label: '攀爬',     cat: '运动' },
  { key: 'basketball', emoji: '🏀', label: '篮球',    cat: '运动' },
  { key: 'badminton', emoji: '🏸', label: '羽毛球',   cat: '运动' },
  { key: 'pingpong',  emoji: '🏓', label: '乒乓球',   cat: '运动' },
  { key: 'roller',    emoji: '🛼', label: '轮滑',     cat: '运动' },
  { key: 'skateboard', emoji: '🛹', label: '滑板',    cat: '运动' },
  // 生活补充
  { key: 'veggie',    emoji: '🥦', label: '吃蔬菜',   cat: '生活作息' },
  { key: 'water',     emoji: '💧', label: '喝水',     cat: '生活作息' },
  { key: 'nap',       emoji: '🛌', label: '午睡',     cat: '生活作息' },
  { key: 'breakfast', emoji: '🥣', label: '吃早餐',   cat: '生活作息' },
  { key: 'piano',     emoji: '🎹', label: '弹钢琴',   cat: '学习课程' },
  { key: 'violin',    emoji: '🎻', label: '小提琴',   cat: '学习课程' },
  { key: 'brush',     emoji: '🖌️', label: '书法',     cat: '学习课程' },
  { key: 'mic',       emoji: '🎤', label: '口才主持', cat: '学习课程' },
  { key: 'taekwondo', emoji: '🥋', label: '跆拳道',   cat: '学习课程' },
  { key: 'lego',      img: 'img/icon-lego.png', emoji: '🧱', label: '乐高课',   cat: '学习课程' },
  { key: 'engread',   emoji: '<span style="position:relative;display:inline-block">📗<b style="position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);font-size:0.34em;color:#fff;letter-spacing:0.03em">ABC</b></span>', label: '英语阅读', cat: '学习作业' },
  // 行为习惯（适合扣分）
  { key: 'tantrum',   emoji: '😤', label: '发脾气',   cat: '行为习惯' },
  { key: 'cry',       emoji: '😢', label: '哭闹',     cat: '行为习惯' },
  { key: 'screen',    emoji: '📺', label: '贪看电视', cat: '行为习惯' },
  { key: 'dawdle',    emoji: '🐌', label: '磨蹭拖拉', cat: '行为习惯' },
  { key: 'greedy',    emoji: '🍬', label: '乱吃零食', cat: '行为习惯' },
  { key: 'messy',     emoji: '🧦', label: '乱丢东西', cat: '行为习惯' },
  { key: 'fight',     emoji: '🙅', label: '打闹吵架', cat: '行为习惯' },
  { key: 'lie',       emoji: '🤥', label: '说谎',     cat: '行为习惯' },
  { key: 'rude',      emoji: '🙈', label: '没礼貌',   cat: '行为习惯' },
  { key: 'litter',    emoji: '🚮', label: '乱扔垃圾', cat: '行为习惯' },
];

// 心愿图标：覆盖 小礼物 / 零食 / 陪伴 / 旅行
window.WISH_ICONS = [
  // 小礼物
  { key: 'toy',       emoji: '🎁', label: '小礼物',   cat: '小礼物' },
  { key: 'bear',      emoji: '🧸', label: '玩偶',     cat: '小礼物' },
  { key: 'balloon',   emoji: '🎈', label: '气球',     cat: '小礼物' },
  { key: 'paint',     emoji: '🎨', label: '画笔颜料', cat: '小礼物' },
  { key: 'book',      emoji: '📖', label: '新绘本',   cat: '小礼物' },
  { key: 'puzzle',    emoji: '🧩', label: '拼图',     cat: '小礼物' },
  { key: 'car',       emoji: '🚗', label: '小汽车',   cat: '小礼物' },
  { key: 'kite',      emoji: '🪁', label: '风筝',     cat: '小礼物' },
  { key: 'sticker',   emoji: '✨', label: '贴纸',     cat: '小礼物' },
  { key: 'lego',      emoji: '🧱', label: '积木',     cat: '小礼物' },
  // 零食
  { key: 'icecream',  emoji: '🍦', label: '冰淇淋',   cat: '零食' },
  { key: 'donut',     emoji: '🍩', label: '甜甜圈',   cat: '零食' },
  { key: 'cookie',    emoji: '🍪', label: '饼干',     cat: '零食' },
  { key: 'candy',     emoji: '🍭', label: '棒棒糖',   cat: '零食' },
  { key: 'choco',     emoji: '🍫', label: '巧克力',   cat: '零食' },
  { key: 'juice',     emoji: '🧃', label: '果汁',     cat: '零食' },
  { key: 'popcorn',   emoji: '🍿', label: '爆米花',   cat: '零食' },
  { key: 'cake',      emoji: '🍰', label: '小蛋糕',   cat: '零食' },
  { key: 'berry',     emoji: '🍓', label: '草莓',     cat: '零食' },
  { key: 'shake',     emoji: '🥤', label: '奶昔',     cat: '零食' },
  // 陪伴
  { key: 'play',      img: 'img/icon-companion.png', emoji: '👩‍👧', label: '陪我玩',  cat: '陪伴' },
  { key: 'family',    img: 'img/icon-family.png', emoji: '👨‍👩‍👧', label: '全家出游', cat: '陪伴' },
  { key: 'game',      emoji: '🎲', label: '桌游',     cat: '陪伴' },
  { key: 'park',      emoji: '🌳', label: '去公园',   cat: '陪伴' },
  { key: 'park2',     emoji: '🎪', label: '游乐园',   cat: '陪伴' },
  { key: 'movie',     emoji: '🎟️', label: '看电影',   cat: '陪伴' },
  { key: 'picnic',    emoji: '🍕', label: '野餐',     cat: '陪伴' },
  { key: 'sing',      emoji: '🎤', label: '一起唱歌', cat: '陪伴' },
  { key: 'slide',     emoji: '🛝', label: '滑滑梯',   cat: '陪伴' },
  { key: 'store',     emoji: '🛍️', label: '逛书店',   cat: '陪伴' },
  // 旅行
  { key: 'train',     emoji: '🚂', label: '坐火车',   cat: '旅行' },
  { key: 'plane',     emoji: '✈️', label: '坐飞机',   cat: '旅行' },
  { key: 'beach',     emoji: '🏖️', label: '去海边',   cat: '旅行' },
  { key: 'mountain',  emoji: '🏔️', label: '爬山',     cat: '旅行' },
  { key: 'camp',      emoji: '🏕️', label: '露营',     cat: '旅行' },
  { key: 'ferris',    emoji: '🎡', label: '摩天轮',   cat: '旅行' },
  { key: 'boat',      emoji: '🚢', label: '游船',     cat: '旅行' },
  { key: 'hotel',     emoji: '🏨', label: '住酒店',   cat: '旅行' },
  { key: 'zoo',       emoji: '🐘', label: '动物园',   cat: '旅行' },
  { key: 'museum',    emoji: '🏛️', label: '博物馆',   cat: '旅行' },
  // 活动
  { key: 'skate',     emoji: '⛸️', label: '滑冰',     cat: '活动' },
  { key: 'bowl',      emoji: '🎳', label: '保龄球',   cat: '活动' },
  { key: 'fish',      emoji: '🎣', label: '钓鱼',     cat: '活动' },
  { key: 'pottery',   emoji: '🏺', label: '陶艺体验', cat: '活动' },
  { key: 'bake',      emoji: '🧁', label: '烘焙',     cat: '活动' },
  { key: 'garden',    emoji: '🌱', label: '种植体验', cat: '活动' },
  { key: 'science',   emoji: '🔬', label: '科学实验', cat: '活动' },
  { key: 'magic',     emoji: '🪄', label: '魔术表演', cat: '活动' },
  { key: 'concert',   emoji: '🎶', label: '音乐会',   cat: '活动' },
  { key: 'match',     emoji: '⚾', label: '看球赛',   cat: '活动' },
  { key: 'swim2',     emoji: '🏊', label: '游泳玩耍', cat: '活动' },
  { key: 'campfire',  emoji: '🔥', label: '篝火晚会', cat: '活动' },
  // 补充：礼物 / 零食 / 陪伴
  { key: 'scooter',   emoji: '🛴', label: '滑板车',   cat: '小礼物' },
  { key: 'robot',     emoji: '🤖', label: '机器人',   cat: '小礼物' },
  { key: 'bubbles',   emoji: '🫧', label: '泡泡机',   cat: '小礼物' },
  { key: 'burger',    emoji: '🍔', label: '汉堡大餐', cat: '零食' },
  { key: 'sushi',     emoji: '🍣', label: '寿司',     cat: '零食' },
  { key: 'noodle',    emoji: '🍜', label: '小面馆',   cat: '零食' },
  { key: 'grandma',   emoji: '👵', label: '看爷爷奶奶', cat: '陪伴' },
  { key: 'friends',   emoji: '🧑‍🤝‍🧑', label: '约小朋友玩', cat: '陪伴' },
];

function iconEmoji(list, key) {
  const f = (list || []).find(i => i.key === key);
  if (f && f.img) return '<img class="ic-img" src="' + f.img + '" alt="">';
  return f ? f.emoji : '⭐';
}
function iconCat(list, key) {
  const f = (list || []).find(i => i.key === key);
  return f ? f.cat : '';
}
function iconLabel(list, key) {
  const f = (list || []).find(i => i.key === key);
  return f ? f.label : key;
}
// 按分类分组渲染图标选择器（供 app.js 使用）
function iconGridHTML(list) {
  const cats = [];
  list.forEach(i => { if (cats.indexOf(i.cat) < 0) cats.push(i.cat); });
  return cats.map(c => {
    const items = list.filter(i => i.cat === c)
      .map(i => {
        const face = i.img ? '<img class="ic-img" src="' + i.img + '" alt="">' : i.emoji;
        return '<button type="button" class="' + (i.sel ? 'sel' : '') + '" data-ic="' + i.key + '" title="' + i.label + '">' + face + '</button>';
      })
      .join('');
    return '<div class="ic-cat"><div class="ic-cat-name">' + c + '</div><div class="icon-grid">' + items + '</div></div>';
  }).join('');
}
