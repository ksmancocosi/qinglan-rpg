/**
 * summon.js — v3.0 真・FF7 電影級「5 幕多鏡頭水墨召喚獸」×「Three.js 3D 特效」×「奇術全螢幕奧義」導演引擎
 * 支援：
 *  1. 5 幕多鏡頭分鏡（裂空破界 → 遠景穿雲降臨 → 貼臉極限聚能 → 0.22 秒死寂頓幀 → 滅世爆發天崩地裂）
 *  2. 同步驅動 ThreeSummonVFX 3D WebGL 立體運鏡與特效層
 *  3. 手機觸覺震動（navigator.vibrate）與可選 MP4/WebM 真影片無縫擴充接口
 */

import { CHAR_STYLES, getPortraitDataUrl } from './entities.js?v=3.0';

export const SUMMON_CATALOG = {
  phoenix: {
    id: 'phoenix',
    name: '太虛青鸞',
    title: '焚天滅世',
    seal: '鸞',
    chant: '九霄焚羽・太虛青鸞降世！',
    mp: 24,
    power: 2.55,
    hits: 6,
    shots: {
      sky: './assets/summons/summon_phoenix_sky.webp?v=3.0',
      close: './assets/summons/summon_phoenix_eye.webp?v=3.0',
      impact: './assets/summons/summon_phoenix_impact.webp?v=3.0',
      hero: './assets/summons/summon_phoenix.webp?v=3.0'
    },
    primaryColor: '#3B6E68',
    accentColor: '#B83B2E',
    goldColor: '#D4A84E',
    desc: '5 幕電影召喚：穿雲降臨 → 瞳火蓄力 → 焚天光柱滅世轟炸全體（有青鸞劍靈護駕威力 +20%）'
  },
  sword: {
    id: 'sword',
    name: '軒轅古劍靈',
    title: '萬劍歸宗',
    seal: '軒',
    chant: '蒼穹劍裂・軒轅萬劍歸宗！',
    mp: 30,
    power: 3.1,
    hits: 7,
    shots: {
      sky: './assets/summons/summon_sword_sky.webp?v=3.0',
      close: './assets/summons/summon_sword_rune.webp?v=3.0',
      impact: './assets/summons/summon_sword_impact.webp?v=3.0',
      hero: './assets/summons/summon_sword.webp?v=3.0'
    },
    primaryColor: '#B68C3E',
    accentColor: '#1F2428',
    goldColor: '#E5BD5E',
    desc: '5 幕電影召喚：天裂八卦 → 龍篆覺醒 → 百米軒轅巨劍墜擊天崩地裂'
  }
};

export const LIMIT_BREAKS = {
  hero: {
    name: '無情歸元斬',
    subtitle: '陸離・極限奧義',
    type: 'damage_all',
    hits: 5,
    power: 2.6,
    color: '#3B6E68',
    accent: '#B83B2E',
    quote: '紅塵皆斬，萬念歸元！'
  },
  shen: {
    name: '九霄冰蓮滅',
    subtitle: '沈清霜・極限奧義',
    type: 'damage_all',
    hits: 6,
    power: 2.75,
    color: '#46748A',
    accent: '#B68C3E',
    quote: '霜雪無情，九霄冰封！'
  },
  lin: {
    name: '青蓮仙域',
    subtitle: '林小桃・極限奧義',
    type: 'heal_and_damage',
    heal: 999,
    hits: 4,
    power: 1.9,
    color: '#B83B2E',
    accent: '#3B6E68',
    quote: '青蓮護佑眾人，妖邪盡散！'
  }
};

export class SummonCutsceneEngine {
  constructor(vfx3d = null) {
    this.vfx3d = vfx3d;
    this.images = new Map(); // url -> HTMLImageElement
    this.imagePromises = new Map();
    this.portraitCache = new Map();
    this.current = null;
  }

