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

  /** FF7 風格全螢幕召喚獸登場音效（向後相容別名） */
  playSummonFanfare(summonId = 'phoenix') {
    this.playSummonEpic(summonId);
  }

  _getMasterBus(ctx) {
    if (!this._masterComp || this._masterComp.context !== ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);
      this._masterComp = comp;
    }
    return this._masterComp;
  }

  /** 震撼低頻重鼓／戰鼓（Taiko + Sub-Bass） */
  _playTaiko(startTime, freqStart = 115, freqEnd = 38, volume = 0.42, dur = 0.55) {
    const ctx = this._ensure();
    if (!ctx) return;
    const bus = this._getMasterBus(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + dur * 0.72);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.04);

    // 鼓皮衝擊噪音
    const noise = ctx.createBufferSource();
    noise.buffer = this._getNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, startTime);
    lp.frequency.exponentialRampToValueAtTime(110, startTime + 0.18);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, startTime);
    nGain.gain.linearRampToValueAtTime(volume * 0.45, startTime + 0.008);
    nGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(bus);
    noise.start(startTime);
    noise.stop(startTime + 0.24);
  }

  /** 電影管弦五聲宏偉鋪底（銅管／弦樂齊鳴） */
  _playEpicBrassPad(startTime, freqs, dur = 1.4, volume = 0.11) {
    const ctx = this._ensure();
    if (!ctx) return;
    const bus = this._getMasterBus(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, startTime);
    filter.frequency.exponentialRampToValueAtTime(2200, startTime + dur * 0.55);
    filter.frequency.exponentialRampToValueAtTime(780, startTime + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.28);
    gain.gain.setValueAtTime(volume, startTime + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    filter.connect(gain);
    gain.connect(bus);

    for (const f of freqs) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, startTime);
      o2.frequency.setValueAtTime(f * 1.005, startTime);
      o1.connect(filter);
      o2.connect(filter);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + dur + 0.05);
      o2.stop(startTime + dur + 0.05);
    }
  }

  /** 滅世級低頻雷爆＋古鐘長鳴 */
  _playCataclysmBlast(startTime, isSword = false) {
    const ctx = this._ensure();
    if (!ctx) return;
    const bus = this._getMasterBus(ctx);

    // 1. 36Hz 地震級超低頻衝擊波
    this._playTaiko(startTime, 150, 32, 0.58, 1.35);
    this._playTaiko(startTime + 0.14, 98, 28, 0.48, 1.25);

    // 2. 漫天轟鳴雷爆白噪音
    const noise = ctx.createBufferSource();
    noise.buffer = this._getNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, startTime);
    lp.frequency.exponentialRampToValueAtTime(160, startTime + 1.55);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, startTime);
    nGain.gain.linearRampToValueAtTime(0.38, startTime + 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.65);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(bus);
    noise.start(startTime);
    noise.stop(startTime + 1.7);

    // 3. 古鐘與劍鳴／鳳鳴長嘯
    const bellFreqs = isSword ? [130.8, 261.6, 523.25, 1046.5] : [146.8, 293.66, 587.33, 880];
    bellFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, startTime);
      if (!isSword && idx === 3) {
        osc.frequency.exponentialRampToValueAtTime(f * 1.24, startTime + 0.35);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, startTime + 1.25);
      }
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.2 : 0.09, startTime + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, startTime + 1.85);
      osc.connect(g);
      g.connect(bus);
      osc.start(startTime);
      osc.stop(startTime + 1.9);
    });
  }

  /**
   * 精準對齊 5 幕 FF7 電影分鏡時間軸的史詩交響＋重低音音效：
   *  0.00s 裂空重擊 → 1.05s 戰鼓銅管降臨 → 2.45s 蓄力急鼓升頻 → 3.80s 0.22秒死寂 → 4.02s 滅世爆破！
   */
  playSummonEpic(summonId = 'phoenix') {
    this.stopSummonEpic();
    const ctx = this._ensure();
    if (!ctx) return;
    const isSword = summonId === 'sword';
    this._summonTimers = [];

    const schedule = (ms, fn) => {
      const id = setTimeout(() => {
        if (this.enabled) fn();
      }, ms);
      this._summonTimers.push(id);
    };

    // 暫停一般背景古箏，讓電影配樂獨佔音場
    this.stopAmbient();

    // Act 1 (0.00s): 裂空震撼＋古鐘開陣
    const t0 = ctx.currentTime;
    this._playTaiko(t0, 140, 40, 0.48, 0.72);
    this._playEpicBrassPad(t0 + 0.05, [130.81, 196.0, 261.63], 1.0, 0.12);
    [0, 3, 5, 7, 10].forEach((n, i) => this.playGuzheng(n, 0.09, 0.9, i * 0.08));

    // Act 2 (1.05s): 遠景巨神穿雲——戰鼓三連擊＋宏偉管弦鋪底
    schedule(1050, () => {
      const now = ctx.currentTime;
      this._playTaiko(now, 125, 36, 0.46, 0.55);
      this._playTaiko(now + 0.42, 125, 36, 0.42, 0.5);
      this._playTaiko(now + 0.78, 138, 38, 0.5, 0.55);
      this._playTaiko(now + 1.02, 148, 40, 0.52, 0.5);
      this._playEpicBrassPad(
        now,
        isSword ? [130.81, 196.0, 261.63, 392.0] : [146.83, 220.0, 293.66, 440.0],
        1.45,
        0.15
      );
    });

    // Act 3 (2.45s): 貼臉聚能——急促加速戰鼓＋高壓上升聚氣音波（至 3.78s 戛然而止！）
    schedule(2450, () => {
      const now = ctx.currentTime;
      const bus = this._getMasterBus(ctx);
      // 聚氣升頻震盪
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 1.3);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(600, now);
      lp.frequency.exponentialRampToValueAtTime(3600, now + 1.3);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 1.25);
      g.gain.linearRampToValueAtTime(0.0001, now + 1.33); // 3.78s 死寂切斷！
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 1.35);

      // 加速急鼓（越敲越快！）
      const beats = [0, 0.28, 0.52, 0.72, 0.88, 1.01, 1.12, 1.21];
      beats.forEach((b, idx) => {
        this._playTaiko(now + b, 110 + idx * 12, 42, 0.28 + idx * 0.03, 0.22);
      });
    });

    // Act 4 (3.80s ~ 4.02s): 刻意 0.22 秒死寂留白！

    // Act 5 (4.02s): 天崩地裂大爆發！
    schedule(4020, () => {
      const now = ctx.currentTime;
      this._playCataclysmBlast(now, isSword);
      this._playEpicBrassPad(
        now + 0.05,
        isSword ? [130.81, 261.63, 392.0, 523.25] : [146.83, 293.66, 440.0, 587.33],
        1.85,
        0.16
      );
      [5, 7, 8, 10].forEach((n, i) => this.playGuzheng(n, 0.11, 1.2, 0.12 + i * 0.09));
    });

    // 過場結束恢復戰鬥背景樂
    schedule(6400, () => {
      if (this._bgmMode === 'battle') this.startAmbient('battle');
    });
  }

  stopSummonEpic() {
    if (this._summonTimers) {
      for (const id of this._summonTimers) clearTimeout(id);
      this._summonTimers = [];
    }
  }

  /** FF7 極限技觸發切入音效（重鼓＋清越劍鳴＋上行和弦） */
  playLimitBreak() {
    const ctx = this._ensure();
    if (!ctx) return;
    this._playTaiko(ctx.currentTime, 130, 42, 0.4, 0.42);
    this.playJadeChime(9);
    [3, 5, 7, 9, 10].forEach((n, i) => {
      this.playGuzheng(n, 0.1, 0.9, i * 0.045);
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
