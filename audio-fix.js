class SoundEngine {
  constructor() {
    this.ctx = null;
    this.dest = null;
    this.bgmElement = null;
    this.bgmSource = null;
    this.bgmGain = null;
    this.sfxEnabled = true;
    this.sfxStyle = 'pop'; // 'pop' | 'blip' | 'typewriter'
    this.bgmVolume = 0.35;
  }

  init() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.dest = this.ctx.createMediaStreamDestination();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  getRecordableStream() {
    if (this.init() && this.dest) {
      return this.dest.stream;
    }
    return new MediaStream();
  }

  loadCustomBGM(file) {
    try {
      this.init();
      if (this.bgmElement) {
        this.bgmElement.pause();
        this.bgmElement.src = '';
      }
      const url = URL.createObjectURL(file);
      this.bgmElement = new Audio(url);
      this.bgmElement.loop = true;

      if (this.ctx && this.dest) {
        this.bgmSource = this.ctx.createMediaElementSource(this.bgmElement);
        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this.bgmVolume;

        this.bgmSource.connect(this.bgmGain);
        this.bgmGain.connect(this.ctx.destination);
        this.bgmGain.connect(this.dest);
      }
    } catch (e) {
      console.warn('BGM load warning:', e);
    }
  }

  setBGMVolume(vol) {
    this.bgmVolume = vol;
    if (this.bgmGain) this.bgmGain.gain.value = vol;
  }

  startBGM() {
    try {
      if (this.bgmElement) {
        this.init();
        this.bgmElement.currentTime = 0;
        this.bgmElement.play().catch(() => {});
      }
    } catch (e) {}
  }

  stopBGM() {
    try {
      if (this.bgmElement) {
        this.bgmElement.pause();
        this.bgmElement.currentTime = 0;
      }
    } catch (e) {}
  }

  playDistrictPop(stepIndex = 0) {
    if (!this.sfxEnabled) return;
    try {
      if (!this.init() || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (this.sfxStyle === 'pop') {
        osc.type = 'sine';
        const baseFreq = 340 + (stepIndex % 8) * 18;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + 0.085);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        if (this.dest) gain.connect(this.dest);
        osc.start(now);
        osc.stop(now + 0.12);

      } else if (this.sfxStyle === 'blip') {
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const freq = scale[stepIndex % scale.length];
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        if (this.dest) gain.connect(this.dest);
        osc.start(now);
        osc.stop(now + 0.23);

      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.06);

        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        if (this.dest) gain.connect(this.dest);
        osc.start(now);
        osc.stop(now + 0.08);
      }
    } catch (e) {}
  }

  playWhoosh() {
    if (!this.sfxEnabled) return;
    try {
      if (!this.init() || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(1100, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.34);
      filter.Q.value = 2.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.dest) gain.connect(this.dest);

      noise.start(now);
      noise.stop(now + 0.35);
    } catch (e) {}
  }
}

window.soundFX = new SoundEngine();
