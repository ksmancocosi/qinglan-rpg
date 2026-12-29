/**
 * entities.js — 全角色圖片精靈載入（.webp 優先、退回 .png）、自動透明邊裁切、落地陰影、呼吸與走路動態、三人跟隨間距與妖怪繪製
 */

export const SPRITE_FILE_MAP = {
  hero: 'hero',
  shen: 'shen',
  lin: 'lin',
  chief: 'npc_elder',
  storyteller: 'npc_storyteller',
  granny: 'npc_granny',
  ink_fox: 'demon_fox',
  bamboo_ape: 'demon_ape'
};

export const CHAR_STYLES = {
  hero: {
    id: 'hero',
    name: '陸離',
    seal: '陸',
    role: '青衣劍客',
    accent: '#3B6E68',
    displayHeight: 76,
    skill: { name: '破空劍訣', mp: 14, type: 'damage_single', power: 1.85, desc: '凝青嵐劍氣破空連斬單體敵妖' }
  },
  shen: {
    id: 'shen',
    name: '沈清霜',
    seal: '霜',
    role: '雪白冰藍劍修',
    accent: '#46748A',
    displayHeight: 74,
    skill: { name: '寒霜劍陣', mp: 18, type: 'damage_all', power: 1.45, desc: '引水墨霜劍凌空齊降，傷敵全體' }
  },
  lin: {
    id: 'lin',
    name: '林小桃',
    seal: '桃',
    role: '粉青雙包頭小師妹',
    accent: '#B83B2E',
    displayHeight: 70,
    skill: { name: '青蓮靈療', mp: 15, type: 'heal_all', power: 58, desc: '綻放水墨青蓮，為我方全體回復體力' }
  },
  chief: {
    id: 'chief',
    name: '村長陳伯',
    seal: '長',
    role: '青嵐村長',
    accent: '#7A583B',
    displayHeight: 74
  },
  granny: {
    id: 'granny',
    name: '藥鋪柳婆婆',
    seal: '藥',
    role: '濟世藥師',
    accent: '#3B6E68',
    displayHeight: 70
  },
  storyteller: {
    id: 'storyteller',
    name: '說書墨翁',
    seal: '書',
    role: '茶攤說書人',
    accent: '#5A3F29',
    displayHeight: 74
  },
  ink_fox: {
    id: 'ink_fox',
    name: '墨影狐妖',
    seal: '狐',
    role: '幽篁妖靈',
    accent: '#B83B2E',
    displayHeight: 108
  },
  bamboo_ape: {
    id: 'bamboo_ape',
    name: '竹林山魈',
    seal: '魈',
    role: '幽篁山精',
    accent: '#3B6E68',
    displayHeight: 118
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
 * 精靈圖片庫：優先載入 ./assets/sprites/{fileBase}.webp，失敗則退回 .png
 * 並自動偵測非透明像素邊界，讓腳底精準對齊座標 y（不浮空、不拉伸）
 */
const SPRITE_ENTRIES = new Map(); // charId -> { img, src, sx, sy, sw, sh }
const SPRITE_ERRORS = []; // [{ id, name, tried: string[] }]
const LAST_FACING_X = new Map();

function computeOpaqueBounds(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const fallback = { sx: 0, sy: 0, sw: w, sh: h };
  try {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[row + x * 4 + 3] > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX >= minX && maxY >= minY) {
      return {
        sx: minX,
        sy: minY,
        sw: maxX - minX + 1,
        sh: maxY - minY + 1
      };
    }
  } catch {
    // 跨域或特殊環境無法讀取像素時沿用整張圖尺寸
  }
  return fallback;
}

function tryLoadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadCharacterSprites(ids = Object.keys(SPRITE_FILE_MAP)) {
  SPRITE_ERRORS.length = 0;

  await Promise.all(
    ids.map(async (id) => {
      const base = SPRITE_FILE_MAP[id] || id;
      const candidates = [
        `./assets/sprites/${base}.webp`,
        `./assets/sprites/${base}.png`
      ];

      let loadedImg = null;
      let loadedSrc = '';
      for (const url of candidates) {
        const img = await tryLoadImage(url);
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          loadedImg = img;
          loadedSrc = url;
          break;
        }
      }

      if (loadedImg) {
        const bounds = computeOpaqueBounds(loadedImg);
        SPRITE_ENTRIES.set(id, {
          img: loadedImg,
          src: loadedSrc,
          ...bounds
        });
      } else {
        SPRITE_ENTRIES.delete(id);
        SPRITE_ERRORS.push({
          id,
          name: CHAR_STYLES[id]?.name || id,
          tried: candidates
        });
      }
    })
  );

  clearPortraitCache();
  return {
    loadedCount: SPRITE_ENTRIES.size,
    errors: getSpriteLoadErrors()
  };
}

