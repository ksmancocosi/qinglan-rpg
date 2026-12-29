/**
 * map.js — 青嵐村（1600x1100）宣紙青綠水墨地圖、碰撞系統、A* 點地尋路、NPC、涼亭事件與三處隱藏調查點
 */

import { drawChibiSprite } from './entities.js';

export const WORLD_W = 1600;
export const WORLD_H = 1100;
const GRID_SIZE = 24;
const GRID_COLS = Math.ceil(WORLD_W / GRID_SIZE);
const GRID_ROWS = Math.ceil(WORLD_H / GRID_SIZE);

export class QinglanVillageMap {
  constructor() {
    this.width = WORLD_W;
    this.height = WORLD_H;

    // 建築清單（含碰撞盒與繪製順序基準 y）
    this.buildings = [
      { id: 'chief_house', name: '村正宅', x: 185, y: 175, w: 225, h: 140, roofColor: '#3E4A4D' },
      { id: 'inn', name: '青嵐客棧', x: 500, y: 145, w: 250, h: 158, roofColor: '#334548', twoTier: true },
      { id: 'herb_shop', name: '濟世藥鋪', x: 195, y: 695, w: 225, h: 145, roofColor: '#3B5954' }
    ];

    // 聽風涼亭（亭心可互動觸發雙女角拌嘴）
    this.pavilion = {
      id: 'pavilion',
      name: '聽風涼亭',
      x: 1120,
      y: 315,
      radius: 68,
      interactX: 1120,
      interactY: 340
    };

    // 搖曳垂柳與古樹
    this.trees = [
      { x: 130, y: 470, r: 22, kind: 'willow' },
      { x: 455, y: 430, r: 20, kind: 'willow' },
      { x: 785, y: 310, r: 20, kind: 'willow' },
      { x: 780, y: 740, r: 22, kind: 'willow' },
      { x: 645, y: 810, r: 24, kind: 'ancient' }, // 古樹樹洞所在
      { x: 1005, y: 195, r: 21, kind: 'willow' },
      { x: 1265, y: 240, r: 22, kind: 'willow' },
      { x: 1045, y: 790, r: 23, kind: 'willow' },
      { x: 1245, y: 830, r: 22, kind: 'willow' }
    ];

    // 流動水墨小溪與可通行木橋
    this.stream = { x: 845, w: 92 };
    this.bridge = { x: 822, y: 505, w: 138, h: 102 };

    // 村口右側：幽篁竹林（戰鬥入口）
    this.battlePortal = {
      id: 'bamboo_forest',
      name: '幽篁竹林',
      x: 1455,
      y: 555,
      radius: 56
    };

    // 3 位可對話 NPC
    this.npcs = [
      { id: 'chief', name: '村長陳伯', x: 350, y: 382, dir: 'down', bubble: '談・村長' },
      { id: 'granny', name: '藥鋪柳婆婆', x: 358, y: 896, dir: 'down', bubble: '療・柳婆婆' },
      { id: 'storyteller', name: '說書墨翁', x: 630, y: 368, dir: 'down', bubble: '聽・說書' }
    ];

    // 3 處經典《天之痕》式隱藏調查點
    this.hiddenSpots = [
      {
        id: 'spot_jar',
        flag: 'spotJarDone',
        name: '屋後水缸',
        x: 152,
        y: 262,
        bubble: '查・水缸',
        kind: 'jar'
      },
      {
        id: 'spot_tree',
        flag: 'spotTreeDone',
        name: '古樹樹洞',
        x: 682,
        y: 832,
        bubble: '查・樹洞',
        kind: 'hollow'
      },
      {
        id: 'spot_stele',
        flag: 'spotSteleDone',
        name: '橋頭石碑',
        x: 792,
        y: 472,
        bubble: '查・石碑',
        kind: 'stele'
      }
    ];

    // 飄落花瓣粒子
    this.petals = [];
    for (let i = 0; i < 34; i++) {
      this.petals.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: -10 - Math.random() * 14,
        vy: 8 + Math.random() * 12,
        rot: Math.random() * Math.PI * 2,
        size: 3 + Math.random() * 2.8,
        color: i % 3 === 0 ? '#E3A4AC' : '#F4ECD8'
      });
    }

    // 點地自動尋路視覺水墨漣漪
    this.clickMarker = null;

    this.colliders = this._buildColliders();
    this.navGrid = this._buildNavGrid();
    this.groundCanvas = this._prerenderGround();
  }

  _buildColliders() {
    const rects = [];
    // 房屋主體碰撞盒（留出屋簷前緣讓人物可靠近門口）
    for (const b of this.buildings) {
      rects.push({ x: b.x + 8, y: b.y + 38, w: b.w - 16, h: b.h - 42 });
    }
    // 小溪上下段（木橋區間 505..607 留空可通行）
    rects.push({ x: this.stream.x - 4, y: 0, w: this.stream.w + 8, h: this.bridge.y - 2 });
    rects.push({
      x: this.stream.x - 4,
      y: this.bridge.y + this.bridge.h + 2,
      w: this.stream.w + 8,
      h: WORLD_H - (this.bridge.y + this.bridge.h)
    });
    // 大樹樹幹
    for (const t of this.trees) {
      rects.push({ x: t.x - t.r * 0.72, y: t.y - t.r * 0.55, w: t.r * 1.44, h: t.r * 1.1 });
    }
    // 涼亭中央石桌（周圍可自由環繞走動）
    rects.push({ x: this.pavilion.x - 20, y: this.pavilion.y - 14, w: 40, h: 28 });
    // 北側遠山坡界與四邊村界
    rects.push({ x: 0, y: 0, w: WORLD_W, h: 112 });
    return rects;
  }

  isWalkable(x, y, radius = 14) {
    if (x < 44 || x > WORLD_W - 44 || y < 118 || y > WORLD_H - 46) return false;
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

  _buildNavGrid() {
    const grid = new Uint8Array(GRID_COLS * GRID_ROWS);
    for (let gy = 0; gy < GRID_ROWS; gy++) {
      for (let gx = 0; gx < GRID_COLS; gx++) {
        const wx = gx * GRID_SIZE + GRID_SIZE * 0.5;
        const wy = gy * GRID_SIZE + GRID_SIZE * 0.5;
        grid[gy * GRID_COLS + gx] = this.isWalkable(wx, wy, 13) ? 0 : 1;
      }
    }
    return grid;
  }

  /**
   * 8 方向 A* 網格自動尋路（點擊地圖任意點繞過房屋與小溪過橋走過去）
   */
  findPath(startX, startY, targetX, targetY) {
    const clampedX = Math.max(48, Math.min(WORLD_W - 48, targetX));
    const clampedY = Math.max(122, Math.min(WORLD_H - 50, targetY));

    let sx = Math.floor(startX / GRID_SIZE);
    let sy = Math.floor(startY / GRID_SIZE);
    let tx = Math.floor(clampedX / GRID_SIZE);
    let ty = Math.floor(clampedY / GRID_SIZE);

    // 若目標點落在障礙物內，尋找最近的可行走格子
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

    const startKey = sy * GRID_COLS + sx;
    const goalKey = ty * GRID_COLS + tx;
    if (startKey === goalKey) return [{ x: clampedX, y: clampedY }];

    const open = [startKey];
    const inOpen = new Uint8Array(GRID_COLS * GRID_ROWS);
    const closed = new Uint8Array(GRID_COLS * GRID_ROWS);
    const cameFrom = new Int32Array(GRID_COLS * GRID_ROWS).fill(-1);
    const gScore = new Float32Array(GRID_COLS * GRID_ROWS).fill(1e9);
    const fScore = new Float32Array(GRID_COLS * GRID_ROWS).fill(1e9);

    gScore[startKey] = 0;
    fScore[startKey] = Math.hypot(tx - sx, ty - sy);
    inOpen[startKey] = 1;

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]
    ];

    let iterations = 0;
    while (open.length > 0 && iterations < 1600) {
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
          const cx = cur % GRID_COLS;
          const cy = Math.floor(cur / GRID_COLS);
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
      const cx = current % GRID_COLS;
      const cy = Math.floor(current / GRID_COLS);

      for (const [dx, dy, cost] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this._isBlockedCell(nx, ny)) continue;
        // 避免貼角穿牆
        if (dx !== 0 && dy !== 0) {
          if (this._isBlockedCell(cx + dx, cy) || this._isBlockedCell(cx, cy + dy)) continue;
        }
        const nKey = ny * GRID_COLS + nx;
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
    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return true;
    return this.navGrid[gy * GRID_COLS + gx] === 1;
  }

  _findNearestOpenCell(gx, gy) {
    for (let r = 1; r <= 8; r++) {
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
    this.clickMarker = { x, y, life: 0.75, maxLife: 0.75 };
  }

  /**
   * 查詢主角附近最優先的可互動對象（NPC、涼亭事件、隱藏點、幽篁竹林入口）
   */
  findNearestInteractable(px, py, flags) {
    const candidates = [];

    for (const npc of this.npcs) {
      const d = Math.hypot(px - npc.x, py - npc.y);
      if (d < 78) {
        candidates.push({ type: 'npc', id: npc.id, x: npc.x, y: npc.y - 46, label: npc.bubble, dist: d, data: npc });
      }
    }

    for (const spot of this.hiddenSpots) {
      if (flags[spot.flag]) continue;
      const d = Math.hypot(px - spot.x, py - spot.y);
      if (d < 74) {
        candidates.push({ type: 'hidden', id: spot.id, x: spot.x, y: spot.y - 34, label: spot.bubble, dist: d, data: spot });
      }
    }

    const dpav = Math.hypot(px - this.pavilion.interactX, py - this.pavilion.interactY);
    if (dpav < 96) {
      candidates.push({
        type: 'pavilion',
        id: 'pavilion',
        x: this.pavilion.x,
        y: this.pavilion.y - 72,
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
        y: this.battlePortal.y - 54,
        label: '戰・幽篁竹林',
        dist: dportal
      });
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0] || null;
  }

  /**
   * 預先繪製 1600x1100 宣紙青綠水墨底圖，確保手機 60fps 絲滑捲動
   */
  _prerenderGround() {
    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const ctx = c.getContext('2d');

    // 1. 宣紙溫暖底色
    ctx.fillStyle = '#F2E9D3';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 宣紙纖維紋理
    ctx.strokeStyle = 'rgba(122, 88, 59, 0.055)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 420; i++) {
      const fx = Math.random() * WORLD_W;
      const fy = Math.random() * WORLD_H;
      const len = 18 + Math.random() * 55;
      const ang = (Math.random() - 0.5) * 0.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // 2. 青綠山水暈染草地塊（水墨潑彩質感）
    const patches = [
      [280, 480, 290, 175, 'rgba(109, 155, 143, 0.24)'],
      [620, 620, 240, 190, 'rgba(109, 155, 143, 0.2)'],
      [1150, 420, 260, 210, 'rgba(59, 110, 104, 0.18)'],
      [1180, 790, 290, 185, 'rgba(109, 155, 143, 0.24)'],
      [1460, 560, 210, 320, 'rgba(59, 110, 104, 0.28)'],
      [260, 910, 250, 150, 'rgba(109, 155, 143, 0.22)']
    ];
    for (const [px, py, rx, ry, col] of patches) {
      const g = ctx.createRadialGradient(px, py, 16, px, py, Math.max(rx, ry));
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(109, 155, 143, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 北側遠山青綠水墨輪廓
    const drawHill = (points, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const [hx, hy] of points) ctx.lineTo(hx, hy);
      ctx.lineTo(WORLD_W, 0);
      ctx.closePath();
      ctx.fill();
    };
    drawHill([[0, 115], [220, 70], [490, 108], [760, 60], [1080, 105], [1380, 58], [1600, 104]], 'rgba(109, 155, 143, 0.45)');
    drawHill([[0, 88], [160, 112], [410, 74], [690, 110], [990, 72], [1290, 112], [1600, 80]], 'rgba(59, 110, 104, 0.55)');

    // 4. 蜿蜒石板村道
    ctx.save();
    ctx.strokeStyle = '#DDD0B2';
    ctx.lineWidth = 76;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(220, 555);
    ctx.quadraticCurveTo(520, 535, 890, 555);
    ctx.quadraticCurveTo(1180, 570, 1445, 555);
    ctx.stroke();

    // 支路：連通村長宅、客棧、藥鋪與涼亭
    ctx.lineWidth = 54;
    ctx.beginPath();
    ctx.moveTo(350, 355);
    ctx.lineTo(350, 865);
    ctx.moveTo(625, 330);
    ctx.lineTo(625, 555);
    ctx.moveTo(1120, 350);
    ctx.lineTo(1120, 560);
    ctx.stroke();

    // 石板縫紋理
    ctx.fillStyle = 'rgba(122, 88, 59, 0.14)';
    ctx.strokeStyle = 'rgba(90, 63, 41, 0.22)';
    ctx.lineWidth = 1;
    for (let sx = 210; sx <= 1410; sx += 38) {
      if (sx > 820 && sx < 955) continue;
      const sy = 552 + Math.sin(sx * 0.008) * 10;
      ctx.beginPath();
      ctx.roundRect(sx, sy - 16, 26, 14, 4);
      ctx.roundRect(sx + 8, sy + 3, 24, 13, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 5. 水墨青嵐小溪河床
    const sx = this.stream.x;
    const sw = this.stream.w;
    const riverGrad = ctx.createLinearGradient(sx, 0, sx + sw, 0);
    riverGrad.addColorStop(0, '#5A857C');
    riverGrad.addColorStop(0.5, '#7FAEA3');
    riverGrad.addColorStop(1, '#4C746C');
    ctx.fillStyle = riverGrad;
    ctx.fillRect(sx, 0, sw, WORLD_H);

    // 溪岸淡墨石塊
    ctx.strokeStyle = '#3B6E68';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, WORLD_H);
    ctx.moveTo(sx + sw, 0);
    ctx.lineTo(sx + sw, WORLD_H);
    ctx.stroke();

    // 6. 橫跨小溪的木橋
    const br = this.bridge;
    ctx.fillStyle = '#8F6A48';
    ctx.strokeStyle = '#4B3321';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(br.x, br.y, br.w, br.h, 6);
    ctx.fill();
    ctx.stroke();

    // 木板紋與紅褐橋欄
    ctx.strokeStyle = 'rgba(75, 51, 33, 0.5)';
    ctx.lineWidth = 1.4;
    for (let bx = br.x + 12; bx < br.x + br.w - 6; bx += 14) {
      ctx.beginPath();
      ctx.moveTo(bx, br.y + 6);
      ctx.lineTo(bx, br.y + br.h - 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#7A583B';
    ctx.fillRect(br.x - 2, br.y - 5, br.w + 4, 10);
    ctx.fillRect(br.x - 2, br.y + br.h - 5, br.w + 4, 10);
    ctx.fillStyle = '#B83B2E';
    for (const px of [br.x + 4, br.x + br.w * 0.5, br.x + br.w - 4]) {
      ctx.beginPath();
      ctx.arc(px, br.y, 4.5, 0, Math.PI * 2);
      ctx.arc(px, br.y + br.h, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. 村內小草筆觸點綴
    ctx.strokeStyle = 'rgba(59, 110, 104, 0.45)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 120; i++) {
      const gx = 70 + Math.random() * (WORLD_W - 140);
      const gy = 140 + Math.random() * (WORLD_H - 200);
      if (gx > sx - 12 && gx < sx + sw + 12) continue;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 7);
      ctx.stroke();
    }

    return c;
  }

  update(dt) {
    for (const p of this.petals) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 1.4;
      if (p.x < -20) p.x = WORLD_W + 15;
      if (p.y > WORLD_H + 20) p.y = -15;
    }
    if (this.clickMarker) {
      this.clickMarker.life -= dt;
      if (this.clickMarker.life <= 0) this.clickMarker = null;
    }
  }

  render(ctx, camX, camY, viewW, viewH, time, partyMembers, flags, activeInteractable) {
    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    // 1. 靜態宣紙水墨底圖
    ctx.drawImage(this.groundCanvas, 0, 0);

    // 2. 流動水墨小溪水波紋
    this._drawStreamRipples(ctx, time);

    // 3. 點地自動尋路水墨漣漪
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

    // 4. 幽篁竹林水墨戰鬥入口光環（位於地面層）
    this._drawBattlePortal(ctx, time);

    // 5. 收集全部深度排序物件（建築、涼亭、垂柳、隱藏道具、NPC、主角三人組）
    const drawables = [];

    for (const b of this.buildings) {
      drawables.push({ sortY: b.y + b.h, draw: () => this._drawBuilding(ctx, b, time) });
    }
    drawables.push({ sortY: this.pavilion.y + 42, draw: () => this._drawPavilion(ctx, time) });

    for (const t of this.trees) {
      drawables.push({ sortY: t.y + 10, draw: () => this._drawTree(ctx, t, time) });
    }
    for (const spot of this.hiddenSpots) {
      drawables.push({
        sortY: spot.y + 6,
        draw: () => this._drawHiddenSpot(ctx, spot, Boolean(flags[spot.flag]), time)
      });
    }
    for (const npc of this.npcs) {
      drawables.push({
        sortY: npc.y,
        draw: () => {
          drawChibiSprite(ctx, npc.id, npc.x, npc.y, { dir: npc.dir, walkPhase: time * 0.7 });
          this._drawNameTag(ctx, npc.name, npc.x, npc.y + 14);
        }
      });
    }
    for (const m of partyMembers) {
      drawables.push({
        sortY: m.y,
        draw: () => drawChibiSprite(ctx, m.id, m.x, m.y, m)
      });
    }

    // 右側幽篁竹林前景竹影
    drawables.push({ sortY: WORLD_H + 50, draw: () => this._drawBambooGroveEdge(ctx, time) });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawables) item.draw();

    // 6. 飄落花瓣
    for (const p of this.petals) {
      if (p.x < camX - 30 || p.x > camX + viewW + 30 || p.y < camY - 30 || p.y > camY + viewH + 30) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. 靠近互動物件時頭頂浮現的水墨小氣泡提示
    if (activeInteractable) {
      this._drawInteractBubble(ctx, activeInteractable.x, activeInteractable.y, activeInteractable.label, time);
    }

    ctx.restore();
  }

  _drawStreamRipples(ctx, time) {
    const sx = this.stream.x;
    const sw = this.stream.w;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 236, 216, 0.42)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 16; i++) {
      const y = ((i * 75 + time * 32) % (WORLD_H + 40)) - 20;
      if (y > this.bridge.y - 6 && y < this.bridge.y + this.bridge.h + 6) continue;
      const x = sx + 16 + ((i * 29) % (sw - 32));
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.quadraticCurveTo(x, y + 4, x + 10, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBuilding(ctx, b, time) {
    ctx.save();
    // 牆體宣紙粉牆與木柱
    ctx.fillStyle = '#EFE6D2';
    ctx.strokeStyle = '#3C322A';
    ctx.lineWidth = 2;
    ctx.fillRect(b.x + 14, b.y + 52, b.w - 28, b.h - 54);
    ctx.strokeRect(b.x + 14, b.y + 52, b.w - 28, b.h - 54);

    // 木格窗與木門
    ctx.fillStyle = '#7A583B';
    const doorW = 36;
    const doorX = b.x + b.w * 0.5 - doorW * 0.5;
    ctx.fillRect(doorX, b.y + b.h - 46, doorW, 44);
    ctx.strokeRect(doorX, b.y + b.h - 46, doorW, 44);

    // 雙側花格窗
    ctx.fillStyle = '#C9B896';
    ctx.fillRect(b.x + 30, b.y + 78, 34, 28);
    ctx.strokeRect(b.x + 30, b.y + 78, 34, 28);
    ctx.fillRect(b.x + b.w - 64, b.y + 78, 34, 28);
    ctx.strokeRect(b.x + b.w - 64, b.y + 78, 34, 28);

    // 飛簷黛瓦屋頂
    const drawRoof = (rx, ry, rw, rh) => {
      ctx.fillStyle = b.roofColor;
      ctx.strokeStyle = '#1F2428';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx - 14, ry + rh);
      ctx.quadraticCurveTo(rx + rw * 0.12, ry + rh * 0.3, rx + rw * 0.22, ry);
      ctx.lineTo(rx + rw * 0.78, ry);
      ctx.quadraticCurveTo(rx + rw * 0.88, ry + rh * 0.3, rx + rw + 14, ry + rh);
      ctx.quadraticCurveTo(rx + rw * 0.5, ry + rh - 8, rx - 14, ry + rh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 瓦楞線
      ctx.strokeStyle = 'rgba(244, 236, 216, 0.2)';
      ctx.lineWidth = 1.2;
      for (let x = rx + 18; x < rx + rw - 14; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, ry + 5);
        ctx.lineTo(x, ry + rh - 6);
        ctx.stroke();
      }
    };

    drawRoof(b.x, b.y + 18, b.w, 46);
    if (b.twoTier) {
      drawRoof(b.x + 28, b.y - 12, b.w - 56, 36);
      // 客棧輕晃紅燈籠
      const sway = Math.sin(time * 2.4) * 3;
      ctx.fillStyle = '#B83B2E';
      ctx.beginPath();
      ctx.ellipse(b.x + 26 + sway, b.y + 74, 7, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(b.x + b.w - 26 + sway, b.y + 74, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 匾額
    const plaqueW = Math.max(58, b.name.length * 16 + 14);
    ctx.fillStyle = '#5A3F29';
    ctx.fillRect(b.x + b.w * 0.5 - plaqueW * 0.5, b.y + 52, plaqueW, 20);
    ctx.strokeStyle = '#D7C299';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(b.x + b.w * 0.5 - plaqueW * 0.5, b.y + 52, plaqueW, 20);
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 12px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.name, b.x + b.w * 0.5, b.y + 62);
    ctx.restore();
  }

  _drawPavilion(ctx, time) {
    const { x, y } = this.pavilion;
    ctx.save();
    // 八角青石臺基
    ctx.fillStyle = '#D8CCB0';
    ctx.strokeStyle = '#5A4A3A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 66, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 石桌
    ctx.fillStyle = '#C7BAA0';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 四根硃砂木柱
    ctx.strokeStyle = '#8E281E';
    ctx.lineWidth = 6;
    for (const dx of [-46, -20, 20, 46]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + 14);
      ctx.lineTo(x + dx, y - 48);
      ctx.stroke();
    }

    // 飛簷亭頂
    ctx.fillStyle = '#3B6E68';
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 74, y - 42);
    ctx.quadraticCurveTo(x - 24, y - 62, x, y - 92);
    ctx.quadraticCurveTo(x + 24, y - 62, x + 74, y - 42);
    ctx.quadraticCurveTo(x, y - 50, x - 74, y - 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 亭頂寶珠
    ctx.fillStyle = '#B68C3E';
    ctx.beginPath();
    ctx.arc(x, y - 94, 5, 0, Math.PI * 2);
    ctx.fill();

    // 亭匾
    ctx.fillStyle = '#5A3F29';
    ctx.fillRect(x - 28, y - 54, 56, 17);
    ctx.fillStyle = '#F4ECD8';
    ctx.font = '700 11px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('聽風亭', x, y - 45.5);

    // 飄動絲帶點綴
    const sway = Math.sin(time * 2.5) * 4;
    ctx.strokeStyle = 'rgba(184, 59, 46, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 68, y - 42);
    ctx.quadraticCurveTo(x + 70 + sway, y - 24, x + 66 + sway * 1.4, y - 10);
    ctx.stroke();
    ctx.restore();
  }

  _drawTree(ctx, t, time) {
    ctx.save();
    // 樹影
    ctx.fillStyle = 'rgba(31, 36, 40, 0.16)';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 8, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // 虬曲樹幹
    ctx.strokeStyle = '#5A3F29';
    ctx.lineWidth = t.kind === 'ancient' ? 14 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y + 6);
    ctx.quadraticCurveTo(t.x - 6, t.y - 24, t.x + 2, t.y - 54);
    ctx.stroke();

    // 樹洞（古樹隱藏調查點視覺線索）
    if (t.kind === 'ancient') {
      ctx.fillStyle = '#241B14';
      ctx.beginPath();
      ctx.ellipse(t.x + 1, t.y - 12, 4.5, 6.5, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 青綠墨染樹冠
    const sway = Math.sin(time * 1.9 + t.x * 0.01) * 4;
    const blobs = [
      [0, -64, 34, '#3B6E68'],
      [-22, -52, 24, '#56877D'],
      [22, -54, 25, '#6D9B8F'],
      [0, -76, 22, '#6D9B8F']
    ];
    for (const [dx, dy, r, col] of blobs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(t.x + dx + sway * 0.35, t.y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 搖曳垂柳柳條
    ctx.strokeStyle = 'rgba(59, 110, 104, 0.72)';
    ctx.lineWidth = 1.8;
    for (let i = -3; i <= 3; i++) {
      const bx = t.x + i * 10;
      const by = t.y - 46;
      const len = 34 + Math.abs(i % 2) * 14;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway, by + len * 0.55, bx + sway * 1.6, by + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHiddenSpot(ctx, spot, done, time) {
    ctx.save();
    if (spot.kind === 'jar') {
      // 屋後陶製大水缸
      ctx.fillStyle = '#6E5540';
      ctx.strokeStyle = '#2B221B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y - 8, 14, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5F8C84';
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y - 16, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (spot.kind === 'stele') {
      // 橋頭青石古碑
      ctx.fillStyle = '#B8B09D';
      ctx.strokeStyle = '#3C4349';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(spot.x - 10, spot.y - 30, 20, 30, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3C4349';
      ctx.fillRect(spot.x - 14, spot.y - 4, 28, 6);
    } else {
      // 古樹樹洞旁的微光石苔標記
      ctx.fillStyle = '#6D9B8F';
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y - 2, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 尚未拾取時以極淡雅的宣紙微光閃點暗示，絕不浮誇霓虹
    if (!done) {
      const pulse = 0.35 + Math.sin(time * 4 + spot.x) * 0.3;
      ctx.fillStyle = `rgba(184, 59, 46, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y - 22, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBattlePortal(ctx, time) {
    const { x, y, radius } = this.battlePortal;
    ctx.save();
    ctx.translate(x, y);

    // 旋轉墨玉青綠法環
    ctx.rotate(time * 0.7);
    ctx.strokeStyle = 'rgba(59, 110, 104, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(184, 59, 46, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 幽篁竹林路碑文字
    ctx.save();
    ctx.fillStyle = 'rgba(244, 236, 216, 0.9)';
    ctx.strokeStyle = '#7A583B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 52, y + 42, 104, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B83B2E';
    ctx.font = '700 12px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('幽篁竹林・戰鬥', x, y + 54);
    ctx.restore();
  }

  _drawBambooGroveEdge(ctx, time) {
    ctx.save();
    const sway = Math.sin(time * 1.5) * 5;
    const stems = [
      [1520, 410, 165], [1552, 460, 180], [1508, 690, 175],
      [1548, 725, 190], [1530, 310, 160], [1565, 610, 185]
    ];
    for (const [bx, by, h] of stems) {
      ctx.strokeStyle = '#3B6E68';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway * 0.4, by - h * 0.5, bx + sway, by - h);
      ctx.stroke();

      // 竹葉簇
      ctx.fillStyle = 'rgba(59, 110, 104, 0.78)';
      for (let k = 0; k < 3; k++) {
        const ly = by - h * (0.45 + k * 0.24);
        const lx = bx + sway * (0.45 + k * 0.24);
        ctx.beginPath();
        ctx.ellipse(lx - 14, ly, 15, 4, -0.35, 0, Math.PI * 2);
        ctx.ellipse(lx + 14, ly - 5, 15, 4, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 村口流動水墨薄霧
    const mistX = 1485 + Math.sin(time * 0.6) * 18;
    const mistGrad = ctx.createRadialGradient(mistX, 555, 20, mistX, 555, 145);
    mistGrad.addColorStop(0, 'rgba(244, 236, 216, 0.52)');
    mistGrad.addColorStop(1, 'rgba(244, 236, 216, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(1340, 380, 260, 350);
    ctx.restore();
  }

  _drawNameTag(ctx, name, x, y) {
    ctx.save();
    ctx.font = '700 11px "Noto Serif TC", serif';
    const w = ctx.measureText(name).width + 12;
    ctx.fillStyle = 'rgba(244, 236, 216, 0.84)';
    ctx.strokeStyle = 'rgba(122, 88, 59, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 9, w, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1F2428';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, y);
    ctx.restore();
  }

  _drawInteractBubble(ctx, x, y, text, time) {
    const bob = Math.sin(time * 5) * 3;
    ctx.save();
    ctx.font = '700 12px "Noto Serif TC", serif';
    const w = Math.max(66, ctx.measureText(text).width + 20);
    const bx = x - w * 0.5;
    const by = y - 24 + bob;

    ctx.fillStyle = 'rgba(244, 236, 216, 0.96)';
    ctx.strokeStyle = '#B83B2E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 24, 12);
    ctx.fill();
    ctx.stroke();

    // 小尾巴
    ctx.beginPath();
    ctx.moveTo(x - 5, by + 24);
    ctx.lineTo(x, by + 30);
    ctx.lineTo(x + 5, by + 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B83B2E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + 12);
    ctx.restore();
  }
}
