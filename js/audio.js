// All sound is synthesised here: effects, wind and a slow lute tune.
let ac = null, master, noiseBuf, music, next = 0, step = 0, windGain;
export const audio = { volume: 0.7, tense: false };

export function startAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = audio.volume; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    music = ac.createGain(); music.gain.value = 0.22; const dl = ac.createDelay(1), fb = ac.createGain(); dl.delayTime.value = 0.37; fb.gain.value = 0.36; music.connect(master); music.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(master);
    const w = ac.createBufferSource(), f = ac.createBiquadFilter(); windGain = ac.createGain(); w.buffer = noiseBuf; w.loop = true; f.type = 'lowpass'; f.frequency.value = 380; windGain.gain.value = 0.045; w.connect(f); f.connect(windGain); windGain.connect(master); w.start();
  } catch (e) { ac = null; }
}
export function setVolume(v) { audio.volume = v; if (master) master.gain.value = v; }

function burst(freq, q, dur, vol, type = 'bandpass', slide = 1) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(freq, dur, vol, type = 'sine', slide = 1, at = 0, out = master) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
const FX = {
  fire: v => { burst(620, 0.6, 0.45, 0.5 * v, 'bandpass', 2.2); tone(130, 0.3, 0.12 * v, 'sawtooth', 1.7); }, boom: v => { burst(260, 0.5, 0.7, 0.9 * v, 'lowpass', 0.35); tone(72, 0.4, 0.4 * v, 'sine', 0.5); },
  freeze: v => { burst(6200, 0.8, 0.6, 0.28 * v, 'highpass', 0.7); [2100, 2640, 3180].forEach((f, i) => tone(f, 0.4, 0.05 * v, 'sine', 0.9, i * 0.05)); }, zap: v => { burst(3800, 0.5, 0.16, 0.8 * v, 'highpass', 0.4); burst(320, 0.5, 0.8, 0.6 * v, 'lowpass', 0.3); tone(90, 0.22, 0.2 * v, 'sawtooth', 0.4); },
  gale: v => burst(420, 0.6, 0.75, 0.7 * v, 'bandpass', 2.6), heal: v => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 0.07 * v, 'sine', 1, i * 0.07)),
  horse: v => { for (let i = 0; i < 5; i++) tone(760 - i * 70, 0.13, 0.07 * v, 'sawtooth', 0.86, i * 0.09); burst(900, 1.2, 0.5, 0.12 * v, 'bandpass', 0.6); }, whistle: v => { tone(1500, 0.16, 0.12 * v, 'sine', 1.35); tone(1900, 0.32, 0.12 * v, 'sine', 0.75, 0.2); },
  roar: v => { burst(240, 0.8, 1.7, 1 * v, 'lowpass', 0.45); tone(96, 1.5, 0.4 * v, 'sawtooth', 0.55); tone(143, 1.2, 0.2 * v, 'sawtooth', 0.5, 0.1); }, wing: v => burst(190, 0.7, 0.42, 0.5 * v, 'lowpass', 0.4),
  sizzle: v => { burst(5200, 0.6, 0.9, 0.3 * v, 'highpass', 0.6); burst(2600, 1.2, 0.5, 0.16 * v); }, moo: v => { tone(118, 0.95, 0.13 * v, 'sawtooth', 0.78); tone(177, 0.8, 0.05 * v, 'triangle', 0.8, 0.08); burst(260, 2.5, 0.8, 0.12 * v, 'bandpass', 0.8); },
  spout: v => { burst(900, 0.5, 1.1, 0.7 * v, 'bandpass', 0.5); burst(2600, 0.6, 0.8, 0.35 * v, 'highpass', 0.7); }, whale: v => { tone(150, 2.2, 0.3 * v, 'sine', 0.55); tone(232, 1.6, 0.14 * v, 'triangle', 1.4, 0.3); tone(92, 2.6, 0.24 * v, 'sine', 0.7, 0.5); }, gasp: v => { burst(1500, 0.8, 0.32, 0.4 * v, 'bandpass', 1.6); burst(800, 0.8, 0.4, 0.2 * v, 'bandpass', 0.6); },
  step: v => burst(320, 0.8, 0.09, 0.11 * v), splash: v => burst(1300, 0.7, 0.2, 0.13 * v), swing: v => burst(1100, 1.4, 0.17, 0.14 * v, 'bandpass', 0.35),
  chop: v => { burst(700, 1.5, 0.09, 0.6 * v); tone(150, 0.12, 0.35 * v, 'triangle', 0.5); }, mine: v => { burst(3200, 3, 0.06, 0.4 * v); tone(1700 + Math.random() * 500, 0.16, 0.09 * v, 'triangle'); },
  pick: v => burst(2100, 0.8, 0.13, 0.15 * v), build: v => { burst(900, 2, 0.06, 0.45 * v); tone(210, 0.08, 0.3 * v, 'square', 0.7); }, fell: v => { burst(240, 0.6, 1.1, 0.7 * v, 'lowpass', 0.3); },
  hit: v => { burst(520, 1, 0.12, 0.6 * v); tone(95, 0.14, 0.4 * v, 'sine', 0.5); }, clang: v => { for (const f of [1240, 1870, 2710]) tone(f * (0.95 + Math.random() * 0.1), 0.3, 0.07 * v, 'triangle'); burst(4200, 2, 0.05, 0.25 * v); },
  bow: v => { tone(190, 0.16, 0.2 * v, 'triangle', 0.5); burst(1700, 1, 0.12, 0.13 * v); }, hurt: v => { tone(170, 0.24, 0.35 * v, 'sawtooth', 0.55); burst(400, 1, 0.14, 0.5 * v); }, die: v => tone(150, 0.45, 0.18 * v, 'sawtooth', 0.45),
  gate: v => { for (let i = 0; i < 4; i++) tone(170 + Math.random() * 90, 0.17, 0.09 * v, 'sawtooth', 1.35, i * 0.1); burst(420, 2, 0.45, 0.2 * v); }, thud: v => { burst(210, 0.7, 0.28, 0.7 * v, 'lowpass', 0.4); tone(70, 0.22, 0.4 * v, 'sine', 0.6); },
  musket: v => { burst(1500, 0.5, 0.09, 1.1 * v); burst(260, 0.6, 0.4, 0.8 * v, 'lowpass', 0.35); tone(110, 0.16, 0.5 * v, 'sine', 0.4); }, cannon: v => { burst(180, 0.5, 0.9, 1.2 * v, 'lowpass', 0.3); burst(900, 0.5, 0.12, 0.7 * v); tone(62, 0.7, 0.8 * v, 'sine', 0.45); },
  coin: v => { tone(880, 0.1, 0.1 * v, 'triangle'); tone(1320, 0.18, 0.1 * v, 'triangle', 1, 0.06); }, no: v => tone(150, 0.16, 0.14 * v, 'square', 0.8), ui: v => tone(520, 0.05, 0.07 * v, 'triangle'),
  growl: v => { burst(170, 1.2, 0.9, 0.8 * v, 'lowpass', 0.6); tone(74, 0.9, 0.35 * v, 'sawtooth', 0.7); },
  groan: v => { tone(92, 1.5, 0.22 * v, 'sawtooth', 0.7); tone(139, 1.2, 0.12 * v, 'sawtooth', 0.6, 0.2); burst(260, 1, 1.2, 0.2 * v, 'lowpass', 0.6); },
  scream: v => tone(620, 0.4, 0.13 * v, 'triangle', 1.25),
  howl: v => { tone(330, 0.5, 0.16 * v, 'triangle', 1.7); tone(560, 1.5, 0.17 * v, 'triangle', 0.72, 0.42); tone(410, 1.3, 0.08 * v, 'triangle', 0.8, 0.9); },
  horn: v => { for (const [f, a] of [[98, 0], [147, 0.02], [196, 0.55], [98, 0.55]]) tone(f, 1.7, 0.18 * v, 'sawtooth', 1, a); }, done: v => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.6, 0.12 * v, 'triangle', 1, i * 0.11)),
  age: v => [196, 294, 392, 494, 587, 784].forEach((f, i) => { tone(f, 1.9, 0.12 * v, 'triangle', 1, i * 0.16); tone(f / 2, 1.9, 0.08 * v, 'sawtooth', 1, i * 0.16); }), crash: v => { burst(300, 0.5, 1.2, 0.9 * v, 'lowpass', 0.25); tone(60, 0.7, 0.5 * v, 'sine', 0.5); },
};
let last = {};
/** Play an effect; dist fades it with distance in metres. */
export function sfx(name, dist = 0) { if (!ac || ac.state !== 'running') return; const v = Math.max(0, 1 - dist / 55); if (v < 0.03) return; const t = ac.currentTime; if (t - (last[name] || 0) < 0.035) return; last[name] = t; FX[name](v * v); }

