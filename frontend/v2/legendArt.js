/**
 * legendArt.js — pictures of the legendary monsters (legends.js). Each one is
 * built from one of six bodies (dragon, beast, bird, serpent, kraken, golem),
 * coloured and dressed in its own way (a crown, a mane, a horn, a helmet,
 * crystal shards, orbiting stars, flames, rainbow scales), and always wrapped
 * in a glowing aura with sparkles, so it looks like nothing else in the game.
 * Drawn in blocks of 2 pixels, feet at (x, y), facing its way.
 */
import { LEGEND } from "./legends.js";

const U = 2; // one block of the picture, in pixels

/** A block at (dx, dy) blocks from the feet (dy up is negative), mirrored when facing left. */
const blk = (c, x, y, f) => (col, dx, dy, w, h) => { c.fillStyle = col; c.fillRect(f > 0 ? x + dx * U : x - (dx + w) * U, y + dy * U, w * U, h * U); };

function aura(c, x, y, L, t, h) {
    const glow = c.createRadialGradient(x, y - h * 0.45, 2, x, y - h * 0.45, h * 0.85);
    glow.addColorStop(0, hexA(L.ink[3], 0.45)); glow.addColorStop(1, hexA(L.ink[3], 0));
    c.fillStyle = glow; c.beginPath(); c.arc(x, y - h * 0.45, h * 0.85, 0, 7); c.fill();
    c.strokeStyle = hexA(L.ink[3], 0.7); c.lineWidth = 1;
    c.beginPath(); c.ellipse(x, y, 14 + Math.sin(t * 3) * 2, 5, 0, 0, 7); c.stroke(); // a ring of light on the ground
}
function sparkles(c, x, y, L, t, h) {
    for (let i = 0; i < 7; i++) {
        const a = t * 1.6 + i * 0.9, r = 16 + (i % 3) * 5, px = x + Math.cos(a) * r, py = y - h * 0.5 + Math.sin(a) * r * 0.55;
        const on = (Math.sin(t * 6 + i * 2.3) + 1) / 2;
        c.globalAlpha = 0.4 + on * 0.6;
        c.fillStyle = i % 2 ? L.ink[2] : L.ink[3];
        c.fillRect(Math.round(px), Math.round(py) - 1, 1, 3); c.fillRect(Math.round(px) - 1, Math.round(py), 3, 1);
    }
    c.globalAlpha = 1;
}
function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
const RAINBOW = ["#ff4a4a", "#ff9a3c", "#ffe14a", "#5cdc5c", "#4aa8ff", "#8a5cff", "#ff5ca8"];

// ── The six bodies ─────────────────────────────────────────────────────
// Each returns how tall it is, in pixels.

function beast(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink, s = Math.round(Math.sin((e.walk ?? 0) * 6) * 1.2) * (Math.hypot(e.vx, e.vy) > 0.15 ? 1 : 0);
    if (L.flies) { const up = Math.round(Math.sin(t * 9)); P(light, -4, -19 - up, 7, 3); P(glow, -5, -21 - up * 2, 5, 2); } // little wings
    for (const [dx, k] of [[-7, 1], [-4, -1], [4, -1], [7, 1]]) P(dark, dx + s * k, -6, 2, 6);
    P(main, -8, -13, 16, 7);
    P(light, -6, -8, 12, 2); // belly
    P(dark, -11, -13, 3, 2); P(L.mane ? dark : light, -13, -12, 2, 2); // tail
    if (L.mane) P(dark, 4, -21, 9, 10);
    P(main, 6, -18, 7, 6);
    P(light, 12, -15, 3, 3); // snout
    P(glow, 10, -17, 1, 1); // a glowing eye
    if (L.horn) { P(light, 11, -23, 1, 5); P(glow, 11, -24, 1, 1); for (let i = 0; i < 4; i++) P(RAINBOW[(i + Math.floor(t * 4)) % 7], 4 - i, -19 + i, 2, 2); } // a mane of rainbow
    if (L.helmet) { P(light, 6, -19, 7, 2); P(dark, 9, -17, 4, 1); P("#d33", 8, -23, 2, 4); }
    if (L.crown) { P(glow, 6, -22, 6, 2); for (const dx of [6, 8, 10]) P(glow, dx, -24, 1, 2); P("#ff4a4a", 8, -22, 1, 1); }
    return 48;
}

