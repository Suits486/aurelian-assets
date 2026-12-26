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

  // 14 位固定原典人物 1:1 透明底近景头像直链（对话框 / 状态栏 / 战斗 / 世界地图 / 异闻录目录共享）
  const CHAR_PORTRAIT_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-01_lesna_avatar.webp',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela_avatar.webp',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine_avatar.webp',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-04_coroco_avatar.webp',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia_avatar.webp',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-06_mireya_avatar.webp',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny_avatar.webp',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista_avatar.webp',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-09_lilumia_avatar.webp',
    莱因哈特: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-10_reinhardt_avatar.webp',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola_avatar.webp',
    奥古斯都: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-12_augustus_avatar.webp',
    索林: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-13_thorin_avatar.webp',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine_avatar.webp',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-15_melty_avatar.webp',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-16_avis_avatar.webp',
  };

  // 14 位固定原典人物 3:4 竖版立绘直链（供状态栏角色详情页与异闻录人物录使用）
  const CHAR_ILLUSTRATION_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-01_lesna.png',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela.png',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine.png',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-04_coroco.png',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia.png',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-06_mireya.png',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny.png',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista.png',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-09_lilumia.png',
    莱因哈特: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-10_reinhardt.png',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola.png',
    奥古斯都: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-12_augustus.png',
    索林: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-13_thorin.png',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine.png',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/02-55-54-3890953409.png',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/22-20-44-3895716302.png',
  };

  // 可选：固定人物 3:4 立绘背面图直链（彩蛋/差分立绘；状态栏角色详情页与异闻录人物录点击卡面翻转展示）
  const CHAR_BACK_ILLUSTRATION_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-45-04-1385373970.png',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela_back.png',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine_back.png',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/23-25-30-798958602.png',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia_back.png',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-47-22-1264777758.png',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny_back.png',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista_back.png',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-52-15-3600215512.png',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola_back.png',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine_back.png',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/02-58-16-4269502494.png',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/22-32-09-1231056514.png',
  };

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
      外貌衣着: '乌黑中长发短双马尾少女，身材纤细匀称、胸部中等，金色眼眸，戴紫色尖顶法帽，穿紫色星纹法袍',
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
      身份势力: '梅尔维自由同盟 · 魔导杂货店店主兼修理师',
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
    梅露缇: {
      身份势力: '梅尔维自由同盟 · 骰子桥镇临时工',
      外貌衣着: '粉白渐变及肩长发，左侧别白色小骰子头饰，茶金色眼眸，戴白色蕾丝女仆头饰，穿黑白露肩女仆制服与白色围裙',
    },
    亚维斯: {
      身份势力: '布兰德帝国 · 市政文书总署',
      外貌衣着: '天蓝色蓬松中短发少女，紫金渐层眼眸，穿象牙白立领衬衣配深蓝细缎带，外搭冰蓝银边轻纱短披肩与海蓝色束腰百褶裙',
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

  // 日文名/假名/常见路人日文称呼 → 标准简体中文名兜底映射（防止双语生成偶发日文名牌）
  const JP_SPEAKER_ALIAS_MAP = {
    レズナ: '蕾丝娜', レスナ: '蕾丝娜', レーズナ: '蕾丝娜',
    アデラ: '阿黛拉', アデーラ: '阿黛拉', アデライード: '阿黛拉',
    セリーヌ: '赛琳', セリン: '赛琳', セリーン: '赛琳',
    コロコ: '可洛可', クロコ: '可洛可', コロッコ: '可洛可',
    クラウディア: '克劳迪娅', クローディア: '克劳迪娅',
    ミレア: '米蕾雅', ミレヤ: '米蕾雅', ミレーア: '米蕾雅',
    ペニー: '佩妮', ペニ: '佩妮',
    カリスタ: '卡莉丝塔', カリスト: '卡莉丝塔', カリスター: '卡莉丝塔',
    リルミア: '莉露米亚', リルミーア: '莉露米亚', リルミヤ: '莉露米亚',
    ラインハルト: '莱因哈特',
    ヴィオラ: '薇奥拉', ビオラ: '薇奥拉',
    アウグストゥス: '奥古斯都', アウグスト: '奥古斯都', オーガスト: '奥古斯都',
    ソリン: '索林', トーリン: '索林',
    キャサリン: '凯撒琳', カトリーヌ: '凯撒琳', カサリン: '凯撒琳',
    メルティ: '梅露缇', メルティー: '梅露缇',
    アヴィス: '亚维斯', アーヴィス: '亚维斯', ヤヴィス: '亚维斯',
    イヴ: '夏娃', イブ: '夏娃',
    黒蛇: '黑蛇', くろへび: '黑蛇', クロヘビ: '黑蛇',
    バリン: '巴林',
    宿屋の主人: '旅店老板', 酒場の主人: '酒馆老板', 宿屋の女将: '旅店老板娘', 酒場の女将: '酒馆老板娘',
    店主: '店主', 店員: '店员', 給仕: '侍者', ウェイトレス: '女侍者',
    受付嬢: '接待员', ギルド受付嬢: '公会接待员', ギルド職員: '公会职员',
    騎士: '骑士', 女騎士: '女骑士', 衛兵: '卫兵', 兵士: '士兵', 門番: '守卫',
    冒険者: '冒险者', 老傭兵: '老佣兵', 傭兵: '佣兵',
    魔法使い: '魔法师', 魔導師: '魔导师', 魔導士: '魔导士', 神官: '神官', 司祭: '司祭', 治癒師: '治愈师',
    商人: '商人', 行商人: '行商', 鍛冶屋: '铁匠', 村人: '村民', 町人: '镇民',
    少女: '少女', 少年: '少年', 老人: '老人', 老婆: '老妇人', 青年: '青年',
    男性: '男子', 女性: '女子', 男: '男子', 女: '女子', 謎の声: '神秘声音', 声: '声音',
  };

  function hasKana(str) {
    return /[\u3040-\u30ff]/.test(String(str || ''));
  }

  // 第一人称代词（AI 偶发把主角写成「俺/僕/私/我」时）统一兜底回玩家真实姓名
  const SELF_PRONOUN_SPEAKERS = new Set([
    '俺', 'おれ', 'オレ', '僕', 'ぼく', 'ボク', '私', 'わたし', 'ワタシ', 'あたし', 'アタシ', 'わたくし', '我', '俺様',
  ]);

  // 常见日本新字体/繁体人名与头衔汉字 → 简体中文归一化（兜底纠偏如 豊川祥子→丰川祥子、黒→黑、桜→樱）
  const JP_KANJI_TO_SC = {
    豊: '丰', 豐: '丰', 黒: '黑', 桜: '樱', 櫻: '樱', 剣: '剑', 劍: '剑', 竜: '龙', 龍: '龙',
    聖: '圣', 悪: '恶', 惡: '恶', 獣: '兽', 獸: '兽', 沢: '泽', 澤: '泽', 辺: '边', 邊: '边',
    広: '广', 廣: '广', 斉: '齐', 齊: '齐', 斎: '斋', 齋: '斋', 実: '实', 實: '实', 絵: '绘',
    繪: '绘', 綾: '绫', 総: '总', 總: '总', 続: '续', 續: '续', 楽: '乐', 樂: '乐', 鉄: '铁',
    鐵: '铁', 銀: '银', 鋼: '钢', 銅: '铜', 嵐: '岚', 響: '响', 輝: '辉', 葉: '叶', 華: '华',
    蒼: '苍', 紅: '红', 蓮: '莲', 麗: '丽', 暁: '晓', 曉: '晓', 陽: '阳', 陰: '阴', 霊: '灵',
    靈: '灵', 衛: '卫', 戦: '战', 戰: '战', 騎: '骑', 導: '导', 険: '险', 險: '险', 錬: '炼',
    鍛: '锻', 薬: '药', 藥: '药', 鳥: '鸟', 魚: '鱼', 馬: '马', 雲: '云', 霧: '雾', 風: '风',
    電: '电', 槍: '枪', 鎧: '铠', 環: '环', 鏡: '镜', 鐘: '钟', 門: '门', 館: '馆', 島: '岛',
    園: '园', 団: '团', 團: '团', 図: '图', 圖: '图', 書: '书', 學: '学', 変: '变', 變: '变',
    戀: '恋', 愛: '爱', 夢: '梦', 涙: '泪', 淚: '泪', 聲: '声', 姫: '姬', 嬢: '娘', 孃: '娘',
    様: '样', 樣: '样', 師: '师', 長: '长', 頭: '头', 顔: '颜', 髪: '发', 髮: '发', 満: '满',
    滿: '满', 優: '优', 純: '纯', 靜: '静', 涼: '凉', 熱: '热', 時: '时', 歳: '岁', 歲: '岁',
    萬: '万', 億: '亿', 円: '圆', 圓: '圆', 対: '对', 對: '对', 伝: '传', 傳: '传', 転: '转',
    轉: '转', 軽: '轻', 輕: '轻', 輪: '轮', 撃: '击', 擊: '击', 壊: '坏', 壞: '坏', 滅: '灭',
    絶: '绝', 絕: '绝', 継: '继', 繼: '继', 繋: '系', 縛: '缚', 織: '织', 縄: '绳', 線: '线',
    維: '维', 縁: '缘', 緣: '缘', 統: '统', 編: '编', 紙: '纸', 緑: '绿', 綠: '绿', 紺: '绀',
    藍: '蓝', 緋: '绯', 黃: '黄', 東: '东', 車: '车', 見: '见', 貝: '贝', 頁: '页', 飛: '飞',
    麥: '麦', 歯: '齿', 齒: '齿', 亀: '龟', 龜: '龟', 亜: '亚', 亞: '亚', 児: '儿', 兒: '儿',
    関: '关', 關: '关', 観: '观', 觀: '观', 権: '权', 權: '权', 歓: '欢', 歡: '欢', 勧: '劝',
    勸: '劝', 専: '专', 專: '专', 恵: '惠', 賢: '贤', 謙: '谦', 譲: '让', 議: '议', 証: '证',
    識: '识', 護: '护', 読: '读', 語: '语', 説: '说', 調: '调', 談: '谈', 論: '论', 詩: '诗',
    誠: '诚', 課: '课', 誰: '谁', 請: '请', 諸: '诸', 謝: '谢', 謹: '谨', 貴: '贵', 賀: '贺',
    資: '资', 賞: '赏', 質: '质', 頼: '赖', 瀬: '濑', 瀨: '濑', 浜: '滨', 濱: '滨', 淺: '浅',
    浄: '净', 淨: '净', 済: '济', 濟: '济', 渓: '溪', 渋: '涩', 澁: '涩', 漁: '渔', 漢: '汉',
    焼: '烧', 煙: '烟', 燈: '灯', 焔: '焰', 燐: '磷', 燦: '灿', 燿: '耀', 瑪: '玛', 瑤: '瑶',
    現: '现', 蘭: '兰', 蛍: '萤', 螢: '萤', 蟬: '蝉', 蟲: '虫', 鈴: '铃', 鍵: '键', 鎮: '镇',
    鎖: '锁', 錦: '锦', 閃: '闪', 開: '开', 間: '间', 閣: '阁', 闘: '斗', 陸: '陆', 隊: '队',
    階: '阶', 際: '际', 隠: '隐', 隱: '隐', 隻: '只', 雙: '双', 雑: '杂', 雜: '杂', 離: '离',
    難: '难', 頂: '顶', 順: '顺', 須: '须', 預: '预', 頑: '顽', 領: '领', 題: '题', 願: '愿',
    類: '类', 顧: '顾', 顯: '显', 顕: '显', 颯: '飒', 飢: '饥', 飯: '饭', 飲: '饮', 飾: '饰',
    馳: '驰', 駆: '驱', 駅: '站', 駐: '驻', 騒: '骚', 験: '验', 驚: '惊', 髏: '髅', 鯨: '鲸',
    鳴: '鸣', 鳳: '凤', 鴎: '鸥', 鴨: '鸭', 鴻: '鸿', 鵠: '鹄', 鶴: '鹤', 鷲: '鹫', 鷹: '鹰',
    點: '点', 國: '国',
  };

  function toSimplifiedKanji(str) {
    const s = String(str || '');
    let changed = false;
    let out = '';
    for (const ch of s) {
      const mapped = JP_KANJI_TO_SC[ch];
      if (mapped) {
        out += mapped;
        changed = true;
      } else {
        out += ch;
      }
    }
    return changed ? out : s;
  }

  function collectLiveStatNames(statData) {
    const names = [];
    if (!isPlainObj(statData)) return names;
    const playerName = String(statData?.玩家?.基础档案?.姓名 || '').trim();
    if (playerName) names.push(playerName);
    if (isPlainObj(statData.角色)) {
      for (const k of Object.keys(statData.角色)) {
        const cleanK = String(k || '').trim();
        if (cleanK) names.push(cleanK);
      }
    }
    const fusion = statData?.世界?.融合世界;
    if (isPlainObj(fusion)) {
      const bonds = fusion.初始羁绊 || fusion.初始角色 || fusion.羁绊角色;
      if (Array.isArray(bonds)) {
        for (const item of bonds) {
          const n = typeof item === 'string'
            ? item.trim()
            : String(item?.姓名 || item?.角色名 || item?.名称 || item?.name || '').trim();
          if (n) names.push(n);
        }
      }
    }
    return names;
  }

  function matchLiveOrKnownBySc(candidate, statData) {
    if (!candidate) return '';
    const sc = toSimplifiedKanji(candidate);
    const liveNames = collectLiveStatNames(statData);
    for (const n of liveNames) {
      if (n === candidate) return n;
    }
    for (const n of liveNames) {
      if (n === sc || toSimplifiedKanji(n) === sc) return n;
    }
    if (KNOWN_ROLE_HINTS[sc] || CHAR_PORTRAIT_URLS[sc]) return sc;
    if (JP_SPEAKER_ALIAS_MAP[sc]) return JP_SPEAKER_ALIAS_MAP[sc];
    return '';
  }

  function normalizeSpeakerName(rawName, statData) {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    if (SELF_PRONOUN_SPEAKERS.has(clean)) {
      const playerName = String(statData?.玩家?.基础档案?.姓名 || '').trim();
      return playerName || '你';
    }
    if (JP_SPEAKER_ALIAS_MAP[clean]) return JP_SPEAKER_ALIAS_MAP[clean];

    // 优先匹配当前存档/融合世界/原典中的既有姓名（若存档原名本身即精确匹配则原样保留）
    const exactOrScLive = matchLiveOrKnownBySc(clean, statData);
    if (exactOrScLive) return exactOrScLive;

    // 兼容日文中点 `・` 与中文间隔号 `·` 拼接称号（如 `銀盾の騎士・アデラ`）
    if (/[·・]/.test(clean)) {
      const parts = clean.split(/[·・]/).map((s) => s.trim()).filter(Boolean);
      const mapped = parts.map((p) => {
        if (JP_SPEAKER_ALIAS_MAP[p]) return JP_SPEAKER_ALIAS_MAP[p];
        const live = matchLiveOrKnownBySc(p, statData);
        if (live) return live;
        return toSimplifiedKanji(p);
      });
      // 若尾段或首段命中已知人物且另一段含假名，直接返回纯中文名
      const tail = mapped[mapped.length - 1] || '';
      const head = mapped[0] || '';
      if (tail && (KNOWN_ROLE_HINTS[tail] || CHAR_PORTRAIT_URLS[tail] || statData?.角色?.[tail])) {
        if (mapped.some((p) => hasKana(p))) return tail;
      }
      if (head && (KNOWN_ROLE_HINTS[head] || CHAR_PORTRAIT_URLS[head] || statData?.角色?.[head])) {
        if (mapped.some((p) => hasKana(p))) return head;
      }
      if (mapped.some((p, idx) => p !== parts[idx])) {
        return mapped.join('·');
      }
    }

    // 去除常见日文敬称后缀后二次查表与简繁归一（如 `アデラさん` / `豊川祥子さん`）
    if (hasKana(clean)) {
      const stripped = clean.replace(/(?:さん|ちゃん|くん|様|さま|殿|どの|先生|先輩)$/, '').trim();
      if (stripped) {
        if (JP_SPEAKER_ALIAS_MAP[stripped]) return JP_SPEAKER_ALIAS_MAP[stripped];
        const liveStripped = matchLiveOrKnownBySc(stripped, statData);
        if (liveStripped) return liveStripped;
        if (!hasKana(stripped)) {
          const scStripped = toSimplifiedKanji(stripped);
          if (scStripped !== stripped || stripped !== clean) return scStripped;
        }
      }
    }

    // 通用日本新字体/繁体汉字 → 简体中文兜底（如旧楼层尚未建档的 `豊川祥子` → `丰川祥子`）
    const scClean = toSimplifiedKanji(clean);
    if (scClean !== clean) return scClean;
    return clean;
  }

  function resolveBaseName(rawName, statData) {
    const clean = normalizeSpeakerName(rawName, statData);
    if (!clean) return '';
    if (statData?.玩家?.基础档案?.姓名 === clean) return clean;
    if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[clean]) return clean;
    if (KNOWN_ROLE_HINTS[clean]) return clean;
    if (clean.includes('·')) {
      const parts = clean.split('·').map((s) => s.trim()).filter(Boolean);
      const head = parts[0] || '';
      const tail = parts[parts.length - 1] || '';
      if (tail) {
        if (statData?.玩家?.基础档案?.姓名 === tail) return tail;
        if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[tail]) return tail;
        if (KNOWN_ROLE_HINTS[tail] || CHAR_ILLUSTRATION_URLS[tail] || CHAR_PORTRAIT_URLS[tail]) return tail;
      }
      if (head) {
        if (statData?.玩家?.基础档案?.姓名 === head) return head;
        if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[head]) return head;
        if (KNOWN_ROLE_HINTS[head] || CHAR_ILLUSTRATION_URLS[head] || CHAR_PORTRAIT_URLS[head]) return head;
      }
      if (tail) return tail;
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
    } else if (/[女妹姐娘姨]|少女|修女|魔女|双马尾|礼裙|长裙|短裙|及膝裙|百褶裙|窈窕|丰腴|姑娘|学姐|女官|王女|女王|老奶|老婆婆|老妪|祭司|校官|魔王|创世主宰/.test(text)) {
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
    else if (/漆黑(?:中长|长|短)?发|乌黑(?:柔顺|中长|短|长|利落)?(?:的)?(?:中长发|头发|短发|长发|双马尾|马尾)|黑发|乌发|墨发/.test(hairText)) hairColor = 'black';
    else if (/纯白(?:色)?(?:波波头)?(?:短|长)?发|银白|银灰|银发|白发/.test(hairText)) hairColor = 'silver';
    else if (/雾蓝|蓝发|天蓝(?:色)?(?:蓬松)?(?:中短|长|短)?发|海蓝(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'blue';
    else if (/浅?翠绿(?:色)?(?:长|短)?发|银绿|绿发/.test(hairText)) hairColor = 'green';
    else if (/淡金(?:色)?(?:长|短)?发|金发|亚麻(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'gold';
    else if (/酒红(?:色)?(?:长|短)?发|红褐(?:双马尾|长发|短发|浓密)|红发|赤发|绯红(?:长|短)?发|绯发/.test(hairText)) hairColor = 'red';
    else if (/粉白|浅樱粉|粉发|樱发/.test(hairText)) hairColor = 'pink';
    else if (/浅?栗棕|棕褐|棕发|栗发|褐发/.test(hairText)) hairColor = 'brown';
    else if (/灰发|退休|老[A-Za-z\u4e00-\u9fa5]/.test(text)) hairColor = 'gray';

    // 3. 瞳色识别（优先明确瞳/眼/眸修饰，防止服饰“暗金/深红”等误污染）
    const eyeKeys = Object.keys(PIX_EYE_RAMPS);
    let eyeColor = eyeKeys[(h >>> 4) % eyeKeys.length];
    if (/琥珀|茶金(?:色)?(?:眼|瞳|眸)|金瞳|金色眼眸|暗金(?:瞳|眼|眸)/.test(text)) eyeColor = 'amber';
    else if (/淡紫红(?:色)?(?:眼|瞳|眸)|紫金(?:渐层)?(?:眼|瞳|眸)|蓝紫(?:渐层)?(?:眼|瞳|眸)|紫瞳|紫眼|紫眸/.test(text)) eyeColor = 'purple';
    else if (/灰蓝(?:色)?(?:眼|瞳|眸)|天蓝(?:色)?(?:眼|瞳|眸)|浅蓝(?:色)?(?:眼|瞳|眸)|蓝瞳|蓝眼|碧瞳/.test(text)) eyeColor = 'blue';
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

  function escapeSvgText(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function extractInitialGlyph(rawName) {
    const clean = String(rawName || '')
      .trim()
      .replace(/^[·•\s「」『』【】《》()（）\[\]“”"']+/, '');
    if (!clean) return '？';
    return Array.from(clean)[0];
  }

  function renderPixelAvatarSvg(rawName, hintObj, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const displayW = Number(o.displayW || o.size) || 70;
    const displayH = Number(o.displayH || o.size) || displayW;

    const baseName = resolveBaseName(rawName);
    const glyph = extractInitialGlyph(baseName || rawName);
    const cacheKey = `${baseName}|${glyph}|${displayW}|${displayH}`;
    if (PIX_SVG_CACHE.has(cacheKey)) return PIX_SVG_CACHE.get(cacheKey);

    const hashId = hashNameStr(glyph).toString(36);
    const gid = `aurpx_${hashId}`;
    const fid = `aurpx_s${hashId}`;
    const safeGlyph = escapeSvgText(glyph);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="aur-pixel-svg aur-initial-svg" style="image-rendering:auto;shape-rendering:geometricPrecision;" viewBox="0 0 100 100" width="${displayW}" height="${displayH}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fbff"/><stop offset="48%" stop-color="#d5dde9"/><stop offset="100%" stop-color="#919db2"/></linearGradient><filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000000" flood-opacity="0.72"/></filter></defs><text x="50" y="50" text-anchor="middle" dominant-baseline="central" fill="url(#${gid})" filter="url(#${fid})" font-family="'Noto Serif SC','Songti SC','STSong','Microsoft YaHei',serif" font-size="60" font-weight="700">${safeGlyph}</text></svg>`;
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

  function lookupCanonUrl(urlMap, clean, baseName) {
    if (!isPlainObj(urlMap)) return '';
    const direct = (isSafeImageUrl(urlMap[clean]) && urlMap[clean].trim())
      || (isSafeImageUrl(urlMap[baseName]) && urlMap[baseName].trim())
      || '';
    if (direct) return direct;
    for (const candidate of [clean, baseName]) {
      if (!candidate || !/[·・]/.test(candidate)) continue;
      const parts = candidate.split(/[·・]/).map((s) => s.trim()).filter(Boolean);
      if (!parts.length) continue;
      const tail = parts[parts.length - 1];
      const head = parts[0];
      if (tail && isSafeImageUrl(urlMap[tail])) return urlMap[tail].trim();
      if (head && isSafeImageUrl(urlMap[head])) return urlMap[head].trim();
    }
    return '';
  }

  function resolveAvatar(rawName, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const statData = o.statData || o.state;
    const { baseName, hintObj, stateUrl } = resolveHintAndStateUrl(rawName, o.hintObj, statData);
    const clean = String(rawName || '').trim();
    const explicitStateUrl = typeof o.stateUrl === 'string' ? o.stateUrl.trim() : '';

    const presetUrl = (isSafeImageUrl(explicitStateUrl) && explicitStateUrl)
      || (isSafeImageUrl(stateUrl) && stateUrl)
      || lookupCanonUrl(CHAR_PORTRAIT_URLS, clean, baseName)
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

  function resolvePortrait(rawName, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const statData = o.statData || o.state;
    const { baseName, hintObj, stateUrl } = resolveHintAndStateUrl(rawName, o.hintObj, statData);
    const clean = String(rawName || '').trim();
    const explicitStateUrl = typeof o.stateUrl === 'string' ? o.stateUrl.trim() : '';

    const portraitUrl = (isSafeImageUrl(explicitStateUrl) && explicitStateUrl)
      || (isSafeImageUrl(stateUrl) && stateUrl)
      || lookupCanonUrl(CHAR_ILLUSTRATION_URLS, clean, baseName)
      || '';

    if (portraitUrl) {
      return { mode: 'portrait', url: portraitUrl, isPreset: true, isCustom: false, baseName, hintObj };
    }
    return resolveAvatar(rawName, o);
  }

  function resolveBackPortrait(rawName) {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    const baseName = resolveBaseName(clean);
    return lookupCanonUrl(CHAR_BACK_ILLUSTRATION_URLS, clean, baseName);
  }

  function renderPortraitInto(container, rawName, opts) {
    if (!container) return null;
    const o = isPlainObj(opts) ? opts : {};
    const doc = container.ownerDocument || document;
    const info = resolvePortrait(rawName, o);
    const svgOpts = {
      gridH: o.gridH || 32,
      displayW: o.displayW || o.size || 96,
      displayH: o.displayH || o.size || 96,
      preserveAspectRatio: o.preserveAspectRatio || 'xMidYMid slice',
    };

    container.textContent = '';
    if (info.url) {
      const img = doc.createElement('img');
      img.decoding = 'sync';
      img.src = info.url;
      img.alt = o.alt || `${rawName || info.baseName}立绘`;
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
    CHAR_ILLUSTRATION_URLS,
    CHAR_BACK_ILLUSTRATION_URLS,
    KNOWN_ROLE_HINTS,
    PIX_HAIR_RAMPS,
    PIX_EYE_RAMPS,
    PIX_OUTFIT_RAMPS,
    PIX_TRIM_RAMPS,
    getHostWindow,
    hashNameStr,
    normalizeSpeakerName,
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
    resolvePortrait,
    resolveBackPortrait,
    renderPortraitInto,
  };

  globalThis.AurelianAvatarEngine = engine;
  if (typeof window !== 'undefined' && window) {
    window.AurelianAvatarEngine = engine;
  }
})();


  const AVATAR_ENGINE = globalThis.AurelianAvatarEngine;
  const hw = AVATAR_ENGINE.getHostWindow();
  function hostDoc() {
    try { return hw.document || document; } catch (_e) { return document; }
  }

  if (typeof hw[INSTANCE_KEY] === 'function') {
    try { hw[INSTANCE_KEY](); } catch (_e) {}
  }

  const PRIMARY_CDN = "https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main";
  const ACTIVE_CDN = (typeof globalThis.__aurelianCdnBase === 'string' && globalThis.__aurelianCdnBase)
    || (hw && typeof hw.__aurelianCdnBase === 'string' && hw.__aurelianCdnBase)
    || PRIMARY_CDN;
  const DIALOGUE_CSS = ACTIVE_CDN === PRIMARY_CDN
    ? ":root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     布局：左侧独立 1:1 暗银星芒雕花头像框 + 底部微光铭牌 ｜ 右侧暗幕流光正文框 + 顶边银饰雕花线\n     =================================================================== */\n  .aur-dlg-row {\n    position: relative;\n    margin: 22px 0;\n    width: 100%;\n    display: flex;\n    align-items: flex-start;\n    gap: 14px;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .aur-dlg-row *,\n  .aur-dlg-row *::before,\n  .aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 左侧独立栏：正方形暗银星芒头像框 + 底部雕花细线名牌 */\n  .aur-dlg-side {\n    position: relative;\n    flex: 0 0 124px;\n    width: 124px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    z-index: 3;\n  }\n\n  /* 独立 1:1 正方形头像框（暗幕柔光底 + 均匀半透明星光 + Flow 实绘透明暗银星芒双细线框） */\n  .aur-dlg-avatar-frame {\n    position: relative;\n    width: 124px;\n    height: 124px;\n    flex: 0 0 auto;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.18'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.16'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.18'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.22'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.18'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.16'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.18'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.2'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='66' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.15'/%3E%3Ccircle cx='88' cy='70' r='0.9' opacity='0.16'/%3E%3Ccircle cx='54' cy='96' r='0.8' opacity='0.15'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(20, 24, 36, 0.78) 0%, rgba(9, 11, 17, 0.56) 72%, rgba(7, 8, 13, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 3px;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-avatar-frame {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.26'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.22'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.2'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.22'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.24'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.2'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.18'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.2'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.18'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(28, 38, 66, 0.8) 0%, rgba(11, 15, 26, 0.58) 72%, rgba(8, 10, 18, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* Flow 实绘透明暗银星芒方框（微凸 3px 让四角星芒尖端自然浮出暗幕） */\n  .aur-dlg-avatar-frame::before {\n    content: \"\";\n    position: absolute;\n    inset: -3px;\n    pointer-events: none;\n    z-index: 4;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-avatar-frame.webp') center / 100% 100% no-repeat;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-avatar-frame::before {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.8));\n  }\n\n  /* 头像框极淡内微光衬边（紧贴银框内沿零空隙） */\n  .aur-dlg-avatar-frame::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 1;\n    border: 1px solid rgba(206, 218, 238, 0.08);\n    border-radius: 1px;\n  }\n\n  /* 右侧独立正文框：暗幕微光渐变底 + 均匀半透明星光点缀 + 顶边银饰雕花微光线（无左右硬侧框） */\n  .aur-dlg-card {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    min-height: 156px;\n    display: flex;\n    align-items: stretch;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.22'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.18'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.16'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.2'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.18'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.16'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.18'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.22'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.18'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.2'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.18'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.2'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.16'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.18'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.2'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.16'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.15'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.16'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.14'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.16'/%3E%3Ccircle cx='126' cy='90' r='0.8' opacity='0.14'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.86) 0%,\n        rgba(11, 13, 21, 0.76) 68%,\n        rgba(9, 11, 17, 0.24) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 0;\n    box-shadow: none;\n  }\n\n  /* 人物心里话对话框：冷银幽蓝暗幕渐变 + 幽蓝星光，与开口发言一眼区分 */\n  .aur-dlg-row.is-thought .aur-dlg-card {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.26'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.22'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.2'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.24'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.22'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.26'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.22'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.24'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.2'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.22'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.24'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.2'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(14, 20, 36, 0.84) 0%,\n        rgba(16, 22, 42, 0.7) 68%,\n        rgba(11, 15, 28, 0.2) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* 顶边：Flow 实绘居中星菱银饰雕花 + 通栏左实右淡 1px 微光线（零拉伸变形） */\n  .aur-dlg-card::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    z-index: 5;\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(214, 222, 236, 0.48) 0%,\n        rgba(196, 206, 224, 0.28) 54%,\n        rgba(180, 194, 218, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  /* 底边极细流光渐变细线（左实右淡，呼应底边白色倒三角） */\n  .aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 4;\n    background: linear-gradient(\n      90deg,\n      rgba(214, 222, 236, 0.42) 0%,\n      rgba(196, 206, 224, 0.24) 50%,\n      rgba(180, 194, 218, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-card::before {\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(154, 186, 240, 0.52) 0%,\n        rgba(130, 162, 224, 0.3) 54%,\n        rgba(110, 140, 204, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-card::after {\n    background: linear-gradient(\n      90deg,\n      rgba(154, 186, 240, 0.44) 0%,\n      rgba(130, 162, 224, 0.24) 50%,\n      rgba(110, 140, 204, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  /* 头像框底部名牌（暗幕微光 + 精致微型银饰雕花底线） */\n  .aur-dlg-plate {\n    position: relative;\n    margin-top: 6px;\n    z-index: 6;\n    width: 100%;\n    min-height: 28px;\n    padding: 4px 8px 7px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    background: linear-gradient(\n      90deg,\n      rgba(9, 11, 17, 0.04) 0%,\n      rgba(12, 15, 24, 0.86) 20%,\n      rgba(12, 15, 24, 0.86) 80%,\n      rgba(9, 11, 17, 0.04) 100%\n    );\n  }\n\n  .aur-dlg-plate::before {\n    content: \"\";\n    position: absolute;\n    left: 8px;\n    right: 8px;\n    top: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(212, 224, 242, 0.36) 28%,\n      rgba(232, 240, 252, 0.56) 50%,\n      rgba(212, 224, 242, 0.36) 72%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-plate::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: -4px;\n    height: 12px;\n    pointer-events: none;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / 100% auto no-repeat;\n    opacity: 0.92;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-plate::before {\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(154, 186, 240, 0.4) 28%,\n      rgba(186, 210, 250, 0.62) 50%,\n      rgba(154, 186, 240, 0.4) 72%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-plate::after {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04);\n  }\n\n  .aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 13.5px;\n    font-weight: 700;\n    letter-spacing: 0.1em;\n    line-height: 1.25;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .aur-dlg-text,\n  .mes_text .aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    padding: 20px 24px 20px 22px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .aur-bi-jp,\n  .mes_text .aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .aur-bi-zh,\n  .mes_text .aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-dlg-row.is-bilingual .aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 6px;\n    padding: 20px 26px 24px 26px;\n  }\n\n  .aur-dlg-jp,\n  .mes_text .aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .aur-dlg-jp.is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .aur-dlg-zh,\n  .mes_text .aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .aur-dlg-thought-text.aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中纤细银色倒三角微标（纯矢量，呼应顶边星菱银饰） */\n  .aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: -4px;\n    transform: translateX(-50%);\n    width: 16px;\n    height: 9px;\n    background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23edf3fc'/%3E%3Cstop offset='55%25' stop-color='%23b6c2d6'/%3E%3Cstop offset='100%25' stop-color='%237c889e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M1.5 1.2L8 7.6L14.5 1.2L12.7 1.2L8 5.8L3.3 1.2Z' fill='url(%23g)'/%3E%3Cpath d='M5.6 1.2L8 3.6L10.4 1.2Z' fill='%23dce6f5' opacity='0.72'/%3E%3C/svg%3E\") center / contain no-repeat;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-caret {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.06) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 头像画布（与暗银星芒框内沿 1px 精准吻合，零空隙、零白边） ===== */\n  .aur-dlg-avatar {\n    position: absolute;\n    inset: 1px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 1px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-dlg-avatar svg.aur-pixel-svg,\n  .aur-dlg-avatar svg.aur-initial-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: auto;\n  }\n\n  .aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .aur-dlg-avatar.is-customizable:hover .aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .aur-dlg-row {\n    margin: 14px 0;\n    gap: 10px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-side {\n    flex: 0 0 88px;\n    width: 88px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar-frame {\n    width: 88px;\n    height: 88px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar {\n    inset: 1px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card {\n    min-height: 116px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-plate {\n    margin-top: 5px;\n    min-height: 23px;\n    padding: 3px 6px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-name {\n    font-size: 12px;\n    letter-spacing: 0.06em;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-text {\n    padding: 14px 14px 18px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-row.is-bilingual .aur-dlg-text {\n    padding: 13px 14px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-jp,\n  .aur-st-shell.is-mobile .aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .aur-dlg-row {\n      margin: 14px 0;\n      gap: 10px;\n    }\n    .aur-dlg-side {\n      flex: 0 0 88px;\n      width: 88px;\n    }\n    .aur-dlg-avatar-frame {\n      width: 88px;\n      height: 88px;\n    }\n    .aur-dlg-avatar {\n      inset: 1px;\n    }\n    .aur-dlg-card {\n      min-height: 116px;\n    }\n    .aur-dlg-plate {\n      margin-top: 5px;\n      min-height: 23px;\n      padding: 3px 6px;\n    }\n    .aur-dlg-name {\n      font-size: 12px;\n      letter-spacing: 0.06em;\n    }\n    .aur-dlg-text,\n    .mes_text .aur-dlg-text {\n      padding: 14px 14px 18px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .aur-dlg-row.is-bilingual .aur-dlg-text {\n      padding: 13px 14px 18px 14px;\n      gap: 4px;\n    }\n    .aur-dlg-jp,\n    .aur-bi-jp,\n    .mes_text .aur-dlg-jp,\n    .mes_text .aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .aur-dlg-zh,\n    .mes_text .aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .aur-bi-zh,\n    .mes_text .aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* ST custom- class prefix compatibility */\n:root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     布局：左侧独立 1:1 暗银星芒雕花头像框 + 底部微光铭牌 ｜ 右侧暗幕流光正文框 + 顶边银饰雕花线\n     =================================================================== */\n  .custom-aur-dlg-row {\n    position: relative;\n    margin: 22px 0;\n    width: 100%;\n    display: flex;\n    align-items: flex-start;\n    gap: 14px;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .custom-aur-dlg-row *,\n  .custom-aur-dlg-row *::before,\n  .custom-aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 左侧独立栏：正方形暗银星芒头像框 + 底部雕花细线名牌 */\n  .custom-aur-dlg-side {\n    position: relative;\n    flex: 0 0 124px;\n    width: 124px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    z-index: 3;\n  }\n\n  /* 独立 1:1 正方形头像框（暗幕柔光底 + 均匀半透明星光 + Flow 实绘透明暗银星芒双细线框） */\n  .custom-aur-dlg-avatar-frame {\n    position: relative;\n    width: 124px;\n    height: 124px;\n    flex: 0 0 auto;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.18'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.16'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.18'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.22'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.18'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.16'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.18'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.2'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='66' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.15'/%3E%3Ccircle cx='88' cy='70' r='0.9' opacity='0.16'/%3E%3Ccircle cx='54' cy='96' r='0.8' opacity='0.15'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(20, 24, 36, 0.78) 0%, rgba(9, 11, 17, 0.56) 72%, rgba(7, 8, 13, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 3px;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-avatar-frame {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.26'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.22'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.2'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.22'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.24'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.2'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.18'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.2'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.18'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(28, 38, 66, 0.8) 0%, rgba(11, 15, 26, 0.58) 72%, rgba(8, 10, 18, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* Flow 实绘透明暗银星芒方框（微凸 3px 让四角星芒尖端自然浮出暗幕） */\n  .custom-aur-dlg-avatar-frame::before {\n    content: \"\";\n    position: absolute;\n    inset: -3px;\n    pointer-events: none;\n    z-index: 4;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-avatar-frame.webp') center / 100% 100% no-repeat;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.78));\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-avatar-frame::before {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.8));\n  }\n\n  /* 头像框极淡内微光衬边（紧贴银框内沿零空隙） */\n  .custom-aur-dlg-avatar-frame::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 1;\n    border: 1px solid rgba(206, 218, 238, 0.08);\n    border-radius: 1px;\n  }\n\n  /* 右侧独立正文框：暗幕微光渐变底 + 均匀半透明星光点缀 + 顶边银饰雕花微光线（无左右硬侧框） */\n  .custom-aur-dlg-card {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    min-height: 156px;\n    display: flex;\n    align-items: stretch;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.22'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.18'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.16'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.2'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.18'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.16'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.18'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.22'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.18'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.2'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.18'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.2'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.16'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.18'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.2'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.16'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.15'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.16'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.14'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.16'/%3E%3Ccircle cx='126' cy='90' r='0.8' opacity='0.14'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.86) 0%,\n        rgba(11, 13, 21, 0.76) 68%,\n        rgba(9, 11, 17, 0.24) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 0;\n    box-shadow: none;\n  }\n\n  /* 人物心里话对话框：冷银幽蓝暗幕渐变 + 幽蓝星光，与开口发言一眼区分 */\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.26'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.22'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.2'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.24'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.22'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.26'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.22'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.24'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.2'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.22'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.24'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.2'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(14, 20, 36, 0.84) 0%,\n        rgba(16, 22, 42, 0.7) 68%,\n        rgba(11, 15, 28, 0.2) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* 顶边：Flow 实绘居中星菱银饰雕花 + 通栏左实右淡 1px 微光线（零拉伸变形） */\n  .custom-aur-dlg-card::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    z-index: 5;\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(214, 222, 236, 0.48) 0%,\n        rgba(196, 206, 224, 0.28) 54%,\n        rgba(180, 194, 218, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  /* 底边极细流光渐变细线（左实右淡，呼应底边白色倒三角） */\n  .custom-aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 4;\n    background: linear-gradient(\n      90deg,\n      rgba(214, 222, 236, 0.42) 0%,\n      rgba(196, 206, 224, 0.24) 50%,\n      rgba(180, 194, 218, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card::before {\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(154, 186, 240, 0.52) 0%,\n        rgba(130, 162, 224, 0.3) 54%,\n        rgba(110, 140, 204, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card::after {\n    background: linear-gradient(\n      90deg,\n      rgba(154, 186, 240, 0.44) 0%,\n      rgba(130, 162, 224, 0.24) 50%,\n      rgba(110, 140, 204, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  /* 头像框底部名牌（暗幕微光 + 精致微型银饰雕花底线） */\n  .custom-aur-dlg-plate {\n    position: relative;\n    margin-top: 6px;\n    z-index: 6;\n    width: 100%;\n    min-height: 28px;\n    padding: 4px 8px 7px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    background: linear-gradient(\n      90deg,\n      rgba(9, 11, 17, 0.04) 0%,\n      rgba(12, 15, 24, 0.86) 20%,\n      rgba(12, 15, 24, 0.86) 80%,\n      rgba(9, 11, 17, 0.04) 100%\n    );\n  }\n\n  .custom-aur-dlg-plate::before {\n    content: \"\";\n    position: absolute;\n    left: 8px;\n    right: 8px;\n    top: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(212, 224, 242, 0.36) 28%,\n      rgba(232, 240, 252, 0.56) 50%,\n      rgba(212, 224, 242, 0.36) 72%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-plate::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: -4px;\n    height: 12px;\n    pointer-events: none;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / 100% auto no-repeat;\n    opacity: 0.92;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-plate::before {\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(154, 186, 240, 0.4) 28%,\n      rgba(186, 210, 250, 0.62) 50%,\n      rgba(154, 186, 240, 0.4) 72%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-plate::after {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04);\n  }\n\n  .custom-aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 13.5px;\n    font-weight: 700;\n    letter-spacing: 0.1em;\n    line-height: 1.25;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .custom-aur-dlg-text,\n  .mes_text .custom-aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    padding: 20px 24px 20px 22px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .custom-aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .custom-aur-bi-jp,\n  .mes_text .custom-aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .custom-aur-bi-zh,\n  .mes_text .custom-aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 6px;\n    padding: 20px 26px 24px 26px;\n  }\n\n  .custom-aur-dlg-jp,\n  .mes_text .custom-aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .custom-aur-dlg-jp.custom-is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .custom-aur-dlg-zh,\n  .mes_text .custom-aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .custom-aur-dlg-thought-text.custom-aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中纤细银色倒三角微标（纯矢量，呼应顶边星菱银饰） */\n  .custom-aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: -4px;\n    transform: translateX(-50%);\n    width: 16px;\n    height: 9px;\n    background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23edf3fc'/%3E%3Cstop offset='55%25' stop-color='%23b6c2d6'/%3E%3Cstop offset='100%25' stop-color='%237c889e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M1.5 1.2L8 7.6L14.5 1.2L12.7 1.2L8 5.8L3.3 1.2Z' fill='url(%23g)'/%3E%3Cpath d='M5.6 1.2L8 3.6L10.4 1.2Z' fill='%23dce6f5' opacity='0.72'/%3E%3C/svg%3E\") center / contain no-repeat;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-caret {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.06) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 头像画布（与暗银星芒框内沿 1px 精准吻合，零空隙、零白边） ===== */\n  .custom-aur-dlg-avatar {\n    position: absolute;\n    inset: 1px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 1px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .custom-aur-dlg-avatar svg.aur-pixel-svg,\n  .custom-aur-dlg-avatar svg.aur-initial-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: auto;\n  }\n\n  .custom-aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .custom-aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .custom-aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .custom-aur-dlg-avatar.is-customizable:hover .custom-aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .custom-aur-dlg-row {\n    margin: 14px 0;\n    gap: 10px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-side {\n    flex: 0 0 88px;\n    width: 88px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar-frame {\n    width: 88px;\n    height: 88px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar {\n    inset: 1px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card {\n    min-height: 116px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-plate {\n    margin-top: 5px;\n    min-height: 23px;\n    padding: 3px 6px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-name {\n    font-size: 12px;\n    letter-spacing: 0.06em;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-text {\n    padding: 14px 14px 18px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    padding: 13px 14px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-jp,\n  .aur-st-shell.is-mobile .custom-aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .custom-aur-dlg-row {\n      margin: 14px 0;\n      gap: 10px;\n    }\n    .custom-aur-dlg-side {\n      flex: 0 0 88px;\n      width: 88px;\n    }\n    .custom-aur-dlg-avatar-frame {\n      width: 88px;\n      height: 88px;\n    }\n    .custom-aur-dlg-avatar {\n      inset: 1px;\n    }\n    .custom-aur-dlg-card {\n      min-height: 116px;\n    }\n    .custom-aur-dlg-plate {\n      margin-top: 5px;\n      min-height: 23px;\n      padding: 3px 6px;\n    }\n    .custom-aur-dlg-name {\n      font-size: 12px;\n      letter-spacing: 0.06em;\n    }\n    .custom-aur-dlg-text,\n    .mes_text .custom-aur-dlg-text {\n      padding: 14px 14px 18px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n      padding: 13px 14px 18px 14px;\n      gap: 4px;\n    }\n    .custom-aur-dlg-jp,\n    .custom-aur-bi-jp,\n    .mes_text .custom-aur-dlg-jp,\n    .mes_text .custom-aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .custom-aur-dlg-zh,\n    .mes_text .custom-aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .custom-aur-bi-zh,\n    .mes_text .custom-aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .custom-aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* Aurelian Prose Topbar & Tarot Modal */\n:root {\n\n    --aur-tb-text: #eef1f6;\n    --aur-tb-soft: #cfd6e3;\n    --aur-tb-muted: #9aa5ba;\n    --aur-tb-silver: #d4dce8;\n    --aur-tb-star: #dce8fa;\n    --aur-tb-gold: #e8d8b8;\n    --aur-tb-rose: #d9a3b2;\n    --aur-tb-blue: #a6c8ff;\n    --aur-tb-font: \"荆南波波黑\", \"Noto Serif SC\", \"Source Han Serif SC\", \"Songti SC\", Georgia, serif;\n    --aur-tb-ui-font: \"荆南波波黑\", \"Microsoft YaHei UI\", \"PingFang SC\", system-ui, sans-serif;\n    --aur-star-tile-sm: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='72' viewBox='0 0 180 72'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.3'/%3E%3Cpath d='M104 18l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M156 10l1.2 3.6 3.6 1.2-3.6 1.2-1.2 3.6-1.2-3.6-3.6-1.2 3.6-1.2z' opacity='0.28'/%3E%3Cpath d='M64 46l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.25'/%3E%3Cpath d='M138 48l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z' opacity='0.22'/%3E%3Ccircle cx='44' cy='22' r='1' opacity='0.28'/%3E%3Ccircle cx='82' cy='12' r='0.9' opacity='0.22'/%3E%3Ccircle cx='126' cy='28' r='1.1' opacity='0.26'/%3E%3Ccircle cx='14' cy='52' r='0.9' opacity='0.22'/%3E%3Ccircle cx='92' cy='56' r='1' opacity='0.2'/%3E%3Ccircle cx='168' cy='42' r='1.1' opacity='0.24'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='54' cy='12' r='0.85' opacity='0.2'/%3E%3Ccircle cx='116' cy='54' r='0.9' opacity='0.2'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.18'/%3E%3Ccircle cx='148' cy='32' r='0.85' opacity='0.18'/%3E%3C/g%3E%3C/svg%3E\");\n    --aur-star-tile-lg: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.24'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.2'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.18'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.22'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.2'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.18'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.2'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.24'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.2'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.22'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.18'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.2'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.22'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.17'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.18'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.16'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.18'/%3E%3C/g%3E%3C/svg%3E\");\n  \n}\n  /* ===================================================================\n     正文顶部信息栏（与黑银哥特对话框同源：透明星幕渐变 + 银饰微光上下线）\n     =================================================================== */\n  .aur-prose-topbar {\n    position: relative;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px 16px;\n    min-height: 40px;\n    padding: 7px 14px;\n    margin: 4px 0 14px;\n    border-radius: 0;\n    border: none;\n    background-image:\n      var(--aur-star-tile-sm),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.22) 0%,\n        rgba(10, 13, 21, 0.68) 14%,\n        rgba(11, 14, 24, 0.74) 50%,\n        rgba(10, 13, 21, 0.68) 86%,\n        rgba(9, 11, 17, 0.2) 100%\n      );\n    background-size: 180px 72px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    backdrop-filter: blur(4px);\n    font-family: var(--aur-tb-font);\n    font-size: 13px;\n    color: var(--aur-tb-text);\n    flex-wrap: wrap;\n    overflow: visible;\n  }\n  /* 顶边：与对话框同款居中星菱银饰 + 两端淡出 1px 银线 */\n  .aur-prose-topbar::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -11px;\n    height: 22px;\n    pointer-events: none;\n    z-index: 2;\n    background:\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp\") center center / auto 22px no-repeat,\n      linear-gradient(\n        90deg,\n        transparent 0%,\n        rgba(202, 214, 234, 0.26) 14%,\n        rgba(218, 226, 240, 0.48) 50%,\n        rgba(202, 214, 234, 0.26) 86%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.8));\n  }\n  /* 底边：两端淡出 1px 细银光线 */\n  .aur-prose-topbar::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 2;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(196, 208, 228, 0.22) 18%,\n      rgba(214, 222, 236, 0.42) 50%,\n      rgba(196, 208, 228, 0.22) 82%,\n      transparent 100%\n    );\n  }\n  /* 轻微闪烁星点叠层 */\n  .aur-tb-twinkle {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    overflow: hidden;\n    z-index: 1;\n  }\n  .aur-tb-spark {\n    position: absolute;\n    width: 6px;\n    height: 6px;\n    color: rgba(226, 236, 255, 0.72);\n    animation: aurStarTwinkle 3.8s ease-in-out infinite;\n  }\n  .aur-tb-spark svg { width: 100%; height: 100%; display: block; }\n  .aur-tb-spark.s1 { left: 9%; top: 20%; animation-delay: 0s; }\n  .aur-tb-spark.s2 { left: 41%; bottom: 16%; width: 5px; height: 5px; color: rgba(232, 216, 184, 0.62); animation-delay: 1.4s; }\n  .aur-tb-spark.s3 { right: 27%; top: 18%; width: 5px; height: 5px; animation-delay: 2.3s; }\n  .aur-tb-spark.s4 { right: 4%; bottom: 22%; width: 4px; height: 4px; color: rgba(210, 226, 252, 0.6); animation-delay: 0.9s; }\n  @keyframes aurStarTwinkle {\n    0%, 100% { opacity: 0.22; transform: scale(0.82); }\n    50% { opacity: 0.9; transform: scale(1.12); }\n  }\n\n  .aur-tb-group {\n    position: relative;\n    z-index: 3;\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-width: 0;\n  }\n  .aur-tb-time-group { flex: 0 1 auto; flex-wrap: nowrap; }\n  .aur-tb-weather-group { flex: 0 0 auto; }\n  .aur-tb-sep-star {\n    position: relative;\n    z-index: 3;\n    color: rgba(214, 224, 240, 0.42);\n    font-size: 9px;\n    line-height: 1;\n    user-select: none;\n  }\n  .aur-tb-icon {\n    width: 15px;\n    height: 15px;\n    flex: 0 0 15px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    color: #dbe4f2;\n    opacity: 0.9;\n  }\n  .aur-tb-icon svg { width: 15px; height: 15px; display: block; }\n  .aur-tb-date {\n    font-weight: 500;\n    letter-spacing: 0.04em;\n    color: #eef1f6;\n    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.72);\n    white-space: nowrap;\n  }\n  .aur-tb-clock {\n    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n    font-size: 12.5px;\n    font-weight: 600;\n    font-variant-numeric: tabular-nums;\n    letter-spacing: 0.05em;\n    color: #e8e0cf;\n    text-shadow: 0 0 8px rgba(220, 232, 250, 0.25);\n    white-space: nowrap;\n  }\n  .aur-tb-slot {\n    font-family: var(--aur-tb-ui-font);\n    font-size: 10.5px;\n    color: #c2cde0;\n    padding: 1px 7px;\n    border-radius: 999px;\n    background: rgba(186, 204, 232, 0.08);\n    border: 1px solid rgba(206, 218, 238, 0.22);\n    white-space: nowrap;\n  }\n  .aur-tb-weather {\n    color: #dce2ee;\n    letter-spacing: 0.04em;\n    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);\n    white-space: nowrap;\n  }\n\n  /* 顶部栏塔罗入口（轻透银框 + 微型星卡） */\n  .aur-tb-tarot-btn {\n    position: relative;\n    z-index: 3;\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    padding: 3px 9px 3px 5px;\n    border-radius: 3px;\n    border: 1px solid rgba(212, 222, 238, 0.36);\n    background: linear-gradient(180deg, rgba(20, 25, 38, 0.72) 0%, rgba(10, 12, 20, 0.62) 100%);\n    color: #f0f4fa;\n    font-family: var(--aur-tb-font);\n    font-size: 12.5px;\n    font-weight: 600;\n    letter-spacing: 0.05em;\n    cursor: pointer;\n    box-shadow: inset 0 1px 0 rgba(232, 240, 255, 0.14);\n    transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, transform 0.18s ease;\n    white-space: nowrap;\n  }\n  .aur-tb-tarot-btn.is-reversed {\n    border-color: rgba(217, 163, 178, 0.42);\n    background: linear-gradient(180deg, rgba(36, 18, 28, 0.72) 0%, rgba(15, 9, 14, 0.62) 100%);\n    color: #f5e2e8;\n  }\n  .aur-tb-tarot-btn:hover {\n    transform: translateY(-1px);\n    border-color: rgba(236, 242, 252, 0.8);\n    box-shadow: 0 0 14px rgba(196, 218, 252, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.22);\n  }\n  .aur-tb-tarot-btn.is-reversed:hover {\n    border-color: rgba(238, 184, 198, 0.82);\n    box-shadow: 0 0 14px rgba(217, 163, 178, 0.3), inset 0 1px 0 rgba(255, 224, 232, 0.2);\n  }\n  .aur-tb-mini-card {\n    width: 15px;\n    height: 22px;\n    border-radius: 2px;\n    border: 1px solid rgba(226, 234, 248, 0.76);\n    background: radial-gradient(circle at 50% 45%, rgba(44, 56, 86, 0.9) 0%, rgba(10, 12, 20, 0.92) 100%);\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    flex: 0 0 15px;\n    color: #e8d8b8;\n  }\n  .aur-tb-mini-card svg { width: 10px; height: 10px; display: block; }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-mini-card {\n    border-color: rgba(226, 174, 188, 0.8);\n    background: radial-gradient(circle at 50% 45%, rgba(74, 30, 44, 0.9) 0%, rgba(18, 8, 12, 0.92) 100%);\n    color: #efc0cd;\n    transform: rotate(180deg);\n  }\n  .aur-tb-roman {\n    font-family: Georgia, \"Times New Roman\", serif;\n    font-size: 11px;\n    color: #e6d7b8;\n    letter-spacing: 0.04em;\n  }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-roman { color: #e8b3c1; }\n  .aur-tb-ori {\n    font-family: var(--aur-tb-ui-font);\n    font-size: 10px;\n    font-weight: 600;\n    padding: 0 5px;\n    border-radius: 2px;\n    background: rgba(214, 224, 240, 0.12);\n    border: 1px solid rgba(214, 224, 240, 0.28);\n    color: #dde6f5;\n    line-height: 1.5;\n  }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-ori {\n    background: rgba(217, 163, 178, 0.14);\n    border-color: rgba(217, 163, 178, 0.34);\n    color: #efc5d0;\n  }\n  .aur-tb-caret {\n    font-size: 9px;\n    opacity: 0.65;\n    margin-left: -2px;\n  }\n\n  /* ===== 窄栏与手机适配 ===== */\n  .aur-chat-shell[data-width=\"narrow\"] .aur-prose-topbar {\n    gap: 6px 10px;\n    padding: 7px 10px;\n    font-size: 12px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-mes {\n    padding: 14px 12px 18px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-prose-topbar {\n    padding: 8px 10px;\n    gap: 7px 8px;\n    font-size: 12px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-sep-star { display: none; }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-time-group {\n    flex: 1 1 100%;\n    justify-content: space-between;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-tarot-btn {\n    margin-left: auto;\n  }\n\n  /* ===== 塔罗详情浮层（黑银星幕玻璃 + 通用星纹卡框，无说教文案） ===== */\n  .aur-tarot-overlay {\n    position: fixed;\n    inset: 0;\n    z-index: 980;\n    background: rgba(4, 5, 9, 0.72);\n    backdrop-filter: blur(8px);\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 16px;\n  }\n  .aur-tarot-overlay[hidden] { display: none; }\n\n  .aur-tarot-dialog {\n    position: relative;\n    width: 100%;\n    max-width: 560px;\n    padding: 28px 24px 24px;\n    background-image:\n      var(--aur-star-tile-lg),\n      linear-gradient(155deg, rgba(16, 20, 32, 0.88) 0%, rgba(9, 11, 18, 0.84) 100%);\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border: none;\n    border-radius: 3px;\n    box-shadow:\n      0 26px 80px rgba(0, 0, 0, 0.78),\n      inset 0 0 0 1px rgba(212, 222, 238, 0.14);\n    display: grid;\n    grid-template-columns: 204px 1fr;\n    gap: 24px;\n    align-items: center;\n    perspective: 1000px;\n    animation: aurTarotModalIn 0.28s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed {\n    background-image:\n      var(--aur-star-tile-lg),\n      linear-gradient(155deg, rgba(30, 15, 24, 0.88) 0%, rgba(12, 8, 12, 0.85) 100%);\n    box-shadow:\n      0 26px 80px rgba(0, 0, 0, 0.8),\n      inset 0 0 0 1px rgba(217, 163, 178, 0.18);\n  }\n  /* 弹窗顶/底银饰微光线 */\n  .aur-tarot-dialog::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    background:\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp\") center center / auto 24px no-repeat,\n      linear-gradient(90deg, transparent 0%, rgba(214, 222, 236, 0.42) 18%, rgba(226, 234, 248, 0.62) 50%, rgba(214, 222, 236, 0.42) 82%, transparent 100%) center center / 100% 1px no-repeat;\n  }\n  .aur-tarot-dialog.is-reversed::before {\n    filter: sepia(0.2) hue-rotate(306deg) saturate(1.25);\n  }\n  .aur-tarot-dialog::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(90deg, transparent 0%, rgba(214, 222, 236, 0.34) 22%, rgba(226, 234, 248, 0.5) 50%, rgba(214, 222, 236, 0.34) 78%, transparent 100%);\n  }\n  .aur-tarot-dialog.is-reversed::after {\n    background: linear-gradient(90deg, transparent 0%, rgba(217, 163, 178, 0.38) 22%, rgba(232, 184, 198, 0.54) 50%, rgba(217, 163, 178, 0.38) 78%, transparent 100%);\n  }\n  @keyframes aurTarotModalIn {\n    0% { opacity: 0; transform: translateY(10px) scale(0.96); }\n    100% { opacity: 1; transform: translateY(0) scale(1); }\n  }\n\n  .aur-tarot-close {\n    position: absolute;\n    top: 10px;\n    right: 12px;\n    width: 28px;\n    height: 28px;\n    border-radius: 50%;\n    border: 1px solid rgba(212, 222, 238, 0.28);\n    background: rgba(12, 15, 24, 0.65);\n    color: #dbe4f2;\n    font-size: 16px;\n    line-height: 1;\n    cursor: pointer;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    transition: border-color 0.16s ease, color 0.16s ease;\n  }\n  .aur-tarot-close:hover { border-color: #eef4ff; color: #fff; }\n\n  /* 通用精致星纹塔罗卡面 */\n  .aur-tarot-card {\n    position: relative;\n    width: 204px;\n    height: 328px;\n    border-radius: 8px;\n    padding: 7px;\n    background:\n      radial-gradient(circle at 50% 34%, rgba(56, 72, 112, 0.34) 0%, rgba(12, 15, 25, 0.94) 68%),\n      linear-gradient(155deg, rgba(28, 34, 52, 0.9) 0%, rgba(9, 11, 18, 0.95) 100%);\n    border: 1px solid rgba(218, 226, 242, 0.62);\n    box-shadow:\n      0 18px 36px rgba(0, 0, 0, 0.68),\n      0 0 26px rgba(180, 206, 248, 0.14),\n      inset 0 1px 0 rgba(255, 255, 255, 0.32);\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    animation: aurTarotFlipIn 0.46s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-card {\n    background:\n      radial-gradient(circle at 50% 34%, rgba(102, 42, 62, 0.34) 0%, rgba(18, 9, 14, 0.94) 68%),\n      linear-gradient(155deg, rgba(44, 20, 30, 0.9) 0%, rgba(12, 7, 10, 0.95) 100%);\n    border-color: rgba(226, 174, 188, 0.64);\n    box-shadow:\n      0 18px 36px rgba(0, 0, 0, 0.7),\n      0 0 26px rgba(217, 163, 178, 0.16),\n      inset 0 1px 0 rgba(255, 224, 232, 0.28);\n  }\n  @keyframes aurTarotFlipIn {\n    0% { transform: rotateY(-36deg) scale(0.93); opacity: 0.45; }\n    100% { transform: rotateY(0deg) scale(1); opacity: 1; }\n  }\n\n  .aur-tarot-inner {\n    position: relative;\n    flex: 1 1 auto;\n    border-radius: 4px;\n    border: 1px solid rgba(228, 220, 200, 0.42);\n    box-shadow: inset 0 0 0 3px rgba(8, 10, 18, 0.56), inset 0 0 24px rgba(0, 0, 0, 0.62);\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: space-between;\n    padding: 10px 10px 10px;\n    overflow: hidden;\n    color: #e9e0ca;\n    background-image: var(--aur-star-tile-lg);\n    background-size: 160px 108px;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-inner {\n    border-color: rgba(224, 174, 188, 0.46);\n    color: #e8bac7;\n  }\n  .aur-tarot-inner::before {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    background: radial-gradient(circle at 50% 48%, rgba(206, 222, 248, 0.1) 0%, transparent 60%);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-inner::before {\n    background: radial-gradient(circle at 50% 48%, rgba(226, 172, 188, 0.12) 0%, transparent 60%);\n  }\n\n  .aur-tarot-corner {\n    position: absolute;\n    width: 24px;\n    height: 24px;\n    pointer-events: none;\n    opacity: 0.78;\n  }\n  .aur-tarot-corner.tl { top: 4px; left: 4px; }\n  .aur-tarot-corner.tr { top: 4px; right: 4px; transform: scaleX(-1); }\n  .aur-tarot-corner.bl { bottom: 4px; left: 4px; transform: scaleY(-1); }\n  .aur-tarot-corner.br { bottom: 4px; right: 4px; transform: scale(-1, -1); }\n\n  .aur-tarot-roman-plate {\n    position: relative;\n    z-index: 2;\n    padding: 2px 15px;\n    border-radius: 999px;\n    border: 1px solid rgba(226, 232, 244, 0.46);\n    background: rgba(9, 12, 20, 0.62);\n    font-family: Georgia, \"Times New Roman\", serif;\n    font-size: 13px;\n    font-weight: 700;\n    letter-spacing: 0.18em;\n    color: #f3ecda;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-roman-plate {\n    border-color: rgba(226, 174, 188, 0.5);\n    background: rgba(26, 10, 16, 0.68);\n    color: #f5d3dc;\n  }\n\n  .aur-tarot-emblem-stage {\n    position: relative;\n    z-index: 2;\n    width: 162px;\n    height: 204px;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-emblem-stage {\n    transform: rotate(180deg);\n  }\n  .aur-tarot-emblem-stage svg {\n    width: 162px;\n    height: 204px;\n    display: block;\n    filter: drop-shadow(0 0 10px rgba(220, 232, 250, 0.24));\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-emblem-stage svg {\n    filter: drop-shadow(0 0 10px rgba(224, 164, 180, 0.26));\n  }\n\n  .aur-tarot-name-plate {\n    position: relative;\n    z-index: 2;\n    width: 100%;\n    text-align: center;\n    padding: 5px 8px;\n    border-radius: 2px;\n    border: 1px solid rgba(226, 232, 244, 0.36);\n    background: linear-gradient(90deg, rgba(12, 16, 28, 0.28) 0%, rgba(16, 20, 34, 0.85) 20%, rgba(16, 20, 34, 0.85) 80%, rgba(12, 16, 28, 0.28) 100%);\n    font-family: var(--aur-tb-font);\n    font-size: 15.5px;\n    font-weight: 600;\n    letter-spacing: 0.16em;\n    color: #f4f6fa;\n    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-name-plate {\n    border-color: rgba(226, 174, 188, 0.4);\n    background: linear-gradient(90deg, rgba(30, 12, 20, 0.28) 0%, rgba(36, 14, 24, 0.86) 20%, rgba(36, 14, 24, 0.86) 80%, rgba(30, 12, 20, 0.28) 100%);\n    color: #fae6eb;\n  }\n\n  /* 右侧解读面板（精简纯粹，无多余说教） */\n  .aur-tarot-info {\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    min-width: 0;\n  }\n  .aur-tarot-heading-row {\n    display: flex;\n    align-items: center;\n    flex-wrap: wrap;\n    gap: 10px;\n    padding-right: 28px;\n  }\n  .aur-tarot-title {\n    margin: 0;\n    font-family: var(--aur-tb-font);\n    font-size: 24px;\n    font-weight: 600;\n    color: #f4f6fa;\n    letter-spacing: 0.1em;\n    text-shadow: 0 0 12px rgba(210, 226, 252, 0.22);\n  }\n  .aur-tarot-ori-badge {\n    font-size: 11px;\n    font-weight: 600;\n    padding: 2px 9px;\n    border-radius: 2px;\n    background: rgba(214, 224, 240, 0.12);\n    border: 1px solid rgba(214, 224, 240, 0.36);\n    color: #e4ebf7;\n    letter-spacing: 0.08em;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-ori-badge {\n    background: rgba(217, 163, 178, 0.14);\n    border-color: rgba(217, 163, 178, 0.42);\n    color: #f2c4d0;\n  }\n  .aur-tarot-date-line {\n    font-family: var(--aur-tb-font);\n    font-size: 12.5px;\n    color: var(--aur-tb-muted);\n    letter-spacing: 0.05em;\n    padding-bottom: 10px;\n    border-bottom: 1px solid rgba(212, 222, 238, 0.16);\n  }\n  .aur-tarot-block {\n    position: relative;\n    padding: 11px 14px;\n    background: linear-gradient(90deg, rgba(20, 25, 38, 0.56) 0%, rgba(12, 15, 24, 0.24) 100%);\n    border-left: 2px solid rgba(214, 224, 240, 0.48);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-block {\n    background: linear-gradient(90deg, rgba(40, 18, 28, 0.52) 0%, rgba(16, 8, 12, 0.22) 100%);\n    border-left-color: rgba(217, 163, 178, 0.56);\n  }\n  .aur-tarot-block-label {\n    font-size: 11px;\n    letter-spacing: 0.16em;\n    color: #b8c6de;\n    margin-bottom: 5px;\n    font-weight: 600;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-block-label { color: #dfb0be; }\n  .aur-tarot-block-text {\n    font-family: var(--aur-tb-font);\n    font-size: 14.5px;\n    line-height: 1.72;\n    color: #eef1f6;\n  }\n\n  @media (max-width: 580px) {\n    .aur-tarot-dialog {\n      grid-template-columns: 1fr;\n      justify-items: center;\n      padding: 24px 16px 20px;\n      gap: 18px;\n      max-height: 92vh;\n      overflow-y: auto;\n    }\n    .aur-tarot-card { width: 182px; height: 292px; }\n    .aur-tarot-emblem-stage, .aur-tarot-emblem-stage svg { width: 142px; height: 176px; }\n    .aur-tarot-info { width: 100%; }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-tarot-dialog, .aur-tarot-card, .aur-tarot-emblem-stage, .aur-tb-tarot-btn, .aur-tb-spark {\n      animation: none !important;\n      transition-duration: 0.01ms !important;\n    }\n  }\n"
    : ":root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     布局：左侧独立 1:1 暗银星芒雕花头像框 + 底部微光铭牌 ｜ 右侧暗幕流光正文框 + 顶边银饰雕花线\n     =================================================================== */\n  .aur-dlg-row {\n    position: relative;\n    margin: 22px 0;\n    width: 100%;\n    display: flex;\n    align-items: flex-start;\n    gap: 14px;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .aur-dlg-row *,\n  .aur-dlg-row *::before,\n  .aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 左侧独立栏：正方形暗银星芒头像框 + 底部雕花细线名牌 */\n  .aur-dlg-side {\n    position: relative;\n    flex: 0 0 124px;\n    width: 124px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    z-index: 3;\n  }\n\n  /* 独立 1:1 正方形头像框（暗幕柔光底 + 均匀半透明星光 + Flow 实绘透明暗银星芒双细线框） */\n  .aur-dlg-avatar-frame {\n    position: relative;\n    width: 124px;\n    height: 124px;\n    flex: 0 0 auto;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.18'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.16'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.18'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.22'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.18'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.16'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.18'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.2'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='66' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.15'/%3E%3Ccircle cx='88' cy='70' r='0.9' opacity='0.16'/%3E%3Ccircle cx='54' cy='96' r='0.8' opacity='0.15'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(20, 24, 36, 0.78) 0%, rgba(9, 11, 17, 0.56) 72%, rgba(7, 8, 13, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 3px;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-avatar-frame {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.26'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.22'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.2'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.22'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.24'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.2'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.18'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.2'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.18'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(28, 38, 66, 0.8) 0%, rgba(11, 15, 26, 0.58) 72%, rgba(8, 10, 18, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* Flow 实绘透明暗银星芒方框（微凸 3px 让四角星芒尖端自然浮出暗幕） */\n  .aur-dlg-avatar-frame::before {\n    content: \"\";\n    position: absolute;\n    inset: -3px;\n    pointer-events: none;\n    z-index: 4;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-avatar-frame.webp') center / 100% 100% no-repeat;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-avatar-frame::before {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.8));\n  }\n\n  /* 头像框极淡内微光衬边（紧贴银框内沿零空隙） */\n  .aur-dlg-avatar-frame::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 1;\n    border: 1px solid rgba(206, 218, 238, 0.08);\n    border-radius: 1px;\n  }\n\n  /* 右侧独立正文框：暗幕微光渐变底 + 均匀半透明星光点缀 + 顶边银饰雕花微光线（无左右硬侧框） */\n  .aur-dlg-card {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    min-height: 156px;\n    display: flex;\n    align-items: stretch;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.22'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.18'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.16'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.2'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.18'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.16'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.18'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.22'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.18'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.2'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.18'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.2'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.16'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.18'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.2'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.16'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.15'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.16'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.14'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.16'/%3E%3Ccircle cx='126' cy='90' r='0.8' opacity='0.14'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.86) 0%,\n        rgba(11, 13, 21, 0.76) 68%,\n        rgba(9, 11, 17, 0.24) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 0;\n    box-shadow: none;\n  }\n\n  /* 人物心里话对话框：冷银幽蓝暗幕渐变 + 幽蓝星光，与开口发言一眼区分 */\n  .aur-dlg-row.is-thought .aur-dlg-card {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.26'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.22'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.2'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.24'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.22'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.26'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.22'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.24'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.2'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.22'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.24'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.2'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(14, 20, 36, 0.84) 0%,\n        rgba(16, 22, 42, 0.7) 68%,\n        rgba(11, 15, 28, 0.2) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* 顶边：Flow 实绘居中星菱银饰雕花 + 通栏左实右淡 1px 微光线（零拉伸变形） */\n  .aur-dlg-card::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    z-index: 5;\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(214, 222, 236, 0.48) 0%,\n        rgba(196, 206, 224, 0.28) 54%,\n        rgba(180, 194, 218, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  /* 底边极细流光渐变细线（左实右淡，呼应底边白色倒三角） */\n  .aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 4;\n    background: linear-gradient(\n      90deg,\n      rgba(214, 222, 236, 0.42) 0%,\n      rgba(196, 206, 224, 0.24) 50%,\n      rgba(180, 194, 218, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-card::before {\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(154, 186, 240, 0.52) 0%,\n        rgba(130, 162, 224, 0.3) 54%,\n        rgba(110, 140, 204, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-card::after {\n    background: linear-gradient(\n      90deg,\n      rgba(154, 186, 240, 0.44) 0%,\n      rgba(130, 162, 224, 0.24) 50%,\n      rgba(110, 140, 204, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  /* 头像框底部名牌（暗幕微光 + 精致微型银饰雕花底线） */\n  .aur-dlg-plate {\n    position: relative;\n    margin-top: 6px;\n    z-index: 6;\n    width: 100%;\n    min-height: 28px;\n    padding: 4px 8px 7px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    background: linear-gradient(\n      90deg,\n      rgba(9, 11, 17, 0.04) 0%,\n      rgba(12, 15, 24, 0.86) 20%,\n      rgba(12, 15, 24, 0.86) 80%,\n      rgba(9, 11, 17, 0.04) 100%\n    );\n  }\n\n  .aur-dlg-plate::before {\n    content: \"\";\n    position: absolute;\n    left: 8px;\n    right: 8px;\n    top: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(212, 224, 242, 0.36) 28%,\n      rgba(232, 240, 252, 0.56) 50%,\n      rgba(212, 224, 242, 0.36) 72%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-plate::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: -4px;\n    height: 12px;\n    pointer-events: none;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / 100% auto no-repeat;\n    opacity: 0.92;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-plate::before {\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(154, 186, 240, 0.4) 28%,\n      rgba(186, 210, 250, 0.62) 50%,\n      rgba(154, 186, 240, 0.4) 72%,\n      transparent 100%\n    );\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-plate::after {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04);\n  }\n\n  .aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 13.5px;\n    font-weight: 700;\n    letter-spacing: 0.1em;\n    line-height: 1.25;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .aur-dlg-text,\n  .mes_text .aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    padding: 20px 24px 20px 22px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .aur-bi-jp,\n  .mes_text .aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .aur-bi-zh,\n  .mes_text .aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .aur-dlg-row.is-bilingual .aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 6px;\n    padding: 20px 26px 24px 26px;\n  }\n\n  .aur-dlg-jp,\n  .mes_text .aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .aur-dlg-jp.is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .aur-dlg-zh,\n  .mes_text .aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .aur-dlg-thought-text.aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中纤细银色倒三角微标（纯矢量，呼应顶边星菱银饰） */\n  .aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: -4px;\n    transform: translateX(-50%);\n    width: 16px;\n    height: 9px;\n    background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23edf3fc'/%3E%3Cstop offset='55%25' stop-color='%23b6c2d6'/%3E%3Cstop offset='100%25' stop-color='%237c889e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M1.5 1.2L8 7.6L14.5 1.2L12.7 1.2L8 5.8L3.3 1.2Z' fill='url(%23g)'/%3E%3Cpath d='M5.6 1.2L8 3.6L10.4 1.2Z' fill='%23dce6f5' opacity='0.72'/%3E%3C/svg%3E\") center / contain no-repeat;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  .aur-dlg-row.is-thought .aur-dlg-caret {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.06) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 头像画布（与暗银星芒框内沿 1px 精准吻合，零空隙、零白边） ===== */\n  .aur-dlg-avatar {\n    position: absolute;\n    inset: 1px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 1px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-dlg-avatar svg.aur-pixel-svg,\n  .aur-dlg-avatar svg.aur-initial-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: auto;\n  }\n\n  .aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .aur-dlg-avatar.is-customizable:hover .aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .aur-dlg-row {\n    margin: 14px 0;\n    gap: 10px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-side {\n    flex: 0 0 88px;\n    width: 88px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar-frame {\n    width: 88px;\n    height: 88px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-avatar {\n    inset: 1px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-card {\n    min-height: 116px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-plate {\n    margin-top: 5px;\n    min-height: 23px;\n    padding: 3px 6px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-name {\n    font-size: 12px;\n    letter-spacing: 0.06em;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-text {\n    padding: 14px 14px 18px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-row.is-bilingual .aur-dlg-text {\n    padding: 13px 14px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-jp,\n  .aur-st-shell.is-mobile .aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .aur-dlg-row {\n      margin: 14px 0;\n      gap: 10px;\n    }\n    .aur-dlg-side {\n      flex: 0 0 88px;\n      width: 88px;\n    }\n    .aur-dlg-avatar-frame {\n      width: 88px;\n      height: 88px;\n    }\n    .aur-dlg-avatar {\n      inset: 1px;\n    }\n    .aur-dlg-card {\n      min-height: 116px;\n    }\n    .aur-dlg-plate {\n      margin-top: 5px;\n      min-height: 23px;\n      padding: 3px 6px;\n    }\n    .aur-dlg-name {\n      font-size: 12px;\n      letter-spacing: 0.06em;\n    }\n    .aur-dlg-text,\n    .mes_text .aur-dlg-text {\n      padding: 14px 14px 18px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .aur-dlg-row.is-bilingual .aur-dlg-text {\n      padding: 13px 14px 18px 14px;\n      gap: 4px;\n    }\n    .aur-dlg-jp,\n    .aur-bi-jp,\n    .mes_text .aur-dlg-jp,\n    .mes_text .aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .aur-dlg-zh,\n    .mes_text .aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .aur-bi-zh,\n    .mes_text .aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* ST custom- class prefix compatibility */\n:root {\n    --aur-dlg-bg: #07080b;\n    --aur-dlg-text: #eef1f6;\n    --aur-dlg-text-soft: #cfd6e3;\n    --aur-dlg-name: #f7f9fc;\n    --aur-dlg-silver: #d4dce8;\n    --aur-dlg-silver-mid: #8c96a8;\n    --aur-dlg-silver-dim: #4c5361;\n    --aur-dlg-font: \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-dlg-ui-font: \"Microsoft YaHei UI\", \"PingFang SC\", sans-serif;\n  }\n/* ===================================================================\n     核心组件：奥瑞利安大陆 · 正文美化对话框（可随正则直接嵌入 ST 正文）\n     布局：左侧独立 1:1 暗银星芒雕花头像框 + 底部微光铭牌 ｜ 右侧暗幕流光正文框 + 顶边银饰雕花线\n     =================================================================== */\n  .custom-aur-dlg-row {\n    position: relative;\n    margin: 22px 0;\n    width: 100%;\n    display: flex;\n    align-items: flex-start;\n    gap: 14px;\n    font-family: var(--aur-dlg-font);\n    box-sizing: border-box;\n  }\n\n  .custom-aur-dlg-row *,\n  .custom-aur-dlg-row *::before,\n  .custom-aur-dlg-row *::after {\n    box-sizing: border-box;\n  }\n\n  /* 左侧独立栏：正方形暗银星芒头像框 + 底部雕花细线名牌 */\n  .custom-aur-dlg-side {\n    position: relative;\n    flex: 0 0 124px;\n    width: 124px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    z-index: 3;\n  }\n\n  /* 独立 1:1 正方形头像框（暗幕柔光底 + 均匀半透明星光 + Flow 实绘透明暗银星芒双细线框） */\n  .custom-aur-dlg-avatar-frame {\n    position: relative;\n    width: 124px;\n    height: 124px;\n    flex: 0 0 auto;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.18'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.16'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.18'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.22'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.18'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.16'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.18'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.2'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='66' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.15'/%3E%3Ccircle cx='88' cy='70' r='0.9' opacity='0.16'/%3E%3Ccircle cx='54' cy='96' r='0.8' opacity='0.15'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(20, 24, 36, 0.78) 0%, rgba(9, 11, 17, 0.56) 72%, rgba(7, 8, 13, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 3px;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-avatar-frame {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.26'/%3E%3Cpath d='M94 26l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z' opacity='0.22'/%3E%3Cpath d='M58 64l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.2'/%3E%3Cpath d='M26 92l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M96 96l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z' opacity='0.22'/%3E%3Ccircle cx='46' cy='22' r='1.1' opacity='0.24'/%3E%3Ccircle cx='78' cy='46' r='0.9' opacity='0.2'/%3E%3Ccircle cx='14' cy='56' r='1' opacity='0.18'/%3E%3Ccircle cx='106' cy='62' r='1.1' opacity='0.2'/%3E%3Ccircle cx='42' cy='106' r='0.9' opacity='0.18'/%3E%3Ccircle cx='74' cy='84' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      radial-gradient(circle at 50% 48%, rgba(28, 38, 66, 0.8) 0%, rgba(11, 15, 26, 0.58) 72%, rgba(8, 10, 18, 0.18) 100%);\n    background-size: 120px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* Flow 实绘透明暗银星芒方框（微凸 3px 让四角星芒尖端自然浮出暗幕） */\n  .custom-aur-dlg-avatar-frame::before {\n    content: \"\";\n    position: absolute;\n    inset: -3px;\n    pointer-events: none;\n    z-index: 4;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-avatar-frame.webp') center / 100% 100% no-repeat;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.78));\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-avatar-frame::before {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.8));\n  }\n\n  /* 头像框极淡内微光衬边（紧贴银框内沿零空隙） */\n  .custom-aur-dlg-avatar-frame::after {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 1;\n    border: 1px solid rgba(206, 218, 238, 0.08);\n    border-radius: 1px;\n  }\n\n  /* 右侧独立正文框：暗幕微光渐变底 + 均匀半透明星光点缀 + 顶边银饰雕花微光线（无左右硬侧框） */\n  .custom-aur-dlg-card {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    min-height: 156px;\n    display: flex;\n    align-items: stretch;\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.22'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.18'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.16'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.2'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.18'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.16'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.18'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.22'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.18'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.2'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.18'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.2'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.16'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.18'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.2'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.16'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.16'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.15'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.16'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.14'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.16'/%3E%3Ccircle cx='126' cy='90' r='0.8' opacity='0.14'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.86) 0%,\n        rgba(11, 13, 21, 0.76) 68%,\n        rgba(9, 11, 17, 0.24) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border-radius: 0;\n    box-shadow: none;\n  }\n\n  /* 人物心里话对话框：冷银幽蓝暗幕渐变 + 幽蓝星光，与开口发言一眼区分 */\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card {\n    background-image:\n      url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23a6c8ff'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.26'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.22'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.2'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.24'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.22'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.2'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.22'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.26'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.22'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.24'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.2'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.22'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.24'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.2'/%3E%3Ccircle cx='166' cy='98' r='1.1' opacity='0.22'/%3E%3C/g%3E%3C/svg%3E\"),\n      linear-gradient(\n        90deg,\n        rgba(14, 20, 36, 0.84) 0%,\n        rgba(16, 22, 42, 0.7) 68%,\n        rgba(11, 15, 28, 0.2) 100%\n      );\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n  }\n\n  /* 顶边：Flow 实绘居中星菱银饰雕花 + 通栏左实右淡 1px 微光线（零拉伸变形） */\n  .custom-aur-dlg-card::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    z-index: 5;\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(214, 222, 236, 0.48) 0%,\n        rgba(196, 206, 224, 0.28) 54%,\n        rgba(180, 194, 218, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  /* 底边极细流光渐变细线（左实右淡，呼应底边白色倒三角） */\n  .custom-aur-dlg-card::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 4;\n    background: linear-gradient(\n      90deg,\n      rgba(214, 222, 236, 0.42) 0%,\n      rgba(196, 206, 224, 0.24) 50%,\n      rgba(180, 194, 218, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card::before {\n    background:\n      url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / auto 24px no-repeat,\n      linear-gradient(\n        90deg,\n        rgba(154, 186, 240, 0.52) 0%,\n        rgba(130, 162, 224, 0.3) 54%,\n        rgba(110, 140, 204, 0.1) 84%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.82));\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-card::after {\n    background: linear-gradient(\n      90deg,\n      rgba(154, 186, 240, 0.44) 0%,\n      rgba(130, 162, 224, 0.24) 50%,\n      rgba(110, 140, 204, 0.08) 82%,\n      transparent 100%\n    );\n  }\n\n  /* 头像框底部名牌（暗幕微光 + 精致微型银饰雕花底线） */\n  .custom-aur-dlg-plate {\n    position: relative;\n    margin-top: 6px;\n    z-index: 6;\n    width: 100%;\n    min-height: 28px;\n    padding: 4px 8px 7px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    background: linear-gradient(\n      90deg,\n      rgba(9, 11, 17, 0.04) 0%,\n      rgba(12, 15, 24, 0.86) 20%,\n      rgba(12, 15, 24, 0.86) 80%,\n      rgba(9, 11, 17, 0.04) 100%\n    );\n  }\n\n  .custom-aur-dlg-plate::before {\n    content: \"\";\n    position: absolute;\n    left: 8px;\n    right: 8px;\n    top: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(212, 224, 242, 0.36) 28%,\n      rgba(232, 240, 252, 0.56) 50%,\n      rgba(212, 224, 242, 0.36) 72%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-plate::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: -4px;\n    height: 12px;\n    pointer-events: none;\n    background: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp') center center / 100% auto no-repeat;\n    opacity: 0.92;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-plate::before {\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(154, 186, 240, 0.4) 28%,\n      rgba(186, 210, 250, 0.62) 50%,\n      rgba(154, 186, 240, 0.4) 72%,\n      transparent 100%\n    );\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-plate::after {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.04);\n  }\n\n  .custom-aur-dlg-name {\n    color: var(--aur-dlg-name);\n    font-size: 13.5px;\n    font-weight: 700;\n    letter-spacing: 0.1em;\n    line-height: 1.25;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n  }\n\n  /* 正文台词区（1:1 跟随酒馆默认 --mainFontSize 设置，支持玩家在酒馆内自由调节） */\n  .custom-aur-dlg-text,\n  .mes_text .custom-aur-dlg-text {\n    position: relative;\n    flex: 1 1 0;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    padding: 20px 24px 20px 22px;\n    z-index: 2;\n    color: #f3f6fb;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.75;\n    letter-spacing: 0.02em;\n    white-space: pre-wrap;\n    word-break: break-word;\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);\n  }\n\n  .custom-aur-dlg-thought-text {\n    color: #c8d4ec;\n    font-style: italic;\n  }\n\n  /* ===== 正文旁白：中日双语电影字幕块（上小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-bi-block {\n    display: flex;\n    flex-direction: column;\n    gap: 3px;\n    margin: 0 0 15px;\n  }\n\n  .custom-aur-bi-jp,\n  .mes_text .custom-aur-bi-jp {\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.5;\n    letter-spacing: 0.03em;\n    color: inherit;\n    opacity: 0.62;\n    word-break: break-word;\n  }\n\n  .custom-aur-bi-zh,\n  .mes_text .custom-aur-bi-zh {\n    font-family: var(--aur-dlg-font);\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.8;\n    letter-spacing: 0.02em;\n    color: inherit;\n    word-break: break-word;\n  }\n\n  /* ===== 对话框内双语字幕（上淡银小日文 + 下跟随酒馆默认字号的中文主体） ===== */\n  .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    gap: 6px;\n    padding: 20px 26px 24px 26px;\n  }\n\n  .custom-aur-dlg-jp,\n  .mes_text .custom-aur-dlg-jp {\n    display: block;\n    font-family: \"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif JP\", \"MS PMincho\", var(--aur-dlg-font);\n    font-size: calc(var(--mainFontSize, 16px) * 0.78);\n    line-height: 1.48;\n    letter-spacing: 0.03em;\n    color: rgba(202, 214, 234, 0.68);\n    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);\n    font-style: normal;\n  }\n\n  .custom-aur-dlg-jp.custom-is-thought {\n    color: rgba(170, 190, 228, 0.66);\n    font-style: italic;\n  }\n\n  .custom-aur-dlg-zh,\n  .mes_text .custom-aur-dlg-zh {\n    display: block;\n    font-size: var(--mainFontSize, 16px);\n    line-height: 1.72;\n    letter-spacing: 0.02em;\n    color: #f3f6fb;\n  }\n\n  .custom-aur-dlg-thought-text.custom-aur-dlg-zh {\n    color: #c8d4ec;\n  }\n\n  /* 底边居中纤细银色倒三角微标（纯矢量，呼应顶边星菱银饰） */\n  .custom-aur-dlg-caret {\n    position: absolute;\n    left: 50%;\n    bottom: -4px;\n    transform: translateX(-50%);\n    width: 16px;\n    height: 9px;\n    background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23edf3fc'/%3E%3Cstop offset='55%25' stop-color='%23b6c2d6'/%3E%3Cstop offset='100%25' stop-color='%237c889e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M1.5 1.2L8 7.6L14.5 1.2L12.7 1.2L8 5.8L3.3 1.2Z' fill='url(%23g)'/%3E%3Cpath d='M5.6 1.2L8 3.6L10.4 1.2Z' fill='%23dce6f5' opacity='0.72'/%3E%3C/svg%3E\") center / contain no-repeat;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n    z-index: 5;\n    pointer-events: none;\n    animation: aurCaretBob 2.2s ease-in-out infinite;\n  }\n\n  .custom-aur-dlg-row.custom-is-thought .custom-aur-dlg-caret {\n    filter: sepia(0.22) hue-rotate(182deg) saturate(1.45) brightness(1.06) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));\n  }\n\n  @keyframes aurCaretBob {\n    0%, 100% { transform: translate(-50%, 0); opacity: 0.92; }\n    50% { transform: translate(-50%, 2px); opacity: 1; }\n  }\n\n  /* ===== 头像画布（与暗银星芒框内沿 1px 精准吻合，零空隙、零白边） ===== */\n  .custom-aur-dlg-avatar {\n    position: absolute;\n    inset: 1px;\n    z-index: 2;\n    overflow: hidden;\n    border-radius: 1px;\n    background: transparent;\n    border: none;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .custom-aur-dlg-avatar svg.aur-pixel-svg,\n  .custom-aur-dlg-avatar svg.aur-initial-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    image-rendering: auto;\n  }\n\n  .custom-aur-dlg-avatar img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  /* 非预设立绘角色可点击上传自定义头像，自动与状态栏 localStorage 同步 */\n  .custom-aur-dlg-avatar.is-customizable {\n    cursor: pointer;\n  }\n\n  .custom-aur-dlg-avatar-hint {\n    position: absolute;\n    inset: auto 0 0 0;\n    background: rgba(7, 9, 14, 0.82);\n    color: #e2e8f5;\n    font-size: 10px;\n    line-height: 1.6;\n    text-align: center;\n    opacity: 0;\n    transition: opacity 0.14s;\n    pointer-events: none;\n    z-index: 3;\n    font-family: var(--aur-dlg-ui-font);\n  }\n\n  .custom-aur-dlg-avatar.is-customizable:hover .custom-aur-dlg-avatar-hint {\n    opacity: 1;\n  }\n\n  /* ===== 移动端 / 窄消息容器适配（<= 520px 或 .is-mobile） ===== */\n  .aur-st-shell.is-mobile .custom-aur-dlg-row {\n    margin: 14px 0;\n    gap: 10px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-side {\n    flex: 0 0 88px;\n    width: 88px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar-frame {\n    width: 88px;\n    height: 88px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-avatar {\n    inset: 1px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-card {\n    min-height: 116px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-plate {\n    margin-top: 5px;\n    min-height: 23px;\n    padding: 3px 6px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-name {\n    font-size: 12px;\n    letter-spacing: 0.06em;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-text {\n    padding: 14px 14px 18px 14px;\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.68;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n    padding: 13px 14px 18px 14px;\n    gap: 4px;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-jp,\n  .aur-st-shell.is-mobile .custom-aur-bi-jp {\n    font-size: calc(var(--mainFontSize, 15px) * 0.78);\n    line-height: 1.45;\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-dlg-zh {\n    font-size: var(--mainFontSize, 15px);\n  }\n\n  .aur-st-shell.is-mobile .custom-aur-bi-zh {\n    font-size: var(--mainFontSize, 15px);\n    line-height: 1.76;\n  }\n\n  @media (max-width: 520px) {\n    .custom-aur-dlg-row {\n      margin: 14px 0;\n      gap: 10px;\n    }\n    .custom-aur-dlg-side {\n      flex: 0 0 88px;\n      width: 88px;\n    }\n    .custom-aur-dlg-avatar-frame {\n      width: 88px;\n      height: 88px;\n    }\n    .custom-aur-dlg-avatar {\n      inset: 1px;\n    }\n    .custom-aur-dlg-card {\n      min-height: 116px;\n    }\n    .custom-aur-dlg-plate {\n      margin-top: 5px;\n      min-height: 23px;\n      padding: 3px 6px;\n    }\n    .custom-aur-dlg-name {\n      font-size: 12px;\n      letter-spacing: 0.06em;\n    }\n    .custom-aur-dlg-text,\n    .mes_text .custom-aur-dlg-text {\n      padding: 14px 14px 18px 14px;\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.68;\n    }\n    .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {\n      padding: 13px 14px 18px 14px;\n      gap: 4px;\n    }\n    .custom-aur-dlg-jp,\n    .custom-aur-bi-jp,\n    .mes_text .custom-aur-dlg-jp,\n    .mes_text .custom-aur-bi-jp {\n      font-size: calc(var(--mainFontSize, 15px) * 0.78);\n      line-height: 1.45;\n    }\n    .custom-aur-dlg-zh,\n    .mes_text .custom-aur-dlg-zh {\n      font-size: var(--mainFontSize, 15px);\n    }\n    .custom-aur-bi-zh,\n    .mes_text .custom-aur-bi-zh {\n      font-size: var(--mainFontSize, 15px);\n      line-height: 1.76;\n    }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .custom-aur-dlg-caret {\n      animation: none;\n    }\n  }\n\n  \n/* Aurelian Prose Topbar & Tarot Modal */\n:root {\n\n    --aur-tb-text: #eef1f6;\n    --aur-tb-soft: #cfd6e3;\n    --aur-tb-muted: #9aa5ba;\n    --aur-tb-silver: #d4dce8;\n    --aur-tb-star: #dce8fa;\n    --aur-tb-gold: #e8d8b8;\n    --aur-tb-rose: #d9a3b2;\n    --aur-tb-blue: #a6c8ff;\n    --aur-tb-font: \"荆南波波黑\", \"Noto Serif SC\", \"Source Han Serif SC\", \"Songti SC\", Georgia, serif;\n    --aur-tb-ui-font: \"荆南波波黑\", \"Microsoft YaHei UI\", \"PingFang SC\", system-ui, sans-serif;\n    --aur-star-tile-sm: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='72' viewBox='0 0 180 72'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M22 14l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.3'/%3E%3Cpath d='M104 18l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.24'/%3E%3Cpath d='M156 10l1.2 3.6 3.6 1.2-3.6 1.2-1.2 3.6-1.2-3.6-3.6-1.2 3.6-1.2z' opacity='0.28'/%3E%3Cpath d='M64 46l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.25'/%3E%3Cpath d='M138 48l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z' opacity='0.22'/%3E%3Ccircle cx='44' cy='22' r='1' opacity='0.28'/%3E%3Ccircle cx='82' cy='12' r='0.9' opacity='0.22'/%3E%3Ccircle cx='126' cy='28' r='1.1' opacity='0.26'/%3E%3Ccircle cx='14' cy='52' r='0.9' opacity='0.22'/%3E%3Ccircle cx='92' cy='56' r='1' opacity='0.2'/%3E%3Ccircle cx='168' cy='42' r='1.1' opacity='0.24'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='54' cy='12' r='0.85' opacity='0.2'/%3E%3Ccircle cx='116' cy='54' r='0.9' opacity='0.2'/%3E%3Ccircle cx='34' cy='44' r='0.8' opacity='0.18'/%3E%3Ccircle cx='148' cy='32' r='0.85' opacity='0.18'/%3E%3C/g%3E%3C/svg%3E\");\n    --aur-star-tile-lg: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.24'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.2'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.18'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.22'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.2'/%3E%3Cpath d='M22 94l.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9z' opacity='0.18'/%3E%3Cpath d='M96 102l1 3 3 1-3 1-1 3-1-3-3-1 3-1z' opacity='0.2'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.24'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.2'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.22'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.2'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.22'/%3E%3Ccircle cx='116' cy='68' r='0.8' opacity='0.18'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.2'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.22'/%3E%3Ccircle cx='132' cy='106' r='0.9' opacity='0.18'/%3E%3C/g%3E%3Cg fill='%23e8d8b8'%3E%3Ccircle cx='78' cy='14' r='0.9' opacity='0.18'/%3E%3Ccircle cx='38' cy='46' r='1' opacity='0.17'/%3E%3Ccircle cx='102' cy='56' r='0.9' opacity='0.18'/%3E%3Ccircle cx='156' cy='34' r='0.8' opacity='0.16'/%3E%3Ccircle cx='82' cy='86' r='1' opacity='0.18'/%3E%3C/g%3E%3C/svg%3E\");\n  \n}\n  /* ===================================================================\n     正文顶部信息栏（与黑银哥特对话框同源：透明星幕渐变 + 银饰微光上下线）\n     =================================================================== */\n  .aur-prose-topbar {\n    position: relative;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px 16px;\n    min-height: 40px;\n    padding: 7px 14px;\n    margin: 4px 0 14px;\n    border-radius: 0;\n    border: none;\n    background-image:\n      var(--aur-star-tile-sm),\n      linear-gradient(\n        90deg,\n        rgba(9, 11, 17, 0.22) 0%,\n        rgba(10, 13, 21, 0.68) 14%,\n        rgba(11, 14, 24, 0.74) 50%,\n        rgba(10, 13, 21, 0.68) 86%,\n        rgba(9, 11, 17, 0.2) 100%\n      );\n    background-size: 180px 72px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    backdrop-filter: blur(4px);\n    font-family: var(--aur-tb-font);\n    font-size: 13px;\n    color: var(--aur-tb-text);\n    flex-wrap: wrap;\n    overflow: visible;\n  }\n  /* 顶边：与对话框同款居中星菱银饰 + 两端淡出 1px 银线 */\n  .aur-prose-topbar::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -11px;\n    height: 22px;\n    pointer-events: none;\n    z-index: 2;\n    background:\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp\") center center / auto 22px no-repeat,\n      linear-gradient(\n        90deg,\n        transparent 0%,\n        rgba(202, 214, 234, 0.26) 14%,\n        rgba(218, 226, 240, 0.48) 50%,\n        rgba(202, 214, 234, 0.26) 86%,\n        transparent 100%\n      ) center center / 100% 1px no-repeat;\n    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.8));\n  }\n  /* 底边：两端淡出 1px 细银光线 */\n  .aur-prose-topbar::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    z-index: 2;\n    background: linear-gradient(\n      90deg,\n      transparent 0%,\n      rgba(196, 208, 228, 0.22) 18%,\n      rgba(214, 222, 236, 0.42) 50%,\n      rgba(196, 208, 228, 0.22) 82%,\n      transparent 100%\n    );\n  }\n  /* 轻微闪烁星点叠层 */\n  .aur-tb-twinkle {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    overflow: hidden;\n    z-index: 1;\n  }\n  .aur-tb-spark {\n    position: absolute;\n    width: 6px;\n    height: 6px;\n    color: rgba(226, 236, 255, 0.72);\n    animation: aurStarTwinkle 3.8s ease-in-out infinite;\n  }\n  .aur-tb-spark svg { width: 100%; height: 100%; display: block; }\n  .aur-tb-spark.s1 { left: 9%; top: 20%; animation-delay: 0s; }\n  .aur-tb-spark.s2 { left: 41%; bottom: 16%; width: 5px; height: 5px; color: rgba(232, 216, 184, 0.62); animation-delay: 1.4s; }\n  .aur-tb-spark.s3 { right: 27%; top: 18%; width: 5px; height: 5px; animation-delay: 2.3s; }\n  .aur-tb-spark.s4 { right: 4%; bottom: 22%; width: 4px; height: 4px; color: rgba(210, 226, 252, 0.6); animation-delay: 0.9s; }\n  @keyframes aurStarTwinkle {\n    0%, 100% { opacity: 0.22; transform: scale(0.82); }\n    50% { opacity: 0.9; transform: scale(1.12); }\n  }\n\n  .aur-tb-group {\n    position: relative;\n    z-index: 3;\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-width: 0;\n  }\n  .aur-tb-time-group { flex: 0 1 auto; flex-wrap: nowrap; }\n  .aur-tb-weather-group { flex: 0 0 auto; }\n  .aur-tb-sep-star {\n    position: relative;\n    z-index: 3;\n    color: rgba(214, 224, 240, 0.42);\n    font-size: 9px;\n    line-height: 1;\n    user-select: none;\n  }\n  .aur-tb-icon {\n    width: 15px;\n    height: 15px;\n    flex: 0 0 15px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    color: #dbe4f2;\n    opacity: 0.9;\n  }\n  .aur-tb-icon svg { width: 15px; height: 15px; display: block; }\n  .aur-tb-date {\n    font-weight: 500;\n    letter-spacing: 0.04em;\n    color: #eef1f6;\n    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.72);\n    white-space: nowrap;\n  }\n  .aur-tb-clock {\n    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n    font-size: 12.5px;\n    font-weight: 600;\n    font-variant-numeric: tabular-nums;\n    letter-spacing: 0.05em;\n    color: #e8e0cf;\n    text-shadow: 0 0 8px rgba(220, 232, 250, 0.25);\n    white-space: nowrap;\n  }\n  .aur-tb-slot {\n    font-family: var(--aur-tb-ui-font);\n    font-size: 10.5px;\n    color: #c2cde0;\n    padding: 1px 7px;\n    border-radius: 999px;\n    background: rgba(186, 204, 232, 0.08);\n    border: 1px solid rgba(206, 218, 238, 0.22);\n    white-space: nowrap;\n  }\n  .aur-tb-weather {\n    color: #dce2ee;\n    letter-spacing: 0.04em;\n    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);\n    white-space: nowrap;\n  }\n\n  /* 顶部栏塔罗入口（轻透银框 + 微型星卡） */\n  .aur-tb-tarot-btn {\n    position: relative;\n    z-index: 3;\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    padding: 3px 9px 3px 5px;\n    border-radius: 3px;\n    border: 1px solid rgba(212, 222, 238, 0.36);\n    background: linear-gradient(180deg, rgba(20, 25, 38, 0.72) 0%, rgba(10, 12, 20, 0.62) 100%);\n    color: #f0f4fa;\n    font-family: var(--aur-tb-font);\n    font-size: 12.5px;\n    font-weight: 600;\n    letter-spacing: 0.05em;\n    cursor: pointer;\n    box-shadow: inset 0 1px 0 rgba(232, 240, 255, 0.14);\n    transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, transform 0.18s ease;\n    white-space: nowrap;\n  }\n  .aur-tb-tarot-btn.is-reversed {\n    border-color: rgba(217, 163, 178, 0.42);\n    background: linear-gradient(180deg, rgba(36, 18, 28, 0.72) 0%, rgba(15, 9, 14, 0.62) 100%);\n    color: #f5e2e8;\n  }\n  .aur-tb-tarot-btn:hover {\n    transform: translateY(-1px);\n    border-color: rgba(236, 242, 252, 0.8);\n    box-shadow: 0 0 14px rgba(196, 218, 252, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.22);\n  }\n  .aur-tb-tarot-btn.is-reversed:hover {\n    border-color: rgba(238, 184, 198, 0.82);\n    box-shadow: 0 0 14px rgba(217, 163, 178, 0.3), inset 0 1px 0 rgba(255, 224, 232, 0.2);\n  }\n  .aur-tb-mini-card {\n    width: 15px;\n    height: 22px;\n    border-radius: 2px;\n    border: 1px solid rgba(226, 234, 248, 0.76);\n    background: radial-gradient(circle at 50% 45%, rgba(44, 56, 86, 0.9) 0%, rgba(10, 12, 20, 0.92) 100%);\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    flex: 0 0 15px;\n    color: #e8d8b8;\n  }\n  .aur-tb-mini-card svg { width: 10px; height: 10px; display: block; }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-mini-card {\n    border-color: rgba(226, 174, 188, 0.8);\n    background: radial-gradient(circle at 50% 45%, rgba(74, 30, 44, 0.9) 0%, rgba(18, 8, 12, 0.92) 100%);\n    color: #efc0cd;\n    transform: rotate(180deg);\n  }\n  .aur-tb-roman {\n    font-family: Georgia, \"Times New Roman\", serif;\n    font-size: 11px;\n    color: #e6d7b8;\n    letter-spacing: 0.04em;\n  }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-roman { color: #e8b3c1; }\n  .aur-tb-ori {\n    font-family: var(--aur-tb-ui-font);\n    font-size: 10px;\n    font-weight: 600;\n    padding: 0 5px;\n    border-radius: 2px;\n    background: rgba(214, 224, 240, 0.12);\n    border: 1px solid rgba(214, 224, 240, 0.28);\n    color: #dde6f5;\n    line-height: 1.5;\n  }\n  .aur-tb-tarot-btn.is-reversed .aur-tb-ori {\n    background: rgba(217, 163, 178, 0.14);\n    border-color: rgba(217, 163, 178, 0.34);\n    color: #efc5d0;\n  }\n  .aur-tb-caret {\n    font-size: 9px;\n    opacity: 0.65;\n    margin-left: -2px;\n  }\n\n  /* ===== 窄栏与手机适配 ===== */\n  .aur-chat-shell[data-width=\"narrow\"] .aur-prose-topbar {\n    gap: 6px 10px;\n    padding: 7px 10px;\n    font-size: 12px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-mes {\n    padding: 14px 12px 18px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-prose-topbar {\n    padding: 8px 10px;\n    gap: 7px 8px;\n    font-size: 12px;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-sep-star { display: none; }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-time-group {\n    flex: 1 1 100%;\n    justify-content: space-between;\n  }\n  .aur-chat-shell[data-width=\"mobile\"] .aur-tb-tarot-btn {\n    margin-left: auto;\n  }\n\n  /* ===== 塔罗详情浮层（黑银星幕玻璃 + 通用星纹卡框，无说教文案） ===== */\n  .aur-tarot-overlay {\n    position: fixed;\n    inset: 0;\n    z-index: 980;\n    background: rgba(4, 5, 9, 0.72);\n    backdrop-filter: blur(8px);\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 16px;\n  }\n  .aur-tarot-overlay[hidden] { display: none; }\n\n  .aur-tarot-dialog {\n    position: relative;\n    width: 100%;\n    max-width: 560px;\n    padding: 28px 24px 24px;\n    background-image:\n      var(--aur-star-tile-lg),\n      linear-gradient(155deg, rgba(16, 20, 32, 0.88) 0%, rgba(9, 11, 18, 0.84) 100%);\n    background-size: 180px 120px, 100% 100%;\n    background-repeat: repeat, no-repeat;\n    border: none;\n    border-radius: 3px;\n    box-shadow:\n      0 26px 80px rgba(0, 0, 0, 0.78),\n      inset 0 0 0 1px rgba(212, 222, 238, 0.14);\n    display: grid;\n    grid-template-columns: 204px 1fr;\n    gap: 24px;\n    align-items: center;\n    perspective: 1000px;\n    animation: aurTarotModalIn 0.28s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed {\n    background-image:\n      var(--aur-star-tile-lg),\n      linear-gradient(155deg, rgba(30, 15, 24, 0.88) 0%, rgba(12, 8, 12, 0.85) 100%);\n    box-shadow:\n      0 26px 80px rgba(0, 0, 0, 0.8),\n      inset 0 0 0 1px rgba(217, 163, 178, 0.18);\n  }\n  /* 弹窗顶/底银饰微光线 */\n  .aur-tarot-dialog::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    top: -12px;\n    height: 24px;\n    pointer-events: none;\n    background:\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/dialogue-bar-ornament.webp\") center center / auto 24px no-repeat,\n      linear-gradient(90deg, transparent 0%, rgba(214, 222, 236, 0.42) 18%, rgba(226, 234, 248, 0.62) 50%, rgba(214, 222, 236, 0.42) 82%, transparent 100%) center center / 100% 1px no-repeat;\n  }\n  .aur-tarot-dialog.is-reversed::before {\n    filter: sepia(0.2) hue-rotate(306deg) saturate(1.25);\n  }\n  .aur-tarot-dialog::after {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 0;\n    height: 1px;\n    pointer-events: none;\n    background: linear-gradient(90deg, transparent 0%, rgba(214, 222, 236, 0.34) 22%, rgba(226, 234, 248, 0.5) 50%, rgba(214, 222, 236, 0.34) 78%, transparent 100%);\n  }\n  .aur-tarot-dialog.is-reversed::after {\n    background: linear-gradient(90deg, transparent 0%, rgba(217, 163, 178, 0.38) 22%, rgba(232, 184, 198, 0.54) 50%, rgba(217, 163, 178, 0.38) 78%, transparent 100%);\n  }\n  @keyframes aurTarotModalIn {\n    0% { opacity: 0; transform: translateY(10px) scale(0.96); }\n    100% { opacity: 1; transform: translateY(0) scale(1); }\n  }\n\n  .aur-tarot-close {\n    position: absolute;\n    top: 10px;\n    right: 12px;\n    width: 28px;\n    height: 28px;\n    border-radius: 50%;\n    border: 1px solid rgba(212, 222, 238, 0.28);\n    background: rgba(12, 15, 24, 0.65);\n    color: #dbe4f2;\n    font-size: 16px;\n    line-height: 1;\n    cursor: pointer;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    transition: border-color 0.16s ease, color 0.16s ease;\n  }\n  .aur-tarot-close:hover { border-color: #eef4ff; color: #fff; }\n\n  /* 通用精致星纹塔罗卡面 */\n  .aur-tarot-card {\n    position: relative;\n    width: 204px;\n    height: 328px;\n    border-radius: 8px;\n    padding: 7px;\n    background:\n      radial-gradient(circle at 50% 34%, rgba(56, 72, 112, 0.34) 0%, rgba(12, 15, 25, 0.94) 68%),\n      linear-gradient(155deg, rgba(28, 34, 52, 0.9) 0%, rgba(9, 11, 18, 0.95) 100%);\n    border: 1px solid rgba(218, 226, 242, 0.62);\n    box-shadow:\n      0 18px 36px rgba(0, 0, 0, 0.68),\n      0 0 26px rgba(180, 206, 248, 0.14),\n      inset 0 1px 0 rgba(255, 255, 255, 0.32);\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    animation: aurTarotFlipIn 0.46s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-card {\n    background:\n      radial-gradient(circle at 50% 34%, rgba(102, 42, 62, 0.34) 0%, rgba(18, 9, 14, 0.94) 68%),\n      linear-gradient(155deg, rgba(44, 20, 30, 0.9) 0%, rgba(12, 7, 10, 0.95) 100%);\n    border-color: rgba(226, 174, 188, 0.64);\n    box-shadow:\n      0 18px 36px rgba(0, 0, 0, 0.7),\n      0 0 26px rgba(217, 163, 178, 0.16),\n      inset 0 1px 0 rgba(255, 224, 232, 0.28);\n  }\n  @keyframes aurTarotFlipIn {\n    0% { transform: rotateY(-36deg) scale(0.93); opacity: 0.45; }\n    100% { transform: rotateY(0deg) scale(1); opacity: 1; }\n  }\n\n  .aur-tarot-inner {\n    position: relative;\n    flex: 1 1 auto;\n    border-radius: 4px;\n    border: 1px solid rgba(228, 220, 200, 0.42);\n    box-shadow: inset 0 0 0 3px rgba(8, 10, 18, 0.56), inset 0 0 24px rgba(0, 0, 0, 0.62);\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: space-between;\n    padding: 10px 10px 10px;\n    overflow: hidden;\n    color: #e9e0ca;\n    background-image: var(--aur-star-tile-lg);\n    background-size: 160px 108px;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-inner {\n    border-color: rgba(224, 174, 188, 0.46);\n    color: #e8bac7;\n  }\n  .aur-tarot-inner::before {\n    content: \"\";\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    background: radial-gradient(circle at 50% 48%, rgba(206, 222, 248, 0.1) 0%, transparent 60%);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-inner::before {\n    background: radial-gradient(circle at 50% 48%, rgba(226, 172, 188, 0.12) 0%, transparent 60%);\n  }\n\n  .aur-tarot-corner {\n    position: absolute;\n    width: 24px;\n    height: 24px;\n    pointer-events: none;\n    opacity: 0.78;\n  }\n  .aur-tarot-corner.tl { top: 4px; left: 4px; }\n  .aur-tarot-corner.tr { top: 4px; right: 4px; transform: scaleX(-1); }\n  .aur-tarot-corner.bl { bottom: 4px; left: 4px; transform: scaleY(-1); }\n  .aur-tarot-corner.br { bottom: 4px; right: 4px; transform: scale(-1, -1); }\n\n  .aur-tarot-roman-plate {\n    position: relative;\n    z-index: 2;\n    padding: 2px 15px;\n    border-radius: 999px;\n    border: 1px solid rgba(226, 232, 244, 0.46);\n    background: rgba(9, 12, 20, 0.62);\n    font-family: Georgia, \"Times New Roman\", serif;\n    font-size: 13px;\n    font-weight: 700;\n    letter-spacing: 0.18em;\n    color: #f3ecda;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-roman-plate {\n    border-color: rgba(226, 174, 188, 0.5);\n    background: rgba(26, 10, 16, 0.68);\n    color: #f5d3dc;\n  }\n\n  .aur-tarot-emblem-stage {\n    position: relative;\n    z-index: 2;\n    width: 162px;\n    height: 204px;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-emblem-stage {\n    transform: rotate(180deg);\n  }\n  .aur-tarot-emblem-stage svg {\n    width: 162px;\n    height: 204px;\n    display: block;\n    filter: drop-shadow(0 0 10px rgba(220, 232, 250, 0.24));\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-emblem-stage svg {\n    filter: drop-shadow(0 0 10px rgba(224, 164, 180, 0.26));\n  }\n\n  .aur-tarot-name-plate {\n    position: relative;\n    z-index: 2;\n    width: 100%;\n    text-align: center;\n    padding: 5px 8px;\n    border-radius: 2px;\n    border: 1px solid rgba(226, 232, 244, 0.36);\n    background: linear-gradient(90deg, rgba(12, 16, 28, 0.28) 0%, rgba(16, 20, 34, 0.85) 20%, rgba(16, 20, 34, 0.85) 80%, rgba(12, 16, 28, 0.28) 100%);\n    font-family: var(--aur-tb-font);\n    font-size: 15.5px;\n    font-weight: 600;\n    letter-spacing: 0.16em;\n    color: #f4f6fa;\n    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-name-plate {\n    border-color: rgba(226, 174, 188, 0.4);\n    background: linear-gradient(90deg, rgba(30, 12, 20, 0.28) 0%, rgba(36, 14, 24, 0.86) 20%, rgba(36, 14, 24, 0.86) 80%, rgba(30, 12, 20, 0.28) 100%);\n    color: #fae6eb;\n  }\n\n  /* 右侧解读面板（精简纯粹，无多余说教） */\n  .aur-tarot-info {\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    min-width: 0;\n  }\n  .aur-tarot-heading-row {\n    display: flex;\n    align-items: center;\n    flex-wrap: wrap;\n    gap: 10px;\n    padding-right: 28px;\n  }\n  .aur-tarot-title {\n    margin: 0;\n    font-family: var(--aur-tb-font);\n    font-size: 24px;\n    font-weight: 600;\n    color: #f4f6fa;\n    letter-spacing: 0.1em;\n    text-shadow: 0 0 12px rgba(210, 226, 252, 0.22);\n  }\n  .aur-tarot-ori-badge {\n    font-size: 11px;\n    font-weight: 600;\n    padding: 2px 9px;\n    border-radius: 2px;\n    background: rgba(214, 224, 240, 0.12);\n    border: 1px solid rgba(214, 224, 240, 0.36);\n    color: #e4ebf7;\n    letter-spacing: 0.08em;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-ori-badge {\n    background: rgba(217, 163, 178, 0.14);\n    border-color: rgba(217, 163, 178, 0.42);\n    color: #f2c4d0;\n  }\n  .aur-tarot-date-line {\n    font-family: var(--aur-tb-font);\n    font-size: 12.5px;\n    color: var(--aur-tb-muted);\n    letter-spacing: 0.05em;\n    padding-bottom: 10px;\n    border-bottom: 1px solid rgba(212, 222, 238, 0.16);\n  }\n  .aur-tarot-block {\n    position: relative;\n    padding: 11px 14px;\n    background: linear-gradient(90deg, rgba(20, 25, 38, 0.56) 0%, rgba(12, 15, 24, 0.24) 100%);\n    border-left: 2px solid rgba(214, 224, 240, 0.48);\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-block {\n    background: linear-gradient(90deg, rgba(40, 18, 28, 0.52) 0%, rgba(16, 8, 12, 0.22) 100%);\n    border-left-color: rgba(217, 163, 178, 0.56);\n  }\n  .aur-tarot-block-label {\n    font-size: 11px;\n    letter-spacing: 0.16em;\n    color: #b8c6de;\n    margin-bottom: 5px;\n    font-weight: 600;\n  }\n  .aur-tarot-dialog.is-reversed .aur-tarot-block-label { color: #dfb0be; }\n  .aur-tarot-block-text {\n    font-family: var(--aur-tb-font);\n    font-size: 14.5px;\n    line-height: 1.72;\n    color: #eef1f6;\n  }\n\n  @media (max-width: 580px) {\n    .aur-tarot-dialog {\n      grid-template-columns: 1fr;\n      justify-items: center;\n      padding: 24px 16px 20px;\n      gap: 18px;\n      max-height: 92vh;\n      overflow-y: auto;\n    }\n    .aur-tarot-card { width: 182px; height: 292px; }\n    .aur-tarot-emblem-stage, .aur-tarot-emblem-stage svg { width: 142px; height: 176px; }\n    .aur-tarot-info { width: 100%; }\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-tarot-dialog, .aur-tarot-card, .aur-tarot-emblem-stage, .aur-tb-tarot-btn, .aur-tb-spark {\n      animation: none !important;\n      transition-duration: 0.01ms !important;\n    }\n  }\n".split(PRIMARY_CDN).join(ACTIVE_CDN);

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
    let cssText = DIALOGUE_CSS;
    try {
      const bm = hw && hw.__aurelianBlobAssets;
      if (bm) {
        cssText = cssText.replace(
          /https?:\/\/[^"'\s)]+?\/(assets\/(?:ui|fonts)\/[^"'\s)?#]+(?:\.webp|\.woff2))/g,
          (full, rel) => (bm[rel] ? bm[rel] : full)
        );
      }
    } catch (_e) {}
    if (st.textContent !== cssText) st.textContent = cssText;
  }

  function seedKnownAvatarCss() {
    try {
      const map = AVATAR_ENGINE && AVATAR_ENGINE.CHAR_PORTRAIT_URLS;
      if (!map || typeof map !== 'object') return;
      for (const speaker of Object.keys(map)) {
        const url = map[speaker];
        if (!url) continue;
        const attr = escapeCssAttr(speaker);
        const cssUrl = escapeCssUrl(url);
        const rule =
          '.aur-dlg-avatar[data-aur-avatar="' + attr + '"],' +
          '.custom-aur-dlg-avatar[data-aur-avatar="' + attr + '"]{' +
          'background-color:transparent;background-image:url("' + cssUrl + '");' +
          'background-size:cover;background-position:center top;image-rendering:auto;background-repeat:no-repeat;}';
        if (avatarCssRules.get(speaker) !== rule) {
          avatarCssRules.set(speaker, rule);
          avatarCssDirty = true;
        }
      }
      flushAvatarCss();
    } catch (_e) {}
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
    const bgSizing = info.url
      ? 'background-size:cover;background-position:center top;image-rendering:auto;'
      : 'background-size:contain;background-position:center center;image-rendering:auto;';
    const rule =
      '.aur-dlg-avatar[data-aur-avatar="' + attr + '"],' +
      '.custom-aur-dlg-avatar[data-aur-avatar="' + attr + '"]{' +
      'background-color:transparent;background-image:url("' + cssUrl + '");' +
      bgSizing + 'background-repeat:no-repeat;}';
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
    const rawSpeaker = row.getAttribute('data-aur-speaker') || (nameEl ? nameEl.textContent.trim() : '');
    if (!rawSpeaker) return;
    const speaker = typeof AVATAR_ENGINE.normalizeSpeakerName === 'function'
      ? (AVATAR_ENGINE.normalizeSpeakerName(rawSpeaker, statData) || rawSpeaker)
      : rawSpeaker;
    if (speaker !== rawSpeaker) {
      row.setAttribute('data-aur-speaker', speaker);
      avBox.setAttribute('data-aur-avatar', speaker);
      if (nameEl) nameEl.textContent = speaker;
    }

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
      avBox.title = '点击为「' + entry.baseName + '」上传本地头像（自动与状态栏和战斗画面同步）';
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

  // ===== 正文顶部星幕信息栏与每日塔罗弹窗（挂载至每条 AI 消息顶部） =====
  const TOPBAR_MODAL_HTML = "<div class=\"aur-tarot-overlay\" id=\"aurTarotOverlay\" hidden role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"tarotModalTitle\">\n    <div class=\"aur-tarot-dialog\" id=\"aurTarotDialog\">\n      <button type=\"button\" class=\"aur-tarot-close\" id=\"aurTarotCloseBtn\" aria-label=\"关闭塔罗详情\">×</button>\n\n      <div class=\"aur-tarot-card\" id=\"aurTarotCard\">\n        <div class=\"aur-tarot-inner\">\n          <svg class=\"aur-tarot-corner tl\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\">\n            <path d=\"M2 20V6Q2 2 6 2h14\"/><path d=\"M6 16V9Q6 6 9 6h7\"/><circle cx=\"11\" cy=\"11\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n          </svg>\n          <svg class=\"aur-tarot-corner tr\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\">\n            <path d=\"M2 20V6Q2 2 6 2h14\"/><path d=\"M6 16V9Q6 6 9 6h7\"/><circle cx=\"11\" cy=\"11\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n          </svg>\n          <svg class=\"aur-tarot-corner bl\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\">\n            <path d=\"M2 20V6Q2 2 6 2h14\"/><path d=\"M6 16V9Q6 6 9 6h7\"/><circle cx=\"11\" cy=\"11\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n          </svg>\n          <svg class=\"aur-tarot-corner br\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\">\n            <path d=\"M2 20V6Q2 2 6 2h14\"/><path d=\"M6 16V9Q6 6 9 6h7\"/><circle cx=\"11\" cy=\"11\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n          </svg>\n\n          <div class=\"aur-tarot-roman-plate\" id=\"tarotModalRoman\">X</div>\n          <div class=\"aur-tarot-emblem-stage\" id=\"tarotEmblemStage\"></div>\n          <div class=\"aur-tarot-name-plate\" id=\"tarotModalPlateName\">命运之轮</div>\n        </div>\n      </div>\n\n      <div class=\"aur-tarot-info\">\n        <div class=\"aur-tarot-heading-row\">\n          <h2 class=\"aur-tarot-title\" id=\"tarotModalTitle\">命运之轮</h2>\n          <span class=\"aur-tarot-ori-badge\" id=\"tarotModalOri\">正位</span>\n        </div>\n        <div class=\"aur-tarot-date-line\" id=\"tarotModalDate\">星历 742 年 4 月 18 日</div>\n\n        <div class=\"aur-tarot-block\">\n          <div class=\"aur-tarot-block-label\">今日签语</div>\n          <div class=\"aur-tarot-block-text\" id=\"tarotModalSign\"></div>\n        </div>\n\n        <div class=\"aur-tarot-block\">\n          <div class=\"aur-tarot-block-label\">命途牵引</div>\n          <div class=\"aur-tarot-block-text\" id=\"tarotModalHint\"></div>\n        </div>\n      </div>\n    </div>\n  </div>";
  const TOPBAR_MODAL_ID = 'aurTarotOverlay';
  let tarotModalBound = false;

  function ensureTarotModal() {
    const doc = hostDoc();
    let ov = doc.getElementById(TOPBAR_MODAL_ID);
    if (!ov && doc.body) {
      const wrap = doc.createElement('div');
      wrap.innerHTML = TOPBAR_MODAL_HTML;
      ov = wrap.firstElementChild;
      if (ov) doc.body.appendChild(ov);
    }
    if (ov && !tarotModalBound) {
      tarotModalBound = true;
      const closeBtn = ov.querySelector('#aurTarotCloseBtn');
      const closeModal = () => { ov.hidden = true; };
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      ov.addEventListener('click', (e) => { if (e.target === ov) closeModal(); });
      const onKey = (e) => { if (e.key === 'Escape' && !ov.hidden) closeModal(); };
      hw.addEventListener('keydown', onKey);
      disposers.push(() => {
        try { hw.removeEventListener('keydown', onKey); } catch (_e) {}
        try { if (ov && ov.parentNode) ov.remove(); } catch (_e) {}
      });
    }
    return ov;
  }

  function openTarotModal(t) {
    const ov = ensureTarotModal();
    if (!ov || !t) return;
    const dialog = ov.querySelector('#aurTarotDialog');
    const cardEl = ov.querySelector('#aurTarotCard');
    const romanEl = ov.querySelector('#tarotModalRoman');
    const stageEl = ov.querySelector('#tarotEmblemStage');
    const plateNameEl = ov.querySelector('#tarotModalPlateName');
    const titleEl = ov.querySelector('#tarotModalTitle');
    const oriEl = ov.querySelector('#tarotModalOri');
    const dateEl = ov.querySelector('#tarotModalDate');
    const signEl = ov.querySelector('#tarotModalSign');
    const hintEl = ov.querySelector('#tarotModalHint');
    if (dialog) dialog.classList.toggle('is-reversed', t.正逆 === '逆位');
    if (romanEl) romanEl.textContent = t.罗马序 || '0';
    if (stageEl) stageEl.innerHTML = buildEmblemSvg(t.牌序);
    if (plateNameEl) plateNameEl.textContent = t.牌名 || '愚者';
    if (titleEl) titleEl.textContent = t.牌名 || '愚者';
    if (oriEl) oriEl.textContent = t.正逆 || '正位';
    if (dateEl) dateEl.textContent = t.日期键 || '';
    if (signEl) signEl.textContent = t.短签 || '';
    if (hintEl) hintEl.textContent = t.倾向 || '';
    if (cardEl) {
      cardEl.style.animation = 'none';
      void cardEl.offsetWidth;
      cardEl.style.animation = '';
    }
    ov.hidden = false;
  }

  // 与 src/scripts/zod_schema.js 的 TAROT_DECK 严格一致
  const TAROT_DECK = [
    { num: 0, roman: '0', name: '愚者', upright: { sign: '轻装踏入未知，意外常先于计划而来', hint: '风向未定，轻装之处自有容身之地' }, reversed: { sign: '脚步过急，疏忽易让小事横生枝节', hint: '脚下虚浮，看似平坦处多留三分心' } },
    { num: 1, roman: 'I', name: '魔术师', upright: { sign: '手边筹码齐备，巧妙调度便能破局', hint: '诸物暗合，一念转折胜过千番费力' }, reversed: { sign: '虚张声势易露马脚，技法须防走偏', hint: '表里错位，眼见之巧未必真能称手' } },
    { num: 2, roman: 'II', name: '女祭司', upright: { sign: '静水藏声，沉默之处反有清晰答案', hint: '帘幕低垂，未出口的部分更为要紧' }, reversed: { sign: '流言遮耳，半真半假最易扰人判断', hint: '回声杂乱，静水被搅后难照原形' } },
    { num: 3, roman: 'III', name: '女皇', upright: { sign: '丰饶回暖，款待与人情顺势生芽', hint: '枝叶舒展，温和之气自会引来回响' }, reversed: { sign: '纵情耗费，温情表象下暗积拖延', hint: '熟果过沉，贪恋余温反而耗神' } },
    { num: 4, roman: 'IV', name: '皇帝', upright: { sign: '规矩森严，依循凭据与次序最稳', hint: '界线分明，循轨而行自有安稳' }, reversed: { sign: '刚硬生隙，苛令或傲慢引发摩擦', hint: '石壁生冷，越想压住越易反弹' } },
    { num: 5, roman: 'V', name: '教皇', upright: { sign: '古训与口碑仍是今日最可靠的凭依', hint: '钟声守旧，前人足迹仍在余荫里' }, reversed: { sign: '墨守成规反而误事，私径暗流浮动', hint: '礼数松弛，旧章之外暗涌新声' } },
    { num: 6, roman: 'VI', name: '恋人', upright: { sign: '呼应相生，结伴同行比独行更有收获', hint: '两光相映，今日气机宜合不宜孤' }, reversed: { sign: '意见相左，各执一词难两全', hint: '弦音略偏，心意隔着一层薄雾' } },
    { num: 7, roman: 'VII', name: '战车', upright: { sign: '意志成轨，稳住方向便可乘势推进', hint: '势头向前，收紧心神便能穿风' }, reversed: { sign: '失速偏轨，冒进容易撞上暗礁', hint: '缰绳打滑，急行之地反藏逆风' } },
    { num: 8, roman: 'VIII', name: '力量', upright: { sign: '柔韧胜蛮力，耐性足以驯服躁动', hint: '暗火驯顺，越缓处越见分量' }, reversed: { sign: '心浮气躁，一时意气反耗精神', hint: '余焰躁动，强按下去只会反灼' } },
    { num: 9, roman: 'IX', name: '隐者', upright: { sign: '提灯独行，放慢脚步更能看清纹理', hint: '灯影收拢，喧嚣退后才听得真' }, reversed: { sign: '闭门钻牛角尖，孤立反而错失外援', hint: '雾合四壁，独处久了反易失向' } },
    { num: 10, roman: 'X', name: '命运之轮', upright: { sign: '旧局将转，意外机遇擦肩而过', hint: '风口微转，旧秩序悄然松开一缝' }, reversed: { sign: '运势打滑，好事多磨须留后手', hint: '齿轮微滞，本该顺滑处陡生波澜' } },
    { num: 11, roman: 'XI', name: '正义', upright: { sign: '账目分明，过往所作所为自有回音', hint: '秤盘无声，欠与还皆在今日落定' }, reversed: { sign: '砝码倾斜，偏私与漏账浮出水面', hint: '尺度摇晃，明暗之间易起偏差' } },
    { num: 12, roman: 'XII', name: '倒吊人', upright: { sign: '换个角度看局，暂缓反而是留白', hint: '天地倒悬，暂驻一刻另见风光' }, reversed: { sign: '久拖无果，勉强坚持只会白耗力气', hint: '悬而未落，迟疑本身成了消耗' } },
    { num: 13, roman: 'XIII', name: '死神', upright: { sign: '旧页翻过，收尾之后自有新路', hint: '残灰欲冷，退场之物不必强留' }, reversed: { sign: '不肯放手，腐旧余波仍会牵绊脚步', hint: '余烬未熄，旧日影子仍在徘徊' } },
    { num: 14, roman: 'XIV', name: '节制', upright: { sign: '火候匀称，调和之道化解急冲突', hint: '冷暖相济，折中之处最得安宁' }, reversed: { sign: '冷热失衡，过度偏向易惹副作用', hint: '水火微冲，失了分寸便生燥意' } },
    { num: 15, roman: 'XV', name: '恶魔', upright: { sign: '诱饵发亮，甜头背后多系暗钩', hint: '暗香浮浅，光鲜底下多系细索' }, reversed: { sign: '束缚松动，看清贪念便能抽身', hint: '锁扣松动，迷雾散角露出一隙清白' } },
    { num: 16, roman: 'XVI', name: '高塔', upright: { sign: '裂纹见光，看似稳固的安排突然松动', hint: '云压檐低，看似牢靠之物暗含裂声' }, reversed: { sign: '余震未止，小故障若不修便会扩大', hint: '雷声远滚，裂隙仍在悄然延伸' } },
    { num: 17, roman: 'XVII', name: '星星', upright: { sign: '微光落定，绝望散后心神重归清朗', hint: '微光垂落，静夜之中自有慰藉' }, reversed: { sign: '期望落空一截，信心暂被薄雾遮住', hint: '星色朦胧，指路之芒暂隐云后' } },
    { num: 18, roman: 'XVIII', name: '月亮', upright: { sign: '雾影重重，直觉敏锐却难辨虚实', hint: '潮影摇晃，直觉先于眼见而动' }, reversed: { sign: '潮雾渐退，先前疑虑逐一水落石出', hint: '残雾渐开，幻影底下初露真廓' } },
    { num: 19, roman: 'XIX', name: '太阳', upright: { sign: '朗照万里，明面上的善意与喜讯汇聚', hint: '朗色铺开，阴翳暂退、生机向暖' }, reversed: { sign: '日影过盛，耀眼表象里夹杂小骄躁', hint: '日影偏斜，明处虽亮却带微倦' } },
    { num: 20, roman: 'XX', name: '审判', upright: { sign: '旧事响钟，先前的选择迎来回响', hint: '远钟轻叩，沉眠之音正在苏醒' }, reversed: { sign: '回音拖沓，逃避决断反令负担加重', hint: '回音迟缓，该落的话语卡在喉间' } },
    { num: 21, roman: 'XXI', name: '世界', upright: { sign: '环已合拢，阶段历练迎来圆满收束', hint: '圆环渐合，前路余韵舒展如初' }, reversed: { sign: '仅差临门一脚，尚余一缕细枝未结', hint: '弦缺一寸，尚有一缕未归其位' } },
  ];

  // 22 张大阿卡纳中央细线星纹符号（viewBox 162x204）
  const CARD_GLYPHS = {
    0: '<circle cx="81" cy="70" r="9"/><path d="M81 79v46M62 96l19-10 18 14M69 136l12-12 14 14M98 64l10-16M96 58l14-6"/>',
    1: '<path d="M81 58v78M68 72l13-14 13 14"/><path d="M58 104c0-10 14-10 23 0s23 10 23 0-14-10-23 0-23 10-23 0z"/><circle cx="81" cy="52" r="2.5" fill="currentColor" stroke="none"/>',
    2: '<path d="M81 56a28 28 0 1 0 0 56 20 20 0 1 1 0-56z"/><path d="M62 120h38l-6 22H68zM81 114v28"/><circle cx="81" cy="84" r="3" fill="currentColor" stroke="none"/>',
    3: '<path d="M58 118l7-34 16 18 16-18 7 34z"/><path d="M58 124h46"/><circle cx="81" cy="64" r="10"/><path d="M81 54v-8M81 82v-8"/>',
    4: '<circle cx="81" cy="108" r="24"/><path d="M81 84V56M69 68h24M57 108h48M81 84v48"/><path d="M74 56h14"/>',
    5: '<path d="M81 56v88M63 72h36M69 90h24M73 108h16"/><circle cx="62" cy="128" r="7"/><circle cx="100" cy="128" r="7"/>',
    6: '<circle cx="70" cy="100" r="20"/><circle cx="92" cy="100" r="20"/><path d="M81 54l6 10-6 10-6-10z"/>',
    7: '<rect x="61" y="92" width="40" height="32" rx="4"/><circle cx="61" cy="124" r="10"/><circle cx="101" cy="124" r="10"/><path d="M81 92V58M65 70l16-12 16 12"/>',
    8: '<path d="M55 76c0-10 15-10 26 0s26 10 26 0-15-10-26 0-26 10-26 0z"/><path d="M81 96c14 14 18 28 0 42-18-14-14-28 0-42z"/><circle cx="81" cy="122" r="5"/>',
    9: '<path d="M70 132V76l11-18 11 18v56z"/><path d="M62 82h38l-6 44H68z"/><path d="M81 92l4 10 10 2-8 7 2 10-8-5-8 5 2-10-8-7 10-2z"/>',
    10: '<circle cx="81" cy="102" r="32"/><circle cx="81" cy="102" r="12"/><path d="M81 70v64M49 102h64M58 79l46 46M104 79l-46 46"/>',
    11: '<path d="M81 56v86M56 142h50M50 82h62"/><path d="M54 82l-8 28h16zM108 82l-8 28h16z"/><circle cx="81" cy="56" r="3.5"/>',
    12: '<path d="M58 66h46M81 66v24M81 90l-16 32h32zM81 122v18"/><circle cx="81" cy="144" r="7"/>',
    13: '<path d="M60 140L100 64"/><path d="M100 64c-18-12-40-4-44 18 14-8 28-6 40 2"/><circle cx="81" cy="116" r="11"/><path d="M81 105v22"/>',
    14: '<path d="M62 72h18l-3 22H65zM82 110h18l-3 22H85z"/><path d="M71 94c0 14 20 2 20 16M58 140h46"/>',
    15: '<path d="M81 60l14 42-36-26h44l-36 26z"/><path d="M58 58c6 12 14 14 23 14s17-2 23-14"/><circle cx="81" cy="134" r="8"/>',
    16: '<path d="M63 142V80l6-12h6v8h12v-8h6l6 12v62z"/><path d="M56 142h50M86 48l-14 22h10l-10 22"/>',
    17: '<path d="M81 52l7 26 24-12-12 24 26 7-26 7 12 24-24-12-7 26-7-26-24 12 12-24-26-7 26-7-12-24 24 12z"/><circle cx="81" cy="97" r="6"/>',
    18: '<path d="M88 60a28 28 0 1 0 0 56 21 21 0 1 1 0-56z"/><path d="M52 126c10-6 18 6 28 0s18 6 28 0M58 138c8-5 16 5 24 0s16 5 22 0"/>',
    19: '<circle cx="81" cy="100" r="19"/><path d="M81 54v16M81 130v16M35 100h16M111 100h16M49 68l11 11M102 121l11 11M113 68l-11 11M60 121l-11 11"/>',
    20: '<path d="M81 54v88M61 78h40"/><path d="M68 118l-14 14h54l-14-14z"/><circle cx="81" cy="78" r="9"/>',
    21: '<ellipse cx="81" cy="102" rx="28" ry="38"/><path d="M81 64v76M53 102h56M60 80c12 8 30 8 42 0M60 124c12-8 30-8 42 0"/>',
  };

  const STAR_4_SVG = '<svg viewBox="0 0 12 12" fill="currentColor"><path d="M6 0.4l1.3 4.3L11.6 6 7.3 7.3 6 11.6 4.7 7.3 0.4 6l4.3-1.3z"/></svg>';

  const WEATHER_SVGS = {
    clear: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="9" cy="9" r="3.4"/><path d="M9 2v2M9 14v2M2 9h2M14 9h2M4.1 4.1l1.4 1.4M12.5 12.5l1.4 1.4M13.9 4.1l-1.4 1.4M5.5 12.5l-1.4 1.4"/></svg>',
    cloud: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M4.8 13.2h8.7a2.8 2.8 0 0 0 .3-5.6 4.2 4.2 0 0 0-8.1-.9A2.6 2.6 0 0 0 4.8 13.2z"/></svg>',
    rain: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 10.6h9a2.5 2.5 0 0 0 .2-5 3.9 3.9 0 0 0-7.5-.8 2.4 2.4 0 0 0-1.7 5.8z"/><path d="M6.2 13l-1 2.4M9.4 13l-1 2.4M12.6 13l-1 2.4"/></svg>',
    storm: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 10h9a2.5 2.5 0 0 0 .2-5 3.9 3.9 0 0 0-7.5-.8A2.4 2.4 0 0 0 4.6 10z"/><path d="M9.6 10.5L7.3 13.6h2.2L8.1 16.5"/></svg>',
    snow: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M9 2.5v13M3.4 5.8l11.2 6.4M14.6 5.8L3.4 12.2"/><circle cx="9" cy="9" r="1.4" fill="currentColor" stroke="none"/></svg>',
    fog: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 6.5h12M4.5 9.5h10M2.5 12.5h11"/></svg>',
    mana: '<svg viewBox="0 0 18 18" fill="none" stroke="#a6c8ff" stroke-width="1.35" stroke-linejoin="round"><path d="M9 2l2.2 4.8L16 9l-4.8 2.2L9 16l-2.2-4.8L2 9l4.8-2.2z"/><circle cx="14" cy="4" r="1" fill="#d8eaff" stroke="none"/></svg>',
  };

  function getWeatherSvg(weather) {
    const w = String(weather || '');
    if (w.includes('魔力') || w.includes('潮汐')) return WEATHER_SVGS.mana;
    if (w.includes('雷') || (w.includes('暴') && !w.includes('雪'))) return WEATHER_SVGS.storm;
    if (w.includes('雪') || w.includes('霜')) return WEATHER_SVGS.snow;
    if (w.includes('雨')) return WEATHER_SVGS.rain;
    if (w.includes('雾') || w.includes('霾')) return WEATHER_SVGS.fog;
    if (w.includes('阴') || w.includes('云')) return WEATHER_SVGS.cloud;
    return WEATHER_SVGS.clear;
  }

  function deriveTimeSlot(hhmm) {
    const m = String(hhmm || '').match(/^(\d{1,2}):(\d{1,2})$/);
    if (!m) return '清晨';
    const mins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    if (mins >= 300 && mins <= 479) return '清晨';
    if (mins >= 480 && mins <= 659) return '上午';
    if (mins >= 660 && mins <= 809) return '正午';
    if (mins >= 810 && mins <= 1019) return '午后';
    if (mins >= 1020 && mins <= 1169) return '黄昏';
    if (mins >= 1170 && mins <= 1379) return '夜晚';
    return '深夜';
  }

  function buildTarotSnapshot(dateKey, idx, ori, recentIds = []) {
    const card = TAROT_DECK[idx] || TAROT_DECK[0];
    const safeOri = ori === '逆位' ? '逆位' : '正位';
    const facet = safeOri === '逆位' ? card.reversed : card.upright;
    return {
      日期键: dateKey,
      牌序: card.num,
      罗马序: card.roman,
      牌名: card.name,
      正逆: safeOri,
      短签: facet.sign,
      倾向: facet.hint,
      近期牌史: [...recentIds.filter(v => v !== card.num), card.num].slice(-3),
    };
  }

  function drawTarotCard(dateKey, recentIds = []) {
    const blocked = new Set(recentIds.slice(-3));
    const pool = TAROT_DECK.filter(c => !blocked.has(c.num));
    const pick = (pool.length ? pool : TAROT_DECK)[Math.floor(Math.random() * (pool.length || TAROT_DECK.length))];
    const ori = Math.random() < 0.5 ? '逆位' : '正位';
    return buildTarotSnapshot(dateKey, pick.num, ori, recentIds);
  }

  function advanceDateStr(dateStr) {
    const m = String(dateStr).match(/星历\s*(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日/);
    if (!m) return '星历 742 年 4 月 2 日';
    let y = parseInt(m[1], 10);
    let mo = parseInt(m[2], 10);
    let d = parseInt(m[3], 10) + 1;
    if (d > 30) { d = 1; mo += 1; }
    if (mo > 12) { mo = 1; y += 1; }
    return `星历 ${y} 年 ${mo} 月 ${d} 日`;
  }

  function buildEmblemSvg(cardNum) {
    const glyph = CARD_GLYPHS[cardNum] || CARD_GLYPHS[0];
    return `
      <svg viewBox="0 0 162 204" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="6" y="6" width="150" height="192" rx="74" stroke-width="0.9" opacity="0.45"/>
        <circle cx="81" cy="102" r="56" stroke-width="1.15" opacity="0.8"/>
        <circle cx="81" cy="102" r="50" stroke-width="0.85" stroke-dasharray="2.4 4.2" opacity="0.7"/>
        <circle cx="81" cy="102" r="42" stroke-width="0.85" opacity="0.38"/>
        <path d="M81 18l2.8 8.5 8.5 2.8-8.5 2.8-2.8 8.5-2.8-8.5-8.5-2.8 8.5-2.8z" fill="currentColor" stroke="none" opacity="0.78"/>
        <path d="M81 163l2.4 7.2 7.2 2.4-7.2 2.4-2.4 7.2-2.4-7.2-7.2-2.4 7.2-2.4z" fill="currentColor" stroke="none" opacity="0.74"/>
        <path d="M18 102h11M133 102h11M81 42v4M81 158v4" stroke-width="0.95" opacity="0.58"/>
        <path d="M38 56l10 10M124 56l-10 10M38 148l10-10M124 148l-10-10" stroke-width="0.75" opacity="0.35"/>
        <g stroke-width="1.65">${glyph}</g>
      </svg>
    `;
  }

  function buildTopBarEl(worldState, floorLabel) {
    const t = worldState.塔罗;
    const isRev = t.正逆 === '逆位';
    const bar = document.createElement('header');
    bar.className = 'aur-prose-topbar';
    bar.setAttribute('aria-label', `${floorLabel} 顶部世界信息栏`);

    const twinkle = document.createElement('div');
    twinkle.className = 'aur-tb-twinkle';
    ['s1', 's2', 's3', 's4'].forEach((cls) => {
      const sp = document.createElement('span');
      sp.className = `aur-tb-spark ${cls}`;
      sp.innerHTML = STAR_4_SVG;
      twinkle.appendChild(sp);
    });

    const timeGroup = document.createElement('div');
    timeGroup.className = 'aur-tb-group aur-tb-time-group';
    const clockIco = document.createElement('span');
    clockIco.className = 'aur-tb-icon';
    clockIco.innerHTML = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><circle cx="9" cy="9" r="6.5"/><path d="M9 5.2V9l2.5 1.8"/><path d="M7.2 1.8h3.6"/></svg>';
    const dateSpan = document.createElement('span');
    dateSpan.className = 'aur-tb-date';
    dateSpan.textContent = worldState.日期;
    const clockSpan = document.createElement('span');
    clockSpan.className = 'aur-tb-clock';
    clockSpan.textContent = worldState.时间;
    const slotSpan = document.createElement('span');
    slotSpan.className = 'aur-tb-slot';
    slotSpan.textContent = deriveTimeSlot(worldState.时间);
    timeGroup.append(clockIco, dateSpan, clockSpan, slotSpan);

    const sep1 = document.createElement('span');
    sep1.className = 'aur-tb-sep-star';
    sep1.textContent = '✦';

    const weatherGroup = document.createElement('div');
    weatherGroup.className = 'aur-tb-group aur-tb-weather-group';
    const wIco = document.createElement('span');
    wIco.className = 'aur-tb-icon';
    wIco.innerHTML = getWeatherSvg(worldState.天气);
    const wText = document.createElement('span');
    wText.className = 'aur-tb-weather';
    wText.textContent = worldState.天气;
    weatherGroup.append(wIco, wText);

    const sep2 = document.createElement('span');
    sep2.className = 'aur-tb-sep-star';
    sep2.textContent = '✦';

    const tarotBtn = document.createElement('button');
    tarotBtn.type = 'button';
    tarotBtn.className = isRev ? 'aur-tb-tarot-btn is-reversed' : 'aur-tb-tarot-btn';
    const mini = document.createElement('span');
    mini.className = 'aur-tb-mini-card';
    mini.innerHTML = STAR_4_SVG;
    const roman = document.createElement('span');
    roman.className = 'aur-tb-roman';
    roman.textContent = t.罗马序;
    const name = document.createElement('span');
    name.textContent = t.牌名;
    const ori = document.createElement('span');
    ori.className = 'aur-tb-ori';
    ori.textContent = t.正逆;
    const caret = document.createElement('span');
    caret.className = 'aur-tb-caret';
    caret.textContent = '▾';
    tarotBtn.append(mini, roman, name, ori, caret);
    tarotBtn.addEventListener('click', () => openTarotModal(t));

    bar.append(twinkle, timeGroup, sep1, weatherGroup, sep2, tarotBtn);
    return bar;
  }



  function readWorldForMessage(mesId) {
    const mvu = window.Mvu || hw.Mvu;
    const getVars = typeof window.getVariables === 'function' ? window.getVariables : hw.getVariables;
    const attempts = [
      () => mvu?.getMvuData?.({ type: 'message', message_id: mesId })?.stat_data?.世界,
      () => getVars?.({ type: 'message', message_id: mesId })?.stat_data?.世界,
    ];
    for (let i = 0; i < attempts.length; i++) {
      try {
        const w = attempts[i]();
        if (w && typeof w === 'object') return w;
      } catch (_e) {}
    }
    return null;
  }

  function normalizeFloorWorld(w) {
    if (!w || typeof w !== 'object') return null;
    const dateStr = String(w.日期 || '').trim();
    const timeStr = /^\d{1,2}:\d{2}$/.test(String(w.时间 || '').trim())
      ? String(w.时间).trim().padStart(5, '0')
      : '07:30';
    const weatherStr = String(w.天气 || '').trim() || '晴朗';
    if (!dateStr && !w.塔罗) return null;
    let tarot = w.塔罗 && typeof w.塔罗 === 'object' ? w.塔罗 : null;
    if (!tarot || !tarot.牌名) {
      tarot = buildTarotSnapshot(dateStr || '星历初日', 0, '正位', [0]);
    } else if (!tarot.短签 || !tarot.倾向) {
      const idx = Number.isFinite(Number(tarot.牌序)) ? Number(tarot.牌序) : 0;
      tarot = buildTarotSnapshot(tarot.日期键 || dateStr || '星历初日', idx, tarot.正逆 === '逆位' ? '逆位' : '正位', Array.isArray(tarot.近期牌序) ? tarot.近期牌序 : [idx]);
    }
    return {
      日期: dateStr || tarot.日期键 || '星历初日',
      时间: timeStr,
      天气: weatherStr,
      塔罗: tarot,
    };
  }

  function hydrateTopbars() {
    const doc = hostDoc();
    const chat = doc.getElementById('chat');
    if (!chat) return;
    ensureStyle();
    const msgs = chat.querySelectorAll('.mes[mesid]');
    for (let i = 0; i < msgs.length; i++) {
      const mes = msgs[i];
      if (mes.getAttribute('is_user') === 'true' || mes.getAttribute('is_system') === 'true') continue;
      const mesId = Number(mes.getAttribute('mesid'));
      if (!Number.isFinite(mesId) || mesId <= 0) continue;
      const mesText = mes.querySelector('.mes_text');
      if (!mesText) continue;
      const world = normalizeFloorWorld(readWorldForMessage(mesId));
      if (!world) continue;
      const sig = JSON.stringify([world.日期, world.时间, world.天气, world.塔罗.牌序, world.塔罗.正逆, world.塔罗.日期键]);
      const existing = mesText.querySelector(':scope > .aur-prose-topbar');
      if (existing && existing.dataset.aurTbSig === sig) continue;
      const bar = buildTopBarEl(world, '第 ' + mesId + ' 楼');
      bar.dataset.aurTbSig = sig;
      if (existing) {
        existing.replaceWith(bar);
      } else {
        mesText.insertBefore(bar, mesText.firstChild);
      }
    }
  }

  function hydrateAll(force = false) {
    const doc = hostDoc();
    if (force) invalidateCaches();
    const rows = doc.querySelectorAll('.aur-dlg-row, .custom-aur-dlg-row');
    hydrateRows(rows, force, force);
    try { hydrateTopbars(); } catch (_e) {}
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
      if (m.type === 'attributes') {
        const t = m.target;
        if (t && t.nodeType === 1) {
          if (typeof t.matches === 'function' && t.matches(sel)) found.add(t);
          else if (typeof t.closest === 'function') {
            const p = t.closest(sel);
            if (p) found.add(p);
          }
        }
        continue;
      }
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
          if (list.length) {
            for (let k = 0; k < list.length; k++) found.add(list[k]);
          } else if (typeof node.closest === 'function') {
            const parentRow = node.closest(sel);
            if (parentRow) found.add(parentRow);
          }
        }
      }
      // 流式 DOM diff（如 morphdom）仅替换行内头像或清空子节点时，回溯父级对话框行
      if (m.target && m.target.nodeType === 1 && typeof m.target.closest === 'function') {
        const hostRow = m.target.closest(sel);
        if (hostRow) found.add(hostRow);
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
      observer.observe(chatRoot, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-aur-speaker', 'data-aur-avatar'],
      });
    }
  } catch (_e) {}

  hw[INSTANCE_KEY] = () => {
    if (debounceId) clearTimeout(debounceId);
    if (observer) observer.disconnect();
    while (disposers.length) { try { disposers.pop()(); } catch (_e) {} }
  };

  ensureStyle();
  seedKnownAvatarCss();
  hydrateAll(true);
  setTimeout(() => scheduleHydrate(50, false), 500);
  setTimeout(() => scheduleHydrate(50, false), 1400);
})();
