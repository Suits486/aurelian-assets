/**
 * 奥瑞利安大陆 · 正文黑银哥特对话框宿主样式与统一头像同步脚本（随卡内嵌）
 * 配合 src/regex/aurelian-dialogue-box.json 双正则工作：
 * 1. 向宿主 document.head 注入对话框与双语字幕样式（兼容 ST 的 custom- 类前缀与 --mainFontSize）
 * 2. 复用 src/scripts/avatar_engine.js 与状态栏、战斗前端完全一致地解析并渲染玩家/角色头像
 * 3. 流式输出零闪烁双保险：动态 CSS [data-aur-avatar] 缓存 + MutationObserver 微任务同步水合，
 *    避免 ST 流式覆写 .mes_text 时因防抖延迟出现空白闪屏
 * 4. 与状态栏、战斗前端实时同步本地自定义头像（aurelian_custom_avatars_v1 + aurelian:avatars-updated）
 */
(() => {
  'use strict';
  const STYLE_ID = 'aurelian-dialogue-box-style-v1';
  const AVATAR_CSS_ID = 'aurelian-dialogue-avatar-cache-v1';
  const INSTANCE_KEY = '__aurelianDialogueHostCleanup';

  /**
 * 奥瑞利安大陆 · 统一角色头像与立绘渲染引擎（单一真相源）
 * 同时服务：状态栏（statusbar）、正文对话框宿主（dialogue_host）、正文 RPG 战斗前端（battle）
 *
 * 统一契约：
 * 1. 解析优先级：stat_data 角色/玩家立绘 > CHAR_PORTRAIT_URLS > 宿主 localStorage['aurelian_custom_avatars_v1'] > v2 像素头像
 * 2. 外貌融合顺序：真实 stat_data（玩家/角色）字段优先，缺失外貌时才用原典 CHAR-01~09 兜底表补全
 * 3. 跨帧同步：统一读写宿主 window.parent.localStorage，并派发/监听 aurelian:avatars-updated 与 storage 事件
 */
(() => {
  'use strict';

  const CUSTOM_AVATAR_STORAGE_KEY = 'aurelian_custom_avatars_v1';
  const AVATAR_SYNC_EVENT = 'aurelian:avatars-updated';

  // 预留真实图床立绘映射接口（三端共享），例如：阿黛拉: 'https://your-cdn/adela.webp'
  const CHAR_PORTRAIT_URLS = {};

  // 对齐 CHAR-01~CHAR-09 世界书原典外貌（仅当 stat_data 尚未记录该角色外貌时作为兜底）
  const KNOWN_ROLE_HINTS = {
    蕾丝娜: {
      身份势力: '洛伦圣城 · 白羽大圣堂修女',
      外貌衣着: '淡金色长发及腰，天蓝色眼睛，戴白羽大圣堂修女头纱，穿白底金边长袖修女袍',
    },
    阿黛拉: {
      身份势力: '奥斯兰王国 · 银盾骑士团王城巡防骑士',
      外貌衣着: '纯白色长发束成高马尾，琥珀金瞳，穿银白镶蓝边轻甲配修身骑士服',
    },
    赛琳: {
      身份势力: '维斯塔法域 · 星穹总院法阵实践课导师',
      外貌衣着: '雾蓝色长发垂至腰侧，浅绿眼眸，披深蓝金纹宽大导师袍',
    },
    可洛可: {
      身份势力: '维斯塔法域 · 星穹总院高阶学徒',
      外貌衣着: '乌黑短双马尾少女，金色眼眸，戴紫色尖顶法帽，穿紫色星纹法袍',
    },
    克劳迪娅: {
      身份势力: '布兰德帝国 · 北境防务校官',
      外貌衣着: '酒红色长发盘成低髻，灰蓝色眼眸，穿帝国深灰镶暗红滚边制式校官军服与厚重黑灰军大衣',
    },
    米蕾雅: {
      身份势力: '苍穹古林 · 药圃精灵药师',
      外貌衣着: '浅翠绿色长发，精灵尖耳，淡紫红色眼眸，穿浅绿米白藤蔓刺绣精灵长袍',
    },
    佩妮: {
      身份势力: '梅尔维自由同盟 · 魔导杂货铺掌柜兼修理师',
      外貌衣着: '浅栗棕色波波头短发，头顶猫耳，深红色猫眼，穿轻便商旅装与多袋工匠围裙',
    },
    卡莉丝塔: {
      身份势力: '失魔裂谷 · 魔族唯一魔王',
      外貌衣着: '漆黑长发，猩红竖瞳，头戴黑曜暗金尖刺王冠，穿曳地黑紫暗金魔纹长袍',
    },
    莉露米亚: {
      身份势力: '天界 · 唯一创世主宰',
      外貌衣着: '纯白色波波头短发，浅蓝色眼眸，穿纯白鎏金云纱短裙',
    },
    巴林: {
      身份势力: '炉心山脊 · 矮人锻造大师',
      外貌衣着: '红褐浓密大胡子，灰发短须，身着重型皮围裙与锻造铁护臂的大叔',
    },
    莱因哈特: {
      身份势力: '奥斯兰王国 · 白狮王室国王',
      外貌衣着: '银白色狮鬃短发与修剪齐整的银白短须，琥珀金瞳，戴白金狮徽战冠，披深蓝镶金边王室礼服长披风与银白重甲',
    },
    薇奥拉: {
      身份势力: '维斯塔法域 · 七塔议会首席大魔导',
      外貌衣着: '深蓝黑长发挑染银白，深靛蓝眼眸，右眼架黄铜单片星象镜片，披深海蓝鎏金星图法师长袍',
    },
    奥古斯都: {
      身份势力: '洛伦圣城 · 诸神教会大教宗',
      外貌衣着: '雪白长发，浅金色慈和眼眸，头戴白金羽翼礼冠，穿洁白绣金羽纹大教宗长袍',
    },
    索林: {
      身份势力: '炉心山脊 · 矮人炉心王',
      外貌衣着: '浓密赤铜色编辫长发与大胡子，琥珀褐眼，穿黑岩防爆皮围裙与黑钢火纹护肩',
    },
    凯撒琳: {
      身份势力: '梅尔维自由同盟 · 冒险者总公会会长',
      外貌衣着: '蜜金色长卷发，翡翠绿眼眸，戴缀有微型青铜风铃的酒红宽檐礼帽，穿酒红色暗金滚边长风衣',
    },
  };

  const PIX_HAIR_RAMPS = {
    brown:  { h0: '#3b1f14', h1: '#593120', h2: '#7a452d', h3: '#9e5d3e', h4: '#c47c54' },
    black:  { h0: '#161621', h1: '#242536', h2: '#35384f', h3: '#4c516e', h4: '#6c7396' },
    gold:   { h0: '#7a4917', h1: '#ab6f24', h2: '#de9f38', h3: '#f5ca62', h4: '#ffeda3' },
    red:    { h0: '#4f151b', h1: '#7d2028', h2: '#b3343c', h3: '#d95559', h4: '#f58482' },
    silver: { h0: '#555d70', h1: '#7d889e', h2: '#b0bbd0', h3: '#d6e0f0', h4: '#f4f8ff' },
    blue:   { h0: '#182b4d', h1: '#27477a', h2: '#3c6eb0', h3: '#5e9ae0', h4: '#92c7ff' },
    green:  { h0: '#193b27', h1: '#275c3c', h2: '#3c8556', h3: '#5cb076', h4: '#8fd9a3' },
    purple: { h0: '#2a1842', h1: '#44276b', h2: '#653c99', h3: '#8a5cc2', h4: '#b588eb' },
    gray:   { h0: '#323640', h1: '#4d5361', h2: '#727b8c', h3: '#9ba4b5', h4: '#cad2e0' },
    pink:   { h0: '#6b2944', h1: '#9e4266', h2: '#cf698f', h3: '#eb96b5', h4: '#ffc9dd' },
  };

  const PIX_EYE_RAMPS = {
    dark:   { e0: '#1d181e', e1: '#282127', e2: '#362c33' },
    amber:  { e0: '#42200b', e1: '#b86c1b', e2: '#f5c249' },
    blue:   { e0: '#16284f', e1: '#2b66bd', e2: '#73c7ff' },
    green:  { e0: '#143b24', e1: '#2b8048', e2: '#6ce08e' },
    red:    { e0: '#47121b', e1: '#a8283b', e2: '#f2687c' },
    purple: { e0: '#2d164a', e1: '#6c38ad', e2: '#b882ff' },
    gray:   { e0: '#252a36', e1: '#535e73', e2: '#8e9cb5' },
  };

  const PIX_OUTFIT_RAMPS = {
    green:  { c0: '#1a4227', c1: '#28633b', c2: '#3c8a52', c3: '#59ad6c' },
    navy:   { c0: '#19243d', c1: '#273a61', c2: '#3b568a', c3: '#5878b5' },
    purple: { c0: '#26173d', c1: '#412869', c2: '#603e94', c3: '#835cc0' },
    red:    { c0: '#4a151c', c1: '#75232e', c2: '#a63744', c3: '#cf5764' },
    cream:  { c0: '#786958', c1: '#a69683', c2: '#d6c8b6', c3: '#f2eadc' },
    steel:  { c0: '#353e4f', c1: '#55637a', c2: '#8293ad', c3: '#b4c4db' },
    brown:  { c0: '#382113', c1: '#57351f', c2: '#7a4d2f', c3: '#9e6944' },
    black:  { c0: '#171821', c1: '#262836', c2: '#393d52', c3: '#525873' },
    teal:   { c0: '#143b42', c1: '#1e5c66', c2: '#2e8794', c3: '#4eb5c2' },
  };

  const PIX_TRIM_RAMPS = {
    leather: { t0: '#361c10', t1: '#5c331d', t2: '#8a5232' },
    gold:    { t0: '#6e4514', t1: '#b87d28', t2: '#f5cc5d' },
    silver:  { t0: '#454f61', t1: '#7d8ba3', t2: '#d2ddef' },
    crimson: { t0: '#54141e', t1: '#942435', t2: '#e04a60' },
  };

  const PIX_SKIN = {
    s0: '#c2805e', s1: '#dea07c', s2: '#f7c5a1', s3: '#ffe0c4',
    u0: '#a3917c', u1: '#f0e4cf', O: '#181621',
  };

  const PIX_HEAD_SLIM = [
    '..111111111111..',
    '..122222222221..',
    '..223222223222..',
    '1222222222222221',
    '1022222222222201',
    '1022222222222201',
    '.12222222222221.',
    '..222222222222..',
    '..O1222222221O..',
    '...O11222211O...',
    '....OOOOOOOO....',
  ];
  const PIX_NECK_SLIM = ['O0000O', 'O1221O', '.2222.'];
  const PIX_EYES_M = ['00....00', '00....00', '01....01', '12....12'];
  const PIX_EYES_F = ['O00....00O', '.00....00.', '.01....01.', '.21....12.'];

  const PIX_HAIRS = {
    short_messy: {
      backOx: 6, backOy: 15,
      back: ['.00..............00.', '.01..............10.', '..01............10..', '..001..........100..', '...00..........00...', '....0..........0....'],
      frontOx: 5, frontOy: 2,
      front: [
        '.......222..222.......', '.....222222222222.....', '....22322122212222....', '...2222222222222222...',
        '..223222222222223222..', '..234232422422432422..', '.22323223223222322222.', '2222222222222222222222',
        '.12221222122122212221.', '.12111221122112211121.', '..11.121.1221.121.11..', '..10.11...11...11.01..',
        '..00.0....0.....0.00..', '..0................0..',
      ],
    },
    short_swept: {
      backOx: 7, backOy: 15,
      back: ['00..............00', '.01............10.', '..00..........00..', '...0..........0...'],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232222222.....', '....22222222322222....', '...2232222222222222...',
        '..223322332233222222..', '..234432443244323222..', '.22223222222232222222.', '.22222222222222222221.',
        '..122222222212222221..', '..122111222112222111..', '..111...1221.121..11..', '..10.....11...1....0..',
        '..00...............0..',
      ],
    },
    bob: {
      backOx: 5, backOy: 12,
      back: [
        '..11..............11..', '.121..............121.', '.121..............121.', '.121..............121.',
        '.121..............121.', '.1211............1121.', '..1221..........1221..', '..11221........12211..',
        '...0111........1110...', '....00..........00....',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '.22................22.', '..21..............12..',
        '..11..............11..', '...0..............0...',
      ],
    },
    long_wave: {
      backOx: 4, backOy: 11,
      back: [
        '...11..............11...', '..121..............121..', '..121..............121..', '..121..............121..',
        '..121..............121..', '..121..............121..', '..1211............1121..', '...1211..........1121...',
        '...12211........11221...', '...112211......112211...', '..11221111111111112211..', '..12211111111111111221..',
        '.1221111111111111111221.', '.1211111111111111111121.', '.1211111111111111111121.', '.1111111111111111111111.',
        '.0111111111111111111110.', '..01111111111111111110..', '..01101111111111110110..', '...00.011111111110.00...',
        '......001111111100......', '.......0011111100.......', '........00011000........',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '.21................12.', '.22................22.',
        '.22................22.', '..22..............22..', '..121............121..', '..121............121..',
        '...21............12...', '...11............11...', '....1............1....',
      ],
    },
    twin_tails: {
      backOx: 3, backOy: 9,
      back: [
        '..12..................21..', '.1231................1321.', '.1221................1221.', '1221..................1221',
        '1221..................1221', '1211..................1121', '1211..................1121', '1211..................1121',
        '.121..................121.', '.121..................121.', '.111..................111.', '.110..................011.',
        '..10..................01..', '..00..................00..', '...0..................0...',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '..1................1..',
      ],
    },
    ponytail: {
      backOx: 4, backOy: 6,
      back: [
        '....................122.', '...................12321', '....................1221', '....................1221',
        '....................1211', '...................1211.', '...................1211.', '...................1210.',
        '....................121.', '....................121.', '....................111.', '.....................11.',
        '.....................10.', '......................0.',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '..1................1..',
      ],
    },
  };

  const PIX_OUTFITS = {
    adventurer: [
      '.........t1....1t.........', '.......TTt2t..t2tTT.......', '......t1t22tuut22t1t......', '.....d12222tUUt22221d.....',
      '....1d2O222tddt222O2d1....', '....121O221tTUt122O121....', '...1231O222tddt222O1321...', '...1231O2222OO2222O1321...',
      '..1231.O2222222222O.1321..', '..1221.O2222222222O.1221..', '..1221.O2111111112O.1221..', '.1221..Ot111TT111tO..1221.',
      '.1121..Od000TT000dO..1211.', '.1121..O2222222222O..1211.', '.0110..O2222222222O..0110.', '..ss...O1222222221O...ss..',
      '.......O1122222211O.......', '.......O0112222110O.......', '.......O0011111100O.......',
    ],
    mage: [
      '.........u1....1u.........', '.......TTuuUuuUuuTT.......', '......t122uuRRuu221t......', '.....122221tRRt122221.....',
      '....1231O11TttT11O1321....', '....1231O222TT222O1321....', '...1231.O232TT232O.1321...', '...1221.O222TT222O.1221...',
      '..1221..O222TT222O..1221..', '..1221..O122TT221O..1221..', '..1121..OTTTTTTTTO..1211..', '.1121...Otd1TT1dtO...1211.',
      '.1121...O222TT222O...1211.', '.0110..O2232TT2322O..0110.', '..ss...O2222TT2222O...ss..', '......O12222TT22221O......',
      '......O11222TT22211O......', '.....O011222TT222110O.....', '.....O001111TT111100O.....',
    ],
    armor: [
      '.........T1....1T.........', '.......TT22t..t22TT.......', '.....TT2322tRRt2232TT.....', '....t232222tRRt222232t....',
      '....122O2322TT2232O221....', '...1231O2222TT2222O1321...', '...1221O2222TT2222O1221...', '..1221.O1222TT2221O.1221..',
      '..1121.O1122TT2211O.1211..', '..1121.O1112TT2111O.1211..', '.1121..OTTTTTTTTTTO..1211.', '.1111..Od00tTTt00dO..1111.',
      '.0110..O1222TT2221O..0110.', '.0010..O1222TT2221O..0100.', '..ss...O1122TT2211O...ss..', '.......O1122TT2211O.......',
      '.......O0112TT2110O.......', '.......O0011TT1100O.......', '.......O0001TT1000O.......',
    ],
    cleric: [
      '.........TT....TT.........', '.......uuTTuuuuTTuu.......', '......u222uTTTTu222u......', '.....122222uTTu222221.....',
      '....1231O222TT222O1321....', '....1231O22TTTT22O1321....', '...1231.O222TT222O.1321...', '...1221.O222TT222O.1221...',
      '..1221..O222TT222O..1221..', '..1221..O122TT221O..1221..', '..1121..OTTTTTTTTO..1211..', '.1121...O222TT222O...1211.',
      '.1121...O222TT222O...1211.', '.0110..O2232TT2322O..0110.', '..ss...O2222TT2222O...ss..', '......O12222TT22221O......',
      '......O11222TT22211O......', '.....O011222TT222110O.....', '.....O001111TT111100O.....',
    ],
  };

  function isPlainObj(v) {
    return Boolean(v && typeof v === 'object' && !Array.isArray(v));
  }

  function hashNameStr(str) {
    let h = 2166136261;
    const s = String(str || 'traveler');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getHostWindow() {
    try {
      if (typeof window !== 'undefined' && window.parent && window.parent !== window && window.parent.document) {
        return window.parent;
      }
    } catch (_e) {}
    return typeof window !== 'undefined' ? window : globalThis;
  }

  function getSharedStorage() {
    const hw = getHostWindow();
    try {
      if (hw && hw.localStorage) return hw.localStorage;
    } catch (_e) {}
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (_e) {}
    return null;
  }

  let memoryCustomAvatars = {};

  function loadCustomAvatars() {
    const st = getSharedStorage();
    if (st) {
      try {
        const raw = st.getItem(CUSTOM_AVATAR_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isPlainObj(parsed)) {
            memoryCustomAvatars = { ...parsed };
            return memoryCustomAvatars;
          }
        }
        return {};
      } catch (_e) {}
    }
    return { ...memoryCustomAvatars };
  }

  function notifyAvatarChanged() {
    const hw = getHostWindow();
    const targets = new Set();
    if (typeof window !== 'undefined') targets.add(window);
    if (hw) targets.add(hw);
    targets.forEach((win) => {
      try {
        if (typeof win.CustomEvent === 'function' && typeof win.dispatchEvent === 'function') {
          win.dispatchEvent(new win.CustomEvent(AVATAR_SYNC_EVENT, { detail: { ts: Date.now() } }));
        }
      } catch (_e) {}
    });
  }

  function saveCustomAvatars(obj) {
    const next = isPlainObj(obj) ? { ...obj } : {};
    memoryCustomAvatars = next;
    const st = getSharedStorage();
    if (st) {
      try {
        st.setItem(CUSTOM_AVATAR_STORAGE_KEY, JSON.stringify(next));
      } catch (_e) {}
    }
    notifyAvatarChanged();
    return next;
  }

  function setCustomAvatar(name, dataUrl) {
    const base = resolveBaseName(name);
    const map = loadCustomAvatars();
    if (dataUrl) {
      map[base] = dataUrl;
      if (name && name !== base) map[name] = dataUrl;
    } else {
      delete map[base];
      if (name) delete map[name];
    }
    return saveCustomAvatars(map);
  }

  function clearCustomAvatars() {
    return saveCustomAvatars({});
  }

  function subscribeAvatarUpdates(callback) {
    if (typeof callback !== 'function') return () => {};
    const hw = getHostWindow();
    const onCustom = () => {
      try { callback(); } catch (_e) {}
    };
    const onStorage = (ev) => {
      if (!ev || !ev.key || ev.key === CUSTOM_AVATAR_STORAGE_KEY) {
        try { callback(); } catch (_e) {}
      }
    };
    const cleanups = [];
    const bindTarget = (win) => {
      if (!win || typeof win.addEventListener !== 'function') return;
      try {
        win.addEventListener(AVATAR_SYNC_EVENT, onCustom);
        win.addEventListener('storage', onStorage);
        cleanups.push(() => {
          try { win.removeEventListener(AVATAR_SYNC_EVENT, onCustom); } catch (_e) {}
          try { win.removeEventListener('storage', onStorage); } catch (_e) {}
        });
      } catch (_e) {}
    };
    if (typeof window !== 'undefined') bindTarget(window);
    if (hw && hw !== window) bindTarget(hw);
    return () => {
      while (cleanups.length) cleanups.pop()();
    };
  }

  function resolveBaseName(rawName, statData) {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    if (statData?.玩家?.基础档案?.姓名 === clean) return clean;
    if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[clean]) return clean;
    if (KNOWN_ROLE_HINTS[clean]) return clean;
    if (clean.includes('·')) {
      const tail = clean.split('·').pop().trim();
      if (tail) {
        if (statData?.玩家?.基础档案?.姓名 === tail) return tail;
        if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[tail]) return tail;
        if (KNOWN_ROLE_HINTS[tail]) return tail;
        return tail;
      }
    }
    return clean;
  }

  function hasDescriptiveText(obj) {
    if (!isPlainObj(obj)) return false;
    return Boolean(
      (typeof obj.外貌衣着 === 'string' && obj.外貌衣着.trim())
      || (isPlainObj(obj.外观) && ((obj.外观.外貌简述 && String(obj.外观.外貌简述).trim()) || (obj.外观.当前穿着 && String(obj.外观.当前穿着).trim())))
    );
  }

  function resolveHintAndStateUrl(rawName, explicitHint, statData) {
    const clean = String(rawName || '').trim();
    const baseName = resolveBaseName(clean, statData);
    let fromStat = null;
    let stateUrl = '';

    if (isPlainObj(statData)) {
      const playerName = String(statData.玩家?.基础档案?.姓名 || '').trim();
      if (playerName && (clean === playerName || baseName === playerName)) {
        fromStat = statData.玩家;
        if (typeof statData.玩家?.外观?.立绘 === 'string') {
          stateUrl = statData.玩家.外观.立绘.trim();
        }
      } else if (isPlainObj(statData.角色)) {
        const ch = statData.角色[clean] || statData.角色[baseName] || null;
        if (isPlainObj(ch)) {
          fromStat = ch;
          if (typeof ch.立绘 === 'string') stateUrl = ch.立绘.trim();
        }
      }
    }

    if (!stateUrl && isPlainObj(explicitHint)) {
      if (typeof explicitHint.立绘 === 'string' && explicitHint.立绘.trim()) {
        stateUrl = explicitHint.立绘.trim();
      } else if (typeof explicitHint.外观?.立绘 === 'string' && explicitHint.外观.立绘.trim()) {
        stateUrl = explicitHint.外观.立绘.trim();
      }
    }

    const fallback = KNOWN_ROLE_HINTS[baseName] || null;
    // 优先级：真实 stat_data > 显式传入 hint > 原典兜底表（不覆盖真实外貌）
    let mergedHint = null;
    if (fromStat && hasDescriptiveText(fromStat)) {
      mergedHint = isPlainObj(explicitHint) ? { ...explicitHint, ...fromStat } : fromStat;
    } else if (isPlainObj(explicitHint) && hasDescriptiveText(explicitHint)) {
      mergedHint = fromStat ? { ...fromStat, ...explicitHint } : explicitHint;
    } else if (fallback) {
      mergedHint = {
        ...fallback,
        ...(isPlainObj(explicitHint) ? explicitHint : {}),
        ...(fromStat || {}),
        外貌衣着: (fromStat?.外貌衣着 && String(fromStat.外貌衣着).trim())
          || (explicitHint?.外貌衣着 && String(explicitHint.外貌衣着).trim())
          || fallback.外貌衣着,
        身份势力: (fromStat?.身份势力 && String(fromStat.身份势力).trim())
          || (explicitHint?.身份势力 && String(explicitHint.身份势力).trim())
          || fallback.身份势力,
      };
    } else {
      mergedHint = fromStat || (isPlainObj(explicitHint) ? explicitHint : null);
    }

    return { baseName, hintObj: mergedHint, stateUrl };
  }

  function parseAppearanceProfile(rawName, hintObj) {
    const baseName = resolveBaseName(rawName);
    const h = hashNameStr(baseName || rawName);
    const bodyParts = [];
    const hairFirstParts = [];
    const outfitParts = [];

    if (isPlainObj(hintObj)) {
      if (isPlainObj(hintObj.基础档案)) {
        bodyParts.push(hintObj.基础档案.性别, hintObj.基础档案.种族, hintObj.基础档案.身份头衔);
      }
      if (isPlainObj(hintObj.外观)) {
        if (hintObj.外观.外貌简述) {
          bodyParts.push(hintObj.外观.外貌简述);
          hairFirstParts.push(hintObj.外观.外貌简述);
        }
        if (hintObj.外观.当前穿着) {
          bodyParts.push(hintObj.外观.当前穿着);
          outfitParts.push(hintObj.外观.当前穿着);
        }
      }
      if (hintObj.外貌衣着) {
        bodyParts.push(hintObj.外貌衣着);
        hairFirstParts.push(hintObj.外貌衣着);
        outfitParts.push(hintObj.外貌衣着);
      }
      if (hintObj.身份势力) bodyParts.push(hintObj.身份势力);
      if (hintObj.职务) bodyParts.push(hintObj.职务);
      if (hintObj.简评) bodyParts.push(hintObj.简评);
    }

    const text = [baseName, ...bodyParts].filter(Boolean).join(' ');
    const hairText = hairFirstParts.filter(Boolean).join(' ') || text;
    const outfitText = outfitParts.filter(Boolean).join(' ') || text;

    // 1. 性别识别（显式词 > 西幻常见人名尾字倾向 > 名字哈希兜底）
    let gender = (h % 2 === 0) ? 'male' : 'female';
    const explicitGender = String(hintObj?.基础档案?.性别 || '').trim();
    if (/女/.test(explicitGender)) {
      gender = 'female';
    } else if (/男/.test(explicitGender)) {
      gender = 'male';
    } else if (/[女妹姐娘姨]|少女|修女|魔女|双马尾|礼裙|长裙|短裙|窈窕|丰腴|姑娘|学姐|女官|王女|女王|老奶|老婆婆|老妪|祭司|校官|魔王|创世主宰/.test(text)) {
      gender = 'female';
    } else if (/[男叔哥兄汉]|青年|少年|大叔|胡子|短须|战酋|铁匠|管家|老爷|先生|公子|大爷|退休|老[A-Za-z\u4e00-\u9fa5]/.test(text)) {
      gender = 'male';
    } else if (/[拉娜琳娅妮特亚音莉薇芙梅莎雅黛洛可塔]$/.test(baseName)) {
      gender = 'female';
    } else if (/[林多姆宾文尔克斯雷恩格德]$/.test(baseName)) {
      gender = 'male';
    }

    // 2. 发色识别（优先匹配明确发色表达，防止服装颜色污染发色）
    const fallbackHairs = gender === 'male'
      ? ['brown', 'black', 'gold', 'gray', 'silver', 'red']
      : ['brown', 'black', 'gold', 'red', 'silver', 'blue', 'green', 'purple'];
    let hairColor = fallbackHairs[h % fallbackHairs.length];
    if (/黑紫(?:色)?(?:长|短|微卷|波波)?发|紫发/.test(hairText)) hairColor = 'purple';
    else if (/漆黑(?:长|短)?发|乌黑(?:柔顺|短|长|利落)?(?:的)?(?:头发|短发|长发|双马尾|马尾)|黑发|乌发|墨发/.test(hairText)) hairColor = 'black';
    else if (/纯白(?:色)?(?:波波头)?(?:短|长)?发|银白|银灰|银发|白发/.test(hairText)) hairColor = 'silver';
    else if (/雾蓝|蓝发|海蓝(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'blue';
    else if (/浅?翠绿(?:色)?(?:长|短)?发|银绿|绿发/.test(hairText)) hairColor = 'green';
    else if (/淡金(?:色)?(?:长|短)?发|金发|亚麻(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'gold';
    else if (/酒红(?:色)?(?:长|短)?发|红褐(?:双马尾|长发|短发|浓密)|红发|赤发|绯红(?:长|短)?发|绯发/.test(hairText)) hairColor = 'red';
    else if (/粉发|樱发/.test(hairText)) hairColor = 'pink';
    else if (/浅?栗棕|棕褐|棕发|栗发|褐发/.test(hairText)) hairColor = 'brown';
    else if (/灰发|退休|老[A-Za-z\u4e00-\u9fa5]/.test(text)) hairColor = 'gray';

    // 3. 瞳色识别（优先明确瞳/眼/眸修饰，防止服饰“暗金/深红”等误污染）
    const eyeKeys = Object.keys(PIX_EYE_RAMPS);
    let eyeColor = eyeKeys[(h >>> 4) % eyeKeys.length];
    if (/琥珀|金瞳|金色眼眸|暗金(?:瞳|眼|眸)/.test(text)) eyeColor = 'amber';
    else if (/灰蓝(?:色)?(?:眼|瞳|眸)|天蓝(?:色)?(?:眼|瞳|眸)?|浅蓝(?:色)?(?:眼|瞳|眸)|蓝瞳|蓝眼|碧瞳/.test(text)) eyeColor = 'blue';
    else if (/淡紫红(?:色)?(?:眼|瞳|眸)|紫瞳|紫眼|紫眸/.test(text)) eyeColor = 'purple';
    else if (/浅绿(?:色)?(?:眼|瞳|眸)|碧绿(?:大)?(?:眼|瞳|眸)|绿瞳|翠瞳|绿眼/.test(text)) eyeColor = 'green';
    else if (/猩红(?:竖)?(?:瞳|眼|眸)?|深红(?:色)?(?:猫)?(?:眼|瞳|眸)|红瞳|红眸|绯瞳|赤瞳/.test(text)) eyeColor = 'red';
    else if (/冷灰(?:眼|瞳|眸)|灰眸|冷眸|银眸/.test(text)) eyeColor = 'gray';
    else if (/黑眸|黑瞳|棕瞳/.test(text)) eyeColor = 'dark';

    // 4. 发型识别
    let hairStyle = gender === 'female'
      ? (['long_wave', 'bob', 'ponytail', 'twin_tails'][(h >>> 8) % 4])
      : (['short_messy', 'short_swept'][(h >>> 8) % 2]);
    if (/双马尾/.test(text)) hairStyle = 'twin_tails';
    else if (/波波头|齐耳/.test(text)) hairStyle = 'bob';
    else if (/马尾/.test(text)) hairStyle = 'ponytail';
    else if (/长发|及腰|垂至腰|垂过|低髻/.test(text)) hairStyle = 'long_wave';
    else if (/短发/.test(text)) hairStyle = gender === 'female' ? 'bob' : 'short_swept';

    // 5. 服装与主色识别
    let outfit = gender === 'female' ? 'mage' : 'adventurer';
    if (/修女|圣堂|教会/.test(text)) outfit = 'cleric';
    else if (/骑士|银甲|轻甲|校官|军官|军服|军团|铁甲|卫兵|战酋|重装/.test(text)) outfit = 'armor';
    else if (/法师|法袍|魔导|导师|学徒|礼服|礼裙|短裙|云纱|长袍|紫袍|议会|祭司|魔王|创世/.test(text)) outfit = 'mage';
    else if (/旅人|冒险|风衣|围裙|商旅|商贩|掌柜|老板|锻造|麻布|猎/.test(text)) outfit = 'adventurer';

    const outfitKeys = Object.keys(PIX_OUTFIT_RAMPS);
    let outfitColor = outfitKeys[(h >>> 12) % outfitKeys.length];
    if (/黑紫|紫袍|紫色(?:星纹)?法袍|深紫|蓝紫/.test(outfitText)) outfitColor = 'purple';
    else if (/深灰|白银|银白|银甲|铁甲|铁护/.test(outfitText)) outfitColor = 'steel';
    else if (/白底|修女袍|纯白鎏金|云纱|轻纱|珍珠/.test(outfitText)) outfitColor = 'cream';
    else if (/黑金|黑灰|深色|黑袍/.test(outfitText)) outfitColor = 'black';
    else if (/深蓝|蓝袍|海蓝|藏灰|灰蓝/.test(outfitText)) outfitColor = 'navy';
    else if (/浅绿米白|叶纹|绿袍|绿衣|巡林/.test(outfitText)) outfitColor = 'green';
    else if (/红披风|红衣|深红马甲|暗红/.test(outfitText)) outfitColor = 'red';
    else if (/皮围裙|工匠围裙|商旅|麻布|棕|酒馆/.test(outfitText)) outfitColor = 'brown';

    let trimColor = 'leather';
    if (/金边|金纹|鎏金|暗金|黑金|礼服|圣堂|修女|议会|魔导|法袍|导师袍/.test(text) || outfit === 'cleric' || outfit === 'mage') trimColor = 'gold';
    else if (/银白|白银|银甲|骑士|秘银/.test(text) || outfit === 'armor') trimColor = 'silver';
    else if (/红披风|暗红滚边/.test(text)) trimColor = 'crimson';

    // 6. 种族与配件识别
    const acc = {
      elf: /精灵|尖耳/.test(text),
      beastEars: /猫耳|狐耳|狼耳|兽人|亚人/.test(text),
      horns: /魔王|魔族|双角|尖刺王冠/.test(text),
      witchHat: /尖顶帽|尖顶法帽|法帽|紫帽|巫师帽|法师帽/.test(text),
      veil: /修女|头纱/.test(text),
      beard: /胡子|短须|大胡子/.test(text),
      glasses: /眼镜/.test(text),
      ribbon: gender === 'female' && !/修女|军官|校官|魔王|骑士/.test(text) && ((h >>> 16) % 3 === 0 || /少女|礼裙|缎带/.test(text)),
    };

    const bgByOutfit = {
      purple: ['#2b203d', '#130e1e'],
      navy:   ['#1c2a40', '#0e1522'],
      green:  ['#1d3125', '#0e1a13'],
      red:    ['#391d22', '#180c0f'],
      steel:  ['#242b3a', '#10141e'],
      cream:  ['#312a21', '#17130e'],
      brown:  ['#312218', '#160f0a'],
      black:  ['#242430', '#101018'],
      teal:   ['#18303b', '#0b171d'],
    };

    return {
      gender,
      hairColor,
      eyeColor,
      hairStyle,
      outfit,
      outfitColor,
      trimColor,
      accentColor: outfitColor === 'red' ? 'gold' : 'crimson',
      acc,
      bgGrad: bgByOutfit[outfitColor] || ['#282320', '#13100e'],
    };
  }

  const PIX_SVG_CACHE = new Map();

  function renderPixelAvatarSvg(rawName, hintObj, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const gridH = Number(o.gridH) || 32;
    const displayW = Number(o.displayW || o.size) || 70;
    const displayH = Number(o.displayH || o.size) || displayW;
    const par = o.preserveAspectRatio || 'xMidYMid slice';

    const baseName = resolveBaseName(rawName);
    const profile = parseAppearanceProfile(baseName, hintObj);
    const cacheKey = `${baseName}|${gridH}|${displayW}|${displayH}|${par}|${JSON.stringify(profile)}`;
    if (PIX_SVG_CACHE.has(cacheKey)) return PIX_SVG_CACHE.get(cacheKey);

    const w = 32;
    const h = gridH;
    const grid = Array.from({ length: h }, () => Array(w).fill(null));
    const paint = (ox, oy, rows, legend) => {
      for (let y = 0; y < rows.length; y++) {
        const line = rows[y];
        for (let x = 0; x < line.length; x++) {
          const ch = line[x];
          if (ch === '.' || ch === ' ') continue;
          const gx = ox + x;
          const gy = oy + y;
          if (gy >= 0 && gy < h && gx >= 0 && gx < w) grid[gy][gx] = legend[ch] || ch;
        }
      }
    };

    const H = PIX_HAIR_RAMPS[profile.hairColor] || PIX_HAIR_RAMPS.brown;
    const E = PIX_EYE_RAMPS[profile.eyeColor] || PIX_EYE_RAMPS.dark;
    const C = PIX_OUTFIT_RAMPS[profile.outfitColor] || PIX_OUTFIT_RAMPS.green;
    const T = PIX_TRIM_RAMPS[profile.trimColor] || PIX_TRIM_RAMPS.leather;
    const R = PIX_TRIM_RAMPS[profile.accentColor] || PIX_TRIM_RAMPS.crimson;

    const hairMap = { '0': H.h0, '1': H.h1, '2': H.h2, '3': H.h3, '4': H.h4 };
    const skinMap = { '0': PIX_SKIN.s0, '1': PIX_SKIN.s1, '2': PIX_SKIN.s2, '3': PIX_SKIN.s3, O: PIX_SKIN.O };
    const eyeMap  = { '0': E.e0, '1': E.e1, '2': E.e2, O: PIX_SKIN.O };
    const bodyMap = {
      '0': C.c0, '1': C.c1, '2': C.c2, '3': C.c3,
      d: T.t0, t: T.t1, T: T.t2, u: PIX_SKIN.u1, U: PIX_SKIN.u0, s: PIX_SKIN.s2, R: R.t2, O: PIX_SKIN.O,
    };

    const hairSpec = PIX_HAIRS[profile.hairStyle] || PIX_HAIRS.short_messy;

    // 1. 修女头纱底层 / 后发层
    if (profile.acc.veil) {
      paint(5, 3, [
        '.....111111111111.....', '....12222222222221....', '...1222222222222221...', '...122............221...',
        '..122..............221..', '..121..............121..', '..121..............121..', '..121..............121..',
        '..121..............121..', '..121..............121..', '..121..............121..', '..111..............111..',
        '...11..............11...', '...11..............11...',
      ], { '1': '#c7bba6', '2': '#f2eadc' });
    }
    paint(hairSpec.backOx, hairSpec.backOy, hairSpec.back, hairMap);

    // 2. 纤细外展服饰层
    paint(3, 23, PIX_OUTFITS[profile.outfit] || PIX_OUTFITS.adventurer, bodyMap);

    // 3. 脖子与 12px 瘦鹅蛋脸
    paint(13, 22, PIX_NECK_SLIM, skinMap);
    paint(8, 11, PIX_HEAD_SLIM, skinMap);

    // 精灵尖耳
    if (profile.acc.elf) {
      paint(6, 14, ['32................23', '21................12'], skinMap);
    }

    // 4. 眼睛（含单边眼镜与胡须）
    if (profile.gender === 'female') {
      paint(11, 14, PIX_EYES_F, eyeMap);
    } else {
      paint(12, 14, PIX_EYES_M, eyeMap);
    }
    if (profile.acc.glasses) {
      paint(17, 13, ['TTT', 'T.T', 'T.T', 'TTT'], { T: PIX_TRIM_RAMPS.gold.t2 });
    }
    if (profile.acc.beard) {
      paint(11, 18, ['..111111..', '.12222221.', '..011110..'], hairMap);
    }

    // 5. 前发与刘海
    paint(hairSpec.frontOx, hairSpec.frontOy, hairSpec.front, hairMap);

    // 6. 顶饰：兽耳 / 魔角 / 巫师帽 / 蝴蝶结
    if (profile.acc.beastEars) {
      paint(7, 2, ['12..............21', '12p............p21', '122p..........p221'], { '1': H.h1, '2': H.h2, p: '#e8a5a8' });
    }
    if (profile.acc.horns) {
      paint(6, 1, ['2...............2', '21.............12', '.21...........12.', '..10.........01..'], { '0': '#7a685c', '1': '#b8a596', '2': '#e8dfd5' });
    }
    if (profile.acc.witchHat) {
      paint(5, 0, [
        '..........21..........', '.........221..........', '........22211.........', '.......2222111........',
        '......222221111.......', '.....1TTTTTTTT11......', '..122222222222222221..',
      ], { '1': C.c1, '2': C.c2, T: PIX_TRIM_RAMPS.gold.t2 });
    } else if (profile.acc.ribbon) {
      paint(18, 5, ['.22.22', '21T212', '.2112.', '..1.1.'], { '1': R.t1, '2': R.t2, T: PIX_TRIM_RAMPS.gold.t2 });
    }

    // 7. 自动 1px 外轮廓深描边
    const toOutline = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== null) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && grid[ny][nx] !== null && grid[ny][nx] !== PIX_SKIN.O) {
            toOutline.push([x, y]);
            break;
          }
        }
      }
    }
    for (const [x, y] of toOutline) grid[y][x] = PIX_SKIN.O;

    const rects = [];
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        const c = grid[y][x];
        if (!c) { x++; continue; }
        let run = 1;
        while (x + run < w && grid[y][x + run] === c) run++;
        rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${c}"/>`);
        x += run;
      }
    }

    const gid = `aurpx_${hashNameStr(cacheKey).toString(36)}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="aur-pixel-svg" viewBox="0 0 ${w} ${h}" width="${displayW}" height="${displayH}" preserveAspectRatio="${par}"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${profile.bgGrad[0]}"/><stop offset="100%" stop-color="${profile.bgGrad[1]}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${gid})"/>${rects.join('')}</svg>`;
    if (PIX_SVG_CACHE.size > 200) PIX_SVG_CACHE.clear();
    PIX_SVG_CACHE.set(cacheKey, svg);
    return svg;
  }

  function isSafeImageUrl(url) {
    if (typeof url !== 'string') return false;
    const s = url.trim();
    if (!s) return false;
    return /^(?:https?:\/\/|data:image\/|\.{0,2}\/)/i.test(s);
  }

  function resolveAvatar(rawName, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const { baseName, hintObj, stateUrl } = resolveHintAndStateUrl(rawName, o.hintObj, o.statData);
    const clean = String(rawName || '').trim();
    const explicitStateUrl = typeof o.stateUrl === 'string' ? o.stateUrl.trim() : '';

    const presetUrl = (isSafeImageUrl(explicitStateUrl) && explicitStateUrl)
      || (isSafeImageUrl(stateUrl) && stateUrl)
      || (isSafeImageUrl(CHAR_PORTRAIT_URLS[clean]) && CHAR_PORTRAIT_URLS[clean].trim())
      || (isSafeImageUrl(CHAR_PORTRAIT_URLS[baseName]) && CHAR_PORTRAIT_URLS[baseName].trim())
      || '';

    if (presetUrl) {
      return { mode: 'portrait', url: presetUrl, isPreset: true, isCustom: false, baseName, hintObj };
    }

    const customMap = loadCustomAvatars();
    const rawCustom = (typeof customMap[clean] === 'string' && customMap[clean].trim())
      || (typeof customMap[baseName] === 'string' && customMap[baseName].trim())
      || '';
    if (isSafeImageUrl(rawCustom)) {
      return { mode: 'custom', url: rawCustom, isPreset: false, isCustom: true, baseName, hintObj };
    }

    return { mode: 'pixel', url: '', isPreset: false, isCustom: false, baseName, hintObj };
  }

  function renderAvatarInto(container, rawName, opts) {
    if (!container) return null;
    const o = isPlainObj(opts) ? opts : {};
    const doc = container.ownerDocument || document;
    const info = resolveAvatar(rawName, o);
    const svgOpts = {
      gridH: o.gridH || 32,
      displayW: o.displayW || o.size || 70,
      displayH: o.displayH || o.size || 70,
      preserveAspectRatio: o.preserveAspectRatio || 'xMidYMid slice',
    };

    container.textContent = '';
    if (info.url) {
      const img = doc.createElement('img');
      img.decoding = 'sync';
      img.src = info.url;
      img.alt = o.alt || `${rawName || info.baseName}头像`;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.objectPosition = 'center top';
      img.style.display = 'block';
      img.addEventListener('error', () => {
        container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
      });
      container.appendChild(img);
    } else {
      container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
    }
    return info;
  }

  const engine = {
    CUSTOM_AVATAR_STORAGE_KEY,
    AVATAR_SYNC_EVENT,
    CHAR_PORTRAIT_URLS,
    KNOWN_ROLE_HINTS,
    PIX_HAIR_RAMPS,
    PIX_EYE_RAMPS,
    PIX_OUTFIT_RAMPS,
    PIX_TRIM_RAMPS,
    getHostWindow,
    hashNameStr,
    resolveBaseName,
    resolveHintAndStateUrl,
    parseAppearanceProfile,
    renderPixelAvatarSvg,
    loadCustomAvatars,
    saveCustomAvatars,
    setCustomAvatar,
    clearCustomAvatars,
    subscribeAvatarUpdates,
    resolveAvatar,
    renderAvatarInto,
  };

  globalThis.AurelianAvatarEngine = engine;
})();


  const AVATAR_ENGINE = globalThis.AurelianAvatarEngine;
  const hw = AVATAR_ENGINE.getHostWindow();
  function hostDoc() {
    try { return hw.document || document; } catch (_e) { return document; }
  }

  if (typeof hw[INSTANCE_KEY] === 'function') {
    try { hw[INSTANCE_KEY](); } catch (_e) {}
  }

  const PRIMARY_CDN = "https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main";
  const ACTIVE_CDN = (typeof globalThis.__aurelianCdnBase === 'string' && globalThis.__aurelianCdnBase)
    || (hw && typeof hw.__aurelianCdnBase === 'string' && hw.__aurelianCdnBase)
    || PRIMARY_CDN;
  const DIALOGUE_CSS = ACTIVE_CDN === PRIMARY_CDN
    ? ":root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     =================================================================== */\n  .aur-dlg-row {\n    position: relative;\n    margin: 34px 0 18px;\n    width: 100%;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .aur-dlg-row *,\n  .aur-dlg-row *::before,\n  .aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 主框体：黑桃/梅花暗纹底砖 + 银白哥特雕花九宫格覆盖层 + 左侧满高无框头像 flex 布局 */\n  .aur-dlg-card {\n    position: relative;\n    width: 100%;\n    min-height: 128px;\n    display: flex;\n    align-items: stretch;\n    background-color: var(--aur-dlg-bg);\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(28, 32, 42, 0.2) 0%, rgba(5, 6, 9, 0.42) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n    background-size: 100% 100%, 98px 94px;\n    background-repeat: no-repeat, repeat;\n    border-radius: 5px;\n    box-shadow:\n      0 8px 20px rgba(0, 0, 0, 0.65),\n      inset 0 0 10px rgba(0, 0, 0, 0.36);\n  }\n\n  /* 人物心里话对话框：冷银蓝微光暗底，与开口发言一眼区分 */\n  .aur-dlg-row.is-thought .aur-dlg-card {\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(54, 68, 104, 0.24) 0%, rgba(7, 9, 16, 0.5) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n  }\n\n  /* 银白哥特雕花九宫格边框（独立伪元素，任意宽高拉伸零失真、自然压住头像外沿） */\n  .aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    border: 20px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-9slice.webp');\n    border-image-slice: 42;\n    border-image-width: 20px;\n    border-image-repeat: round;\n    border-radius: 5px;\n    z-index: 4;\n  }\n\n  /* 顶部突出名牌（抬高并收敛投影，彻底避免遮挡首行文字） */\n  .aur-dlg-plate {\n    position: absolute;\n    top: -24px;\n    left: 132px;\n    z-index: 5;\n    min-width: 142px;\n    max-width: calc(100% - 148px);\n    min-height: 44px;\n    padding: 9px 26px 10px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border: 15px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-nameplate.webp');\n    border-image-slice: 20 34 20 34 fill;\n    border-image-width: 15px 25px 15px 25px;\n    border-image-repeat: stretch;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45));\n  }\n\n  .aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    line-height: 1.15;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    margin: -5px -8px;\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .aur-dlg-text,\n  .mes_text .aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    padding: 34px 24px 24px 20px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .aur-bi-jp,\n  .mes_text .aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .aur-bi-zh,\n  .mes_text .aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-dlg-row.is-bilingual .aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 5px;\n    padding: 32px 24px 22px 20px;\n  }\n\n  .aur-dlg-jp,\n  .mes_text .aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .aur-dlg-jp.is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .aur-dlg-zh,\n  .mes_text .aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .aur-dlg-thought-text.aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中白色小倒三角微标 */\n  .aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: 2px;\n    transform: translateX(-50%);\n    width: 22px;\n    height: 15px;\n    background: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-caret.webp') center / contain no-repeat;\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 左侧垂直居中无框 1:1 正方形头像（无论对话多长均保持左侧正中） ===== */\n  .aur-dlg-avatar {\n    position: relative;\n    flex: 0 0 108px;\n    width: 108px;\n    height: 108px;\n    align-self: center;\n    margin: 12px 0 12px 12px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 3px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-dlg-avatar svg.aur-pixel-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: pixelated;\n    image-rendering: crisp-edges;\n  }\n\n  .aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .aur-dlg-avatar.is-customizable:hover .aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .aur-dlg-row {\n    margin: 28px 0 16px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card {\n    min-height: 104px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card::after {\n    border-width: 15px;\n    border-image-width: 15px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar {\n    flex: 0 0 84px;\n    width: 84px;\n    height: 84px;\n    margin: 9px 0 9px 9px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-plate {\n    top: -19px;\n    left: 102px;\n    min-width: 112px;\n    max-width: calc(100% - 114px);\n    min-height: 36px;\n    padding: 7px 18px 8px;\n    border-width: 12px;\n    border-image-width: 12px 20px 12px 20px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-name {\n    font-size: 14px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-text {\n    padding: 28px 15px 20px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-row.is-bilingual .aur-dlg-text {\n    padding: 26px 15px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-jp,\n  .aur-st-shell.is-mobile .aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .aur-dlg-row {\n      margin: 28px 0 16px;\n    }\n    .aur-dlg-card {\n      min-height: 104px;\n    }\n    .aur-dlg-card::after {\n      border-width: 15px;\n      border-image-width: 15px;\n    }\n    .aur-dlg-avatar {\n      flex: 0 0 84px;\n      width: 84px;\n      height: 84px;\n      margin: 9px 0 9px 9px;\n    }\n    .aur-dlg-plate {\n      top: -19px;\n      left: 102px;\n      min-width: 112px;\n      max-width: calc(100% - 114px);\n      min-height: 36px;\n      padding: 7px 18px 8px;\n      border-width: 12px;\n      border-image-width: 12px 20px 12px 20px;\n    }\n    .aur-dlg-name {\n      font-size: 14px;\n    }\n    .aur-dlg-text,\n    .mes_text .aur-dlg-text {\n      padding: 28px 15px 20px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .aur-dlg-row.is-bilingual .aur-dlg-text {\n      padding: 26px 15px 18px 14px;\n      gap: 4px;\n    }\n    .aur-dlg-jp,\n    .aur-bi-jp,\n    .mes_text .aur-dlg-jp,\n    .mes_text .aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .aur-dlg-zh,\n    .mes_text .aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .aur-bi-zh,\n    .mes_text .aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* ST custom- class prefix compatibility */\n:root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     =================================================================== */\n  .custom-aur-dlg-row {\n    position: relative;\n    margin: 34px 0 18px;\n    width: 100%;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .custom-aur-dlg-row *,\n  .custom-aur-dlg-row *::before,\n  .custom-aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 主框体：黑桃/梅花暗纹底砖 + 银白哥特雕花九宫格覆盖层 + 左侧满高无框头像 flex 布局 */\n  .custom-aur-dlg-card {\n    position: relative;\n    width: 100%;\n    min-height: 128px;\n    display: flex;\n    align-items: stretch;\n    background-color: var(--aur-dlg-bg);\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(28, 32, 42, 0.2) 0%, rgba(5, 6, 9, 0.42) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n    background-size: 100% 100%, 98px 94px;\n    background-repeat: no-repeat, repeat;\n    border-radius: 5px;\n    box-shadow:\n      0 8px 20px rgba(0, 0, 0, 0.65),\n      inset 0 0 10px rgba(0, 0, 0, 0.36);\n  }\n\n  /* 人物心里话对话框：冷银蓝微光暗底，与开口发言一眼区分 */\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card {\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(54, 68, 104, 0.24) 0%, rgba(7, 9, 16, 0.5) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n  }\n\n  /* 银白哥特雕花九宫格边框（独立伪元素，任意宽高拉伸零失真、自然压住头像外沿） */\n  .custom-aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    border: 20px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-9slice.webp');\n    border-image-slice: 42;\n    border-image-width: 20px;\n    border-image-repeat: round;\n    border-radius: 5px;\n    z-index: 4;\n  }\n\n  /* 顶部突出名牌（抬高并收敛投影，彻底避免遮挡首行文字） */\n  .custom-aur-dlg-plate {\n    position: absolute;\n    top: -24px;\n    left: 132px;\n    z-index: 5;\n    min-width: 142px;\n    max-width: calc(100% - 148px);\n    min-height: 44px;\n    padding: 9px 26px 10px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border: 15px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-nameplate.webp');\n    border-image-slice: 20 34 20 34 fill;\n    border-image-width: 15px 25px 15px 25px;\n    border-image-repeat: stretch;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45));\n  }\n\n  .custom-aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    line-height: 1.15;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    margin: -5px -8px;\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .custom-aur-dlg-text,\n  .mes_text .custom-aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    padding: 34px 24px 24px 20px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .custom-aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .custom-aur-bi-jp,\n  .mes_text .custom-aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .custom-aur-bi-zh,\n  .mes_text .custom-aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 5px;\n    padding: 32px 24px 22px 20px;\n  }\n\n  .custom-aur-dlg-jp,\n  .mes_text .custom-aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .custom-aur-dlg-jp.custom-is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .custom-aur-dlg-zh,\n  .mes_text .custom-aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .custom-aur-dlg-thought-text.custom-aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中白色小倒三角微标 */\n  .custom-aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: 2px;\n    transform: translateX(-50%);\n    width: 22px;\n    height: 15px;\n    background: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-caret.webp') center / contain no-repeat;\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 左侧垂直居中无框 1:1 正方形头像（无论对话多长均保持左侧正中） ===== */\n  .custom-aur-dlg-avatar {\n    position: relative;\n    flex: 0 0 108px;\n    width: 108px;\n    height: 108px;\n    align-self: center;\n    margin: 12px 0 12px 12px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 3px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .custom-aur-dlg-avatar svg.aur-pixel-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: pixelated;\n    image-rendering: crisp-edges;\n  }\n\n  .custom-aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .custom-aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .custom-aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .custom-aur-dlg-avatar.is-customizable:hover .custom-aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .custom-aur-dlg-row {\n    margin: 28px 0 16px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card {\n    min-height: 104px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card::after {\n    border-width: 15px;\n    border-image-width: 15px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar {\n    flex: 0 0 84px;\n    width: 84px;\n    height: 84px;\n    margin: 9px 0 9px 9px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-plate {\n    top: -19px;\n    left: 102px;\n    min-width: 112px;\n    max-width: calc(100% - 114px);\n    min-height: 36px;\n    padding: 7px 18px 8px;\n    border-width: 12px;\n    border-image-width: 12px 20px 12px 20px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-name {\n    font-size: 14px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-text {\n    padding: 28px 15px 20px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    padding: 26px 15px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-jp,\n  .aur-st-shell.is-mobile .custom-aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .custom-aur-dlg-row {\n      margin: 28px 0 16px;\n    }\n    .custom-aur-dlg-card {\n      min-height: 104px;\n    }\n    .custom-aur-dlg-card::after {\n      border-width: 15px;\n      border-image-width: 15px;\n    }\n    .custom-aur-dlg-avatar {\n      flex: 0 0 84px;\n      width: 84px;\n      height: 84px;\n      margin: 9px 0 9px 9px;\n    }\n    .custom-aur-dlg-plate {\n      top: -19px;\n      left: 102px;\n      min-width: 112px;\n      max-width: calc(100% - 114px);\n      min-height: 36px;\n      padding: 7px 18px 8px;\n      border-width: 12px;\n      border-image-width: 12px 20px 12px 20px;\n    }\n    .custom-aur-dlg-name {\n      font-size: 14px;\n    }\n    .custom-aur-dlg-text,\n    .mes_text .custom-aur-dlg-text {\n      padding: 28px 15px 20px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n      padding: 26px 15px 18px 14px;\n      gap: 4px;\n    }\n    .custom-aur-dlg-jp,\n    .custom-aur-bi-jp,\n    .mes_text .custom-aur-dlg-jp,\n    .mes_text .custom-aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .custom-aur-dlg-zh,\n    .mes_text .custom-aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .custom-aur-bi-zh,\n    .mes_text .custom-aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .custom-aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  "
    : ":root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     =================================================================== */\n  .aur-dlg-row {\n    position: relative;\n    margin: 34px 0 18px;\n    width: 100%;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .aur-dlg-row *,\n  .aur-dlg-row *::before,\n  .aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 主框体：黑桃/梅花暗纹底砖 + 银白哥特雕花九宫格覆盖层 + 左侧满高无框头像 flex 布局 */\n  .aur-dlg-card {\n    position: relative;\n    width: 100%;\n    min-height: 128px;\n    display: flex;\n    align-items: stretch;\n    background-color: var(--aur-dlg-bg);\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(28, 32, 42, 0.2) 0%, rgba(5, 6, 9, 0.42) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n    background-size: 100% 100%, 98px 94px;\n    background-repeat: no-repeat, repeat;\n    border-radius: 5px;\n    box-shadow:\n      0 8px 20px rgba(0, 0, 0, 0.65),\n      inset 0 0 10px rgba(0, 0, 0, 0.36);\n  }\n\n  /* 人物心里话对话框：冷银蓝微光暗底，与开口发言一眼区分 */\n  .aur-dlg-row.is-thought .aur-dlg-card {\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(54, 68, 104, 0.24) 0%, rgba(7, 9, 16, 0.5) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n  }\n\n  /* 银白哥特雕花九宫格边框（独立伪元素，任意宽高拉伸零失真、自然压住头像外沿） */\n  .aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    border: 20px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-9slice.webp');\n    border-image-slice: 42;\n    border-image-width: 20px;\n    border-image-repeat: round;\n    border-radius: 5px;\n    z-index: 4;\n  }\n\n  /* 顶部突出名牌（抬高并收敛投影，彻底避免遮挡首行文字） */\n  .aur-dlg-plate {\n    position: absolute;\n    top: -24px;\n    left: 132px;\n    z-index: 5;\n    min-width: 142px;\n    max-width: calc(100% - 148px);\n    min-height: 44px;\n    padding: 9px 26px 10px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border: 15px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-nameplate.webp');\n    border-image-slice: 20 34 20 34 fill;\n    border-image-width: 15px 25px 15px 25px;\n    border-image-repeat: stretch;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45));\n  }\n\n  .aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    line-height: 1.15;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    margin: -5px -8px;\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .aur-dlg-text,\n  .mes_text .aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    padding: 34px 24px 24px 20px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .aur-bi-jp,\n  .mes_text .aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .aur-bi-zh,\n  .mes_text .aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-dlg-row.is-bilingual .aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 5px;\n    padding: 32px 24px 22px 20px;\n  }\n\n  .aur-dlg-jp,\n  .mes_text .aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .aur-dlg-jp.is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .aur-dlg-zh,\n  .mes_text .aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .aur-dlg-thought-text.aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中白色小倒三角微标 */\n  .aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: 2px;\n    transform: translateX(-50%);\n    width: 22px;\n    height: 15px;\n    background: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-caret.webp') center / contain no-repeat;\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 左侧垂直居中无框 1:1 正方形头像（无论对话多长均保持左侧正中） ===== */\n  .aur-dlg-avatar {\n    position: relative;\n    flex: 0 0 108px;\n    width: 108px;\n    height: 108px;\n    align-self: center;\n    margin: 12px 0 12px 12px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 3px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-dlg-avatar svg.aur-pixel-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: pixelated;\n    image-rendering: crisp-edges;\n  }\n\n  .aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .aur-dlg-avatar.is-customizable:hover .aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .aur-dlg-row {\n    margin: 28px 0 16px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card {\n    min-height: 104px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card::after {\n    border-width: 15px;\n    border-image-width: 15px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar {\n    flex: 0 0 84px;\n    width: 84px;\n    height: 84px;\n    margin: 9px 0 9px 9px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-plate {\n    top: -19px;\n    left: 102px;\n    min-width: 112px;\n    max-width: calc(100% - 114px);\n    min-height: 36px;\n    padding: 7px 18px 8px;\n    border-width: 12px;\n    border-image-width: 12px 20px 12px 20px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-name {\n    font-size: 14px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-text {\n    padding: 28px 15px 20px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-row.is-bilingual .aur-dlg-text {\n    padding: 26px 15px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-jp,\n  .aur-st-shell.is-mobile .aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .aur-dlg-row {\n      margin: 28px 0 16px;\n    }\n    .aur-dlg-card {\n      min-height: 104px;\n    }\n    .aur-dlg-card::after {\n      border-width: 15px;\n      border-image-width: 15px;\n    }\n    .aur-dlg-avatar {\n      flex: 0 0 84px;\n      width: 84px;\n      height: 84px;\n      margin: 9px 0 9px 9px;\n    }\n    .aur-dlg-plate {\n      top: -19px;\n      left: 102px;\n      min-width: 112px;\n      max-width: calc(100% - 114px);\n      min-height: 36px;\n      padding: 7px 18px 8px;\n      border-width: 12px;\n      border-image-width: 12px 20px 12px 20px;\n    }\n    .aur-dlg-name {\n      font-size: 14px;\n    }\n    .aur-dlg-text,\n    .mes_text .aur-dlg-text {\n      padding: 28px 15px 20px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .aur-dlg-row.is-bilingual .aur-dlg-text {\n      padding: 26px 15px 18px 14px;\n      gap: 4px;\n    }\n    .aur-dlg-jp,\n    .aur-bi-jp,\n    .mes_text .aur-dlg-jp,\n    .mes_text .aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .aur-dlg-zh,\n    .mes_text .aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .aur-bi-zh,\n    .mes_text .aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* ST custom- class prefix compatibility */\n:root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     =================================================================== */\n  .custom-aur-dlg-row {\n    position: relative;\n    margin: 34px 0 18px;\n    width: 100%;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .custom-aur-dlg-row *,\n  .custom-aur-dlg-row *::before,\n  .custom-aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 主框体：黑桃/梅花暗纹底砖 + 银白哥特雕花九宫格覆盖层 + 左侧满高无框头像 flex 布局 */\n  .custom-aur-dlg-card {\n    position: relative;\n    width: 100%;\n    min-height: 128px;\n    display: flex;\n    align-items: stretch;\n    background-color: var(--aur-dlg-bg);\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(28, 32, 42, 0.2) 0%, rgba(5, 6, 9, 0.42) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n    background-size: 100% 100%, 98px 94px;\n    background-repeat: no-repeat, repeat;\n    border-radius: 5px;\n    box-shadow:\n      0 8px 20px rgba(0, 0, 0, 0.65),\n      inset 0 0 10px rgba(0, 0, 0, 0.36);\n  }\n\n  /* 人物心里话对话框：冷银蓝微光暗底，与开口发言一眼区分 */\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card {\n    background-image:\n      radial-gradient(ellipse at 58% 45%, rgba(54, 68, 104, 0.24) 0%, rgba(7, 9, 16, 0.5) 100%),\n      url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bg-tile.webp');\n  }\n\n  /* 银白哥特雕花九宫格边框（独立伪元素，任意宽高拉伸零失真、自然压住头像外沿） */\n  .custom-aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    border: 20px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-9slice.webp');\n    border-image-slice: 42;\n    border-image-width: 20px;\n    border-image-repeat: round;\n    border-radius: 5px;\n    z-index: 4;\n  }\n\n  /* 顶部突出名牌（抬高并收敛投影，彻底避免遮挡首行文字） */\n  .custom-aur-dlg-plate {\n    position: absolute;\n    top: -24px;\n    left: 132px;\n    z-index: 5;\n    min-width: 142px;\n    max-width: calc(100% - 148px);\n    min-height: 44px;\n    padding: 9px 26px 10px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border: 15px solid transparent;\n    border-image-source: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-nameplate.webp');\n    border-image-slice: 20 34 20 34 fill;\n    border-image-width: 15px 25px 15px 25px;\n    border-image-repeat: stretch;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45));\n  }\n\n  .custom-aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    line-height: 1.15;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    margin: -5px -8px;\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .custom-aur-dlg-text,\n  .mes_text .custom-aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    padding: 34px 24px 24px 20px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .custom-aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .custom-aur-bi-jp,\n  .mes_text .custom-aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .custom-aur-bi-zh,\n  .mes_text .custom-aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 5px;\n    padding: 32px 24px 22px 20px;\n  }\n\n  .custom-aur-dlg-jp,\n  .mes_text .custom-aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .custom-aur-dlg-jp.custom-is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .custom-aur-dlg-zh,\n  .mes_text .custom-aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .custom-aur-dlg-thought-text.custom-aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中白色小倒三角微标 */\n  .custom-aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: 2px;\n    transform: translateX(-50%);\n    width: 22px;\n    height: 15px;\n    background: url('https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-caret.webp') center / contain no-repeat;\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 左侧垂直居中无框 1:1 正方形头像（无论对话多长均保持左侧正中） ===== */\n  .custom-aur-dlg-avatar {\n    position: relative;\n    flex: 0 0 108px;\n    width: 108px;\n    height: 108px;\n    align-self: center;\n    margin: 12px 0 12px 12px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 3px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .custom-aur-dlg-avatar svg.aur-pixel-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: pixelated;\n    image-rendering: crisp-edges;\n  }\n\n  .custom-aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .custom-aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .custom-aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .custom-aur-dlg-avatar.is-customizable:hover .custom-aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .custom-aur-dlg-row {\n    margin: 28px 0 16px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card {\n    min-height: 104px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card::after {\n    border-width: 15px;\n    border-image-width: 15px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar {\n    flex: 0 0 84px;\n    width: 84px;\n    height: 84px;\n    margin: 9px 0 9px 9px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-plate {\n    top: -19px;\n    left: 102px;\n    min-width: 112px;\n    max-width: calc(100% - 114px);\n    min-height: 36px;\n    padding: 7px 18px 8px;\n    border-width: 12px;\n    border-image-width: 12px 20px 12px 20px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-name {\n    font-size: 14px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-text {\n    padding: 28px 15px 20px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    padding: 26px 15px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-jp,\n  .aur-st-shell.is-mobile .custom-aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .custom-aur-dlg-row {\n      margin: 28px 0 16px;\n    }\n    .custom-aur-dlg-card {\n      min-height: 104px;\n    }\n    .custom-aur-dlg-card::after {\n      border-width: 15px;\n      border-image-width: 15px;\n    }\n    .custom-aur-dlg-avatar {\n      flex: 0 0 84px;\n      width: 84px;\n      height: 84px;\n      margin: 9px 0 9px 9px;\n    }\n    .custom-aur-dlg-plate {\n      top: -19px;\n      left: 102px;\n      min-width: 112px;\n      max-width: calc(100% - 114px);\n      min-height: 36px;\n      padding: 7px 18px 8px;\n      border-width: 12px;\n      border-image-width: 12px 20px 12px 20px;\n    }\n    .custom-aur-dlg-name {\n      font-size: 14px;\n    }\n    .custom-aur-dlg-text,\n    .mes_text .custom-aur-dlg-text {\n      padding: 28px 15px 20px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n      padding: 26px 15px 18px 14px;\n      gap: 4px;\n    }\n    .custom-aur-dlg-jp,\n    .custom-aur-bi-jp,\n    .mes_text .custom-aur-dlg-jp,\n    .mes_text .custom-aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .custom-aur-dlg-zh,\n    .mes_text .custom-aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .custom-aur-bi-zh,\n    .mes_text .custom-aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .custom-aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  ".split(PRIMARY_CDN).join(ACTIVE_CDN);

  let cachedStatData = null;
  let statCacheAt = 0;
  const resolvedCache = new Map();
  const avatarCssRules = new Map();
  const preloadedImages = new Map();
  let avatarCssDirty = false;
  let isHydrating = false;

  function readMvuStatData(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && cachedStatData && (now - statCacheAt) < 1500) {
      return cachedStatData;
    }
    const mvu = window.Mvu || hw.Mvu;
    const getVars = typeof window.getVariables === 'function' ? window.getVariables : hw.getVariables;
    const attempts = [
      () => mvu?.getMvuData?.({ type: 'message', message_id: 'latest' })?.stat_data,
      () => getVars?.({ type: 'message', message_id: 'latest' })?.stat_data,
      () => getVars?.({ type: 'chat' })?.stat_data,
    ];
    for (const fn of attempts) {
      try {
        const d = fn();
        if (d && typeof d === 'object' && (d.玩家 || d.角色)) {
          cachedStatData = d;
          statCacheAt = now;
          return d;
        }
      } catch (_e) {}
    }
    statCacheAt = now;
    return cachedStatData;
  }

  function invalidateCaches() {
    cachedStatData = null;
    statCacheAt = 0;
    resolvedCache.clear();
  }

  function escapeCssAttr(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ');
  }

  function escapeCssUrl(url) {
    return String(url || '').replace(/\\/g, '\\\\').replace(/"/g, '%22').replace(/[\r\n]/g, '');
  }

  function ensureStyle() {
    const doc = hostDoc();
    let st = doc.getElementById(STYLE_ID);
    if (!st) {
      st = doc.createElement('style');
      st.id = STYLE_ID;
      doc.head.appendChild(st);
    }
    if (st.textContent !== DIALOGUE_CSS) st.textContent = DIALOGUE_CSS;
  }

  function flushAvatarCss() {
    if (!avatarCssDirty) return;
    avatarCssDirty = false;
    const doc = hostDoc();
    let st = doc.getElementById(AVATAR_CSS_ID);
    if (!st) {
      st = doc.createElement('style');
      st.id = AVATAR_CSS_ID;
      doc.head.appendChild(st);
    }
    const cssText = Array.from(avatarCssRules.values()).join('\n');
    if (st.textContent !== cssText) st.textContent = cssText;
  }

  function warmImage(url) {
    if (!url || preloadedImages.has(url)) return;
    try {
      const Ctor = hw.Image || globalThis.Image;
      if (typeof Ctor !== 'function') return;
      const im = new Ctor();
      im.decoding = 'sync';
      im.src = url;
      if (preloadedImages.size > 60) preloadedImages.clear();
      preloadedImages.set(url, im);
    } catch (_e) {}
  }

  function getResolvedEntry(speaker, statData, forceRefresh = false) {
    if (!forceRefresh && resolvedCache.has(speaker)) {
      return resolvedCache.get(speaker);
    }
    const info = AVATAR_ENGINE.resolveAvatar(speaker, { statData });
    const svgOpts = {
      size: 108,
      gridH: 32,
      displayW: 108,
      displayH: 108,
      preserveAspectRatio: 'xMidYMin slice',
    };
    const svgHtml = AVATAR_ENGINE.renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
    const svgDataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgHtml);
    const profileSig = info.mode === 'pixel'
      ? JSON.stringify(AVATAR_ENGINE.parseAppearanceProfile(info.baseName, info.hintObj))
      : info.url.slice(0, 48) + ':' + info.url.length;
    const sig = info.baseName + '|' + info.mode + '|' + profileSig;
    const bgCssUrl = info.url ? info.url : svgDataUri;
    if (info.url) warmImage(info.url);

    const entry = {
      sig,
      baseName: info.baseName,
      mode: info.mode,
      url: info.url,
      svgHtml,
      svgDataUri,
      bgCssUrl,
    };
    if (resolvedCache.size > 160) resolvedCache.clear();
    resolvedCache.set(speaker, entry);

    const attr = escapeCssAttr(speaker);
    const cssUrl = escapeCssUrl(bgCssUrl);
    const rendering = info.mode === 'pixel'
      ? 'image-rendering:pixelated;image-rendering:crisp-edges;'
      : 'image-rendering:auto;';
    const rule =
      '.aur-dlg-avatar[data-aur-avatar="' + attr + '"],' +
      '.custom-aur-dlg-avatar[data-aur-avatar="' + attr + '"]{' +
      'background-image:url("' + cssUrl + '");' +
      'background-size:cover;background-position:center top;background-repeat:no-repeat;' +
      rendering + '}';
    if (avatarCssRules.get(speaker) !== rule) {
      avatarCssRules.set(speaker, rule);
      avatarCssDirty = true;
    }
    return entry;
  }

  let pendingSpeaker = null;
  function ensureFileInput() {
    const doc = hostDoc();
    let inp = doc.getElementById('aurDlgHostFileInput');
    if (!inp) {
      inp = doc.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.id = 'aurDlgHostFileInput';
      inp.hidden = true;
      inp.addEventListener('change', () => {
        const file = inp.files && inp.files[0];
        if (!file || !pendingSpeaker) return;
        const targetName = pendingSpeaker;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new hw.Image();
          img.onload = () => {
            const scale = Math.min(1, 480 / img.width, 640 / img.height);
            const cv = doc.createElement('canvas');
            cv.width = Math.max(1, Math.round(img.width * scale));
            cv.height = Math.max(1, Math.round(img.height * scale));
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            let dataUrl = '';
            try {
              dataUrl = cv.toDataURL('image/webp', 0.86);
              if (!dataUrl.startsWith('data:image/webp')) dataUrl = cv.toDataURL('image/jpeg', 0.86);
            } catch (_e) {
              dataUrl = cv.toDataURL('image/jpeg', 0.86);
            }
            AVATAR_ENGINE.setCustomAvatar(targetName, dataUrl);
            invalidateCaches();
            hydrateAll(true);
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
      doc.body.appendChild(inp);
    }
    return inp;
  }

  function hydrateSingleRow(row, statData, force = false) {
    const avBox = row.querySelector('.aur-dlg-avatar, .custom-aur-dlg-avatar');
    const nameEl = row.querySelector('.aur-dlg-name, .custom-aur-dlg-name');
    if (!avBox) return;
    const speaker = row.getAttribute('data-aur-speaker') || (nameEl ? nameEl.textContent.trim() : '');
    if (!speaker) return;

    const entry = getResolvedEntry(speaker, statData, force);
    if (!force && avBox.dataset.aurHydrated === entry.sig && avBox.childElementCount > 0) return;

    avBox.dataset.aurHydrated = entry.sig;
    if (!avBox.getAttribute('data-aur-avatar')) {
      avBox.setAttribute('data-aur-avatar', speaker);
    }
    avBox.style.backgroundImage = 'url("' + escapeCssUrl(entry.bgCssUrl) + '")';
    avBox.style.backgroundSize = 'cover';
    avBox.style.backgroundPosition = 'center top';
    avBox.style.backgroundRepeat = 'no-repeat';

    if (entry.url) {
      const existingImg = avBox.firstElementChild && avBox.firstElementChild.tagName === 'IMG'
        ? avBox.firstElementChild
        : null;
      if (!existingImg || existingImg.getAttribute('src') !== entry.url) {
        const doc = avBox.ownerDocument || hostDoc();
        const img = doc.createElement('img');
        img.decoding = 'sync';
        img.src = entry.url;
        img.alt = speaker + '头像';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        img.style.objectPosition = 'center top';
        img.style.display = 'block';
        img.addEventListener('error', () => {
          avBox.style.backgroundImage = 'url("' + escapeCssUrl(entry.svgDataUri) + '")';
          avBox.innerHTML = entry.svgHtml;
        });
        avBox.textContent = '';
        avBox.appendChild(img);
      }
    } else {
      if (avBox.innerHTML !== entry.svgHtml) {
        avBox.innerHTML = entry.svgHtml;
      }
    }

    if (entry.mode !== 'portrait') {
      avBox.classList.add('is-customizable');
      avBox.title = '点击为「' + entry.baseName + '」上传本地头像（自动与状态栏、战斗前端同步）';
      if (!avBox.dataset.aurClickBound) {
        avBox.dataset.aurClickBound = '1';
        avBox.addEventListener('click', () => {
          const curName = avBox.dataset.aurBaseName || entry.baseName;
          pendingSpeaker = curName;
          const inp = ensureFileInput();
          inp.value = '';
          inp.click();
        });
      }
      avBox.dataset.aurBaseName = entry.baseName;
    } else {
      avBox.classList.remove('is-customizable');
    }
  }

  function hydrateRows(rows, force = false, refreshStat = false) {
    if (!rows || !rows.length) return;
    isHydrating = true;
    try {
      ensureStyle();
      const statData = readMvuStatData(refreshStat);
      for (let i = 0; i < rows.length; i++) {
        hydrateSingleRow(rows[i], statData, force);
      }
      flushAvatarCss();
    } finally {
      isHydrating = false;
    }
  }

  function hydrateAll(force = false) {
    const doc = hostDoc();
    if (force) invalidateCaches();
    const rows = doc.querySelectorAll('.aur-dlg-row, .custom-aur-dlg-row');
    hydrateRows(rows, force, force);
  }

  let debounceId = 0;
  function scheduleHydrate(delay = 80, force = false) {
    if (debounceId) clearTimeout(debounceId);
    debounceId = setTimeout(() => { debounceId = 0; hydrateAll(force); }, delay);
  }

  function collectUnhydratedRows(mutations) {
    const found = new Set();
    const sel = '.aur-dlg-row, .custom-aur-dlg-row';
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      if (m.target && m.target.nodeType === 1) {
        const t = m.target;
        if (t.classList && (t.classList.contains('aur-dlg-avatar') || t.classList.contains('custom-aur-dlg-avatar'))) {
          continue;
        }
      }
      const added = m.addedNodes;
      for (let j = 0; j < added.length; j++) {
        const node = added[j];
        if (!node || node.nodeType !== 1) continue;
        if (typeof node.matches === 'function' && node.matches(sel)) {
          found.add(node);
        } else if (typeof node.querySelectorAll === 'function') {
          const list = node.querySelectorAll(sel);
          for (let k = 0; k < list.length; k++) found.add(list[k]);
        }
      }
    }
    return Array.from(found);
  }

  const disposers = [];
  const unsubAvatar = AVATAR_ENGINE.subscribeAvatarUpdates(() => scheduleHydrate(30, true));
  disposers.push(unsubAvatar);

  const evOn = typeof window.eventOn === 'function' ? window.eventOn : hw.eventOn;
  const tev = window.tavern_events || hw.tavern_events || {};
  const mvu = window.Mvu || hw.Mvu;
  if (typeof evOn === 'function') {
    [
      tev.CHARACTER_MESSAGE_RENDERED,
      tev.MESSAGE_UPDATED,
      tev.MESSAGE_EDITED,
    ]
      .filter(Boolean)
      .forEach(ev => {
        try {
          const d = evOn(ev, () => scheduleHydrate(40, false));
          if (d?.stop) disposers.push(() => d.stop());
        } catch (_e) {}
      });
    [
      tev.CHAT_CHANGED,
      mvu?.events?.VARIABLE_UPDATE_ENDED,
      mvu?.events?.VARIABLE_INITIALIZED,
    ]
      .filter(Boolean)
      .forEach(ev => {
        try {
          const d = evOn(ev, () => scheduleHydrate(60, true));
          if (d?.stop) disposers.push(() => d.stop());
        } catch (_e) {}
      });
  }

  let observer = null;
  try {
    const doc = hostDoc();
    const chatRoot = doc.getElementById('chat') || doc.body;
    if (chatRoot && typeof hw.MutationObserver === 'function') {
      observer = new hw.MutationObserver((mutations) => {
        if (isHydrating) return;
        const targets = collectUnhydratedRows(mutations);
        if (targets.length) {
          // 同步微任务直接水合：在浏览器下一帧绘制前完成填充，彻底消除流式输出头像闪烁
          hydrateRows(targets, false, false);
        }
      });
      observer.observe(chatRoot, { childList: true, subtree: true });
    }
  } catch (_e) {}

  hw[INSTANCE_KEY] = () => {
    if (debounceId) clearTimeout(debounceId);
    if (observer) observer.disconnect();
    while (disposers.length) { try { disposers.pop()(); } catch (_e) {} }
  };

  ensureStyle();
  hydrateAll(true);
  setTimeout(() => scheduleHydrate(50, false), 500);
  setTimeout(() => scheduleHydrate(50, false), 1400);
})();
