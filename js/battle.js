/**
 * battle.js — 經典左敵右我《天之痕》ATB 半即時水墨戰鬥系統
 * 含手繪幽篁竹林戰場底圖、手繪妖怪、殘影突進與受擊擊退動態、三大客製水墨術法特效與旋轉煉妖壺收妖
 */

import {
  CHAR_STYLES,
  DEMON_TEMPLATES,
  ITEM_CATALOG,
  drawChibiSprite,
  drawDemonSprite,
  getPortraitDataUrl
} from './entities.js?v=4.0';
import {
  SUMMON_CATALOG,
  LIMIT_BREAKS,
  SummonCutsceneEngine
} from './summon.js?v=4.0';

export class InkBattleSystem {
  constructor({ state, audio, stage25d = null, vfx3d = null, hudEls, onBattleEnd }) {
    this.state = state;
    this.audio = audio;
    this.stage25d = stage25d;
    this.vfx3d = vfx3d;
    this.els = hudEls;
    this.onBattleEnd = onBattleEnd;

    this.active = false;
    this.phase = 'idle'; // 'atb' | 'command' | 'anim' | 'ended'
    this.time = 0;
    this.lastW = 915;
    this.lastH = 412;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.dimAlpha = 0; // 施展奇術時的戲劇性水墨聚光微暗

    // FF7 風格動態戰鬥運鏡與頓幀（Hit-Stop）系統
    this.camZoom = 1.02;
    this.targetZoom = 1.02;
    this.camX = 0.5;
    this.targetCamX = 0.5;
    this.camY = 0.54;
    this.targetCamY = 0.54;
    this.camTilt = 0;
    this.targetTilt = 0;
    this.hitStopTimer = 0;

    // FF7 風格 5 幕電影級全螢幕召喚獸＆Three.js 3D 特效引擎
    this.cutscene = new SummonCutsceneEngine(this.vfx3d);
    this.cutscene.preload();

    // 手繪幽篁竹林戰場背景
    this.bgImage = null;
    this._loadBattleBg();

    this.allies = [];
    this.enemies = [];
    this.activeAllyIndex = -1;

    // 戰鬥特效池
    this.afterimages = []; // 突進水墨殘影
    this.fxSlashes = []; // 刀劍墨跡斬痕
    this.fxRings = []; // 地面衝擊／護盾／靈療光環
    this.fxSwords = []; // 沈清霜「寒霜劍陣」降落飛劍
    this.fxLotus = null; // 林小桃「青蓮靈療」盛開水墨蓮花
    this.fxFrostArray = null; // 寒霜八卦法陣
    this.fxParticles = []; // 墨點飛濺／雪晶／蓮瓣
    this.fxTexts = []; // 傷害／回復浮動書法字
    this.potAnim = null; // 旋轉煉妖壺收妖演出

    this.leaves = [];
    for (let i = 0; i < 16; i++) {
      this.leaves.push({
        x: Math.random(),
        y: Math.random(),
        vx: -0.045 - Math.random() * 0.04,
        vy: 0.025 + Math.random() * 0.03,
        rot: Math.random() * Math.PI * 2
      });
    }

    this._bindCommandButtons();
  }

