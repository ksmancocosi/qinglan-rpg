/**
 * stage25d.js — 統一 Three.js 真 2.5D（HD-2D）舞台引擎
 * 共用單一 WebGLRenderer（省手機記憶體、60fps 流暢）：
 *  1. 2.5D 青嵐村探索箱庭（傾斜 2.5D 水墨地形、直立 4 向逐格行走立牌角色、立體拱橋前欄杆遮擋、3D 薄霧／落葉／斜陽／竹林傳送陣、Raycaster 精準點地尋路）
 *  2. 2.5D FF7 幽篁竹林立體戰場（平鋪 3D 石板苔蘚地面、弧形遠景山水竹林天幕、多層前後景立體竹叢視差、直立 3D 英雄與妖怪、真 3D FF7 環繞與過肩戰鬥運鏡！）
 */

import * as THREE from './lib/three.module.min.js?v=4.0';

const DIR_ROW_MAP = { down: 0, left: 1, right: 2, up: 3 };

function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(20, 16, 12, 0.56)');
  g.addColorStop(0.55, 'rgba(20, 16, 12, 0.28)');
  g.addColorStop(1, 'rgba(20, 16, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 64, 8, 128, 64, 120);
  g.addColorStop(0, 'rgba(244, 236, 216, 0.55)');
  g.addColorStop(0.6, 'rgba(234, 224, 200, 0.22)');
  g.addColorStop(1, 'rgba(234, 224, 200, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createPortalRingTexture(colorA = '#3B6E68', colorB = '#D4A84E') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  ctx.strokeStyle = colorA;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = colorB;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = colorA;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.moveTo(Math.cos(a1) * 84, Math.sin(a1) * 84);
    ctx.lineTo(Math.cos(a2) * 84, Math.sin(a2) * 84);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createLotusTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.rotate((i / 10) * Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(93, 156, 137, 0.78)' : 'rgba(227, 152, 162, 0.72)';
    ctx.strokeStyle = '#3B6E68';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(54, -30, 114, 0);
    ctx.quadraticCurveTo(54, 30, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(244, 236, 216, 0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createInkBambooTexture() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 512);

  // 兩根錯落水墨翠竹竿
  const stalks = [
    { x: 66, w: 13, col: '#2D4E45', hi: '#5A8476' },
    { x: 102, w: 9, col: '#3B6257', hi: '#6F998A' }
  ];
  for (const st of stalks) {
    const grad = ctx.createLinearGradient(st.x - st.w, 0, st.x + st.w, 0);
    grad.addColorStop(0, '#1D332D');
    grad.addColorStop(0.45, st.hi);
    grad.addColorStop(1, st.col);
    ctx.fillStyle = grad;
    ctx.fillRect(st.x - st.w * 0.5, 0, st.w, 512);
    // 竹節
    ctx.strokeStyle = '#192924';
    ctx.lineWidth = 2.4;
    for (let y = 55; y < 500; y += 72) {
      ctx.beginPath();
      ctx.moveTo(st.x - st.w * 0.65, y);
      ctx.lineTo(st.x + st.w * 0.65, y);
      ctx.stroke();
    }
  }

  // 寫意水墨竹葉叢
  const leafClusters = [
    [66, 95, -1], [102, 130, 1], [66, 210, 1], [102, 265, -1], [66, 340, -1], [102, 405, 1]
  ];
  for (const [lx, ly, side] of leafClusters) {
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.translate(lx, ly);
      const ang = side * (0.25 + k * 0.24) + (side < 0 ? Math.PI : 0);
      ctx.rotate(ang);
      ctx.fillStyle = k % 2 === 0 ? 'rgba(42, 74, 65, 0.88)' : 'rgba(72, 114, 98, 0.82)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(22, -7, 48 + k * 4, 2);
      ctx.quadraticCurveTo(20, 7, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class InkStage25D {
  constructor(canvas) {
    this.canvas = canvas;
    this.enabled = false;
    this.mode = 'village'; // 'village' | 'battle'
    this.width = 960;
    this.height = 540;

    this.renderer = null;
    this.loader = new THREE.TextureLoader();
    this.raycaster = new THREE.Raycaster();
    this._tmpVec = new THREE.Vector3();

    // 村莊 2.5D 場景物件
    this.villageScene = null;
    this.villageCamera = null;
    this.villageGround = null;
    this.villageActors = new Map();
    this.villageBridgeRail = null;
    this.villagePortal = null;
    this.villageMists = [];
    this.villageLeaves = [];
    this.vCamPos = new THREE.Vector3(46, 36, 108);
    this.vCamLook = new THREE.Vector3(46, 1.5, 55);

    // 戰鬥 2.5D 場景物件
    this.battleScene = null;
    this.battleCamera = null;
    this.battleAllyNodes = new Map();
    this.battleEnemyNodes = new Map();
    this.battleLeaves = [];
    this.battleFrostMesh = null;
    this.battleLotusMesh = null;
    this.battleRings = [];
    this.bCamPos = new THREE.Vector3(0, 4.6, 13.0);
    this.bCamTargetPos = new THREE.Vector3(0, 4.6, 13.0);
    this.bCamLook = new THREE.Vector3(0, 1.4, 0.2);
    this.bCamTargetLook = new THREE.Vector3(0, 1.4, 0.2);
    this.bShakeTime = 0;
    this.bShakeMag = 0;

    if (!canvas) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.setClearColor(0xe6dcc4, 1);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      this.shadowTex = createSoftShadowTexture();
      this.mistTex = createMistTexture();
      this.portalTex = createPortalRingTexture('#3B6E68', '#D4A84E');
      this.frostTex = createPortalRingTexture('#3E7791', '#D6EEF7');
      this.lotusTex = createLotusTexture();
      this.bambooTex = createInkBambooTexture();

      this._initVillageScene();
      this._initBattleScene();
      this.enabled = true;
    } catch (err) {
      console.warn('[InkStage25D] WebGL 不可用，自動維持 2D 渲染：', err);
      this.enabled = false;
      canvas.hidden = true;
    }
  }

  _loadSRGBTexture(url, opts = {}) {
    const tex = this.loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (opts.repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    if (opts.sheet4x4) {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(0.25, 0.25);
      tex.offset.set(0, 0.75);
    }
    return tex;
  }

  resize(w, h) {
    this.width = Math.max(2, Math.floor(w));
    this.height = Math.max(2, Math.floor(h));
    if (!this.enabled || !this.renderer) return;
    this.renderer.setSize(this.width, this.height, false);
    const aspect = this.width / this.height;
    this.villageCamera.aspect = aspect;
    this.villageCamera.updateProjectionMatrix();
    this.battleCamera.aspect = aspect;
    this.battleCamera.updateProjectionMatrix();
  }

  setMode(mode) {
    this.mode = mode === 'battle' ? 'battle' : 'village';
    if (this.enabled && this.renderer) {
      this.renderer.setClearColor(this.mode === 'battle' ? 0xdcd2b8 : 0xeae0c8, 1);
    }
  }

  /* ==================== 1. 2.5D 青嵐村探索箱庭 ==================== */

  _initVillageScene() {
    this.villageScene = new THREE.Scene();
    this.villageScene.fog = new THREE.FogExp2(0xeae0c8, 0.0034);

    // 2.5D HD-2D 斜俯視攝影機（fov 29°，兼具立體透視縱深與不扭曲手繪建築比例）
    this.villageCamera = new THREE.PerspectiveCamera(29, 16 / 9, 1, 360);

    // 160x90 水墨青嵐村地面（1 世界單位 = 10px 地圖座標）
    const mapTex = this._loadSRGBTexture('./assets/maps/qinglan_bg.webp?v=4.0');
    const groundGeo = new THREE.PlaneGeometry(160, 90);
    const groundMat = new THREE.MeshBasicMaterial({ map: mapTex });
    this.villageGround = new THREE.Mesh(groundGeo, groundMat);
    this.villageGround.rotation.x = -Math.PI / 2;
    this.villageGround.position.set(80, 0, 45);
    this.villageScene.add(this.villageGround);

    // 拱形木橋「前側木欄杆」立體遮擋牌（讓過橋人物行走在橋面上時，腳踝自然被前欄杆遮擋！）
    const railTex = this._loadSRGBTexture('./assets/maps/qinglan_bridge_rail.webp?v=4.0');
    const railMat = new THREE.MeshBasicMaterial({
      map: railTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide
    });
    const railMesh = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 10.3), railMat);
    // 貼齊木橋前緣座標（x=980, y=584），以輕微仰角立於橋前緣
    railMesh.position.set(98.0, 2.3, 58.6);
    railMesh.rotation.x = -0.34;
    railMesh.renderOrder = 10;
    this.villageBridgeRail = railMesh;
    this.villageScene.add(railMesh);

    // 幽篁竹林 3D 旋轉八卦傳送陣
    const portalMat = new THREE.MeshBasicMaterial({
      map: this.portalTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    this.villagePortal = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), portalMat);
    this.villagePortal.rotation.x = -Math.PI / 2;
    this.villagePortal.position.set(145.5, 0.12, 41.5);
    this.villageScene.add(this.villagePortal);

    // 建立 3 位主角（4x4 行走表）與 3 位 NPC 直立 2.5D 立牌
    const heroIds = [
      { id: 'hero', w: 6.4, h: 8.0 },
      { id: 'shen', w: 6.2, h: 7.8 },
      { id: 'lin', w: 5.9, h: 7.4 }
    ];
    for (const h of heroIds) {
      this._createVillageActor(h.id, `./assets/sprites/${h.id}_sheet.webp?v=4.0`, h.w, h.h, true);
    }
    const npcDefs = [
      { id: 'chief', file: 'npc_elder', w: 5.6, h: 7.5 },
      { id: 'storyteller', file: 'npc_storyteller', w: 5.6, h: 7.5 },
      { id: 'granny', file: 'npc_granny', w: 5.4, h: 7.2 }
    ];
    for (const n of npcDefs) {
      this._createVillageActor(n.id, `./assets/sprites/${n.file}.webp?v=4.0`, n.w, n.h, false);
    }

    // 3D 漂浮山嵐薄霧
    const mistCoords = [
      [28, 3.6, 24, 34, 14, 0.9],
      [96, 4.2, 28, 38, 16, 0.7],
      [142, 4.8, 39, 30, 18, 1.1],
      [135, 3.8, 56, 28, 14, -0.8],
      [75, 3.2, 68, 26, 12, 0.6]
    ];
    for (const [mx, my, mz, mw, mh, spd] of mistCoords) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(mw, mh),
        new THREE.MeshBasicMaterial({
          map: this.mistTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false
        })
      );
      m.position.set(mx, my, mz);
      m.rotation.x = -0.55;
      m.userData = { speed: spd };
      this.villageScene.add(m);
      this.villageMists.push(m);
    }

    // 45 片真實 3D 空間飄落竹葉與秋葉
    const leafGeo = new THREE.PlaneGeometry(1.1, 0.42);
    for (let i = 0; i < 45; i++) {
      const isBamboo = i % 2 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isBamboo ? 0x3b6e62 : 0xa5783f,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78
      });
      const lf = new THREE.Mesh(leafGeo, mat);
      lf.position.set(Math.random() * 160, 1 + Math.random() * 15, 22 + Math.random() * 64);
      lf.userData = {
        vx: -1.4 - Math.random() * 1.6,
        vy: -1.2 - Math.random() * 1.1,
        vz: 0.7 + Math.random() * 1.1,
        rx: (Math.random() - 0.5) * 3,
        ry: (Math.random() - 0.5) * 4
      };
      this.villageScene.add(lf);
      this.villageLeaves.push(lf);
    }
  }

  _createVillageActor(id, texUrl, w, h, isSheet) {
    const group = new THREE.Group();
    const tex = this._loadSRGBTexture(texUrl, { sheet4x4: isSheet });
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.14,
      side: THREE.DoubleSide
    });
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    spriteMesh.position.y = h * 0.48;
    spriteMesh.rotation.x = -0.3; // 面向 2.5D 鏡頭立直，既有立體感又清晰不偏扁
    group.add(spriteMesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.68, w * 0.36),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.06;
    group.add(shadow);

    this.villageScene.add(group);
    this.villageActors.set(id, { group, spriteMesh, shadow, tex, isSheet, baseW: w, baseH: h });
  }

  updateAndRenderVillage(dt, time, map, partyMembers, snapCam = false) {
    if (!this.enabled || this.mode !== 'village') return;

    // 更新主角 3 人位置、4 向逐格邁步與拱橋高度抬升
    for (const m of partyMembers) {
      const node = this.villageActors.get(m.id);
      if (!node) continue;
      const wx = m.x / 10;
      const wz = m.y / 10;
      const archFactor = map.getBridgeElevation(m.x, m.y);
      const liftY = archFactor * 0.72; // 上拱橋時人物於 3D 空間微微抬升貼合橋板！

      node.group.position.set(wx, liftY, wz);
      if (node.isSheet) {
        const row = DIR_ROW_MAP[m.dir] ?? 0;
        const col = m.isMoving ? Math.floor((m.walkPhase || 0) * 7.2) % 4 : 0;
        node.tex.offset.set(col * 0.25, (3 - row) * 0.25);
        // 僅在邁步格有極細微 0.12 世界單位正常步行重心沉降（零跳躍感！）
        const strideDrop = m.isMoving && (col === 1 || col === 3) ? -0.1 : 0;
        node.spriteMesh.position.y = node.baseH * 0.48 + strideDrop;
        node.spriteMesh.scale.set(1, 1, 1);
      }
    }

    // 更新 3 位村內 NPC 位置與自然微呼吸
    for (const npc of map.npcs) {
      const node = this.villageActors.get(npc.id);
      if (!node) continue;
      node.group.position.set(npc.x / 10, 0, npc.y / 10);
      const breath = Math.sin(time * 2.2 + npc.x * 0.03) * 0.014;
      node.spriteMesh.scale.set(1 - breath * 0.5, 1 + breath, 1);
    }

    // 幽篁竹林八卦傳送陣旋轉
    if (this.villagePortal) {
      this.villagePortal.rotation.z = -time * 0.55;
    }

    // 薄霧與 3D 落葉飄動
    for (const m of this.villageMists) {
      m.position.x += m.userData.speed * dt;
      if (m.userData.speed > 0 && m.position.x > 180) m.position.x = -20;
      if (m.userData.speed < 0 && m.position.x < -20) m.position.x = 180;
    }
    for (const lf of this.villageLeaves) {
      lf.position.x += lf.userData.vx * dt;
      lf.position.y += lf.userData.vy * dt;
      lf.position.z += lf.userData.vz * dt;
      lf.rotation.x += lf.userData.rx * dt;
      lf.rotation.y += lf.userData.ry * dt;
      if (lf.position.y < 0.1 || lf.position.x < -5) {
        lf.position.set(Math.random() * 165, 12 + Math.random() * 6, 20 + Math.random() * 66);
      }
    }

    // 2.5D 攝影機平滑跟隨主角並夾緊村莊邊界，避免露出地圖外黑邊
    const lead = partyMembers[0];
    const targetX = Math.max(36, Math.min(124, lead.x / 10));
    const targetZ = Math.max(41, Math.min(72, lead.y / 10));
    const desiredPos = this._tmpVec.set(targetX, 34, targetZ + 48);
    const desiredLookX = targetX;
    const desiredLookZ = targetZ - 4;

    if (snapCam) {
      this.vCamPos.copy(desiredPos);
      this.vCamLook.set(desiredLookX, 1.8, desiredLookZ);
    } else {
      const lerp = Math.min(1, dt * 6.5);
      this.vCamPos.lerp(desiredPos, lerp);
      this.vCamLook.x += (desiredLookX - this.vCamLook.x) * lerp;
      this.vCamLook.y += (1.8 - this.vCamLook.y) * lerp;
      this.vCamLook.z += (desiredLookZ - this.vCamLook.z) * lerp;
    }

    this.villageCamera.position.copy(this.vCamPos);
    this.villageCamera.lookAt(this.vCamLook);
    this.renderer.render(this.villageScene, this.villageCamera);
  }

  /**
   * 精準 3D Raycast：將手機觸控／滑鼠點擊螢幕座標反投影為青嵐村地圖 (x, y)
   */
  raycastVillageScreen(sx, sy) {
    if (!this.enabled || !this.villageGround) return null;
    const ndcX = (sx / this.width) * 2 - 1;
    const ndcY = -(sy / this.height) * 2 + 1;
    this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.villageCamera);
    const hits = this.raycaster.intersectObject(this.villageGround, false);
    if (hits.length > 0) {
      const p = hits[0].point;
      return {
        x: Math.max(0, Math.min(1600, p.x * 10)),
        y: Math.max(0, Math.min(900, p.z * 10))
      };
    }
    return null;
  }

  /**
   * 將地圖 (mapX, mapY, heightPx) 投影為 2D 覆蓋層螢幕座標 { sx, sy }
   */
  projectVillagePoint(mapX, mapY, heightPx = 0) {
    this._tmpVec.set(mapX / 10, heightPx / 10, mapY / 10);
    this._tmpVec.project(this.villageCamera);
    return {
      sx: (this._tmpVec.x * 0.5 + 0.5) * this.width,
      sy: (-this._tmpVec.y * 0.5 + 0.5) * this.height
    };
  }

  /* ==================== 2. 2.5D FF7 幽篁竹林立體戰場 ==================== */

  _initBattleScene() {
    this.battleScene = new THREE.Scene();
    this.battleScene.fog = new THREE.FogExp2(0xdcd2b8, 0.022);

    this.battleCamera = new THREE.PerspectiveCamera(38, 16 / 9, 0.2, 160);
    this.battleCamera.position.copy(this.bCamPos);
    this.battleCamera.lookAt(this.bCamLook);

    // 1. 平鋪 3D 手繪石板苔蘚竹林空地地面
    const groundTex = this._loadSRGBTexture('./assets/maps/battle_ground.webp?v=4.0', { repeat: [2.4, 1.8] });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 32),
      new THREE.MeshBasicMaterial({ map: groundTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    this.battleScene.add(floor);

    // 2. 完整 360° 環繞山水竹林遠景天幕（無論 3D FF7 運鏡如何左右環繞與過肩切換，四面皆無縫銜接絕不露邊！）
    const bgTex = this._loadSRGBTexture('./assets/maps/battle_bamboo_bg.webp?v=4.0');
    bgTex.wrapS = THREE.MirroredRepeatWrapping;
    bgTex.wrapT = THREE.ClampToEdgeWrapping;
    bgTex.repeat.set(3, 1);
    const domeGeo = new THREE.CylinderGeometry(24, 24, 17.5, 48, 1, true);
    const domeMat = new THREE.MeshBasicMaterial({
      map: bgTex,
      side: THREE.BackSide,
      fog: false
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.set(0, 6.8, 0);
    this.battleScene.add(dome);

    // 3. 多層縱深 3D 立體翠竹叢（遠、中、近景錯落分佈，運鏡一掃立刻浮現超強 2.5D 視差！）
    const bambooSpots = [
      [-10.5, -5.5, 1.15], [-8.4, -7.2, 1.25], [-4.5, -8.8, 1.1], [0.5, -9.5, 1.05],
      [5.2, -8.6, 1.15], [9.2, -6.8, 1.22], [11.2, -4.2, 1.1],
      [-11.2, 0.8, 1.2], [11.4, 1.2, 1.18],
      [-10.4, 5.2, 1.35], [10.6, 5.5, 1.35],
      [-8.8, 8.2, 1.45], [9.2, 8.0, 1.42] // 近景微前景竹林，鏡頭移動超立體！
    ];
    for (const [bx, bz, sc] of bambooSpots) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2 * sc, 10.2 * sc),
        new THREE.MeshBasicMaterial({
          map: this.bambooTex,
          transparent: true,
          alphaTest: 0.12,
          side: THREE.DoubleSide
        })
      );
      m.position.set(bx, 5.0 * sc, bz);
      m.rotation.y = (Math.random() - 0.5) * 0.4;
      this.battleScene.add(m);
    }

    // 4. 地面薄霧漂浮帶
    for (let i = 0; i < 6; i++) {
      const mist = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 5),
        new THREE.MeshBasicMaterial({
          map: this.mistTex,
          transparent: true,
          opacity: 0.36,
          depthWrite: false
        })
      );
      mist.rotation.x = -Math.PI / 2;
      mist.position.set(-10 + i * 4.2, 0.08 + (i % 2) * 0.04, -5.5 + (i % 3) * 4);
      this.battleScene.add(mist);
    }

    // 5. 我方 3 位直立 3D 劍修（採用 4x4 行走表第 1 列真實左側身，突進時真的邁腿奔跑！）
    const allyDefs = [
      { id: 'hero', w: 2.3, h: 2.9 },
      { id: 'shen', w: 2.25, h: 2.85 },
      { id: 'lin', w: 2.1, h: 2.68 }
    ];
    for (const a of allyDefs) {
      const group = new THREE.Group();
      const tex = this._loadSRGBTexture(`./assets/sprites/${a.id}_sheet.webp?v=4.0`, { sheet4x4: true });
      tex.offset.set(0, 0.5); // Row 1 = 左側身
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), mat);
      mesh.position.y = a.h * 0.48;
      group.add(mesh);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(a.w * 0.72, a.w * 0.44),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      group.add(shadow);

      // 守禦青綠光環
      const shield = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.15, 32),
        new THREE.MeshBasicMaterial({
          color: 0x3b6e68,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      shield.rotation.x = -Math.PI / 2;
      shield.position.y = 0.06;
      shield.visible = false;
      group.add(shield);

      this.battleScene.add(group);
      this.battleAllyNodes.set(a.id, { group, mesh, mat, shadow, shield, tex, baseH: a.h });
    }

    // 6. 敵方 2 隻直立 3D 手繪水墨妖怪
    const enemyDefs = [
      { id: 'ink_fox', file: 'demon_fox', w: 3.4, h: 3.4 },
      { id: 'bamboo_ape', file: 'demon_ape', w: 3.7, h: 3.7 }
    ];
    for (const e of enemyDefs) {
      const group = new THREE.Group();
      const tex = this._loadSRGBTexture(`./assets/sprites/${e.file}.webp?v=4.0`);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h), mat);
      mesh.position.y = e.h * 0.48;
      group.add(mesh);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(e.w * 0.68, e.w * 0.36),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      group.add(shadow);

      this.battleScene.add(group);
      this.battleEnemyNodes.set(e.id, { group, mesh, mat, shadow, baseH: e.h });
    }

    // 7. 地面 3D 術法陣（寒霜八卦陣／青蓮綻放）
    this.battleFrostMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 9.2),
      new THREE.MeshBasicMaterial({
        map: this.frostTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.battleFrostMesh.rotation.x = -Math.PI / 2;
    this.battleFrostMesh.position.set(-4.8, 0.08, 0.2);
    this.battleFrostMesh.visible = false;
    this.battleScene.add(this.battleFrostMesh);

    this.battleLotusMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 8.6),
      new THREE.MeshBasicMaterial({
        map: this.lotusTex,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    this.battleLotusMesh.rotation.x = -Math.PI / 2;
    this.battleLotusMesh.position.set(5.1, 0.09, 0.4);
    this.battleLotusMesh.visible = false;
    this.battleScene.add(this.battleLotusMesh);

    // 8. 44 片戰場 3D 飄落竹葉
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.11);
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(
        leafGeo,
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0x5c8f7d : 0x3b6e68,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72
        })
      );
      m.position.set((Math.random() - 0.5) * 20, 0.5 + Math.random() * 8, (Math.random() - 0.5) * 14);
      m.userData = {
        vx: -1.1 - Math.random() * 0.9,
        vy: -0.6 - Math.random() * 0.6,
        rot: (Math.random() - 0.5) * 3.5
      };
      this.battleScene.add(m);
      this.battleLeaves.push(m);
    }
  }

  getBattleAllyBase3D(slotIdx) {
    const spots = [
      { x: 4.4, z: -1.6 },
      { x: 5.2, z: 0.45 },
      { x: 5.9, z: 2.35 }
    ];
    return spots[slotIdx] || spots[0];
  }

  getBattleEnemyBase3D(slotIdx) {
    const spots = [
      { x: -4.6, z: -1.3 },
      { x: -5.5, z: 1.5 }
    ];
    return spots[slotIdx] || spots[0];
  }

  setBattleCamera(posX, posY, posZ, lookX, lookY, lookZ) {
    this.bCamTargetPos.set(posX, posY, posZ);
    this.bCamTargetLook.set(lookX, lookY, lookZ);
  }

  triggerBattleShake(mag, dur) {
    this.bShakeMag = Math.max(this.bShakeMag, mag * 0.032);
    this.bShakeTime = Math.max(this.bShakeTime, dur);
  }

  updateAndRenderBattle(dt, time, battle) {
    if (!this.enabled || this.mode !== 'battle') return;

    // 1. FF7 3D 戰鬥攝影機平滑運鏡（ATB 待命時持續優雅 3D 環繞，輪到我方時切過肩特寫！）
    const orbitX = battle.phase === 'atb' ? Math.sin(time * 0.48) * 1.95 : 0;
    const orbitY = battle.phase === 'atb' ? Math.cos(time * 0.36) * 0.35 : 0;
    const lerp = Math.min(1, dt * 5.2);

    this.bCamPos.x += (this.bCamTargetPos.x + orbitX - this.bCamPos.x) * lerp;
    this.bCamPos.y += (this.bCamTargetPos.y + orbitY - this.bCamPos.y) * lerp;
    this.bCamPos.z += (this.bCamTargetPos.z - this.bCamPos.z) * lerp;
    this.bCamLook.lerp(this.bCamTargetLook, lerp);

    let sx = 0;
    let sy = 0;
    if (this.bShakeTime > 0) {
      this.bShakeTime = Math.max(0, this.bShakeTime - dt);
      sx = (Math.random() - 0.5) * this.bShakeMag * 2;
      sy = (Math.random() - 0.5) * this.bShakeMag * 2;
    }

    this.battleCamera.position.set(this.bCamPos.x + sx, this.bCamPos.y + sy, this.bCamPos.z);
    this.battleCamera.lookAt(this.bCamLook);

    // 2. 更新我方 3 位 3D 立牌（始終優雅面向攝影機水平角，並用真實 4 格跑步幀突進！）
    for (const a of battle.allies) {
      const node = this.battleAllyNodes.get(a.id);
      if (!node) continue;
      const base = this.getBattleAllyBase3D(a.slotIdx);
      const wx = base.x + (a.offsetX / 52);
      const wz = base.z + (a.offsetY / 45);
      let wy = 0;
      if (a.actionPose === 'cast') wy = 0.28 + Math.sin(time * 8) * 0.08;
      else if (a.actionPose === 'slash') wy = 0.16;

      node.group.position.set(wx, wy, wz);
      // Y 軸微朝向攝影機（HD-2D 垂直立牌感）
      node.mesh.lookAt(this.battleCamera.position.x, node.mesh.getWorldPosition(this._tmpVec).y, this.battleCamera.position.z);

      const isRunning = a.actionPose === 'dash';
      const col = isRunning ? Math.floor(time * 13) % 4 : 0;
      node.tex.offset.set(col * 0.25, 0.5); // Row 1 左向
      node.mat.opacity = a.hp <= 0 ? 0.35 : 1;
      node.mat.color.setHex(a.hitFlash > 0.15 ? 0xff8a7a : 0xffffff);
      node.shield.visible = Boolean(a.defending);
      if (a.defending) node.shield.rotation.z = time * 2.2;
      node.shadow.position.y = 0.03 - wy;
      const scShadow = Math.max(0.55, 1 - wy * 0.35);
      node.shadow.scale.set(scShadow, scShadow, 1);
    }

    // 3. 更新敵方 2 隻 3D 水墨妖怪
    for (const e of battle.enemies) {
      const node = this.battleEnemyNodes.get(e.templateId);
      if (!node) continue;
      const visible = e.alive || (e.absorbProgress > 0 && Boolean(battle.potAnim));
      node.group.visible = visible;
      if (!visible) continue;

      const base = this.getBattleEnemyBase3D(e.slotIdx);
      const wx = base.x + (e.offsetX / 80);
      const wz = base.z + (e.offsetY / 60);
      const bob = Math.sin(time * 2.6 + e.slotIdx) * 0.05;
      const absorb = e.absorbProgress || 0;
      const sc = Math.max(0.08, 1 - absorb * 0.85);

      node.group.position.set(wx, absorb * 1.4 + bob, wz);
      node.group.scale.set(sc, sc, sc);
      node.mesh.lookAt(this.battleCamera.position.x, node.mesh.getWorldPosition(this._tmpVec).y, this.battleCamera.position.z);
      if (absorb > 0) node.mesh.rotation.z = absorb * 7;
      else node.mesh.rotation.z = e.actionPose === 'hurt' ? 0.16 : 0;

      node.mat.color.setHex(e.hitFlash > 0.15 ? 0xff9e8a : 0xffffff);
      node.mat.opacity = Math.max(0.15, 1 - absorb * 0.8);
    }

    // 4. 3D 地面寒霜八卦陣與水墨青蓮同步狀態
    if (battle.fxFrostArray) {
      const p = Math.min(1, battle.fxFrostArray.elapsed / battle.fxFrostArray.duration);
      const fade = p < 0.2 ? p / 0.2 : p > 0.78 ? (1 - p) / 0.22 : 1;
      this.battleFrostMesh.visible = true;
      this.battleFrostMesh.rotation.z = battle.fxFrostArray.elapsed * 2.2;
      const sc = 0.45 + Math.min(1, p * 2.4) * 0.65;
      this.battleFrostMesh.scale.set(sc, sc, 1);
      this.battleFrostMesh.material.opacity = Math.max(0, fade * 0.85);
    } else {
      this.battleFrostMesh.visible = false;
    }

    if (battle.fxLotus) {
      const p = Math.min(1, battle.fxLotus.elapsed / battle.fxLotus.duration);
      const bloom = Math.min(1, p * 2.2);
      const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
      this.battleLotusMesh.visible = true;
      this.battleLotusMesh.rotation.z = battle.fxLotus.elapsed * 0.8;
      this.battleLotusMesh.scale.set(bloom, bloom, 1);
      this.battleLotusMesh.material.opacity = Math.max(0, fade * 0.9);
    } else {
      this.battleLotusMesh.visible = false;
    }

    // 5. 飄落 3D 竹葉
    for (const lf of this.battleLeaves) {
      lf.position.x += lf.userData.vx * dt;
      lf.position.y += lf.userData.vy * dt;
      lf.rotation.x += lf.userData.rot * dt;
      lf.rotation.z += lf.userData.rot * 0.7 * dt;
      if (lf.position.y < 0.1 || lf.position.x < -11) {
        lf.position.set(8 + Math.random() * 6, 5 + Math.random() * 5, (Math.random() - 0.5) * 14);
      }
    }

    this.renderer.render(this.battleScene, this.battleCamera);
  }

  /**
   * 將 3D 戰場座標投影為 2D 覆蓋層螢幕座標 { sx, sy }（供敵方血條、劍氣斬痕、浮動傷害字對位）
   */
  projectBattlePoint(wx, wy, wz) {
    this._tmpVec.set(wx, wy, wz);
    this._tmpVec.project(this.battleCamera);
    return {
      sx: (this._tmpVec.x * 0.5 + 0.5) * this.width,
      sy: (-this._tmpVec.y * 0.5 + 0.5) * this.height
    };
  }
}
