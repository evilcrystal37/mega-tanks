/**
 * monsterArt.js — pictures of the monsters and legends from monsters.js.
 * Both sides look the same. Bad ones get red eyes and a dark-red shadow;
 * good ones get light-blue eyes and a faint blue glow, so a child can tell them apart.
 */
import { rect, bone, person } from "./art.js";

const EYE = "eye"; // stands for the eye colour of the creature's side
/** The colour to paint for this creature: its side, and white while it flashes. */
function inkFor(e) {
    const good = e.team === "good", flash = e.flash > 0;
    return col => (col = col[0] === "*" ? col.slice(1) : col, flash ? "#fff" : col === EYE ? (good ? "#a8ecff" : "#ff3b30") : col);
}

/** Person colours run through the ink. */
const look = (p, ink) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, ink(v)]));
const PEOPLE = {
    herobrine: { skin: "#c9946c", skinDark: "#a87a56", hair: "#3a2416", shirt: "#3fa7c4", shirtDark: "#2c7f96", pants: "#3a3fa0", pantsDark: "#2c3080", shoe: "#3b3b3b", eye: "#ffffff" },
    verity: { skin: "#ece6e0", skinDark: "#cfc7bf", hair: "#17111a", shirt: "#ecebf2", shirtDark: "#c9c8d2", pants: "#ecebf2", pantsDark: "#c9c8d2", shoe: "#1c1820", eye: EYE },
    stalker: { skin: "#2d2a33", skinDark: "#1f1d24", hair: "#141217", shirt: "#1d1b22", shirtDark: "#131117", pants: "#1d1b22", pantsDark: "#131117", shoe: "#0b0a0d", eye: EYE },
    boiled: { skin: "#b8322a", skinDark: "#8f2620", hair: "#5a1410", shirt: "#9c2a22", shirtDark: "#7a1f19", pants: "#6e1d18", pantsDark: "#561510", shoe: "#2a0c0a", eye: EYE },
    obsessed: { skin: "#34364a", skinDark: "#26283a", hair: "#191a26", shirt: "#23253a", shirtDark: "#181a2a", pants: "#1d1f30", pantsDark: "#141522", shoe: "#0d0e16", eye: EYE },
    knocker: { skin: "#a39a90", skinDark: "#837a70", hair: "#3b3430", shirt: "#4a3f39", shirtDark: "#38302b", pants: "#2e2824", pantsDark: "#221d1a", shoe: "#151210", eye: EYE },
    angel: { skin: "#a3a8ab", skinDark: "#868b8e", hair: "#8d9295", shirt: "#9a9fa2", shirtDark: "#7f8487", pants: "#9a9fa2", pantsDark: "#7f8487", shoe: "#6f7477", eye: "#6f7477" },
    script: { skin: "#c9a27e", skinDark: "#a7835f", hair: "#2a2a2a", shirt: "#2fb3a6", shirtDark: "#238a80", pants: "#3b2f8f", pantsDark: "#2c2370", shoe: "#222", eye: EYE },
    jacky: { skin: "#f1ece4", skinDark: "#d6cfc4", hair: "#f07a2a", shirt: "#e2c23a", shirtDark: "#b89a22", pants: "#d23b3b", pantsDark: "#a82c2c", shoe: "#1d1d1d", eye: EYE },
    frost: { skin: "#a9dcf0", skinDark: "#82bfd8", hair: "#e8f7ff", shirt: "#6fb3d6", shirtDark: "#4f93b8", pants: "#4c86a8", pantsDark: "#3a6d8c", shoe: "#2c5068", eye: EYE },
    ignis: { skin: "#4a4038", skinDark: "#362e28", hair: "#2f2a26", shirt: "#7a6a5a", shirtDark: "#5a4c40", pants: "#5a4c40", pantsDark: "#43382f", shoe: "#2a231d", eye: EYE },
    warden: { skin: "#14424c", skinDark: "#0d2f37", hair: "#0d2f37", shirt: "#0f3a44", shirtDark: "#0a2a31", pants: "#0f3a44", pantsDark: "#0a2a31", shoe: "#061b20", eye: "#0f3a44" },
};

const moving = e => Math.hypot(e.vx, e.vy) > 0.2;
const walkOpts = (e, ink, extra = {}) => ({ dir: e.dir, walk: e.walk, moving: moving(e), arms: e.lunge > 0 ? "strike" : "swing", ...extra });

/** A blocky person with this look, plus anything drawn on top. */
const humanoid = (key, extra, k = 1, opts = {}) => (c, x, y, e, t) => {
    const ink = inkFor(e);
    person(c, x, y, look(PEOPLE[key], ink), { ...walkOpts(e, ink), k, ...opts, flash: false });
    extra?.(c, x, y, e, t, ink);
};

const legs4 = (c, ink, col, x, y, e, span, h) => {
    const s = Math.sin(e.walk * 6) * 2;
    for (const [a, p] of [[-span, 1], [-span + 3, -1], [span - 3, 1], [span, -1]]) bone(c, ink(col), x + a, y - h, x + a + s * p, y, 1);
};

/** Leg swing while walking. */
const swing = (e, n = 2) => moving(e) ? Math.round(Math.sin(e.walk * 5) * n) : 0;
/** A filled block. Eye colour, and any colour written as "*#rrggbb", glows. */
function R(c, ink, col, x, y, w, h) {
    if (col === EYE || col[0] === "*") {
        const a = c.globalAlpha;
        c.globalAlpha = a * 0.4; rect(c, ink(col), x - 1, y - 1, w + 2, h + 2);
        c.globalAlpha = a * 0.18; rect(c, ink(col), x - 2, y - 2, w + 4, h + 4);
        c.globalAlpha = a;
    }
    rect(c, ink(col), x, y, w, h);
}