export function getSpriteLoadErrors() {
  return SPRITE_ERRORS.slice();
}

export function getLoadedSpriteSummary() {
  const loaded = [];
  for (const [id, entry] of SPRITE_ENTRIES.entries()) {
    loaded.push({ id, name: CHAR_STYLES[id]?.name || id, src: entry.src });
  }
  return { loaded, errors: getSpriteLoadErrors() };
}

const SMOOTH_FACING = new Map();

/**
 * 繪製生動水墨角色精靈：
 * - 走路採用「擠壓與拉伸（Squash & Stretch）」彈性步態、前傾微擺與 2.5D 柔順轉身翻轉
 * - 靜止時呈現自然呼吸與重心微晃，不再僵硬像紙片
 * - 支援戰鬥動作姿態（windup / dash / slash / cast / hurt / defend）與受擊閃紅
 */
export function drawChibiSprite(ctx, charId, x, y, options = {}) {
  const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
  const dir = options.dir || 'down';
  const walkPhase = options.walkPhase || 0;
  const isMoving = Boolean(options.isMoving);
  const scale = options.scale || 1;
  const pose = options.actionPose || 'idle';
  const hitFlash = options.hitFlash || 0;
  const alpha = options.alpha ?? 1;

  if (dir === 'left') LAST_FACING_X.set(charId, -1);
  else if (dir === 'right') LAST_FACING_X.set(charId, 1);
  const targetFacing = options.facingX ?? LAST_FACING_X.get(charId) ?? 1;

  // 2.5D 柔順轉身（避免左右瞬間硬切，戰鬥中則直接鎖定面向）
  let renderFacing = targetFacing;
  if (!options.instantFacing) {
    const prev = SMOOTH_FACING.get(charId) ?? targetFacing;
    const next = prev + (targetFacing - prev) * 0.28;
    const snapped = Math.abs(targetFacing - next) < 0.04 ? targetFacing : next;
    SMOOTH_FACING.set(charId, snapped);
    renderFacing = Math.abs(snapped) < 0.14 ? (targetFacing >= 0 ? 0.14 : -0.14) : snapped;
  }

  const entry = SPRITE_ENTRIES.get(charId);
  const seed = (charId.charCodeAt(0) + charId.length * 7) % 11;

  let bounce = 0;
  let tilt = 0;
  let skewX = 0;
  let sx = 1;
  let sy = 1;

  if (pose === 'windup') {
    sx = 1.13;
    sy = 0.87;
    tilt = 0.16 * (targetFacing < 0 ? 1 : -1);
    skewX = 0.12 * (targetFacing < 0 ? 1 : -1);
  } else if (pose === 'dash') {
    bounce = 6 + Math.abs(Math.sin(walkPhase * 18)) * 5;
    sx = 1.12;
    sy = 0.92;
    tilt = -0.18 * (targetFacing < 0 ? -1 : 1);
    skewX = -0.2 * (targetFacing < 0 ? -1 : 1);
  } else if (pose === 'slash') {
    bounce = 9;
    sx = 0.92;
    sy = 1.1;
    tilt = -0.25 * (targetFacing < 0 ? -1 : 1);
    skewX = -0.18 * (targetFacing < 0 ? -1 : 1);
  } else if (pose === 'cast') {
    bounce = 8 + Math.sin(walkPhase * 8) * 3.5;
    sx = 0.96;
    sy = 1.06;
    tilt = Math.sin(walkPhase * 6) * 0.04;
  } else if (pose === 'hurt') {
    bounce = 3;
    sx = 1.1;
    sy = 0.9;
    tilt = 0.24 * (targetFacing < 0 ? 1 : -1);
  } else if (pose === 'defend') {
    sx = 1.08;
    sy = 0.92;
  } else if (isMoving) {
    // 走路彈性步態：腳落地微壓扁、騰空微拉長、自然前傾與左右輕搖
    const cycle = walkPhase * 11.2 + seed * 0.4;
    const stepWave = Math.sin(cycle);
    const hop = Math.abs(stepWave); // 0(落地) -> 1(騰空最高點)
    bounce = hop * 7.6;
    sx = 1.08 - hop * 0.13; // 落地 1.08 -> 騰空 0.95
    sy = 0.91 + hop * 0.15; // 落地 0.91 -> 騰空 1.06
    tilt = stepWave * 0.095;
    skewX = (targetFacing >= 0 ? -0.065 : 0.065) + stepWave * 0.04;
  } else {
    // 靜止生動呼吸與重心輕微搖曳（每位角色錯開節奏）
    const breath = Math.sin(walkPhase * 2.9 + seed);
    const sway = Math.sin(walkPhase * 1.45 + seed * 1.7);
    sx = 1 - breath * 0.022;
    sy = 1 + breath * 0.032;
    tilt = sway * 0.024;
    skewX = sway * 0.018;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // 1. 腳底柔和半透明橢圓陰影（隨彈跳縮放強化騰空感）
  const shadowShrink = Math.max(0.68, 1 - bounce * 0.028);
  ctx.fillStyle = 'rgba(25, 20, 15, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 19 * scale * shadowShrink, 6.8 * scale * shadowShrink, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. 繪製去背水墨精靈圖片（腳底嚴格對齊 y = 0）
  if (entry) {
    const targetH = (style.displayHeight || 74) * scale;
    const aspect = entry.sw / Math.max(1, entry.sh);
    const targetW = targetH * aspect;

    ctx.translate(0, -bounce);
    ctx.transform(1, 0, skewX, 1, 0, 0);
    ctx.rotate(tilt);
    ctx.scale(renderFacing * sx, sy);

    if (hitFlash > 0.05) {
      ctx.filter = `brightness(${(1 + hitFlash * 0.7).toFixed(2)}) sepia(${(hitFlash * 0.8).toFixed(2)}) saturate(${(1 + hitFlash * 3).toFixed(2)})`;
    }

    ctx.drawImage(
      entry.img,
      entry.sx,
      entry.sy,
      entry.sw,
      entry.sh,
      -targetW * 0.5,
      -targetH,
      targetW,
      targetH
    );
    ctx.filter = 'none';
    ctx.restore();
    return;
  }

  // 3. 缺圖時的極簡淡墨印章剪影
  const fallbackH = (style.displayHeight || 72) * scale;
  ctx.translate(0, -bounce);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);

  const grad = ctx.createLinearGradient(0, -fallbackH, 0, 0);
  grad.addColorStop(0, 'rgba(60, 74, 72, 0.52)');
  grad.addColorStop(1, 'rgba(31, 36, 40, 0.72)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -fallbackH * 0.36, 15 * scale, fallbackH * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -fallbackH * 0.78, 11 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(184, 59, 46, 0.9)';
  const sealR = 10 * scale;
  ctx.beginPath();
  ctx.roundRect(-sealR, -fallbackH * 0.52 - sealR, sealR * 2, sealR * 2, 3);
  ctx.fill();
  ctx.fillStyle = '#F4ECD8';
  ctx.font = `700 ${Math.round(12 * scale)}px "Noto Serif TC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.seal || '俠', 0, -fallbackH * 0.52);

  ctx.restore();
}

/**
 * 繪製重新繪製的手繪厚塗水墨妖怪精靈（墨影狐妖 demon_fox / 竹林山魈 demon_ape）
 * 支援靈動喘息、前撲猛擊、受擊後仰閃紅與煉妖壺旋轉吸入特效
 */
export function drawDemonSprite(ctx, templateId, x, y, time = 0, options = {}) {
  const style = CHAR_STYLES[templateId] || CHAR_STYLES.ink_fox;
  const scale = options.scale || 1;
  const hitFlash = options.hitFlash || 0;
  const absorbProgress = options.absorbProgress || 0;
  const pose = options.actionPose || 'idle';
  const entry = SPRITE_ENTRIES.get(templateId);

  ctx.save();
  ctx.translate(x, y);

  // 腳下水墨妖氣陰影
  const shadowScale = Math.max(0.2, (1 - absorbProgress * 0.85) * scale);
  ctx.fillStyle = 'rgba(25, 20, 15, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 38 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const phase = time * (templateId === 'ink_fox' ? 3.8 : 2.9);
  const breath = Math.sin(phase);
  let bounce = Math.max(0, Math.sin(phase * 0.85)) * (templateId === 'ink_fox' ? 4.5 : 2.5);
  let sx = 1 - breath * 0.032;
  let sy = 1 + breath * 0.042;
  let tilt = Math.sin(phase * 0.65) * 0.035;
  let skewX = Math.sin(phase * 0.5) * 0.03;

  if (pose === 'windup') {
    sx = 1.15;
    sy = 0.86;
    tilt = -0.15;
    skewX = -0.16;
  } else if (pose === 'lunge') {
    bounce = 10;
    sx = 1.14;
    sy = 0.9;
    tilt = 0.16;
    skewX = 0.22;
  } else if (pose === 'hurt') {
    bounce = 4;
    sx = 0.9;
    sy = 1.1;
    tilt = -0.22;
    skewX = -0.14;
  }

  const s = scale * (1 - absorbProgress * 0.86);
  ctx.translate(0, -bounce);
  if (absorbProgress > 0) {
    ctx.rotate(absorbProgress * Math.PI * 3.5);
    ctx.globalAlpha = Math.max(0.08, 1 - absorbProgress);
  } else {
    ctx.transform(1, 0, skewX, 1, 0, 0);
    ctx.rotate(tilt);
  }
  ctx.scale(s * sx, s * sy);

  if (entry) {
    const targetH = style.displayHeight || 112;
    const aspect = entry.sw / Math.max(1, entry.sh);
    const targetW = targetH * aspect;

    if (hitFlash > 0.05) {
      ctx.filter = `brightness(${(1 + hitFlash * 0.85).toFixed(2)}) sepia(${(hitFlash * 0.9).toFixed(2)}) saturate(${(1 + hitFlash * 3.5).toFixed(2)})`;
    }

    ctx.drawImage(
      entry.img,
      entry.sx,
      entry.sy,
      entry.sw,
      entry.sh,
      -targetW * 0.5,
      -targetH + 4,
      targetW,
      targetH
    );
    ctx.filter = 'none';
  } else {
    // 備用極簡妖氣印章剪影
    ctx.fillStyle = 'rgba(31, 36, 40, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, -42, 28, 38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 環繞妖身的輕盈淡墨煙點
  if (absorbProgress <= 0) {
    ctx.fillStyle = templateId === 'ink_fox' ? 'rgba(36, 40, 46, 0.34)' : 'rgba(59, 110, 104, 0.34)';
    for (let i = 0; i < 4; i++) {
      const a = time * 2.1 + i * 1.57;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 44, -44 + Math.sin(a * 1.4) * 24, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 繪製宣紙古框角色頭像：優先裁切已載入的厚塗精靈上半身，未載入時顯示典雅水墨印章
 */
export function drawChibiPortrait(ctx, charId, size = 96) {
  const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.42, 6, size * 0.5, size * 0.5, size * 0.58);
  grad.addColorStop(0, '#F6ECD4');
  grad.addColorStop(0.75, '#E4D3AC');
  grad.addColorStop(1, 'rgba(90, 63, 41, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const entry = SPRITE_ENTRIES.get(charId);
  if (entry) {
    // 裁切非透明區域的頭肩上半身特寫置中繪製
    const cropH = entry.sh * 0.52;
    const scale = Math.max((size * 0.88) / entry.sw, (size * 0.96) / cropH);
    const dw = entry.sw * scale;
    const dh = entry.sh * scale;
    ctx.drawImage(
      entry.img,
      entry.sx,
      entry.sy,
      entry.sw,
      entry.sh,
      (size - dw) * 0.5,
      size * 0.03,
      dw,
      dh
    );
  } else {
    // 未載入圖片時呈現典雅古風篆印，不再出現卡通畫
    ctx.strokeStyle = 'rgba(155, 47, 35, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(size * 0.22, size * 0.22, size * 0.56, size * 0.56);
    ctx.fillStyle = '#9B2F23';
    ctx.font = `700 ${Math.round(size * 0.36)}px "Ma Shan Zheng", "Noto Serif TC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.seal || '俠', size * 0.5, size * 0.52);
  }

  // 左上角小小印章點綴
  ctx.fillStyle = 'rgba(155, 47, 35, 0.88)';
  ctx.fillRect(size * 0.06, size * 0.06, size * 0.2, size * 0.2);
  ctx.fillStyle = '#F4ECD8';
  ctx.font = `700 ${Math.round(size * 0.13)}px "Noto Serif TC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.seal || '俠', size * 0.16, size * 0.165);
}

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
 * 三人排隊跟隨軌跡管理器：
 * 拉開沈清霜（64px）與林小桃（128px）的跟隨間距，並加入防重疊安全距離，避免停下時擠成一團
 */
export class PartyTrailFollower {
  constructor(startX, startY) {
    this.members = [
      { id: 'hero', x: startX, y: startY, dir: 'right', facingX: 1, walkPhase: 0, isMoving: false },
      { id: 'shen', x: startX - 64, y: startY + 6, dir: 'right', facingX: 1, walkPhase: 1.1, isMoving: false },
      { id: 'lin', x: startX - 128, y: startY + 12, dir: 'right', facingX: 1, walkPhase: 2.3, isMoving: false }
    ];
    this.trail = [];
    for (let i = 0; i < 120; i++) {
      this.trail.push({ x: startX - i * 1.5, y: startY + i * 0.14, dir: 'right' });
    }
  }

  get leader() {
    return this.members[0];
  }

  resetPosition(x, y) {
    this.members[0].x = x;
    this.members[0].y = y;
    this.members[1].x = x - 64;
    this.members[1].y = y + 6;
    this.members[2].x = x - 128;
    this.members[2].y = y + 12;
    this.trail = [];
    for (let i = 0; i < 120; i++) {
      this.trail.push({ x: x - i * 1.5, y: y + i * 0.14, dir: 'right' });
    }
  }

  updateLeader(newX, newY, dir, isMoving, dt) {
    const lead = this.members[0];
    const dxLead = newX - lead.x;
    const movedDist = Math.hypot(dxLead, newY - lead.y);
    lead.x = newX;
    lead.y = newY;
    lead.dir = dir;
    if (Math.abs(dxLead) > 0.15) {
      lead.facingX = dxLead >= 0 ? 1 : -1;
    }
    lead.isMoving = isMoving;
    lead.walkPhase += dt;

    if (movedDist > 1.2) {
      this.trail.unshift({ x: newX, y: newY, dir });
      if (this.trail.length > 220) {
        this.trail.pop();
      }
    }

    // 拉開隊友間距：沈清霜距主角 66px、林小桃距主角 132px
    const followDists = [66, 132];
    const minSeparation = 54;

    for (let idx = 1; idx < this.members.length; idx++) {
      const m = this.members[idx];
      const ahead = this.members[idx - 1];
      const pt = this._sampleTrailAtDistance(followDists[idx - 1]);
      const dx = pt.x - m.x;
      const dy = pt.y - m.y;
      const distToTarget = Math.hypot(dx, dy);
      const distToAhead = Math.hypot(ahead.x - m.x, ahead.y - m.y);

      if (distToTarget > 3.0 && distToAhead > minSeparation) {
        const lerp = Math.min(1, dt * 7.8);
        m.x += dx * lerp;
        m.y += dy * lerp;
        m.isMoving = true;
        m.dir = this._vecToDir(dx, dy);
        if (Math.abs(dx) > 0.3) m.facingX = dx >= 0 ? 1 : -1;
      } else {
        m.isMoving = false;
        const toLeadX = lead.x - m.x;
        const toLeadY = lead.y - m.y;
        m.dir = this._vecToDir(toLeadX, toLeadY);
        if (Math.abs(toLeadX) > 4) m.facingX = toLeadX >= 0 ? 1 : -1;
      }
      m.walkPhase += dt;
    }

    // 柔和防重疊推離（避免 180 度折返急停時霜、桃重疊成一團）
    for (let i = 1; i < this.members.length; i++) {
      const curr = this.members[i];
      for (let j = 0; j < i; j++) {
        const other = this.members[j];
        let ox = curr.x - other.x;
        let oy = curr.y - other.y;
        const d = Math.hypot(ox, oy);
        if (d < minSeparation) {
          if (d < 0.01) {
            ox = -1;
            oy = i === 1 ? 0.3 : -0.3;
          } else {
            ox /= d;
            oy /= d;
          }
          const push = (minSeparation - d) * Math.min(1, dt * 9);
          curr.x += ox * push;
          curr.y += oy * push;
        }
      }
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
