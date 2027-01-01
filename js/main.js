/**
 * main.js — 《青嵐劍影》橫屏掌機 2D 水墨仙俠 RPG 主控循環、輸入控制、互動劇情與水墨轉場
 */

import { InkAudio } from './audio.js?v=4.0';
import {
  createInitialGameState,
  PartyTrailFollower,
  loadCharacterSprites,
  getLoadedSpriteSummary
} from './entities.js?v=4.0';
import { QinglanVillageMap } from './map.js?v=4.0';
import { InkBattleSystem } from './battle.js?v=4.0';
import { InkStage25D } from './stage25d.js?v=4.0';
import { ThreeSummonVFX } from './summon3d.js?v=4.0';
import { InkUI } from './ui.js?v=4.0';

class QinglanRPGApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.stage3dCanvas = document.getElementById('stage-3d-canvas');
    this.stage25d = new InkStage25D(this.stage3dCanvas);
    this.summon3dCanvas = document.getElementById('summon-3d-canvas');
    this.vfx3d = new ThreeSummonVFX(this.summon3dCanvas);
    this.controlsLayer = document.getElementById('controls-layer');
    this.btnA = document.getElementById('btn-a');
    this.btnALabel = document.getElementById('btn-a-label');
    this.btnB = document.getElementById('btn-b');
    this.btnDebug = document.getElementById('btn-debug');
    this.debugLabel = document.getElementById('debug-label');
    this.debugCoordBar = document.getElementById('debug-coord-bar');
    this.debugSpritePanel = document.getElementById('debug-sprite-panel');
    this.joyZone = document.getElementById('joystick-zone');
    this.joyKnob = document.getElementById('joystick-knob');

    this.width = 960;
    this.height = 540;
    this.dpr = 1;

    this.mode = 'explore'; // 'explore' | 'battle'
    this.time = 0;
    this.portalCooldown = 0;
    this.debugMode = false;

    // 水墨暈染轉場效果
    this.transition = null; // { phase: 'in'|'out', progress: 0..1, onMid }

    this.state = createInitialGameState();
    this.audio = new InkAudio();
    this.map = new QinglanVillageMap();
    this.partyFollower = new PartyTrailFollower(460, 576);
    this.camX = 0;
    this.camY = 0;

    // 輸入狀態（鍵盤 + 虛擬搖桿 + 點地自動尋路）
    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.joyPointerId = null;
    this.autoPath = [];
    this.pendingAutoInteract = null;
    this.activeInteractable = null;

    this.ui = null;
    this.battle = null;
  }

  async init() {
    let manifest = { files: [] };
    try {
      const res = await fetch('./assets/chars/manifest.json');
      if (res.ok) manifest = await res.json();
    } catch {
      // 無外部頭像清單時使用水墨特寫繪製
    }

    // 並行載入手繪青嵐村底圖（.webp -> .png -> .jpg）與全部 6 張角色／NPC 精靈（.webp -> .png）
    await Promise.all([
      this.map.loadBackgroundImage(),
      loadCharacterSprites()
    ]);

    this.ui = new InkUI({
      state: this.state,
      audio: this.audio,
      charManifest: manifest,
      onStateChange: () => this.ui.syncTopHud()
    });

    this.battle = new InkBattleSystem({
      state: this.state,
      audio: this.audio,
      stage25d: this.stage25d,
      vfx3d: this.vfx3d,
      hudEls: {
        hud: document.getElementById('battle-hud'),
        bannerMsg: document.getElementById('battle-banner-msg'),
        skillBanner: document.getElementById('battle-skill-banner'),
        skillName: document.getElementById('battle-skill-name'),
        skillSub: document.getElementById('battle-skill-sub'),
        cmdPanel: document.getElementById('battle-command-panel'),
        cmdSeal: document.getElementById('cmd-actor-seal'),
        cmdActorName: document.getElementById('cmd-actor-name'),
        cmdRing: document.getElementById('cmd-ring'),
        subPanel: document.getElementById('cmd-subpanel'),
        partyBar: document.getElementById('battle-party-bar'),
        resultCard: document.getElementById('battle-result-card'),
        resultTitle: document.getElementById('battle-result-title'),
        resultDesc: document.getElementById('battle-result-desc'),
        btnFinish: document.getElementById('btn-battle-finish'),
        btnSkipCutscene: document.getElementById('btn-skip-cutscene')
      },
      onBattleEnd: (outcome) => this._returnToVillageFromBattle(outcome)
    });

    this._bindInputs();
    this._resize();
    window.addEventListener('resize', () => this._resize());

    // 支援 URL 參數 ?debug=1 自動開啟碰撞與精靈除錯模式
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === '1') {
      this._setDebugMode(true);
    }

    // 初始鏡頭對齊主角
    this._snapCamera();

    // 開場溫馨提示
    setTimeout(() => {
      this.ui.showToast('2.5D 青嵐村登場！可用搖桿、方向鍵或點擊地面跨過木橋探險');
    }, 350);

    this._startLoop();
  }

  _setDebugMode(on) {
    this.debugMode = Boolean(on);
    this.map.setDebugMode(this.debugMode);
    if (this.btnDebug) {
      this.btnDebug.setAttribute('aria-pressed', String(this.debugMode));
    }
    if (this.debugLabel) {
      this.debugLabel.textContent = this.debugMode ? '除錯開' : '除錯';
    }
    if (this.debugCoordBar) {
      this.debugCoordBar.hidden = !this.debugMode;
      if (this.debugMode) {
        this.debugCoordBar.textContent = `除錯模式（底圖 ${this.map.width}x${this.map.height}）：點按地圖顯示 (x, y) 座標`;
      }
    }
    if (this.debugSpritePanel) {
      this.debugSpritePanel.hidden = !this.debugMode;
      if (this.debugMode) {
        this._renderDebugSpritePanel();
      }
    }
  }

  _renderDebugSpritePanel() {
    if (!this.debugSpritePanel) return;
    const { loaded, errors } = getLoadedSpriteSummary();
    const total = loaded.length + errors.length;
    const mapLine = this.map.bgSource
      ? `<div class="dbg-ok">✓ 底圖：${this.map.bgSource} (${this.map.width}x${this.map.height})</div>`
      : `<div style="color:#F8A195;">✕ 底圖載入失敗（./assets/maps/qinglan_bg.webp|.png|.jpg）</div>`;

    const loadedHtml = loaded.length
      ? `<div class="dbg-ok">✓ 已載入精靈 (${loaded.length}/${total})：${loaded.map((s) => s.name).join('、')}</div>`
      : `<div style="color:#F2C97D;">目前尚無載入成功的外部精靈 (0/${total})</div>`;

    const errHtml = errors.length
      ? `<div style="margin-top:4px;color:#F8A195;font-weight:700;">✕ 精靈載入失敗路徑 (${errors.length})：</div>
         <ul class="dbg-err-list">
           ${errors.map((e) => `<li>${e.name}：${e.tried.join(' 或 ')}</li>`).join('')}
         </ul>`
      : `<div class="dbg-ok" style="margin-top:4px;">✓ 全部 ${total} 位角色與妖怪精靈皆載入正常！</div>`;

    this.debugSpritePanel.innerHTML = `
      <div class="dbg-title">【除錯監控・2.5D 底圖與精靈路徑】</div>
      ${mapLine}
      ${loadedHtml}
      ${errHtml}
    `;
  }

  _resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || 960));
    this.height = Math.max(220, Math.floor(rect.height || 540));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.stage25d?.resize(this.width, this.height);
    this.vfx3d?.resize(this.width, this.height);
  }

  _snapCamera() {
    const lead = this.partyFollower.leader;
    this.camX = Math.max(0, Math.min(this.map.width - this.width, lead.x - this.width * 0.5));
    this.camY = Math.max(0, Math.min(this.map.height - this.height, lead.y - this.height * 0.5));
  }

  _bindInputs() {
    // 首次互動解鎖 Web Audio
    const unlockOnce = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    // 鍵盤支援（WASD / 方向鍵 / Z / Enter / X / Esc）
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        this.keys.add(k);
        this.autoPath = [];
        this.pendingAutoInteract = null;
      } else if (k === 'z' || k === 'enter' || k === ' ') {
        if (this.ui.isMenuOpen()) return;
        e.preventDefault();
        this._handleButtonA();
      } else if (k === 'x' || k === 'escape') {
        if (this.mode === 'explore' && !this.ui.dialogueActive) {
          if (this.ui.isMenuOpen()) this.ui.closeMenu();
          else this.ui.openMenu('party');
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    // 掌機 A / B 圓鍵與右上碰撞除錯鍵
    this.btnA.addEventListener('click', () => {
      this.audio.unlock();
      this._handleButtonA();
    });
    this.btnB.addEventListener('click', () => {
      this.audio.unlock();
      if (this.mode !== 'explore' || this.ui.dialogueActive) return;
      this.ui.openMenu('party');
    });
    this.btnDebug?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playJadeChime(7);
      this._setDebugMode(!this.debugMode);
    });

    // 左下角 8 方向虛擬搖桿（限制在 100px 內圈內移動，絕不遮擋外圈北／南／東／西字樣）
    const maxRadius = 28;
    const updateJoystick = (clientX, clientY) => {
      const rect = this.joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      if (dist < 6) {
        this.joyVec = { x: 0, y: 0 };
      } else {
        this.joyVec = { x: dx / maxRadius, y: dy / maxRadius };
        this.autoPath = [];
        this.pendingAutoInteract = null;
      }
    };

    this.joyZone.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      if (this.joyZone.setPointerCapture) {
        try { this.joyZone.setPointerCapture(e.pointerId); } catch {}
      }
      updateJoystick(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyVec = { x: 0, y: 0 };
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    };
    this.joyZone.addEventListener('pointerup', resetJoy);
    this.joyZone.addEventListener('pointercancel', resetJoy);

    // 點擊地圖地面自動尋路走過去（2.5D 模式透過 Three.js Raycaster 精準對位）
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.mode !== 'explore' || this.ui.dialogueActive || this.ui.isMenuOpen() || this.transition) return;

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      let wx = sx + this.camX;
      let wy = sy + this.camY;
      if (this.stage25d?.enabled) {
        const hit = this.stage25d.raycastVillageScreen(sx, sy);
        if (!hit) return;
        wx = hit.x;
        wy = hit.y;
      }

      if (this.debugMode) {
        const rx = Math.round(wx);
        const ry = Math.round(wy);
        const walkable = this.map.isWalkable(rx, ry);
        this.map.setDebugPin(rx, ry);
        console.log(`[QinglanMap Debug] 地圖座標: (${rx}, ${ry}) | ${walkable ? '可通行' : '障礙區'}`);
        if (this.debugCoordBar) {
          this.debugCoordBar.textContent = `座標 (x: ${rx}, y: ${ry}) ｜ 底圖 ${this.map.width}x${this.map.height} ｜ ${walkable ? '可通行' : '障礙區'}`;
        }
      }

      // 檢查是否剛好點擊了某個可互動對象
      const clickedTarget = this._findClickedInteractable(wx, wy);
      const lead = this.partyFollower.leader;
      const path = this.map.findPath(lead.x, lead.y, wx, wy);
      if (path.length > 0) {
        this.autoPath = path;
        this.pendingAutoInteract = clickedTarget;
        this.map.setClickMarker(wx, wy);
        this.audio.playGuzheng(7, 0.035, 0.35);
      }
    });
  }

  _findClickedInteractable(wx, wy) {
    for (const npc of this.map.npcs) {
      if (Math.hypot(wx - npc.x, wy - (npc.y - 16)) < 42) {
        return { type: 'npc', id: npc.id };
      }
    }
    for (const spot of this.map.hiddenSpots) {
      if (this.state.flags[spot.flag]) continue;
      if (Math.hypot(wx - spot.x, wy - spot.y) < 38) {
        return { type: 'hidden', id: spot.id, data: spot };
      }
    }
    if (Math.hypot(wx - this.map.pavilion.x, wy - this.map.pavilion.y) < 72) {
      return { type: 'pavilion', id: 'pavilion' };
    }
    if (Math.hypot(wx - this.map.battlePortal.x, wy - this.map.battlePortal.y) < 64) {
      return { type: 'portal', id: 'bamboo_forest' };
    }
    return null;
  }

  _handleButtonA() {
    if (this.mode !== 'explore' || this.transition) return;
    if (this.ui.dialogueActive) {
      this.ui.advanceDialogue();
      return;
    }
    if (this.activeInteractable) {
      this.autoPath = [];
      this.pendingAutoInteract = null;
      this._triggerInteraction(this.activeInteractable);
    } else {
      this.audio.playJadeChime(5);
    }
  }

  /* ==================== 村莊 NPC、涼亭劇情、隱藏道具與戰鬥觸發 ==================== */

  _triggerInteraction(target) {
    this.audio.playJadeChime(8);

    if (target.type === 'npc') {
      if (target.id === 'chief') {
        this.ui.startDialogue([
          {
            speaker: 'chief',
            text: '陸離少俠、清霜姑娘、小桃姑娘，你們終於出山歷練啦！咱們青嵐村世代依水墨靈脈而居，本是寧靜桃源。'
          },
          {
            speaker: 'chief',
            text: '近來村東「幽篁竹林」妖霧漸濃，聽說有墨影狐妖與山魈作祟。老夫將祖傳的「煉妖古壺」託付於你，裡頭先放了兩隻溫馴靈怪「靈羽雀」與「玄水龜」。'
          },
          {
            speaker: 'chief',
            text: '隨時按下右下角 B 鍵「壺／冊」就能體驗雙妖煉化！進竹林對敵時，記得先把妖怪打到血量低於一半再祭起「收妖」，成功率會高上許多喔！'
          }
        ]);
      } else if (target.id === 'granny') {
        for (const p of this.state.party) {
          p.hp = p.maxHp;
          p.mp = p.maxMp;
        }
        this.audio.playHeal();
        this.ui.startDialogue([
          {
            speaker: 'granny',
            text: '哎呀，三位小劍俠奔波辛苦啦！快喝碗阿婆剛熬好的青嵐百草湯，分文不收！'
          },
          {
            speaker: 'lin',
            text: '謝謝柳婆婆！湯裡有淡淡薄荷與甘草香，全隊體力和靈力都瞬間補滿了呢！'
          }
        ], () => {
          this.ui.showToast('藥鋪柳婆婆施藥調養，全隊體力與靈力已完全回復！');
        });
      } else if (target.id === 'storyteller') {
        this.ui.startDialogue([
          {
            speaker: 'storyteller',
            text: '醒木一拍，列位看官且聽！江湖近來都在傳，昔年名震九州的「無情道」劍派其實藏著一段紅塵秘辛——'
          },
          {
            speaker: 'storyteller',
            text: '據說修無情道者越想斬斷情絲，越容易招惹傾城紅顏與上古妖靈。對了，咱們青嵐村屋後水缸、古樹樹洞與橋頭石碑，常有前人遺落的小寶貝，少俠不妨多按 A 鍵四處查查！'
          },
          {
            speaker: 'shen',
            text: '……無稽之談。陸離，別聽說書人胡謅，專心練劍便是。'
          }
        ]);
      }
      return;
    }

    if (target.type === 'hidden') {
      const spot = target.data || this.map.hiddenSpots.find((s) => s.id === target.id);
      if (!spot || this.state.flags[spot.flag]) return;
      this.state.flags[spot.flag] = true;
      this.audio.playTreasure();

      if (spot.id === 'spot_jar') {
        this.state.silver += 120;
        this.ui.syncTopHud();
        this.ui.startDialogue([
          {
            speaker: 'hero',
            text: '屋後這口老水缸底居然藏著一只油紙小包……裡頭是前人留下的碎銀與隱藏靈石，共得 120 兩銀兩！'
          }
        ], () => this.ui.showToast('調查屋後水缸：獲得 120 兩銀兩！'));
      } else if (spot.id === 'spot_tree') {
        this.state.inventory.jinchuang = (this.state.inventory.jinchuang || 0) + 2;
        this.ui.startDialogue([
          {
            speaker: 'lin',
            text: '哇！師兄你看，古樹樹洞裡居然有松鼠沒叼走的兩瓶「金創藥」！這下進竹林更有底氣啦！'
          }
        ], () => this.ui.showToast('調查古樹樹洞：獲得「金創藥 ×2」！'));
      } else if (spot.id === 'spot_stele') {
        this.state.inventory.lingcao = (this.state.inventory.lingcao || 0) + 2;
        this.ui.startDialogue([
          {
            speaker: 'shen',
            text: '橋頭石碑上刻著：「青嵐流水映劍影，太虛壺中納乾坤。」碑座石縫間還長著兩株品相極佳的「回靈仙草」，收好吧。'
          }
        ], () => this.ui.showToast('調查橋頭石碑：獲得「回靈仙草 ×2」！'));
      }
      return;
    }

    if (target.type === 'pavilion') {
      if (this.state.flags.pavilionEventDone) {
        this.ui.startDialogue([
          {
            speaker: 'shen',
            text: '聽風亭水汽清涼，偶爾駐足賞景倒也能澄明劍心。'
          },
          {
            speaker: 'lin',
            text: '師兄，下次我們打完幽篁竹林的妖怪，再來這裡喝茶吧！'
          }
        ]);
        return;
      }

      // 聽風涼亭：沈清霜 × 林小桃 經典拌嘴小劇情（含 2 個影響好感度的選項）
      this.ui.startDialogue([
        {
          speaker: 'lin',
          text: '呼～過了木橋就是聽風涼亭！師兄快坐這裡，小桃把剛買的桂花糕分你一半，大師姐一向怕甜就不勉強她啦～'
        },
        {
          speaker: 'shen',
          text: '林小桃，妳這話說得太早了。修道之人講究心靜自然，這石亭東側風勢清冽，陸離坐我身旁更能溫養劍氣。'
        },
        {
          speaker: 'lin',
          text: '大師姐你明明嘴上說練劍，眼神卻一直盯著桂花糕嘛！師兄你評評理，你現在比較想吃小桃的點心，還是聽大師姐講劍訣？',
          choices: [
            {
              text: '「清霜說得有理，先切磋劍意，點心待會再分食。」',
              onSelect: () => {
                this.state.flags.pavilionEventDone = true;
                this._adjustAffection('shen', 12);
                this._adjustAffection('lin', 3);
                this.ui.showToast('沈清霜好感 +12 ｜ 林小桃好感 +3');
              },
              followUp: [
                { speaker: 'shen', text: '……算你還懂得輕重緩急。不過，點心分我半塊也無妨。' },
                { speaker: 'lin', text: '哼，師兄偏心大師姐！那這塊最甜的就留給我親手餵師兄，不准拒絕喔！' }
              ]
            },
            {
              text: '「難得偷閒，先嚐嚐小桃的桂花糕，也別冷落清霜。」',
              onSelect: () => {
                this.state.flags.pavilionEventDone = true;
                this._adjustAffection('lin', 12);
                this._adjustAffection('shen', 4);
                this.ui.showToast('林小桃好感 +12 ｜ 沈清霜好感 +4');
              },
              followUp: [
                { speaker: 'lin', text: '嘻嘻，我就知道師兄最疼小桃了！大師姐也別板著臉嘛，這塊清淡的給妳！' },
                { speaker: 'shen', text: '……罷了，這桂花香倒是不膩。僅此一次，下不為例。' }
              ]
            }
          ]
        }
      ]);
      return;
    }

    if (target.type === 'portal') {
      this._enterBambooBattle();
    }
  }

  _adjustAffection(heroineId, delta) {
    const member = this.state.party.find((p) => p.id === heroineId);
    if (member && typeof member.affection === 'number') {
      member.affection = Math.max(0, Math.min(100, member.affection + delta));
    }
  }

  _enterBambooBattle() {
    if (this.transition || this.mode === 'battle') return;
    this.autoPath = [];
    this.pendingAutoInteract = null;
    this.audio.playSkill();

    this._runInkTransition(() => {
      this.mode = 'battle';
      this.stage25d?.setMode('battle');
      this.controlsLayer.classList.add('hidden');
      this.ui.setLocationName('幽篁竹林');
      this.battle.startBattle();
    });
  }

  _returnToVillageFromBattle(outcome) {
    this._runInkTransition(() => {
      this.mode = 'explore';
      this.stage25d?.setMode('village');
      this.controlsLayer.classList.remove('hidden');
      this.ui.setLocationName('青嵐村');
      this.ui.syncTopHud();
      // 將主角移回幽篁竹林石板路入口前並設冷卻，避免立即重進戰鬥
      this.partyFollower.resetPosition(1360, 445);
      this.portalCooldown = 2.0;
      this._snapCamera();
      this._needSnap25D = true;
      if (outcome?.won) {
        this.ui.showToast('平安凱旋青嵐村！可按 B 鍵開啟煉妖古壺查看收妖成果');
      }
    });
  }

  _runInkTransition(onMidpoint) {
    this.transition = {
      phase: 'in',
      progress: 0,
      onMidpoint,
      midFired: false
    };
  }

  /* ==================== 主迴圈更新與繪製 ==================== */

  _startLoop() {
    let last = performance.now();
    this._needSnap25D = true;
    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      this._lastDt = dt;
      this._update(dt);
      this._render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  _update(dt) {
    this.time += dt;
    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);

    // 水墨暈染轉場
    if (this.transition) {
      const tr = this.transition;
      tr.progress += dt * 2.4;
      if (tr.phase === 'in' && tr.progress >= 1) {
        tr.progress = 1;
        if (!tr.midFired) {
          tr.midFired = true;
          tr.onMidpoint?.();
        }
        tr.phase = 'out';
      } else if (tr.phase === 'out' && tr.progress >= 2) {
        this.transition = null;
      }
    }

    if (this.mode === 'battle') {
      this.battle.update(dt, this.width, this.height);
      return;
    }

    // 探索模式更新（對話或轉場中暫時收起虛擬搖桿與 A/B 鍵，避免遮擋宣紙古卷）
    const hideControls = this.mode !== 'explore' || this.ui.dialogueActive;
    this.controlsLayer.classList.toggle('hidden', hideControls);

    this.map.update(dt);
    if (!this.ui.dialogueActive && !this.ui.isMenuOpen() && !this.transition) {
      this._updateMovement(dt);
    }

    // 更新附近可互動物件與 A 鍵狀態
    const lead = this.partyFollower.leader;
    this.activeInteractable = this.map.findNearestInteractable(lead.x, lead.y, this.state.flags);
    this.btnA.classList.toggle('can-interact', Boolean(this.activeInteractable));
    this.btnALabel.textContent = this.activeInteractable ? this.activeInteractable.label.slice(0, 3) : '查／談';

    // 主角直接走入村口「幽篁竹林」光環中心時自動觸發水墨戰鬥
    if (
      this.portalCooldown <= 0 &&
      !this.ui.dialogueActive &&
      !this.transition &&
      Math.hypot(lead.x - this.map.battlePortal.x, lead.y - this.map.battlePortal.y) < 38
    ) {
      this._enterBambooBattle();
    }

    // 攝影機平滑跟隨主角
    const targetCamX = Math.max(0, Math.min(this.map.width - this.width, lead.x - this.width * 0.5));
    const targetCamY = Math.max(0, Math.min(this.map.height - this.height, lead.y - this.height * 0.5));
    const camLerp = Math.min(1, dt * 6.5);
    this.camX += (targetCamX - this.camX) * camLerp;
    this.camY += (targetCamY - this.camY) * camLerp;
  }

  _slideMove(x, y, stepX, stepY) {
    let nx = x;
    let ny = y;

    if (stepX !== 0) {
      const targetX = nx + stepX;
      // 跨過拱形木橋段時：自動沿拋物線橋面順暢爬坡與下坡，絕不卡欄杆也不走入橋下！
      const nextDeck = this.map.getBridgeDeckBounds(targetX);
      if (nextDeck && ny >= 505 && ny <= 618) {
        const clampedY = Math.max(nextDeck.minY + 3, Math.min(nextDeck.maxY - 3, ny));
        if (this.map.isWalkable(targetX, clampedY)) {
          nx = targetX;
          ny = clampedY;
        }
      } else if (this.map.isWalkable(targetX, ny)) {
        nx = targetX;
      } else {
        // 遇角自動側滑繞過，避免被微小轉角卡住
        const slide = Math.abs(stepX) * 0.85;
        if (this.map.isWalkable(targetX, ny - 18) && this.map.isWalkable(nx, ny - slide)) {
          ny -= slide;
        } else if (this.map.isWalkable(targetX, ny + 18) && this.map.isWalkable(nx, ny + slide)) {
          ny += slide;
        }
      }
    }

    if (stepY !== 0) {
      if (this.map.isWalkable(nx, ny + stepY)) {
        ny += stepY;
      } else {
        const slide = Math.abs(stepY) * 0.85;
        if (this.map.isWalkable(nx - 18, ny + stepY) && this.map.isWalkable(nx - slide, ny)) {
          nx -= slide;
        } else if (this.map.isWalkable(nx + 18, ny + stepY) && this.map.isWalkable(nx + slide, ny)) {
          nx += slide;
        }
      }
    }

    return { nx, ny };
  }

  _updateMovement(dt) {
    const lead = this.partyFollower.leader;
    const speed = 164;

    // 1. 優先讀取搖桿或鍵盤輸入
    let vx = this.joyVec.x;
    let vy = this.joyVec.y;
    if (this.keys.has('arrowleft') || this.keys.has('a')) vx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) vx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) vy -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) vy += 1;

    const inputLen = Math.hypot(vx, vy);
    let moved = false;
    let nx = lead.x;
    let ny = lead.y;
    let dir = lead.dir;

    if (inputLen > 0.08) {
      const normX = vx / Math.max(1, inputLen);
      const normY = vy / Math.max(1, inputLen);
      const res = this._slideMove(nx, ny, normX * speed * dt, normY * speed * dt);
      nx = res.nx;
      ny = res.ny;

      dir = Math.abs(normX) > Math.abs(normY)
        ? (normX > 0 ? 'right' : 'left')
        : (normY > 0 ? 'down' : 'up');
      moved = Math.hypot(nx - lead.x, ny - lead.y) > 0.1;
    } else if (this.autoPath.length > 0) {
      // 2. 點擊地圖自動尋路推進
      const wp = this.autoPath[0];
      const dx = wp.x - lead.x;
      const dy = wp.y - lead.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 10) {
        this.autoPath.shift();
        if (this.autoPath.length === 0 && this.pendingAutoInteract) {
          const toTrigger = this.pendingAutoInteract;
          this.pendingAutoInteract = null;
          this._triggerInteraction(toTrigger);
        }
      } else {
        const step = Math.min(dist, speed * dt);
        const res = this._slideMove(nx, ny, (dx / dist) * step, (dy / dist) * step);
        const progressed = Math.hypot(res.nx - lead.x, res.ny - lead.y);
        nx = res.nx;
        ny = res.ny;
        dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        moved = progressed > 0.1;
        if (!moved) {
          // 防止自動尋路在極端角落死卡
          this.autoPath.shift();
        }
      }
    }

    this.partyFollower.updateLeader(nx, ny, dir, moved, dt);

    // 正常人步伐配極輕微宣紙步塵
    this._dustTimer = (this._dustTimer || 0) - dt;
    if (this._dustTimer <= 0) {
      let anyMoved = false;
      for (const m of this.partyFollower.members) {
        if (m.isMoving) {
          this.map.spawnFootDust(m.x, m.y);
          anyMoved = true;
        }
      }
      if (anyMoved) this._dustTimer = 0.34;
    }
  }

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const dt = this._lastDt || 0.016;

    if (this.mode === 'battle') {
      this.battle.render(ctx, this.width, this.height, dt);
    } else if (this.stage25d?.enabled) {
      this.stage25d.updateAndRenderVillage(dt, this.time, this.map, this.partyFollower.members, this._needSnap25D);
      this._needSnap25D = false;
      this.map.renderOverlay25D(ctx, this.stage25d, this.time, this.state.flags, this.activeInteractable);
    } else {
      this.map.render(
        ctx,
        this.camX,
        this.camY,
        this.width,
        this.height,
        this.time,
        this.partyFollower.members,
        this.state.flags,
        this.activeInteractable
      );
    }

    // 宣紙淡墨圓形捲軸轉場覆蓋層
    if (this.transition) {
      const tr = this.transition;
      const alpha = tr.phase === 'in' ? Math.min(1, tr.progress) : Math.max(0, 2 - tr.progress);
      ctx.save();
      ctx.fillStyle = `rgba(31, 36, 40, ${(alpha * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
      if (alpha > 0.35) {
        ctx.fillStyle = `rgba(244, 236, 216, ${alpha.toFixed(2)})`;
        ctx.font = '700 34px "Ma Shan Zheng", "Noto Serif TC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.mode === 'battle' ? '幽篁竹林・2.5D 劍拔弩張' : '青嵐水墨・歸村', this.width * 0.5, this.height * 0.5);
      }
      ctx.restore();
    }
  }
}

const app = new QinglanRPGApp();
app.init().catch((err) => {
  console.error('[QinglanRPG] 啟動失敗：', err);
});