/** A wide black mouth full of sharp teeth; bad ones drip. */
function fangs(c, ink, x, y, w, e, h = 4) {
    R(c, ink, "#14070a", x, y, w, h);
    for (let i = 0; i < w; i += 2) { R(c, ink, "#f2ecd8", x + i, y, 1, 2); R(c, ink, "#f2ecd8", x + i + 1, y + h - 2, 1, 2); }
    if (e.team !== "good") { R(c, ink, "#8a0f14", x + 1, y + h, 1, 2); R(c, ink, "#8a0f14", x + w - 2, y + h, 1, 3); }
}

/** A tall, thin figure: the shape most of these monsters share. */
function lanky(c, x, y, e, ink, { body, dark, head, h = 34, armLen = 16, w = 6 }) {
    const s = swing(e), top = y - h;
    R(c, ink, dark, x - 3 + s, y - 12, 2, 12); R(c, ink, dark, x + 1 - s, y - 12, 2, 12); // legs
    R(c, ink, body, x - w / 2, top + 9, w, h - 21); // body
    R(c, ink, dark, x - w / 2 - 2, top + 9, 2, armLen); R(c, ink, dark, x + w / 2, top + 9, 2, armLen); // arms
    R(c, ink, head ?? body, x - 4, top, 8, 9); // head
    return top;
}

