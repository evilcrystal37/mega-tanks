/** sound.js — small synthesized sounds, and the short spoken sound clips the Monster Mixer plays. */
let level = 0.5; // 0 = sound off
let ac = null, out = null, noiseBuf = null, wind = null;
const last = {};

/** Browsers only allow sound after a click or a key press. */
export function unlockSound() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ac) {
        ac = new AC();
        out = ac.createGain();
        out.gain.value = level;
        out.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
}

/** Loudness from 0 (off) to 1. */
export function setVolume(v) {
    level = v;
    if (out) out.gain.setTargetAtTime(v, ac.currentTime, 0.02);
}

function tone(type, f0, f1, dur, vol, delay = 0) {
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur);
}

function noise(f0, f1, dur, vol, type = "lowpass") {
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t); s.stop(t + dur);
}

const SOUNDS = {
    place: () => tone("square", 220, 150, 0.07, 0.16),
    dig: () => noise(900, 300, 0.09, 0.25),
    grab: () => tone("triangle", 330, 660, 0.12, 0.18), // a rising "whoop" as it is lifted
    stomp: () => { noise(120, 40, 0.25, 0.35); tone("sine", 70, 35, 0.3, 0.3); }, // a giant's footstep
    chip: () => noise(1600, 500, 0.05, 0.12),
    break: () => noise(1400, 160, 0.2, 0.35),
    swing: () => noise(2600, 700, 0.1, 0.14, "bandpass"),
    bow: () => tone("triangle", 520, 130, 0.1, 0.3),
    turret: () => tone("triangle", 620, 200, 0.08, 0.12),
    hurt: f => f.kind === "player" ? tone("sawtooth", 260, 90, 0.18, 0.3) : tone("square", 170, 80, 0.08, 0.1),
    death: f => f.kind === "zombie" ? tone("sawtooth", 150, 40, 0.3, 0.16) : tone("sawtooth", 320, 45, 0.5, 0.22),
    playerDeath: () => { tone("square", 440, 60, 0.7, 0.28); noise(800, 80, 0.5, 0.25); },
    boom: () => { noise(900, 45, 0.8, 0.7); tone("sine", 110, 28, 0.6, 0.6); },
    "coin-wrong": () => { for (let i = 0; i < 4; i++) { tone("square", 520, 980, 0.25, 0.12, i * 0.5); tone("square", 980, 520, 0.25, 0.12, i * 0.5 + 0.25); } }, // a red alarm, 2 seconds
    toss: () => { noise(400, 90, 0.35, 0.4); tone("sine", 160, 700, 0.3, 0.3); }, // a wet splat: the mixer or the black hole throws something out
    treasure: () => { [880, 1175, 1568, 2093].forEach((f, i) => tone("triangle", f, f, 0.14, 0.18, i * 0.07)); }, // a sparkly ding-ding
    swallow: () => { tone("sine", 700, 50, 0.6, 0.35); noise(1200, 80, 0.5, 0.25); }, // a deep slurp down the hole
    "hole-burp": () => { tone("square", 110, 70, 0.25, 0.25); noise(500, 120, 0.25, 0.25); }, // out come the bones
    "hole-throw": () => tone("sine", 200, 900, 0.4, 0.3),
    zap: () => { noise(6000, 200, 0.5, 0.5, "highpass"); noise(500, 50, 1, 0.5); },
    siren: () => { for (let i = 0; i < 3; i++) { tone("sawtooth", 380, 760, 0.22, 0.2, i * 0.45); tone("sawtooth", 760, 380, 0.22, 0.2, i * 0.45 + 0.22); } },
    blink: () => tone("sine", 1500, 90, 0.22, 0.2),
    spring: () => tone("sine", 200, 900, 0.22, 0.3),
    spit: () => tone("sine", 500, 160, 0.12, 0.2),
    portal: () => { tone("sine", 300, 1200, 0.25, 0.2); tone("sine", 450, 1500, 0.25, 0.12, 0.05); },
    spark: () => tone("sawtooth", 1400, 500, 0.06, 0.1),
    note: f => { const hz = 262 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][f.n % 8] / 12); tone("triangle", hz, hz, 0.4, 0.4); },
    pickup: () => [660, 880, 1320].forEach((f, i) => tone("square", f, f, 0.09, 0.14, i * 0.07)),
    creature: () => { tone("sawtooth", 140, 55, 0.8, 0.22); tone("sawtooth", 147, 60, 0.8, 0.18, 0.05); },
    night: () => [330, 262, 196].forEach((f, i) => tone("triangle", f, f * 0.97, 0.5, 0.3, i * 0.28)),
    dawn: () => [262, 330, 392, 523].forEach((f, i) => tone("triangle", f, f, 0.3, 0.28, i * 0.13)),
    "won-battle": () => [392, 523, 659, 784, 1047].forEach((f, i) => tone("square", f, f, 0.3, 0.16, i * 0.15)),
    feed: () => { tone("sine", 200, 900, 0.3, 0.25); noise(300, 2400, 0.35, 0.18, "bandpass"); tone("sine", 600, 90, 0.25, 0.25, 0.3); }, // sucked up, then plop
    "coin-wrong": () => tone("square", 160, 110, 0.25, 0.14), // bonk
    "mixer-go": () => { // the machine winds up, rumbling and crackling with lightning
        tone("sawtooth", 40, 220, 2.3, 0.14); noise(80, 900, 2.3, 0.3);
        for (let i = 0; i < 14; i++) setTimeout(() => ac && noise(5000, 1500, 0.06, 0.25, "highpass"), i * 160 + Math.random() * 80);
    },
    mutant: () => { // BANG, then a long growling roar
        noise(2000, 60, 0.5, 0.6); tone("square", 90, 30, 0.4, 0.3);
        tone("sawtooth", 140, 45, 1.6, 0.32, 0.25); tone("sawtooth", 147, 48, 1.6, 0.22, 0.25); noise(600, 90, 1.4, 0.3);
    },
    coin: () => tone("square", 1320, 1760, 0.12, 0.12), // clink
    won: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone("square", f, f, 0.3, 0.16, i * 0.15)),
    lost: () => [330, 294, 247, 165].forEach((f, i) => tone("square", f, f * 0.96, 0.4, 0.16, i * 0.25)),
};
/** A weapon's sound, by what it fires. */
const WEAPON_SOUND = {
    whoosh: () => noise(1800, 300, 0.18, 0.22, "bandpass"),
    roar: () => { noise(700, 120, 0.3, 0.3); tone("sawtooth", 90, 55, 0.25, 0.08); },
    ping: () => { tone("triangle", 1400, 900, 0.12, 0.14); tone("sine", 2100, 1800, 0.1, 0.06); },
    zap: () => { noise(7000, 900, 0.18, 0.3, "highpass"); tone("square", 880, 220, 0.1, 0.06); },
    bloop: () => tone("sine", 300, 900, 0.12, 0.2),
    thud: () => { tone("square", 160, 60, 0.12, 0.14); noise(400, 80, 0.1, 0.2); },
    sparkle: () => [988, 1319, 1568].forEach((f, i) => tone("triangle", f, f, 0.12, 0.09, i * 0.05)),
    buzz: () => tone("sawtooth", 210, 190, 0.2, 0.07),
    wail: () => { tone("sine", 500, 260, 0.35, 0.12); tone("sine", 515, 270, 0.35, 0.08); },
    boing: () => tone("square", 200, 600, 0.1, 0.1),
};
const EL_SOUND = {
    fire: "roar", lava: "roar", ice: "ping", snow: "whoosh", lightning: "zap", water: "bloop", bubble: "bloop", acid: "bloop",
    rock: "thud", wind: "whoosh", lightbeam: "sparkle", gold: "sparkle", candy: "boing", star: "sparkle", heart: "sparkle",
    rainbow: "sparkle", music: "sparkle", bee: "buzz", ghost: "wail", shadow: "wail", bone: "thud", web: "whoosh", boom: "thud",
    leaf: "whoosh", feather: "whoosh",
};
SOUNDS.weapon = f => (WEAPON_SOUND[EL_SOUND[f.el] ?? "thud"])();
SOUNDS.beam = f => { if (!f.chain) (f.el === "lightning" ? WEAPON_SOUND.zap : WEAPON_SOUND.sparkle)(); };
SOUNDS.build = () => tone("square", 180, 120, 0.08, 0.16);
SOUNDS["magic-hit"] = () => noise(2400, 600, 0.06, 0.12, "bandpass");
SOUNDS.climb = () => [0, 0.12, 0.24, 0.36].forEach(d => tone("square", 300 + d * 600, 340 + d * 600, 0.05, 0.08, d)); // scramble, scramble
SOUNDS.mounted = () => [523, 659, 784, 1047].forEach((f, i) => tone("square", f, f, 0.12, 0.12, i * 0.07)); // ta-da!
SOUNDS.book = () => [659, 880, 1175, 1568].forEach((f, i) => tone("triangle", f, f, 0.16, 0.11, i * 0.08)); // a monster goes in the book: ting-ting-ting!
SOUNDS.dismount = () => tone("triangle", 600, 250, 0.15, 0.15);
SOUNDS["rider-fall"] = () => { tone("square", 500, 90, 0.4, 0.14); noise(600, 100, 0.2, 0.25); };

