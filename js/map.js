/**
 * map.js — 青嵐村手繪水墨圖片底圖引擎、氛圍疊加層（薄霧／落葉／溪水反光）、A* 尋路與碰撞除錯模式
 * 優先載入 ./assets/maps/qinglan_bg.webp（退回 .png / .jpg），並依實際圖片寬高動態調整地圖與攝影機邊界
 */

import { drawChibiSprite } from './entities.js?v=4.0';

const MAP_CANDIDATES = [
  './assets/maps/qinglan_bg.webp',
  './assets/maps/qinglan_bg.png',
  './assets/maps/qinglan_bg.jpg'
];

const GRID_SIZE = 20;

export class QinglanVillageMap {
  constructor() {
    // 預設基準尺寸（圖片載入後自動改以圖片 naturalWidth / naturalHeight 為準）
    this.width = 1600;
    this.height = 900;
    this.bgImage = null;
    this.bridgeRailImage = null;
    this.bgSource = '';
    this.debugMode = false;
    this.debugPin = null; // { x, y } 除錯模式最後點擊的地圖座標

    // 貼合 1600x900 手繪底圖建築底座與深水區的精準碰撞盒
    // 溪流在木橋段（x=830..1130）改由精準拋物線橋面函式嚴格把關，徹底杜絕人走在橋下水裡的穿幫！
    this.colliders = [
      { id: 'mountain_top', x: 0, y: 0, w: 1600, h: 255 },
      { id: 'chief_house_base', x: 0, y: 255, w: 335, h: 275 },
      { id: 'inn_base', x: 465, y: 315, w: 215, h: 175 },
      { id: 'herb_shop_base', x: 428, y: 652, w: 210, h: 112 },
      { id: 'stream_upper', x: 842, y: 255, w: 158, h: 265 },
      { id: 'pavilion_cove', x: 990, y: 465, w: 165, h: 55 },
      { id: 'pavilion_core', x: 1068, y: 265, w: 112, h: 115 },
      { id: 'stream_lower', x: 836, y: 598, w: 292, h: 302 },
      { id: 'bamboo_bottom', x: 1335, y: 660, w: 265, h: 240 },
      { id: 'rocks_bottom_left', x: 0, y: 805, w: 380, h: 95 }
    ];

    // 溪水反光區（僅繪製細微水波光澤，不覆蓋底圖）
    this.waterZones = [
      { x: 855, y: 325, w: 140, h: 185 },
      { x: 855, y: 618, w: 255, h: 245 }
    ];

    // 拱形木橋精準幾何參數（依 qinglan_bg.webp 實測像素標定）
    this.bridgeSpec = {
      xMin: 830,
      xMax: 1130,
      cx: 980,
      hw: 150,
      endMinY: 562,
      endMaxY: 588,
      archRise: 34
    };
    this.bridgeZone = { x: 830, y: 528, w: 300, h: 62 };

    // 聽風涼亭互動點（涼亭正前方青石階梯空地）
    this.pavilion = {
      id: 'pavilion',
      name: '聽風涼亭',
      x: 1125,
      y: 412,
      interactX: 1140,
      interactY: 422
    };

    // 村東霧氣幽篁竹林（戰鬥入口）
    this.battlePortal = {
      id: 'bamboo_forest',
      name: '幽篁竹林',
      x: 1455,
      y: 415,
      radius: 52
    };

    // 3 位可對話 NPC
    this.npcs = [
      { id: 'chief', name: '村長陳伯', x: 365, y: 618, dir: 'down', bubble: '談・村長' },
      { id: 'storyteller', name: '說書墨翁', x: 660, y: 520, dir: 'down', bubble: '聽・說書' },
      { id: 'granny', name: '藥鋪柳婆婆', x: 682, y: 718, dir: 'down', bubble: '療・柳婆婆' }
    ];

    // 3 處經典《天之痕》隱藏調查點（貼合底圖中的陶缸、古柳與石燈碑）
    this.hiddenSpots = [
      {
        id: 'spot_jar',
        flag: 'spotJarDone',
        name: '客棧老水缸',
        x: 582,
        y: 520,
        bubble: '查・水缸'
      },
      {
        id: 'spot_tree',
        flag: 'spotTreeDone',
        name: '溪畔古柳洞',
        x: 758,
        y: 495,
        bubble: '查・樹洞'
      },
      {
        id: 'spot_stele',
        flag: 'spotSteleDone',
        name: '藥鋪古石碑',
        x: 708,
        y: 785,
        bubble: '查・石碑'
      }
    ];

    // 動態氛圍層：緩慢落下的枯葉與竹葉、足下水墨步塵
    this.leaves = [];
    this.footDust = [];
    this._initAtmosphere();

    // 點地尋路水墨漣漪
    this.clickMarker = null;

    this._rebuildNavGrid();
  }

