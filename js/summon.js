/**
 * summon.js — FF7 風格全螢幕水墨「召喚獸過場動畫」、「奇術全螢幕奧義動畫」與「極限技切入演出」引擎
 * 全程嚴守宣紙青綠水墨古風美學（宣紙、濃墨、青綠、古銅金、硃砂紅），絕無科幻霓虹感
 */

import { CHAR_STYLES, getPortraitDataUrl } from './entities.js?v=20261230a';

export const SUMMON_CATALOG = {
  phoenix: {
    id: 'phoenix',
    name: '太虛青鸞',
    title: '焚天劍羽',
    seal: '鸞',
    chant: '太虛青鸞・焚天劍羽降世！',
    mp: 24,
    power: 2.35,
    hits: 3,
    imgSrc: './assets/summons/summon_phoenix.webp?v=20261230a',
    primaryColor: '#3B6E68',
    accentColor: '#B83B2E',
    goldColor: '#C59A45',
    particleType: 'feather',
    desc: '召喚上古青鸞展翼掠空，降下焚天劍羽重創全體敵妖（若已煉成青鸞劍靈威力再 +20%）'
  },
  sword: {
    id: 'sword',
    name: '軒轅古劍靈',
    title: '萬劍歸宗',
    seal: '軒',
    chant: '軒轅古劍・天地萬劍歸宗！',
    mp: 30,
    power: 2.85,
    hits: 4,
    imgSrc: './assets/summons/summon_sword.webp?v=20261230a',
    primaryColor: '#B68C3E',
    accentColor: '#1F2428',
    goldColor: '#D4A84E',
    particleType: 'sword',
    desc: '喚醒軒轅古劍聖靈開啟太極八卦劍陣，萬劍齊發毀滅性打擊全體敵妖'
  }
};

export const LIMIT_BREAKS = {
  hero: {
    name: '無情歸元斬',
    subtitle: '陸離・極限奧義',
    type: 'damage_all',
    hits: 4,
    power: 2.45,
    color: '#3B6E68',
    accent: '#B83B2E',
    quote: '紅塵皆斬，萬念歸元！'
  },
  shen: {
    name: '九霄冰蓮滅',
    subtitle: '沈清霜・極限奧義',
    type: 'damage_all',
    hits: 5,
    power: 2.6,
    color: '#46748A',
    accent: '#B68C3E',
    quote: '霜雪無情，九霄冰封！'
  },
  lin: {
    name: '青蓮仙域',
    subtitle: '林小桃・極限奧義',
    type: 'heal_and_damage',
    heal: 999,
    hits: 3,
    power: 1.75,
    color: '#B83B2E',
    accent: '#3B6E68',
    quote: '青蓮護佑眾人，妖邪盡散！'
  }
};

export class SummonCutsceneEngine {
  constructor() {
    this.images = new Map();
    this.imagePromises = new Map();
    this.portraitCache = new Map();
    this.current = null; // { mode: 'summon' | 'skill' | 'limit', ... }
  }