  _loadImage(url) {
    if (this.images.has(url)) return Promise.resolve(this.images.get(url));
    if (this.imagePromises.has(url)) return this.imagePromises.get(url);

    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) this.images.set(url, img);
        resolve(img.naturalWidth > 0 ? img : null);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    this.imagePromises.set(url, p);
    return p;
  }

  preload() {
    for (const s of Object.values(SUMMON_CATALOG)) {
      for (const url of Object.values(s.shots)) {
        this._loadImage(url);
      }
    }
  }

  isActive() {
    return Boolean(this.current);
  }

  skip() {
    if (!this.current) return;
    const resolve = this.current.resolve;
    this.current = null;
    this.vfx3d?.stop();
    if (typeof resolve === 'function') resolve({ skipped: true });
  }

  _vibrate(pattern) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // 不支援震動之裝置略過
    }
  }

  /**
   * 播放真・FF7 電影級 5 幕多鏡頭召喚獸過場動畫（總長 6.35 秒，支援隨時略過）
   */
  async playSummon(summonId, casterName) {
    const meta = SUMMON_CATALOG[summonId] || SUMMON_CATALOG.phoenix;
    // 預載本召喚獸所有 3 張電影分鏡關鍵幀（最多等待 0.9 秒，不卡流程）
    await Promise.race([
      Promise.all(Object.values(meta.shots).map((u) => this._loadImage(u))),
      new Promise((r) => setTimeout(r, 900))
    ]);

    this.vfx3d?.startSummon(meta.id);
    this._vibrate([45, 30, 80]);

    // 速度線（用於 Act 3 貼臉蓄力與 Act 5 爆發）
    const speedLines = [];
    for (let i = 0; i < 42; i++) {
      speedLines.push({
        angle: (i / 42) * Math.PI * 2 + Math.random() * 0.1,
        inner: 0.16 + Math.random() * 0.24,
        width: 1.4 + Math.random() * 3.2
      });
    }

    return new Promise((resolve) => {
      this.current = {
        mode: 'summon',
        meta,
        casterName,
        elapsed: 0,
        duration: 6.35,
        speedLines,
        hapticFlags: { act2: false, act3: false, act5: false },
        resolve
      };
    });
  }

  /**
   * 播放全螢幕 FF7 級「奇術奧義」過場動畫（2.25 秒，同步驅動 Three.js 3D 層）
   */
  playSkillCutscene(charId, skillName, casterName) {
    const style = CHAR_STYLES[charId] || CHAR_STYLES.hero;
    this.vfx3d?.startSkill(charId);
    this._vibrate(40);

    const slashes = [
      { angle: -0.48, cx: 0.44, cy: 0.45, t0: 0.36, color: '#3B6E68' },
      { angle: 0.54, cx: 0.56, cy: 0.42, t0: 0.62, color: '#1F2428' },
      { angle: -0.18, cx: 0.50, cy: 0.54, t0: 0.88, color: '#D4A84E' },
      { angle: 0.85, cx: 0.48, cy: 0.48, t0: 1.15, color: '#B83B2E' },
      { angle: -0.78, cx: 0.52, cy: 0.50, t0: 1.42, color: '#3B6E68' }
    ];

    return new Promise((resolve) => {
      this.current = {
        mode: 'skill',
        charId,
        style,
        skillName,
        casterName,
        slashes,
        elapsed: 0,
        duration: 2.25,
        resolve
      };
    });
  }

  /**
   * 播放 FF7 風格極限技（Limit Break）斜切特寫橫幅（1.45 秒）
   */
  playLimitCutIn(charId, limitMeta) {
    let portraitImg = this.portraitCache.get(charId);
    if (!portraitImg) {
      portraitImg = new Image();
      portraitImg.src = getPortraitDataUrl(charId, 160);
      this.portraitCache.set(charId, portraitImg);
    }
    this._vibrate([60, 40, 120]);

    const lines = [];
    for (let i = 0; i < 24; i++) {
      lines.push({
        y: Math.random(),
        len: 0.2 + Math.random() * 0.35,
        speed: 1.6 + Math.random() * 1.8,
        offset: Math.random(),
        width: 1.6 + Math.random() * 3.4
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
        duration: 1.45,
        resolve
      };
    });
  }

  update(dt) {
    if (!this.current) return;
    const c = this.current;
    c.elapsed += dt;

    if (c.mode === 'summon') {
      if (c.elapsed >= 1.05 && !c.hapticFlags.act2) {
        c.hapticFlags.act2 = true;
        this._vibrate(55);
      }
      if (c.elapsed >= 2.45 && !c.hapticFlags.act3) {
        c.hapticFlags.act3 = true;
        this._vibrate([35, 35, 45, 35, 65]);
      }
      if (c.elapsed >= 4.02 && !c.hapticFlags.act5) {
        c.hapticFlags.act5 = true;
        this._vibrate([160, 45, 110, 40, 80]);
      }
      this.vfx3d?.updateAndRender(c.elapsed, dt);
    } else if (c.mode === 'skill') {
      this.vfx3d?.updateAndRender(c.elapsed, dt);
    }

    if (c.elapsed >= c.duration) {
      const resolve = c.resolve;
      this.current = null;
      this.vfx3d?.stop();
      if (typeof resolve === 'function') resolve({ skipped: false });
    }
  }

  render(ctx, w, h) {
    if (!this.current) return;
    if (this.current.mode === 'summon') {
      this._renderSummonCinema(ctx, w, h, this.current);
    } else if (this.current.mode === 'skill') {
      this._renderSkillCutscene(ctx, w, h, this.current);
    } else {
      this._renderLimitCutIn(ctx, w, h, this.current);
    }
  }

  _drawCoverShot(ctx, img, w, h, zoom, panX, panY, rot = 0) {
    if (!img || !img.naturalWidth) return false;
    ctx.save();
    ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
    if (rot) ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const viewAspect = w / h;
    let dw = w;
    let dh = h;
    if (viewAspect > imgAspect) dh = w / imgAspect;
    else dw = h * imgAspect;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
    return true;
  }

  _drawCinemaBars(ctx, w, h, accentColor) {
    const barH = Math.round(h * 0.088);
    ctx.fillStyle = 'rgba(20, 16, 13, 0.92)';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, barH - 2, w, 2);
    ctx.fillRect(0, h - barH, w, 2);
    return barH;
  }

  /**
   * 5 幕電影級多鏡頭水墨召喚（搭配上層 Three.js 真 3D 運鏡特效）
   */
  _renderSummonCinema(ctx, w, h, c) {
    const t = c.elapsed;
    const dur = c.duration;
    const meta = c.meta;
    const skyImg = this.images.get(meta.shots.sky) || this.images.get(meta.shots.hero);
    const closeImg = this.images.get(meta.shots.close) || this.images.get(meta.shots.hero);
    const impactImg = this.images.get(meta.shots.impact) || this.images.get(meta.shots.hero);

    ctx.save();

    // === ACT 1 (0.00 ~ 1.05s)：天裂破界・水墨時空裂縫 ===
    if (t < 1.05) {
      const p = t / 1.05;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.fillStyle = `rgba(18, 15, 13, ${(0.95 * Math.min(1, p * 2.5)).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // 中央深邃金墨漩渦（配合上層 Three.js 6 層 3D 八卦隧道）
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.max(20, Math.min(w, h) * 0.65 * ease);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, 'rgba(248, 236, 204, 0.92)');
      grad.addColorStop(0.4, 'rgba(197, 154, 69, 0.36)');
      grad.addColorStop(1, 'rgba(18, 15, 13, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 召喚真言書法浮現
      ctx.globalAlpha = Math.min(1, p * 2.2) * (p > 0.82 ? (1 - p) / 0.18 : 1);
      ctx.textAlign = 'center';
      ctx.font = '700 18px "Noto Serif TC", serif';
      ctx.fillStyle = '#E7D5AE';
      ctx.fillText(`【上古召喚】${c.casterName}・撕裂蒼穹`, cx, cy - 34);

      ctx.font = '700 50px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.strokeStyle = '#181411';
      ctx.lineWidth = 6;
      ctx.strokeText(meta.name, cx, cy + 26);
      ctx.fillStyle = '#F7E7BE';
      ctx.fillText(meta.name, cx, cy + 26);

      this._drawCinemaBars(ctx, w, h, meta.goldColor);

      // 切鏡前白光閃切
      if (p > 0.88) {
        ctx.fillStyle = `rgba(248, 240, 220, ${(((p - 0.88) / 0.12) * 0.92).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }

    // === ACT 2 (1.05 ~ 2.45s)：遠景巨神穿雲降臨（低仰角由山巔仰視蒼穹） ===
    if (t < 2.45) {
      const p = (t - 1.05) / 1.4;
      const ease = 1 - Math.pow(1 - p, 2);
      const zoom = 1.18 - ease * 0.12; // 由微距拉出展現整片山巒與巨神壓迫感！
      const panY = (0.5 - ease) * 38;
      const panX = (meta.id === 'phoenix' ? -1 : 1) * (ease - 0.5) * 26;

      ctx.fillStyle = '#1C1815';
      ctx.fillRect(0, 0, w, h);
      this._drawCoverShot(ctx, skyImg, w, h, zoom, panX, panY, (ease - 0.5) * 0.025);

      // 四角電影壓暗凸顯天穹巨光
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.25, w * 0.5, h * 0.5, w * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(18,14,10,0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      const barH = this._drawCinemaBars(ctx, w, h, meta.goldColor);

      // 電影台詞字幕條
      ctx.textAlign = 'center';
      ctx.font = '700 16px "Noto Serif TC", serif';
      ctx.fillStyle = '#F4ECD8';
      ctx.fillText(
        meta.id === 'phoenix' ? '「雲海撕裂——太虛神禽自九霄俯臨青嵐！」' : '「蒼穹八卦洞開——上古軒轅巨劍破雲降世！」',
        w * 0.5,
        h - barH * 0.34
      );

      // 進入 Act 2 的柔光退散 + 切入 Act 3 前硬切閃幀
      if (p < 0.14) {
        ctx.fillStyle = `rgba(248, 240, 220, ${((1 - p / 0.14) * 0.88).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      } else if (p > 0.92) {
        ctx.fillStyle = `rgba(248, 240, 220, ${(((p - 0.92) / 0.08) * 0.78).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }

    // === ACT 3 (2.45 ~ 3.80s)：貼臉極限特寫・蓄力威壓（瞳火咆哮／龍篆燃亮） ===
    if (t < 3.80) {
      const p = (t - 2.45) / 1.35;
      const shake = (1.5 + p * 8.5);
      const sx = Math.sin(t * 74) * shake;
      const sy = Math.cos(t * 63) * shake * 0.7;
      const zoom = 1.04 + Math.pow(p, 1.4) * 0.24; // 鏡頭猛烈推進壓迫！

      ctx.fillStyle = '#191411';
      ctx.fillRect(0, 0, w, h);
      this._drawCoverShot(ctx, closeImg, w, h, zoom, sx, sy, -0.025 + p * 0.04);

      // 放射狀水墨集氣速度線（匯聚向核心）
      const fx = meta.id === 'phoenix' ? w * 0.68 : w * 0.42;
      const fy = h * 0.56;
      ctx.save();
      ctx.strokeStyle = meta.id === 'phoenix' ? 'rgba(245, 200, 120, 0.36)' : 'rgba(244, 232, 185, 0.36)';
      for (const ln of c.speedLines) {
        const r1 = Math.max(w, h) * (ln.inner * (1.1 - p * 0.5));
        const r2 = Math.max(w, h) * 0.78;
        ctx.lineWidth = ln.width * (0.6 + p);
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(ln.angle) * r1, fy + Math.sin(ln.angle) * r1);
        ctx.lineTo(fx + Math.cos(ln.angle) * r2, fy + Math.sin(ln.angle) * r2);
        ctx.stroke();
      }
      ctx.restore();

      const barH = this._drawCinemaBars(ctx, w, h, '#B83B2E');
      ctx.textAlign = 'center';
      ctx.font = '700 16px "Noto Serif TC", serif';
      ctx.fillStyle = '#F7DFB0';
      ctx.fillText(
        meta.id === 'phoenix' ? '「萬火歸喉——焚天劍羽・極限蓄能！」' : '「龍篆盡燃——萬劍共鳴・準備貫穿大地！」',
        w * 0.5,
        h - barH * 0.34
      );

      if (p < 0.1) {
        ctx.fillStyle = `rgba(248, 240, 220, ${((1 - p / 0.1) * 0.72).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }

    // === ACT 4 (3.80 ~ 4.02s)：0.22 秒死寂頓幀（FF7 靈魂：爆發前高反差水墨剪影靜止！） ===
    if (t < 4.02) {
      const p = (t - 3.80) / 0.22;
      ctx.fillStyle = p < 0.55 ? '#181411' : '#F6ECD4';
      ctx.fillRect(0, 0, w, h);

      // 十字星芒閃光壓縮至極點
      const cx = w * 0.5;
      const cy = h * 0.5;
      const len = w * (0.65 - p * 0.4);
      ctx.fillStyle = p < 0.55 ? '#F6ECD4' : '#B83B2E';
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(8, len), 4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, cy, 4, Math.max(8, len * 0.45), 0, 0, Math.PI * 2);
      ctx.fill();

      this._drawCinemaBars(ctx, w, h, '#B83B2E');
      ctx.restore();
      return;
    }

    // === ACT 5 & ACT 6 (4.02 ~ 6.35s)：滅世大爆發！重擊後座震動＋書法奧義總標題＋回戰場 ===
    const p5 = Math.min(1, (t - 4.02) / (dur - 4.02));
    const impactShake = Math.max(0, 1 - p5 * 1.35) * 14;
    const sx = Math.sin(t * 82) * impactShake;
    const sy = Math.cos(t * 71) * impactShake * 0.85;
    // 撞擊瞬間鏡頭劇烈彈回拉遠，呈現毀天滅地全景！
    const zoom = 1.24 - Math.min(1, p5 * 2.2) * 0.22;

    ctx.fillStyle = '#1D1814';
    ctx.fillRect(0, 0, w, h);
    this._drawCoverShot(ctx, impactImg, w, h, zoom, sx, sy, 0);

    // 爆發暖金宣紙高光沖刷（前 0.26 秒）
    if (t < 4.28) {
      const f = 1 - (t - 4.02) / 0.26;
      ctx.fillStyle = `rgba(250, 242, 222, ${(f * 0.94).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    const barH = this._drawCinemaBars(ctx, w, h, meta.goldColor);

    // 左下磅礴書法奧義橫幅＋硃砂大印
    const titleIn = Math.min(1, (t - 4.18) / 0.28);
    if (titleIn > 0) {
      const slideX = (1 - Math.pow(1 - titleIn, 3)) * 64 - 64;
      ctx.save();
      ctx.globalAlpha = titleIn;
      ctx.translate(slideX, 0);

      const bannerY = h - barH - 76;
      const bGrad = ctx.createLinearGradient(0, bannerY, w * 0.72, bannerY);
      bGrad.addColorStop(0, 'rgba(244, 236, 216, 0.96)');
      bGrad.addColorStop(0.74, 'rgba(244, 236, 216, 0.86)');
      bGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, bannerY, w * 0.74, 62);

      ctx.fillStyle = '#B83B2E';
      ctx.fillRect(0, bannerY, w * 0.58, 3);
      ctx.fillRect(0, bannerY + 59, w * 0.52, 2.5);

      ctx.fillStyle = '#B83B2E';
      ctx.fillRect(22, bannerY + 12, 38, 38);
      ctx.strokeStyle = '#F4ECD8';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(24.5, bannerY + 14.5, 33, 33);
      ctx.fillStyle = '#F4ECD8';
      ctx.font = '700 22px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.seal, 41, bannerY + 32);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 38px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.fillStyle = '#1F2428';
      ctx.fillText(`${meta.name}・${meta.title}`, 72, bannerY + 44);
      ctx.restore();
    }

    // Act 6 最後 0.5 秒：宣紙金光柔和過渡回到震動中的戰場
    if (t > dur - 0.5) {
      const fp = (t - (dur - 0.5)) / 0.5;
      const paperAlpha = fp < 0.55 ? fp / 0.55 : 1 - (fp - 0.55) / 0.45;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, paperAlpha) * 0.96).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  /**
   * 奇術全螢幕奧義演出（搭配 Three.js 3D 八卦與飛劍／花瓣）
   */
  _renderSkillCutscene(ctx, w, h, c) {
    const t = c.elapsed;
    const dur = c.duration;
    const p = Math.min(1, t / dur);
    const enter = Math.min(1, t / 0.22);
    const cx = w * 0.5;
    const cy = h * 0.48;

    ctx.save();

    const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, w * 0.75);
    if (c.charId === 'shen') {
      bg.addColorStop(0, '#EBF3F5');
      bg.addColorStop(0.55, '#4A7387');
      bg.addColorStop(1, '#16242C');
    } else if (c.charId === 'lin') {
      bg.addColorStop(0, '#F7EFE0');
      bg.addColorStop(0.55, '#5C8C7E');
      bg.addColorStop(1, '#1F332E');
    } else {
      bg.addColorStop(0, '#F2E7CE');
      bg.addColorStop(0.55, '#355D57');
      bg.addColorStop(1, '#151B1F');
    }
    ctx.globalAlpha = Math.min(1, enter * 1.15);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (c.charId === 'hero') {
      for (const sl of c.slashes) {
        if (t < sl.t0) continue;
        const age = t - sl.t0;
        if (age > 0.72) continue;
        const sp = Math.min(1, age / 0.12);
        const fade = age > 0.3 ? Math.max(0, 1 - (age - 0.3) / 0.42) : 1;

        ctx.save();
        ctx.translate(sl.cx * w, sl.cy * h);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = fade;

        const halfLen = w * 0.65 * sp;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 24 * fade;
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
    } else if (c.charId === 'lin') {
      const bloom = Math.min(1, t / 0.95);
      const maxR = Math.min(w, h) * 0.42 * (0.3 + bloom * 0.7);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.55);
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
      ctx.restore();
    }

    const barH = this._drawCinemaBars(ctx, w, h, '#B83B2E');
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

    if (p > 0.78) {
      const fp = (p - 0.78) / 0.22;
      const paperAlpha = fp < 0.6 ? fp / 0.6 : 1 - (fp - 0.6) / 0.4;
      ctx.fillStyle = `rgba(244, 236, 216, ${(Math.max(0, paperAlpha) * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  _renderLimitCutIn(ctx, w, h, c) {
    const p = Math.min(1, c.elapsed / c.duration);
    const enter = Math.min(1, p / 0.16);
    const exit = p > 0.8 ? (1 - p) / 0.2 : 1;
    const alpha = Math.min(1, enter * exit);

    ctx.save();
    ctx.fillStyle = `rgba(20, 16, 13, ${(0.58 * alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const bandH = Math.min(162, h * 0.4);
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

    ctx.strokeStyle = 'rgba(31, 36, 40, 0.2)';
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

    const slidePortrait = (1 - Math.pow(1 - enter, 3)) * 54;
    const pSize = bandH * 0.9;
    const px = w * 0.24 + (54 - slidePortrait);
    if (c.portraitImg && c.portraitImg.complete && c.portraitImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, 0, pSize * 0.48, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(c.portraitImg, px - pSize * 0.5, -pSize * 0.5, pSize, pSize);
      ctx.restore();
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, 0, pSize * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }

    const textSlide = (1 - Math.pow(1 - enter, 3)) * -48 + 48;
    const tx = -w * 0.34 - textSlide;

    ctx.fillStyle = '#B83B2E';
    ctx.fillRect(tx - 56, -32, 44, 44);
    ctx.strokeStyle = '#F4ECD8';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(tx - 53, -29, 38, 38);
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 26px "Ma Shan Zheng", "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('極', tx - 34, -9);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#B83B2E';
    ctx.font = '700 13px "Noto Serif TC", serif';
    ctx.fillText(c.meta.subtitle, tx, -22);

    ctx.fillStyle = '#1F2428';
    ctx.font = '700 44px "Ma Shan Zheng", "Noto Serif TC", serif';
    ctx.fillText(c.meta.name, tx, 20);

    ctx.fillStyle = '#5A3F29';
    ctx.font = '700 14px "Noto Serif TC", serif';
    ctx.fillText(`「${c.meta.quote}」`, tx, 46);

    ctx.restore();
    ctx.restore();
  }
}
