/**
 * Javin Trivedi — Main Interaction, GSAP ScrollTrigger, Lenis Smooth Scroll & Reactive Canvases
 */
(function () {
  "use strict";

  const hasGSAP = typeof window.gsap !== "undefined";
  const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  const hasLenis = typeof window.Lenis !== "undefined";

  if (hasGSAP && hasScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  const audio = new window.StudioAudioEngine();
  const chordsMap = audio.getChordsMap();
  const tracksMap = audio.getTracksMap();

  const state = {
    activeVoicing: "Am",
    scrollVelocity: 0,
    mouseX: window.innerWidth * 0.5,
    mouseY: window.innerHeight * 0.5,
    vinylAngle: 0,
    clockAngle: 0,
  };

  // ==================== DOM REFERENCES ====================
  const preloader = document.getElementById("preloader");
  const btnEnterSound = document.getElementById("btn-enter-sound");
  const btnEnterMute = document.getElementById("btn-enter-mute");
  const globalAudioToggle = document.getElementById("global-audio-toggle");
  const audioToggleText = document.getElementById("audio-toggle-text");
  const hudPreset = document.getElementById("hud-preset");
  const hudAudioState = document.getElementById("hud-audio-state");
  const vinylDisc = document.getElementById("hero-vinyl-disc");
  const vinylCenterTitle = document.getElementById("vinyl-center-title");
  const heroStage = document.getElementById("hero-stage");
  const ghadiClockHand = document.getElementById("ghadi-clock-hand");
  const mixerBpm = document.getElementById("mixer-bpm");
  const activeChordHeading = document.getElementById("active-chord-heading");

  // ==================== SYNC AUDIO UI STATE ====================
  function updateAudioUI(isPlaying, trackKey, track) {
    document.body.classList.toggle("audio-playing", isPlaying);
    if (globalAudioToggle) {
      globalAudioToggle.setAttribute("aria-pressed", String(isPlaying));
    }
    if (audioToggleText) {
      audioToggleText.textContent = isPlaying ? "SOUND ON" : "SOUND OFF";
    }
    if (hudAudioState) {
      hudAudioState.textContent = isPlaying ? "PLAYING MASTER" : "STANDBY";
    }
    if (hudPreset && track) {
      hudPreset.textContent = track.keyLabel;
    }
    if (vinylCenterTitle && track) {
      vinylCenterTitle.textContent = track.name.toUpperCase();
    }
    if (mixerBpm && track) {
      mixerBpm.textContent = `${track.bpm} BPM`;
    }

    // Highlight active track chips in Sonic Lab
    document.querySelectorAll("[data-track-select]").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.trackSelect === trackKey);
    });

    // Update all discography real-track play buttons
    document.querySelectorAll("[data-track-play]").forEach((btn) => {
      const k = btn.dataset.trackPlay;
      const active = isPlaying && k === trackKey;
      btn.classList.toggle("is-playing", active);
      const icon = btn.querySelector(".audition-icon");
      const label = btn.querySelector(".audition-label");
      if (icon) icon.textContent = active ? "❚❚" : "▶";
      if (label) {
        if (k === "hosh") label.textContent = active ? "Pause “Hosh”" : "Play “Hosh” (2:46)";
        if (k === "ghadi") label.textContent = active ? "Pause “Ghadi”" : "Play “Ghadi” (4:18)";
        if (k === "gunehgaar") label.textContent = active ? "Pause Snippet" : "Play Real Snippet (0:24)";
      }
    });

    // Update status tags
    ["hosh", "ghadi", "gunehgaar"].forEach((k) => {
      const st = document.getElementById(`status-${k}`);
      if (!st) return;
      if (isPlaying && k === trackKey) {
        st.textContent = k === "gunehgaar" ? "PLAYING UNRELEASED SNIPPET" : "PLAYING ORIGINAL MASTER";
      } else {
        st.textContent = k === "gunehgaar" ? "UNRELEASED MASTER SNIPPET" : "ORIGINAL MASTER AUDIO";
      }
    });

    // Switch global CSS accent smoothly
    if (track && track.accent) {
      document.documentElement.style.setProperty("--accent", track.accent);
    }
  }

  audio.onStateChange = updateAudioUI;

  // ==================== LENIS SMOOTH SCROLL + GSAP TICKER ====================
  let lenis = null;
  if (hasLenis) {
    lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    lenis.on("scroll", (e) => {
      state.scrollVelocity = e.velocity || 0;
      if (hasScrollTrigger) ScrollTrigger.update();
    });

    if (hasGSAP) {
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      function rafFallback(time) {
        lenis.raf(time);
        requestAnimationFrame(rafFallback);
      }
      requestAnimationFrame(rafFallback);
    }
  }

  // Smooth anchor scrolling
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(targetEl, { offset: -64 });
      } else {
        targetEl.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // ==================== PRELOADER & HERO ENTRANCE ====================
  function playHeroEntrance() {
    document.body.classList.remove("is-loading");
    if (!hasGSAP) return;

    const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
    tl.from(".line-inner", {
      yPercent: 115,
      duration: 1.05,
      stagger: 0.12,
    })
      .from(
        ".reveal-hero",
        {
          y: 26,
          opacity: 0,
          duration: 0.85,
          stagger: 0.09,
        },
        "-=0.65"
      )
      .from(
        "#hero-vinyl",
        {
          scale: 0.82,
          opacity: 0,
          rotation: -35,
          duration: 1.1,
        },
        "-=0.85"
      )
      .from(
        ".floating-chord-chip",
        {
          scale: 0,
          opacity: 0,
          stagger: 0.08,
          duration: 0.6,
          ease: "back.out(1.7)",
        },
        "-=0.5"
      );
  }

  function dismissPreloader(withSound) {
    if (withSound) {
      audio.playTrack("hosh");
    }
    if (!preloader) {
      playHeroEntrance();
      return;
    }

    if (hasGSAP) {
      gsap.to(preloader, {
        yPercent: -100,
        duration: 0.85,
        ease: "power4.inOut",
        onComplete: () => {
          preloader.style.display = "none";
          playHeroEntrance();
        },
      });
    } else {
      preloader.style.display = "none";
      playHeroEntrance();
    }
  }

  if (btnEnterSound) {
    btnEnterSound.addEventListener("click", () => dismissPreloader(true));
  }
  if (btnEnterMute) {
    btnEnterMute.addEventListener("click", () => dismissPreloader(false));
  }

  // Animate preloader progress bar subtly
  if (hasGSAP) {
    gsap.from("#preloader-bar", {
      scaleX: 0,
      duration: 1.1,
      ease: "power2.out",
    });
  }

  // ==================== MAGNETIC MUSIC CURSOR ====================
  const cursor = document.getElementById("music-cursor");
  const cursorLabel = document.getElementById("cursor-label");

  if (cursor && hasGSAP && window.matchMedia("(pointer: fine)").matches) {
    const xTo = gsap.quickTo(cursor, "left", { duration: 0.2, ease: "power3" });
    const yTo = gsap.quickTo(cursor, "top", { duration: 0.2, ease: "power3" });

    window.addEventListener("mousemove", (e) => {
      state.mouseX = e.clientX;
      state.mouseY = e.clientY;
      xTo(e.clientX);
      yTo(e.clientY);
    });

    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        const label = el.dataset.cursor || "";
        if (cursorLabel) cursorLabel.textContent = label;
        cursor.classList.add("is-active");
      });
      el.addEventListener("mouseleave", () => {
        cursor.classList.remove("is-active");
        gsap.to(el, { x: 0, y: 0, duration: 0.35, ease: "power2.out" });
      });
      el.addEventListener("mousemove", (e) => {
        const rect = el.getBoundingClientRect();
        const relX = (e.clientX - rect.left - rect.width / 2) * 0.22;
        const relY = (e.clientY - rect.top - rect.height / 2) * 0.22;
        gsap.to(el, { x: relX, y: relY, duration: 0.3, ease: "power2.out" });
      });
    });
  }

  // ==================== HERO VINYL 3D TILT & SCRATCH ====================
  if (heroStage && vinylDisc) {
    heroStage.addEventListener("mousemove", (e) => {
      if (!hasGSAP) return;
      const rect = heroStage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to("#hero-vinyl", {
        rotateY: nx * 18,
        rotateX: -ny * 18,
        duration: 0.6,
        ease: "power2.out",
      });
    });

    heroStage.addEventListener("mouseleave", () => {
      if (!hasGSAP) return;
      gsap.to("#hero-vinyl", { rotateY: 0, rotateX: 0, duration: 0.8, ease: "power3.out" });
    });

    const heroVinyl = document.getElementById("hero-vinyl");
    if (heroVinyl) {
      heroVinyl.addEventListener("click", () => {
        audio.strumChord(state.activeVoicing, 1);
        state.vinylAngle += 45;
      });
    }
  }

  // Continuous vinyl rotation loop (accelerates with scroll velocity & live audio)
  function updateVinylSpin() {
    const baseSpeed = audio.isPlaying ? 1.15 : 0.22;
    const scrollBoost = Math.min(Math.abs(state.scrollVelocity) * 0.15, 4);
    state.vinylAngle = (state.vinylAngle + baseSpeed + scrollBoost) % 360;
    if (vinylDisc) {
      vinylDisc.style.transform = `rotate(${state.vinylAngle}deg)`;
    }
    state.scrollVelocity *= 0.92;
    requestAnimationFrame(updateVinylSpin);
  }
  requestAnimationFrame(updateVinylSpin);

  // ==================== GSAP SCROLLTRIGGER CHOREOGRAPHY ====================
  if (hasGSAP && hasScrollTrigger) {
    // 1. Marquee velocity-reactive loop
    const marqueeTrack = document.getElementById("marquee-track-1");
    if (marqueeTrack) {
      gsap.to(marqueeTrack, {
        xPercent: -50,
        repeat: -1,
        duration: 24,
        ease: "none",
      });
    }

    // 2. Manifesto word-by-word illumination
    const manifestoEl = document.getElementById("manifesto-text");
    if (manifestoEl) {
      const words = manifestoEl.textContent.trim().split(/\s+/);
      manifestoEl.innerHTML = words.map((w) => `<span class="word">${w}</span>`).join(" ");
      const wordSpans = manifestoEl.querySelectorAll(".word");

      ScrollTrigger.create({
        trigger: manifestoEl,
        start: "top 78%",
        end: "bottom 42%",
        scrub: true,
        onUpdate: (self) => {
          const litCount = Math.floor(self.progress * wordSpans.length);
          wordSpans.forEach((span, idx) => {
            span.classList.toggle("is-lit", idx <= litCount);
          });
        },
      });
    }

    // 3. Metric, Story, Release, Live Photo & Note Cards reveal
    gsap.utils
      .toArray(".metric-card, .story-panel, .release-card, .live-photo-card, .note-card")
      .forEach((card) => {
        gsap.from(card, {
          y: 44,
          opacity: 0,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: {
            trigger: card,
            start: "top 86%",
            once: true,
          },
        });
      });

    // 4. Floating hero chips parallax
    gsap.utils.toArray(".floating-chord-chip").forEach((chip, idx) => {
      gsap.to(chip, {
        y: (idx % 2 === 0 ? -1 : 1) * 55,
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: 1.2,
        },
      });
    });

    // 5. Notebook subtle differential parallax
    gsap.utils.toArray(".note-card").forEach((card) => {
      const speed = parseFloat(card.dataset.speed || "1");
      gsap.to(card, {
        y: (1 - speed) * 140,
        scrollTrigger: {
          trigger: "#notebook",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    });
  }

  // ==================== AUDIO CONTROLS & REAL TRACK PLAYERS ====================
  if (globalAudioToggle) {
    globalAudioToggle.addEventListener("click", () => {
      audio.toggleTrack();
    });
  }

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = String(s % 60).padStart(2, "0");
    return `${m}:${r}`;
  }

  audio.onTrackProgress = ({ trackKey, currentTime, duration, progress, playing }) => {
    const bar = document.getElementById(`progress-${trackKey}`);
    const timeEl = document.getElementById(`time-${trackKey}`);
    if (bar) bar.style.width = `${(progress * 100).toFixed(1)}%`;
    if (timeEl) timeEl.textContent = `${fmtSec(currentTime)} / ${fmtSec(duration)}`;

    // Rotate Ghadi clock hand smoothly with real playback time
    if (trackKey === "ghadi" && playing && ghadiClockHand) {
      const deg = (currentTime * 36) % 360;
      ghadiClockHand.style.transform = `translateX(-50%) rotate(${deg}deg)`;
    }
  };

  const heroPlayGunehgaar = document.getElementById("hero-play-gunehgaar");
  if (heroPlayGunehgaar) {
    heroPlayGunehgaar.addEventListener("click", () => {
      audio.toggleTrack("gunehgaar");
    });
  }

  document.querySelectorAll("[data-track-play]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.trackPlay;
      if (key) audio.toggleTrack(key);
    });
  });

  document.querySelectorAll("[data-seek-track]").forEach((trackBar) => {
    trackBar.addEventListener("click", (e) => {
      const key = trackBar.dataset.seekTrack;
      if (!key) return;
      const rect = trackBar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.seekTrack(key, ratio);
    });
  });

  // Chord badges & floating chips trigger live guitar strums
  document.querySelectorAll("[data-strum], .floating-chord-chip").forEach((el) => {
    el.addEventListener("click", () => {
      const chord = el.dataset.strum || el.dataset.chord || "Am";
      audio.strumChord(chord, 1);
      setActiveVoicing(chord);
    });
  });

  // ==================== INTERACTIVE GUITAR STRINGS CANVAS ====================
  const stringsCanvas = document.getElementById("strings-canvas");
  const stringPhysics = Array.from({ length: 6 }, (_, i) => ({
    index: i,
    amp: 0,
    phase: 0,
    glow: 0,
    lastTrigger: 0,
  }));

  function setActiveVoicing(voicing) {
    if (!chordsMap[voicing]) return;
    state.activeVoicing = voicing;
    if (activeChordHeading) {
      const suffix =
        voicing === "Dm9" ? "(Ghadi Voicing)" : voicing === "F#m" ? "(Gunehgaar Voicing)" : "(Hosh Voicing)";
      activeChordHeading.textContent = `Chord: ${voicing} ${suffix}`;
    }
    document.querySelectorAll(".voicing-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.voicing === voicing);
    });
  }

  document.querySelectorAll(".voicing-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.voicing;
      setActiveVoicing(v);
      strumVisualAndAudio(v);
    });
  });

  function triggerSingleString(idx, velocity = 1) {
    const s = stringPhysics[idx];
    const now = performance.now();
    if (!s || now - s.lastTrigger < 75) return;
    s.lastTrigger = now;
    s.amp = 14 * velocity;
    s.phase = 0;
    s.glow = 1;

    const freqs = chordsMap[state.activeVoicing] || chordsMap.Am;
    audio.pluckString(freqs[idx], 1.75, 0.22, "arp");
  }

  function strumVisualAndAudio(voicing) {
    const freqs = chordsMap[voicing] || chordsMap.Am;
    freqs.forEach((_, idx) => {
      setTimeout(() => {
        triggerSingleString(idx, 1.05);
      }, idx * 32);
    });
  }

  const btnStrumAll = document.getElementById("btn-strum-all");
  if (btnStrumAll) {
    btnStrumAll.addEventListener("click", () => {
      strumVisualAndAudio(state.activeVoicing);
    });
  }

  if (stringsCanvas) {
    const sCtx = stringsCanvas.getContext("2d");
    let prevMouseY = null;

    function handleStringPointer(clientX, clientY) {
      const rect = stringsCanvas.getBoundingClientRect();
      const relY = ((clientY - rect.top) / rect.height) * stringsCanvas.height;
      const spacing = stringsCanvas.height / 7;

      stringPhysics.forEach((s, idx) => {
        const stringY = spacing * (idx + 1);
        const crossed =
          prevMouseY !== null &&
          ((prevMouseY <= stringY && relY >= stringY) || (prevMouseY >= stringY && relY <= stringY));
        const near = Math.abs(relY - stringY) < 10;
        if (crossed || near) {
          triggerSingleString(idx, 1);
        }
      });

      prevMouseY = relY;
    }

    stringsCanvas.addEventListener("mousemove", (e) => {
      handleStringPointer(e.clientX, e.clientY);
    });
    stringsCanvas.addEventListener("mouseleave", () => {
      prevMouseY = null;
    });
    stringsCanvas.addEventListener("click", (e) => {
      prevMouseY = null;
      handleStringPointer(e.clientX, e.clientY);
    });

    function drawStrings() {
      const w = stringsCanvas.width;
      const h = stringsCanvas.height;
      sCtx.clearRect(0, 0, w, h);

      // Fret markers
      const frets = [0.18, 0.36, 0.54, 0.72, 0.88];
      sCtx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      sCtx.lineWidth = 2;
      frets.forEach((fx) => {
        sCtx.beginPath();
        sCtx.moveTo(w * fx, 14);
        sCtx.lineTo(w * fx, h - 14);
        sCtx.stroke();
      });

      const spacing = h / 7;
      const noteNames = ["6", "5", "4", "3", "2", "1"];

      stringPhysics.forEach((s, idx) => {
        const y = spacing * (idx + 1);
        s.phase += 0.52;
        s.amp *= 0.935;
        s.glow *= 0.94;

        sCtx.beginPath();
        const thickness = 2.6 - idx * 0.28;
        sCtx.lineWidth = thickness + s.glow * 1.4;
        sCtx.strokeStyle =
          s.glow > 0.08
            ? `rgba(232, 155, 72, ${0.45 + s.glow * 0.55})`
            : "rgba(244, 239, 230, 0.38)";

        for (let x = 0; x <= w; x += 14) {
          const envelope = Math.sin((x / w) * Math.PI);
          const displacement = Math.sin(s.phase) * s.amp * envelope;
          if (x === 0) sCtx.moveTo(x, y + displacement);
          else sCtx.lineTo(x, y + displacement);
        }
        sCtx.stroke();

        // String number badge
        sCtx.fillStyle = s.glow > 0.1 ? "#e89b48" : "rgba(244,239,230,0.35)";
        sCtx.font = "11px JetBrains Mono, monospace";
        sCtx.fillText(noteNames[idx], 14, y - 6);
      });

      requestAnimationFrame(drawStrings);
    }
    requestAnimationFrame(drawStrings);
  }

  // ==================== MASTER FX CONSOLE & TRACK SWITCHER ====================
  document.querySelectorAll("[data-track-select]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const key = chip.dataset.trackSelect;
      if (!key) return;
      audio.playTrack(key);
      if (key === "hosh") setActiveVoicing("Am");
      if (key === "ghadi") setActiveVoicing("Dm9");
      if (key === "gunehgaar") setActiveVoicing("F#m");
    });
  });

  ["volume", "warmth", "bass", "vinyl"].forEach((param) => {
    const slider = document.getElementById(`fx-${param}`);
    const valEl = document.getElementById(`val-${param}`);
    if (!slider) return;
    slider.addEventListener("input", () => {
      const val = Number(slider.value);
      if (valEl) valEl.textContent = `${val}%`;
      audio.setFxLevel(param, val / 100);
    });
  });

  // ==================== 4 LIVE REACTIVE CANVASES ====================
  const bgCanvas = document.getElementById("bg-frequency-canvas");
  const haloCanvas = document.getElementById("hero-halo-canvas");
  const labSpecCanvas = document.getElementById("lab-spectrum-canvas");
  const footerWaveCanvas = document.getElementById("footer-wave-canvas");
  const glitchCanvas = document.getElementById("gunehgaar-glitch-canvas");

  function resizeBgCanvas() {
    if (!bgCanvas) return;
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }
  resizeBgCanvas();
  window.addEventListener("resize", resizeBgCanvas);

  function renderCanvases() {
    const spectrum = audio.getSpectrum();
    const track = tracksMap[audio.activeTrackKey] || tracksMap.hosh;
    const accent = track.accent || "#e89b48";
    const t = performance.now() * 0.0012;

    // Average energy
    let energy = 0;
    for (let i = 0; i < spectrum.length; i++) energy += spectrum[i];
    energy = energy / spectrum.length / 255;

    // 1. Background Ambient Frequency Ribbons
    if (bgCanvas) {
      const ctx = bgCanvas.getContext("2d");
      const w = bgCanvas.width;
      const h = bgCanvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let line = 0; line < 3; line++) {
        ctx.beginPath();
        ctx.strokeStyle =
          line === 0
            ? `rgba(232, 155, 72, ${0.07 + energy * 0.14})`
            : line === 1
            ? `rgba(92, 225, 184, ${0.04 + energy * 0.09})`
            : `rgba(224, 79, 95, ${0.04 + energy * 0.09})`;
        ctx.lineWidth = 1.25;

        for (let x = 0; x <= w; x += 28) {
          const bin = Math.floor((x / w) * (spectrum.length - 1));
          const amp = (spectrum[bin] / 255) * (55 + line * 24);
          const yBase = h * (0.28 + line * 0.22);
          const y = yBase + Math.sin(x * 0.0045 + t * (1 + line * 0.35)) * (22 + amp);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    // 2. Hero Radial Frequency Halo
    if (haloCanvas) {
      const ctx = haloCanvas.getContext("2d");
      const w = haloCanvas.width;
      const h = haloCanvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const baseR = 182;

      ctx.clearRect(0, 0, w, h);
      const bars = 64;
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 + t * 0.25;
        const mag = (spectrum[i % spectrum.length] / 255) * (audio.isPlaying ? 68 : 26);
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + 8 + mag);
        const y2 = cy + Math.sin(angle) * (baseR + 8 + mag);

        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.25 + (mag / 70) * 0.65;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 3. Sonic Lab Mini Spectrum Analyzer
    if (labSpecCanvas) {
      const ctx = labSpecCanvas.getContext("2d");
      const w = labSpecCanvas.width;
      const h = labSpecCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = 36;
      const barW = w / barCount - 3;
      for (let i = 0; i < barCount; i++) {
        const val = spectrum[i % spectrum.length] / 255;
        const barH = Math.max(4, val * (h - 12));
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.35 + val * 0.65;
        ctx.fillRect(i * (barW + 3) + 2, h - barH - 4, barW, barH);
      }
      ctx.globalAlpha = 1;
    }

    // 4. Footer Waveform Ribbon
    if (footerWaveCanvas) {
      const ctx = footerWaveCanvas.getContext("2d");
      const w = footerWaveCanvas.width;
      const h = footerWaveCanvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.beginPath();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      for (let x = 0; x <= w; x += 16) {
        const bin = Math.floor((x / w) * (spectrum.length - 1));
        const val = (spectrum[bin] / 255) * 26;
        const y = h / 2 + Math.sin(x * 0.015 + t * 2.4) * (6 + val);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 5. Gunehgaar Unreleased Vault Distortion Canvas
    if (glitchCanvas) {
      const ctx = glitchCanvas.getContext("2d");
      const w = glitchCanvas.width;
      const h = glitchCanvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < 18; i++) {
        const binVal = spectrum[(i * 2) % spectrum.length] / 255;
        const y = (i / 18) * h;
        const sliceW = 40 + binVal * w * 0.85;
        ctx.fillStyle = `rgba(224, 79, 95, ${0.08 + binVal * 0.25})`;
        ctx.fillRect((Math.sin(t * 2 + i) * 0.5 + 0.5) * (w - sliceW), y, sliceW, 3 + binVal * 6);
      }
    }

    requestAnimationFrame(renderCanvases);
  }
  requestAnimationFrame(renderCanvases);

  // ==================== EPK ACTIONS & PHOTO LIGHTBOX ====================
  const copyPressBioBtn = document.getElementById("copy-press-bio");
  if (copyPressBioBtn) {
    copyPressBioBtn.addEventListener("click", async () => {
      const bioText = [
        "JAVIN TRIVEDI (@javintrivedi) — Age 22 | Independent Indian Singer-Songwriter, Composer & Producer",
        "",
        "In just 5 months since debuting, Javin Trivedi has reached 2,000+ listeners across his first two independent singles ('Hosh' and 'Ghadi') and performed live across multiple venues in Chennai and Jaipur, with his upcoming single 'Gunehgaar' next in the pipeline.",
        "",
        "\"I started writing music as a way to express emotions and experiences that I couldn't always put into ordinary words. What began as a personal creative outlet gradually became a journey of songwriting, composition and independent music production. As an independent Indian singer-songwriter, I write, compose and experiment with producing my own music, primarily in Hindi. My sound draws from honest storytelling, acoustic influences and contemporary melodies, with an emphasis on lyrics that people can emotionally connect with. My mission is to build an independent music career, create music that resonates beyond geographical boundaries, and reach a national audience without losing the honesty and individuality that define my work.\"",
        "",
        "Spotify: https://open.spotify.com/artist/6GZJd9Dm4In7Mu2jdHdqby | Apple Music: https://music.apple.com/in/artist/javin-trivedi/6786873968 | Instagram & YouTube: @javintrivedi",
      ].join("\n");

      try {
        await navigator.clipboard.writeText(bioText);
        const prev = copyPressBioBtn.textContent;
        copyPressBioBtn.textContent = "Official Press Bio Copied ✓";
        setTimeout(() => {
          copyPressBioBtn.textContent = prev;
        }, 2400);
      } catch (_) {
        // Fallback ignored cleanly
      }
    });
  }

  const printEpkBtn = document.getElementById("print-epk-btn");
  if (printEpkBtn) {
    printEpkBtn.addEventListener("click", () => {
      window.print();
    });
  }

  const lightbox = document.getElementById("photo-lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");

  document.querySelectorAll("[data-lightbox]").forEach((card) => {
    card.addEventListener("click", () => {
      if (!lightbox || !lightboxImg) return;
      lightboxImg.src = card.dataset.lightbox || "";
      if (lightboxCaption) lightboxCaption.textContent = card.dataset.caption || "";
      lightbox.classList.add("is-open");
    });
  });

  if (lightboxClose && lightbox) {
    lightboxClose.addEventListener("click", () => lightbox.classList.remove("is-open"));
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) lightbox.classList.remove("is-open");
    });
  }

  // ==================== CONNECT FORM & COPY LINK ====================
  const copyBtn = document.getElementById("copy-artist-link");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const url = "https://open.spotify.com/artist/6GZJd9Dm4In7Mu2jdHdqby";
      try {
        await navigator.clipboard.writeText(url);
        const old = copyBtn.textContent;
        copyBtn.textContent = "Copied Spotify URL ✓";
        setTimeout(() => {
          copyBtn.textContent = old;
        }, 2200);
      } catch (_) {
        window.open(url, "_blank", "noopener");
      }
    });
  }

  const presaveForm = document.getElementById("presave-form");
  const formFeedback = document.getElementById("form-feedback");
  if (presaveForm) {
    presaveForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("fan-name")?.value.trim() || "Friend";
      const email = document.getElementById("fan-email")?.value.trim() || "";
      const intent = document.getElementById("fan-intent")?.value || "live";
      const city = document.getElementById("fan-city")?.value.trim() || "Unspecified";
      const notes = document.getElementById("fan-notes")?.value.trim() || "";
      const endpoint = (presaveForm.dataset.endpoint || "").trim();

      if (endpoint) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ name, email, intent, city, notes }),
          });
          if (res.ok) {
            if (formFeedback) {
              formFeedback.textContent = `Sent! Thank you, ${name} — Javin’s studio team received your inquiry.`;
            }
            presaveForm.reset();
            return;
          }
        } catch (_) {
          // Fall through to brief copy
        }
      }

      const brief = `Booking/Press Brief — ${name} (${email}) | Type: ${intent} | City/Date: ${city} | Notes: ${notes}`;
      try {
        await navigator.clipboard.writeText(brief);
        if (formFeedback) {
          formFeedback.textContent = `Brief copied to clipboard for ${name} — paste into an email or DM @javintrivedi (or add your Formspree URL to data-endpoint for auto-email).`;
        }
      } catch (_) {
        if (formFeedback) {
          formFeedback.textContent = `Ready, ${name} — reach out on Instagram @javintrivedi or configure data-endpoint on the form for direct email.`;
        }
      }
      presaveForm.reset();
    });
  }
})();
