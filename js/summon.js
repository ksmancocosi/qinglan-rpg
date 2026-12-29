/**
 * summon.js — FF7 風格全螢幕水墨召喚獸過場動畫與極限技（Limit Break）切入演出引擎
 * 全程嚴守宣紙青綠水墨古風美學（宣紙、濃墨、青綠、古銅金、硃砂紅），絕無科幻霓虹感
 */

import { CHAR_STYLES, getPortraitDataUrl } from './entities.js';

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
    imgSrc: './assets/summons/summon_phoenix.webp',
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
    imgSrc: './assets/summons/summon_sword.webp',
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
    this.portraitCache = new Map();
    this.current = null; // { mode: 'summon' | 'limit', ... }
  }

  preload() {
    for (const s of Object.values(SUMMON_CATALOG)) {
      if (this.images.has(s.id)) continue;
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) this.images.set(s.id, img);
      };
      img.src = s.imgSrc;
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
   * 播放全螢幕 FF7 風格召喚獸過場動畫（總長約 3.35 秒，支援隨時點擊略過）
   */
  playSummon(summonId, casterName) {
    const meta = SUMMON_CATALOG[summonId] || SUMMON_CATALOG.phoenix;
    this.preload();

    const particles = [];
    const count = meta.particleType === 'sword' ? 28 : 34;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * 1.25 - 0.1,
        y: Math.random() * 1.25 - 0.1,
        vx: meta.particleType === 'sword' ? -0.58 - Math.random() * 0.48 : -0.32 - Math.random() * 0.36,
        vy: meta.particleType === 'sword' ? 0.48 + Math.random() * 0.38 : -0.14 + Math.random() * 0.32,
        size: 0.65 + Math.random() * 0.85,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 4.5,
        hueIdx: i % 3
      });
    }

    return new Promise((resolve) => {
      this.current = {
        mode: 'summon',
        meta,
        casterName,
        elapsed: 0,
        duration: 3.35,
        particles,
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

    if (c.mode === 'summon') {
      for (const p of c.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpd * dt;
        if (p.x < -0.18) p.x = 1.18;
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

    // === 階段 1 (0 ~ 0.62s)：水墨畫卷拉開＋八卦召喚陣啟動 ===
    if (t < 0.62) {
      const p = t / 0.62;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.fillStyle = `rgba(31, 36, 40, ${(0.88 * ease).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // 中央展開宣紙光輪與旋轉八卦召喚陣
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.44 * ease;

      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(12, maxR));
      grad.addColorStop(0, 'rgba(244, 236, 216, 0.94)');
      grad.addColorStop(0.55, 'rgba(197, 154, 69, 0.42)');
      grad.addColorStop(1, 'rgba(31, 36, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(12, maxR), 0, Math.PI * 2);
      ctx.fill();

      this._drawRotatingBagua(ctx, cx, cy, Math.max(16, maxR * 0.78), t * 3.2, meta.goldColor, 0.85 * ease);

      // 召喚者吟唱捲軸字
      ctx.globalAlpha = Math.min(1, p * 2);
      ctx.font = '700 22px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F4ECD8';
      ctx.fillText(`${c.casterName}・祭起古卷召喚`, cx, cy - 26);

      ctx.font = '700 40px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.strokeStyle = '#1F2428';
      ctx.lineWidth = 4;
      ctx.strokeText(meta.name, cx, cy + 24);
      ctx.fillStyle = '#F4E2B8';
      ctx.fillText(meta.name, cx, cy + 24);

      ctx.restore();
      return;
    }

    // === 階段 2 (0.62s ~ 2.68s)：全螢幕手繪水墨召喚獸運鏡演出（Ken Burns Zoom + Pan + 飛羽／萬劍雨） ===
    const p2 = Math.min(1, (t - 0.62) / 2.06);
    const zoom = 1.03 + p2 * 0.14;
    const panX = (meta.id === 'phoenix' ? -1 : 1) * (p2 - 0.5) * 34;
    const panY = (0.5 - p2) * 18;
    const microShake = p2 > 0.35 && p2 < 0.85 ? Math.sin(t * 48) * 2.4 : 0;

    // 宣紙暗墨基底
    ctx.fillStyle = '#231F1B';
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

    // 典雅水墨卷軸上下畫框（電影寬銀幕感）
    const barH = Math.round(h * 0.085);
    ctx.fillStyle = 'rgba(26, 22, 18, 0.86)';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = meta.goldColor;
    ctx.fillRect(0, barH - 2, w, 2);
    ctx.fillRect(0, h - barH, w, 2);

    // 軒轅古劍專屬：半透明巨型旋轉太極八卦劍陣光環
    if (meta.id === 'sword') {
      this._drawRotatingBagua(ctx, w * 0.5, h * 0.48, Math.min(w, h) * 0.38, t * 1.4, '#E8C97A', 0.42);
    }

    // 前景動態水墨粒子（青鸞焚天劍羽 或 軒轅萬劍齊飛）
    this._renderSummonParticles(ctx, w, h, c);

    // 左下書法大字標題＋硃砂印章
    const titleIn = Math.min(1, (t - 0.72) / 0.38);
    if (titleIn > 0) {
      const slideX = (1 - Math.pow(1 - titleIn, 3)) * 42 - 42;
      ctx.save();
      ctx.globalAlpha = titleIn;
      ctx.translate(slideX, 0);

      // 宣紙半透明橫幅托底
      const bannerY = h - barH - 72;
      const bGrad = ctx.createLinearGradient(0, bannerY, w * 0.65, bannerY);
      bGrad.addColorStop(0, 'rgba(244, 236, 216, 0.94)');
      bGrad.addColorStop(0.75, 'rgba(244, 236, 216, 0.82)');
      bGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, bannerY, w * 0.68, 58);

      ctx.fillStyle = '#B83B2E';
      ctx.fillRect(0, bannerY, w * 0.54, 2.5);
      ctx.fillRect(0, bannerY + 56, w * 0.48, 2);

      // 硃砂方印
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

      // 書法召喚獸名與絕招名
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 34px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.fillStyle = '#1F2428';
      ctx.fillText(`${meta.name}・${meta.title}`, 68, bannerY + 41);

      ctx.restore();
    }

    // 階段 1 進入階段 2 的瞬間宣紙柔光銜接
    if (t < 0.92) {
      const flash = 1 - (t - 0.62) / 0.3;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, flash) * 0.72).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // === 階段 3 (2.68s ~ 3.35s)：高潮墨金爆散＋宣紙白光過渡回戰場 ===
    if (t > 2.62) {
      const p3 = Math.min(1, (t - 2.62) / (dur - 2.62));
      // 衝擊圓環擴張
      ctx.strokeStyle = meta.goldColor;
      ctx.lineWidth = 8 * (1 - p3) + 2;
      ctx.globalAlpha = 1 - p3 * 0.6;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, p3 * Math.max(w, h) * 0.75, 0, Math.PI * 2);
      ctx.stroke();

      // 溫潤宣紙高光淡出（無刺眼純白閃瞎）
      const paperAlpha = p3 < 0.65 ? p3 / 0.65 : 1 - (p3 - 0.65) / 0.35;
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, paperAlpha) * 0.94).toFixed(3)})`;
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
        // 飛劍金墨氣尾
        ctx.strokeStyle = 'rgba(232, 201, 122, 0.58)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-58, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();

        // 飛劍本體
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
        // 青鸞焚天劍羽（青綠／古金／硃砂三色水墨長羽）
        ctx.rotate(p.rot);
        ctx.scale(p.size, p.size);
        const colors = ['rgba(59, 110, 104, 0.85)', 'rgba(184, 59, 46, 0.82)', 'rgba(212, 168, 78, 0.88)'];
        ctx.fillStyle = colors[p.hueIdx];
        ctx.strokeStyle = 'rgba(244, 236, 216, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(0, -7, -22, 0);
        ctx.quadraticCurveTo(0, 7, 20, 0);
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

    // 八卦方陣幾何線
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2;
      const a2 = ((i + 3) / 8) * Math.PI * 2;
      ctx.moveTo(Math.cos(a1) * r * 0.78, Math.sin(a1) * r * 0.78);
      ctx.lineTo(Math.cos(a2) * r * 0.78, Math.sin(a2) * r * 0.78);
    }
    ctx.stroke();

    // 外圈八卦爻紋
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
    // 戰場微暗聚焦
    ctx.fillStyle = `rgba(24, 20, 16, ${(0.52 * alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    // 經典 FF7 斜切水墨宣紙橫帶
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

    // 上下硃砂與濃墨雙框
    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(-w * 0.65, -bandH * 0.5, w * 1.3, 4);
    ctx.fillRect(-w * 0.65, bandH * 0.5 - 4, w * 1.3, 4);
    ctx.fillStyle = '#1F2428';
    ctx.fillRect(-w * 0.65, -bandH * 0.5 + 6, w * 1.3, 1.5);
    ctx.fillRect(-w * 0.65, bandH * 0.5 - 7.5, w * 1.3, 1.5);

    // 墨跡疾風速度線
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

    // 右側角色大頭特寫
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

    // 左側「極」字硃砂印＋書法奧義名稱＋台詞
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