function dragon(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink, flap = Math.sin(t * 7), s = Math.round(Math.sin((e.walk ?? 0) * 6) * 1.2);
    for (let i = 0; i < 9; i++) P(i % 2 ? light : main, -4 - Math.round(flap * i * 0.4), -15 - i, 13 - i, 1); // a wing, beating
    for (let i = 0; i < 6; i++) P(dark, -12 - i * 2, -12 + i, 3, 2); // a long tail
    for (let i = 0; i < 6; i++) P(glow, -12 - i * 2, -13 + i, 1, 1); // spikes along it
    for (const [dx, k] of [[-7, 1], [-4, -1], [4, -1], [7, 1]]) P(dark, dx + s * k, -6, 2, 6);
    P(main, -9, -14, 18, 8);
    P(light, -6, -8, 12, 2);
    for (const [dx, dy] of [[-6, -13], [-1, -12], [4, -13], [-3, -10]]) P(light, dx, dy, 2, 1); // crystal facets
    P(main, 6, -22, 4, 9); // neck
    P(main, 8, -26, 8, 5); // head
    P(dark, 13, -22, 4, 2); // jaw
    P(glow, 12, -25, 1, 1);
    P(light, 8, -29, 1, 3); P(light, 11, -29, 1, 3); // horns
    if (Math.sin(t * 2) > 0.6) for (let i = 0; i < 4; i++) P(i % 2 ? glow : light, 17 + i * 2, -24 + (i % 2), 2, 2); // icy breath
    return 58;
}

function bird(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink, flap = Math.sin(t * 8);
    if (L.flame) for (let i = 0; i < 6; i++) { const k = (t * 3 + i / 6) % 1; P(i % 2 ? glow : light, -10 - Math.round(k * 8), -14 + Math.round(Math.sin(t * 9 + i) * 2), 2, 2); } // a trail of fire
    P(dark, -11, -16, 5, 2); P(main, -12, -14, 5, 2); P(light, -11, -12, 4, 1); // tail feathers
    if (L.griffin) { P(dark, -3, -8, 2, 8); P(dark, 1, -8, 2, 8); } else { P(glow, -2, -6, 1, 6); P(glow, 2, -6, 1, 6); }
    P(main, -5, -16, 10, 8);
    P(light, -3, -11, 6, 2);
    const up = Math.round(flap * 6);
    for (let i = 0; i < 6; i++) P(i % 2 ? light : main, -4 + i, -17 - Math.max(0, up) - i, 9 - i, 1); // the wing: up, then down
    if (up < 0) for (let i = 0; i < 4; i++) P(dark, -3 + i, -14 + i, 8 - i, 1);
    P(main, 4, -21, 5, 5);
    P(glow, 9, -19, 3, 2); // beak
    P("#111", 7, -20, 1, 1);
    if (L.flame || L.griffin) { P(glow, 5, -23, 1, 2); P(light, 7, -24, 1, 3); } // a crest
    return 50;
}

function serpent(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink, lift = L.flies ? -6 : 0;
    for (let i = 0; i < 11; i++) {
        const dx = -13 + Math.round(i * 2.2), dy = -4 + lift - Math.round(Math.sin(t * 4 + i * 0.7) * 2), w = i < 3 ? 2 + i : 4;
        P(L.rainbow ? RAINBOW[(i + Math.floor(t * 6)) % 7] : i % 2 ? main : dark, dx, dy - w, 3, w);
        P(light, dx, dy - 1, 3, 1);
    }
    const n = L.heads ?? 1;
    for (let k = 0; k < n; k++) {
        const hx = 10 + (k - (n - 1) / 2) * 5, hy = -19 + lift - (k === Math.floor(n / 2) ? 3 : 0) + Math.round(Math.sin(t * 3 + k * 2) * 1.5);
        for (let j = 0; j < 6; j++) P(L.rainbow ? RAINBOW[(j + Math.floor(t * 6)) % 7] : main, Math.round(11 + (hx - 11) * j / 6), Math.round(-6 + lift + (hy + 3 - (-6 + lift)) * j / 6), 3, 3);
        P(main, hx, hy, 6, 4);
        P(glow, hx + 3, hy + 1, 1, 1);
        P("#fff", hx + 5, hy + 4, 1, 1); // a fang
        if (Math.sin(t * 5 + k) > 0.7) P("#ff4a8a", hx + 6, hy + 3, 2, 1); // a flicking tongue
    }
    return 50 - lift * 2;
}