export const MONSTER_SHAPES = {
    falsity(c, x, y, e, t) { // Verity's blue twin: black eyes that never blink and a grin that never stops
        const ink = inkFor(e), oy = Math.round(y - 13 + Math.sin(t * 2 + e.id) * 2);
        c.globalAlpha = 0.28; c.fillStyle = ink("#3f8cff"); c.beginPath(); c.arc(x, oy, 9, 0, 7); c.fill(); c.globalAlpha = 1;
        c.fillStyle = ink("#3f8cff"); c.beginPath(); c.arc(x, oy, 6, 0, 7); c.fill();
        c.fillStyle = ink("#7fb6ff"); c.beginPath(); c.arc(x - 2, oy - 2, 2, 0, 7); c.fill(); // shine
        R(c, ink, "#05060c", x - 3, oy - 3, 2, 3); R(c, ink, "#05060c", x + 1, oy - 3, 2, 3); // black eyes
        R(c, ink, "#05060c", x - 4, oy + 1, 8, 2); R(c, ink, "#05060c", x - 5, oy, 1, 1); R(c, ink, "#05060c", x + 4, oy, 1, 1); // the grin
        for (let i = 0; i < 4; i++) R(c, ink, "#f2ecd8", x - 3 + i * 2, oy + 1, 1, 1); // little teeth
        if (e.team !== "good") R(c, ink, EYE, x - 3, oy - 3, 1, 1), R(c, ink, EYE, x + 2, oy - 3, 1, 1); // a red glint
    },
    slenderman(c, x, y, e, t) { // very tall, black suit, red tie, a white head with no face, and arms from his back
        const ink = inkFor(e), suit = "#0e0d12", top = y - 52, j = Math.random() < 0.05 ? 1 : 0;
        for (let i = 0; i < 6; i++) { // waving black tendrils
            const f = i % 2 ? 1 : -1, a = Math.sin(t * 2 + i * 1.3) * 5;
            bone(c, ink(suit), x + f * 2, top + 16, x + f * (10 + i * 2), top + 10 + a - i * 2, 1);
            bone(c, ink(suit), x + f * (10 + i * 2), top + 10 + a - i * 2, x + f * (14 + i * 3), top + 2 + a - i, 1);
        }
        R(c, ink, suit, x - 3 + j, y - 18, 2, 18); R(c, ink, suit, x + 1 + j, y - 18, 2, 18); // very long legs
        R(c, ink, suit, x - 4 + j, top + 13, 8, 23); // jacket
        R(c, ink, "#e9e7e2", x - 1 + j, top + 13, 2, 7); R(c, ink, "#a11f25", x + j, top + 14, 1, 7); // shirt and red tie
        R(c, ink, suit, x - 6 + j, top + 14, 2, 26); R(c, ink, suit, x + 4 + j, top + 14, 2, 26); // arms far too long
        R(c, ink, "#f1efe9", x - 6 + j, top + 40, 2, 3); R(c, ink, "#f1efe9", x + 4 + j, top + 40, 2, 3); // white hands
        R(c, ink, "#f1efe9", x - 4 + j, top, 8, 12); R(c, ink, "#d2cec4", x - 4 + j, top + 9, 8, 3); // the blank face
        R(c, ink, "#c9c4ba", x - 2 + j, top + 4, 1, 2); R(c, ink, "#c9c4ba", x + 1 + j, top + 4, 1, 2); // where eyes should be
    },
    sirenhead(c, x, y, e, t) { // a starved giant, rusty and thin, with two sirens for a head
        const ink = inkFor(e), s = swing(e, 3), skin = "#8a7a66", dark = "#5c4f42", top = y - 64;
        R(c, ink, dark, x - 4 + s, y - 26, 3, 26); R(c, ink, dark, x + 1 - s, y - 26, 3, 26); // stilt legs
        R(c, ink, skin, x - 5, top + 18, 10, 22); for (let i = 0; i < 5; i++) R(c, ink, dark, x - 4, top + 21 + i * 3, 8, 1); // ribs
        for (const f of [-1, 1]) {
            const a = e.lunge > 0 ? -6 : 0;
            R(c, ink, dark, x + f * 6 - (f < 0 ? 2 : 0), top + 18 + a, 2, 34); // arms to the knees
            for (let i = 0; i < 3; i++) R(c, ink, "#2a221c", x + f * (5 + i) - (f < 0 ? 1 : 0), top + 52 + a, 1, 4); // claws
        }
        R(c, ink, dark, x - 1, top + 6, 3, 13); // a long pole neck
        for (const f of [-1, 1]) { // the two sirens
            R(c, ink, "#6e6a66", x + f * 2 - (f < 0 ? 6 : 0), top + 2, 6, 6);
            R(c, ink, "#8f8a85", x + f * 8 - (f < 0 ? 4 : 0), top, 4, 10);
            R(c, ink, "#2a2725", x + f * 11 - (f < 0 ? 1 : 0), top + 2, 1, 6);
            if (e.wail > 0) R(c, ink, EYE, x + f * 12 - (f < 0 ? 1 : 0), top + 3, 1, 4);
        }
        if (e.wail > 0) { // sound rings while it wails
            c.strokeStyle = ink("#ffd24a"); c.globalAlpha = Math.min(1, e.wail);
            for (let i = 0; i < 3; i++) { const r = 8 + ((t * 30 + i * 8) % 24); c.beginPath(); c.arc(x, top + 5, r, 0, 7); c.stroke(); }
            c.globalAlpha = 1;
        }
    },
    herobrine(c, x, y, e, t) {
        const ink = inkFor(e);
        person(c, x, y, look(PEOPLE.herobrine, ink), { ...walkOpts(e, ink), flash: false });
        if (e.dir !== "up") { // the white eyes glow
            c.globalAlpha = 0.35 + 0.15 * Math.sin(t * 4); R(c, ink, "#ffffff", x - 4, y - 19, 8, 4); c.globalAlpha = 1;
            R(c, ink, "*#ffffff", x - 3, y - 18, 2, 2); R(c, ink, "*#ffffff", x + 1, y - 18, 2, 2);
        }
    },
    rake(c, x, y, e, t) { // pale, starved, crawling, hollow black eyes
        const ink = inkFor(e), f = e.dir === "left" ? -1 : 1, s = swing(e, 3), pale = "#d6d1c7", bone_ = "#a9a297";
        bone(c, ink(bone_), x - f * 6, y - 9, x - f * 9 + s, y, 2); bone(c, ink(bone_), x - f * 2, y - 9, x - f * 3 - s, y, 2); // hind legs
        R(c, ink, pale, x - f * 8 - (f < 0 ? 12 : 0), y - 14, 14, 6); // hunched back
        for (let i = 0; i < 4; i++) R(c, ink, bone_, x - f * 6 + f * i * 3 - (f < 0 ? 1 : 0), y - 13, 1, 4); // ribs
        bone(c, ink(pale), x + f * 4, y - 10, x + f * 8 - s, y, 2); bone(c, ink(pale), x + f * 6, y - 10, x + f * 11 + s, y, 2); // arms
        for (let i = 0; i < 3; i++) R(c, ink, "#2a2522", x + f * (11 + i) + s - (f < 0 ? 1 : 0), y - 1, 1, 2); // claws
        R(c, ink, pale, x + f * 5 - (f < 0 ? 8 : 0), y - 21, 8, 8); // head
        R(c, ink, "#0b0a0c", x + f * 6 - (f < 0 ? 3 : 0), y - 18, 3, 3); R(c, ink, "#0b0a0c", x + f * 9 - (f < 0 ? 2 : 0), y - 18, 2, 3); // empty eyes
        R(c, ink, "*#ffffff", x + f * 7 - (f < 0 ? 1 : 0), y - 17, 1, 1); R(c, ink, "*#ffffff", x + f * 10 - (f < 0 ? 1 : 0), y - 17, 1, 1);
        fangs(c, ink, x + f * 6 - (f < 0 ? 6 : 0), y - 15, 6, e, 3);
    },
    bunny(c, x, y, e, t) { // a tall rabbit standing like a man, with a wide grin
        const ink = inkFor(e), s = swing(e), fur = "#5e5853", dark = "#3e3935";
        R(c, ink, dark, x - 4 + s, y - 9, 3, 9); R(c, ink, dark, x + 1 - s, y - 9, 3, 9);
        R(c, ink, fur, x - 5, y - 21, 10, 13); R(c, ink, "#b5afaa", x - 3, y - 18, 6, 8); // body, belly
        R(c, ink, dark, x - 7, y - 20, 2, 11); R(c, ink, dark, x + 5, y - 20, 2, 11); // arms
        R(c, ink, fur, x - 5, y - 30, 10, 9); // head
        R(c, ink, fur, x - 5, y - 42, 3, 13); R(c, ink, fur, x + 2, y - 44 + (Math.floor(t * 2 + e.id) % 5 === 0 ? 3 : 0), 3, 15); // ears, one twitches
        R(c, ink, "#c98892", x - 4, y - 40, 1, 9); R(c, ink, "#c98892", x + 3, y - 41, 1, 10);
        R(c, ink, "#050405", x - 4, y - 29, 3, 3); R(c, ink, "#050405", x + 1, y - 29, 3, 3); // sunken eyes
        R(c, ink, EYE, x - 3, y - 28, 1, 1); R(c, ink, EYE, x + 2, y - 28, 1, 1);
        fangs(c, ink, x - 5, y - 25, 10, e); // a grin full of teeth
        for (const f of [-1, 1]) for (let i = 0; i < 3; i++) R(c, ink, "#e8e0cc", x + f * 6 - (f < 0 ? 1 : 0) + i * f - (i ? 0 : 0), y - 9, 1, 3); // claws
    },
    verity(c, x, y, e, t) { // a friendly yellow orb... until it shows what it really is
        const ink = inkFor(e);
        // An orb until it is hit (also on the panel); it flickers while it changes.
        const orb = e.orb !== false || (e.morph > 0 && Math.floor(t * 18) % 2);
        if (orb) {
            const oy = Math.round(y - 12 + Math.sin(t * 2.4 + e.id) * 2);
            c.globalAlpha = 0.25; c.fillStyle = ink("#ffd84a"); c.beginPath(); c.arc(x, oy, 8, 0, 7); c.fill(); c.globalAlpha = 1;
            c.fillStyle = ink("#ffd84a"); c.beginPath(); c.arc(x, oy, 5, 0, 7); c.fill();
            R(c, ink, "#3a2a00", x - 2, oy - 2, 1, 2); R(c, ink, "#3a2a00", x + 1, oy - 2, 1, 2); // a sweet face
            R(c, ink, "#3a2a00", x - 2, oy + 1, 4, 1); R(c, ink, "#3a2a00", x - 3, oy, 1, 1); R(c, ink, "#3a2a00", x + 2, oy, 1, 1);
            return;
        }
        const jerk = Math.floor(t * 3 + e.id) % 5 === 0 ? 2 : 0; // the head twitches
        const s = swing(e), top = y - 46, pale = "#e9e4dd", shade = "#c3bcb3";
        R(c, ink, shade, x - 3 + s, y - 14, 2, 14); R(c, ink, shade, x + 1 - s, y - 14, 2, 14); // long thin legs
        R(c, ink, pale, x - 3, top + 10, 6, 23); for (let i = 0; i < 4; i++) R(c, ink, shade, x - 2, top + 14 + i * 3, 4, 1); // ribs
        for (const f of [-1, 1]) {
            R(c, ink, shade, x + f * 4 - (f < 0 ? 2 : 0), top + 10, 2, 26); // arms to the knees
            for (let i = 0; i < 3; i++) R(c, ink, "#1a1418", x + f * (3 + i) - (f < 0 ? 1 : 0), top + 36, 1, 4); // long black claws
        }
        const hx = x + jerk;
        R(c, ink, pale, hx - 4, top, 8, 10); // head
        R(c, ink, "#0b0a0c", hx - 5, top - 1, 10, 2); R(c, ink, "#0b0a0c", hx - 5, top, 2, 13); R(c, ink, "#0b0a0c", hx + 3, top, 2, 11); // black hair hanging down
        R(c, ink, "#0b0a0c", hx - 3, top + 2, 2, 4); R(c, ink, "#0b0a0c", hx + 1, top + 2, 2, 4); // hollow eyes
        R(c, ink, EYE, hx - 3, top + 3, 1, 1); R(c, ink, EYE, hx + 2, top + 3, 1, 1);
        fangs(c, ink, hx - 3, top + 6, 6, e, 4); // a smile far too wide
    },
    stalker(c, x, y, e, t) { // very tall, thin and black, arms down to the knees, small white eyes
        const ink = inkFor(e);
        const top = lanky(c, x, y, e, ink, { body: "#17151b", dark: "#0d0c10", h: 46, armLen: 27, w: 5 });
        if (e.dir !== "up") { R(c, ink, "*#f4f4f4", x - 3, top + 3, 2, 1); R(c, ink, "*#f4f4f4", x + 1, top + 3, 2, 1); }
    },
    boiled(c, x, y, e, t) { // tall, red, burnt, black eye holes with tiny white dots
        const ink = inkFor(e);
        const top = lanky(c, x, y, e, ink, { body: "#a8261f", dark: "#7c1a15", head: "#b8322a", h: 40, armLen: 20, w: 7 });
        R(c, ink, "#120606", x - 3, top + 2, 3, 4); R(c, ink, "#120606", x + 1, top + 2, 3, 4);
        R(c, ink, "*#ffffff", x - 2, top + 3, 1, 1); R(c, ink, "*#ffffff", x + 2, top + 3, 1, 1);
        R(c, ink, "#120606", x - 2, top + 7, 5, 2);
        for (const [a, b] of [[-2, 14], [1, 19], [-1, 25]]) R(c, ink, "#d9573f", x + a, top + b, 2, 1); // blisters
    },
    obsessed(c, x, y, e, t) { // a dark spidery body on long bent legs, a cluster of eyes
        const ink = inkFor(e), Y = y - 16;
        for (let i = 0; i < 4; i++) for (const f of [-1, 1]) {
            const s = moving(e) ? Math.sin(e.walk * 6 + i + f) * 2 : 0, kx = x + f * (9 + i * 2), ky = Y - 10 + i * 2;
            bone(c, ink("#141219"), x + f * 3, Y, kx, ky, 1); bone(c, ink("#141219"), kx, ky, x + f * (6 + i * 3) + s, y, 1);
        }
        c.fillStyle = ink("#1d1a24"); c.beginPath(); c.ellipse(x, Y, 6, 5, 0, 0, 7); c.fill();
        R(c, ink, "#1d1a24", x - 3, Y - 9, 6, 6); // small head
        for (const [a, b] of [[-2, -8], [1, -8], [-1, -6], [2, -6], [-3, -6]]) R(c, ink, EYE, x + a, Y + b, 1, 1);
    },
    knocker(c, x, y, e, t) { // gaunt grey man, very long arms, huge knuckles, gaping mouth
        const ink = inkFor(e), hit = e.lunge > 0 ? -6 : 0;
        const top = lanky(c, x, y, e, ink, { body: "#4a433f", dark: "#2f2a27", head: "#a39a90", h: 36, armLen: 0, w: 6 });
        for (const f of [-1, 1]) { bone(c, ink("#837a70"), x + f * 4, top + 10, x + f * 7, y - 6 + hit, 2); R(c, ink, "#9a9087", x + f * 7 - 3, y - 8 + hit, 6, 5); }
        R(c, ink, "#0b0a0c", x - 3, top + 2, 2, 2); R(c, ink, "#0b0a0c", x + 1, top + 2, 2, 2);
        R(c, ink, EYE, x - 3, top + 2, 1, 1); R(c, ink, EYE, x + 2, top + 2, 1, 1);
        fangs(c, ink, x - 3, top + 5, 6, e, 4); // gaping mouth
    },
    angel(c, x, y, e, t) { // a stone angel: hides its face when watched, fangs when it moves
        const ink = inkFor(e), stone = "#9da2a5", deep = "#7d8285";
        for (const f of [-1, 1]) { R(c, ink, deep, x + f * 6 - (f < 0 ? 6 : 0), y - 28, 6, 4); R(c, ink, stone, x + f * 7 - (f < 0 ? 5 : 0), y - 24, 5, 12); } // wings
        R(c, ink, deep, x - 5, y - 10, 10, 10); // robe hem
        R(c, ink, stone, x - 4, y - 21, 8, 12);
        R(c, ink, stone, x - 4, y - 30, 8, 9);
        R(c, ink, deep, x - 4, y - 31, 8, 3);
        if (e.frozen) { R(c, ink, deep, x - 5, y - 28, 4, 5); R(c, ink, deep, x + 1, y - 28, 4, 5); } // hands over the face
        else { R(c, ink, "#1a1a1c", x - 3, y - 27, 2, 2); R(c, ink, "#1a1a1c", x + 1, y - 27, 2, 2); fangs(c, ink, x - 4, y - 25, 8, e, 4); }
    },
    script(c, x, y, e, t) { // a broken copy of the hero: black eyes, missing pieces
        const ink = inkFor(e), j = Math.floor(t * 14 + e.id) % 7 === 0 ? 2 : 0;
        person(c, x + j, y, look(PEOPLE.script, ink), { ...walkOpts(e, ink), flash: false });
        if (e.dir !== "up") { R(c, ink, "#000000", x - 3 + j, y - 19, 2, 3); R(c, ink, "#000000", x + 1 + j, y - 19, 2, 3); }
        const g = Math.floor(t * 9 + e.id);
        for (let i = 0; i < 3; i++) R(c, ink, "#000000", x - 4 + ((g * 3 + i * 5) % 8), y - 22 + ((g + i * 7) % 20), 2, 2); // holes
        if (g % 3 === 0) { R(c, ink, "#ff2fa8", x - 7, y - 15, 14, 1); R(c, ink, "#2fffd8", x - 5, y - 8, 11, 1); }
    },
    error(c, x, y, e, t) { // the hero's shape, corrupted into noise, stretched eyes
        const ink = inkFor(e), cols = ["#ff2fa8", "#101010", "#2fffd8", "#ffffff", "#7a2fff"], jig = Math.floor(t * 10 + e.id);
        const shape = ["..XXXX..", "..XXXX..", "..XXXX..", "XXXXXXXX", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "..XX.XX.", "..XX.XX."];
        shape.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "X") R(c, ink, cols[(i * 7 + j * 3 + jig) % 5], x - 8 + i * 2 + ((j + jig) % 6 === 0 ? 2 : 0), y - 27 + j * 3, 2, 3); }));
        R(c, ink, EYE, x - 4, y - 24, 3, 1); R(c, ink, EYE, x + 1, y - 24, 3, 1);
    },
    eyes(c, x, y, e, t) { // a smoky black mass full of eyes, with a thin grin
        const ink = inkFor(e), Y = Math.round(y - 12 + Math.sin(t * 2 + e.id) * 2);
        c.globalAlpha = e.weak ? 0.5 : 0.88;
        c.fillStyle = ink("#06060a");
        for (const [a, b, r] of [[0, 0, 10], [-7, 3, 6], [7, 2, 6], [0, -7, 6]]) { c.beginPath(); c.ellipse(x + a + Math.sin(t * 3 + a) , Y + b, r, r * 0.85, 0, 0, 7); c.fill(); }
        c.globalAlpha = 1;
        const shut = k => Math.floor(t * 1.5 + e.id + k) % 7 === 0;
        for (const [a, b, k] of [[-5, -3, 0], [3, -4, 1], [-1, 2, 2], [6, 2, 3], [-8, 1, 4], [0, -8, 5]]) if (!shut(k)) { R(c, ink, EYE, x + a, Y + b, 2, 2); R(c, ink, "#ffffff", x + a, Y + b, 1, 1); }
        fangs(c, ink, x - 5, Y + 5, 10, e, 3);
    },
    jacky(c, x, y, e, t) { // a clown with black eyes and a huge red grin
        const ink = inkFor(e), s = swing(e);
        R(c, ink, "#a82c2c", x - 4 + s, y - 8, 3, 8); R(c, ink, "#a82c2c", x + 1 - s, y - 8, 3, 8);
        R(c, ink, "#e2c23a", x - 5, y - 20, 10, 12); for (const b of [-17, -13]) R(c, ink, "#d23b3b", x - 1, y + b, 2, 2); // suit, buttons
        R(c, ink, "#f1ece4", x - 7, y - 21, 14, 2); // ruff
        R(c, ink, "#e2c23a", x - 7, y - 19, 2, 9); R(c, ink, "#e2c23a", x + 5, y - 19, 2, 9);
        R(c, ink, "#f1ece4", x - 4, y - 30, 8, 9); // white face
        R(c, ink, "#f07a2a", x - 8, y - 31, 4, 5); R(c, ink, "#f07a2a", x + 4, y - 31, 4, 5); // hair tufts
        R(c, ink, "#0b0a0c", x - 4, y - 29, 3, 4); R(c, ink, "#0b0a0c", x + 1, y - 29, 3, 4); // black eyes
        R(c, ink, EYE, x - 3, y - 27, 1, 1); R(c, ink, EYE, x + 2, y - 27, 1, 1);
        R(c, ink, "#e8413a", x - 1, y - 26, 2, 2); // nose
        R(c, ink, "#b3302a", x - 5, y - 25, 1, 3); R(c, ink, "#b3302a", x + 4, y - 25, 1, 3); // grin cut to the cheeks
        fangs(c, ink, x - 4, y - 24, 8, e, 3);
    },
    frost(c, x, y, e, t) { // a gaunt figure of ice with glowing eyes and icicles
        const ink = inkFor(e);
        const top = lanky(c, x, y, e, ink, { body: "#8fcbe4", dark: "#5f9fbf", head: "#b7e3f4", h: 38, armLen: 19 });
        for (const a of [-4, -1, 2]) R(c, ink, "#e8f7ff", x + a, top - 4 + (a === -1 ? -2 : 0), 2, 4); // ice crown
        for (const a of [-5, 3]) R(c, ink, "#e8f7ff", x + a, top + 20, 1, 4); // icicles on the arms
        R(c, ink, EYE, x - 3, top + 3, 2, 2); R(c, ink, EYE, x + 1, top + 3, 2, 2);
        if (Math.floor(t * 3 + e.id) % 4 === 0) { c.globalAlpha = 0.5; R(c, ink, "#ffffff", x - 2, top + 9, 4, 2); c.globalAlpha = 1; } // cold breath
    },
    hound(c, x, y, e, t) { // a starved white dog, ribs showing, jaws open
        const ink = inkFor(e), f = e.dir === "left" ? -1 : 1, s = swing(e, 3), skin = "#e3e0da", rib = "#b9b4ab";
        for (const [a, p] of [[-6, 1], [-3, -1], [3, 1], [6, -1]]) bone(c, ink(rib), x + a * f, y - 9, x + a * f + s * p, y, 1);
        R(c, ink, skin, x - 7, y - 13, 14, 5);
        for (let i = 0; i < 4; i++) R(c, ink, rib, x - 4 + i * 3, y - 12, 1, 3);
        R(c, ink, skin, x + f * 6 - (f < 0 ? 6 : 0), y - 18, 6, 6); // head
        R(c, ink, skin, x + f * 11 - (f < 0 ? 4 : 0), y - 16, 4, 2); R(c, ink, "#3a1f22", x + f * 11 - (f < 0 ? 4 : 0), y - 14, 4, 1); R(c, ink, "#f2ecd8", x + f * 12 - (f < 0 ? 1 : 0), y - 14, 1, 1); R(c, ink, "#f2ecd8", x + f * 14 - (f < 0 ? 1 : 0), y - 14, 1, 1); R(c, ink, skin, x + f * 11 - (f < 0 ? 4 : 0), y - 13, 3, 1); // open jaws
        R(c, ink, EYE, x + f * 8 - (f < 0 ? 1 : 0), y - 16, 1, 1);
        bone(c, ink(rib), x - f * 7, y - 12, x - f * 11, y - 16);
    },

    // ── Legends ───────────────────────────────────────────────────────
    leviathan(c, x, y, e, t) { // a sea serpent rising, jaws open, tentacles round it
        const ink = inkFor(e), reach = e.lunge > 0 ? 16 : 6;
        for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.6; bone(c, ink("#244a66"), x + (i - 1.5) * 8, y - 2, x + (i - 1.5) * 12 + Math.sin(a) * 5, y - 6 - reach * Math.abs(Math.sin(a * 0.5 + i)), 2); }
        for (let i = 0; i < 6; i++) { const sx = Math.round(x + Math.sin(t * 1.5 + i * 0.6) * (5 - i * 0.6)); R(c, ink, i % 2 ? "#1d3d57" : "#244a66", sx - 6 + Math.floor(i / 2), y - 6 - i * 6, 12 - Math.floor(i / 2) * 2, 7); R(c, ink, "#5fd0e6", sx - 1, y - 6 - i * 6, 2, 2); } // neck, glowing spots
        const hx = Math.round(x + Math.sin(t * 1.5 + 3.6) * 2), hy = y - 46;
        R(c, ink, "#244a66", hx - 9, hy, 18, 9); R(c, ink, "#1d3d57", hx - 7, hy - 4, 3, 5); R(c, ink, "#1d3d57", hx + 4, hy - 4, 3, 5); // head, horns
        R(c, ink, "#0a1420", hx - 7, hy + 6, 14, 5); for (let i = 0; i < 6; i++) R(c, ink, "#e8e2d0", hx - 7 + i * 2 + 1, hy + 6 + (i % 2) * 3, 1, 2); // jaws
        R(c, ink, EYE, hx - 6, hy + 2, 3, 2); R(c, ink, EYE, hx + 3, hy + 2, 3, 2);
    },
    kraken(c, x, y, e, t) {
        const ink = inkFor(e), wide = e.lunge > 0 ? 1.8 : 1;
        for (let i = 0; i < 8; i++) {
            const a = i / 8 * Math.PI * 2 + Math.sin(t * 2 + i) * 0.3, ex = Math.round(x + Math.cos(a) * 16 * wide), ey = Math.round(y - 4 + Math.sin(a) * 7 * wide);
            bone(c, ink("#7e2d48"), x, y - 6, ex, ey, 3); R(c, ink, "#e0a0b4", ex - 1, ey - 1, 2, 2); // arm, sucker tip
        }
        c.fillStyle = ink("#9b3b5a"); c.beginPath(); c.ellipse(x, y - 18, 11, 15, 0, 0, 7); c.fill();
        for (const [a, b] of [[-5, -28], [3, -24], [-2, -20]]) R(c, ink, "#c45a7c", x + a, y + b, 3, 2);
        R(c, ink, "#f3e27a", x - 8, y - 14, 5, 4); R(c, ink, "#f3e27a", x + 3, y - 14, 5, 4); // huge eyes
        R(c, ink, EYE, x - 6, y - 13, 1, 3); R(c, ink, EYE, x + 5, y - 13, 1, 3); // slit pupils
    },
    ignis(c, x, y, e, t) { // a burning knight: horned helm, sword, shield
        const ink = inkFor(e);
        person(c, x, y, look(PEOPLE.ignis, ink), { ...walkOpts(e, ink), k: 1.6, flash: false });
        R(c, ink, "#2f2a26", x - 8, y - 42, 3, 6); R(c, ink, "#2f2a26", x + 5, y - 42, 3, 6); // horns
        R(c, ink, "#0b0a0c", x - 5, y - 30, 10, 2); R(c, ink, "#ffb13d", x - 4, y - 30, 2, 1); R(c, ink, "#ffb13d", x + 2, y - 30, 2, 1); // visor
        R(c, ink, "#5a4c40", x - 15, y - 24, 6, 15); R(c, ink, "#c98a14", x - 13, y - 19, 2, 5); // shield
        bone(c, ink("#cfd4d8"), x + 10, y - 16, x + 18, y - 34, 2); R(c, ink, "#c98a14", x + 8, y - 17, 5, 2); // sword
        for (let i = 0; i < 5; i++) R(c, ink, i % 2 ? "#ffc247" : "#ff7a2a", x - 6 + i * 3, y - 46 - Math.round(Math.abs(Math.sin(t * 9 + i)) * 5), 2, 5); // flames
    },
    monstrosity(c, x, y, e, t) {
        const ink = inkFor(e), s = Math.sin(e.walk * 3) * 2, up = e.lunge > 0 ? -5 : 0, glow = Math.floor(t * 4) % 2 ? "#ff7a2a" : "#ffb13d";
        R(c, ink, "#2c2830", x - 10 + s, y - 10, 7, 10); R(c, ink, "#2c2830", x + 3 - s, y - 10, 7, 10);
        R(c, ink, "#3b3540", x - 14, y - 36, 28, 27);
        R(c, ink, "#3b3540", x - 22, y - 34 + up, 8, 20); R(c, ink, "#3b3540", x + 14, y - 34 + up, 8, 20);
        R(c, ink, "#26222a", x - 22, y - 16 + up, 8, 5); R(c, ink, "#26222a", x + 14, y - 16 + up, 8, 5); // fists
        for (const [a, b, w, h] of [[-9, -30, 2, 11], [-2, -24, 10, 2], [6, -33, 2, 9], [-11, -16, 7, 2], [-20, -28 + up, 4, 1], [16, -26 + up, 4, 1]]) R(c, ink, glow, x + a, y + b, w, h);
        R(c, ink, "#4a4350", x - 7, y - 45, 14, 10); R(c, ink, "#26222a", x - 9, y - 47, 3, 5); R(c, ink, "#26222a", x + 6, y - 47, 3, 5);
        R(c, ink, EYE, x - 5, y - 41, 3, 2); R(c, ink, EYE, x + 2, y - 41, 3, 2); R(c, ink, glow, x - 4, y - 37, 8, 1);
    },
    tremorzilla(c, x, y, e, t) {
        const ink = inkFor(e), f = e.dir === "left" ? -1 : 1, s = Math.sin(e.walk * 3) * 2, glow = Math.floor(t * 3) % 2 ? "#b4ff6a" : "#7fe04a";
        R(c, ink, "#2f6e2c", x - 8 + s, y - 11, 7, 11); R(c, ink, "#2f6e2c", x + 2 - s, y - 11, 7, 11);
        bone(c, ink("#3f8f3a"), x - f * 8, y - 14, x - f * 24, y - 3, 5);
        R(c, ink, "#3f8f3a", x - 12, y - 36, 24, 27); R(c, ink, "#5aa94e", x - 7, y - 30, 12, 18); // body, belly
        R(c, ink, "#3f8f3a", x + f * 10 - (f < 0 ? 4 : 0), y - 30, 4, 7); // little arm
        R(c, ink, "#3f8f3a", x + f * 5 - 9, y - 49, 18, 14); R(c, ink, "#3f8f3a", x + f * 13 - (f < 0 ? 8 : 0), y - 44, 8, 7); // head, snout
        R(c, ink, "#122e10", x + f * 13 - (f < 0 ? 8 : 0), y - 39, 8, 2); for (let i = 0; i < 4; i++) R(c, ink, "#f4f0e0", x + f * (13 + i * 2) - (f < 0 ? 1 : 0), y - 39, 1, 1); // mouth, teeth
        R(c, ink, EYE, x + f * 8 - (f < 0 ? 2 : 0), y - 46, 3, 2);
        for (let i = 0; i < 6; i++) R(c, ink, glow, x - f * (4 + i * 3) - 1, y - 52 + i * 7, 4, 5); // glowing back spikes
    },
    warden(c, x, y, e, t) { // dark and eyeless; its chest and the horns on its head glow
        const ink = inkFor(e), pulse = Math.floor(t * 4) % 2 ? "#5ff0e6" : "#2fbfb6";
        person(c, x, y, look(PEOPLE.warden, ink), { ...walkOpts(e, ink), k: 1.7, flash: false });
        R(c, ink, "#0a2a31", x - 7, y - 40, 14, 4); // face shadow: no eyes
        R(c, ink, pulse, x - 4, y - 28, 8, 6); R(c, ink, "#bafff9", x - 2, y - 27, 3, 3); // soul in the chest
        for (const f of [-1, 1]) { R(c, ink, "#0d2f37", x + f * 7 - (f < 0 ? 4 : 0), y - 46, 4, 8); R(c, ink, pulse, x + f * 8 - (f < 0 ? 2 : 0), y - 45, 2, 5); } // glowing horns
    },
    wither(c, x, y, e, t) {
        const ink = inkFor(e), Y = Math.round(y - 20 + Math.sin(t * 2 + e.id) * 2);
        c.fillStyle = "rgba(15,25,15,.28)"; c.beginPath(); c.ellipse(x, y, 10, 4, 0, 0, 7); c.fill();
        c.globalAlpha = 0.35; for (let i = 0; i < 3; i++) R(c, ink, "#2a2a2e", x - 4 + Math.round(Math.sin(t * 3 + i * 2) * 6), Y + 8 + i * 3, 4, 3); c.globalAlpha = 1; // smoke
        R(c, ink, "#2a2a2e", x - 2, Y - 10, 4, 18);
        for (let i = 0; i < 3; i++) R(c, ink, "#3a3a40", x - 8, Y - 8 + i * 4, 16, 2);
        for (const [a, b, s] of [[-13, -18, 7], [-5, -24, 10], [7, -18, 7]]) {
            R(c, ink, "#1f1f23", x + a, Y + b, s, s); R(c, ink, "#2c2c31", x + a, Y + b, s, 2);
            R(c, ink, EYE, x + a + 1, Y + b + 2, 2, 2); R(c, ink, EYE, x + a + s - 3, Y + b + 2, 2, 2); R(c, ink, "#0b0b0d", x + a + 2, Y + b + s - 2, s - 4, 1);
        }
    },
    dragon(c, x, y, e, t) {
        const ink = inkFor(e), Y = Math.round(y - 26 + Math.sin(t * 2 + e.id) * 3), flap = Math.sin(t * 5 + e.id) * 9, f = e.dir === "left" ? -1 : 1;
        c.fillStyle = "rgba(15,25,15,.28)"; c.beginPath(); c.ellipse(x, y, 18, 5, 0, 0, 7); c.fill();
        for (const s of [-1, 1]) {
            c.fillStyle = ink("#2b2633"); c.beginPath(); c.moveTo(x + s * 4, Y - 4); c.lineTo(x + s * 30, Y - 14 - flap); c.lineTo(x + s * 24, Y + 6); c.closePath(); c.fill();
            bone(c, ink("#4b4358"), x + s * 4, Y - 4, x + s * 30, Y - 14 - flap, 1); // wing bone
        }
        R(c, ink, "#1d1a24", x - 10, Y - 6, 20, 10);
        for (let i = 0; i < 4; i++) R(c, ink, "#3a3445", x - 7 + i * 4, Y - 8, 2, 2); // back spikes
        bone(c, ink("#1d1a24"), x - f * 9, Y, x - f * 22, Y + 7, 3);
        R(c, ink, "#1d1a24", x + f * 9 - (f < 0 ? 11 : 0), Y - 12, 11, 8); R(c, ink, "#2b2633", x + f * 12 - (f < 0 ? 3 : 0), Y - 15, 3, 3); // head, horn
        R(c, ink, "#b45cff", x + f * 14 - (f < 0 ? 3 : 0), Y - 10, 3, 2); // purple eye
        R(c, ink, "#0b0a0e", x + f * 15 - (f < 0 ? 5 : 0), Y - 6, 5, 1);
    },
};

