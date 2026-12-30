/**
 * ui.js — 宣紙古卷對話框、隊伍名錄與煉妖古壺（雙妖太極煉化）、直屏捲軸提示與浮動水墨通知
 */

import {
  CHAR_STYLES,
  ITEM_CATALOG,
  drawChibiPortrait,
  getPortraitDataUrl
} from './entities.js?v=20261230a';

const FUSION_GUARDIANS = [
  { name: '青鸞劍靈', bonus: '全隊攻擊 +4', desc: '由靈禽與水墨靈氣融煉而成的清雅護駕。' },
  { name: '墨玉玄狐', bonus: '全隊攻擊 +4', desc: '三尾墨狐淨化後化作的靈獸，隨侍左右。' },
  { name: '碧竹仙猿', bonus: '全隊攻擊 +4', desc: '山魈脫去戾氣，化為守護劍客的青竹靈猴。' }
];

export class InkUI {
  constructor({ state, audio, charManifest, onStateChange }) {
    this.state = state;
    this.audio = audio;
    this.charManifest = charManifest || { files: [] };
    this.onStateChange = onStateChange;

    this.portraitOverride = false;
    this.dialogueActive = false;
    this.dialogueQueue = [];
    this.dialogueIdx = 0;
    this.dialogueOnComplete = null;
    this.isTyping = false;
    this.fullText = '';
    this.typingPos = 0;
    this.typingTimer = null;

    // 煉妖壺選取與太極動畫狀態
    this.selectedDemonUids = [];
    this.taijiAngle = 0;
    this.taijiSpeed = 0.7;
    this.taijiFusing = false;
    this.taijiRaf = null;

    this.el = {
      viewport: document.getElementById('handheld-viewport'),
      locationName: document.getElementById('location-name'),
      hudSilver: document.getElementById('hud-silver'),
      hudPotCount: document.getElementById('hud-pot-count'),
      btnAudio: document.getElementById('btn-audio'),
      audioLabel: document.getElementById('audio-label'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      fullscreenLabel: document.getElementById('fullscreen-label'),
      toastLayer: document.getElementById('toast-layer'),

      portraitOverlay: document.getElementById('portrait-overlay'),
      btnPortraitOverride: document.getElementById('btn-portrait-override'),

      dlgBox: document.getElementById('dialogue-box'),
      dlgPortraitCanvas: document.getElementById('dlg-portrait-canvas'),
      dlgPortraitImg: document.getElementById('dlg-portrait-img'),
      dlgSpeaker: document.getElementById('dlg-speaker'),
      dlgHint: document.getElementById('dlg-hint'),
      dlgText: document.getElementById('dlg-text'),
      dlgChoices: document.getElementById('dlg-choices'),

      menuDialog: document.getElementById('menu-dialog'),
      tabBtnParty: document.getElementById('tab-btn-party'),
      tabBtnPot: document.getElementById('tab-btn-pot'),
      tabPanelParty: document.getElementById('tab-panel-party'),
      tabPanelPot: document.getElementById('tab-panel-pot'),
      partyCardsGrid: document.getElementById('party-cards-grid'),
      inventoryList: document.getElementById('inventory-list'),
      guardianList: document.getElementById('guardian-list'),
      demonRosterList: document.getElementById('demon-roster-list'),
      potSelectedHint: document.getElementById('pot-selected-hint'),
      potSlot1: document.getElementById('pot-slot-1'),
      potSlot2: document.getElementById('pot-slot-2'),
      btnPotFuse: document.getElementById('btn-pot-fuse'),
      potResultLog: document.getElementById('pot-result-log'),
      potTaijiCanvas: document.getElementById('pot-taiji-canvas')
    };

    this._installDialogLightDismissFallback();
    this._bindEvents();
    this.syncTopHud();
    this.checkOrientation();
  }

  /**
   * 遵循 Modern Web Guidance：針對不支援 <dialog closedby="any"> 的瀏覽器補上背景點擊關閉後備
   */
  _installDialogLightDismissFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const dlg = this.el.menuDialog;
    if (!dlg) return;
    const isOutside = (e) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let downOutside = false;
    dlg.addEventListener('pointerdown', (e) => { downOutside = isOutside(e); });
    dlg.addEventListener('pointerup', (e) => { if (downOutside && isOutside(e)) dlg.close(); });
  }

