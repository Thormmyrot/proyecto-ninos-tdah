/**
 * Neuroaventura: Audio Engine Pro
 * Sintetizador Web Audio API puro con diseño acústico orgánico adaptado para TDAH:
 * - Sonido de oleaje ambiental continuo y respiración marina 4-7-8.
 * - Ruptura de agua profunda (rumble subacuático previo al salto).
 * - Clic de obturador mecánico realista.
 * - Graznidos de gaviota modulados por frecuencia.
 * - Arpegios mayores radiantes para refuerzo dopaminérgico.
 * - Fanfarria de victoria y narración en español del Capitán Pelícano.
 */

// Catalogo unico para sustituir voces, efectos y musica sin recorrer la logica
// de cada estacion. `source` admite una ruta local futura; mientras sea null se
// usa el fallback procedural existente, cuando lo haya.
const STATION_AUDIO_CATALOG = Object.freeze({
  station_1: Object.freeze({
    id: 'station_1',
    voice: 'captain_pelican',
    backgroundMusic: Object.freeze({ source: null, loop: true, volume: 0.06, fallback: 'ocean' }),
    effects: Object.freeze(['pre_breach_rumble', 'water_splash', 'camera_shutter'])
  }),
  station_2: Object.freeze({
    id: 'station_2',
    voice: 'jungle_explorer',
    backgroundMusic: Object.freeze({ source: null, loop: true, volume: 0.05, fallback: null }),
    effects: Object.freeze(['animal_call', 'sequence_step', 'sequence_correct'])
  }),
  station_3: Object.freeze({
    id: 'station_3',
    voice: 'rescue_dispatch',
    backgroundMusic: Object.freeze({ source: null, loop: true, volume: 0.05, fallback: null }),
    effects: Object.freeze(['engine_hum', 'brake_gentle', 'stop_signal_alert'])
  }),
  station_4: Object.freeze({
    id: 'station_4',
    voice: 'aquarium_keeper',
    backgroundMusic: Object.freeze({ source: null, loop: true, volume: 0.05, fallback: null }),
    effects: Object.freeze(['bubble_pop', 'tool_action', 'alarm_reorder'])
  })
});

const SCREEN_TO_STATION_AUDIO = Object.freeze({
  'screen-game-whale': 'station_1',
  'screen-game-animals': 'station_2',
  'screen-game-rescue': 'station_3',
  'screen-game-aquarium': 'station_4'
});

