/**
 * summon3d.js — Three.js 真 3D WebGL 電影運鏡與召喚獸立體特效層
 * 疊加於主水墨舞台之上（透明底 WebGL），提供真 3D 運鏡、旋轉立體八卦法陣、百柄 3D 飛劍軌道齊射、
 * 3D 巨型軒轅古劍破空墜擊、3D 焚天光柱與多層立體衝擊環，全程維持宣紙／青綠／古金／硃砂水墨古風
 */

import * as THREE from './lib/three.module.min.js?v=4.0';

function createBaguaTexture(primaryHex = '#D4A84E', ringHex = '#F4ECD8') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  // 外環與內環
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 168, 0, Math.PI * 2);
  ctx.stroke();

  // 八角星法陣幾何線
  ctx.strokeStyle = ringHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.moveTo(Math.cos(a1) * 168, Math.sin(a1) * 168);
    ctx.lineTo(Math.cos(a2) * 168, Math.sin(a2) * 168);
  }
  ctx.stroke();

  // 八卦爻象
  ctx.fillStyle = ringHex;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    for (let b = 0; b < 3; b++) {
      const y = -205 + b * 11;
      if (((i >> b) & 1) === 0) {
        ctx.fillRect(-26, y, 52, 5.5);
      } else {
        ctx.fillRect(-26, y, 21, 5.5);
        ctx.fillRect(5, y, 21, 5.5);
      }
    }
    ctx.restore();
  }

  // 中央太極古篆圓框
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(innerColor, midColor) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.35, midColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function create3DSwordMesh(bladeColor = 0x9bd4c7, guardColor = 0xc59a45, scale = 1) {
  const group = new THREE.Group();

  // 雙刃劍身
  const bladeGeo = new THREE.ConeGeometry(0.14 * scale, 2.3 * scale, 4);
  bladeGeo.scale(1, 1, 0.28);
  const bladeMat = new THREE.MeshBasicMaterial({
    color: bladeColor,
    transparent: true,
    opacity: 0.94
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = 0.55 * scale;
  group.add(blade);

  // 劍脊高光線
  const ridgeGeo = new THREE.BoxGeometry(0.04 * scale, 1.9 * scale, 0.1 * scale);
  const ridgeMat = new THREE.MeshBasicMaterial({ color: 0xf7f0dc });
  const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridge.position.y = 0.35 * scale;
  group.add(ridge);

  // 銅金護手
  const guardGeo = new THREE.BoxGeometry(0.55 * scale, 0.12 * scale, 0.14 * scale);
  const guardMat = new THREE.MeshBasicMaterial({ color: guardColor });
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.y = -0.58 * scale;
  group.add(guard);

  // 劍柄
  const hiltGeo = new THREE.CylinderGeometry(0.055 * scale, 0.06 * scale, 0.52 * scale, 6);
  const hiltMat = new THREE.MeshBasicMaterial({ color: 0x5a3f29 });
  const hilt = new THREE.Mesh(hiltGeo, hiltMat);
  hilt.position.y = -0.88 * scale;
  group.add(hilt);

  return group;
}

export class ThreeSummonVFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.enabled = false;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.activeGroup = null;
    this.mode = null; // 'phoenix' | 'sword' | 'skill'
    this.state = null;

    if (!canvas) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 220);
      this.camera.position.set(0, 0, 18);

      this.baguaGoldTex = createBaguaTexture('#D4A84E', '#F4ECD8');
      this.baguaJadeTex = createBaguaTexture('#68A8B8', '#EDF7FA');
      this.glowGoldTex = createGlowSpriteTexture('rgba(255,248,225,1)', 'rgba(212,168,78,0.55)');
      this.glowFireTex = createGlowSpriteTexture('rgba(255,242,204,1)', 'rgba(205,74,46,0.62)');

      this.enabled = true;
    } catch (err) {
      console.warn('[ThreeSummonVFX] WebGL 不可用，自動降級為純 2D 電影分鏡：', err);
      this.enabled = false;
    }
  }

  resize(w, h) {
    if (!this.enabled || !this.renderer) return;
    const width = Math.max(2, Math.floor(w));
    const height = Math.max(2, Math.floor(h));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  _clearScene() {
    if (!this.scene) return;
    if (this.activeGroup) {
      this.scene.remove(this.activeGroup);
      this.activeGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.activeGroup = null;
    }
    this.state = null;
  }

  startSummon(summonId) {
    if (!this.enabled) return;
    this._clearScene();
    this.canvas.hidden = false;
    this.mode = summonId;

    const root = new THREE.Group();
    this.scene.add(root);
    this.activeGroup = root;

    const isSword = summonId === 'sword';
    const baguaTex = isSword ? this.baguaGoldTex : this.baguaGoldTex;

    // 1. Act 1 裂空隧道：6 層立體八卦環＋48 片翻飛碎裂宣紙墨片
    const tunnelGroup = new THREE.Group();
    const tunnelRings = [];
    for (let i = 0; i < 6; i++) {
      const geo = new THREE.PlaneGeometry(11 + i * 2.4, 11 + i * 2.4);
      const mat = new THREE.MeshBasicMaterial({
        map: baguaTex,
        transparent: true,
        opacity: 0.72 - i * 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.z = 8 - i * 5.2;
      ring.rotation.z = i * 0.4;
      tunnelGroup.add(ring);
      tunnelRings.push(ring);
    }

    const shards = [];
    const shardGeo = new THREE.PlaneGeometry(0.95, 0.7);
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf4ecd8 : i % 3 === 1 ? 0x1f2428 : 0xc59a45,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
      });
      const m = new THREE.Mesh(shardGeo, mat);
      const ang = (i / 44) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 1.2 + Math.random() * 3.8;
      m.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 11 - Math.random() * 10);
      m.userData = {
        vx: Math.cos(ang) * (5 + Math.random() * 8),
        vy: Math.sin(ang) * (4 + Math.random() * 7),
        vz: 4 + Math.random() * 8,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 9
      };
      tunnelGroup.add(m);
      shards.push(m);
    }
    root.add(tunnelGroup);

    // 2. Act 2 巨神降臨：天際傾斜巨型 3D 八卦天幕＋深景飛行靈塵
    const skyGroup = new THREE.Group();
    skyGroup.visible = false;
    const skyBagua = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: baguaTex,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    skyBagua.position.set(0, 5.2, -9);
    skyBagua.rotation.x = Math.PI * 0.36;
    skyGroup.add(skyBagua);

    // 220 顆真 3D 縱深飛掠金墨粒子
    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 32;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      starPos[i * 3 + 2] = -24 + Math.random() * 38;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: isSword ? 0xe8c97a : 0xf2b56b,
      size: 0.42,
      map: isSword ? this.glowGoldTex : this.glowFireTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    skyGroup.add(starPoints);
    root.add(skyGroup);

    // 3. Act 3 & Act 4 貼臉聚能：3D 向心壓縮光核＋10 層收縮能量環＋120 顆向心吸入火花
    const chargeGroup = new THREE.Group();
    chargeGroup.visible = false;
    const corePos = isSword ? new THREE.Vector3(-1.4, -0.8, 3) : new THREE.Vector3(3.4, -0.8, 3);

    const coreMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.1, 2),
      new THREE.MeshBasicMaterial({
        color: isSword ? 0xf7e6b0 : 0xffdf99,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending
      })
    );
    coreMesh.position.copy(corePos);
    chargeGroup.add(coreMesh);

    const coreHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: isSword ? this.glowGoldTex : this.glowFireTex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending
      })
    );
    coreHalo.position.copy(corePos);
    coreHalo.scale.set(6.5, 6.5, 1);
    chargeGroup.add(coreHalo);

    const implosionRings = [];
    for (let i = 0; i < 8; i++) {
      const rMesh = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.06, 8, 48),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? (isSword ? 0xd4a84e : 0xd94b34) : 0xf7f0dc,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending
        })
      );
      rMesh.position.copy(corePos);
      rMesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      rMesh.userData = { phase: i / 8 };
      chargeGroup.add(rMesh);
      implosionRings.push(rMesh);
    }

    const suckCount = 140;
    const suckPos = new Float32Array(suckCount * 3);
    const suckSeeds = [];
    for (let i = 0; i < suckCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 4 + Math.random() * 11;
      suckSeeds.push({ theta, phi, r, spd: 0.7 + Math.random() * 0.9 });
      suckPos[i * 3] = corePos.x + Math.sin(phi) * Math.cos(theta) * r;
      suckPos[i * 3 + 1] = corePos.y + Math.cos(phi) * r;
      suckPos[i * 3 + 2] = corePos.z + Math.sin(phi) * Math.sin(theta) * r;
    }
    const suckGeo = new THREE.BufferGeometry();
    suckGeo.setAttribute('position', new THREE.BufferAttribute(suckPos, 3));
    const suckPoints = new THREE.Points(
      suckGeo,
      new THREE.PointsMaterial({
        color: isSword ? 0xf5d982 : 0xff9b54,
        size: 0.48,
        map: isSword ? this.glowGoldTex : this.glowFireTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    chargeGroup.add(suckPoints);
    root.add(chargeGroup);

    // 4. Act 5 滅世爆發：巨型 3D 光柱／百米軒轅巨劍＋4 層水平 3D 衝擊環＋75 支立體飛劍／焚天劍羽
    const impactGroup = new THREE.Group();
    impactGroup.visible = false;

    // 地面傾斜巨型 3D 八卦震央法陣
    const groundBagua = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: baguaTex,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    groundBagua.position.set(0, -3.4, -2);
    groundBagua.rotation.x = -Math.PI * 0.44;
    impactGroup.add(groundBagua);

    // 4 層擴張 3D 衝擊波環
    const shockTori = [];
    for (let i = 0; i < 4; i++) {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.22 - i * 0.03, 10, 64),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? (isSword ? 0xe5bd5e : 0xd94b34) : 0xf7ecd2,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending
        })
      );
      torus.position.set(0, -3.1 + i * 0.45, -2);
      torus.rotation.x = Math.PI * 0.46;
      torus.userData = { delay: i * 0.14 };
      impactGroup.add(torus);
      shockTori.push(torus);
    }

    // 中央滅世主柱（青鸞：焚天火柱 / 軒轅：百米金銅巨劍垂直墜擊！）
    let mainPillar = null;
    let giantSword = null;
    if (isSword) {
      giantSword = create3DSwordMesh(0xe6be63, 0xb8862b, 5.2);
      giantSword.rotation.z = Math.PI; // 劍尖朝下直插大地
      giantSword.position.set(0, 22, -2);
      impactGroup.add(giantSword);

      mainPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 2.2, 28, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xf7e4ad,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      mainPillar.position.set(0, 7, -2);
      impactGroup.add(mainPillar);
    } else {
      // 太虛青鸞・通天焚天光柱＋外層螺旋赤金焰柱
      mainPillar = new THREE.Group();
      const innerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.4, 30, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfff3d4,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      const outerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 4.2, 30, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xd94e34,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      mainPillar.add(innerBeam);
      mainPillar.add(outerBeam);
      mainPillar.position.set(0, 7, -2);
      impactGroup.add(mainPillar);
    }

    // 72 支真實 3D 飛劍／焚天劍羽傾瀉貫穿鏡頭
    const projectiles = [];
    for (let i = 0; i < 72; i++) {
      let mesh;
      if (isSword) {
        mesh = create3DSwordMesh(i % 3 === 0 ? 0xf2d380 : 0x7fd1bd, 0xc59a45, 0.72 + Math.random() * 0.45);
        mesh.rotation.z = Math.PI + (Math.random() - 0.5) * 0.32;
      } else {
        const fGeo = new THREE.ConeGeometry(0.18, 2.4, 4);
        fGeo.scale(1, 1, 0.2);
        const fCol = i % 3 === 0 ? 0xd94b34 : i % 3 === 1 ? 0xe8b954 : 0x4ea38e;
        mesh = new THREE.Mesh(
          fGeo,
          new THREE.MeshBasicMaterial({
            color: fCol,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending
          })
        );
        mesh.rotation.z = Math.PI + (Math.random() - 0.5) * 0.45;
      }
      const ang = (i / 72) * Math.PI * 2;
      const rad = 2.4 + Math.random() * 14;
      mesh.position.set(Math.cos(ang) * rad, 10 + Math.random() * 24, -12 + Math.random() * 22);
      mesh.userData = {
        vx: (Math.random() - 0.5) * 2.4,
        vy: -20 - Math.random() * 18,
        vz: 3 + Math.random() * 5,
        spin: (Math.random() - 0.5) * 6
      };
      impactGroup.add(mesh);
      projectiles.push(mesh);
    }
    root.add(impactGroup);

    this.state = {
      isSword,
      tunnelGroup,
      tunnelRings,
      shards,
      skyGroup,
      skyBagua,
      starPoints,
      chargeGroup,
      corePos,
      coreMesh,
      coreHalo,
      implosionRings,
      suckPoints,
      suckSeeds,
      impactGroup,
      groundBagua,
      shockTori,
      mainPillar,
      giantSword,
      projectiles
    };
  }

  /**
   * 奇術全螢幕演出用輕量 3D 層（寒霜萬劍 / 破空劍氣環 / 青蓮旋舞花瓣）
   */
  startSkill(charId) {
    if (!this.enabled) return;
    this._clearScene();
    this.canvas.hidden = false;
    this.mode = 'skill';

    const root = new THREE.Group();
    this.scene.add(root);
    this.activeGroup = root;

    const baguaTex = charId === 'shen' ? this.baguaJadeTex : this.baguaGoldTex;
    const mandala = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({
        map: baguaTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    mandala.position.set(0, 0, -4);
    root.add(mandala);

    const items = [];
    for (let i = 0; i < 42; i++) {
      let mesh;
      if (charId === 'lin') {
        const g = new THREE.CircleGeometry(0.45, 5);
        mesh = new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0x7bc4b0 : 0xeb9ca6,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88
          })
        );
      } else {
        mesh = create3DSwordMesh(charId === 'shen' ? 0xb5e6f5 : 0xf2d99b, 0x7a583b, 0.75);
        mesh.rotation.z = Math.PI * 0.82;
      }
      const ang = (i / 42) * Math.PI * 2;
      const rad = 3 + Math.random() * 10;
      mesh.position.set(Math.cos(ang) * rad, (Math.random() - 0.5) * 14, -10 + Math.random() * 18);
      mesh.userData = {
        ang,
        rad,
        spd: 1.8 + Math.random() * 2.2,
        vy: charId === 'lin' ? 4.5 + Math.random() * 4 : -14 - Math.random() * 10
      };
      root.add(mesh);
      items.push(mesh);
    }

    this.state = { charId, mandala, items };
  }

  stop() {
    this._clearScene();
    this.mode = null;
    if (this.canvas) this.canvas.hidden = true;
    if (this.renderer && this.scene && this.camera) {
      this.renderer.clear();
    }
  }

  updateAndRender(elapsed, dt) {
    if (!this.enabled || !this.state || !this.renderer) return;

    if (this.mode === 'skill') {
      const s = this.state;
      this.camera.fov = 62 - Math.min(1, elapsed / 1.8) * 12;
      this.camera.position.set(Math.sin(elapsed * 2.2) * 1.6, Math.cos(elapsed * 1.7) * 0.7, 16 - elapsed * 2.4);
      this.camera.lookAt(0, 0, -2);
      this.camera.updateProjectionMatrix();

      s.mandala.rotation.z = elapsed * (s.charId === 'lin' ? 0.9 : 2.1);
      s.mandala.rotation.x = Math.sin(elapsed * 1.3) * 0.35;

      for (const m of s.items) {
        if (s.charId === 'lin') {
          m.userData.ang += dt * m.userData.spd;
          m.position.x = Math.cos(m.userData.ang) * m.userData.rad;
          m.position.z = Math.sin(m.userData.ang) * m.userData.rad - 2;
          m.position.y += m.userData.vy * dt;
          if (m.position.y > 10) m.position.y = -9;
          m.rotation.x += dt * 3;
          m.rotation.y += dt * 2.5;
        } else {
          m.position.y += m.userData.vy * dt;
          m.position.x -= m.userData.vy * 0.35 * dt;
          if (m.position.y < -11) {
            m.position.y = 12;
            m.position.x = (Math.random() - 0.5) * 20;
          }
        }
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const s = this.state;
    const t = elapsed;

    // === Act 1 (0.00 ~ 1.05s)：3D 裂空隧道衝刺＋碎裂宣紙墨片 ===
    if (t < 1.05) {
      const p = t / 1.05;
      s.tunnelGroup.visible = true;
      s.skyGroup.visible = false;
      s.chargeGroup.visible = false;
      s.impactGroup.visible = false;

      this.camera.fov = 58 + p * 22;
      this.camera.position.set(
        Math.sin(t * 44) * 0.25,
        Math.cos(t * 39) * 0.2,
        19 - p * 12
      );
      this.camera.lookAt(0, 0, -18);
      this.camera.updateProjectionMatrix();

      s.tunnelRings.forEach((ring, i) => {
        ring.rotation.z += dt * (i % 2 === 0 ? 2.8 : -2.2);
        const sc = 0.7 + p * 0.75;
        ring.scale.set(sc, sc, 1);
      });
      for (const sh of s.shards) {
        sh.position.x += sh.userData.vx * dt;
        sh.position.y += sh.userData.vy * dt;
        sh.position.z += sh.userData.vz * dt;
        sh.rotation.x += sh.userData.rx * dt;
        sh.rotation.y += sh.userData.ry * dt;
      }
    }
    // === Act 2 (1.05 ~ 2.45s)：遠景巨神穿雲降臨，仰角 3D 天穹八卦＋飛掠靈塵 ===
    else if (t < 2.45) {
      const p = (t - 1.05) / 1.4;
      s.tunnelGroup.visible = false;
      s.skyGroup.visible = true;
      s.chargeGroup.visible = false;
      s.impactGroup.visible = false;

      this.camera.fov = 64 - p * 10;
      this.camera.position.set(
        (p - 0.5) * 3.6,
        -1.6 + p * 2.4,
        16 - p * 3.2
      );
      this.camera.lookAt(0, 2.2, -10);
      this.camera.updateProjectionMatrix();

      s.skyBagua.rotation.z = t * 1.15;
      const arr = s.starPoints.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 2] += 18 * dt;
        if (arr[i + 2] > 16) arr[i + 2] = -24;
      }
      s.starPoints.geometry.attributes.position.needsUpdate = true;
    }
    // === Act 3 (2.45 ~ 3.80s)：貼臉極限聚能＋向心高壓吸氣＋漸強震動 ===
    else if (t < 3.80) {
      const p = (t - 2.45) / 1.35;
      s.tunnelGroup.visible = false;
      s.skyGroup.visible = false;
      s.chargeGroup.visible = true;
      s.impactGroup.visible = false;

      const shake = (0.08 + p * 0.48);
      this.camera.fov = 56 - p * 18;
      this.camera.position.set(
        Math.sin(t * 68) * shake,
        Math.cos(t * 59) * shake * 0.7,
        15 - p * 3.5
      );
      this.camera.lookAt(s.corePos.x * 0.35, s.corePos.y * 0.35, 0);
      this.camera.updateProjectionMatrix();

      const pulse = 0.7 + p * 1.35 + Math.sin(t * 36) * 0.22;
      s.coreMesh.scale.set(pulse, pulse, pulse);
      s.coreMesh.rotation.x += dt * 4.5;
      s.coreMesh.rotation.y += dt * 5.2;
      const haloS = 4.5 + p * 6.5;
      s.coreHalo.scale.set(haloS, haloS, 1);

      for (const r of s.implosionRings) {
        const rp = (t * 1.9 + r.userData.phase) % 1;
        const sc = Math.max(0.08, 1.8 * (1 - rp));
        r.scale.set(sc, sc, sc);
        r.rotation.x += dt * 3.2;
        r.rotation.z += dt * 2.4;
      }

      const arr = s.suckPoints.geometry.attributes.position.array;
      for (let i = 0; i < s.suckSeeds.length; i++) {
        const sd = s.suckSeeds[i];
        const frac = 1 - ((t * sd.spd * 1.2 + i * 0.03) % 1);
        const rad = sd.r * frac * (1.1 - p * 0.45);
        const ang = sd.theta + t * 3.5;
        arr[i * 3] = s.corePos.x + Math.sin(sd.phi) * Math.cos(ang) * rad;
        arr[i * 3 + 1] = s.corePos.y + Math.cos(sd.phi) * rad;
        arr[i * 3 + 2] = s.corePos.z + Math.sin(sd.phi) * Math.sin(ang) * rad;
      }
      s.suckPoints.geometry.attributes.position.needsUpdate = true;
    }
    // === Act 4 (3.80 ~ 4.02s)：0.22 秒死寂頓幀（核心瞬間壓縮至極點！） ===
    else if (t < 4.02) {
      s.tunnelGroup.visible = false;
      s.skyGroup.visible = false;
      s.chargeGroup.visible = true;
      s.impactGroup.visible = false;

      this.camera.fov = 36;
      this.camera.position.set(0, 0, 11.2);
      this.camera.lookAt(s.corePos.x * 0.35, s.corePos.y * 0.35, 0);
      this.camera.updateProjectionMatrix();

      s.coreMesh.scale.set(0.18, 0.18, 0.18);
      s.coreHalo.scale.set(1.8, 1.8, 1);
    }
    // === Act 5 & 6 (4.02 ~ 6.45s)：滅世大爆發！巨劍墜擊／焚天光柱＋多層 3D 衝擊波環＋萬劍雨 ===
    else {
      const p = Math.min(1, (t - 4.02) / 1.95);
      s.tunnelGroup.visible = false;
      s.skyGroup.visible = false;
      s.chargeGroup.visible = false;
      s.impactGroup.visible = true;

      const shakeDecay = Math.max(0, 1 - p * 1.15);
      const shake = shakeDecay * 0.95;
      this.camera.fov = 44 + Math.min(1, p * 3.5) * 32;
      this.camera.position.set(
        Math.sin(t * 72) * shake,
        1.2 + Math.cos(t * 64) * shake * 0.8,
        14.5 + p * 4.5
      );
      this.camera.lookAt(0, -1.2, -2);
      this.camera.updateProjectionMatrix();

      s.groundBagua.rotation.z = t * 2.4;
      const gScale = 0.65 + Math.min(1, p * 2.6) * 0.65;
      s.groundBagua.scale.set(gScale, gScale, 1);

      // 4 層 3D 衝擊波環橫掃地平線
      for (const torus of s.shockTori) {
        const tp = Math.max(0, (t - 4.02 - torus.userData.delay) / 1.35);
        if (tp <= 0 || tp > 1.2) {
          torus.visible = false;
        } else {
          torus.visible = true;
          const sc = 0.4 + tp * 7.8;
          torus.scale.set(sc, sc, 1 + tp * 0.8);
          torus.material.opacity = Math.max(0, (1 - tp) * 0.9);
        }
      }

      if (s.giantSword) {
        // 軒轅百米巨劍高速垂直砸入大地！
        const slam = Math.min(1, (t - 4.02) / 0.24);
        const ease = 1 - Math.pow(1 - slam, 3);
        s.giantSword.position.y = 22 - ease * 21.8;
        s.giantSword.rotation.y = t * 0.9;
        if (s.mainPillar) {
          const bw = Math.max(0.2, 1.5 - p * 0.9);
          s.mainPillar.scale.set(bw, 1, bw);
          s.mainPillar.rotation.y = t * 3.5;
        }
      } else if (s.mainPillar) {
        // 太虛青鸞・通天焚天光柱爆發脈動
        const pulse = (1.35 + Math.sin(t * 42) * 0.22) * Math.max(0.25, 1.15 - p * 0.7);
        s.mainPillar.scale.set(pulse, 1, pulse);
        s.mainPillar.rotation.y = t * 4.2;
      }

      // 72 支 3D 飛劍／焚天劍羽傾瀉貫穿鏡頭
      for (const pr of s.projectiles) {
        pr.position.x += pr.userData.vx * dt;
        pr.position.y += pr.userData.vy * dt;
        pr.position.z += pr.userData.vz * dt;
        pr.rotation.y += pr.userData.spin * dt;
        if (pr.position.y < -12) {
          pr.position.y = 14 + Math.random() * 8;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