  _bindEvents() {
    // 直屏提示「仍要直屏預覽」
    this.el.btnPortraitOverride.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playJadeChime(7);
      this.portraitOverride = true;
      this.el.portraitOverlay.hidden = true;
      this.el.viewport.classList.add('portrait-preview');
      window.dispatchEvent(new Event('resize'));
    });

    window.addEventListener('resize', () => this.checkOrientation());
    window.addEventListener('orientationchange', () => setTimeout(() => this.checkOrientation(), 120));

    // 音效開關
    this.el.btnAudio.addEventListener('click', () => {
      const next = !this.audio.enabled;
      this.audio.setEnabled(next);
      if (next) {
        this.audio.unlock();
        this.audio.playJadeChime(8);
      }
      this.el.btnAudio.setAttribute('aria-pressed', String(next));
      this.el.audioLabel.textContent = next ? '音效開' : '靜音';
    });

    // 全螢幕切換
    this.el.btnFullscreen.addEventListener('click', async () => {
      this.audio.unlock();
      this.audio.playJadeChime(7);
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          this.el.fullscreenLabel.textContent = '退全屏';
        } else {
          await document.exitFullscreen();
          this.el.fullscreenLabel.textContent = '全螢幕';
        }
      } catch {
        this.showToast('此瀏覽器不支援自動全螢幕，可手動加至主畫面開啟');
      }
    });

    document.addEventListener('fullscreenchange', () => {
      this.el.fullscreenLabel.textContent = document.fullscreenElement ? '退全屏' : '全螢幕';
    });

    // 對話捲軸點擊推進
    this.el.dlgBox.addEventListener('click', (e) => {
      if (e.target.closest('.dlg-choice-btn')) return;
      this.advanceDialogue();
    });

    // 選單分頁切換
    const switchTab = (tab) => {
      this.audio.playJadeChime(6);
      const isParty = tab === 'party';
      this.el.tabBtnParty.classList.toggle('active', isParty);
      this.el.tabBtnPot.classList.toggle('active', !isParty);
      this.el.tabBtnParty.setAttribute('aria-selected', String(isParty));
      this.el.tabBtnPot.setAttribute('aria-selected', String(!isParty));
      this.el.tabPanelParty.hidden = !isParty;
      this.el.tabPanelPot.hidden = isParty;
      if (isParty) {
        this._renderPartyTab();
        this._stopTaijiLoop();
      } else {
        this._renderPotTab();
        this._startTaijiLoop();
      }
    };

    this.el.tabBtnParty.addEventListener('click', () => switchTab('party'));
    this.el.tabBtnPot.addEventListener('click', () => switchTab('pot'));

    this.el.menuDialog.addEventListener('close', () => {
      this._stopTaijiLoop();
      this.el.menuDialog.returnValue = '';
    });

    // 開壺雙妖煉化
    this.el.btnPotFuse.addEventListener('click', () => this._performFusion());
  }

  checkOrientation() {
    const isPortrait = window.innerHeight > window.innerWidth + 40;
    if (isPortrait && !this.portraitOverride) {
      this.el.portraitOverlay.hidden = false;
    } else {
      this.el.portraitOverlay.hidden = true;
    }
    if (!isPortrait) {
      this.el.viewport.classList.remove('portrait-preview');
    }
  }

  setLocationName(name) {
    this.el.locationName.textContent = name;
  }

  syncTopHud() {
    this.el.hudSilver.textContent = `銀兩 ${this.state.silver}`;
    this.el.hudPotCount.textContent = `收妖 ${this.state.capturedDemons.length}`;
  }

  showToast(text) {
    const el = document.createElement('div');
    el.className = 'ink-toast';
    el.textContent = text;
    this.el.toastLayer.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    }, 2400);
  }

  /* ==================== 宣紙古卷對話系統 ==================== */

  startDialogue(lines, onComplete = null) {
    if (!Array.isArray(lines) || lines.length === 0) return;
    this.dialogueActive = true;
    this.dialogueQueue = lines;
    this.dialogueIdx = 0;
    this.dialogueOnComplete = onComplete;
    this.el.dlgBox.hidden = false;
    this._renderDialogueLine();
  }

  isMenuOpen() {
    return this.el.menuDialog.open;
  }

  _renderDialogueLine() {
    const line = this.dialogueQueue[this.dialogueIdx];
    if (!line) {
      this.closeDialogue();
      return;
    }

    const speakerId = line.speaker || 'hero';
    const meta = CHAR_STYLES[speakerId];
    this.el.dlgSpeaker.textContent = line.speakerName || meta?.name || '旁白';
    this._renderPortrait(speakerId);

    this.el.dlgChoices.hidden = true;
    this.el.dlgChoices.innerHTML = '';

    this.fullText = line.text || '';
    this.typingPos = 0;
    this.isTyping = true;
    this.el.dlgText.textContent = '';
    this.el.dlgHint.textContent = '書寫中…';

    clearTimeout(this.typingTimer);
    const tick = () => {
      if (!this.isTyping) return;
      this.typingPos += 2;
      if (this.typingPos >= this.fullText.length) {
        this._finishTyping(line);
      } else {
        this.el.dlgText.textContent = this.fullText.slice(0, this.typingPos);
        this.typingTimer = setTimeout(tick, 22);
      }
    };
    this.typingTimer = setTimeout(tick, 14);
  }

  _finishTyping(line) {
    clearTimeout(this.typingTimer);
    this.isTyping = false;
    this.el.dlgText.textContent = this.fullText;

    if (Array.isArray(line.choices) && line.choices.length > 0) {
      this.el.dlgHint.textContent = '請擇一言回應';
      this.el.dlgChoices.innerHTML = '';
      line.choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dlg-choice-btn';
        btn.textContent = choice.text;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio.playJadeChime(8);
          if (typeof choice.onSelect === 'function') {
            choice.onSelect();
          }
          if (Array.isArray(choice.followUp) && choice.followUp.length > 0) {
            this.dialogueQueue = choice.followUp;
            this.dialogueIdx = 0;
            this._renderDialogueLine();
          } else {
            this.dialogueIdx++;
            this._renderDialogueLine();
          }
        });
        this.el.dlgChoices.appendChild(btn);
      });
      this.el.dlgChoices.hidden = false;
    } else {
      this.el.dlgHint.textContent = '點按畫面或 A 鍵繼續 ▾';
    }
  }

  advanceDialogue() {
    if (!this.dialogueActive) return;
    const line = this.dialogueQueue[this.dialogueIdx];
    if (!line) {
      this.closeDialogue();
      return;
    }
    if (this.isTyping) {
      this._finishTyping(line);
      return;
    }
    // 若正在顯示選項，等待玩家點擊選項
    if (!this.el.dlgChoices.hidden) return;

    this.audio.playJadeChime(6);
    this.dialogueIdx++;
    if (this.dialogueIdx >= this.dialogueQueue.length) {
      this.closeDialogue();
    } else {
      this._renderDialogueLine();
    }
  }

  closeDialogue() {
    clearTimeout(this.typingTimer);
    this.dialogueActive = false;
    this.isTyping = false;
    this.el.dlgBox.hidden = true;
    this.el.dlgChoices.hidden = true;
    const cb = this.dialogueOnComplete;
    this.dialogueOnComplete = null;
    if (typeof cb === 'function') cb();
  }

  /**
   * 優先檢查 ./assets/chars/{id}_normal.webp（透過 manifest 避免缺檔 404），無圖時繪製精緻水墨 Q 版特寫
   */
  _renderPortrait(charId) {
    const filename = `${charId}_normal.webp`;
    const available = Array.isArray(this.charManifest?.files) && this.charManifest.files.includes(filename);

    if (available) {
      this.el.dlgPortraitImg.src = `./assets/chars/${filename}`;
      this.el.dlgPortraitImg.alt = CHAR_STYLES[charId]?.name || charId;
      this.el.dlgPortraitImg.hidden = false;
      this.el.dlgPortraitCanvas.hidden = true;
      this.el.dlgPortraitImg.onerror = () => {
        this.el.dlgPortraitImg.hidden = true;
        this.el.dlgPortraitCanvas.hidden = false;
        drawChibiPortrait(this.el.dlgPortraitCanvas.getContext('2d'), charId, 96);
      };
    } else {
      this.el.dlgPortraitImg.hidden = true;
      this.el.dlgPortraitCanvas.hidden = false;
      drawChibiPortrait(this.el.dlgPortraitCanvas.getContext('2d'), charId, 96);
    }
  }

  /* ==================== 隊伍與煉妖壺捲軸選單 ==================== */

  openMenu(defaultTab = 'party') {
    this.audio.playJadeChime(7);
    this.selectedDemonUids = [];
    const isParty = defaultTab === 'party';
    this.el.tabBtnParty.classList.toggle('active', isParty);
    this.el.tabBtnPot.classList.toggle('active', !isParty);
    this.el.tabBtnParty.setAttribute('aria-selected', String(isParty));
    this.el.tabBtnPot.setAttribute('aria-selected', String(!isParty));
    this.el.tabPanelParty.hidden = !isParty;
    this.el.tabPanelPot.hidden = isParty;

    this._renderPartyTab();
    this._renderPotTab();

    if (!this.el.menuDialog.open) {
      this.el.menuDialog.showModal();
    }
    if (!isParty) this._startTaijiLoop();
  }

  closeMenu() {
    if (this.el.menuDialog.open) {
      this.el.menuDialog.close();
    }
  }

  _renderPartyTab() {
    const guardianBonus = this.state.guardians.length * 4;
    this.el.partyCardsGrid.innerHTML = this.state.party
      .map((p) => {
        const style = CHAR_STYLES[p.id];
        const affHtml =
          typeof p.affection === 'number'
            ? `
              <div class="pd-stat-line"><span>紅塵好感</span><strong style="color:#B83B2E;">${p.affection} / 100</strong></div>
              <div class="affection-bar"><div class="affection-fill" style="width:${Math.min(100, p.affection)}%"></div></div>
            `
            : `<div class="pd-stat-line"><span>門派絕學</span><span>${style.skill.name}</span></div>`;
        return `
          <article class="party-detail-card">
            <div class="pd-head">
              <img class="pd-avatar" src="${getPortraitDataUrl(p.id, 72)}" alt="${p.name}" />
              <div>
                <div class="pd-name">${p.name} <span style="font-size:12px;color:#7A583B;">Lv.${p.level}</span></div>
                <div class="pd-role">${style.role}</div>
              </div>
            </div>
            <div class="pd-stat-line"><span>體力 / 靈力</span><strong>${p.hp}/${p.maxHp} ・ ${p.mp}/${p.maxMp}</strong></div>
            <div class="pd-stat-line"><span>攻擊 / 防禦</span><span>${p.atk}${guardianBonus ? ` (+${guardianBonus})` : ''} / ${p.def}</span></div>
            <div class="pd-stat-line"><span>兵刃 / 衣袍</span><span>${p.weapon}・${p.armor}</span></div>
            <div class="pd-stat-line"><span>經驗值</span><span>${p.exp} / ${p.nextExp}</span></div>
            ${affHtml}
          </article>
        `;
      })
      .join('');

    // 行囊丹藥（村內也可直接點擊服用補血靈）
    const invEntries = Object.entries(this.state.inventory).filter(([, c]) => c > 0);
    if (invEntries.length === 0) {
      this.el.inventoryList.innerHTML = `<span style="font-size:12px;color:#7A583B;">行囊暫空，可在村內隱藏處尋寶或以煉妖壺煉丹。</span>`;
    } else {
      this.el.inventoryList.innerHTML = invEntries
        .map(([id, count]) => {
          const item = ITEM_CATALOG[id];
          return `<button type="button" class="inv-chip" data-use-item="${id}" title="${item.desc}">${item.name} ×${count}（點擊服用）</button>`;
        })
        .join('');
      this.el.inventoryList.querySelectorAll('[data-use-item]').forEach((btn) => {
        btn.addEventListener('click', () => this._useItemInMenu(btn.dataset.useItem));
      });
    }

    // 護駕靈獸清單
    if (this.state.guardians.length === 0) {
      this.el.guardianList.innerHTML = `<span style="font-size:12px;color:#3B6E68;">尚未煉成護駕靈獸（可切至「煉妖古壺」將兩隻靈怪合煉）。</span>`;
    } else {
      this.el.guardianList.innerHTML = this.state.guardians
        .map((g) => `<span class="inv-chip guardian">護駕・${g.name}（${g.bonus}）</span>`)
        .join('');
    }
  }

  _useItemInMenu(itemId) {
    if ((this.state.inventory[itemId] || 0) <= 0) return;
    const item = ITEM_CATALOG[itemId];
    this.state.inventory[itemId]--;
    this.audio.playHeal();

    if (item.type === 'heal_hp') {
      const target = this.state.party.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      target.hp = Math.min(target.maxHp, target.hp + item.amount);
      this.showToast(`${target.name} 服下${item.name}，體力回復！`);
    } else if (item.type === 'heal_mp') {
      const target = this.state.party.slice().sort((a, b) => a.mp / a.maxMp - b.mp / b.maxMp)[0];
      target.mp = Math.min(target.maxMp, target.mp + item.amount);
      this.showToast(`${target.name} 服下${item.name}，靈力回復！`);
    } else if (item.type === 'heal_party_full') {
      for (const p of this.state.party) {
        p.hp = p.maxHp;
        p.mp = p.maxMp;
      }
      this.showToast('太極靈丹化開，全隊氣血靈力圓滿！');
    }
    this._renderPartyTab();
    if (this.onStateChange) this.onStateChange();
  }

  _renderPotTab() {
    const list = this.state.capturedDemons;
    this.el.potSelectedHint.textContent = `已選 ${this.selectedDemonUids.length} / 2`;

    const s1 = list.find((d) => d.uid === this.selectedDemonUids[0]);
    const s2 = list.find((d) => d.uid === this.selectedDemonUids[1]);
    this.el.potSlot1.textContent = s1 ? `陽位：${s1.name}` : '陽位：空';
    this.el.potSlot2.textContent = s2 ? `陰位：${s2.name}` : '陰位：空';
    this.el.btnPotFuse.disabled = this.selectedDemonUids.length !== 2 || this.taijiFusing;

    if (list.length === 0) {
      this.el.demonRosterList.innerHTML = `<div style="font-size:12.5px;color:#7A583B;padding:8px;">壺中暫無妖靈，請前往村口「幽篁竹林」於戰鬥中使用「收妖」收服妖魔！</div>`;
      return;
    }

    this.el.demonRosterList.innerHTML = list
      .map((d) => {
        const sel = this.selectedDemonUids.includes(d.uid);
        return `
          <button type="button" class="demon-item ${sel ? 'selected' : ''}" data-demon-uid="${d.uid}">
            <div>
              <div class="demon-name">${sel ? '◉ ' : '○ '}${d.name}</div>
              <div class="demon-meta">${d.rank}・${d.element}</div>
            </div>
            <span style="font-size:11.5px;color:#B83B2E;font-weight:700;">${sel ? '已入壺' : '選取'}</span>
          </button>
        `;
      })
      .join('');

    this.el.demonRosterList.querySelectorAll('[data-demon-uid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.taijiFusing) return;
        this.audio.playJadeChime(6);
        const uid = btn.dataset.demonUid;
        const idx = this.selectedDemonUids.indexOf(uid);
        if (idx >= 0) {
          this.selectedDemonUids.splice(idx, 1);
        } else if (this.selectedDemonUids.length < 2) {
          this.selectedDemonUids.push(uid);
        } else {
          this.selectedDemonUids.shift();
          this.selectedDemonUids.push(uid);
        }
        this._renderPotTab();
      });
    });
  }

  async _performFusion() {
    if (this.selectedDemonUids.length !== 2 || this.taijiFusing) return;
    this.taijiFusing = true;
    this.el.btnPotFuse.disabled = true;
    this.taijiSpeed = 9.5;
    this.audio.playCaptureStart();
    this.el.potResultLog.textContent = '陰陽二氣旋轉交融，煉妖古壺震鳴不已……';

    await new Promise((r) => setTimeout(r, 1250));

    const [u1, u2] = this.selectedDemonUids;
    const d1 = this.state.capturedDemons.find((d) => d.uid === u1);
    const d2 = this.state.capturedDemons.find((d) => d.uid === u2);
    this.state.capturedDemons = this.state.capturedDemons.filter((d) => d.uid !== u1 && d.uid !== u2);
    this.selectedDemonUids = [];

    // 交替煉出護駕靈獸與極品太極靈丹，確保玩家第一次就能感受到超值收穫
    const makeGuardian = this.state.guardians.length < FUSION_GUARDIANS.length && (this.state.guardians.length === 0 || Math.random() < 0.6);
    this.audio.playCaptureSuccess();

    if (makeGuardian) {
      const g = FUSION_GUARDIANS[this.state.guardians.length];
      this.state.guardians.push(g);
      this.el.potResultLog.textContent = `【煉化大成】「${d1?.name}」＋「${d2?.name}」合煉出護駕靈獸「${g.name}」（${g.bonus}）！`;
      this.showToast(`煉妖壺煉成護駕靈獸「${g.name}」！`);
    } else {
      this.state.inventory.taiji_pill = (this.state.inventory.taiji_pill || 0) + 1;
      this.el.potResultLog.textContent = `【丹香滿室】「${d1?.name}」＋「${d2?.name}」煉出極品丹藥「太極靈丹 ×1」（全隊體靈全滿）！`;
      this.showToast('煉妖壺煉出極品「太極靈丹 ×1」！');
    }

    this.taijiSpeed = 0.7;
    this.taijiFusing = false;
    this.syncTopHud();
    this._renderPotTab();
    if (this.onStateChange) this.onStateChange();
  }

  _startTaijiLoop() {
    if (this.taijiRaf) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.taijiAngle += dt * this.taijiSpeed;
      this._drawTaijiCanvas();
      this.taijiRaf = requestAnimationFrame(tick);
    };
    this.taijiRaf = requestAnimationFrame(tick);
  }

  _stopTaijiLoop() {
    if (this.taijiRaf) {
      cancelAnimationFrame(this.taijiRaf);
      this.taijiRaf = null;
    }
  }

  _drawTaijiCanvas() {
    const c = this.el.potTaijiCanvas;
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    const r = w * 0.38;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);

    // 外圈八卦刻度環
    ctx.strokeStyle = this.taijiFusing ? '#B83B2E' : '#3B6E68';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
    ctx.stroke();

    // 旋轉太極雙魚
    ctx.rotate(this.taijiAngle);
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.arc(0, r * 0.5, r * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.arc(0, -r * 0.5, r * 0.5, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fillStyle = '#1F2428';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.5, -Math.PI * 0.5);
    ctx.arc(0, -r * 0.5, r * 0.5, -Math.PI * 0.5, Math.PI * 0.5, false);
    ctx.arc(0, r * 0.5, r * 0.5, -Math.PI * 0.5, Math.PI * 0.5, true);
    ctx.closePath();
    ctx.fillStyle = '#F4ECD8';
    ctx.fill();

    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 雙魚眼
    ctx.fillStyle = '#F4ECD8';
    ctx.beginPath();
    ctx.arc(0, r * 0.5, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1F2428';
    ctx.beginPath();
    ctx.arc(0, -r * 0.5, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
