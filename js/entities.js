/**
 * entities.js — 水墨古風 Q 版精靈（Chibi）多層 Canvas 繪製、隊伍資料、三人跟隨軌跡與妖怪定義
 */

export const CHAR_STYLES = {
  hero: {
    id: 'hero',
    name: '陸離',
    seal: '陸',
    role: '青衣劍客',
    robeMain: '#3B6E68',
    robeTrim: '#E8DFC8',
    sash: '#7A583B',
    hair: '#22262A',
    accent: '#6D9B8F',
    skin: '#F9E6D2',
    hairType: 'ponytail',
    weapon: 'sword',
    skill: { name: '破空劍訣', mp: 14, type: 'damage_single', power: 1.85, desc: '凝青嵐劍氣破空連斬單體敵妖' }
  },
  shen: {
    id: 'shen',
    name: '沈清霜',
    seal: '霜',
    role: '雪白冰藍劍修',
    robeMain: '#F5F3EC',
    robeTrim: '#6A9AB0',
    sash: '#46748A',
    hair: '#1E242B',
    accent: '#7BAEC2',
    skin: '#FBECE0',
    hairType: 'long_pin',
    weapon: 'frost_sword',
    skill: { name: '寒霜劍陣', mp: 18, type: 'damage_all', power: 1.45, desc: '引水墨霜劍凌空齊降，傷敵全體' }
  },
  lin: {
    id: 'lin',
    name: '林小桃',
    seal: '桃',
    role: '粉青雙包頭小師妹',
    robeMain: '#E398A2',
    robeTrim: '#6D9B8F',
    sash: '#B83B2E',
    hair: '#2B2326',
    accent: '#D47B86',
    skin: '#FCE9DC',
    hairType: 'double_buns',
    weapon: 'lotus_bell',
    skill: { name: '青蓮靈療', mp: 15, type: 'heal_all', power: 58, desc: '綻放水墨青蓮，為我方全體回復體力' }
  },
  chief: {
    id: 'chief',
    name: '村長陳伯',
    seal: '長',
    role: '青嵐村長',
    robeMain: '#7E6B56',
    robeTrim: '#D7C8AC',
    sash: '#4B3A2A',
    hair: '#A8A59E',
    accent: '#B83B2E',
    skin: '#F1D9C0',
    hairType: 'elder',
    weapon: 'cane'
  },
  granny: {
    id: 'granny',
    name: '藥鋪柳婆婆',
    seal: '藥',
    role: '濟世藥師',
    robeMain: '#5F7F72',
    robeTrim: '#EAE0C8',
    sash: '#7A583B',
    hair: '#B8B4AC',
    accent: '#3B6E68',
    skin: '#F3DEC8',
    hairType: 'bun_elder',
    weapon: 'gourd'
  },
  storyteller: {
    id: 'storyteller',
    name: '說書墨翁',
    seal: '書',
    role: '茶攤說書人',
    robeMain: '#475563',
    robeTrim: '#DDD0B1',
    sash: '#7A583B',
    hair: '#45494E',
    accent: '#B68C3E',
    skin: '#F0D8BF',
    hairType: 'scholar_cap',
    weapon: 'fan'
  }
};

export const DEMON_TEMPLATES = {
  ink_fox: {
    id: 'ink_fox',
    name: '墨影狐妖',
    rank: '妖靈・三階',
    element: '陰墨',
    maxHp: 115,
    atk: 20,
    speed: 26,
    exp: 36,
    silver: 42,
    desc: '棲於幽篁霧中的三尾墨狐，善借水墨幻影襲人。'
  },
  bamboo_ape: {
    id: 'bamboo_ape',
    name: '竹林山魈',
    rank: '山精・四階',
    element: '木靈',
    maxHp: 145,
    atk: 24,
    speed: 20,
    exp: 44,
    silver: 55,
    desc: '身披青竹藤甲的古林山魈，力大無窮、皮糙肉厚。'
  },
  spirit_sparrow: {
    id: 'spirit_sparrow',
    name: '靈羽雀',
    rank: '初始靈怪・二階',
    element: '風靈',
    maxHp: 75,
    atk: 14,
    speed: 30,
    exp: 20,
    silver: 25,
    desc: '村長贈予練手用的溫馴小靈雀，羽翼沾染青嵐晨露。'
  },
  jade_turtle: {
    id: 'jade_turtle',
    name: '玄水龜',
    rank: '初始靈怪・二階',
    element: '水靈',
    maxHp: 95,
    atk: 12,
    speed: 14,
    exp: 20,
    silver: 25,
    desc: '棲於溪畔的古老靈龜，甲殼紋理暗合八卦。'
  }
};