const CALM = [[146.8, 220, 293.7], [130.8, 196, 261.6], [174.6, 220, 349.2], [146.8, 220, 349.2]], TUNE = [293.7, 329.6, 349.2, 392, 440, 523.3, 587.3];
export function musicTick(night) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (next < t - 1) next = t; if (windGain) windGain.gain.value = 0.04 + Math.sin(t * 0.21) * 0.018;
  while (next < t + 0.3) {
    const at = next - t, bar = CALM[(step >> 4) % 4], b = step % 16;
    if (audio.tense) { if (b % 4 === 0) { tone(55, 0.3, 0.8, 'sine', 0.6, at, music); } if (b % 8 === 6) tone(73, 0.2, 0.5, 'sine', 0.6, at, music); if (b === 0) { tone(bar[0] / 2, 2.6, 0.22, 'sawtooth', 1, at, music); tone(bar[0] / 2 * 1.189, 2.6, 0.14, 'sawtooth', 1, at, music); } }
    else { if (b % 4 === 0) tone(bar[(b >> 2) % 3] / (b ? 1 : 2), 1.7, 0.3, 'triangle', 1, at, music); if (b % 2 === 0 && Math.random() < (night ? 0.22 : 0.42)) tone(TUNE[(Math.random() * 7) | 0], 1.2, 0.2, 'triangle', 1, at, music); }
    step++; next += audio.tense ? 0.17 : 0.29;
  }
}