function kraken(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { // tentacles, waving
        const dx = -9 + j * 3 + Math.round(Math.sin(t * 3 + j + i * 0.6) * (i * 0.6)), dy = -12 + i * 2;
        P(i === 5 ? light : j % 2 ? main : dark, dx, dy, 2, 2);
    }
    P(main, -6, -26, 12, 12); P(main, -8, -23, 16, 8); P(dark, -8, -16, 16, 3);
    P(light, -4, -25, 3, 2); // shine
    const blink = Math.sin(t * 1.3) > 0.95 ? 0 : 1;
    P("#fff", -5, -20, 4, 3 * blink); P("#fff", 2, -20, 4, 3 * blink);
    P(glow, -4, -19, 2, 2 * blink); P(glow, 3, -19, 2, 2 * blink);
    return 54;
}

function golem(P, L, ink, e, t) {
    const [main, dark, light, glow] = ink, s = Math.round(Math.sin((e.walk ?? 0) * 5) * 1.5) * (Math.hypot(e.vx, e.vy) > 0.15 ? 1 : 0);
    P(dark, -6, -8 - Math.max(0, s), 4, 8); P(dark, 2, -8 - Math.max(0, -s), 4, 8);
    P(main, -8, -22, 16, 14);
    P(dark, -8, -10, 16, 2);
    P(main, -12, -21 + s, 4, 12); P(main, 8, -21 - s, 4, 12); // arms, swinging
    P(dark, -12, -10 + s, 4, 2); P(dark, 8, -10 - s, 4, 2); // fists
    P(main, -4, -29, 8, 7);
    P(glow, -2, -27, 1, 2); P(glow, 2, -27, 1, 2); // glowing eyes
    P(glow, -3, -16, 6, 3); // a glowing heart
    if (L.shards) for (const [dx, h] of [[-9, 4], [-7, 6], [6, 6], [8, 4]]) { P(light, dx, -22 - h, 2, h); P(glow, dx, -22 - h, 1, 1); }
    if (L.crown) { P("#ffd23d", -4, -31, 8, 2); for (const dx of [-4, -1, 2]) P("#ffd23d", dx, -33, 2, 2); P("#ff4a4a", -1, -31, 2, 1); }
    if (L.stars) for (const [dx, dy] of [[-6, -20], [3, -19], [-1, -13], [5, -12], [-5, -14], [1, -25]]) if (Math.sin(t * 4 + dx * dy) > -0.3) P(light, dx, dy, 1, 1); // stars inside
    return 66;
}

const BODIES = { beast, dragon, bird, serpent, kraken, golem };

/** Draw a legendary monster at (x, y), its feet. */
export function drawLegend(c, x, y, e, t = 0) {
    const L = LEGEND[e.legend] ?? Object.values(LEGEND)[0], f = e.dir === "left" ? -1 : 1;
    const ink = e.flash > 0 ? ["#fff", "#fff", "#fff", "#fff"] : L.ink;
    const hover = L.flies && L.body !== "serpent" ? Math.round(Math.sin(t * 3) * 2) - 4 : 0;
    const h = { beast: 48, dragon: 58, bird: 50, serpent: 50, kraken: 54, golem: 66 }[L.body];
    if (e.born > 0) c.globalAlpha = Math.max(0.2, 1 - e.born);
    aura(c, x, y, L, t, h);
    BODIES[L.body](blk(c, x, y + hover, f), L, ink, e, t);
    sparkles(c, x, y, L, t, h);
    c.globalAlpha = 1;
    e.top = h - hover;
}

export const LEGEND_SHAPES = { legend: drawLegend };