export const ITEM_CATALOG = {
  jinchuang: { id: 'jinchuang', name: '金創藥', desc: '回復單體 65 點體力', type: 'heal_hp', amount: 65 },
  lingcao: { id: 'lingcao', name: '回靈仙草', desc: '回復單體 35 點靈力', type: 'heal_mp', amount: 35 },
  taiji_pill: { id: 'taiji_pill', name: '太極靈丹', desc: '煉妖壺極品丹藥，全隊體力靈力全滿', type: 'heal_party_full', amount: 999 }
};

export function createInitialGameState() {
  return {
    silver: 180,
    party: [
      {
        id: 'hero',
        name: '陸離',
        level: 3,
        exp: 20,
        nextExp: 100,
        hp: 135,
        maxHp: 135,
        mp: 48,
        maxMp: 48,
        atk: 28,
        def: 12,
        speed: 28,
        weapon: '青鋒古劍',
        armor: '青嵐布衫'
      },
      {
        id: 'shen',
        name: '沈清霜',
        level: 3,
        exp: 20,
        nextExp: 100,
        hp: 120,
        maxHp: 120,
        mp: 62,
        maxMp: 62,
        atk: 31,
        def: 10,
        speed: 30,
        weapon: '霜華玉劍',
        armor: '雪紋劍袍',
        affection: 35
      },
      {
        id: 'lin',
        name: '林小桃',
        level: 3,
        exp: 20,
        nextExp: 100,
        hp: 112,
        maxHp: 112,
        mp: 68,
        maxMp: 68,
        atk: 22,
        def: 11,
        speed: 26,
        weapon: '青蓮靈鈴',
        armor: '粉青雲裳',
        affection: 45
      }
    ],
    inventory: {
      jinchuang: 2,
      lingcao: 2,
      taiji_pill: 0
    },
    // 預先贈送兩隻初始靈怪，方便玩家隨時體驗雙妖煉化
    capturedDemons: [
      { uid: 'starter_1', templateId: 'spirit_sparrow', name: '靈羽雀', rank: '初始靈怪・二階', element: '風靈' },
      { uid: 'starter_2', templateId: 'jade_turtle', name: '玄水龜', rank: '初始靈怪・二階', element: '水靈' }
    ],
    guardians: [],
    flags: {
      pavilionEventDone: false,
      spotJarDone: false,
      spotTreeDone: false,
      spotSteleDone: false
    }
  };
}

/**
 * 外部去背厚塗角色精靈快取（優先讀取 ./assets/sprites/{id}.png）
 */
const SPRITE_IMAGES = new Map();
const LAST_FACING_X = new Map();

export async function loadCharacterSprites(ids = ['hero', 'shen', 'lin']) {
  const tryLoad = (url) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  await Promise.all(
    ids.map(async (id) => {
      const img = await tryLoad(`./assets/sprites/${id}.png`);
      if (img && img.naturalWidth > 0) {
        SPRITE_IMAGES.set(id, img);
      }
    })
  );
  return SPRITE_IMAGES;
}

/**
 * 繪製精緻角色精靈：優先使用 ./assets/sprites/{id}.png（自動左右鏡像翻轉＋行走彈跳＋落地柔和陰影），
 * 未放入圖片時優雅過渡至復古水墨厚塗 Q 版精靈
 */
