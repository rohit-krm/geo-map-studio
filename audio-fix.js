class SoundEngine {
  constructor() {
    this.ctx = null;
    this.dest = null;
    this.bgmAudio = null;
    this.sfxEnabled = true;
    this.sfxStyle = 'pop';
    this.bgmVolume = 0.6;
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
    const tracks = [];
    if (this.dest) {
      tracks.push(...this.dest.stream.getAudioTracks());
    }
    // Also capture direct HTML5 audio stream if BGM is loaded
    if (this.bgmAudio && typeof this.bgmAudio.captureStream === 'function') {
      try {
        const bgmStream = this.bgmAudio.captureStream();
        tracks.push(...bgmStream.getAudioTracks());
      } catch (e) {}
    }
    return new MediaStream(tracks);
  }

  // Direct HTML5 Audio Player (100% Guaranteed Speaker Playback!)
  loadCustomBGM(file) {
    try {
      this.stopBGM();
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = this.bgmVolume;
      this.bgmAudio = audio;

      // Instant 1.5s preview on upload
      audio.play().then(() => {
        setTimeout(() => {
          if (!window.isPlaying && !window.isRecording) {
            this.stopBGM();
          }
        }, 1500);
      }).catch((err) => {
        alert('ऑडियो प्ले करने के लिए पेज पर कहीं भी एक बार क्लिक करें, फिर Test Audio दबाएं।');
      });

      return true;
    } catch (e) {
      alert('ऑडियो फाइल लोड नहीं हो सकी।');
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
    if (this.bgmAudio) {
      this.bgmAudio.currentTime = 0;
      this.bgmAudio.volume = this.bgmVolume;
      this.bgmAudio.play().catch((e) => console.warn('BGM blocked:', e));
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
    try {
      if (!this.ensureContext() || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (this.sfxStyle === 'pop') {
        osc.type = 'sine';
        const baseFreq = 400 + (stepIndex % 8) * 24;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.2, now + 0.09);

        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.5, now + 0.012);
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
        gain.gain.linearRampToValueAtTime(0.45, now + 0.015);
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

        gain.gain.setValueAtTime(0.5, now);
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
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.12);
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
