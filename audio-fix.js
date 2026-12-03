class SoundEngine {
  constructor() {
    this.ctx = null;
    this.dest = null;
    this.bgmAudio = null;
    this.bgmSourceNode = null;
    this.sfxEnabled = true;
    this.sfxStyle = 'pop';
    this.bgmVolume = 0.65;
  }

  // Create and unlock AudioContext strictly on user gesture
  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.dest = this.ctx.createMediaStreamDestination();

      // Keep MediaStreamDestination active with an inaudible carrier oscillator
      // so MediaRecorder never drops the audio track!
      const carrier = this.ctx.createOscillator();
      const carrierGain = this.ctx.createGain();
      carrierGain.gain.value = 0.0001;
      carrier.connect(carrierGain);
      carrierGain.connect(this.dest);
      carrier.start();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  getRecordableStream() {
    this.unlock();
    return this.dest ? this.dest.stream : new MediaStream();
  }

  loadCustomBGM(file) {
    this.unlock();
    this.stopBGM();

    if (this.bgmSourceNode) {
      try { this.bgmSourceNode.disconnect(); } catch (e) {}
      this.bgmSourceNode = null;
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.src = url;
    audio.loop = true;
    audio.volume = this.bgmVolume;
    this.bgmAudio = audio;

    // Route to both speakers (ctx.destination) and video recorder (this.dest)
    if (this.ctx && this.dest) {
      this.bgmSourceNode = this.ctx.createMediaElementSource(audio);
      this.bgmSourceNode.connect(this.ctx.destination);
      this.bgmSourceNode.connect(this.dest);
    }

    // Play 1.5s confirmation preview
    audio.play().then(() => {
      setTimeout(() => {
        if (!window.isPlaying && !window.isRecording) {
          this.stopBGM();
        }
      }, 1500);
    }).catch((err) => console.warn('BGM preview:', err));

    return true;
  }

  setBGMVolume(vol) {
    this.bgmVolume = vol;
    if (this.bgmAudio) {
      this.bgmAudio.volume = Math.max(0, Math.min(1, vol));
    }
  }

  startBGM() {
    this.unlock();
    if (this.bgmAudio) {
      this.bgmAudio.currentTime = 0;
      this.bgmAudio.volume = this.bgmVolume;
      this.bgmAudio.play().catch((e) => console.warn('BGM start:', e));
    }
  }

  stopBGM() {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
    }
  }

  playDistrictPop(stepIndex = 0) {
    if (!this.sfxEnabled) return;
    if (!this.unlock() || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (this.sfxStyle === 'pop') {
      osc.type = 'sine';
      const baseFreq = 420 + (stepIndex % 8) * 24;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + 0.09);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.55, now + 0.012);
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

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.dest) gain.connect(this.dest);
      osc.start(now);
      osc.stop(now + 0.25);

    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.065);

      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.dest) gain.connect(this.dest);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  }

  playWhoosh() {
    if (!this.sfxEnabled) return;
    if (!this.unlock() || !this.ctx) return;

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
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    if (this.dest) gain.connect(this.dest);

    noise.start(now);
    noise.stop(now + 0.35);
  }
}

window.soundFX = new SoundEngine();
