// The sounds of the garden: birds by day, crickets at night, the rain, the
// stream where the bulbs are cleaned, and a small bell when a flower opens. All
// of them go through one filter, so under the ground they sound far away.

const PERCHES = [-0.8, -0.3, 0.35, 0.85]; // from left to right
const CRICKETS = [
  { pitch: 4350, perch: 0, every: 0.62 },
  { pitch: 4720, perch: 2, every: 0.81 },
  { pitch: 5060, perch: 3, every: 0.97 },
];
const GARDEN_VOLUME = 2.6; // over the small volumes of the sounds below
const BELL_WAIT = 0.18; // seconds between two flowers, a full garden has many

const pick = (list) => list[Math.floor(Math.random() * list.length)];

let garden = null; // { volume, muffle, perches, low, high } of the audio
const nextSound = { bird: 1.5, drop: 0, bell: 0, crickets: CRICKETS.map(({ every }) => every) };

const makeGarden = () => {
  const { audio, out } = sound;
  const muffle = new BiquadFilterNode(audio, { type: "lowpass", frequency: 18000, Q: 0.3 });
  const volume = new GainNode(audio, { gain: GARDEN_VOLUME });
  muffle.connect(volume).connect(out);
  const perches = PERCHES.map((pan) => {
    const perch = new StereoPannerNode(audio, { pan });
    perch.connect(muffle);
    return perch;
  });
  return {
    perches,
    muffle: { param: muffle.frequency, now: 18000 },
    volume: { param: volume.gain, now: GARDEN_VOLUME },
    low: { param: playForever("lowpass", 700, 0.4, muffle).volume.gain, now: 0 },
    high: { param: playForever("highpass", 3200, 0.4, muffle).volume.gain, now: 0 },
  };
};

// Slowly to a new value, only if it is really another one
const glide = (knob, value) => {
  if (Math.abs(knob.now - value) <= 0.01 * Math.max(knob.now, value)) return;
  knob.now = value;
  knob.param.setTargetAtTime(value, sound.audio.currentTime, 0.25);
};

/* ---------- Birds ---------- */

const playWhistle = (from, to, at, length, volume, perch) => {
  const { audio } = sound;
  const tone = new OscillatorNode(audio, { frequency: from });
  const gain = new GainNode(audio, { gain: 0 });
  tone.frequency.setValueAtTime(from, at);
  tone.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + length * 0.25);
  gain.gain.setValueAtTime(volume, at + length * 0.6);
  gain.gain.linearRampToValueAtTime(0, at + length);
  tone.connect(gain).connect(perch);
  tone.start(at);
  tone.stop(at + length);
};

const BIRD_SONGS = [
  // two notes, over and over
  (at, perch) => {
    const times = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < times; i++) {
      playWhistle(4300, 4150, at + i * 0.36, 0.12, 0.07, perch);
      playWhistle(3250, 3200, at + i * 0.36 + 0.15, 0.17, 0.06, perch);
    }
  },
  // a fast song that goes everywhere
  (at, perch) => {
    let pitch = 2800 + Math.random() * 900;
    for (let i = 0; i < 6 + Math.random() * 5; i++) {
      const next = clamp(pitch * (0.75 + Math.random() * 0.55), 2200, 4900);
      const length = 0.05 + Math.random() * 0.09;
      playWhistle(pitch, next, at, length, 0.055, perch);
      at += length + 0.02 + Math.random() * 0.06;
      pitch = next;
    }
  },
  // short chirps
  (at, perch) => {
    for (let i = 0; i < 1 + Math.random() * 4; i++) {
      playWhistle(3100, 4700, at + i * 0.21, 0.045, 0.06, perch);
      playWhistle(4700, 3300, at + i * 0.21 + 0.045, 0.05, 0.05, perch);
    }
  },
  // a dove that is far away
  (at, perch) => {
    for (const [wait, pitch, length] of [[0, 470, 0.22], [0.27, 560, 0.42], [0.76, 465, 0.3], [1.12, 460, 0.3]])
      playWhistle(pitch, pitch * 0.96, at + wait, length, 0.09, perch);
  },
];

/* ---------- Flowers ---------- */

// Each color has its own note
const playBloom = (p) => {
  if (!sound || !soundOn || !garden) return;
  const now = sound.audio.currentTime;
  if (now < nextSound.bell) return;
  nextSound.bell = now + BELL_WAIT;
  const step = 10 + (p.color % 5);
  const perch = pick(garden.perches);
  playTone(pitchOf(step), now, 0.9, 0.09, 1, "sine", perch);
  playTone(pitchOf(step + 2), now + 0.09, 1.2, 0.08, 1, "sine", perch);
  playTone(pitchOf(step) * 3, now, 0.25, 0.02, 1, "sine", perch);
};

/* ---------- Time ---------- */

const updateAmbience = (dt) => {
  if (!sound || !soundOn || sound.audio.state !== "running") return;
  garden ||= makeGarden();
  const now = sound.audio.currentTime;
  const wet = rain.amount * (1 - 0.85 * calendar.snow); // the snow makes no noise

  const deep = player !== null && player.z < 0;
  glide(garden.muffle, deep ? 420 : 18000);
  glide(garden.volume, GARDEN_VOLUME * (view === "clean" ? 0.45 : 1)); // the table has its own music
  glide(garden.low, wet * 0.16 + (view === "clean" ? 0.05 : 0)); // the stream is there
  glide(garden.high, wet * 0.05);

  if ((nextSound.bird -= dt) <= 0) {
    // more of them when the sun comes out, few with rain and none at night
    const dawn = daytime.clock < DAY_PART / 2 ? daytime.glow : 0;
    nextSound.bird = (1.6 + Math.random() * 4.5) * (1 - 0.55 * dawn);
    if (Math.random() < (1 - daytime.night) * (1 - 0.8 * wet) * (1 - 0.6 * calendar.snow)) pick(BIRD_SONGS)(now + 0.02, pick(garden.perches));
  }

  CRICKETS.forEach(({ pitch, perch, every }, i) => {
    if ((nextSound.crickets[i] -= dt) > 0) return;
    // now and then one of them rests
    nextSound.crickets[i] = every * (0.96 + Math.random() * 0.08) + (Math.random() < 0.06 ? 2.5 : 0);
    const volume = 0.06 * ramp(daytime.night, 0.35, 1) * (1 - 0.85 * wet) * (1 - calendar.snow);
    if (volume < 0.002) return;
    for (let k = 0; k < 3; k++) playTone(pitch, now + 0.01 + k * 0.042, 0.036, volume, 1, "sine", garden.perches[perch]);
  });

  // single drops over the noise of the rain
  if (wet > 0.1 && (nextSound.drop -= dt) <= 0) {
    nextSound.drop = (0.03 + Math.random() * 0.14) / wet;
    playTone(700 + Math.random() * 1500, now, 0.05, 0.03 + Math.random() * 0.03, 0.6, "sine", pick(garden.perches));
  }
};
