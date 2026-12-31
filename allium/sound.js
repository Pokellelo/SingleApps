// Small soft sounds, made here without any files. These are the ones of the
// cleaning table, where the notes wait for the next beat, so everything that is
// done sounds like music. The ones of the garden are in ambience.js.

const SOUND_KEY = "allium-sound";
const NOTE_STEPS = [0, 2, 4, 7, 9]; // five notes that sound good in any order
const LOOK_AHEAD = 0.05; // seconds, a bit more than some frames
const MOST_WAITING = 8; // notes

const soundB = document.getElementById("btn-sound");

let sound = null; // { audio, out, noise, water }
let soundOn = true;
try {
  soundOn = localStorage.getItem(SOUND_KEY) !== "off";
} catch (e) {}

// Noise that never stops, it is only turned up and down
const playForever = (type, pitch, Q, to) => {
  const { audio, noise } = sound;
  const source = new AudioBufferSourceNode(audio, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(audio, { type, frequency: pitch, Q });
  const volume = new GainNode(audio, { gain: 0 });
  source.connect(filter).connect(volume).connect(to);
  source.start();
  return { filter, volume };
};

// Browsers only allow it after a click or a key
const startSound = () => {
  if (!soundOn || !window.AudioContext) return;
  if (!sound) {
    const audio = new AudioContext();
    const out = audio.createGain();
    out.gain.value = 0.4;
    out.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    sound = { audio, out, noise };
    sound.water = { ...playForever("bandpass", 900, 0.6, out), now: "" };
  }
  if (sound.audio.state !== "running") sound.audio.resume();
};
for (const type of ["click", "pointerup", "keydown"]) window.addEventListener(type, startSound);

const playTone = (pitch, at, length, volume, bend = 1, type = "sine", to = sound.out) => {
  const { audio } = sound;
  const tone = new OscillatorNode(audio, { type, frequency: pitch });
  const gain = new GainNode(audio, { gain: 0 });
  tone.frequency.setValueAtTime(pitch, at);
  if (bend !== 1) tone.frequency.exponentialRampToValueAtTime(pitch * bend, at + length * 0.6);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  tone.connect(gain).connect(to);
  tone.start(at);
  tone.stop(at + length);
};

const playNoise = (pitch, at, length, volume, type = "bandpass") => {
  const { audio, out, noise } = sound;
  const source = new AudioBufferSourceNode(audio, { buffer: noise });
  const filter = new BiquadFilterNode(audio, { type, frequency: pitch, Q: 1.2 });
  const gain = new GainNode(audio, { gain: 0 });
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 1.5, length);
};

// step 0 is a C, each one is the next of the five notes
const pitchOf = (step) => 261.6 * 2 ** (Math.floor(step / 5) + NOTE_STEPS[step % 5] / 12);

// Like a small wooden marimba
const playNote = (step, at, volume = 0.3) => {
  playTone(pitchOf(step), at, 0.45, volume);
  playTone(pitchOf(step) * 4, at, 0.1, volume * 0.25);
};

/* ---------- What is done on the table ---------- */

