/**
 * Javin Trivedi — Real Master Audio & Interactive Studio FX Engine
 * Plays real audio recordings (Hosh, Ghadi, Gunehgaar teaser) through Web Audio API
 * with real-time Low-Pass Warmth Filter, Bass Shelf EQ, Analog Vinyl Tape layer,
 * 64-bin FFT AnalyserNode, and interactive plucked guitar chords.
 */
(function (global) {
  "use strict";

  const CHORD_FREQS = {
    Am: [110.0, 164.81, 220.0, 261.63, 329.63, 440.0],
    G: [98.0, 123.47, 196.0, 246.94, 293.66, 392.0],
    F: [87.31, 130.81, 174.61, 220.0, 261.63, 349.23],
    Dm9: [146.83, 220.0, 261.63, 329.63, 349.23, 523.25],
    "F#m": [92.5, 138.59, 185.0, 220.0, 277.18, 369.99],
  };

  const TRACKS = {
    hosh: {
      key: "hosh",
      name: "Hosh",
      url: "assets/audio/hosh.m4a",
      durationFallback: 166.03,
      bpm: 92,
      keyLabel: "HOSH · ORIGINAL MASTER (2:46)",
      accent: "#e89b48",
      isSnippet: false,
    },
    ghadi: {
      key: "ghadi",
      name: "Ghadi",
      url: "assets/audio/ghadi.m4a",
      durationFallback: 258.57,
      bpm: 104,
      keyLabel: "GHADI · ORIGINAL MASTER (4:18)",
      accent: "#5ce1b8",
      isSnippet: false,
    },
    gunehgaar: {
      key: "gunehgaar",
      name: "Gunehgaar",
      url: "assets/audio/gunehgaar-teaser.mp3",
      durationFallback: 24.18,
      bpm: 84,
      keyLabel: "GUNEHGAAR · UNRELEASED SNIPPET (0:24)",
      accent: "#e04f5f",
      isSnippet: true,
    },
  };

  class StudioAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.trackGain = null;
      this.guitarGain = null;
      this.vinylGain = null;
      this.bassFilter = null;
      this.masterFilter = null;
      this.analyser = null;

      this.audioEl = null;
      this.mediaSource = null;
      this.vinylNode = null;
      this.progressRaf = null;

      this.isPlaying = false;
      this.activeTrackKey = "hosh";

      this.fxLevels = {
        volume: 0.92,
        warmth: 0.9, // 0..1 -> 700Hz .. 18000Hz
        bass: 0.5, // 0..1 -> -6dB .. +8dB
        vinyl: 0.15,
      };

      this.freqData = new Uint8Array(64);
      this.onStateChange = null;
      this.onTrackProgress = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.ratio.value = 3;

        this.bassFilter = this.ctx.createBiquadFilter();
        this.bassFilter.type = "lowshelf";
        this.bassFilter.frequency.value = 115;
        this.bassFilter.gain.value = 0;

        this.masterFilter = this.ctx.createBiquadFilter();
        this.masterFilter.type = "lowpass";
        this.masterFilter.frequency.value = 16500;
        this.masterFilter.Q.value = 0.7;

        this.trackGain = this.ctx.createGain();
        this.trackGain.gain.value = this.fxLevels.volume;

        this.guitarGain = this.ctx.createGain();
        this.guitarGain.gain.value = 0.85;

        this.vinylGain = this.ctx.createGain();
        this.vinylGain.gain.value = this.fxLevels.vinyl * 0.25;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.92;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.82;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

        // Routing: Track -> trackGain -> bassFilter -> masterFilter -> compressor -> masterGain -> analyser -> out
        this.trackGain.connect(this.bassFilter);
        this.bassFilter.connect(this.masterFilter);
        this.guitarGain.connect(compressor);
        this.vinylGain.connect(compressor);
        this.masterFilter.connect(compressor);
        compressor.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this._startVinylNoise();
        this._applyFxSettings();
      }

      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return this.ctx;
    }

    _ensureAudioElement() {
      if (this.audioEl) return this.audioEl;
      const el = new Audio();
      el.preload = "metadata";
      el.addEventListener("ended", () => {
        this.stop();
      });
      this.audioEl = el;

      if (this.ctx && !this.mediaSource) {
        try {
          this.mediaSource = this.ctx.createMediaElementSource(el);
          this.mediaSource.connect(this.trackGain);
        } catch (_) {
          // Fallback to native HTMLAudio playback if MediaElementSource fails
        }
      }
      return el;
    }

    _startVinylNoise() {
      if (!this.ctx || this.vinylNode) return;
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        let sample = (Math.random() * 2 - 1) * 0.008;
        if (Math.random() < 0.00045) {
          sample += (Math.random() * 2 - 1) * 0.22;
        }
        data[i] = sample;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 2400;
      bandpass.Q.value = 0.9;

      src.connect(bandpass);
      bandpass.connect(this.vinylGain);
      src.start();
      this.vinylNode = src;
    }

    _applyFxSettings() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.trackGain) {
        this.trackGain.gain.setTargetAtTime(this.fxLevels.volume, now, 0.04);
      }
      if (this.masterFilter) {
        const cutoff = 700 + Math.pow(this.fxLevels.warmth, 2.2) * 17300;
        this.masterFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
      }
      if (this.bassFilter) {
        const db = (this.fxLevels.bass - 0.5) * 14; // -7dB to +7dB
        this.bassFilter.gain.setTargetAtTime(db, now, 0.05);
      }
      if (this.vinylGain) {
        const activeMult = this.isPlaying ? this.fxLevels.vinyl * 0.35 : 0;
        this.vinylGain.gain.setTargetAtTime(activeMult, now, 0.08);
      }
    }

    setFxLevel(param, normalized01) {
      if (!(param in this.fxLevels)) return;
      this.fxLevels[param] = Math.max(0, Math.min(1, normalized01));
      this._applyFxSettings();
    }

    pluckString(freq, duration = 1.6, velocity = 0.22) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc1.type = "triangle";
      osc2.type = "sawtooth";
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.002, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(freq * 6, 4800), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.3, 280), now + duration * 0.75);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(velocity, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.guitarGain || ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
    }

    strumChord(chordName, direction = 1) {
      const notes = CHORD_FREQS[chordName] || CHORD_FREQS.Am;
      const ordered = direction >= 0 ? notes : [...notes].reverse();
      ordered.forEach((freq, idx) => {
        setTimeout(() => {
          this.pluckString(freq, 1.85, 0.14);
        }, idx * 28);
      });
    }

    async playTrack(trackKey) {
      const track = TRACKS[trackKey] || TRACKS.hosh;
      const ctx = this.ensureContext();
      const el = this._ensureAudioElement();

      const sameTrack = this.activeTrackKey === track.key && el.src.includes(track.url);
      this.activeTrackKey = track.key;

      if (!sameTrack) {
        el.src = track.url;
        el.currentTime = 0;
      }

      if (this.trackGain && ctx) {
        const now = ctx.currentTime;
        this.trackGain.gain.cancelScheduledValues(now);
        this.trackGain.gain.setValueAtTime(0.02, now);
        this.trackGain.gain.linearRampToValueAtTime(this.fxLevels.volume, now + 0.45);
      }

      this.isPlaying = true;
      this._applyFxSettings();

      try {
        await el.play();
      } catch (_) {
        this.isPlaying = false;
      }

      this._startProgressLoop();

      if (typeof this.onStateChange === "function") {
        this.onStateChange(this.isPlaying, this.activeTrackKey, track);
      }
    }

    _startProgressLoop() {
      if (this.progressRaf) cancelAnimationFrame(this.progressRaf);
      const tick = () => {
        if (!this.isPlaying || !this.audioEl) return;
        const track = TRACKS[this.activeTrackKey] || TRACKS.hosh;
        const cur = this.audioEl.currentTime || 0;
        const dur =
          Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
            ? this.audioEl.duration
            : track.durationFallback;

        // Smooth fade-out on the unreleased Gunehgaar teaser near the end
        if (track.isSnippet && this.trackGain && this.ctx && dur - cur < 1.6) {
          this.trackGain.gain.setTargetAtTime(0.001, this.ctx.currentTime, 0.45);
        }

        if (typeof this.onTrackProgress === "function") {
          this.onTrackProgress({
            trackKey: track.key,
            currentTime: cur,
            duration: dur,
            progress: Math.min(1, cur / dur),
            playing: this.isPlaying,
          });
        }
        this.progressRaf = requestAnimationFrame(tick);
      };
      this.progressRaf = requestAnimationFrame(tick);
    }

    seekTrack(trackKey, ratio01) {
      const track = TRACKS[trackKey];
      if (!track || !this.audioEl) return;
      if (this.activeTrackKey !== trackKey) {
        this.playTrack(trackKey).then(() => {
          const dur =
            Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
              ? this.audioEl.duration
              : track.durationFallback;
          this.audioEl.currentTime = Math.max(0, Math.min(dur, dur * ratio01));
        });
        return;
      }
      const dur =
        Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
          ? this.audioEl.duration
          : track.durationFallback;
      this.audioEl.currentTime = Math.max(0, Math.min(dur, dur * ratio01));
    }

    pause() {
      if (this.audioEl) {
        this.audioEl.pause();
      }
      this.isPlaying = false;
      this._applyFxSettings();
      if (this.progressRaf) {
        cancelAnimationFrame(this.progressRaf);
        this.progressRaf = null;
      }
      if (typeof this.onStateChange === "function") {
        this.onStateChange(false, this.activeTrackKey, TRACKS[this.activeTrackKey]);
      }
    }

    stop() {
      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      }
      this.isPlaying = false;
      this._applyFxSettings();
      if (this.progressRaf) {
        cancelAnimationFrame(this.progressRaf);
        this.progressRaf = null;
      }
      if (typeof this.onTrackProgress === "function") {
        const track = TRACKS[this.activeTrackKey] || TRACKS.hosh;
        this.onTrackProgress({
          trackKey: track.key,
          currentTime: 0,
          duration: track.durationFallback,
          progress: 0,
          playing: false,
        });
      }
      if (typeof this.onStateChange === "function") {
        this.onStateChange(false, this.activeTrackKey, TRACKS[this.activeTrackKey]);
      }
    }

    toggleTrack(trackKey) {
      const key = trackKey || this.activeTrackKey;
      if (this.isPlaying && this.activeTrackKey === key) {
        this.pause();
      } else {
        this.playTrack(key);
      }
    }

    getSpectrum() {
      if (this.analyser && this.isPlaying) {
        this.analyser.getByteFrequencyData(this.freqData);
        return this.freqData;
      }
      // Subtle standby motion when paused
      const t = performance.now() * 0.002;
      for (let i = 0; i < this.freqData.length; i++) {
        this.freqData[i] = Math.max(
          8,
          Math.floor(22 + Math.sin(t + i * 0.35) * 14 + Math.cos(t * 0.7 - i * 0.2) * 8)
        );
      }
      return this.freqData;
    }

    getChordsMap() {
      return CHORD_FREQS;
    }

    getTracksMap() {
      return TRACKS;
    }
  }

  global.StudioAudioEngine = StudioAudioEngine;
})(window);