  /**
   * 取得拱形木橋在指定 x 座標的真實木板橋面可通行 Y 範圍與拱高係數
   */
  getBridgeDeckBounds(x) {
    const b = this.bridgeSpec;
    if (x < b.xMin || x > b.xMax) return null;
    const u = (x - b.cx) / b.hw;
    const archFactor = Math.max(0, 1 - u * u);
    const lift = b.archRise * archFactor;
    const minY = b.endMinY - lift;
    const maxY = b.endMaxY - lift;
    return {
      minY,
      maxY,
      centerY: (minY + maxY) * 0.5,
      archFactor
    };
  }

  getBridgeElevation(x, y) {
    const deck = this.getBridgeDeckBounds(x);
    if (!deck) return 0;
    if (y >= deck.minY - 14 && y <= deck.maxY + 14) {
      return deck.archFactor;
    }
    return 0;
  }

  /**
   * 依序嘗試載入 qinglan_bg.webp -> .png -> .jpg，並載入前景木橋欄杆去背層
   */
  async loadBackgroundImage() {
    this._tryLoadImage('./assets/maps/qinglan_bridge_rail.webp?v=4.0').then((rail) => {
      if (rail && rail.naturalWidth > 0) this.bridgeRailImage = rail;
    });

    for (const url of MAP_CANDIDATES) {
      const img = await this._tryLoadImage(url);
      if (img) {
        this.bgImage = img;
        this.bgSource = url;
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.width = img.naturalWidth;
          this.height = img.naturalHeight;
          this._initAtmosphere();
          this._rebuildNavGrid();
        }
        return { loaded: true, url, width: this.width, height: this.height };
      }
    }
    return { loaded: false, url: '', width: this.width, height: this.height };
  }

  _tryLoadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  _initAtmosphere() {
    this.leaves = [];
    for (let i = 0; i < 28; i++) {
      const isBamboo = i % 2 === 0;
      this.leaves.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: -12 - Math.random() * 14,
        vy: 9 + Math.random() * 12,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.8,
        len: isBamboo ? 7 + Math.random() * 4 : 5 + Math.random() * 3.5,
        wid: isBamboo ? 2.1 : 3.2,
        color: isBamboo ? 'rgba(62, 108, 92, 0.72)' : 'rgba(154, 112, 62, 0.68)'
      });
    }

    // 動態飄移的半透明山嵐與林間薄霧
    this.mists = [
      { x: 260, y: 235, rx: 280, ry: 54, speed: 9, alpha: 0.22 },
      { x: 960, y: 265, rx: 320, ry: 60, speed: 7, alpha: 0.26 },
      { x: 1430, y: 390, rx: 220, ry: 110, speed: 11, alpha: 0.28 },
      { x: 1380, y: 540, rx: 200, ry: 72, speed: -8, alpha: 0.2 }
    ];
  }

  _rebuildNavGrid() {
    this.gridCols = Math.ceil(this.width / GRID_SIZE);
    this.gridRows = Math.ceil(this.height / GRID_SIZE);
    this.navGrid = new Uint8Array(this.gridCols * this.gridRows);
    for (let gy = 0; gy < this.gridRows; gy++) {
      for (let gx = 0; gx < this.gridCols; gx++) {
        const wx = gx * GRID_SIZE + GRID_SIZE * 0.5;
        const wy = gy * GRID_SIZE + GRID_SIZE * 0.5;
        this.navGrid[gy * this.gridCols + gx] = this.isWalkable(wx, wy, 7) ? 0 : 1;
      }
    }
  }

  isWalkable(x, y, radius = 8) {
    if (x < 28 || x > this.width - 28 || y < 258 || y > this.height - 28) return false;

    // 拱形木橋跨河段：嚴格限定只允許走在拱形木板橋面上，徹底禁止走到橋下溪水或欄杆外！
    const deck = this.getBridgeDeckBounds(x);
    if (deck && y >= 485 && y <= 650) {
      return y >= deck.minY && y <= deck.maxY;
    }

    for (const r of this.colliders) {
      if (
        x + radius > r.x &&
        x - radius < r.x + r.w &&
        y + radius > r.y &&
        y - radius < r.y + r.h
      ) {
        return false;
      }
    }
    return true;
  }

  /**
   * 8 方向 A* 網格自動尋路
   */
  findPath(startX, startY, targetX, targetY) {
    const clampedX = Math.max(40, Math.min(this.width - 40, targetX));
    const clampedY = Math.max(260, Math.min(this.height - 40, targetY));

    let sx = Math.floor(startX / GRID_SIZE);
    let sy = Math.floor(startY / GRID_SIZE);
    let tx = Math.floor(clampedX / GRID_SIZE);
    let ty = Math.floor(clampedY / GRID_SIZE);

    if (this._isBlockedCell(tx, ty)) {
      const nearest = this._findNearestOpenCell(tx, ty);
      if (!nearest) return [];
      tx = nearest.x;
      ty = nearest.y;
    }
    if (this._isBlockedCell(sx, sy)) {
      const nearest = this._findNearestOpenCell(sx, sy);
      if (!nearest) return [];
      sx = nearest.x;
      sy = nearest.y;
    }

    const cols = this.gridCols;
    const total = cols * this.gridRows;
    const startKey = sy * cols + sx;
    const goalKey = ty * cols + tx;
    if (startKey === goalKey) return [{ x: clampedX, y: clampedY }];

    const open = [startKey];
    const inOpen = new Uint8Array(total);
    const closed = new Uint8Array(total);
    const cameFrom = new Int32Array(total).fill(-1);
    const gScore = new Float32Array(total).fill(1e9);
    const fScore = new Float32Array(total).fill(1e9);

    gScore[startKey] = 0;
    fScore[startKey] = Math.hypot(tx - sx, ty - sy);
    inOpen[startKey] = 1;

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]
    ];

    let iterations = 0;
    while (open.length > 0 && iterations < 1800) {
      iterations++;
      let bestIdx = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        const f = fScore[open[i]];
        if (f < bestF) {
          bestF = f;
          bestIdx = i;
        }
      }

      const current = open[bestIdx];
      open[bestIdx] = open[open.length - 1];
      open.pop();
      inOpen[current] = 0;

      if (current === goalKey) {
        const path = [];
        let cur = current;
        while (cur !== -1 && cur !== startKey) {
          const cx = cur % cols;
          const cy = Math.floor(cur / cols);
          path.push({ x: cx * GRID_SIZE + GRID_SIZE * 0.5, y: cy * GRID_SIZE + GRID_SIZE * 0.5 });
          cur = cameFrom[cur];
        }
        path.reverse();
        if (path.length > 0 && this.isWalkable(clampedX, clampedY, 13)) {
          path[path.length - 1] = { x: clampedX, y: clampedY };
        }
        return path;
      }

      closed[current] = 1;
      const cx = current % cols;
      const cy = Math.floor(current / cols);

      for (const [dx, dy, cost] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this._isBlockedCell(nx, ny)) continue;
        if (dx !== 0 && dy !== 0) {
          if (this._isBlockedCell(cx + dx, cy) || this._isBlockedCell(cx, cy + dy)) continue;
        }
        const nKey = ny * cols + nx;
        if (closed[nKey]) continue;

        const tentativeG = gScore[current] + cost;
        if (tentativeG < gScore[nKey]) {
          cameFrom[nKey] = current;
          gScore[nKey] = tentativeG;
          fScore[nKey] = tentativeG + Math.hypot(tx - nx, ty - ny);
          if (!inOpen[nKey]) {
            open.push(nKey);
            inOpen[nKey] = 1;
          }
        }
      }
    }
    return [];
  }

  _isBlockedCell(gx, gy) {
    if (gx < 0 || gx >= this.gridCols || gy < 0 || gy >= this.gridRows) return true;
    return this.navGrid[gy * this.gridCols + gx] === 1;
  }

  _findNearestOpenCell(gx, gy) {
    for (let r = 1; r <= 10; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (!this._isBlockedCell(gx + dx, gy + dy)) {
            return { x: gx + dx, y: gy + dy };
          }
        }
      }
    }
    return null;
  }

  setClickMarker(x, y) {
    this.clickMarker = { x, y, life: 0.72, maxLife: 0.72 };
  }

  setDebugMode(on) {
    this.debugMode = Boolean(on);
  }

  setDebugPin(x, y) {
    this.debugPin = { x: Math.round(x), y: Math.round(y) };
  }

  findNearestInteractable(px, py, flags) {
    const candidates = [];

    for (const npc of this.npcs) {
      const d = Math.hypot(px - npc.x, py - npc.y);
      if (d < 80) {
        candidates.push({ type: 'npc', id: npc.id, x: npc.x, y: npc.y - 78, label: npc.bubble, dist: d, data: npc });
      }
    }

    for (const spot of this.hiddenSpots) {
      if (flags[spot.flag]) continue;
      const d = Math.hypot(px - spot.x, py - spot.y);
      if (d < 74) {
        candidates.push({ type: 'hidden', id: spot.id, x: spot.x, y: spot.y - 30, label: spot.bubble, dist: d, data: spot });
      }
    }

    const dpav = Math.hypot(px - this.pavilion.interactX, py - this.pavilion.interactY);
    if (dpav < 96) {
      candidates.push({
        type: 'pavilion',
        id: 'pavilion',
        x: this.pavilion.x,
        y: this.pavilion.y - 54,
        label: flags.pavilionEventDone ? '亭・小憩' : '亭・雙姝拌嘴',
        dist: dpav
      });
    }

    const dportal = Math.hypot(px - this.battlePortal.x, py - this.battlePortal.y);
    if (dportal < 92) {
      candidates.push({
        type: 'portal',
        id: 'bamboo_forest',
        x: this.battlePortal.x,
        y: this.battlePortal.y - 46,
        label: '戰・幽篁竹林',
        dist: dportal
      });
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0] || null;
  }

  spawnFootDust(x, y) {
    if (this.footDust.length > 36) this.footDust.shift();
    this.footDust.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 18,
      vy: -8 - Math.random() * 10,
      r: 3.2 + Math.random() * 2.5,
      life: 0.42,
      maxLife: 0.42
    });
  }

  update(dt) {
    for (const lf of this.leaves) {
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.spin * dt;
      if (lf.x < -20) lf.x = this.width + 16;
      if (lf.y > this.height + 20) lf.y = -16;
    }
    for (const m of this.mists) {
      m.x += m.speed * dt;
      if (m.speed > 0 && m.x - m.rx > this.width) m.x = -m.rx;
      if (m.speed < 0 && m.x + m.rx < 0) m.x = this.width + m.rx;
    }
    this.footDust = this.footDust.filter((d) => {
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += dt * 7;
      return d.life > 0;
    });
    if (this.clickMarker) {
      this.clickMarker.life -= dt;
      if (this.clickMarker.life <= 0) this.clickMarker = null;
    }
  }

  render(ctx, camX, camY, viewW, viewH, time, partyMembers, flags, activeInteractable) {
    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    // 1. 手繪水墨圖片底圖（無幾何草地／石板／圓餅樹）
    if (this.bgImage) {
      ctx.drawImage(this.bgImage, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#EFE5CC';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.fillStyle = '#7A583B';
      ctx.font = '700 18px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('正在載入青嵐村手繪水墨底圖…', this.width * 0.5, this.height * 0.5);
    }

    // 2. 氛圍層 A：溪水細微反光
    this._drawStreamShimmer(ctx, time);

    // 3. 點地自動尋路水墨漣漪與足下輕塵
    if (this.clickMarker) {
      const p = 1 - this.clickMarker.life / this.clickMarker.maxLife;
      ctx.save();
      ctx.strokeStyle = `rgba(59, 110, 104, ${(1 - p) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.clickMarker.x, this.clickMarker.y, 6 + p * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const d of this.footDust) {
      const p = d.life / d.maxLife;
      ctx.save();
      ctx.fillStyle = `rgba(218, 202, 168, ${(p * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r, d.r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. 幽篁竹林低調古風氣場環與隱藏點極微提示
    this._drawBattlePortalHint(ctx, time);
    this._drawHiddenGlints(ctx, flags, time);

    // 5. 人物依 Y 座標深度排序繪製（NPC + 主角三人組）
    const actors = [];
    for (const npc of this.npcs) {
      actors.push({
        sortY: npc.y,
        draw: () => {
          drawChibiSprite(ctx, npc.id, npc.x, npc.y, { dir: npc.dir, walkPhase: time * 0.9 });
          this._drawNameTag(ctx, npc.name, npc.x, npc.y + 15);
        }
      });
    }
    for (const m of partyMembers) {
      actors.push({
        sortY: m.y,
        draw: () => drawChibiSprite(ctx, m.id, m.x, m.y, m)
      });
    }
    actors.sort((a, b) => a.sortY - b.sortY);
    for (const a of actors) a.draw();

    // 5.5 拱形木橋前側欄杆前景遮擋層（人物過橋時自然遮住腳踝）
    if (this.bridgeRailImage) {
      ctx.drawImage(this.bridgeRailImage, 824, 525, 312, 103);
    }

    // 6. 氛圍層 B：動態飄移的半透明薄霧
    this._drawDriftingMist(ctx);

    // 7. 氛圍層 C：緩慢落下的枯葉與竹葉
    this._drawFallingLeaves(ctx, camX, camY, viewW, viewH);

    // 8. 互動浮動水墨氣泡
    if (activeInteractable) {
      this._drawInteractBubble(ctx, activeInteractable.x, activeInteractable.y, activeInteractable.label, time);
    }

    // 9. 碰撞除錯模式（?debug=1 或右上「除錯」按鈕開啟）
    if (this.debugMode) {
      this._drawDebugOverlay(ctx);
    }

    ctx.restore();
  }

  /**
   * 2.5D 模式專屬 2D 覆蓋層：將 NPC 名牌、互動水墨氣泡、點地漣漪、竹林路標與除錯線框精準投影於 3D 畫面之上
   */
  renderOverlay25D(ctx, stage25d, time, flags, activeInteractable) {
    ctx.save();

    // 1. 點地自動尋路水墨漣漪
    if (this.clickMarker) {
      const p = 1 - this.clickMarker.life / this.clickMarker.maxLife;
      const elev = this.getBridgeElevation(this.clickMarker.x, this.clickMarker.y) * 7.2;
      const pt = stage25d.projectVillagePoint(this.clickMarker.x, this.clickMarker.y, elev + 1);
      ctx.save();
      ctx.strokeStyle = `rgba(59, 110, 104, ${(1 - p) * 0.9})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(pt.sx, pt.sy, 8 + p * 24, (8 + p * 24) * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. 隱藏調查點微紅光點
    for (const spot of this.hiddenSpots) {
      if (flags[spot.flag]) continue;
      const pt = stage25d.projectVillagePoint(spot.x, spot.y, 12);
      const pulse = 0.3 + Math.sin(time * 3.6 + spot.x) * 0.25;
      ctx.fillStyle = `rgba(184, 59, 46, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 幽篁竹林・戰鬥路標
    const pPt = stage25d.projectVillagePoint(this.battlePortal.x, this.battlePortal.y + 32, 4);
    ctx.save();
    ctx.fillStyle = 'rgba(236, 223, 192, 0.92)';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(pPt.sx - 48, pPt.sy - 11, 96, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9E2F23';
    ctx.font = '700 11.5px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('幽篁竹林・戰鬥', pPt.sx, pPt.sy);
    ctx.restore();

    // 4. 村內 NPC 名牌
    for (const npc of this.npcs) {
      const pt = stage25d.projectVillagePoint(npc.x, npc.y + 12, 2);
      this._drawNameTag(ctx, npc.name, pt.sx, pt.sy);
    }

    // 5. 附近可互動水墨浮動氣泡
    if (activeInteractable) {
      const pt = stage25d.projectVillagePoint(activeInteractable.x, activeInteractable.y, 68);
      this._drawInteractBubble(ctx, pt.sx, pt.sy, activeInteractable.label, time);
    }

    // 6. 除錯模式：投影拱形木橋可通行帶與碰撞障礙區
    if (this.debugMode) {
      this._drawDebugOverlay25D(ctx, stage25d);
    }

    ctx.restore();
  }

  _drawDebugOverlay25D(ctx, stage25d) {
    ctx.save();
    for (const r of this.colliders) {
      const p1 = stage25d.projectVillagePoint(r.x, r.y, 1);
      const p2 = stage25d.projectVillagePoint(r.x + r.w, r.y, 1);
      const p3 = stage25d.projectVillagePoint(r.x + r.w, r.y + r.h, 1);
      const p4 = stage25d.projectVillagePoint(r.x, r.y + r.h, 1);
      ctx.fillStyle = 'rgba(184, 59, 46, 0.28)';
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(p3.sx, p3.sy);
      ctx.lineTo(p4.sx, p4.sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 拱形木橋精準可通行橋面（青綠拱帶）
    const b = this.bridgeSpec;
    ctx.fillStyle = 'rgba(30, 122, 86, 0.34)';
    ctx.strokeStyle = '#1E7A56';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = b.xMin; x <= b.xMax; x += 15) {
      const d = this.getBridgeDeckBounds(x);
      const pt = stage25d.projectVillagePoint(x, d.minY, d.archFactor * 7.2);
      if (x === b.xMin) ctx.moveTo(pt.sx, pt.sy);
      else ctx.lineTo(pt.sx, pt.sy);
    }
    for (let x = b.xMax; x >= b.xMin; x -= 15) {
      const d = this.getBridgeDeckBounds(x);
      const pt = stage25d.projectVillagePoint(x, d.maxY, d.archFactor * 7.2);
      ctx.lineTo(pt.sx, pt.sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (this.debugPin) {
      const pt = stage25d.projectVillagePoint(this.debugPin.x, this.debugPin.y, 2);
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.sx - 10, pt.sy);
      ctx.lineTo(pt.sx + 10, pt.sy);
      ctx.moveTo(pt.sx, pt.sy - 10);
      ctx.lineTo(pt.sx, pt.sy + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawStreamShimmer(ctx, time) {
    ctx.save();
    for (const z of this.waterZones) {
      for (let i = 0; i < 7; i++) {
        const phase = time * 1.4 + i * 1.37;
        const rx = z.x + ((i * 47 + Math.sin(phase * 0.6) * 14) % z.w);
        const ry = z.y + ((i * 33 + time * 14) % z.h);
        const alpha = (0.14 + Math.sin(phase * 2.2) * 0.1).toFixed(2);
        ctx.strokeStyle = `rgba(250, 245, 232, ${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx - 9, ry);
        ctx.quadraticCurveTo(rx, ry + 2.2, rx + 9, ry);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawDriftingMist(ctx) {
    ctx.save();
    for (const m of this.mists) {
      const grad = ctx.createRadialGradient(m.x, m.y, 12, m.x, m.y, Math.max(m.rx, m.ry));
      grad.addColorStop(0, `rgba(244, 237, 221, ${m.alpha})`);
      grad.addColorStop(1, 'rgba(244, 237, 221, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFallingLeaves(ctx, camX, camY, viewW, viewH) {
    ctx.save();
    for (const lf of this.leaves) {
      if (lf.x < camX - 24 || lf.x > camX + viewW + 24 || lf.y < camY - 24 || lf.y > camY + viewH + 24) {
        continue;
      }
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.len, lf.wid, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawBattlePortalHint(ctx, time) {
    const { x, y, radius } = this.battlePortal;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.55);
    ctx.strokeStyle = 'rgba(59, 110, 104, 0.58)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(236, 223, 192, 0.9)';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x - 48, y + 34, 96, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9E2F23';
    ctx.font = '700 11.5px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('幽篁竹林・戰鬥', x, y + 45);
    ctx.restore();
  }

  _drawHiddenGlints(ctx, flags, time) {
    ctx.save();
    for (const spot of this.hiddenSpots) {
      if (flags[spot.flag]) continue;
      const pulse = 0.25 + Math.sin(time * 3.6 + spot.x) * 0.22;
      ctx.fillStyle = `rgba(184, 59, 46, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y - 12, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawDebugOverlay(ctx) {
    ctx.save();
    // 紅色半透明障礙區
    for (const r of this.colliders) {
      ctx.fillStyle = 'rgba(184, 59, 46, 0.34)';
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 1.6;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      ctx.fillStyle = '#FFF8E8';
      ctx.font = '700 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${r.id} (${r.x},${r.y},${r.w}x${r.h})`, r.x + 4, r.y + 4);
    }

    // 拱形木橋可通行標示（青綠拱形虛線）
    const b = this.bridgeSpec;
    ctx.fillStyle = 'rgba(59, 110, 104, 0.28)';
    ctx.strokeStyle = '#1E7A56';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let x = b.xMin; x <= b.xMax; x += 15) {
      const d = this.getBridgeDeckBounds(x);
      if (x === b.xMin) ctx.moveTo(x, d.minY);
      else ctx.lineTo(x, d.minY);
    }
    for (let x = b.xMax; x >= b.xMin; x -= 15) {
      const d = this.getBridgeDeckBounds(x);
      ctx.lineTo(x, d.maxY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#124D36';
    ctx.font = '700 11px monospace';
    ctx.fillText('bridge_arch_deck', b.cx - 48, b.endMinY - b.archRise - 14);

    // 互動點座標標記
    const markers = [
      ...this.npcs.map((n) => ({ label: `NPC:${n.id}`, x: n.x, y: n.y, color: '#1D4ED8' })),
      ...this.hiddenSpots.map((s) => ({ label: s.id, x: s.x, y: s.y, color: '#B45309' })),
      { label: 'pavilion', x: this.pavilion.interactX, y: this.pavilion.interactY, color: '#047857' },
      { label: 'portal', x: this.battlePortal.x, y: this.battlePortal.y, color: '#7C2D12' }
    ];
    for (const m of markers) {
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 10.5px monospace';
      ctx.fillText(`${m.label}(${m.x},${m.y})`, m.x + 7, m.y - 4);
    }

    // 最後點擊的地圖座標十字標記
    if (this.debugPin) {
      const { x, y } = this.debugPin;
      ctx.strokeStyle = '#B83B2E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.stroke();

      const tag = `(${x}, ${y})`;
      ctx.font = '700 12px monospace';
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = 'rgba(31, 36, 40, 0.88)';
      ctx.fillRect(x + 10, y - 22, tw, 18);
      ctx.fillStyle = '#F4ECD8';
      ctx.fillText(tag, x + 15, y - 18);
    }

    ctx.restore();
  }

  _drawNameTag(ctx, name, x, y) {
    ctx.save();
    ctx.font = '700 11px "Noto Serif TC", serif';
    const w = ctx.measureText(name).width + 12;
    ctx.fillStyle = 'rgba(235, 221, 189, 0.88)';
    ctx.strokeStyle = 'rgba(78, 54, 34, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 9, w, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2B2017';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, y);
    ctx.restore();
  }

  _drawInteractBubble(ctx, x, y, text, time) {
    const bob = Math.sin(time * 4.5) * 3;
    ctx.save();
    ctx.font = '700 12px "Noto Serif TC", serif';
    const w = Math.max(68, ctx.measureText(text).width + 20);
    const bx = x - w * 0.5;
    const by = y - 24 + bob;

    ctx.fillStyle = 'rgba(238, 224, 190, 0.96)';
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 24, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 5, by + 24);
    ctx.lineTo(x, by + 30);
    ctx.lineTo(x + 5, by + 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9E2F23';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + 12);
    ctx.restore();
  }
}