const FAUNA_AUDIO_MAP = Object.freeze({
  toucan: 'assets/audio/fauna_toucan.ogg',
  monkey: 'assets/audio/fauna_howler.ogg',
  howler: 'assets/audio/fauna_howler.ogg',
  macaw: 'assets/audio/fauna_macaw.wav',
  booby: 'assets/audio/fauna_macaw.wav',
  jaguar: 'assets/audio/fauna_jaguar.flac',
  frog: 'assets/audio/fauna_frog.ogg',
  dolphin: 'assets/audio/fauna_frog.ogg'
});

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ambientPlaying = false;
    this.ambientGain = null;
    this.ambientSource = null;
    this.ambientFilter = null;
    this.lfo = null;
    this.ambientStopTimer = null;
    this.soundEnabled = true;
    this.activeStationAudio = null;
    this.stationMusicElement = null;
    this.faunaBuffers = new Map();
    this.faunaLoadPromises = new Map();
    this.activeFaunaSources = new Set();
  }

  init() {
    if (!this.ctx) {
      const AudioContext = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) ||
        (typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext));
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    if (!this.soundEnabled && this.ambientGain && this.ctx) {
      this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);
    } else if (this.soundEnabled && this.ambientGain && this.ctx) {
      this.ambientGain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    }
    return this.soundEnabled;
  }

  getStationAudioProfile(stationId) {
    return STATION_AUDIO_CATALOG[stationId] || null;
  }

  getStationForScreen(screenId) {
    return SCREEN_TO_STATION_AUDIO[screenId] || null;
  }

  startStationAudio(stationId) {
    const profile = this.getStationAudioProfile(stationId);
    if (!profile) {
      this.stopStationAudio(true);
      return null;
    }
    if (this.activeStationAudio === stationId) return profile;

    this.stopStationAudio(true);
    this.activeStationAudio = stationId;
    const music = profile.backgroundMusic;
    if (music.source && typeof Audio !== 'undefined') {
      const element = new Audio(music.source);
      element.loop = music.loop;
      element.volume = music.volume;
      this.stationMusicElement = element;
      if (this.soundEnabled) element.play().catch(() => {});
    } else if (music.fallback === 'ocean') {
      this.startOceanAmbience();
    }
    return profile;
  }

  stopStationAudio(immediate = false) {
    if (this.stationMusicElement) {
      this.stationMusicElement.pause();
      this.stationMusicElement.currentTime = 0;
      this.stationMusicElement = null;
    }
    this.stopOceanAmbience(immediate);
    this.activeStationAudio = null;
  }

  syncStationAudioForScreen(screenId) {
    const stationId = this.getStationForScreen(screenId);
    return stationId ? this.startStationAudio(stationId) : (this.stopStationAudio(false), null);
  }

  // Paisaje sonoro marino continuo (oleaje suave y respiración calmante)
  startOceanAmbience() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    // Si ya existe un temporizador de detención progresiva (fade-out), cancelarlo y restaurar ganancia
    if (this.ambientStopTimer) {
      clearTimeout(this.ambientStopTimer);
      this.ambientStopTimer = null;
      if (this.ambientPlaying && this.ambientGain && this.ambientSource) {
        try {
          this.ambientGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.ambientGain.gain.setValueAtTime(0.06, this.ctx.currentTime);
          return;
        } catch (e) {}
      }
    }

    // Evitar audio superpuesto si ya está activo
    if (this.ambientPlaying) return;

    try {
      const bufferSize = this.ctx.sampleRate * 4;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Ruido rosa suave
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        data[i] = (b0 + b1 + b2) * 0.15;
      }

      this.ambientSource = this.ctx.createBufferSource();
      this.ambientSource.buffer = buffer;
      this.ambientSource.loop = true;

      this.ambientFilter = this.ctx.createBiquadFilter();
      this.ambientFilter.type = 'lowpass';
      this.ambientFilter.frequency.setValueAtTime(350, this.ctx.currentTime);

      // LFO para emular el flujo y reflujo de las olas (cada 5.5 seg)
      this.lfo = this.ctx.createOscillator();
      this.lfo.frequency.setValueAtTime(0.18, this.ctx.currentTime); // ~5.5 seg ciclo
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(220, this.ctx.currentTime);
      this.lfo.connect(lfoGain);
      lfoGain.connect(this.ambientFilter.frequency);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.06, this.ctx.currentTime);

      this.ambientSource.connect(this.ambientFilter);
      this.ambientFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.ctx.destination);

      this.lfo.start();
      this.ambientSource.start();
      this.ambientPlaying = true;
    } catch (e) {
      console.warn('Ambient ocean audio could not start:', e);
    }
  }

  stopOceanAmbience(immediate = false) {
    if (this.ambientStopTimer) {
      clearTimeout(this.ambientStopTimer);
      this.ambientStopTimer = null;
    }

    if (!this.ambientPlaying && !this.ambientSource) return;

    if (immediate) {
      try {
        if (this.ambientGain && this.ctx) {
          this.ambientGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);
        }
        if (this.ambientSource) {
          this.ambientSource.stop();
          this.ambientSource.disconnect();
          this.ambientSource = null;
        }
        if (this.lfo) {
          this.lfo.stop();
          this.lfo.disconnect();
          this.lfo = null;
        }
      } catch (e) {}
      this.ambientPlaying = false;
      return;
    }

    if (this.ambientPlaying && this.ambientGain && this.ctx) {
      try {
        this.ambientGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.0);
        this.ambientStopTimer = setTimeout(() => {
          try {
            if (this.ambientSource) {
              this.ambientSource.stop();
              this.ambientSource.disconnect();
              this.ambientSource = null;
            }
            if (this.lfo) {
              this.lfo.stop();
              this.lfo.disconnect();
              this.lfo = null;
            }
          } catch (e) {}
          this.ambientPlaying = false;
          this.ambientStopTimer = null;
        }, 1100);
      } catch (e) {
        this.stopOceanAmbience(true);
      }
    } else {
      this.ambientPlaying = false;
    }
  }

  // Rumble subacuático previo al salto (clave anticipatoria neurocognitiva)
  playPreBreachRumble() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.5);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.6);
  }

  // Clic mecánico realista de obturador réflex
  playShutterSound() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Click 1: Apertura cortinilla
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    const filter1 = this.ctx.createBiquadFilter();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(1800, now);
    osc1.frequency.exponentialRampToValueAtTime(120, now + 0.04);

    filter1.type = 'highpass';
    filter1.frequency.setValueAtTime(800, now);

    gain1.gain.setValueAtTime(0.28, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc1.connect(filter1);
    filter1.connect(gain1);
    gain1.connect(this.ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.05);

    // Click 2: Espejo
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    const filter2 = this.ctx.createBiquadFilter();

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(320, now + 0.055);
    osc2.frequency.exponentialRampToValueAtTime(60, now + 0.12);

    filter2.type = 'lowpass';
    filter2.frequency.setValueAtTime(450, now + 0.055);

    gain2.gain.setValueAtTime(0.35, now + 0.055);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc2.connect(filter2);
    filter2.connect(gain2);
    gain2.connect(this.ctx.destination);

    osc2.start(now + 0.055);
    osc2.stop(now + 0.14);
  }

  // Salpicadura física cuando la ballena rompe la superficie
  playWaterBreach() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.65;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.26));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(850, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.6);
    filter.Q.setValueAtTime(2.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(now);
  }

  // Graznido amistoso de gaviota
  playSeagullCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.linearRampToValueAtTime(2150, now + 0.11);
    osc.frequency.linearRampToValueAtTime(1650, now + 0.28);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(19, now);
    lfoGain.gain.setValueAtTime(55, now);
    lfo.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(now + 0.3);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.31);
  }

  // Refuerzo dopaminérgico radiante (Arpegio C5 - E5 - G5 - C6)
  playPositiveReward() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.38);
      }, idx * 75);
    });
  }

  // Fanfarria alegre al completar la sesión
  playVictoryFanfare() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const fanfare = [
      { f: 523.25, d: 0.15, t: 0 },
      { f: 659.25, d: 0.15, t: 140 },
      { f: 783.99, d: 0.18, t: 280 },
      { f: 1046.50, d: 0.45, t: 440 }
    ];
    fanfare.forEach(item => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(item.f, now);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + item.d);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + item.d + 0.05);
      }, item.t);
    });
  }

  // Tono cálido de percusión de madera (woodblock)
  playMildAlert() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.15);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  playButtonTap() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  speakPelican(text, onEnd) {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-EC';
      utterance.rate = 0.93;
      utterance.pitch = 1.05;
      if (onEnd) utterance.onend = onEnd;
      window.speechSynthesis.speak(utterance);
    } else if (onEnd) {
      setTimeout(onEnd, 1000);
    }
  }

  // Síntesis de Marimba Orgánica Cálida (Web Audio API)
  playMarimbaTap(freq = 523.25) {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Oscilador 1: Fundamental de madera
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    gain1.gain.setValueAtTime(0.24, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.2);

    // Oscilador 2: Armónico de resonancia de barra de madera (cuarta armónica tenue)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 3.85, now);
    gain2.gain.setValueAtTime(0.06, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.08);

    this.triggerHaptic(15);
  }

  // Tintineo armónico de auto-enfoque (Lock-on de ballena centrada)
  playLockOnChime() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now); // A5
    osc.frequency.exponentialRampToValueAtTime(1318.51, now + 0.08); // E6
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    this.triggerHaptic([20, 30, 20]);
  }

  // Toque suave preventivo ante distractor No-Go
  playCautionCue() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // --- MÉTODOS PROCEDURALES ESTACIÓN 2: SELVA DE LOS ANIMALES ---

  playToucanCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Trino característico doble de tucán
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.18;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(750, t);
      osc.frequency.linearRampToValueAtTime(1350, t + 0.08);
      osc.frequency.linearRampToValueAtTime(950, t + 0.14);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(3.5, t);

      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  playMonkeyCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Ulular ascendente y descendente con vibrato
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.48);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(14, now);
    lfoGain.gain.setValueAtTime(35, now);
    lfo.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(now + 0.5);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.52);
  }

  playDolphinCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Clics y silbido agudo modulado en frecuencia
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2100, now);
    osc.frequency.linearRampToValueAtTime(3400, now + 0.18);
    osc.frequency.linearRampToValueAtTime(2400, now + 0.38);

    const clickLfo = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickLfo.frequency.setValueAtTime(45, now);
    clickGain.gain.setValueAtTime(120, now);
    clickLfo.connect(osc.frequency);
    clickLfo.start(now);
    clickLfo.stop(now + 0.4);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.44);
  }

  playFrogCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Croar grave y resonante característico de rana de árbol
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(260, now + 0.12);
    osc.frequency.linearRampToValueAtTime(160, now + 0.28);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(25, now);
    lfoGain.gain.setValueAtTime(45, now);
    lfo.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.26, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    lfo.start(now);
    lfo.stop(now + 0.38);
    osc.start(now);
    osc.stop(now + 0.38);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
  }

  playMacawCall() {
    this.playBoobyCall();
  }

  playJaguarRoar() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Rugido suave de baja frecuencia, armónico y cálido
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(85, now);
    osc.frequency.linearRampToValueAtTime(130, now + 0.25);
    osc.frequency.linearRampToValueAtTime(70, now + 0.55);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.6);
  }

  playBoobyCall() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Silbido marino descendente
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(650, now + 0.28);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.34);
  }

  duckAmbientVolume(targetRatio = 0.25, durationSec = 2.8) {
    if (!this.ambientGain || !this.ctx || !this.soundEnabled) return;
    try {
      const now = this.ctx.currentTime;
      const baseVol = 0.08;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
      this.ambientGain.gain.linearRampToValueAtTime(baseVol * targetRatio, now + 0.15);
      this.ambientGain.gain.setValueAtTime(baseVol * targetRatio, now + durationSec);
      this.ambientGain.gain.linearRampToValueAtTime(baseVol, now + durationSec + 0.5);
    } catch (e) {}
  }

  async preloadFaunaAudio() {
    this.init();
    if (!this.ctx || typeof fetch === 'undefined') return;
    const entries = [
      ['toucan', FAUNA_AUDIO_MAP.toucan],
      ['monkey', FAUNA_AUDIO_MAP.monkey],
      ['macaw', FAUNA_AUDIO_MAP.macaw],
      ['jaguar', FAUNA_AUDIO_MAP.jaguar],
      ['frog', FAUNA_AUDIO_MAP.frog]
    ];
    await Promise.all(entries.map(([id, url]) => this.loadFaunaBuffer(id, url)));
  }

  async loadFaunaBuffer(id, url) {
    if (this.faunaBuffers.has(id)) return this.faunaBuffers.get(id);
    if (this.faunaLoadPromises.has(id)) return this.faunaLoadPromises.get(id);

    const promise = (async () => {
      try {
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const arrayBuf = await resp.arrayBuffer();
        if (!this.ctx) return null;
        const audioBuf = await this.ctx.decodeAudioData(arrayBuf);
        this.faunaBuffers.set(id, audioBuf);
        return audioBuf;
      } catch (err) {
        console.warn(`[AudioEngine] Fallo al decodificar audio de ${id}:`, err);
        return null;
      }
    })();

    this.faunaLoadPromises.set(id, promise);
    return promise;
  }

  fallbackProceduralCall(animalId) {
    switch (animalId) {
      case 'toucan':
        this.playToucanCall();
        break;
      case 'monkey':
      case 'howler':
        this.playMonkeyCall();
        break;
      case 'frog':
        this.playFrogCall();
        break;
      case 'dolphin':
        this.playDolphinCall();
        break;
      case 'jaguar':
        this.playJaguarRoar();
        break;
      case 'macaw':
        this.playMacawCall();
        break;
      case 'booby':
        this.playBoobyCall();
        break;
      default:
        this.playSeagullCall();
        break;
    }
  }

  playAnimalSound(animalId, options = {}) {
    if (!this.soundEnabled) return Promise.resolve();
    this.init();

    // Atenuación suave de ambiente durante vocalizaciones de fauna
    this.duckAmbientVolume(0.25, 2.5);

    // Fuera de la cabaña (dentro de los desafíos), ningún sonido de animal debe durar más de 2 segundos:
    const isCabin = Boolean(options.isCabin);
    const maxDuration = isCabin ? null : Math.min(2.0,
      typeof options.maxDuration === 'number' && Number.isFinite(options.maxDuration) && options.maxDuration > 0
        ? options.maxDuration : 2.0);

    const canonicalId = (animalId === 'booby') ? 'macaw' : ((animalId === 'dolphin') ? 'frog' : (animalId === 'howler' ? 'monkey' : animalId));
    const cachedBuffer = this.faunaBuffers.get(canonicalId) || this.faunaBuffers.get(animalId);

    if (cachedBuffer && this.ctx) {
      let stopPlaybackFn = null;
      let isResolved = false;
      let isStopping = false;

      const promise = new Promise((resolve) => {
        try {
          const source = this.ctx.createBufferSource();
          source.buffer = cachedBuffer;
          if (options.loop && isCabin) {
            source.loop = true;
          }
          const gainNode = this.ctx.createGain();
          const vol = typeof options.volume === 'number' ? options.volume : 0.92;
          const now = this.ctx.currentTime;
          gainNode.gain.setValueAtTime(vol, now);

          let lastNode = source;
          if (typeof options.pan === 'number' && typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.max(-1, Math.min(1, options.pan)), now);
            source.connect(panner);
            lastNode = panner;
          }

          lastNode.connect(gainNode);
          gainNode.connect(this.ctx.destination);

          const record = {
            source,
            gainNode,
            stop: () => {
              if (isResolved || isStopping) return;
              isStopping = true;
              try {
                const cur = this.ctx.currentTime;
                gainNode.gain.cancelScheduledValues(cur);
                gainNode.gain.setValueAtTime(gainNode.gain.value, cur);
                gainNode.gain.linearRampToValueAtTime(0.001, cur + 0.04);
                setTimeout(() => {
                  try { source.stop(); } catch (e) {}
                  try { source.disconnect(); } catch (e) {}
                  cleanup();
                }, 50);
              } catch (e) {
                try { source.stop(); } catch (e) {}
                cleanup();
              }
            }
          };

          this.activeFaunaSources.add(record);

          const cleanup = () => {
            if (isResolved) return;
            isResolved = true;
            this.activeFaunaSources.delete(record);
            resolve();
          };

          source.onended = cleanup;

          // Si hay límite de duración (fuera de la cabaña: máx 2.0s dentro de los desafíos):
          if (typeof maxDuration === 'number' && maxDuration > 0) {
            const stopTime = now + maxDuration;
            const fadeStart = Math.max(now, stopTime - 0.08);
            gainNode.gain.setValueAtTime(vol, fadeStart);
            gainNode.gain.linearRampToValueAtTime(0.001, stopTime);
            source.stop(stopTime);
          }

          stopPlaybackFn = record.stop;

          source.start();
          this.triggerHaptic(20);
        } catch (e) {
          this.fallbackProceduralCall(animalId);
          resolve();
        }
      });

      promise.stop = () => {
        if (typeof stopPlaybackFn === 'function') stopPlaybackFn();
      };

      return promise;
    }

    const audioUrl = FAUNA_AUDIO_MAP[animalId];
    if (audioUrl && typeof fetch !== 'undefined' && this.ctx && typeof this.ctx.decodeAudioData === 'function') {
      let aborted = false;
      let activeChildPromise = null;

      const promise = this.loadFaunaBuffer(canonicalId, audioUrl).then((buf) => {
        if (aborted) return Promise.resolve();
        if (buf) {
          activeChildPromise = this.playAnimalSound(animalId, options);
          return activeChildPromise;
        }
        if (!aborted) this.fallbackProceduralCall(animalId);
        return Promise.resolve();
      }).catch(() => {
        if (!aborted) this.fallbackProceduralCall(animalId);
        return Promise.resolve();
      });

      promise.stop = () => {
        aborted = true;
        if (activeChildPromise && typeof activeChildPromise.stop === 'function') {
          activeChildPromise.stop();
        }
        this.stopAllAnimalSounds();
      };

      return promise;
    }

    this.fallbackProceduralCall(animalId);
    const resolvedPromise = Promise.resolve();
    resolvedPromise.stop = () => {};
    return resolvedPromise;
  }

  stopAllAnimalSounds() {
    if (!this.activeFaunaSources) return;
    for (const record of Array.from(this.activeFaunaSources)) {
      try {
        if (record && typeof record.stop === 'function') {
          record.stop();
        } else if (record && typeof record.source?.stop === 'function') {
          record.source.stop();
        }
      } catch (e) {}
    }
    this.activeFaunaSources.clear();
  }

  startWindDistractor() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx || this.windSource) return;

    try {
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.08;
      }
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = buffer;
      this.windSource.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.setValueAtTime(420, this.ctx.currentTime);
      this.windFilter.Q.setValueAtTime(1.2, this.ctx.currentTime);

      this.windGain = this.ctx.createGain();
      this.windGain.gain.setValueAtTime(0.025, this.ctx.currentTime);

      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);

      this.windSource.start();
    } catch (e) {}
  }

  stopWindDistractor() {
    if (this.windSource) {
      try {
        this.windSource.stop();
        this.windSource.disconnect();
      } catch (e) {}
      this.windSource = null;
    }
  }

  // Toque lúdico al seleccionar o posicionar una tarjeta
  playSequenceStep() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.07);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
    this.triggerHaptic(15);
  }

  // Arpegio ascendente brillante para secuencia correcta
  playSequenceCorrect() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.1;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
    this.triggerHaptic([30, 40, 50]);
  }

  // Tono cálido, suave y de aliento para error (cero castigo ni estridencia TDAH)
  playSequenceGentleError() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const notes = [329.63, 261.63]; // E4, C4
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
    this.triggerHaptic([20, 30]);
  }

  // API de Vibración Háptica Táctil para Tablets / Smartphones
  triggerHaptic(pattern) {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  // Alias de compatibilidad fluida para el motor de juego
  playSubaquaticRumble() { this.playPreBreachRumble(); }
  playCameraShutter() { this.playShutterSound(); }
  playWaterSplash() { this.playWaterBreach(); }
  playSeagull() { this.playSeagullCall(); }

  // ==========================================================
  // ESTACIÓN 3: PROCEDURAL AUDIO (AMBULANCIA & STOP-SIGNAL)
  // ==========================================================

  // Zumbido suave de aceleración de motor eléctrico ecológico
  playEngineHum() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.35);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(700, now + 0.35);

      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.42);
      this.triggerHaptic(15);
    } catch (e) {}
  }

  // Frenado suave sin estridencia ni aspereza (sonido magnético / decrescendo)
  playBrakeGentle() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.28);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, now);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.32);
      this.triggerHaptic([25, 15, 20]);
    } catch (e) {}
  }

  // Alerta acústica Stop-Signal clara y agradable (doble chime)
  playStopSignalAlert() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const freqs = [659.25, 523.25]; // E5, C5
      const now = this.ctx.currentTime;
      freqs.forEach((freq, idx) => {
        const t = now + idx * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
      this.triggerHaptic([35, 20, 35]);
    } catch (e) {}
  }

  // Escudo magnético de emergencia: domo protector de fauna
  playMagneticDome() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.2);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.4);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
      this.triggerHaptic([15, 30, 15]);
    } catch (e) {}
  }

  // Chime celebratorio de rescate oportuno
  playEmergencyRescueChime() {
    this.playPositiveReward();
  }

  // ==========================================================
  // ESTACIÓN 4: PROCEDURAL AUDIO (ACUARIO MARINO & UPDATING)
  // ==========================================================

  // Burbuja acuática suave y orgánica (pop acuático)
  playBubblePop() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.08);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.11);
      this.triggerHaptic(12);
    } catch (e) {}
  }

  // Acción de herramienta marina (swoosh de agua y aplicación)
  playToolAction() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.18);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.22);
      this.triggerHaptic(18);
    } catch (e) {}
  }

  // Alarma marina de reordenamiento (Updating): 3 notas de campana marina clara
  playAlarmReorder() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const notes = [440, 554.37, 659.25]; // A4, C#5, E5
      const now = this.ctx.currentTime;
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.32);
      });
      this.triggerHaptic([30, 20, 40]);
    } catch (e) {}
  }

  // Éxito de cuidado del acuario (acorde marino alegre)
  playAquariumSuccess() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const chords = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      const now = this.ctx.currentTime;
      chords.forEach((freq, idx) => {
        const t = now + idx * 0.06;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.38);
      });
      this.triggerHaptic([20, 15, 25]);
    } catch (e) {}
  }

  // Error amable en el acuario: timbre cálido y suave que invita a reintentar
  playAquariumGentleMistake() {
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(293.66, now); // D4
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.28); // A3

      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.32);
      this.triggerHaptic([20, 20]);
    } catch (e) {}
  }
}

const audio = new AudioEngine();
if (typeof window !== 'undefined') {
  window.audioEngine = audio;
  window.AudioEngine = AudioEngine;
  window.StationAudioCatalog = STATION_AUDIO_CATALOG;
  window.FaunaAudioMap = FAUNA_AUDIO_MAP;
}
if (typeof globalThis !== 'undefined') {
  globalThis.audioEngine = audio;
  globalThis.AudioEngine = AudioEngine;
  globalThis.StationAudioCatalog = STATION_AUDIO_CATALOG;
  globalThis.FaunaAudioMap = FAUNA_AUDIO_MAP;
}
