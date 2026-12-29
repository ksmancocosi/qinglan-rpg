/**
 * audio.js — 中國五聲音階（宮商角徵羽）Web Audio API 純程式合成器
 * 支援古箏撥弦、清脆玉磬確認音、水墨揮劍聲、奇術和弦與收妖迴響，無需外部音檔
 */

// 五聲音階頻率表（宮 C、商 D、角 E、徵 G、羽 A，橫跨兩個八度）
const PENTATONIC = [
  261.63, // C4 宮
  293.66, // D4 商
  329.63, // E4 角
  392.00, // G4 徵
  440.00, // A4 羽
  523.25, // C5 高宮
  587.33, // D5 高商
  659.25, // E5 高角
  783.99, // G5 高徵
  880.00, // A5 高羽
  1046.50 // C6
];

export class InkAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._noiseBuffer = null;
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmMode = 'village'; // 'village' | 'battle'
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled) {
      this.stopAmbient();
    } else if (this.ctx) {
      this.startAmbient(this._bgmMode);
    }
  }

  unlock() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this._bgmTimer) {
      this.startAmbient(this._bgmMode);
    }
    return this.ctx;
  }

  _ensure() {
    if (!this.enabled || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _getNoise(ctx) {
    if (this._noiseBuffer && this._noiseBuffer.sampleRate === ctx.sampleRate) {
      return this._noiseBuffer;
    }
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuffer = buf;
    return buf;
  }

  /** 古箏撥弦（帶溫潤高頻衰減與微幅泛音） */
  playGuzheng(noteIndex = 5, volume = 0.08, duration = 0.9, delay = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const freq = PENTATONIC[((noteIndex % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length];

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    // 撥弦微幅滑音韻味
    osc.frequency.exponentialRampToValueAtTime(freq * 1.004, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.14);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.5, now + duration);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.28;

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.04);
    overtone.stop(now + duration + 0.04);
  }

  /** 清脆玉磬確認音 */
  playJadeChime(pitchIdx = 7) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[pitchIdx % PENTATONIC.length] * 1.5;

    [1, 2.756].forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.09 : 0.025, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0007, now + (i === 0 ? 0.36 : 0.16));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  /** 尋寶／拾取五聲連珠 */
  playTreasure() {
    this.playGuzheng(5, 0.09, 0.55, 0);
    this.playGuzheng(7, 0.09, 0.55, 0.09);
    this.playGuzheng(8, 0.1, 0.7, 0.18);
    this.playJadeChime(10);
  }

  /** 水墨揮劍破風聲 */
  playSlash() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this._getNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    bp.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.26);

    // 附帶輕微劍鳴
    this.playGuzheng(9, 0.055, 0.28, 0.02);
  }

  /** 奇術大招：古箏掃弦＋長鳴 */
  playSkill() {
    [3, 5, 7, 8, 10].forEach((n, i) => {
      this.playGuzheng(n, 0.085, 0.95, i * 0.055);
    });
  }

  /** 青蓮靈療／藥鋪回血 */
  playHeal() {
    [5, 6, 8, 10].forEach((n, i) => {
      this.playGuzheng(n, 0.075, 0.8, i * 0.08);
    });
  }

  /** 收妖旋轉迴響 */
  playCaptureStart() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.9);

    lfo.frequency.value = 9;
    lfoGain.gain.value = 24;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.98);
    lfo.stop(now + 0.98);
  }

  /** 收妖成功／煉妖成丹五聲清韻 */
  playCaptureSuccess() {
    [4, 5, 7, 10].forEach((n, i) => {
      this.playGuzheng(n, 0.1, 1.0, i * 0.085);
    });
    this.playJadeChime(8);
  }

  /** 受擊／失敗低沉鼓聲 */
  playHit() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** FF7 風格全螢幕召喚獸登場音效（古鐘低鳴＋五聲急掃＋玉磬清響） */
  playSummonFanfare() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. 古鐘低鳴與法陣展開
    [110, 165, 220].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 1.8);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.055, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.95);
    });

    // 2. 五聲古箏上行華麗長掃
    [0, 2, 3, 5, 7, 8, 10, 8, 10].forEach((n, idx) => {
      this.playGuzheng(n, 0.085, 1.15, 0.18 + idx * 0.095);
    });

    // 3. 高潮破空衝擊音
    setTimeout(() => {
      if (this.enabled) {
        this.playJadeChime(10);
        this.playGuzheng(10, 0.11, 1.4, 0.06);
      }
    }, 1150);
  }

  /** FF7 極限技觸發切入音效（清越劍鳴＋上行和弦） */
  playLimitBreak() {
    const ctx = this._ensure();
    if (!ctx) return;
    this.playJadeChime(9);
    [3, 5, 7, 9, 10].forEach((n, i) => {
      this.playGuzheng(n, 0.095, 0.85, i * 0.045);
    });
  }

  /** 溫婉背景古箏五聲慢板（村莊悠揚／戰鬥緊湊） */
  startAmbient(mode = 'village') {
    this._bgmMode = mode;
    this.stopAmbient();
    if (!this.enabled || !this.ctx) return;

    const villagePhrase = [5, 7, 8, 7, 5, 4, 3, 5, 6, 8, 7, 5, 4, 2, 3, 5];
    const battlePhrase = [3, 5, 7, 8, 7, 5, 4, 5, 8, 9, 8, 7, 5, 4, 3, 4];
    const intervalMs = mode === 'battle' ? 420 : 880;

    this._bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const seq = this._bgmMode === 'battle' ? battlePhrase : villagePhrase;
      const note = seq[this._bgmStep % seq.length];
      // 村莊背景偶爾留白，更有山水意境
      if (this._bgmMode === 'village' && this._bgmStep % 4 === 3) {
        this._bgmStep++;
        return;
      }
      this.playGuzheng(note, this._bgmMode === 'battle' ? 0.032 : 0.028, 1.05);
      this._bgmStep++;
    }, intervalMs);
  }

  stopAmbient() {
    if (this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }
}
