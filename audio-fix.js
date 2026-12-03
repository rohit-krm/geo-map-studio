class SoundEngine {
  constructor() {
    this.ctx = null;
    this.dest = null;
    this.bgmAudio = null;
    this.bgmSourceNode = null;
    this.bgmGain = null;
    this.sfxEnabled = true;
    this.sfxStyle = 'pop';
    this.bgmVolume = 0.5;
  }

  ensureContext() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.dest = this.ctx.createMediaStreamDestination();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  getRecordableStream() {
    this.ensureContext();
    return this.dest ? this.dest.stream : new MediaStream();
  }

  // Native HTML5 Audio + WebAudio Dual Routing (Instant Play, Zero Decode Delay!)
  loadCustomBGM(file) {
    try {
      this.stopBGM();
      if (this.bgmSourceNode) {
        try { this.bgmSourceNode.disconnect(); } catch (e) {}
        this.bgmSourceNode = null;
      }

      const url = URL.createObjectURL(file);
      const audio = new Audio();
      audio.src = url;
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.bgmVolume;
      this.bgmAudio = audio;

      // Connect to WebAudio destination for Video Export recording
      if (this.ensureContext() && this.ctx && this.dest) {
        try {
          this.bgmSourceNode = this.ctx.createMediaElementSource(audio);
          this.bgmGain = this.ctx.createGain();
          this.bgmGain.gain.value = 1.0; // Volume controlled directly via audio.volume
          this.bgmSourceNode.connect(this.bgmGain);
          this.bgmGain.connect(this.ctx.destination);
          this.bgmGain.connect(this.dest);
        } catch (err) {
          console.warn('MediaElement routing fallback:', err);
        }
      }

      // Play 1.5s confirmation preview immediately
      audio.play().then(() => {
        setTimeout(() => {
          if (!window.isPlaying && !window.isRecording) {
            this.stopBGM();
          }
        }, 1500);
      }).catch((e) => console.warn('Preview blocked:', e));

      return true;
    } catch (e) {
      alert('ऑडियो लोड करने में समस्या आई।');
      return false;
    }
  }

  setBGMVolume(vol) {
    this.bgmVolume = vol;
    if (this.bgmAudio) {
      this.bgmAudio.volume = Math.max(0, Math.min(1, vol));
    }
  }

  startBGM() {
    try {
      this.ensureContext();
      if (this.bgmAudio) {
        this.bgmAudio.currentTime = 0;
        this.bgmAudio.volume = this.bgmVolume;
        this.bgmAudio.play().catch((e) => console.warn('BGM play issue:', e));
      }
    } catch (e) {}
  }

  stopBGM() {
    try {
      if (this.bgmAudio) {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      }
    } catch (e) {}
  }

  playDistrictPop(stepIndex = 0) {
    if (!this.sfxEnabled) return;
    try {
      if (!this.ensureContext() || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (this.sfxStyle === 'pop') {
        osc.type = 'sine';
        const baseFreq = 380 + (stepIndex % 8) * 22;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.2, now + 0.09);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.45, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        if (this.dest) gain.connect(this.dest);
        osc.start(now);
        osc.stop(now + 0.13);

      } else if (this.sfxStyle === 'blip') {
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const freq = scale[stepIndex % scale.length];
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.4, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        if (this.dest) gain.connect(this.dest);
        osc.start(now);
        osc.stop(now + 0.25);

      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.065);

        gain.gain.setValueAtTime(0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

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
      if (!this.ensureContext() || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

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
      gain.gain.linearRampToValueAtTime(0.32, now + 0.12);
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