const SOUNDS = {
  plop: (now) => playTone(210 + Math.random() * 90, now, 0.11, 0.3, 2.2),
  snip: (now) => {
    playNoise(5200, now, 0.035, 0.5, "highpass");
    playNoise(3400, now + 0.05, 0.05, 0.6);
  },
  // the peel, higher when it is about to come off
  crackle: (now, tight) => playNoise(900 + tight * 2200, now, 0.03, 0.25 + tight * 0.3),
  rip: (now) => {
    for (let i = 0; i < 5; i++) playNoise(1500 + i * 420, now + i * 0.018, 0.05, 0.45);
    playTone(320, now + 0.08, 0.12, 0.3, 1.8);
  },
  // the work on the soil
  hoe: (now) => {
    playNoise(1300, now, 0.09, 0.5);
    playTone(130, now, 0.08, 0.3, 0.7);
  },
  shovel: (now) => {
    playNoise(700, now, 0.14, 0.6);
    playTone(95, now, 0.1, 0.4, 0.7);
  },
  axe: (now) => {
    playTone(210, now, 0.09, 0.5, 0.6, "triangle");
    playNoise(1700, now, 0.04, 0.5);
    playNoise(2600, now + 0.05, 0.06, 0.2); // the splinters
  },
  pickaxe: (now) => {
    playTone(1900, now, 0.12, 0.16, 0.9, "triangle");
    playNoise(3000, now, 0.05, 0.5);
    playTone(110, now, 0.09, 0.4, 0.7);
  },
  peep: (now) => [0, 0.13].forEach((wait) => playTone(2500, now + wait, 0.08, 0.12, 1.35, "triangle")),
  // a fox
  yip: (now) => [0, 0.16, 0.3].forEach((wait) => playTone(720, now + wait, 0.13, 0.16, 0.55, "sawtooth")),
  // the voice of the farmer. loud: 1 for everybody
  call: (now, loud) => [0, 0.11, 0.24].slice(0, loud ? 3 : 2).forEach((wait, i) => playTone([250, 330, 290][i], now + wait, 0.13, 0.1 + 0.07 * loud, 1.12, "triangle")),
  scared: (now) => [0, 0.09, 0.18, 0.27].forEach((wait, i) => playTone(640 - i * 90, now + wait, 0.12, 0.13, 0.7, "triangle")),
  coins: (now) => [0, 0.07, 0.13].forEach((wait, i) => playTone(1700 + i * 420, now + wait, 0.22, 0.1, 1, "triangle")),
  // a step is done
  done: (now) => [5, 7, 9].forEach((step, i) => playNote(step, now + 0.12 + i * 0.08, 0.26)),
  // the bulb is clean
  clean: (now) => {
    [5, 7, 8, 10, 12].forEach((step, i) => playNote(step, now + 0.12 + i * 0.07, 0.28));
    for (const step of [5, 8, 12]) playTone(pitchOf(step), now + 0.5, 1.3, 0.08);
  },
  // the rare finds, see finds.js
  solo: (now) => {
    for (let i = 0; i < 9; i++) playNote(5 + i, now + 0.05 + i * 0.055, 0.2);
    for (const step of [10, 12, 14]) playTone(pitchOf(step), now + 0.55, 1.6, 0.07);
  },
  twin: (now) => [7, 9, 7, 9, 12].forEach((step, i) => playNote(step, now + 0.05 + i * 0.1 + (i > 1 ? 0.08 : 0), 0.24)),
  worm: (now) => {
    playTone(240, now, 0.22, 0.3, 3);
    playTone(620, now + 0.2, 0.2, 0.2, 0.5);
  },
  record: (now) => [7, 10, 12, 15].forEach((step, i) => playNote(step, now + 0.1 + i * 0.09, 0.24)),
  basket: (now) => {
    playTone(150, now, 0.16, 0.5, 0.55);
    playNoise(700, now, 0.06, 0.25);
  },
};
const playSound = (name, value) => {
  if (sound && soundOn) SOUNDS[name](sound.audio.currentTime, value);
};

// how is "", "dirt" or "clean": the water is brighter on a clean bulb
const setWater = (how) => {
  if (!sound || sound.water.now === how) return;
  const { filter, volume } = sound.water;
  const now = sound.audio.currentTime;
  sound.water.now = how;
  volume.gain.setTargetAtTime(how ? 0.2 : 0, now, how ? 0.05 : 0.09);
  if (how) filter.frequency.setTargetAtTime(how === "dirt" ? 850 : 1900, now, 0.12);
};

/* ---------- The beat ---------- */

const music = { next: 0, slot: 0, notes: [] };

const addNote = (step) => {
  if (!sound || !soundOn) return;
  if (music.notes.length >= MOST_WAITING) music.notes.pop();
  music.notes.push(step);
};

// Four slots in each beat, and one note in each slot. The combo adds a soft
// drum, then a shaker, then a bass. pace is 0 to 1
const updateMusic = (count, pace) => {
  if (!sound || !soundOn) return;
  const now = sound.audio.currentTime;
  if (!music.notes.length && count < 4) return;
  if (music.next < now) {
    if (music.next < now - 0.5) music.slot = 0; // it was quiet
    music.next = now;
  }
  while (music.next < now + LOOK_AHEAD) {
    const { next: at, slot } = music;
    if (music.notes.length) playNote(music.notes.shift(), at);
    if (count >= 4 && slot % 4 === 0) playTone(105, at, 0.14, 0.3, 0.5);
    if (count >= 12 && slot % 4 === 2) playNoise(7000, at, 0.04, 0.12, "highpass");
    if (count >= 24 && slot % 8 === 0) playTone(pitchOf([0, 3, 4, 3][(slot / 8) % 4]) / 2, at, 0.5, 0.16, 1, "triangle");
    music.next += 60 / lerp(96, 150, pace) / 4;
    music.slot++;
  }
};

const stopMusic = () => {
  music.notes = [];
  setWater("");
};

/* ---------- On and off ---------- */

const showSound = () => {
  soundB.textContent = soundOn ? "🔊" : "🔇";
  soundB.setAttribute("aria-pressed", soundOn);
};
soundB.addEventListener("click", () => {
  soundOn = !soundOn;
  try {
    localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off");
  } catch (e) {}
  if (soundOn) startSound();
  else {
    stopMusic();
    if (sound) sound.audio.suspend();
  }
  showSound();
});
showSound();

// The page does not move when it is hidden, so it has to be quiet too
document.addEventListener("visibilitychange", () => {
  if (!sound || !soundOn) return;
  if (document.hidden) sound.audio.suspend();
  else sound.audio.resume();
});