const GAP = { chip: 0.07, hurt: 0.05, break: 0.04, turret: 0.06, place: 0.03, weapon: 0.07, build: 0.05, "magic-hit": 0.06 };

export function playEffects(fx) {
    if (!ac || !level) return;
    for (const f of fx) {
        const s = SOUNDS[f.t];
        if (!s || ac.currentTime - (last[f.t] ?? -1) < (GAP[f.t] ?? 0.03)) continue;
        last[f.t] = ac.currentTime;
        s(f);
    }
}

/** A steady wind noise that follows the weather. level 0 = silent. */
export function setWindLevel(level) {
    if (!ac) return;
    if (!wind) {
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = noiseBuf; s.loop = true;
        f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.8;
        g.gain.value = 0;
        s.connect(f).connect(g).connect(out);
        s.start();
        wind = g;
    }
    wind.gain.setTargetAtTime(level * 0.5, ac.currentTime, 0.5);
}

const clips = new Map(); // path -> decoded sound, or the promise of it

/** Play a short recorded clip, such as a two-letter sound for the mixer. Louder than the effects. */
export async function playClip(path, delay = 0) {
    if (!ac || !level) return false;
    if (!clips.has(path)) clips.set(path, fetch(path).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => null));
    const buf = await clips.get(path);
    if (!buf) return false;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = buf; g.gain.value = 1.1; // the clips are already evenly loud
    s.connect(g).connect(out);
    s.start(ac.currentTime + delay);
    return true;
}
