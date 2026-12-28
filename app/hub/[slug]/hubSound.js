// The sounds of the hub, made by the phone itself (no sound files to download): a soft cat voice that
// grows while a round button is dragged to the right, then applause and a meow when the swipe is
// completed. Browsers only allow sound after a touch, so nothing here starts by itself: every call
// comes from something the customer did. A person can turn it off with the speaker button, and the
// choice is kept for the visit. Every call is safe to make when sound is off or unavailable.

let ctx = null;
let noiseBuffer = null;
let voice = null;

const KEY = "kc_hub_sound";

export function soundOn() {
  try {
    return typeof sessionStorage === "undefined" || sessionStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on) {
  try {
    sessionStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // The choice just is not remembered.
  }
  if (!on) voiceStop();
}

function context() {
  if (!soundOn()) return null;
  if (!ctx) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// Called on the first touch, so the browser lets later sounds play.
export function unlockSound() {
  context();
}

function noise(c) {
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const source = c.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  return source;
}

function envelope(gain, t, attack, peak, end) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + end);
}

export function meow(delay = 0) {
  const c = context();
  if (!c) return;
  try {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const f1 = c.createBiquadFilter();
    const f2 = c.createBiquadFilter();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain2 = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.linearRampToValueAtTime(860, t + 0.17);
    osc.frequency.linearRampToValueAtTime(640, t + 0.36);
    osc.frequency.linearRampToValueAtTime(400, t + 0.6);
    lfo.frequency.value = 7;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    f1.type = "bandpass";
    f1.frequency.setValueAtTime(900, t);
    f1.frequency.linearRampToValueAtTime(1500, t + 0.2);
    f1.frequency.linearRampToValueAtTime(800, t + 0.6);
    f1.Q.value = 4;
    f2.type = "bandpass";
    f2.frequency.value = 2600;
    f2.Q.value = 3;
    gain2.gain.value = 0.35;
    osc.connect(f1);
    f1.connect(gain);
    osc.connect(f2);
    f2.connect(gain2);
    gain2.connect(gain);
    gain.connect(c.destination);
    envelope(gain, t, 0.05, 0.55, 0.66);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.7);
    lfo.stop(t + 0.7);
  } catch {
    // Sound is an extra, never a gate.
  }
}

function clap(c, t, volume) {
  const source = noise(c);
  const high = c.createBiquadFilter();
  const band = c.createBiquadFilter();
  const gain = c.createGain();
  high.type = "highpass";
  high.frequency.value = 900;
  band.type = "bandpass";
  band.frequency.value = 1800 + Math.random() * 1400;
  band.Q.value = 0.8;
  source.connect(high);
  high.connect(band);
  band.connect(gain);
  gain.connect(c.destination);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  source.start(t);
  source.stop(t + 0.09);
}

export function applause() {
  const c = context();
  if (!c) return;
  try {
    const t = c.currentTime + 0.02;
    for (let i = 0; i < 14; i += 1) clap(c, t + i * 0.055 + Math.random() * 0.04, 0.35 * (1 - i / 20) + Math.random() * 0.1);
  } catch {
    // Sound is an extra, never a gate.
  }
}

// The cat voice while a button is dragged: starts low and soft, and rises with the drag.
export function voiceStart() {
  const c = context();
  if (!c || voice) return;
  try {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const purrNoise = noise(c);
    const purrFilter = c.createBiquadFilter();
    const purrGain = c.createGain();
    const purrLfo = c.createOscillator();
    const purrLfoGain = c.createGain();
    const purrOut = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 330;
    lfo.frequency.value = 6;
    lfoGain.gain.value = 9;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    filter.type = "bandpass";
    filter.frequency.value = 800;
    filter.Q.value = 5;
    osc.connect(filter);
    filter.connect(gain);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.04, t + 0.12);
    gain.connect(c.destination);
    purrFilter.type = "lowpass";
    purrFilter.frequency.value = 260;
    purrNoise.connect(purrFilter);
    purrFilter.connect(purrGain);
    purrGain.gain.value = 0;
    purrLfo.frequency.value = 24;
    purrLfoGain.gain.value = 0.12;
    purrLfo.connect(purrLfoGain);
    purrLfoGain.connect(purrGain.gain);
    purrOut.gain.value = 0.5;
    purrGain.connect(purrOut);
    purrOut.connect(c.destination);
    osc.start(t);
    lfo.start(t);
    purrNoise.start(t);
    purrLfo.start(t);
    voice = { osc, filter, gain, lfo, purrNoise, purrLfo, purrOut };
  } catch {
    voice = null;
  }
}

// progress is 0 (the start) to 1 (the far end).
export function voiceSet(progress) {
  if (!voice || !ctx) return;
  try {
    const t = ctx.currentTime;
    voice.osc.frequency.setTargetAtTime(330 + 480 * progress, t, 0.05);
    voice.filter.frequency.setTargetAtTime(800 + 1100 * progress, t, 0.05);
    voice.gain.gain.setTargetAtTime(0.05 + 0.22 * progress, t, 0.06);
  } catch {
    // Ignore.
  }
}

export function voiceStop() {
  if (!voice || !ctx) {
    voice = null;
    return;
  }
  const v = voice;
  voice = null;
  try {
    const t = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0.0001, t, 0.06);
    v.purrOut.gain.setTargetAtTime(0.0001, t, 0.06);
    setTimeout(() => {
      try {
        v.osc.stop();
        v.lfo.stop();
        v.purrNoise.stop();
        v.purrLfo.stop();
      } catch {
        // Already stopped.
      }
    }, 400);
  } catch {
    // Ignore.
  }
}
