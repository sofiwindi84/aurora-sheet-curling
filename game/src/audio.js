// Generated ice sounds: slide rumble, stone clack, brush swish, score chime.

export function createAudio() {
  let ctx = null;
  let slideGain = null;
  let slideSource = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function burst({ seconds = 0.15, freq = 900, gain = 0.12, type = "bandpass", q = 1 }) {
    if (muted || !ensure()) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  function tone(freq, seconds, gain, when = 0, type = "sine") {
    if (muted || !ensure()) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensure(); },
    setMuted(value) {
      muted = value;
      if (muted) this.stopSlide();
    },
    startSlide() {
      if (muted || !ensure() || slideSource) return;
      slideSource = ctx.createBufferSource();
      slideSource.buffer = noiseBuffer(2);
      slideSource.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      slideGain = ctx.createGain();
      slideGain.gain.value = 0.0;
      slideSource.connect(filter).connect(slideGain).connect(ctx.destination);
      slideSource.start();
    },
    slideLevel(speed, sweeping) {
      if (!ctx || !slideGain) return;
      const level = muted ? 0 : Math.min(0.14, speed / 2600) + (sweeping ? 0.035 : 0);
      slideGain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
    },
    stopSlide() {
      if (slideSource) {
        try { slideSource.stop(); } catch { /* already stopped */ }
        slideSource = null;
        slideGain = null;
      }
    },
    clack(force) {
      burst({ seconds: 0.09, freq: 2100, gain: Math.min(0.3, 0.05 + force / 900), q: 2.5 });
      tone(1180, 0.12, Math.min(0.12, force / 2400), 0, "triangle");
    },
    sweep() {
      burst({ seconds: 0.22, freq: 1500, gain: 0.045, q: 0.7 });
    },
    release() {
      burst({ seconds: 0.3, freq: 650, gain: 0.07, type: "lowpass" });
    },
    score(points) {
      const notes = points > 1 ? [523, 659, 784, 1046] : [523, 784];
      notes.forEach((freq, i) => tone(freq, 0.5, 0.09, i * 0.11, "triangle"));
    },
    blank() {
      tone(392, 0.35, 0.07, 0, "triangle");
      tone(330, 0.45, 0.07, 0.14, "triangle");
    },
    fanfare() {
      [392, 523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.7, 0.1, i * 0.13, "triangle"));
    },
  };
}