export function drawChibiSprite(ctx, charId, x, y, options = {}) {
  const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
  const dir = options.dir || 'down'; // 'down' | 'up' | 'left' | 'right'
  const walkPhase = options.walkPhase || 0;
  const isMoving = Boolean(options.isMoving);
  const scale = options.scale || 1;

  // 記住左右朝向，避免上下走動時鏡像抖動
  if (dir === 'left') LAST_FACING_X.set(charId, -1);
  else if (dir === 'right') LAST_FACING_X.set(charId, 1);
  const facingX = options.facingX ?? LAST_FACING_X.get(charId) ?? 1;

  const spriteImg = SPRITE_IMAGES.get(charId);
  if (spriteImg) {
    const bounce = isMoving
      ? Math.abs(Math.sin(walkPhase * 9.5)) * 4.8
      : Math.sin(walkPhase * 2.2) * 1.1;
    const tilt = isMoving ? Math.sin(walkPhase * 9.5) * 0.045 : 0;
    const targetH = 74 * scale;
    const aspect = spriteImg.naturalWidth / Math.max(1, spriteImg.naturalHeight);
    const targetW = targetH * aspect;

    ctx.save();
    ctx.translate(x, y);

    // 腳底半透明橢圓柔和陰影（強化厚塗落地感）
    const shadowScale = 1 - bounce * 0.025;
    ctx.fillStyle = 'rgba(20, 18, 15, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 18 * scale * shadowScale, 6.5 * scale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 輕微上下彈跳起伏與自動左右翻轉（假設原圖預設朝右，向左走時 mirror）
    ctx.translate(0, -bounce);
    ctx.rotate(tilt);
    if (facingX < 0) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(spriteImg, -targetW * 0.5, -targetH + 4, targetW, targetH);
    ctx.restore();
    return;
  }

  const swing = isMoving ? Math.sin(walkPhase * 9) : 0;
  const bob = isMoving ? Math.abs(Math.sin(walkPhase * 9)) * 3.2 : Math.sin(walkPhase * 2.2) * 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. 強化落地感的腳底半透明橢圓柔和陰影
  ctx.fillStyle = 'rgba(20, 18, 15, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob);

  // 2. 背後長髮／劍鞘（面朝下或側面時先畫在背後）
  if (dir !== 'up') {
    if (style.weapon === 'sword' || style.weapon === 'frost_sword') {
      ctx.save();
      ctx.rotate(-0.55);
      ctx.strokeStyle = style.weapon === 'frost_sword' ? '#5E8FA4' : '#3C4349';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, -6);
      ctx.stroke();
      // 劍格與穗子
      ctx.strokeStyle = '#B68C3E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -27);
      ctx.lineTo(4, -27);
      ctx.stroke();
      ctx.restore();
    }

    if (style.hairType === 'long_pin') {
      ctx.fillStyle = style.hair;
      ctx.beginPath();
      ctx.moveTo(-11, -24);
      ctx.quadraticCurveTo(-15, -10, -10 + swing * 1.5, -2);
      ctx.lineTo(10 + swing * 1.5, -2);
      ctx.quadraticCurveTo(15, -10, 11, -24);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3. 雙腳小靴（隨步態前後交替）
  ctx.fillStyle = '#2B2E33';
  ctx.beginPath();
  ctx.ellipse(-4.5, -1 + swing * 2.2, 3.6, 2.3, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5, -1 - swing * 2.2, 3.6, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. 漢服下襬與寬袖身軀
  ctx.fillStyle = style.robeMain;
  ctx.strokeStyle = '#1F2428';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, -21);
  ctx.quadraticCurveTo(-13, -10, -12 + swing * 1.2, -2);
  ctx.lineTo(12 + swing * 1.2, -2);
  ctx.quadraticCurveTo(13, -10, 8, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 衣緣青綠／雪白滾邊
  ctx.strokeStyle = style.robeTrim;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10.5 + swing, -4.5);
  ctx.lineTo(10.5 + swing, -4.5);
  ctx.stroke();

  // 交領衣襟（非背對時繪製）
  if (dir !== 'up') {
    ctx.strokeStyle = style.robeTrim;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-5, -20);
    ctx.lineTo(0.5, -13);
    ctx.lineTo(5, -20);
    ctx.stroke();
  }

  // 腰帶與垂帶
  ctx.fillStyle = style.sash;
  ctx.fillRect(-8.5, -13.5, 17, 3.4);
  ctx.beginPath();
  ctx.moveTo(-2, -10.5);
  ctx.lineTo(-4 + swing * 1.6, -3);
  ctx.lineTo(1 + swing * 1.6, -3);
  ctx.lineTo(2, -10.5);
  ctx.closePath();
  ctx.fill();

  // 左右寬袖（擺動動畫）
  const leftSleeveX = dir === 'right' ? -8 : -11.5;
  const rightSleeveX = dir === 'left' ? 8 : 11.5;
  ctx.fillStyle = style.robeMain;
  ctx.strokeStyle = '#1F2428';
  ctx.lineWidth = 1.3;

  // 左袖
  ctx.save();
  ctx.translate(leftSleeveX, -18);
  ctx.rotate(0.22 + swing * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, 4.5, 4.2, 6.8, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 右袖
  ctx.save();
  ctx.translate(rightSleeveX, -18);
  ctx.rotate(-0.22 - swing * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, 4.5, 4.2, 6.8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // NPC 手持小物（折扇／木杖／藥葫蘆）
  if (style.weapon === 'fan') {
    ctx.fillStyle = '#F4ECD8';
    ctx.strokeStyle = '#7A583B';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.arc(10, -13, 7, -1.1, 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style.weapon === 'cane') {
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(13, -22);
    ctx.lineTo(13, 0);
    ctx.stroke();
  } else if (style.weapon === 'gourd') {
    ctx.fillStyle = '#C9974F';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(11, -11, 3.4, 0, Math.PI * 2);
    ctx.arc(11, -15.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 5. Q 版圓潤頭部
  const headY = -30.5;
  ctx.fillStyle = style.skin;
  ctx.strokeStyle = '#1F2428';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, headY, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 6. 髮型與頭飾
  ctx.fillStyle = style.hair;
  if (dir === 'up') {
    // 背影完整覆蓋後腦秀髮
    ctx.beginPath();
    ctx.arc(0, headY - 0.5, 11.7, 0, Math.PI * 2);
    ctx.fill();
    if (style.hairType === 'long_pin') {
      ctx.beginPath();
      ctx.moveTo(-10, headY + 4);
      ctx.lineTo(-11 + swing * 1.4, -3);
      ctx.lineTo(11 + swing * 1.4, -3);
      ctx.lineTo(10, headY + 4);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // 前額瀏海與鬢角
    ctx.beginPath();
    ctx.arc(0, headY - 1.5, 11.6, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(6, headY - 3, 2, headY - 7);
    ctx.quadraticCurveTo(-2, headY - 2, -6, headY - 6);
    ctx.closePath();
    ctx.fill();
    // 雙側鬢髮
    ctx.beginPath();
    ctx.ellipse(-10.2, headY + 2, 2.4, 5.5, 0.1, 0, Math.PI * 2);
    ctx.ellipse(10.2, headY + 2, 2.4, 5.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 角色專屬頭飾細節
  if (style.hairType === 'ponytail') {
    // 陸離高馬尾＋青綠髮帶
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.arc(0, headY - 12.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, headY - 11.5);
    ctx.quadraticCurveTo(9, headY - 14, 13 + swing * 1.8, headY - 5);
    ctx.stroke();
  } else if (style.hairType === 'double_buns') {
    // 林小桃雙包頭＋硃砂紅緞帶
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.arc(-10.5, headY - 8.5, 4.8, 0, Math.PI * 2);
    ctx.arc(10.5, headY - 8.5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B83B2E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-10.5, headY - 8.5, 4.8, 0.2, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10.5, headY - 8.5, 4.8, 0.7, 2.9);
    ctx.stroke();
  } else if (style.hairType === 'long_pin') {
    // 沈清霜髮髻＋寒玉髮簪
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.arc(0, headY - 11.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7BAEC2';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, headY - 12);
    ctx.lineTo(11, headY - 10);
    ctx.stroke();
    ctx.fillStyle = '#E8F4F8';
    ctx.beginPath();
    ctx.arc(11, headY - 10, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style.hairType === 'scholar_cap') {
    ctx.fillStyle = '#2F3942';
    ctx.fillRect(-7, headY - 17, 14, 7);
    ctx.strokeStyle = '#B68C3E';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-7, headY - 17, 14, 7);
  } else if (style.hairType === 'elder' || style.hairType === 'bun_elder') {
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.arc(0, headY - 12, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. 臉部五官神情（依面向偏移）
  if (dir !== 'up') {
    const eyeShift = dir === 'left' ? -2.4 : dir === 'right' ? 2.4 : 0;
    const eyeY = headY + 1.5;

    // 淡紅腮紅
    ctx.fillStyle = 'rgba(184, 59, 46, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-5.5 + eyeShift, eyeY + 3.2, 2.3, 1.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5 + eyeShift, eyeY + 3.2, 2.3, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#1F2428';
    if (style.hairType === 'elder') {
      // 村長慈祥瞇眼＋白鬍鬚
      ctx.strokeStyle = '#1F2428';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-3.6 + eyeShift, eyeY, 2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.arc(3.6 + eyeShift, eyeY, 2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      ctx.fillStyle = '#D5D2CA';
      ctx.beginPath();
      ctx.moveTo(-4 + eyeShift, eyeY + 5);
      ctx.quadraticCurveTo(eyeShift, eyeY + 14, 4 + eyeShift, eyeY + 5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-3.6 + eyeShift, eyeY, 1.7, 2.1, 0, 0, Math.PI * 2);
      ctx.ellipse(3.6 + eyeShift, eyeY, 1.7, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      // 眼瞳高光點
      ctx.fillStyle = '#F4ECD8';
      ctx.beginPath();
      ctx.arc(-4.1 + eyeShift, eyeY - 0.7, 0.7, 0, Math.PI * 2);
      ctx.arc(3.1 + eyeShift, eyeY - 0.7, 0.7, 0, Math.PI * 2);
      ctx.fill();

      // 嘴角神情
      ctx.strokeStyle = '#6B3E36';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (charId === 'shen') {
        ctx.moveTo(-1.5 + eyeShift, eyeY + 4.8);
        ctx.lineTo(1.5 + eyeShift, eyeY + 4.8);
      } else {
        ctx.arc(eyeShift, eyeY + 3.8, 2.1, 0.15 * Math.PI, 0.85 * Math.PI);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 繪製水墨妖怪精靈（墨影狐妖 / 竹林山魈）
 */
export function drawDemonSprite(ctx, templateId, x, y, time = 0, options = {}) {
  const scale = options.scale || 1;
  const hitFlash = options.hitFlash || 0;
  const absorbProgress = options.absorbProgress || 0; // 0..1 收妖吸入縮放

  ctx.save();
  ctx.translate(x, y);
  const s = scale * (1 - absorbProgress * 0.85);
  ctx.scale(s, s);
  if (absorbProgress > 0) {
    ctx.rotate(absorbProgress * Math.PI * 3);
    ctx.globalAlpha = Math.max(0.08, 1 - absorbProgress);
  }

  const floatY = Math.sin(time * 3.4) * 4;

  // 腳下水墨妖氣陰影
  ctx.fillStyle = 'rgba(31, 36, 40, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, floatY);

  if (templateId === 'ink_fox') {
    // 三條水墨飛舞狐尾
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(time * 4 + i * 1.1) * 7;
      ctx.save();
      ctx.strokeStyle = i === 0 ? '#272E34' : '#435358';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.quadraticCurveTo(-34 + sway * 0.5, -24 + i * 14, -44 + sway, -38 + i * 14);
      ctx.stroke();
      // 尾尖宣紙留白
      ctx.strokeStyle = '#EAE0C8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-39 + sway * 0.85, -34 + i * 14);
      ctx.lineTo(-45 + sway, -39 + i * 14);
      ctx.stroke();
      ctx.restore();
    }

    // 狐身
    ctx.fillStyle = hitFlash > 0 ? '#B83B2E' : '#2C343A';
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -16, 18, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 胸前宣紙毛領
    ctx.fillStyle = '#EAE0C8';
    ctx.beginPath();
    ctx.ellipse(10, -18, 8, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 狐頭與尖耳
    ctx.fillStyle = hitFlash > 0 ? '#D45547' : '#353F47';
    ctx.beginPath();
    ctx.moveTo(2, -32);
    ctx.lineTo(8, -48);
    ctx.lineTo(15, -34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -33);
    ctx.lineTo(22, -47);
    ctx.lineTo(23, -30);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(14, -27, 13, 10, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 硃砂妖瞳
    ctx.fillStyle = '#B83B2E';
    ctx.beginPath();
    ctx.ellipse(19, -28, 3.2, 1.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F4ECD8';
    ctx.beginPath();
    ctx.arc(19.5, -28.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 竹林山魈：青綠墨甲＋竹杖＋雙角
    ctx.fillStyle = hitFlash > 0 ? '#B83B2E' : '#36554E';
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -22, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 竹葉披肩
    ctx.fillStyle = '#6D9B8F';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 8, -32, 6, 3.5, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // 粗壯竹杖
    ctx.strokeStyle = '#7A583B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, -48);
    ctx.lineTo(26, 4);
    ctx.stroke();

    // 頭顱與墨角
    ctx.fillStyle = hitFlash > 0 ? '#D45547' : '#263335';
    ctx.beginPath();
    ctx.arc(4, -42, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#EAE0C8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, -52);
    ctx.quadraticCurveTo(-12, -62, -6, -65);
    ctx.moveTo(12, -52);
    ctx.quadraticCurveTo(20, -62, 14, -65);
    ctx.stroke();

    // 硃砂雙目
    ctx.fillStyle = '#B83B2E';
    ctx.beginPath();
    ctx.arc(0, -43, 2.4, 0, Math.PI * 2);
    ctx.arc(10, -43, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 飄浮水墨霧氣點
  ctx.fillStyle = 'rgba(31, 36, 40, 0.35)';
  for (let i = 0; i < 4; i++) {
    const a = time * 1.8 + i * 1.6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 26, -24 + Math.sin(a * 1.3) * 16, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 繪製宣紙水墨 Q 版大頭特寫頭像（無外部 .webp 時使用）
 */
export function drawChibiPortrait(ctx, charId, size = 96) {
  const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
  ctx.clearRect(0, 0, size, size);

  // 宣紙淡青背景暈染
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.42, 6, size * 0.5, size * 0.5, size * 0.56);
  grad.addColorStop(0, '#F8F2E4');
  grad.addColorStop(0.7, '#E9DFC8');
  grad.addColorStop(1, 'rgba(109, 155, 143, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 淡淡青綠山水弧紋背景
  ctx.fillStyle = 'rgba(59, 110, 104, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.quadraticCurveTo(size * 0.35, size * 0.62, size * 0.72, size * 0.78);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  const spriteImg = SPRITE_IMAGES.get(charId);
  if (spriteImg) {
    // 若已放入去背厚塗精靈，自動裁切上半身特寫作為古風頭像
    const sw = spriteImg.naturalWidth;
    const sh = spriteImg.naturalHeight;
    const cropH = sh * 0.66;
    const scale = Math.max(size / sw, size / cropH) * 0.92;
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(spriteImg, (size - dw) * 0.5, size * 0.04, dw, dh);
  } else {
    // 放大繪製 Q 版上半身特寫
    drawChibiSprite(ctx, charId, size * 0.5, size * 1.18, {
      dir: 'down',
      walkPhase: 0,
      isMoving: false,
      scale: size / 44
    });
  }

  // 左上角微小印章點綴
  ctx.fillStyle = 'rgba(158, 47, 35, 0.88)';
  ctx.fillRect(size * 0.07, size * 0.07, size * 0.2, size * 0.2);
  ctx.fillStyle = '#F4ECD8';
  ctx.font = `700 ${Math.round(size * 0.13)}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.seal || '俠', size * 0.17, size * 0.175);
}

/**
 * 產生角色頭像 DataURL（供戰鬥狀態列與隊伍卡片快速複用）
 */
const portraitCache = new Map();
export function clearPortraitCache() {
  portraitCache.clear();
}
export function getPortraitDataUrl(charId, size = 72) {
  const key = `${charId}_${size}`;
  if (portraitCache.has(key)) return portraitCache.get(key);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  drawChibiPortrait(c.getContext('2d'), charId, size);
  const url = c.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}

/**
 * 三人排隊跟隨軌跡管理器：紀錄主角走過的精確座標，讓沈清霜與林小桃平滑跟隨，停下時面向主角
 */
export class PartyTrailFollower {
  constructor(startX, startY) {
    this.members = [
      { id: 'hero', x: startX, y: startY, dir: 'down', walkPhase: 0, isMoving: false },
      { id: 'shen', x: startX - 40, y: startY, dir: 'right', walkPhase: 0, isMoving: false },
      { id: 'lin', x: startX - 80, y: startY, dir: 'right', walkPhase: 0, isMoving: false }
    ];
    this.trail = [];
    for (let i = 0; i < 60; i++) {
      this.trail.push({ x: startX - i * 1.5, y: startY, dir: 'right' });
    }
  }

  get leader() {
    return this.members[0];
  }

  resetPosition(x, y) {
    this.members[0].x = x;
    this.members[0].y = y;
    this.members[1].x = x - 38;
    this.members[1].y = y + 4;
    this.members[2].x = x - 76;
    this.members[2].y = y + 8;
    this.trail = [];
    for (let i = 0; i < 60; i++) {
      this.trail.push({ x: x - i * 1.5, y, dir: 'right' });
    }
  }

  updateLeader(newX, newY, dir, isMoving, dt) {
    const lead = this.members[0];
    const movedDist = Math.hypot(newX - lead.x, newY - lead.y);
    lead.x = newX;
    lead.y = newY;
    lead.dir = dir;
    lead.isMoving = isMoving;
    lead.walkPhase += dt;

    if (movedDist > 1.2) {
      this.trail.unshift({ x: newX, y: newY, dir });
      if (this.trail.length > 140) {
        this.trail.pop();
      }
    }

    // 沈清霜取距離約 42px、林小桃取距離約 84px 的歷史軌跡點
    const targets = [42, 84];
    for (let idx = 1; idx < this.members.length; idx++) {
      const m = this.members[idx];
      const pt = this._sampleTrailAtDistance(targets[idx - 1]);
      const dx = pt.x - m.x;
      const dy = pt.y - m.y;
      const distToTarget = Math.hypot(dx, dy);

      if (distToTarget > 2.2) {
        const lerp = Math.min(1, dt * 8.5);
        m.x += dx * lerp;
        m.y += dy * lerp;
        m.isMoving = true;
        m.dir = this._vecToDir(dx, dy);
      } else {
        m.isMoving = false;
        // 停下時自然轉身面向主角
        m.dir = this._vecToDir(lead.x - m.x, lead.y - m.y);
      }
      m.walkPhase += dt;
    }
  }

  _sampleTrailAtDistance(targetDist) {
    let acc = 0;
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= targetDist) {
        const t = seg > 0.001 ? (targetDist - acc) / seg : 0;
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t
        };
      }
      acc += seg;
    }
    return this.trail[this.trail.length - 1] || { x: this.leader.x, y: this.leader.y };
  }

  _vecToDir(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx >= 0 ? 'right' : 'left';
    }
    return dy >= 0 ? 'down' : 'up';
  }
}