export const MONSTER_TOP = {
    herobrine: 26, verity: 44, stalker: 48, boiled: 42, obsessed: 30, knocker: 38, angel: 32, script: 26, error: 28, eyes: 24, jacky: 32, frost: 42,
    rake: 22, bunny: 44, hound: 18, falsity: 22, slenderman: 54, sirenhead: 66, leviathan: 50, kraken: 34, ignis: 50, monstrosity: 48, tremorzilla: 54, warden: 48, wither: 46, dragon: 44,
};

/** Monsters are drawn bigger than everyone else; bad ones stand in a dark-red shadow. */
const LEGENDS = new Set(["leviathan", "kraken", "ignis", "monstrosity", "tremorzilla", "warden", "wither", "dragon", "sirenhead"]);
for (const [key, draw] of Object.entries(MONSTER_SHAPES)) {
    const k = LEGENDS.has(key) ? 1.3 : 1.5;
    MONSTER_TOP[key] = Math.round(MONSTER_TOP[key] * k);
    MONSTER_SHAPES[key] = (c, x, y, e, t) => {
        if (e.icon) return draw(c, x, y, e, t); // panel icons are sized by the panel
        if (e.flash <= 0) { // bad ones stand in a dark-red shadow, good ones in a faint blue glow
            const r = 15 * k, g = c.createRadialGradient(x, y, 0, x, y, r), a = 0.5 + 0.1 * Math.sin(t * 3 + e.id);
            if (e.team === "good") { g.addColorStop(0, `rgba(90,200,255,${a * 0.55})`); g.addColorStop(1, "rgba(90,200,255,0)"); }
            else { g.addColorStop(0, `rgba(70,0,8,${a})`); g.addColorStop(1, "rgba(30,0,4,0)"); }
            c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.45, 0, 0, 7); c.fill();
        }
        c.save(); c.translate(x, y); c.scale(k, k); draw(c, 0, 0, e, t); c.restore();
    };
}