  _loadSummonImage(s) {
    if (this.images.has(s.id)) return Promise.resolve(this.images.get(s.id));
    if (this.imagePromises.has(s.id)) return this.imagePromises.get(s.id);

    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) this.images.set(s.id, img);
        resolve(img.naturalWidth > 0 ? img : null);
      };
      img.onerror = () => resolve(null);
      img.src = s.imgSrc;
    });
    this.imagePromises.set(s.id, p);
    return p;
  }

  preload() {
    for (const s of Object.values(SUMMON_CATALOG)) {
      this._loadSummonImage(s);
    }
  }

  isActive() {
    return Boolean(this.current);
  }

  skip() {
    if (!this.current) return;
    const resolve = this.current.resolve;
    this.current = null;
    if (typeof resolve === 'function') resolve({ skipped: true });
  }

  /**
   * 播放全螢幕 FF7 風格召喚獸過場動畫（總長約 3.45 秒，支援隨時點擊略過）
   */
  async playSummon(summonId, casterName) {
    const meta = SUMMON_CATALOG[summonId] || SUMMON_CATALOG.phoenix;
    // 確保行動網路下圖片已載入（最多等 0.8 秒不卡頓）
    await Promise.race([
      this._loadSummonImage(meta),
      new Promise((r) => setTimeout(r, 800))
    ]);

    const particles = [];
    const count = meta.particleType === 'sword' ? 32 : 38;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * 1.25 - 0.1,
        y: Math.random() * 1.25 - 0.1,
        vx: meta.particleType === 'sword' ? -0.64 - Math.random() * 0.52 : -0.38 - Math.random() * 0.42,
        vy: meta.particleType === 'sword' ? 0.52 + Math.random() * 0.42 : -0.18 + Math.random() * 0.36,
        size: 0.7 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 5.2,
        hueIdx: i % 3
      });
    }

    return new Promise((resolve) => {
      this.current = {
        mode: 'summon',
        meta,
        casterName,
        elapsed: 0,
        duration: 3.45,
        particles,
        resolve
      };
    });
  }

  /**
   * 播放全螢幕 FF7 召喚獸級「奇術奧義」過場動畫（總長約 2.15 秒，可隨時略過）
   * - hero「破空劍訣」：青嵐劍域全螢幕八方連斬＋墨跡撕裂
   * - shen「寒霜劍陣」：九霄冰陣展開＋漫天霜劍飛雨凌空貫穿
   * - lin「青蓮靈療」：太虛青蓮層層盛放＋靈螢花瓣滿屏升騰
   */
  playSkillCutscene(charId, skillName, casterName) {
    const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
    const particles = [];
    for (let i = 0; i < 34; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: charId === 'shen' ? -0.58 - Math.random() * 0.45 : (Math.random() - 0.5) * 0.35,
        vy: charId === 'shen' ? 0.52 + Math.random() * 0.42 : -0.22 - Math.random() * 0.35,
        size: 0.65 + Math.random() * 0.95,
        rot: Math.random() * Math.PI * 2,
        delay: Math.random() * 0.7,
        hueIdx: i % 3
      });
    }

    const slashes = [
      { angle: -0.45, cx: 0.45, cy: 0.45, t0: 0.42, color: '#3B6E68' },
      { angle: 0.52, cx: 0.55, cy: 0.42, t0: 0.68, color: '#1F2428' },
      { angle: -0.18, cx: 0.50, cy: 0.54, t0: 0.96, color: '#B68C3E' },
      { angle: 0.85, cx: 0.48, cy: 0.48, t0: 1.24, color: '#B83B2E' },
      { angle: -0.78, cx: 0.52, cy: 0.50, t0: 1.48, color: '#3B6E68' }
    ];

    return new Promise((resolve) => {
      this.current = {
        mode: 'skill',
        charId,
        style,
        skillName,
        casterName,
        particles,
        slashes,
        elapsed: 0,
        duration: 2.15,
        resolve
      };
    });
  }

  /**
   * 播放 FF7 風格極限技（Limit Break）斜切特寫橫幅（總長約 1.35 秒）
   */
  playLimitCutIn(charId, limitMeta) {
    let portraitImg = this.portraitCache.get(charId);
    if (!portraitImg) {
      portraitImg = new Image();
      portraitImg.src = getPortraitDataUrl(charId, 160);
      this.portraitCache.set(charId, portraitImg);
    }

    const lines = [];
    for (let i = 0; i < 22; i++) {
      lines.push({
        y: Math.random(),
        len: 0.18 + Math.random() * 0.34,
        speed: 1.4 + Math.random() * 1.6,
        offset: Math.random(),
        width: 1.5 + Math.random() * 3.2
      });
    }

    return new Promise((resolve) => {
      this.current = {
        mode: 'limit',
        charId,
        style: CHAR_STYLES[charId] || CHAR_STYLES.hero,
        meta: limitMeta,
        portraitImg,
        lines,
        elapsed: 0,
        duration: 1.35,
        resolve
      };
    });
  }

  update(dt) {
    if (!this.current) return;
    const c = this.current;
    c.elapsed += dt;

    if (c.mode === 'summon' || c.mode === 'skill') {
      for (const p of c.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += (p.rotSpd || 2.2) * dt;
        if (p.x < -0.18) p.x = 1.18;
        if (p.x > 1.18) p.x = -0.15;
        if (p.y > 1.18) p.y = -0.15;
        if (p.y < -0.18) p.y = 1.15;
      }
    }

    if (c.elapsed >= c.duration) {
      const resolve = c.resolve;
      this.current = null;
      if (typeof resolve === 'function') resolve({ skipped: false });
    }
  }

  render(ctx, w, h) {
    if (!this.current) return;
    if (this.current.mode === 'summon') {
      this._renderSummon(ctx, w, h, this.current);
    } else if (this.current.mode === 'skill') {
      this._renderSkillCutscene(ctx, w, h, this.current);
    } else {
      this._renderLimitCutIn(ctx, w, h, this.current);
    }
  }

  _renderSummon(ctx, w, h, c) {
    const t = c.elapsed;
    const dur = c.duration;
    const meta = c.meta;
    const img = this.images.get(meta.id);

    ctx.save();

    // === 階段 1 (0 ~ 0.65s)：水墨畫卷拉開＋八卦召喚陣急旋開啟 ===
    if (t < 0.65) {
      const p = t / 0.65;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.fillStyle = `rgba(26, 22, 18, ${(0.92 * ease).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.46 * ease;

      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(12, maxR));
      grad.addColorStop(0, 'rgba(244, 236, 216, 0.96)');
      grad.addColorStop(0.5, 'rgba(197, 154, 69, 0.48)');
      grad.addColorStop(1, 'rgba(26, 22, 18, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(12, maxR), 0, Math.PI * 2);
      ctx.fill();

      this._drawRotatingBagua(ctx, cx, cy, Math.max(16, maxR * 0.82), t * 3.6, meta.goldColor, 0.9 * ease);

      ctx.globalAlpha = Math.min(1, p * 2.1);
      ctx.font = '700 20px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F4ECD8';
      ctx.fillText(`${c.casterName}・開啟上古召喚古卷`, cx, cy - 28);

      ctx.font = '700 44px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.strokeStyle = '#1F2428';
      ctx.lineWidth = 4.5;
      ctx.strokeText(meta.name, cx, cy + 26);
      ctx.fillStyle = '#F4E2B8';
      ctx.fillText(meta.name, cx, cy + 26);

      ctx.restore();
      return;
    }

    // === 階段 2 (0.65s ~ 2.75s)：全螢幕手繪水墨召喚獸運鏡＋靈光脈動＋飛羽／萬劍雨 ===
    const p2 = Math.min(1, (t - 0.65) / 2.1);
    const zoom = 1.02 + Math.sin(p2 * Math.PI * 0.65) * 0.16;
    const panX = (meta.id === 'phoenix' ? -1 : 1) * (p2 - 0.45) * 42;
    const panY = (0.45 - p2) * 22;
    const microShake = p2 > 0.25 && p2 < 0.88 ? Math.sin(t * 52) * 2.8 : 0;

    ctx.fillStyle = '#211C18';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5 + panX + microShake, h * 0.5 + panY - microShake * 0.6);
    ctx.scale(zoom, zoom);

    if (img && img.naturalWidth > 0) {
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const viewAspect = w / h;
      let dw = w;
      let dh = h;
      if (viewAspect > imgAspect) {
        dh = w / imgAspect;
      } else {
        dw = h * imgAspect;
      }
      ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    } else {
      const fallback = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.65);
      fallback.addColorStop(0, '#F4ECD8');
      fallback.addColorStop(0.55, meta.primaryColor);
      fallback.addColorStop(1, '#1F2428');
      ctx.fillStyle = fallback;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    }
    ctx.restore();

    // 旋轉水墨金光射線（強化動態大招震撼感）
    ctx.save();
    ctx.translate(w * 0.5, h * 0.45);
    ctx.rotate(t * 0.35);
    ctx.globalAlpha = 0.16 + Math.sin(t * 7) * 0.06;
    ctx.fillStyle = '#F6E7BE';
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.8, -18);
      ctx.lineTo(w * 0.8, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 電影寬銀幕上下卷軸墨框
    const barH = Math.round(h * 0.085);
    ctx.fillStyle = 'rgba(26, 22, 18, 0.88)';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = meta.goldColor;
    ctx.fillRect(0, barH - 2, w, 2);
    ctx.fillRect(0, h - barH, w, 2);

    // 旋轉八卦召喚法陣光輪
    this._drawRotatingBagua(
      ctx,
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * (meta.id === 'sword' ? 0.41 : 0.32),
      t * (meta.id === 'sword' ? 1.65 : -1.1),
      meta.id === 'sword' ? '#E8C97A' : '#F4ECD8',
      meta.id === 'sword' ? 0.46 : 0.24
    );

    // 前景高速飛羽／萬劍齊飛粒子
    this._renderSummonParticles(ctx, w, h, c);

    // 左下書法大字標題＋硃砂印章
    const titleIn = Math.min(1, (t - 0.72) / 0.35);
    if (titleIn > 0) {
      const slideX = (1 - Math.pow(1 - titleIn, 3)) * 46 - 46;
      ctx.save();
      ctx.globalAlpha = titleIn;
      ctx.translate(slideX, 0);

      const bannerY = h - barH - 72;
      const bGrad = ctx.createLinearGradient(0, bannerY, w * 0.68, bannerY);
      bGrad.addColorStop(0, 'rgba(244, 236, 216, 0.95)');
      bGrad.addColorStop(0.75, 'rgba(244, 236, 216, 0.84)');
      bGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, bannerY, w * 0.7, 58);

      ctx.fillStyle = '#B83B2E';
      ctx.fillRect(0, bannerY, w * 0.56, 2.5);
      ctx.fillRect(0, bannerY + 56, w * 0.5, 2);

      ctx.fillStyle = '#B83B2E';
      ctx.fillRect(22, bannerY + 11, 34, 34);
      ctx.strokeStyle = '#F4ECD8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(24.5, bannerY + 13.5, 29, 29);
      ctx.fillStyle = '#F4ECD8';
      ctx.font = '700 20px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.seal, 39, bannerY + 29);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 34px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.fillStyle = '#1F2428';
      ctx.fillText(`${meta.name}・${meta.title}`, 68, bannerY + 41);

      ctx.restore();
    }

    // 階段 1 -> 2 柔光銜接
    if (t < 0.95) {
      const flash = 1 - (t - 0.65) / 0.3;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, flash) * 0.78).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // === 階段 3 (2.7s ~ 3.45s)：天降衝擊光柱＋宣紙高光淡出回戰場 ===
    if (t > 2.7) {
      const p3 = Math.min(1, (t - 2.7) / (dur - 2.7));
      // 中央破空金墨光柱
      const beamW = Math.max(24, w * 0.38 * Math.sin(p3 * Math.PI));
      const beamGrad = ctx.createLinearGradient(w * 0.5 - beamW * 0.5, 0, w * 0.5 + beamW * 0.5, 0);
      beamGrad.addColorStop(0, 'rgba(244, 236, 216, 0)');
      beamGrad.addColorStop(0.5, 'rgba(244, 236, 216, 0.92)');
      beamGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(w * 0.5 - beamW * 0.5, 0, beamW, h);

      // 衝擊圓環擴張
      ctx.strokeStyle = meta.goldColor;
      ctx.lineWidth = 9 * (1 - p3) + 2;
      ctx.globalAlpha = 1 - p3 * 0.55;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, p3 * Math.max(w, h) * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      const paperAlpha = p3 < 0.62 ? p3 / 0.62 : 1 - (p3 - 0.62) / 0.38;
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, paperAlpha) * 0.95).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  /**
   * 全螢幕 FF7 召喚獸級「奇術」動畫演出（陸離破空劍訣 / 沈清霜寒霜劍陣 / 林小桃青蓮靈療）
   */
  _renderSkillCutscene(ctx, w, h, c) {
    const t = c.elapsed;
    const dur = c.duration;
    const p = Math.min(1, t / dur);
    const enter = Math.min(1, t / 0.25);
    const cx = w * 0.5;
    const cy = h * 0.48;

    ctx.save();

    // 1. 角色專屬水墨山水意境全螢幕底幕
    const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, w * 0.72);
    if (c.charId === 'shen') {
      bg.addColorStop(0, '#EBF3F5');
      bg.addColorStop(0.55, '#598296');
      bg.addColorStop(1, '#1E2E38');
    } else if (c.charId === 'lin') {
      bg.addColorStop(0, '#F7EFE0');
      bg.addColorStop(0.55, '#6B998B');
      bg.addColorStop(1, '#263D38');
    } else {
      bg.addColorStop(0, '#F2E7CE');
      bg.addColorStop(0.55, '#3E6963');
      bg.addColorStop(1, '#1B2226');
    }
    ctx.globalAlpha = Math.min(1, enter * 1.1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. 各自客製的全螢幕動態視覺核心
    if (c.charId === 'lin') {
      // 林小桃「青蓮靈療」：巨型多層水墨青蓮在畫面中央旋轉綻放＋花瓣與靈螢飛昇
      const bloom = Math.min(1, t / 1.05);
      const maxR = Math.min(w, h) * 0.42 * (0.35 + bloom * 0.65);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.45);
      // 外層 12 瓣青蓮
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((i / 12) * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(122, 179, 163, 0.85)' : 'rgba(235, 166, 174, 0.78)';
        ctx.strokeStyle = '#2B544F';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(maxR * 0.48, -maxR * 0.28, maxR, 0);
        ctx.quadraticCurveTo(maxR * 0.48, maxR * 0.28, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // 內層 8 瓣宣紙金邊蓮心
      ctx.rotate(-t * 0.8);
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 236, 216, 0.92)';
        ctx.strokeStyle = '#B68C3E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(maxR * 0.28, -maxR * 0.16, maxR * 0.56, 0);
        ctx.quadraticCurveTo(maxR * 0.28, maxR * 0.16, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 飄昇靈瓣
      for (const pt of c.particles) {
        ctx.save();
        ctx.translate(pt.x * w, pt.y * h);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.hueIdx === 0 ? '#F4ECD8' : pt.hueIdx === 1 ? '#E597A1' : '#7AB8A7';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10 * pt.size, 5 * pt.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (c.charId === 'shen') {
      // 沈清霜「寒霜劍陣」：巨型寒霜八卦陣凌空展開＋漫天霜劍雨傾瀉
      this._drawRotatingBagua(ctx, cx, cy, Math.min(w, h) * 0.42, t * 2.1, '#E6F4F8', 0.72);
      this._drawRotatingBagua(ctx, cx, cy, Math.min(w, h) * 0.26, -t * 2.8, '#B6D9E6', 0.58);

      for (const pt of c.particles) {
        const px = pt.x * w;
        const py = pt.y * h;
        const ang = Math.atan2(pt.vy, pt.vx);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.scale(pt.size * 1.15, pt.size * 1.15);
        ctx.strokeStyle = 'rgba(218, 240, 248, 0.65)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-55, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = '#F5FBFC';
        ctx.strokeStyle = '#2B5B70';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(-14, -4.5);
        ctx.lineTo(-22, 0);
        ctx.lineTo(-14, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // 陸離「破空劍訣」：旋轉青嵐八卦劍氣＋五道全螢幕巨型書法劍氣連環斬裂
      this._drawRotatingBagua(ctx, cx, cy, Math.min(w, h) * 0.36, t * 2.4, '#D9C28E', 0.5);

      for (const sl of c.slashes) {
        if (t < sl.t0) continue;
        const age = t - sl.t0;
        if (age > 0.72) continue;
        const sp = Math.min(1, age / 0.14);
        const fade = age > 0.3 ? Math.max(0, 1 - (age - 0.3) / 0.42) : 1;

        ctx.save();
        ctx.translate(sl.cx * w, sl.cy * h);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = fade;

        const halfLen = w * 0.62 * sp;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 22 * fade;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-halfLen, 0);
        ctx.lineTo(halfLen, 0);
        ctx.stroke();

        ctx.strokeStyle = '#F7F0DC';
        ctx.lineWidth = 7 * fade;
        ctx.beginPath();
        ctx.moveTo(-halfLen * 0.92, 0);
        ctx.lineTo(halfLen * 0.92, 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. 電影寬銀幕上下墨框＋左下書法招式名牌
    const barH = Math.round(h * 0.085);
    ctx.fillStyle = 'rgba(24, 20, 16, 0.88)';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(0, barH - 2, w, 2);
    ctx.fillRect(0, h - barH, w, 2);

    const bannerY = h - barH - 68;
    const bGrad = ctx.createLinearGradient(0, bannerY, w * 0.64, bannerY);
    bGrad.addColorStop(0, 'rgba(244, 236, 216, 0.95)');
    bGrad.addColorStop(0.75, 'rgba(244, 236, 216, 0.82)');
    bGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, bannerY, w * 0.66, 54);

    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(22, bannerY + 10, 34, 34);
    ctx.strokeStyle = '#F4ECD8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(24.5, bannerY + 12.5, 29, 29);
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 19px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.style.seal, 39, bannerY + 28);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1F2428';
    ctx.font = '700 32px "Ma Shan Zheng", "Noto Serif TC", serif';
    ctx.fillText(`${c.casterName}・${c.skillName}`, 68, bannerY + 39);

    // 4. 結尾宣紙柔光收束回到戰場
    if (p > 0.78) {
      const fp = (p - 0.78) / 0.22;
      const paperAlpha = fp < 0.6 ? fp / 0.6 : 1 - (fp - 0.6) / 0.4;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, paperAlpha) * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  _renderSummonParticles(ctx, w, h, c) {
    const meta = c.meta;
    for (const p of c.particles) {
      const px = p.x * w;
      const py = p.y * h;
      ctx.save();
      ctx.translate(px, py);

      if (meta.particleType === 'sword') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        ctx.scale(p.size, p.size);
        ctx.strokeStyle = 'rgba(232, 201, 122, 0.62)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-62, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();

        ctx.fillStyle = '#F7F0DC';
        ctx.strokeStyle = '#7A583B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(-14, -4.5);
        ctx.lineTo(-22, 0);
        ctx.lineTo(-14, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.rotate(p.rot);
        ctx.scale(p.size, p.size);
        const colors = ['rgba(59, 110, 104, 0.88)', 'rgba(184, 59, 46, 0.84)', 'rgba(212, 168, 78, 0.9)'];
        ctx.fillStyle = colors[p.hueIdx];
        ctx.strokeStyle = 'rgba(244, 236, 216, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.quadraticCurveTo(0, -7.5, -24, 0);
        ctx.quadraticCurveTo(0, 7.5, 22, 0);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawRotatingBagua(ctx, cx, cy, r, angle, color, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2;
      const a2 = ((i + 3) / 8) * Math.PI * 2;
      ctx.moveTo(Math.cos(a1) * r * 0.78, Math.sin(a1) * r * 0.78);
      ctx.lineTo(Math.cos(a2) * r * 0.78, Math.sin(a2) * r * 0.78);
    }
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.fillStyle = color;
      for (let b = 0; b < 3; b++) {
        const y = -r * 0.93 + b * 4.5;
        if ((i + b) % 2 === 0) {
          ctx.fillRect(-10, y, 20, 2);
        } else {
          ctx.fillRect(-10, y, 8, 2);
          ctx.fillRect(2, y, 8, 2);
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _renderLimitCutIn(ctx, w, h, c) {
    const p = Math.min(1, c.elapsed / c.duration);
    const enter = Math.min(1, p / 0.18);
    const exit = p > 0.8 ? (1 - p) / 0.2 : 1;
    const alpha = Math.min(1, enter * exit);

    ctx.save();
    ctx.fillStyle = `rgba(24, 20, 16, ${(0.52 * alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const bandH = Math.min(156, h * 0.38);
    const cy = h * 0.46;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w * 0.5, cy);
    ctx.rotate(-0.045);

    const grad = ctx.createLinearGradient(-w * 0.6, 0, w * 0.6, 0);
    grad.addColorStop(0, '#F4ECD8');
    grad.addColorStop(0.65, '#EAE0C8');
    grad.addColorStop(1, c.meta.color);
    ctx.fillStyle = grad;
    ctx.fillRect(-w * 0.65, -bandH * 0.5, w * 1.3, bandH);

    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(-w * 0.65, -bandH * 0.5, w * 1.3, 4);
    ctx.fillRect(-w * 0.65, bandH * 0.5 - 4, w * 1.3, 4);
    ctx.fillStyle = '#1F2428';
    ctx.fillRect(-w * 0.65, -bandH * 0.5 + 6, w * 1.3, 1.5);
    ctx.fillRect(-w * 0.65, bandH * 0.5 - 7.5, w * 1.3, 1.5);

    ctx.strokeStyle = 'rgba(31, 36, 40, 0.18)';
    for (const ln of c.lines) {
      const lx = (((ln.offset - c.elapsed * ln.speed) % 1) + 1) % 1;
      const x1 = (lx - 0.5) * w * 1.2;
      const y = (ln.y - 0.5) * (bandH - 18);
      ctx.lineWidth = ln.width;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x1 + ln.len * w * 0.5, y);
      ctx.stroke();
    }

    const slidePortrait = (1 - Math.pow(1 - enter, 3)) * 50;
    const pSize = bandH * 0.88;
    const px = w * 0.24 + (50 - slidePortrait);
    if (c.portraitImg && c.portraitImg.complete && c.portraitImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, 0, pSize * 0.48, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(c.portraitImg, px - pSize * 0.5, -pSize * 0.5, pSize, pSize);
      ctx.restore();
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, 0, pSize * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }

    const textSlide = (1 - Math.pow(1 - enter, 3)) * -44 + 44;
    const tx = -w * 0.34 - textSlide;

    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(tx - 54, -30, 42, 42);
    ctx.strokeStyle = '#F4ECD8';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(tx - 51, -27, 36, 36);
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 24px "Ma Shan Zheng", "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('極', tx - 33, -8);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#B83B2E';
    ctx.font = '700 13px "Noto Serif TC", serif';
    ctx.fillText(c.meta.subtitle, tx, -20);

    ctx.fillStyle = '#1F2428';
    ctx.font = '700 42px "Ma Shan Zheng", "Noto Serif TC", serif';
    ctx.fillText(c.meta.name, tx, 20);

    ctx.fillStyle = '#5A3F29';
    ctx.font = '700 14px "Noto Serif TC", serif';
    ctx.fillText(`「${c.meta.quote}」`, tx, 44);

    ctx.restore();
    ctx.restore();
  }
}
