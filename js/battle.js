/**
 * battle.js — 經典左敵右我《天之痕》風格 ATB 半即時水墨戰鬥與旋轉煉妖壺收妖系統
 */

import {
  CHAR_STYLES,
  DEMON_TEMPLATES,
  ITEM_CATALOG,
  drawChibiSprite,
  drawDemonSprite,
  getPortraitDataUrl
} from './entities.js';

export class InkBattleSystem {
  constructor({ state, audio, hudEls, onBattleEnd }) {
    this.state = state;
    this.audio = audio;
    this.els = hudEls;
    this.onBattleEnd = onBattleEnd;

    this.active = false;
    this.phase = 'idle'; // 'atb' | 'command' | 'anim' | 'ended'
    this.time = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.allies = [];
    this.enemies = [];
    this.activeAllyIndex = -1;

    this.fxSlashes = [];
    this.fxParticles = [];
    this.fxTexts = [];
    this.potAnim = null; // 旋轉煉妖壺收妖演出物件

    this.leaves = [];
    for (let i = 0; i < 18; i++) {
      this.leaves.push({
        x: Math.random(),
        y: Math.random(),
        vx: -0.04 - Math.random() * 0.04,
        vy: 0.03 + Math.random() * 0.03,
        rot: Math.random() * Math.PI * 2
      });
    }

    this._bindCommandButtons();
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
  }