  _loadBattleBg() {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) this.bgImage = img;
    };
    img.src = './assets/maps/battle_bamboo_bg.webp';
  }

  _bindCommandButtons() {
    this.els.cmdRing.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.phase !== 'command') return;
        this.audio.playJadeChime(6);
        this._handleCommandClick(btn.dataset.cmd);
      });
    });

    this.els.btnFinish.addEventListener('click', () => {
      this.audio.playJadeChime(8);
      this.endBattle();
    });

    this.els.btnSkipCutscene?.addEventListener('click', () => {
      this.audio.playJadeChime(9);
      this.audio.stopSummonEpic?.();
      this.cutscene.skip();
      if (this.active) this.audio.startAmbient('battle');
    });
  }

  startBattle() {
    this.active = true;
    this.phase = 'atb';
    this.time = 0;
    this.dimAlpha = 0;
    this.hitStopTimer = 0;
    this.camZoom = 1.02;
    this.targetZoom = 1.02;
    this.camX = 0.5;
    this.targetCamX = 0.5;
    this.camY = 0.54;
    this.targetCamY = 0.54;
    this.camTilt = 0;
    this.targetTilt = 0;
    this.activeAllyIndex = -1;
    this.afterimages = [];
    this.fxSlashes = [];
    this.fxRings = [];
    this.fxSwords = [];
    this.fxLotus = null;
    this.fxFrostArray = null;
    this.fxParticles = [];
    this.fxTexts = [];
    this.potAnim = null;
    this.cutscene.skip();
    this.cutscene.preload();

    const guardianAtkBonus = (this.state.guardians?.length || 0) * 4;

    this.allies = this.state.party.map((p, idx) => ({
      ref: p,
      id: p.id,
      name: p.name,
      hp: p.hp,
      maxHp: p.maxHp,
      mp: p.mp,
      maxMp: p.maxMp,
      atk: p.atk + guardianAtkBonus,
      def: p.def,
      speed: p.speed,
      atb: 28 + idx * 18,
      limit: 55 + idx * 15, // FF7 極限劍意值（0..100，滿 100 攻擊鍵變身極限技）
      defending: false,
      offsetX: 0,
      offsetY: 0,
      actionPose: 'idle',
      hitFlash: 0,
      slotIdx: idx
    }));

    const enemyList = ['ink_fox', 'bamboo_ape'];
    this.enemies = enemyList.map((tplId, idx) => {
      const tpl = DEMON_TEMPLATES[tplId];
      return {
        uid: `${tplId}_${Date.now()}_${idx}`,
        templateId: tplId,
        name: tpl.name,
        rank: tpl.rank,
        element: tpl.element,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        atk: tpl.atk,
        speed: tpl.speed,
        exp: tpl.exp,
        silver: tpl.silver,
        atb: 14 + idx * 14,
        alive: true,
        captured: false,
        offsetX: 0,
        offsetY: 0,
        actionPose: 'idle',
        hitFlash: 0,
        absorbProgress: 0,
        slotIdx: idx
      };
    });

    this.els.hud.hidden = false;
    this.els.bannerMsg.hidden = false;
    this.els.partyBar.hidden = false;
    this.els.cmdPanel.hidden = true;
    this.els.subPanel.hidden = true;
    this.els.resultCard.hidden = true;
    this.els.skillBanner.hidden = true;
    if (this.els.btnSkipCutscene) this.els.btnSkipCutscene.hidden = true;
    this._setBanner('幽篁竹林妖氣襲來！可施展「奇術」、「召喚」古獸或蓄滿極限劍意！');
    this._renderPartyBar();
    this.audio.startAmbient('battle');
  }

  endBattle() {
    this.audio.stopSummonEpic?.();
    this.cutscene.skip();
    for (const a of this.allies) {
      a.ref.hp = Math.max(1, Math.round(a.hp));
      a.ref.mp = Math.max(0, Math.round(a.mp));
    }
    this.active = false;
    this.els.hud.hidden = true;
    this.audio.startAmbient('village');
    if (typeof this.onBattleEnd === 'function') {
      this.onBattleEnd(this._lastOutcome || { won: true });
    }
  }

  _setCamera(zoom = 1.02, fx = 0.5, fy = 0.54, tilt = 0) {
    this.targetZoom = zoom;
    this.targetCamX = Math.max(0.32, Math.min(0.68, fx));
    this.targetCamY = Math.max(0.42, Math.min(0.64, fy));
    this.targetTilt = tilt;

    if (this.stage25d?.enabled) {
      if (fx > 0.54) {
        // FF7 過肩 3/4 運鏡：優雅右移斜看敵陣，同時讓三位劍修錯落清晰可見！
        this.stage25d.setBattleCamera(4.6, 4.15, 11.4, -0.5, 1.35, 0.2);
      } else if (fx < 0.44) {
        // 敵陣重擊低仰角特寫運鏡
        this.stage25d.setBattleCamera(-1.2, 3.1, 8.8, -4.0, 1.45, 0.2);
      } else {
        this.stage25d.setBattleCamera(0, 4.65, 13.0, 0, 1.35, 0.2);
      }
    }
  }

  _resetCamera() {
    this._setCamera(1.02, 0.5, 0.54, 0);
  }

  _setBanner(text) {
    this.els.bannerMsg.textContent = text;
  }

  _getAllyPos(idx, w = this.lastW, h = this.lastH) {
    if (this.stage25d?.enabled) {
      const b = this.stage25d.getBattleAllyBase3D(idx);
      const pt = this.stage25d.projectBattlePoint(b.x, 0, b.z);
      return { x: pt.sx, y: pt.sy };
    }
    return {
      x: w * (0.72 + idx * 0.06),
      y: h * (0.50 + idx * 0.125)
    };
  }

  _getEnemyPos(idx, w = this.lastW, h = this.lastH) {
    if (this.stage25d?.enabled) {
      const b = this.stage25d.getBattleEnemyBase3D(idx);
      const pt = this.stage25d.projectBattlePoint(b.x, 0, b.z);
      return { x: pt.sx, y: pt.sy };
    }
    return {
      x: w * (0.26 - idx * 0.075),
      y: h * (0.52 + idx * 0.21)
    };
  }

  update(dt, w, h) {
    if (!this.active) return;
    this.lastW = w;
    this.lastH = h;
    this.time += dt;

    if (this.cutscene.isActive()) {
      this.cutscene.update(dt);
      return;
    }

    // FF7 動態鏡頭平滑跟隨（待命微幅呼吸運鏡＋出手拉近特寫）
    const idleSwayX = this.phase === 'atb' ? Math.sin(this.time * 0.65) * 0.015 : 0;
    const camLerp = Math.min(1, dt * 6.5);
    this.camZoom += (this.targetZoom - this.camZoom) * camLerp;
    this.camX += (this.targetCamX + idleSwayX - this.camX) * camLerp;
    this.camY += (this.targetCamY - this.camY) * camLerp;
    this.camTilt += (this.targetTilt - this.camTilt) * camLerp;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.dimAlpha > 0 && this.phase !== 'anim') {
      this.dimAlpha = Math.max(0, this.dimAlpha - dt * 2.2);
    }

    for (const lf of this.leaves) {
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.rot += dt * 1.6;
      if (lf.x < -0.05) lf.x = 1.05;
      if (lf.y > 1.05) lf.y = -0.05;
    }

    for (const a of this.allies) {
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 3.2);
    }
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 3.2);
    }

    this.afterimages = this.afterimages.filter((g) => {
      g.life -= dt;
      return g.life > 0;
    });
    this.fxSlashes = this.fxSlashes.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });
    this.fxRings = this.fxRings.filter((r) => {
      r.life -= dt;
      return r.life > 0;
    });
    this.fxSwords = this.fxSwords.filter((sw) => {
      sw.delay -= dt;
      if (sw.delay <= 0) {
        sw.progress += dt * 4.4;
        if (sw.progress >= 1 && !sw.impacted) {
          sw.impacted = true;
          this._spawnImpactBurst(sw.tx, sw.ty - 32, '#4E8CA6', 7);
          this.fxRings.push({ x: sw.tx, y: sw.ty, maxR: 48, color: '#5A95AD', life: 0.36, maxLife: 0.36 });
        }
      }
      return sw.progress < 1.32;
    });

    if (this.fxLotus) {
      this.fxLotus.elapsed += dt;
      if (this.fxLotus.elapsed >= this.fxLotus.duration) this.fxLotus = null;
    }
    if (this.fxFrostArray) {
      this.fxFrostArray.elapsed += dt;
      if (this.fxFrostArray.elapsed >= this.fxFrostArray.duration) this.fxFrostArray = null;
    }

    this.fxParticles = this.fxParticles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      return p.life > 0;
    });
    this.fxTexts = this.fxTexts.filter((t) => {
      t.life -= dt;
      t.y -= 32 * dt;
      return t.life > 0;
    });

    if (this.potAnim) {
      this.potAnim.elapsed += dt;
    }

    if (this.phase === 'atb') {
      for (let i = 0; i < this.allies.length; i++) {
        const a = this.allies[i];
        if (a.hp <= 0) continue;
        a.atb = Math.min(100, a.atb + a.speed * dt * 1.15);
        if (a.atb >= 100) {
          this._openCommandForAlly(i);
          this._updatePartyBarMeters();
          return;
        }
      }
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive) continue;
        e.atb = Math.min(100, e.atb + e.speed * dt * 0.82);
        if (e.atb >= 100) {
          e.atb = 0;
          this._runEnemyTurn(e);
          this._updatePartyBarMeters();
          return;
        }
      }
      this._updatePartyBarMeters();
    }
  }

  _openCommandForAlly(idx) {
    this.phase = 'command';
    this.activeAllyIndex = idx;
    const ally = this.allies[idx];
    ally.defending = false;
    ally.actionPose = 'idle';
    const style = CHAR_STYLES[ally.id];
    const limitReady = ally.limit >= 100;
    const limitMeta = LIMIT_BREAKS[ally.id];

    const attackBtn = this.els.cmdRing.querySelector('[data-cmd="attack"]');
    if (attackBtn) {
      attackBtn.textContent = limitReady ? '極限技' : '攻擊';
      attackBtn.classList.toggle('cmd-limit-ready', limitReady);
    }

    this.els.cmdSeal.textContent = style.seal;
    this.els.cmdActorName.textContent = limitReady
      ? `${ally.name} 劍意圓滿！（極限：${limitMeta.name}）`
      : `${ally.name} 行動（奇術：${style.skill.name} ${style.skill.mp}靈）`;
    this.els.cmdRing.hidden = false;
    this.els.subPanel.hidden = true;
    this.els.subPanel.innerHTML = '';
    this.els.cmdPanel.hidden = false;
    this._setBanner(
      limitReady
        ? `${ally.name} 極限劍意已滿！點擊「極限技」施展奧義「${limitMeta.name}」！`
        : `輪到 ${ally.name} 出手，可攻擊、奇術或「召喚」上古靈獸！`
    );
    // FF7 動態運鏡：鏡頭平滑拉近聚焦於輪到出手的我方劍修
    this._setCamera(1.13, 0.58 + idx * 0.025, 0.54 + idx * 0.02, -0.012);
    this._renderPartyBar();
  }

  _handleCommandClick(cmd) {
    const ally = this.allies[this.activeAllyIndex];
    if (!ally) return;
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    if (aliveEnemies.length === 0) return;

    if (cmd === 'defend') {
      ally.defending = true;
      ally.actionPose = 'defend';
      ally.mp = Math.min(ally.maxMp, ally.mp + 8);
      ally.limit = Math.min(100, ally.limit + 12);
      ally.atb = 0;
      const pos = this._getAllyPos(ally.slotIdx);
      this.fxRings.push({ x: pos.x, y: pos.y - 10, maxR: 52, color: '#3B6E68', life: 0.45, maxLife: 0.45 });
      this.els.cmdPanel.hidden = true;
      this._setBanner(`${ally.name} 凝神守禦，傷害減半並回復 8 點靈力！`);
      this.audio.playJadeChime(7);
      this.phase = 'atb';
      this.activeAllyIndex = -1;
      this._resetCamera();
      this._renderPartyBar();
      return;
    }

    if (cmd === 'attack') {
      if (ally.limit >= 100) {
        this._executeLimitBreak(ally);
        return;
      }
      if (aliveEnemies.length === 1) {
        this._executeAttack(ally, aliveEnemies[0]);
      } else {
        this._showTargetSubpanel('選擇攻擊目標', aliveEnemies, (enemy) => {
          this._executeAttack(ally, enemy);
        });
      }
      return;
    }

    if (cmd === 'skill') {
      const skill = CHAR_STYLES[ally.id].skill;
      if (ally.mp < skill.mp) {
        this._setBanner(`${ally.name} 靈力不足（需 ${skill.mp} 靈力）！`);
        this.audio.playHit();
        return;
      }
      if (skill.type === 'damage_single' && aliveEnemies.length > 1) {
        this._showTargetSubpanel(`施展「${skill.name}」— 選擇目標`, aliveEnemies, (enemy) => {
          this._executeSkill(ally, enemy);
        });
      } else {
        this._executeSkill(ally, aliveEnemies[0]);
      }
      return;
    }

    if (cmd === 'summon') {
      this._showSummonSubpanel(ally);
      return;
    }

    if (cmd === 'capture') {
      this._showTargetSubpanel(
        '發動「煉妖壺・收妖」— 選擇目標',
        aliveEnemies,
        (enemy) => this._executeCapture(ally, enemy),
        true
      );
      return;
    }

    if (cmd === 'item') {
      this._showItemSubpanel(ally);
    }
  }

  _showSummonSubpanel(ally) {
    const hasPhoenixGuardian = (this.state.guardians || []).some((g) => g.name.includes('青鸞'));
    this.els.cmdRing.hidden = true;
    this.els.subPanel.innerHTML = `<div style="font-size:11.5px;color:#5A3F29;font-weight:700;">選擇上古 3D 水墨召喚獸（5 幕電影過場）</div>`;

    for (const s of Object.values(SUMMON_CATALOG)) {
      const canAfford = ally.mp >= s.mp;
      const bonusTag = s.id === 'phoenix' && hasPhoenixGuardian ? '・護駕+20%' : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-choice-btn summon-choice';
      if (!canAfford) btn.style.opacity = '0.52';
      btn.innerHTML = `<span>【${s.name}】${s.title}${bonusTag}</span><span style="font-size:11px;">${s.mp} 靈力</span>`;
      btn.addEventListener('click', () => {
        if (ally.mp < s.mp) {
          this._setBanner(`${ally.name} 靈力不足（召喚「${s.name}」需 ${s.mp} 靈力）！`);
          this.audio.playHit();
          return;
        }
        this.els.subPanel.hidden = true;
        this.els.cmdRing.hidden = false;
        this._executeSummon(ally, s.id);
      });
      this.els.subPanel.appendChild(btn);
    }

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'sub-cancel-btn';
    cancel.textContent = '返回指令';
    cancel.addEventListener('click', () => {
      this.els.subPanel.hidden = true;
      this.els.cmdRing.hidden = false;
    });
    this.els.subPanel.appendChild(cancel);
    this.els.subPanel.hidden = false;
  }

  /**
   * FF7 風格 5 幕電影級全螢幕召喚獸過場演出：
   * 裂空破界 → 遠景降臨 → 貼臉極限聚能 → 0.22 秒死寂頓幀 → 滅世爆發（含 Three.js 真 3D 運鏡＋重低音戰鼓）
   */
  async _executeSummon(ally, summonId) {
    this.phase = 'anim';
    const meta = SUMMON_CATALOG[summonId] || SUMMON_CATALOG.phoenix;
    ally.mp = Math.max(0, ally.mp - meta.mp);
    ally.atb = 0;
    ally.limit = Math.min(100, ally.limit + 18);
    ally.actionPose = 'cast';

    this.els.cmdPanel.hidden = true;
    this.els.subPanel.hidden = true;
    this.els.bannerMsg.hidden = true;
    this.els.partyBar.hidden = true;
    if (this.els.btnSkipCutscene) this.els.btnSkipCutscene.hidden = false;

    this.audio.playSummonEpic(meta.id);
    await this.cutscene.playSummon(meta.id, ally.name);

    // 過場結束，鏡頭鎖定敵陣並降下 6～7 段 FF7 級毀滅連擊！
    if (this.els.btnSkipCutscene) this.els.btnSkipCutscene.hidden = true;
    this.els.bannerMsg.hidden = false;
    this.els.partyBar.hidden = false;
    this._renderPartyBar();
    this._setBanner(`${meta.chant}`);
    this._setCamera(1.2, 0.36, 0.56, 0.02);

    const aliveEnemies = this.enemies.filter((e) => e.alive);
    const hasPhoenixGuardian = meta.id === 'phoenix' && (this.state.guardians || []).some((g) => g.name.includes('青鸞'));
    const bonusMult = hasPhoenixGuardian ? 1.2 : 1.0;

    if (meta.id === 'sword') {
      this.fxFrostArray = { x: this.lastW * 0.24, y: this.lastH * 0.63, elapsed: 0, duration: 1.4 };
      for (let i = 0; i < 16; i++) {
        const target = aliveEnemies[i % Math.max(1, aliveEnemies.length)];
        if (!target) break;
        const ePos = this._getEnemyPos(target.slotIdx);
        const jx = (Math.random() - 0.5) * 86;
        const jy = (Math.random() - 0.5) * 36;
        this.fxSwords.push({
          sx: ePos.x + jx + 130,
          sy: -45 - Math.random() * 75,
          tx: ePos.x + jx,
          ty: ePos.y + jy,
          delay: i * 0.038,
          progress: 0,
          impacted: false
        });
      }
    }

    const hits = meta.hits || 6;
    for (let h = 0; h < hits; h++) {
      this.audio.playSlash();
      this.triggerShake(13 + h * 1.5, 0.22);
      if (h === hits - 1) {
        this.hitStopTimer = 0.07;
        this._setCamera(1.28, 0.34, 0.56, -0.015);
      }
      for (const e of aliveEnemies) {
        if (!e.alive) continue;
        const ePos = this._getEnemyPos(e.slotIdx);
        e.actionPose = 'hurt';
        const perHit = Math.round((ally.atk * meta.power * bonusMult * (0.94 + Math.random() * 0.16)) / hits);
        this._spawnBrushSlash(
          ePos.x + (Math.random() - 0.5) * 32,
          ePos.y - 46 + (Math.random() - 0.5) * 24,
          meta.accentColor,
          meta.goldColor,
          1.45 + (h === hits - 1 ? 0.35 : 0),
          -0.95 + h * 0.42
        );
        this._spawnImpactBurst(ePos.x, ePos.y - 46, h % 2 === 0 ? meta.goldColor : meta.accentColor, 14);
        this.fxRings.push({ x: ePos.x, y: ePos.y - 12, maxR: 108, color: meta.goldColor, life: 0.48, maxLife: 0.48 });
        this._damageEnemy(e, perHit, h === hits - 1 ? '#B83B2E' : '#1F2428');
        this._tweenUnit(e, -24, -5, 65).then(() => this._tweenUnit(e, 0, 0, 110));
      }
      await this._wait(135);
    }

    for (const e of aliveEnemies) e.actionPose = 'idle';
    await this._wait(360);
    ally.actionPose = 'idle';
    this._finishActionTurn();
  }

  /**
   * FF7 風格極限技（Limit Break）：
   * 滿 100 劍意釋放，先播斜切水墨特寫橫幅，再發動角色專屬華麗終結奧義
   */
  async _executeLimitBreak(ally) {
    this.phase = 'anim';
    const meta = LIMIT_BREAKS[ally.id] || LIMIT_BREAKS.hero;
    ally.limit = 0;
    ally.atb = 0;
    ally.actionPose = 'cast';
    this.els.cmdPanel.hidden = true;
    this.els.subPanel.hidden = true;
    this._renderPartyBar();

    this.audio.playLimitBreak();
    await this.cutscene.playLimitCutIn(ally.id, meta);

    this.dimAlpha = 0.34;
    this._setBanner(`${ally.name} 釋放極限奧義「${meta.name}」！`);
    const aliveEnemies = this.enemies.filter((e) => e.alive);

    if (meta.type === 'heal_and_damage') {
      // 林小桃「青蓮仙域」：全隊氣血圓滿＋水墨青蓮衝擊全體敵妖
      this.audio.playHeal();
      this.fxLotus = { x: this.lastW * 0.76, y: this.lastH * 0.62, elapsed: 0, duration: 1.35 };
      for (const m of this.allies) {
        m.hp = m.maxHp;
        const mPos = this._getAllyPos(m.slotIdx);
        this._spawnLotusPetals(mPos.x, mPos.y - 26, 16);
        this._spawnFloatingTextForAlly(m, '全滿！', '#2F7A5D');
      }
      this._renderPartyBar();
      await this._wait(320);
    }

    const hits = meta.hits || 4;
    for (let h = 0; h < hits; h++) {
      this.audio.playSlash();
      this.triggerShake(10 + h * 1.5, 0.22);
      for (const e of aliveEnemies) {
        if (!e.alive) continue;
        const ePos = this._getEnemyPos(e.slotIdx);
        e.actionPose = 'hurt';
        const dmg = Math.round((ally.atk * meta.power * (0.95 + Math.random() * 0.16)) / hits);
        this._spawnBrushSlash(ePos.x, ePos.y - 46, meta.accent, meta.color, 1.35 + h * 0.08, -0.9 + h * 0.45);
        this._spawnImpactBurst(ePos.x, ePos.y - 46, meta.accent, 11);
        this.fxRings.push({ x: ePos.x, y: ePos.y - 10, maxR: 88, color: meta.color, life: 0.42, maxLife: 0.42 });
        this._damageEnemy(e, dmg, h === hits - 1 ? '#B83B2E' : meta.color);
        this._tweenUnit(e, -18, -3, 65).then(() => this._tweenUnit(e, 0, 0, 110));
      }
      await this._wait(145);
    }

    for (const e of aliveEnemies) e.actionPose = 'idle';
    await this._wait(340);
    ally.actionPose = 'idle';
    this.dimAlpha = 0;
    this._finishActionTurn();
  }

  _showTargetSubpanel(title, enemies, onPick, showCaptureRate = false) {
    this.els.cmdRing.hidden = true;
    this.els.subPanel.innerHTML = `<div style="font-size:11.5px;color:#5A3F29;font-weight:700;">${title}</div>`;
    for (const e of enemies) {
      const hpPct = Math.round((e.hp / e.maxHp) * 100);
      const rate = hpPct < 50 ? '高（約85%）' : '低（約35%）';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-choice-btn';
      btn.innerHTML = `<span>${e.name}（體力 ${e.hp}/${e.maxHp}）</span><span>${showCaptureRate ? `收妖率：${rate}` : `${hpPct}%`}</span>`;
      btn.addEventListener('click', () => {
        this.audio.playJadeChime(8);
        this.els.subPanel.hidden = true;
        this.els.cmdRing.hidden = false;
        onPick(e);
      });
      this.els.subPanel.appendChild(btn);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'sub-cancel-btn';
    cancel.textContent = '返回指令';
    cancel.addEventListener('click', () => {
      this.els.subPanel.hidden = true;
      this.els.cmdRing.hidden = false;
    });
    this.els.subPanel.appendChild(cancel);
    this.els.subPanel.hidden = false;
  }

  _showItemSubpanel(ally) {
    this.els.cmdRing.hidden = true;
    this.els.subPanel.innerHTML = `<div style="font-size:11.5px;color:#5A3F29;font-weight:700;">選擇行囊丹藥</div>`;
    let any = false;
    for (const [id, count] of Object.entries(this.state.inventory)) {
      if (count <= 0) continue;
      any = true;
      const meta = ITEM_CATALOG[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-choice-btn';
      btn.innerHTML = `<span>${meta.name} ×${count}</span><span style="font-size:11px;opacity:0.85;">${meta.desc}</span>`;
      btn.addEventListener('click', () => {
        this.els.subPanel.hidden = true;
        this.els.cmdRing.hidden = false;
        this._executeItem(ally, id);
      });
      this.els.subPanel.appendChild(btn);
    }
    if (!any) {
      const empty = document.createElement('div');
      empty.style.fontSize = '12px';
      empty.style.color = '#7A583B';
      empty.textContent = '行囊中暫無可用丹藥。';
      this.els.subPanel.appendChild(empty);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'sub-cancel-btn';
    cancel.textContent = '返回指令';
    cancel.addEventListener('click', () => {
      this.els.subPanel.hidden = true;
      this.els.cmdRing.hidden = false;
    });
    this.els.subPanel.appendChild(cancel);
    this.els.subPanel.hidden = false;
  }

  /**
   * 普攻動態：蓄力後拉 → 殘影疾衝至敵前 → 騰空墨斬＋頓幀＋敵妖擊退後仰 → 俐落躍回陣位
   */
  async _executeAttack(ally, enemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;
    this._setBanner(`${ally.name} 踏罡疾進，一劍斬向 ${enemy.name}！`);

    const aPos = this._getAllyPos(ally.slotIdx);
    const ePos = this._getEnemyPos(enemy.slotIdx);
    const dashDX = (ePos.x + 84) - aPos.x;
    const dashDY = ePos.y - aPos.y;

    // 1. 蓄力後收（運鏡微拉蓄勢）
    ally.actionPose = 'windup';
    this._setCamera(1.18, 0.56, 0.54, -0.015);
    await this._tweenUnit(ally, 18, 0, 110);

    // 2. 帶水墨殘影突進至敵前（鏡頭高速跟隨切向敵陣）
    ally.actionPose = 'dash';
    this._setCamera(1.24, 0.37, 0.56, 0.018);
    await this._tweenUnit(ally, dashDX, dashDY, 210, true);

    // 3. 斬擊瞬間＋65ms FF7 頓幀特寫＋敵妖擊退
    ally.actionPose = 'slash';
    this.audio.playSlash();
    this._setCamera(1.32, 0.34, 0.55, 0.024);
    this.hitStopTimer = 0.065;
    const dmg = Math.max(10, Math.round(ally.atk * (0.94 + Math.random() * 0.2)));
    this._spawnBrushSlash(ePos.x, ePos.y - 46, '#1F2428', '#3B6E68', 1.22, -0.55);
    this._spawnImpactBurst(ePos.x, ePos.y - 46, '#1F2428', 14);
    this.fxRings.push({ x: ePos.x, y: ePos.y - 12, maxR: 66, color: '#3B6E68', life: 0.34, maxLife: 0.34 });
    this.triggerShake(8, 0.22);

    enemy.actionPose = 'hurt';
    this._damageEnemy(enemy, dmg, '#1F2428');
    await this._tweenUnit(enemy, -26, -6, 85);
    await this._wait(75);
    await this._tweenUnit(enemy, 0, 0, 130);
    enemy.actionPose = 'idle';

    // 4. 輕功躍回原陣位
    ally.limit = Math.min(100, ally.limit + 20);
    ally.actionPose = 'dash';
    await this._tweenUnit(ally, 0, 0, 200, true);
    ally.actionPose = 'idle';
    this._finishActionTurn();
  }

  /**
   * 三大客製水墨奇術特效：
   * - 陸離「破空劍訣」：殘影連斬五道書法劍氣＋墨點炸裂＋三段連擊傷害
   * - 沈清霜「寒霜劍陣」：敵腳下展開旋轉寒霜八卦陣＋十柄水墨霜劍凌空齊降
   * - 林小桃「青蓮靈療」：我方腳下綻放水墨青蓮＋靈環花瓣升騰全體回復
   */
  async _executeSkill(ally, targetEnemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    this.els.subPanel.hidden = true;
    const style = CHAR_STYLES[ally.id];
    const skill = style.skill;
    ally.mp = Math.max(0, ally.mp - skill.mp);
    ally.limit = Math.min(100, ally.limit + 18);
    ally.atb = 0;
    ally.actionPose = 'cast';
    this._renderPartyBar();

    // 1. 全螢幕 FF7 召喚獸級「奇術奧義」過場演出（支援略過）
    this.els.bannerMsg.hidden = true;
    this.els.partyBar.hidden = true;
    if (this.els.btnSkipCutscene) this.els.btnSkipCutscene.hidden = false;

    if (skill.type === 'heal_all') this.audio.playHeal();
    else this.audio.playSkill();

    await this.cutscene.playSkillCutscene(ally.id, skill.name, ally.name);

    // 2. 過場結束返回戰場並施放場上爆發特效與結算
    if (this.els.btnSkipCutscene) this.els.btnSkipCutscene.hidden = true;
    this.els.bannerMsg.hidden = false;
    this.els.partyBar.hidden = false;
    this.dimAlpha = 0.28;
    const aPos = this._getAllyPos(ally.slotIdx);
    this.fxRings.push({ x: aPos.x, y: aPos.y - 10, maxR: 72, color: style.accent, life: 0.55, maxLife: 0.55 });
    this._setBanner(`${ally.name} 施展「${skill.name}」！`);

    if (skill.type === 'heal_all') {
      // 林小桃：青蓮靈療（水墨青蓮綻放＋靈氣花瓣螺旋升騰）
      const cx = this.lastW * 0.77;
      const cy = this.lastH * 0.62;
      this.fxLotus = { x: cx, y: cy, elapsed: 0, duration: 1.15 };

      for (const member of this.allies) {
        if (member.hp <= 0) continue;
        const mPos = this._getAllyPos(member.slotIdx);
        this.fxRings.push({ x: mPos.x, y: mPos.y - 8, maxR: 62, color: '#3B6E68', life: 0.65, maxLife: 0.65 });
        this._spawnLotusPetals(mPos.x, mPos.y - 26, 14);
      }

      await this._wait(360);
      for (const member of this.allies) {
        if (member.hp <= 0) continue;
        const heal = Math.round(skill.power + Math.random() * 14);
        member.hp = Math.min(member.maxHp, member.hp + heal);
        this._spawnFloatingTextForAlly(member, `+${heal}`, '#2F7A5D');
      }
      this._renderPartyBar();
      this._setBanner('水墨青蓮盛放！我方全體回復大量體力！');
      await this._wait(580);
    } else if (skill.type === 'damage_all') {
      // 沈清霜：寒霜劍陣（八卦霜陣展開＋十柄冰墨飛劍凌空齊降）
      const aliveEnemies = this.enemies.filter((e) => e.alive);
      const cx = this.lastW * 0.23;
      const cy = this.lastH * 0.63;
      this.fxFrostArray = { x: cx, y: cy, elapsed: 0, duration: 1.25 };

      // 召喚 10 柄飛劍交錯射向場上所有敵妖
      for (let i = 0; i < 10; i++) {
        const target = aliveEnemies[i % aliveEnemies.length];
        const ePos = this._getEnemyPos(target.slotIdx);
        const jitterX = (Math.random() - 0.5) * 64;
        const jitterY = (Math.random() - 0.5) * 28;
        this.fxSwords.push({
          sx: ePos.x + jitterX + 115,
          sy: -40 - Math.random() * 60,
          tx: ePos.x + jitterX,
          ty: ePos.y + jitterY,
          delay: i * 0.055,
          progress: 0,
          impacted: false
        });
      }

      await this._wait(340);
      this.audio.playSlash();
      this.triggerShake(10, 0.42);

      for (const e of aliveEnemies) {
        const ePos = this._getEnemyPos(e.slotIdx);
        e.actionPose = 'hurt';
        const dmg = Math.round(ally.atk * skill.power * (0.95 + Math.random() * 0.16));
        this._damageEnemy(e, dmg, '#2F657A');
        this._spawnBrushSlash(ePos.x, ePos.y - 48, '#2C5E73', '#96C5D6', 1.35, -0.8);
        this._tweenUnit(e, -18, 0, 100).then(() => this._tweenUnit(e, 0, 0, 140));
      }
      await this._wait(560);
      for (const e of aliveEnemies) e.actionPose = 'idle';
    } else {
      // 陸離：破空劍訣（殘影突進＋五道交錯書法劍氣連斬＋三段爆墨傷害）
      const ePos = this._getEnemyPos(targetEnemy.slotIdx);
      const dashDX = (ePos.x + 88) - aPos.x;
      const dashDY = ePos.y - aPos.y;

      ally.actionPose = 'dash';
      await this._tweenUnit(ally, dashDX, dashDY, 180, true);
      ally.actionPose = 'slash';

      const totalDmg = Math.round(ally.atk * skill.power * (0.96 + Math.random() * 0.18));
      const parts = [
        Math.round(totalDmg * 0.28),
        Math.round(totalDmg * 0.32),
        totalDmg - Math.round(totalDmg * 0.28) - Math.round(totalDmg * 0.32)
      ];
      const angles = [-0.65, 0.55, -0.25, 0.9, -1.05];

      targetEnemy.actionPose = 'hurt';
      for (let i = 0; i < 3; i++) {
        this.audio.playSlash();
        this.triggerShake(7 + i * 2, 0.2);
        this._spawnBrushSlash(ePos.x, ePos.y - 48, '#1F2428', '#3B6E68', 1.25 + i * 0.18, angles[i]);
        if (i === 2) {
          this._spawnBrushSlash(ePos.x, ePos.y - 48, '#B83B2E', '#1F2428', 1.55, angles[3]);
          this.fxRings.push({ x: ePos.x, y: ePos.y - 16, maxR: 84, color: '#B83B2E', life: 0.45, maxLife: 0.45 });
        }
        this._spawnImpactBurst(ePos.x, ePos.y - 46, i === 2 ? '#B83B2E' : '#1F2428', 12);
        this._damageEnemy(targetEnemy, parts[i], i === 2 ? '#B83B2E' : '#1F2428');
        await this._tweenUnit(targetEnemy, -14 - i * 6, -4, 70);
        await this._wait(95);
      }

      await this._tweenUnit(targetEnemy, 0, 0, 140);
      targetEnemy.actionPose = 'idle';
      ally.actionPose = 'dash';
      await this._tweenUnit(ally, 0, 0, 200, true);
    }

    ally.actionPose = 'idle';
    this.dimAlpha = 0;
    this._finishActionTurn();
  }

  async _executeCapture(ally, enemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;
    ally.actionPose = 'cast';
    this.dimAlpha = 0.24;

    const hpRatio = enemy.hp / enemy.maxHp;
    const chance = hpRatio < 0.5 ? 0.85 : 0.35;
    const success = Math.random() < chance;

    this._setBanner(`${ally.name} 祭起上古「煉妖壺」，試圖收服 ${enemy.name}！`);
    this.audio.playCaptureStart();
    this.potAnim = {
      enemy,
      elapsed: 0,
      duration: 1.35,
      success
    };

    const steps = 22;
    for (let i = 1; i <= steps; i++) {
      await this._wait(55);
      const p = i / steps;
      enemy.absorbProgress = success ? p : Math.sin(p * Math.PI) * 0.45;
    }

    this.potAnim = null;
    ally.actionPose = 'idle';
    this.dimAlpha = 0;

    if (success) {
      enemy.alive = false;
      enemy.captured = true;
      enemy.hp = 0;
      enemy.absorbProgress = 1;
      this.audio.playCaptureSuccess();
      this.state.capturedDemons.push({
        uid: `cap_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        templateId: enemy.templateId,
        name: enemy.name,
        rank: enemy.rank,
        element: enemy.element
      });
      this._setBanner(`收妖成功！「${enemy.name}」已化作墨煙收入煉妖壺名冊！`);
      this._spawnFloatingTextForEnemy(enemy, '收服成功！', '#B83B2E');
    } else {
      enemy.absorbProgress = 0;
      this.audio.playHit();
      this._setBanner(`${enemy.name} 妖力尚盛掙脫壺口！（血量低於 50% 收妖率大增）`);
      this._spawnFloatingTextForEnemy(enemy, '收妖失敗', '#7A583B');
    }

    await this._wait(520);
    this._finishActionTurn();
  }

  async _executeItem(ally, itemId) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;
    ally.actionPose = 'cast';
    this.state.inventory[itemId] = Math.max(0, (this.state.inventory[itemId] || 0) - 1);
    const meta = ITEM_CATALOG[itemId];
    this.audio.playHeal();

    if (meta.type === 'heal_hp') {
      const target = this.allies
        .filter((a) => a.hp > 0)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || ally;
      target.hp = Math.min(target.maxHp, target.hp + meta.amount);
      const tPos = this._getAllyPos(target.slotIdx);
      this._spawnLotusPetals(tPos.x, tPos.y - 24, 10);
      this._spawnFloatingTextForAlly(target, `+${meta.amount}`, '#2F7A5D');
      this._setBanner(`${ally.name} 使用「${meta.name}」，${target.name} 回復 ${meta.amount} 體力！`);
    } else if (meta.type === 'heal_mp') {
      ally.mp = Math.min(ally.maxMp, ally.mp + meta.amount);
      this._spawnFloatingTextForAlly(ally, `+${meta.amount}靈`, '#3B6E68');
      this._setBanner(`${ally.name} 服下「${meta.name}」，回復 ${meta.amount} 靈力！`);
    } else if (meta.type === 'heal_party_full') {
      for (const m of this.allies) {
        m.hp = m.maxHp;
        m.mp = m.maxMp;
        const mPos = this._getAllyPos(m.slotIdx);
        this._spawnLotusPetals(mPos.x, mPos.y - 24, 10);
        this._spawnFloatingTextForAlly(m, '全滿', '#B68C3E');
      }
      this._setBanner(`${ally.name} 啟用「太極靈丹」，全隊氣血靈力瞬間圓滿！`);
    }

    this._renderPartyBar();
    await this._wait(480);
    ally.actionPose = 'idle';
    this._finishActionTurn();
  }

  /**
   * 妖怪猛撲動態：伏身蓄力 → 疾撲至目標前 → 爪影／竹杖重擊＋主角受擊後仰 → 跳回陣位
   */
  async _runEnemyTurn(enemy) {
    this.phase = 'anim';
    const livingAllies = this.allies.filter((a) => a.hp > 0);
    if (livingAllies.length === 0) return;
    const target = livingAllies[Math.floor(Math.random() * livingAllies.length)];

    const ePos = this._getEnemyPos(enemy.slotIdx);
    const tPos = this._getAllyPos(target.slotIdx);
    const lungeDX = (tPos.x - 90) - ePos.x;
    const lungeDY = tPos.y - ePos.y;

    this._setBanner(`${enemy.name} 妖氣翻湧，疾撲向 ${target.name}！`);
    enemy.actionPose = 'windup';
    this._setCamera(1.18, 0.34, 0.56, 0.014);
    await this._tweenUnit(enemy, -20, 0, 120);

    enemy.actionPose = 'lunge';
    this._setCamera(1.24, 0.64, 0.55, -0.018);
    await this._tweenUnit(enemy, lungeDX, lungeDY, 200);

    const raw = enemy.atk * (0.9 + Math.random() * 0.24) - target.def * 0.4;
    const dmg = Math.max(5, Math.round(target.defending ? raw * 0.5 : raw));
    target.hp = Math.max(0, target.hp - dmg);
    target.limit = Math.min(100, target.limit + 28);
    target.hitFlash = 1;
    target.actionPose = target.defending ? 'defend' : 'hurt';

    this.audio.playHit();
    this.hitStopTimer = 0.05;
    this.triggerShake(7, 0.22);
    this._spawnBrushSlash(tPos.x, tPos.y - 40, '#B83B2E', '#1F2428', 1.05, 0.5);
    this._spawnImpactBurst(tPos.x, tPos.y - 38, target.defending ? '#3B6E68' : '#B83B2E', 10);
    this._spawnFloatingTextForAlly(target, target.defending ? `格擋 -${dmg}` : `-${dmg}`, '#B83B2E');
    this._renderPartyBar();

    await this._tweenUnit(target, 18, 0, 85);
    await this._wait(80);
    await this._tweenUnit(target, 0, 0, 130);
    target.actionPose = target.defending ? 'defend' : 'idle';

    enemy.actionPose = 'idle';
    await this._tweenUnit(enemy, 0, 0, 200);
    this._finishActionTurn();
  }

  _damageEnemy(enemy, dmg, color) {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 1;
    this._spawnFloatingTextForEnemy(enemy, `-${dmg}`, color);
    if (enemy.hp <= 0) {
      enemy.alive = false;
    }
  }

  _finishActionTurn() {
    this.activeAllyIndex = -1;
    this._resetCamera();
    this._renderPartyBar();

    const anyEnemyAlive = this.enemies.some((e) => e.alive);
    const anyAllyAlive = this.allies.some((a) => a.hp > 0);

    if (!anyEnemyAlive) {
      this._handleVictory();
      return;
    }
    if (!anyAllyAlive) {
      this._handleDefeat();
      return;
    }
    this.phase = 'atb';
  }

  _handleVictory() {
    this.phase = 'ended';
    let totalExp = 0;
    let totalSilver = 0;
    const capturedNames = [];
    for (const e of this.enemies) {
      totalExp += e.exp;
      totalSilver += e.silver;
      if (e.captured) capturedNames.push(e.name);
    }

    this.state.silver += totalSilver;
    const levelUps = [];
    for (const p of this.state.party) {
      p.exp += totalExp;
      while (p.exp >= p.nextExp) {
        p.exp -= p.nextExp;
        p.level++;
        p.nextExp = Math.round(p.nextExp * 1.35);
        p.maxHp += 18;
        p.maxMp += 8;
        p.atk += 4;
        p.def += 2;
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        levelUps.push(`${p.name} 升至 Lv.${p.level}`);
      }
    }

    this.audio.playTreasure();
    const lines = [
      `獲得經驗值 +${totalExp}、銀兩 +${totalSilver} 兩`,
      capturedNames.length ? `煉妖壺收服：${capturedNames.join('、')}` : '提示：敵妖血量低於 50% 時「收妖」成功率大幅提升！'
    ];
    if (levelUps.length) {
      lines.push(`境界精進：${levelUps.join('、')}`);
    }

    this._lastOutcome = { won: true, totalExp, totalSilver, capturedNames };
    this.els.resultTitle.textContent = '降妖功成';
    this.els.resultDesc.textContent = lines.join('\n');
    this.els.resultCard.hidden = false;
  }

  _handleDefeat() {
    this.phase = 'ended';
    for (const a of this.allies) {
      a.hp = Math.round(a.maxHp * 0.6);
      a.mp = Math.round(a.maxMp * 0.6);
    }
    this._lastOutcome = { won: false };
    this.els.resultTitle.textContent = '暫退青嵐';
    this.els.resultDesc.textContent = '眾人略顯力竭，沈清霜御劍掩護撤回青嵐村。可先找藥鋪柳婆婆免費調養氣血！';
    this.els.resultCard.hidden = false;
  }

  triggerShake(mag, dur) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.stage25d?.triggerBattleShake(mag, dur);
  }

  _spawnBrushSlash(x, y, coreColor, edgeColor, scale = 1, angle = -0.6) {
    this.fxSlashes.push({
      x,
      y,
      coreColor,
      edgeColor,
      scale,
      angle,
      life: 0.42,
      maxLife: 0.42
    });
  }

  _spawnImpactBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 145;
      this.fxParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        gravity: 220,
        size: 2.4 + Math.random() * 4.2,
        color,
        shape: 'ink',
        life: 0.48 + Math.random() * 0.18,
        maxLife: 0.66
      });
    }
  }

  _spawnLotusPetals(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.fxParticles.push({
        x: x + Math.cos(a) * 18,
        y: y + Math.sin(a) * 10,
        vx: Math.cos(a) * 28,
        vy: -48 - Math.random() * 42,
        gravity: -15,
        size: 4.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#5D9C89' : '#E398A2',
        shape: 'petal',
        life: 0.78 + Math.random() * 0.2,
        maxLife: 0.98
      });
    }
  }

  _spawnFloatingTextForEnemy(enemy, text, color) {
    const pos = this._getEnemyPos(enemy.slotIdx);
    this.fxTexts.push({ x: pos.x, y: pos.y - 98, text, color, life: 0.98, maxLife: 0.98 });
  }

  _spawnFloatingTextForAlly(ally, text, color) {
    const pos = this._getAllyPos(ally.slotIdx);
    this.fxTexts.push({ x: pos.x, y: pos.y - 78, text, color, life: 0.98, maxLife: 0.98 });
  }

  _tweenUnit(unit, targetX, targetY, ms, spawnGhosts = false) {
    return new Promise((resolve) => {
      const startX = unit.offsetX;
      const startY = unit.offsetY;
      const t0 = performance.now();
      let ghostStep = 0;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        // 緩入緩出彈性曲線
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        unit.offsetX = startX + (targetX - startX) * ease;
        unit.offsetY = startY + (targetY - startY) * ease;

        if (spawnGhosts && unit.id && p > ghostStep * 0.25 && p < 0.92) {
          ghostStep++;
          const base = this._getAllyPos(unit.slotIdx);
          this.afterimages.push({
            id: unit.id,
            x: base.x + unit.offsetX,
            y: base.y + unit.offsetY,
            life: 0.22,
            maxLife: 0.22
          });
        }

        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  _renderPartyBar() {
    this.els.partyBar.innerHTML = this.allies
      .map((a, idx) => {
        const hpPct = Math.round((a.hp / a.maxHp) * 100);
        const mpPct = Math.round((a.mp / a.maxMp) * 100);
        const atbPct = Math.round(a.atb);
        const limitPct = Math.round(a.limit);
        const isActive = idx === this.activeAllyIndex;
        const limitReady = a.limit >= 100;
        return `
          <div class="bp-card ${isActive ? 'active-turn' : ''} ${limitReady ? 'limit-ready' : ''} ${a.hp <= 0 ? 'ko' : ''}" data-ally-idx="${idx}">
            <img class="bp-avatar" src="${getPortraitDataUrl(a.id, 64)}" alt="${a.name}" />
            <div class="bp-stats">
              <div class="bp-name-row">
                <span>${a.name}</span>
                <span style="color:${limitReady ? '#B83B2E' : '#7A583B'};font-size:10.5px;">${limitReady ? '極限就緒' : `Lv.${a.ref.level}`}</span>
              </div>
              <div class="bp-bar-row">
                <span>體</span>
                <div class="bp-track"><div class="bp-fill-hp" style="width:${hpPct}%"></div></div>
                <span>${a.hp}</span>
              </div>
              <div class="bp-bar-row">
                <span>靈</span>
                <div class="bp-track"><div class="bp-fill-mp" style="width:${mpPct}%"></div></div>
                <span>${a.mp}</span>
              </div>
              <div class="bp-bar-row">
                <span>行</span>
                <div class="bp-track"><div class="bp-fill-atb" data-atb-idx="${idx}" style="width:${atbPct}%"></div></div>
                <span>極</span>
                <div class="bp-track"><div class="bp-fill-limit" data-limit-idx="${idx}" style="width:${limitPct}%"></div></div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  _updatePartyBarMeters() {
    this.allies.forEach((a, idx) => {
      const bar = this.els.partyBar.querySelector(`[data-atb-idx="${idx}"]`);
      if (bar) bar.style.width = `${Math.round(a.atb)}%`;
      const lBar = this.els.partyBar.querySelector(`[data-limit-idx="${idx}"]`);
      if (lBar) lBar.style.width = `${Math.round(a.limit)}%`;
    });
  }

  /**
   * 繪製左敵右我手繪水墨戰鬥舞台與三大術法特效
   */
  render(ctx, w, h, dt = 0.016) {
    if (!this.active) return;

    // 2.5D 模式：底層由 Three.js 渲染 3D 石板竹林空地＋弧形山水＋立體竹叢＋直立 3D 敵我＋FF7 環繞運鏡
    if (this.stage25d?.enabled) {
      if (!this.cutscene.isActive()) {
        this.stage25d.updateAndRenderBattle(dt, this.time, this);

        // 透明 2D 覆蓋層：繪製對齊 3D 妖怪頭頂的血條、術法斬痕、落劍、粒子、收妖壺與浮動傷害書法字
        ctx.save();
        if (this.dimAlpha > 0.01) {
          ctx.fillStyle = `rgba(24, 28, 30, ${this.dimAlpha.toFixed(2)})`;
          ctx.fillRect(0, 0, w, h);
        }

        for (const e of this.enemies) {
          if (!e.alive) continue;
          const b = this.stage25d.getBattleEnemyBase3D(e.slotIdx);
          const pt = this.stage25d.projectBattlePoint(b.x + e.offsetX / 80, 3.65, b.z + e.offsetY / 60);
          this._drawEnemyBar(ctx, e, pt.sx, pt.sy);
        }

        for (const r of this.fxRings) {
          const p = 1 - r.life / r.maxLife;
          ctx.save();
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = (1 - p) * 0.8;
          ctx.lineWidth = 3 * (1 - p) + 1;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, 12 + r.maxR * p, (12 + r.maxR * p) * 0.36, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        this._drawFallingFrostSwords(ctx);

        for (const s of this.fxSlashes) {
          const p = s.life / s.maxLife;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.angle);
          ctx.scale(s.scale, s.scale);
          ctx.globalAlpha = Math.min(1, p * 1.35);
          ctx.strokeStyle = s.edgeColor;
          ctx.lineWidth = 14 * p;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-64, 18);
          ctx.quadraticCurveTo(0, -28, 66, 12);
          ctx.stroke();
          ctx.strokeStyle = s.coreColor;
          ctx.lineWidth = 6 * p;
          ctx.beginPath();
          ctx.moveTo(-58, 16);
          ctx.quadraticCurveTo(0, -24, 62, 10);
          ctx.stroke();
          ctx.strokeStyle = '#F8F2E4';
          ctx.lineWidth = 2.2 * p;
          ctx.beginPath();
          ctx.moveTo(-48, 13);
          ctx.quadraticCurveTo(0, -20, 50, 8);
          ctx.stroke();
          ctx.restore();
        }

        for (const pt of this.fxParticles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          if (pt.shape === 'petal') {
            ctx.translate(pt.x, pt.y);
            ctx.rotate(this.time * 4 + pt.x * 0.05);
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (this.potAnim) {
          this._drawCapturePotFX(ctx, w, h);
        }

        for (const t of this.fxTexts) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.45);
          ctx.font = '700 24px "Ma Shan Zheng", "Noto Serif TC", serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#F4ECD8';
          ctx.lineWidth = 4.5;
          ctx.strokeText(t.text, t.x, t.y);
          ctx.fillStyle = t.color;
          ctx.fillText(t.text, t.x, t.y);
          ctx.restore();
        }

        ctx.restore();
      }

      if (this.cutscene.isActive()) {
        this.cutscene.render(ctx, w, h);
      }
      return;
    }

    // 2D 降級渲染路徑（若瀏覽器不支援 WebGL 時自動啟用）
    ctx.save();

    // FF7 風格動態戰鬥運鏡（平滑拉近特寫、微幅傾斜、震動）
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
    }
    ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
    if (Math.abs(this.camTilt) > 0.0005) ctx.rotate(this.camTilt);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-w * this.camX, -h * this.camY);

    // 1. 手繪幽篁竹林水墨底圖（擴大 1.34 倍邊界以確保動態運鏡＋震動絕不露黑邊）
    if (this.bgImage) {
      const imgAspect = this.bgImage.naturalWidth / Math.max(1, this.bgImage.naturalHeight);
      const viewAspect = w / Math.max(1, h);
      let dw = w * 1.34;
      let dh = h * 1.34;
      if (viewAspect > imgAspect) {
        dh = dw / imgAspect;
      } else {
        dw = dh * imgAspect;
      }
      const dx = (w - dw) * 0.5;
      const dy = (h - dh) * 0.5;
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);
    } else {
      const bgGrad = ctx.createLinearGradient(0, -h * 0.3, 0, h * 1.3);
      bgGrad.addColorStop(0, '#E9DFC7');
      bgGrad.addColorStop(1, '#D9CEB4');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-w * 0.4, -h * 0.4, w * 1.8, h * 1.8);
    }

    // 施法戲劇性聚光微暗幕
    if (this.dimAlpha > 0.01) {
      ctx.fillStyle = `rgba(24, 28, 30, ${this.dimAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 地面術法層（沈清霜寒霜八卦法陣 / 林小桃盛開水墨青蓮 / 衝擊靈環）
    if (this.fxFrostArray) this._drawFrostBaguaArray(ctx, this.fxFrostArray);
    if (this.fxLotus) this._drawBloomingLotus(ctx, this.fxLotus);
    for (const r of this.fxRings) {
      const p = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - p) * 0.78;
      ctx.lineWidth = 3 * (1 - p) + 1;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 12 + r.maxR * p, (12 + r.maxR * p) * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 突進水墨殘影
    for (const g of this.afterimages) {
      const a = (g.life / g.maxLife) * 0.42;
      drawChibiSprite(ctx, g.id, g.x, g.y, {
        dir: 'left',
        facingX: -1,
        instantFacing: true,
        actionPose: 'dash',
        scale: 1.06,
        alpha: a
      });
    }

    // 4. 所有參戰角色與妖怪依腳底 Y 座標由小到大排序繪製
    const combatants = [];
    for (const e of this.enemies) {
      if (!e.alive && e.absorbProgress <= 0) continue;
      if (!e.alive && !this.potAnim) continue;
      const base = this._getEnemyPos(e.slotIdx, w, h);
      const ex = base.x + e.offsetX;
      const ey = base.y + e.offsetY;
      combatants.push({
        y: ey,
        draw: () => {
          drawDemonSprite(ctx, e.templateId, ex, ey, this.time, {
            scale: 1.05,
            hitFlash: e.hitFlash,
            absorbProgress: e.absorbProgress,
            actionPose: e.actionPose
          });
          if (e.alive) this._drawEnemyBar(ctx, e, ex, ey - 116);
        }
      });
    }

    for (const a of this.allies) {
      const base = this._getAllyPos(a.slotIdx, w, h);
      const ax = base.x + a.offsetX;
      const ay = base.y + a.offsetY;
      combatants.push({
        y: ay,
        draw: () => {
          ctx.save();
          if (a.hp <= 0) ctx.globalAlpha = 0.38;
          drawChibiSprite(ctx, a.id, ax, ay, {
            dir: 'left',
            facingX: -1,
            instantFacing: true,
            walkPhase: this.time * (a.actionPose === 'dash' ? 1.2 : 1.0),
            isMoving: a.actionPose === 'dash',
            actionPose: a.actionPose,
            hitFlash: a.hitFlash,
            scale: 1.08
          });
          if (a.defending) {
            ctx.strokeStyle = 'rgba(59, 110, 104, 0.78)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.ellipse(ax, ay - 38, 28, 36, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }
      });
    }

    combatants.sort((u, v) => u.y - v.y);
    for (const c of combatants) c.draw();

    // 5. 沈清霜「寒霜劍陣」凌空冰墨飛劍雨
    this._drawFallingFrostSwords(ctx);

    // 6. 書法筆觸水墨劍氣斬痕
    for (const s of this.fxSlashes) {
      const p = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.scale(s.scale, s.scale);
      ctx.globalAlpha = Math.min(1, p * 1.35);

      // 外層墨氣暈染月牙
      ctx.strokeStyle = s.edgeColor;
      ctx.lineWidth = 14 * p;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-64, 18);
      ctx.quadraticCurveTo(0, -28, 66, 12);
      ctx.stroke();

      // 內層鋒利宣紙白刃／濃墨主筆
      ctx.strokeStyle = s.coreColor;
      ctx.lineWidth = 6 * p;
      ctx.beginPath();
      ctx.moveTo(-58, 16);
      ctx.quadraticCurveTo(0, -24, 62, 10);
      ctx.stroke();

      ctx.strokeStyle = '#F8F2E4';
      ctx.lineWidth = 2.2 * p;
      ctx.beginPath();
      ctx.moveTo(-48, 13);
      ctx.quadraticCurveTo(0, -20, 50, 8);
      ctx.stroke();
      ctx.restore();
    }

    // 7. 飛濺墨點與青蓮花瓣粒子
    for (const pt of this.fxParticles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'petal') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(this.time * 4 + pt.x * 0.05);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. 旋轉「煉妖壺」收妖特效
    if (this.potAnim) {
      this._drawCapturePotFX(ctx, w, h);
    }

    // 9. 飄落竹葉
    ctx.fillStyle = 'rgba(59, 110, 104, 0.55)';
    for (const lf of this.leaves) {
      ctx.save();
      ctx.translate(lf.x * w, lf.y * h);
      ctx.rotate(lf.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. 浮動傷害／回復書法數字
    for (const t of this.fxTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.45);
      ctx.font = '700 24px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#F4ECD8';
      ctx.lineWidth = 4.5;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    ctx.restore();

    // 11. FF7 風格全螢幕召喚獸過場動畫／極限技斜切特寫（置於最上層，不受戰場微震影響）
    if (this.cutscene.isActive()) {
      this.cutscene.render(ctx, w, h);
    }
  }

  _drawFrostBaguaArray(ctx, fx) {
    const p = Math.min(1, fx.elapsed / fx.duration);
    const fade = p < 0.2 ? p / 0.2 : p > 0.78 ? (1 - p) / 0.22 : 1;
    const r = 135 * (0.45 + Math.min(1, p * 2.5) * 0.55);

    ctx.save();
    ctx.translate(fx.x, fx.y);
    ctx.scale(1, 0.42); // 透視平鋪於地面
    ctx.rotate(fx.elapsed * 2.2);
    ctx.globalAlpha = Math.max(0, fade * 0.85);

    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
    grad.addColorStop(0, 'rgba(130, 186, 206, 0.42)');
    grad.addColorStop(1, 'rgba(59, 110, 104, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3B6F85';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();

    // 八角劍陣幾何紋
    ctx.strokeStyle = '#244A5C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2;
      const a2 = ((i + 3) / 8) * Math.PI * 2;
      ctx.moveTo(Math.cos(a1) * r * 0.74, Math.sin(a1) * r * 0.74);
      ctx.lineTo(Math.cos(a2) * r * 0.74, Math.sin(a2) * r * 0.74);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawFallingFrostSwords(ctx) {
    for (const sw of this.fxSwords) {
      if (sw.delay > 0) continue;
      const t = Math.min(1, sw.progress);
      const fade = sw.progress > 1 ? Math.max(0, 1 - (sw.progress - 1) / 0.32) : 1;
      const x = sw.sx + (sw.tx - sw.sx) * t;
      const y = sw.sy + (sw.ty - sw.sy) * t;
      const ang = Math.atan2(sw.ty - sw.sy, sw.tx - sw.sx);

      ctx.save();
      ctx.globalAlpha = fade;
      // 劍氣拖尾
      ctx.strokeStyle = 'rgba(106, 165, 190, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * 44, y - Math.sin(ang) * 44);
      ctx.lineTo(x, y);
      ctx.stroke();

      // 寒霜水墨劍身
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = '#F2FAFC';
      ctx.strokeStyle = '#2C5E73';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-14, -4.5);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-14, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#7A583B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.lineTo(-14, 7);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawBloomingLotus(ctx, fx) {
    const p = Math.min(1, fx.elapsed / fx.duration);
    const bloom = Math.min(1, p * 2.2);
    const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
    const r = 112 * bloom;

    ctx.save();
    ctx.translate(fx.x, fx.y);
    ctx.scale(1, 0.45);
    ctx.rotate(fx.elapsed * 0.65);
    ctx.globalAlpha = Math.max(0, fade * 0.85);

    // 外層 8 片水墨青蓮瓣
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(109, 155, 143, 0.65)' : 'rgba(227, 152, 162, 0.55)';
      ctx.strokeStyle = '#3B6E68';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.28, r, 0);
      ctx.quadraticCurveTo(r * 0.45, r * 0.28, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 內心金蓮蕊
    ctx.fillStyle = 'rgba(244, 236, 216, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawEnemyBar(ctx, enemy, x, y) {
    const bw = 92;
    const bh = 7;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.save();
    ctx.font = '700 12px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(244, 236, 216, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(enemy.name, x, y - 6);
    ctx.fillStyle = '#1F2428';
    ctx.fillText(enemy.name, x, y - 6);

    ctx.fillStyle = 'rgba(244, 236, 216, 0.92)';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1.4;
    ctx.fillRect(x - bw * 0.5, y, bw, bh);
    ctx.fillStyle = ratio < 0.5 ? '#B83B2E' : '#3B6E68';
    ctx.fillRect(x - bw * 0.5, y, bw * ratio, bh);
    ctx.strokeRect(x - bw * 0.5, y, bw, bh);

    if (ratio < 0.5) {
      ctx.fillStyle = '#B83B2E';
      ctx.font = '700 10.5px "Noto Serif TC", serif';
      ctx.fillText('可收妖', x, y + 18);
    }
    ctx.restore();
  }

  _drawCapturePotFX(ctx, w, h) {
    const cx = w * 0.48;
    const cy = h * 0.44;
    const ePos = this._getEnemyPos(this.potAnim.enemy.slotIdx, w, h);

    ctx.save();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 4.8);
    ctx.strokeStyle = 'rgba(184, 59, 46, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 吸入黑煙漩渦流線
    for (let i = 0; i < 6; i++) {
      const wave = Math.sin(this.time * 9 + i * 1.1) * 28;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(31, 36, 40, 0.72)' : 'rgba(59, 110, 104, 0.62)';
      ctx.lineWidth = 4.2 - i * 0.45;
      ctx.beginPath();
      ctx.moveTo(ePos.x, ePos.y - 46);
      ctx.quadraticCurveTo((ePos.x + cx) * 0.5, (ePos.y + cy) * 0.5 + wave, cx, cy - 18);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(this.time * 13) * 0.16);
    ctx.fillStyle = '#5A3F29';
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7A583B';
    ctx.fillRect(-10, -24, 20, 16);
    ctx.strokeRect(-10, -24, 20, 16);
    ctx.fillStyle = '#B83B2E';
    ctx.beginPath();
    ctx.ellipse(0, -24, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 15px "Ma Shan Zheng", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('煉', 0, 10);
    ctx.restore();

    ctx.restore();
  }
}
