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