  startBattle() {
    this.active = true;
    this.phase = 'atb';
    this.time = 0;
    this.activeAllyIndex = -1;
    this.fxSlashes = [];
    this.fxParticles = [];
    this.fxTexts = [];
    this.potAnim = null;

    // 護駕靈獸加成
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
      atb: 25 + idx * 18,
      defending: false,
      offsetX: 0,
      hitFlash: 0,
      slotIdx: idx
    }));

    // 每次固定出現 1~2 隻經典妖怪（預設同時出墨影狐妖＋竹林山魈，體驗最完整）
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
        atb: 12 + idx * 15,
        alive: true,
        captured: false,
        offsetX: 0,
        hitFlash: 0,
        absorbProgress: 0,
        slotIdx: idx
      };
    });

    this.els.hud.hidden = false;
    this.els.cmdPanel.hidden = true;
    this.els.subPanel.hidden = true;
    this.els.resultCard.hidden = true;
    this.els.skillBanner.hidden = true;
    this._setBanner('幽篁竹林妖氣襲來！墨影狐妖與竹林山魈現身！');
    this._renderPartyBar();
    this.audio.startAmbient('battle');
  }

  endBattle() {
    // 同步血靈回主存檔（若戰敗則留 1 點由村莊恢復）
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

  _setBanner(text) {
    this.els.bannerMsg.textContent = text;
  }

  _getAllyPos(idx, w, h) {
    return {
      x: w * (0.72 + idx * 0.055),
      y: h * (0.37 + idx * 0.145)
    };
  }

  _getEnemyPos(idx, w, h) {
    return {
      x: w * (0.24 - idx * 0.065),
      y: h * (0.40 + idx * 0.27)
    };
  }

  update(dt, w, h) {
    if (!this.active) return;
    this.time += dt;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    for (const lf of this.leaves) {
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.rot += dt * 1.6;
      if (lf.x < -0.05) lf.x = 1.05;
      if (lf.y > 1.05) lf.y = -0.05;
    }

    for (const a of this.allies) {
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 3);
    }
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 3);
    }

    this.fxSlashes = this.fxSlashes.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });
    this.fxParticles = this.fxParticles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.life > 0;
    });
    this.fxTexts = this.fxTexts.filter((t) => {
      t.life -= dt;
      t.y -= 28 * dt;
      return t.life > 0;
    });

    if (this.potAnim) {
      this.potAnim.elapsed += dt;
    }

    // 僅在 ATB 推進階段累計行動條
    if (this.phase === 'atb') {
      // 先檢查我方是否有滿條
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
      // 檢查敵方滿條
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive) continue;
        e.atb = Math.min(100, e.atb + e.speed * dt * 0.85);
        if (e.atb >= 100) {
          e.atb = 0;
          this._runEnemyTurn(e, w, h);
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
    const style = CHAR_STYLES[ally.id];

    this.els.cmdSeal.textContent = style.seal;
    this.els.cmdActorName.textContent = `${ally.name} 行動（奇術：${style.skill.name} ${style.skill.mp}靈）`;
    this.els.subPanel.hidden = true;
    this.els.subPanel.innerHTML = '';
    this.els.cmdPanel.hidden = false;
    this._setBanner(`輪到 ${ally.name} 出手，請下達水墨指令！`);
    this._renderPartyBar();
  }

  _handleCommandClick(cmd) {
    const ally = this.allies[this.activeAllyIndex];
    if (!ally) return;
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    if (aliveEnemies.length === 0) return;

    if (cmd === 'defend') {
      ally.defending = true;
      ally.mp = Math.min(ally.maxMp, ally.mp + 8);
      ally.atb = 0;
      this.els.cmdPanel.hidden = true;
      this._setBanner(`${ally.name} 凝神守禦，傷害減半並回復 8 點靈力！`);
      this.audio.playJadeChime(7);
      this.phase = 'atb';
      this.activeAllyIndex = -1;
      this._renderPartyBar();
      return;
    }

    if (cmd === 'attack') {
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

    if (cmd === 'capture') {
      this._showTargetSubpanel('發動「煉妖壺・收妖」— 選擇目標', aliveEnemies, (enemy) => {
        this._executeCapture(ally, enemy);
      }, true);
      return;
    }

    if (cmd === 'item') {
      this._showItemSubpanel(ally);
    }
  }

  _showTargetSubpanel(title, enemies, onPick, showCaptureRate = false) {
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
        onPick(e);
      });
      this.els.subPanel.appendChild(btn);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'sub-cancel-btn';
    cancel.textContent = '返回';
    cancel.addEventListener('click', () => {
      this.els.subPanel.hidden = true;
    });
    this.els.subPanel.appendChild(cancel);
    this.els.subPanel.hidden = false;
  }

  _showItemSubpanel(ally) {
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
    cancel.textContent = '返回';
    cancel.addEventListener('click', () => {
      this.els.subPanel.hidden = true;
    });
    this.els.subPanel.appendChild(cancel);
    this.els.subPanel.hidden = false;
  }

  async _executeAttack(ally, enemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;
    this._setBanner(`${ally.name} 踏步出劍，斬向 ${enemy.name}！`);

    // 往前滑步
    await this._tweenOffset(ally, -85, 160);
    this.audio.playSlash();

    const dmg = Math.max(10, Math.round(ally.atk * (0.92 + Math.random() * 0.22)));
    this._damageEnemy(enemy, dmg, '#1F2428');
    this._spawnSlashOnEnemy(enemy, '#1F2428');
    this.triggerShake(5, 0.18);

    await this._wait(220);
    await this._tweenOffset(ally, 0, 180);

    this._finishActionTurn();
  }

  async _executeSkill(ally, targetEnemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    const style = CHAR_STYLES[ally.id];
    const skill = style.skill;
    ally.mp = Math.max(0, ally.mp - skill.mp);
    ally.atb = 0;
    this._renderPartyBar();

    // 大字書法招式橫幅閃現
    this.els.skillName.textContent = skill.name;
    this.els.skillSub.textContent = `${ally.name}・水墨奇術`;
    this.els.skillBanner.hidden = false;
    this._setBanner(`${ally.name} 運起靈力，施展「${skill.name}」！`);

    if (skill.type === 'heal_all') {
      this.audio.playHeal();
    } else {
      this.audio.playSkill();
    }

    await this._tweenOffset(ally, -42, 200);
    await this._wait(520);
    this.els.skillBanner.hidden = true;

    if (skill.type === 'heal_all') {
      for (const member of this.allies) {
        if (member.hp <= 0) continue;
        const heal = Math.round(skill.power + Math.random() * 12);
        member.hp = Math.min(member.maxHp, member.hp + heal);
        this._spawnFloatingTextForAlly(member, `+${heal}`, '#3B6E68');
        this._spawnLotusParticlesForAlly(member);
      }
      this._setBanner(`青蓮盛放！我方全體回復大量體力！`);
    } else if (skill.type === 'damage_all') {
      this.triggerShake(9, 0.35);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const dmg = Math.round(ally.atk * skill.power * (0.95 + Math.random() * 0.16));
        this._damageEnemy(e, dmg, '#3B6E68');
        this._spawnSlashOnEnemy(e, '#46748A', true);
      }
    } else {
      this.triggerShake(8, 0.3);
      const dmg = Math.round(ally.atk * skill.power * (0.95 + Math.random() * 0.18));
      this._damageEnemy(targetEnemy, dmg, '#3B6E68');
      this._spawnSlashOnEnemy(targetEnemy, '#3B6E68', true);
    }

    await this._wait(340);
    await this._tweenOffset(ally, 0, 180);
    this._finishActionTurn();
  }

  async _executeCapture(ally, enemy) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;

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

    // 分段推進吸入動畫
    const steps = 22;
    for (let i = 1; i <= steps; i++) {
      await this._wait(55);
      const p = i / steps;
      if (success) {
        enemy.absorbProgress = p;
      } else {
        enemy.absorbProgress = Math.sin(p * Math.PI) * 0.45;
      }
    }

    this.potAnim = null;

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

    await this._wait(560);
    this._finishActionTurn();
  }

  async _executeItem(ally, itemId) {
    this.phase = 'anim';
    this.els.cmdPanel.hidden = true;
    ally.atb = 0;
    this.state.inventory[itemId] = Math.max(0, (this.state.inventory[itemId] || 0) - 1);
    const meta = ITEM_CATALOG[itemId];
    this.audio.playHeal();

    if (meta.type === 'heal_hp') {
      // 優先補血量比例最低的隊友
      const target = this.allies
        .filter((a) => a.hp > 0)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || ally;
      target.hp = Math.min(target.maxHp, target.hp + meta.amount);
      this._spawnFloatingTextForAlly(target, `+${meta.amount}`, '#3B6E68');
      this._setBanner(`${ally.name} 使用「${meta.name}」，${target.name} 回復 ${meta.amount} 體力！`);
    } else if (meta.type === 'heal_mp') {
      ally.mp = Math.min(ally.maxMp, ally.mp + meta.amount);
      this._spawnFloatingTextForAlly(ally, `+${meta.amount}靈`, '#3B6E68');
      this._setBanner(`${ally.name} 服下「${meta.name}」，回復 ${meta.amount} 靈力！`);
    } else if (meta.type === 'heal_party_full') {
      for (const m of this.allies) {
        m.hp = m.maxHp;
        m.mp = m.maxMp;
        this._spawnFloatingTextForAlly(m, '全滿', '#B68C3E');
      }
      this._setBanner(`${ally.name} 啟用「太極靈丹」，全隊氣血靈力瞬間圓滿！`);
    }

    this._renderPartyBar();
    await this._wait(480);
    this._finishActionTurn();
  }

  async _runEnemyTurn(enemy) {
    this.phase = 'anim';
    const livingAllies = this.allies.filter((a) => a.hp > 0);
    if (livingAllies.length === 0) return;
    const target = livingAllies[Math.floor(Math.random() * livingAllies.length)];

    this._setBanner(`${enemy.name} 捲起墨霧撲向 ${target.name}！`);
    await this._tweenOffset(enemy, 75, 160);

    const raw = enemy.atk * (0.9 + Math.random() * 0.25) - target.def * 0.4;
    const dmg = Math.max(5, Math.round(target.defending ? raw * 0.5 : raw));
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 1;
    this.audio.playHit();
    this.triggerShake(5, 0.2);
    this._spawnFloatingTextForAlly(target, `-${dmg}`, '#B83B2E');
    this._renderPartyBar();

    await this._wait(220);
    await this._tweenOffset(enemy, 0, 180);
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
  }

  _spawnSlashOnEnemy(enemy, color, big = false) {
    this.fxSlashes.push({
      enemySlot: enemy.slotIdx,
      color,
      big,
      life: big ? 0.55 : 0.36,
      maxLife: big ? 0.55 : 0.36
    });
    for (let i = 0; i < (big ? 16 : 8); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 95;
      this.fxParticles.push({
        kind: 'enemy',
        slot: enemy.slotIdx,
        x: 0,
        y: -24,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.48,
        maxLife: 0.48
      });
    }
  }

  _spawnLotusParticlesForAlly(ally) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.fxParticles.push({
        kind: 'ally',
        slot: ally.slotIdx,
        x: Math.cos(a) * 14,
        y: -20 + Math.sin(a) * 8,
        vx: Math.cos(a) * 26,
        vy: -36 - Math.random() * 25,
        size: 4,
        color: i % 2 === 0 ? '#6D9B8F' : '#E398A2',
        life: 0.65,
        maxLife: 0.65
      });
    }
  }

  _spawnFloatingTextForEnemy(enemy, text, color) {
    this.fxTexts.push({ kind: 'enemy', slot: enemy.slotIdx, y: -56, text, color, life: 0.95, maxLife: 0.95 });
  }

  _spawnFloatingTextForAlly(ally, text, color) {
    this.fxTexts.push({ kind: 'ally', slot: ally.slotIdx, y: -48, text, color, life: 0.95, maxLife: 0.95 });
  }

  _tweenOffset(unit, targetOffset, ms) {
    return new Promise((resolve) => {
      const start = unit.offsetX;
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        unit.offsetX = start + (targetOffset - start) * p;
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
        const isActive = idx === this.activeAllyIndex;
        return `
          <div class="bp-card ${isActive ? 'active-turn' : ''} ${a.hp <= 0 ? 'ko' : ''}" data-ally-idx="${idx}">
            <img class="bp-avatar" src="${getPortraitDataUrl(a.id, 64)}" alt="${a.name}" />
            <div class="bp-stats">
              <div class="bp-name-row">
                <span>${a.name}</span>
                <span style="color:#7A583B;font-size:11px;">Lv.${a.ref.level}</span>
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
    });
  }

  /**
   * 繪製左敵右我宣紙水墨戰鬥畫面
   */
  render(ctx, w, h) {
    if (!this.active) return;

    ctx.save();
    if (this.shakeTime > 0) {
      const dx = (Math.random() - 0.5) * this.shakeMag * 2;
      const dy = (Math.random() - 0.5) * this.shakeMag * 2;
      ctx.translate(dx, dy);
    }

    // 1. 宣紙青綠幽篁竹林背景
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#E9DFC7');
    bgGrad.addColorStop(0.45, '#F4ECD8');
    bgGrad.addColorStop(1, '#D9CEB4');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 遠山青綠潑墨
    ctx.fillStyle = 'rgba(109, 155, 143, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.42);
    ctx.quadraticCurveTo(w * 0.25, h * 0.16, w * 0.52, h * 0.36);
    ctx.quadraticCurveTo(w * 0.78, h * 0.14, w, h * 0.34);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 幽篁竹林遠近竹影
    const sway = Math.sin(this.time * 1.4) * 7;
    const bambooXs = [0.06, 0.12, 0.19, 0.36, 0.64, 0.85, 0.92, 0.97];
    bambooXs.forEach((rx, i) => {
      const bx = w * rx;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(59, 110, 104, 0.36)' : 'rgba(109, 155, 143, 0.28)';
      ctx.lineWidth = i % 2 === 0 ? 7 : 4.5;
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.88);
      ctx.quadraticCurveTo(bx + sway * 0.4, h * 0.45, bx + sway, 0);
      ctx.stroke();
    });

    // 戰場石青霧帶地面
    const groundGrad = ctx.createRadialGradient(w * 0.5, h * 0.56, 30, w * 0.5, h * 0.56, w * 0.46);
    groundGrad.addColorStop(0, 'rgba(109, 155, 143, 0.2)');
    groundGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, h * 0.24, w, h * 0.65);

    // 2. 左側水墨妖怪
    for (const e of this.enemies) {
      if (!e.alive && e.absorbProgress <= 0) continue;
      if (!e.alive && !this.potAnim) continue;
      const base = this._getEnemyPos(e.slotIdx, w, h);
      const ex = base.x + e.offsetX;
      const ey = base.y;
      drawDemonSprite(ctx, e.templateId, ex, ey, this.time, {
        scale: 1.15,
        hitFlash: e.hitFlash,
        absorbProgress: e.absorbProgress
      });

      // 敵妖血條與名牌
      if (e.alive) {
        this._drawEnemyBar(ctx, e, ex, ey - 72);
      }
    }

    // 3. 右側我方三人縱列站位（依腳底 y 由小到大排序）
    const sortedAllies = this.allies
      .map((a) => ({ a, pos: this._getAllyPos(a.slotIdx, w, h) }))
      .sort((u, v) => u.pos.y - v.pos.y);

    for (const { a, pos } of sortedAllies) {
      const ax = pos.x + a.offsetX;
      const ay = pos.y;
      ctx.save();
      if (a.hp <= 0) ctx.globalAlpha = 0.4;
      drawChibiSprite(ctx, a.id, ax, ay, {
        dir: 'left',
        facingX: -1,
        walkPhase: this.time * 1.1,
        isMoving: Math.abs(a.offsetX) > 4,
        scale: 1.08
      });
      if (a.defending) {
        ctx.strokeStyle = 'rgba(59, 110, 104, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ax, ay - 36, 30, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. 劍氣水墨斬痕與粒子特效
    for (const s of this.fxSlashes) {
      const p = s.life / s.maxLife;
      const pos = this._getEnemyPos(s.enemySlot, w, h);
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = p;
      ctx.lineWidth = (s.big ? 10 : 6) * p;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pos.x - 44, pos.y - 52);
      ctx.quadraticCurveTo(pos.x + 8, pos.y - 26, pos.x + 42, pos.y + 8);
      ctx.stroke();
      if (s.big) {
        ctx.strokeStyle = '#B83B2E';
        ctx.lineWidth = 4 * p;
        ctx.beginPath();
        ctx.moveTo(pos.x + 38, pos.y - 54);
        ctx.lineTo(pos.x - 36, pos.y + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const pt of this.fxParticles) {
      const origin =
        pt.kind === 'enemy'
          ? this._getEnemyPos(pt.slot, w, h)
          : this._getAllyPos(pt.slot, w, h);
      ctx.save();
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(origin.x + pt.x, origin.y + pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. 旋轉「煉妖壺」收妖特效
    if (this.potAnim) {
      this._drawCapturePotFX(ctx, w, h);
    }

    // 6. 飄落竹葉
    ctx.fillStyle = 'rgba(59, 110, 104, 0.52)';
    for (const lf of this.leaves) {
      ctx.save();
      ctx.translate(lf.x * w, lf.y * h);
      ctx.rotate(lf.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. 浮動傷害／治療／收妖字
    for (const t of this.fxTexts) {
      const origin =
        t.kind === 'enemy'
          ? this._getEnemyPos(t.slot, w, h)
          : this._getAllyPos(t.slot, w, h);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.font = '700 22px "Ma Shan Zheng", "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#F4ECD8';
      ctx.lineWidth = 4;
      ctx.strokeText(t.text, origin.x, origin.y + t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, origin.x, origin.y + t.y);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawEnemyBar(ctx, enemy, x, y) {
    const bw = 88;
    const bh = 7;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.save();
    ctx.font = '700 12px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1F2428';
    ctx.fillText(enemy.name, x, y - 6);

    ctx.fillStyle = 'rgba(244, 236, 216, 0.9)';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1.4;
    ctx.fillRect(x - bw * 0.5, y, bw, bh);
    ctx.fillStyle = ratio < 0.5 ? '#B83B2E' : '#3B6E68';
    ctx.fillRect(x - bw * 0.5, y, bw * ratio, bh);
    ctx.strokeRect(x - bw * 0.5, y, bw, bh);

    if (ratio < 0.5) {
      ctx.fillStyle = '#B83B2E';
      ctx.font = '700 10px "Noto Serif TC", serif';
      ctx.fillText('可收妖', x, y + 18);
    }
    ctx.restore();
  }

  _drawCapturePotFX(ctx, w, h) {
    const cx = w * 0.48;
    const cy = h * 0.44;
    const ePos = this._getEnemyPos(this.potAnim.enemy.slotIdx, w, h);

    ctx.save();
    // 旋轉水墨法輪
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 4.5);
    ctx.strokeStyle = 'rgba(184, 59, 46, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 黑煙吸入流線（從敵妖拉向壺口）
    for (let i = 0; i < 6; i++) {
      const wave = Math.sin(this.time * 8 + i * 1.1) * 26;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(31, 36, 40, 0.65)' : 'rgba(59, 110, 104, 0.55)';
      ctx.lineWidth = 4 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(ePos.x, ePos.y - 24);
      ctx.quadraticCurveTo((ePos.x + cx) * 0.5, (ePos.y + cy) * 0.5 + wave, cx, cy - 18);
      ctx.stroke();
    }

    // 古銅青釉煉妖壺本體（微幅旋晃）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(this.time * 12) * 0.14);
    ctx.fillStyle = '#5A3F29';
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 壺頸與壺口
    ctx.fillStyle = '#7A583B';
    ctx.fillRect(-10, -24, 20, 16);
    ctx.strokeRect(-10, -24, 20, 16);
    ctx.fillStyle = '#B83B2E';
    ctx.beginPath();
    ctx.ellipse(0, -24, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 壺身「煉」篆印
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 15px "Ma Shan Zheng", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('煉', 0, 10);
    ctx.restore();

    ctx.restore();
  }
}
