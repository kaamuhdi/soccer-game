// Synthesised sound for Garuda Kick: no audio files, everything is built with
// the Web Audio API — a whistle, a boot on the ball, and a crowd that roars
// when the net ripples. Silent until the first user gesture unlocks audio.

export function createAudio() {
  const api = {
    ctx: null,
    master: null,
    muted: false,
    ensure() {
      if (api.ctx) {
        if (api.ctx.state === 'suspended') api.ctx.resume().catch(() => {});
        return true;
      }
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return false;
        api.ctx = new Ctor();
        api.master = api.ctx.createGain();
        api.master.gain.value = 0.5;
        api.master.connect(api.ctx.destination);
        return true;
      } catch {
        return false;
      }
    },
    setMuted(muted) {
      api.muted = muted;
      if (api.master) api.master.gain.value = muted ? 0 : 0.5;
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!api.ctx || api.muted) return;
      try {
        const t0 = api.ctx.currentTime;
        const osc = api.ctx.createOscillator();
        const gain = api.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain);
        gain.connect(api.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch {
        // Audio is decoration; a failure here must never stop the game.
      }
    },
    noise(dur, vol, lowFreq) {
      if (!api.ctx || api.muted) return;
      try {
        const t0 = api.ctx.currentTime;
        const len = Math.floor(api.ctx.sampleRate * dur);
        const buffer = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = api.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = api.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowFreq;
        const gain = api.ctx.createGain();
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(api.master);
        src.start(t0);
      } catch {
        // Audio is decoration; a failure here must never stop the game.
      }
    },
    // Two short blasts: kickoff and full time.
    whistle(long = false) {
      if (!api.ensure()) return;
      api.tone(2350, 0.16, 'square', 0.12);
      setTimeout(() => api.tone(2350, long ? 0.7 : 0.16, 'square', 0.12), 200);
      if (long) setTimeout(() => api.tone(2350, 0.7, 'square', 0.12), 1000);
    },
    // A low thump: boot meeting ball.
    kick(hard = false) {
      if (!api.ensure()) return;
      api.tone(hard ? 150 : 110, 0.1, 'sine', hard ? 0.5 : 0.3, 55);
      api.noise(0.06, 0.12, 900);
    },
    // The crowd: a rising wash of noise with a few voices on top.
    cheer() {
      if (!api.ensure()) return;
      api.noise(1.6, 0.4, 1400);
      api.tone(660, 0.5, 'sine', 0.05, 880);
      api.tone(520, 0.6, 'sine', 0.04, 740);
      setTimeout(() => api.noise(1.2, 0.25, 1100), 350);
    },
    // A dull bump when a tackle lands.
    thud() {
      if (!api.ensure()) return;
      api.tone(90, 0.12, 'sine', 0.35, 45);
    },
    click() {
      if (!api.ensure()) return;
      api.tone(880, 0.05, 'square', 0.06);
    },
  };
  return api;
}
