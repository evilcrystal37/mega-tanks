/**
 * mutantArt.js — pictures of the mixed monsters from the Monster Mixer.
 *
 * Each one is a whole creature drawn with smooth shapes, never pieces cut
 * from its parts. Its look (engine.js mutantLook) gives it a mood, a body and
 * features; its colours are taken from the parts that went in and tuned to
 * the mood:
 *   cute   — pastel, round, big shiny eyes that blink, blushing cheeks;
 *   shiny  — polished gold, silver or a cut jewel, star eyes, glints;
 *   candy  — striped, sprinkled or a lollipop swirl, hearts for eyes;
 *   silly  — loud colours, patches or spots, googly eyes, laughing;
 *   slimy  — wet see-through goo with bubbles rising in it, dripping;
 *   starry — the night sky inside it, stars going round;
 *   robot  — metal plates and rivets, a visor, a speaking grille, steam;
 *   spooky — like a carved pumpkin: fire behind its eyes and grin, bats;
 *   creepy — pale, too many eyes or one huge one, a grin far too wide, a twitch;
 *   scary  — dark, glowing slit eyes, fangs and drool, horns and spikes;
 *   tall   — very tall and thin, an object for a head, swaying slowly;
 *   weird  — pale, big black eyes, built in a horror form (below);
 *   random — a bit of everything, every colour by chance.
 * Bodies: blob, beast, biped, crawler, serpent, floater, winged, stalker,
 * fish, shell, hopper, centipede, golem, and box (an object come to life).
 * Some are built in a horror form instead (look.form, FORM_DRAW): a thing on
 * spider legs, a skull on a snake neck, a beast on stilts, a huge face on a
 * crawler, a body that is a mouth, a worm of fangs, a hulk with a belly mouth,
 * a ribbed thin figure. The horror kit (maw, glowEye, voidEye, spiderLeg,
 * tube, tendrils, ribs, crest) draws their parts.
 * On top go the features its parts passed on (genes.js): patterns, ears,
 * horns, noses, tails, feet, wings, things in its hands, things round it.
 * Drawn in its own units (about 28 tall at size 1, feet at 0, up is minus),
 * scaled by its size and mirrored to face its way.
 */
import { BLOCKS } from "./blocks.js";
import { drawCreature, drawZombie, canvas } from "./art.js";


// ── Colours ────────────────────────────────────────────────────────────

function toHsl(hex) {
    const n = parseInt(hex.slice(1, 7), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
}
const hsl = (h, s, l, a = 1) => `hsla(${Math.round((h + 360) % 360)},${Math.round(s * 100)}%,${Math.round(l * 100)}%,${a})`;

const sampled = new Map();
/** The main colour of a part: the most common lively colour of its picture, or a block's own colour. */
function partColor(p) {
    const key = `${p.kind}:${p.type}`;
    if (sampled.has(key)) return sampled.get(key);
    let color = "#8a7a6a";
    if (p.kind === "block") color = BLOCKS[p.type]?.color ?? color;
    else {
        try {
            const [cv, c] = canvas(64, 72);
            const e = { type: p.type, kind: p.kind, team: p.team, icon: true, id: 1, dir: "down", walk: 0, vx: 0, vy: 0, z: 0, flash: 0, t: 1, phase: "", lunge: 0, orb: false };
            if (p.kind === "zombie") drawZombie(c, 32, 70, e); else drawCreature(c, 32, 70, e, 0);
            const px = c.getImageData(0, 0, 64, 72).data, count = new Map();
            for (let i = 0; i < px.length; i += 4) {
                if (px[i + 3] < 200) continue;
                const hex = "#" + [px[i], px[i + 1], px[i + 2]].map(v => (v & 0xf0).toString(16).padStart(2, "0")).join("");
                const [, s, l] = toHsl(hex);
                if (l < 0.12 || l > 0.94) continue;
                count.set(hex, (count.get(hex) ?? 0) + 1 + s * 2); // lively colours count more
            }
            let best = 0;
            for (const [hex, n] of count) if (n > best) { best = n; color = hex; }
            void cv;
        } catch { /* a part that cannot be drawn keeps the plain colour */ }
    }
    sampled.set(key, color);
    return color;
}

const MATERIAL_INK = { wood: "#7a5230", fire: "#3a1206", ice: "#bfeaff", stone: "#8a8f96", tnt: "#d8312a", water: "#3a7bd5", gold: "#f2c230", sweet: "#ff9fd0" };
const GLOWS = ["#ff2a1a", "#ffb300", "#7cff3a", "#c35cff", "#3ad8ff"];

/** The colours of one mixed monster. */
/** A tall one's colour: [hue, saturation, lightness]. "shadow" is the old dark grey. */
const TALL_TONE = { pale: [40, 0.1, 0.78], rust: [18, 0.45, 0.32], moss: [95, 0.28, 0.28], ink: [225, 0.35, 0.24], bark: [30, 0.3, 0.3], violet: [275, 0.3, 0.28], crimson: [355, 0.45, 0.26] };
function paletteOf(e) {
    const L = e.look, cols = e.parts.map(partColor), [h1, s1] = toHsl(cols[0]), [h2] = toHsl(cols[1] ?? cols[0]);
    let h = h1 + L.hue;
    if (L.material) { const [mh] = toHsl(MATERIAL_INK[L.material]); h = mh + L.hue * 0.3; }
    const glow = GLOWS[L.seed % GLOWS.length];
    switch (L.mood) {
        case "cute": return { body: hsl(h, 0.6, 0.72), dark: hsl(h, 0.45, 0.5), light: hsl(h, 0.75, 0.86), belly: hsl(h2, 0.7, 0.88), accent: hsl(h2 + 40, 0.75, 0.7), eye: "#1a1020", glow: "#ffffff", mouth: "#5a1a2a", spot: hsl(h2, 0.35, 0.32), second: hsl(h2, 0.6, 0.7) };
        case "shiny": { // gold, silver, copper or a jewel
            const [a, b2, l] = [[45, 0.95, 0.54], [215, 0.12, 0.74], [20, 0.75, 0.58], [350, 0.85, 0.5], [150, 0.8, 0.42], [212, 0.9, 0.55], [280, 0.75, 0.6], [185, 0.55, 0.78], [325, 0.8, 0.7]][L.seed % 9];
            return { body: hsl(a, b2, l), dark: hsl(a, b2, l * 0.55), light: hsl(a, b2, Math.min(0.95, l + 0.25)), belly: hsl(a, b2 * 0.8, Math.min(0.92, l + 0.18)), accent: hsl(a + 180, 0.8, 0.6), eye: "#1a1020", glow: "#fffbe0", mouth: "#4a1a2a", spot: hsl(a, b2, l * 0.45), second: hsl(a + 30, b2, l) };
        }
        case "candy": { const a = [335, 190, 50, 150, 275, 20][L.seed % 6]; return { body: hsl(a, 0.9, 0.76), dark: hsl(a, 0.7, 0.55), light: hsl(a, 1, 0.9), belly: "#fff6ee", accent: hsl(a + 150, 0.85, 0.65), eye: "#3a1030", glow: "#ffffff", mouth: "#8a1a4a", spot: hsl(a + 180, 0.8, 0.7), second: hsl(a + 25, 0.95, 0.6) }; }
        case "silly": { const a = (L.seed * 47) % 360; return { body: hsl(a, 0.85, 0.6), dark: hsl(a + 200, 0.75, 0.45), light: hsl(a + 60, 0.95, 0.72), belly: hsl(a + 120, 0.8, 0.8), accent: hsl(a + 240, 0.9, 0.6), eye: "#101018", glow: "#ffffff", mouth: "#5a1020", spot: hsl(a + 160, 0.85, 0.5), second: hsl(a + 300, 0.85, 0.62) }; }
        case "slimy": { const a = [105, 75, 165, 195, 290, 330][L.seed % 6]; return { body: hsl(a, 0.8, 0.5), dark: hsl(a, 0.8, 0.3), light: hsl(a, 0.95, 0.75), belly: hsl(a, 0.85, 0.68), accent: hsl(a + 60, 0.9, 0.6), eye: "#0c1a0c", glow: hsl(a, 1, 0.7), mouth: hsl(a, 0.8, 0.14), spot: hsl(a, 0.7, 0.33), second: hsl(a + 40, 0.8, 0.5) }; }
        case "starry": { const a = [245, 265, 225, 290][L.seed % 4]; return { body: hsl(a, 0.65, 0.2), dark: hsl(a, 0.7, 0.1), light: hsl(a + 20, 0.8, 0.55), belly: hsl(a + 30, 0.6, 0.3), accent: "#ffe14a", eye: "#ffffff", glow: "#bfe6ff", mouth: "#e8f4ff", spot: hsl(a + 60, 0.8, 0.5), second: hsl(a + 50, 0.8, 0.45) }; }
        case "robot": { const [a, b2, l] = [[210, 0.12, 0.62], [28, 0.55, 0.45], [0, 0.65, 0.5], [205, 0.6, 0.5], [48, 0.85, 0.52], [150, 0.3, 0.48]][L.seed % 6]; return { body: hsl(a, b2, l), dark: "#3a4048", light: "#d8dee6", belly: hsl(a, b2 * 0.5, 0.78), accent: glow, eye: glow, glow, mouth: "#15181c", spot: "#2a2e34", second: hsl(a + 180, 0.4, 0.45) }; }
        case "spooky": { const [a, b2, l] = [[270, 0.45, 0.42], [120, 0.3, 0.45], [25, 0.85, 0.5], [200, 0.25, 0.78], [300, 0.4, 0.35], [235, 0.35, 0.3]][L.seed % 6], fire = ["#ffb02e", "#8cff5a", "#ff7a2a", "#c98cff"][L.seed % 4]; return { body: hsl(a, b2, l), dark: hsl(a, b2, l * 0.45), light: hsl(a, b2, Math.min(0.92, l + 0.25)), belly: hsl(a, b2 * 0.7, Math.min(0.85, l + 0.12)), accent: fire, eye: fire, glow: fire, mouth: "#0a0510", spot: hsl(a, b2, l * 0.35), second: hsl(a + 40, b2, l) }; }
        case "random": { const r = i => rand(L.seed, i + 200), any = i => hsl(r(i) * 360, 0.35 + r(i + 1) * 0.6, 0.3 + r(i + 2) * 0.5); return { body: any(0), dark: any(3), light: any(6), belly: any(9), accent: any(12), eye: "#0b0b10", glow, mouth: "#2a0a14", spot: any(15), second: any(18) }; }
        case "weird": { // pale or ash or a washed-out colour of its parts, black eyes, a black grin
            const [l, sat] = [[0.9, 0.05], [0.62, 0.05], [0.72, 0.28]][L.seed % 3];
            return { body: hsl(h, sat, l), dark: hsl(h, sat, l * 0.6), light: hsl(h, sat, Math.min(0.98, l + 0.08)), belly: hsl(h2, sat, l * 0.9), accent: hsl(h2, 0.45, 0.5), eye: "#050405", glow: "#ffffff", mouth: "#0a0505", spot: hsl(h2, 0.2, 0.32), second: hsl(h2, 0.25, 0.6) };
        }
        case "creepy": return { body: hsl(h, 0.12 + s1 * 0.08, 0.8), dark: hsl(h, 0.1, 0.36), light: hsl(h, 0.15, 0.92), belly: hsl(h2, 0.18, 0.7), accent: hsl(h2, 0.3, 0.45), eye: "#0b0b0b", glow: "#f4f1e8", mouth: "#1a0b0b", spot: hsl(h, 0.12, 0.22), second: hsl(h2, 0.2, 0.62) };
        case "scary": return { body: hsl(h, 0.45, 0.25), dark: hsl(h, 0.4, 0.12), light: hsl(h, 0.4, 0.4), belly: hsl(h2, 0.35, 0.33), accent: glow, eye: glow, glow, mouth: "#120404", spot: hsl(h2, 0.35, 0.5), second: hsl(h2, 0.5, 0.35) };
        default: { // tall: dark grey, or one of several dim, dusty tones
            const tone = TALL_TONE[L.tall?.tone];
            if (!tone) return { body: hsl(h, 0.07, 0.22), dark: "#0d0c0c", light: hsl(h, 0.08, 0.4), belly: hsl(h, 0.06, 0.3), accent: hsl(h2, 0.1, 0.5), eye: "#f4f1e8", glow: "#fff6d0", mouth: "#050404", spot: "#050505", second: hsl(h2, 0.1, 0.35) };
            const [th, ts, tl] = tone, k = th + L.hue * 0.3;
            return { body: hsl(k, ts, tl), dark: hsl(k, ts * 0.9, tl * 0.5), light: hsl(k, ts * 0.8, Math.min(0.95, tl + 0.18)), belly: hsl(k, ts, tl * 0.85), accent: hsl(h2, 0.35, 0.5), eye: tl > 0.5 ? "#0b0b0b" : "#f4f1e8", glow: tl > 0.5 ? "#2a1a1a" : glow, mouth: "#050404", spot: hsl(k, ts, tl * 0.4), second: hsl(h2, 0.2, 0.4) };
        }
    }
}
const WHITE = { body: "#fff", dark: "#fff", light: "#fff", belly: "#fff", accent: "#fff", eye: "#fff", glow: "#fff", mouth: "#fff", spot: "#fff", second: "#fff", white: true };
/** A fixed colour (a pink snout, a gold crown) that still goes white in the hit flash. */
const ink = (P, col) => P.white ? "#fff" : col;

// ── Drawing helpers (in the monster's own units) ───────────────────────

const ell = (c, x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); c.fill(); };
function limb(c, pts, w, col) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
}
function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
const rand = (seed, k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Light (glows, a lamp's beam) is drawn after the outline, straight on the map, so it never gets a dark edge. */
let later = [];
const afterwards = (c, fn) => later.push({ m: c.getTransform(), a: c.globalAlpha, fn });
function glowDot(c, x, y, r, col) {
    afterwards(c, cc => {
        const g = cc.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
        cc.fillStyle = g; cc.globalAlpha *= 0.6; cc.beginPath(); cc.arc(x, y, r * 3, 0, 7); cc.fill();
    });
}
// ── Skins ──────────────────────────────────────────────────────────────
// What each kind of monster is made of, painted on every round part of its body (look.skin).

/** The skin of the monster being drawn: { paint, t, seed, P }, or null. */
let skin = null;
const CANDY = ["#ff5c8a", "#5cc8ff", "#ffe14a", "#7cff6b", "#c35cff", "#ff9a3a"];
const SKINS = {
    /** Polished metal: bright and dark bands, and a glint that runs across. */
    metal(c, x, y, rx, ry, { t, seed }) {
        const g = c.createLinearGradient(x - rx * 0.7, y - ry, x + rx * 0.5, y + ry);
        for (const [k, col] of [[0, "rgba(255,255,255,.6)"], [0.2, "rgba(255,255,255,0)"], [0.34, "rgba(255,255,255,.75)"], [0.43, "rgba(255,255,255,.05)"], [0.72, "rgba(0,0,0,.42)"], [0.86, "rgba(0,0,0,.1)"], [1, "rgba(255,255,255,.4)"]]) g.addColorStop(k, col);
        c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
        const k = (t * 0.6 + rand(seed, 1)) % 2;
        if (k < 1) limb(c, [x - rx * 1.6 + k * rx * 3.2, y - ry, x - rx * 2.1 + k * rx * 3.2, y + ry], rx * 0.22, "rgba(255,255,255,.75)");
    },
    /** A cut jewel: flat faces, each catching the light its own way. */
    gem(c, x, y, rx, ry, { t, seed }) {
        const n = 8, at = (i, k) => { const a = i / n * Math.PI * 2 + 0.3; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; };
        for (let i = 0; i < n; i++) {
            const [ax, ay] = at(i, 1.15), [bx, by] = at(i + 1, 1.15), [dx, dy] = at(i, 0.5), [ex, ey] = at(i + 1, 0.5), l = Math.sin(i * 2.3 + seed + t * 0.9);
            poly(c, [ax, ay, bx, by, ex, ey, dx, dy], l > 0 ? `rgba(255,255,255,${0.1 + l * 0.5})` : `rgba(0,0,0,${0.08 - l * 0.28})`);
        }
        c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...at(i, 0.5)); c.fill();
    },
    /** The night sky inside it: clouds of colour and stars that twinkle. */
    stars(c, x, y, rx, ry, { t, seed }) {
        for (const [k, col] of [[0, "rgba(255,70,200,.55)"], [1, "rgba(60,150,255,.6)"], [2, "rgba(130,60,255,.55)"]]) {
            const gx = x + Math.cos(t * 0.3 + k * 2.1 + seed) * rx * 0.55, gy = y + Math.sin(t * 0.25 + k * 2.1 + seed) * ry * 0.55, g = c.createRadialGradient(gx, gy, 0, gx, gy, rx * 0.8);
            g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
        }
        for (let i = 0; i < 16; i++) {
            const sx = x - rx + rand(seed, i) * rx * 2, sy = y - ry + rand(seed, i + 30) * ry * 2, b = 0.5 + Math.sin(t * 3 + i * 1.7) * 0.5, r = rx * (0.02 + rand(seed, i + 60) * 0.035);
            ell(c, sx, sy, r, r, `rgba(255,255,255,${0.35 + b * 0.65})`);
            if (i % 5 === 0) { const q = r * 3.5 * b; limb(c, [sx - q, sy, sx + q, sy], r * 0.7, "rgba(255,255,255,.8)"); limb(c, [sx, sy - q, sx, sy + q], r * 0.7, "rgba(255,255,255,.8)"); }
        }
    },
    /** See-through goo: lighter in the middle, wet highlights, and bubbles rising in it. */
    slime(c, x, y, rx, ry, { t, seed, P }) {
        const g = c.createRadialGradient(x, y + ry * 0.2, 0, x, y, Math.max(rx, ry));
        g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(0.7, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,40,0,.25)");
        c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
        for (let i = 0; i < 6; i++) { const k = (t * (0.15 + rand(seed, i) * 0.2) + rand(seed, i + 9)) % 1, r = rx * (0.05 + rand(seed, i + 20) * 0.08), bx = x + (rand(seed, i + 40) - 0.5) * rx * 1.5 + Math.sin(t * 2 + i) * rx * 0.04, by = y + ry - k * ry * 2; ell(c, bx, by, r, r, "rgba(255,255,255,.3)"); ell(c, bx - r * 0.3, by - r * 0.3, r * 0.35, r * 0.35, "rgba(255,255,255,.8)"); }
        ell(c, x - rx * 0.45, y - ry * 0.5, rx * 0.26, ry * 0.16, "rgba(255,255,255,.75)"); ell(c, x - rx * 0.12, y - ry * 0.68, rx * 0.08, ry * 0.06, "rgba(255,255,255,.75)");
        void P;
    },
    /** A stick of rock: slanting stripes. */
    stripes(c, x, y, rx, ry, { P }) { for (let i = -5; i <= 5; i++) limb(c, [x + i * rx * 0.42 - rx * 0.4, y + ry * 1.1, x + i * rx * 0.42 + rx * 0.4, y - ry * 1.1], rx * 0.18, i % 2 ? "#ffffff" : P.second); },
    /** Icing with sprinkles. */
    sprinkles(c, x, y, rx, ry, { seed }) { for (let i = 0; i < 16; i++) { const sx = x - rx + rand(seed, i) * rx * 2, sy = y - ry + rand(seed, i + 30) * ry * 2, a = rand(seed, i + 60) * 3.1, q = rx * 0.09; limb(c, [sx - Math.cos(a) * q, sy - Math.sin(a) * q, sx + Math.cos(a) * q, sy + Math.sin(a) * q], rx * 0.07, CANDY[i % 6]); } },
    /** A lollipop: one long swirl. */
    swirl(c, x, y, rx, ry, { t, P }) { c.strokeStyle = "#ffffff"; c.lineWidth = rx * 0.17; c.lineCap = "round"; c.beginPath(); for (let a = 0; a < 17; a += 0.3) c.lineTo(x + Math.cos(a + t * 0.4) * a * rx * 0.075, y + Math.sin(a + t * 0.4) * a * ry * 0.075); c.stroke(); void P; },
    /** Metal plates with seams, rivets and a blinking light. */
    panels(c, x, y, rx, ry, { t, seed, P }) {
        const g = c.createLinearGradient(x, y - ry, x, y + ry); g.addColorStop(0, "rgba(255,255,255,.4)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.35)"); c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
        const w = Math.max(0.3, rx * 0.05), seam = "rgba(0,0,0,.5)";
        limb(c, [x - rx, y + ry * 0.28, x + rx, y + ry * 0.28], w, seam); limb(c, [x - rx * 0.55, y - ry, x - rx * 0.55, y + ry * 0.28], w, seam); limb(c, [x + rx * 0.15, y + ry * 0.28, x + rx * 0.15, y + ry], w, seam);
        for (let i = 0; i < 6; i++) ell(c, x - rx * 0.85 + i * rx * 0.34, y + ry * 0.42, rx * 0.045, rx * 0.045, "rgba(255,255,255,.65)");
        ell(c, x - rx * 0.75, y - ry * 0.1, rx * 0.09, rx * 0.09, Math.sin(t * 4 + seed) > 0 ? P.accent : "#2a2a2a");
    },
    /** Something not quite there: dark below, pale smoke drifting through it. */
    mist(c, x, y, rx, ry, { t, seed }) {
        const g = c.createLinearGradient(x, y - ry, x, y + ry); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(0.5, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(5,0,20,.55)"); c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
        for (let i = 0; i < 3; i++) { c.strokeStyle = "rgba(230,240,255,.22)"; c.lineWidth = ry * 0.13; c.beginPath(); for (let k = 0; k <= 8; k++) c.lineTo(x - rx + k * rx / 4, y - ry * 0.5 + i * ry * 0.5 + Math.sin(k * 0.9 + t * 1.2 + i * 2 + seed) * ry * 0.16); c.stroke(); }
    },
    /** A rag doll: patches of other cloth, sewn on. */
    patches(c, x, y, rx, ry, { seed }) { for (let i = 0; i < 4; i++) { const px = x + (rand(seed, i) - 0.5) * rx * 1.5, py = y + (rand(seed, i + 9) - 0.5) * ry * 1.5, q = rx * 0.26; c.fillStyle = CANDY[(i + seed) % 6]; c.fillRect(px - q, py - q, q * 2, q * 2); c.strokeStyle = "rgba(0,0,0,.55)"; c.lineWidth = rx * 0.04; c.setLineDash([rx * 0.09, rx * 0.07]); c.strokeRect(px - q * 0.82, py - q * 0.82, q * 1.64, q * 1.64); c.setLineDash([]); } },
    /** Big spots, every one its own colour. */
    dots(c, x, y, rx, ry, { seed }) { for (let i = 0; i < 8; i++) ell(c, x + (rand(seed, i) - 0.5) * rx * 1.9, y + (rand(seed, i + 9) - 0.5) * ry * 1.9, rx * (0.13 + rand(seed, i + 20) * 0.1), rx * (0.13 + rand(seed, i + 20) * 0.1), CANDY[(i + seed) % 6]); },
    /** All the colours, sliding round. */
    rainbow(c, x, y, rx, ry, { t }) { const g = c.createLinearGradient(x - rx, y - ry, x + rx, y + ry); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hsl(i * 60 + t * 60, 0.85, 0.62)); c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2); },
};

/** A round body part with light from the top left and shadow underneath. */
function round(c, x, y, rx, ry, col) {
    ell(c, x, y, rx, ry, col);
    if (skin) { c.save(); c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); c.clip(); skin.paint(c, x, y, rx, ry, skin); c.restore(); }
    const g = c.createRadialGradient(x - rx * 0.35, y - ry * 0.45, 0, x, y, Math.max(rx, ry) * 1.2);
    g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.3)");
    ell(c, x, y, rx, ry, g);
}

// ── Faces ──────────────────────────────────────────────────────────────

/** The big horror mouths a face can have (sizes are parts of the head's size). The old cute monsters keep their little mouths. */
const HORROR_MOUTHS = {
    grin: { w: 0.72, h: 0.26, teeth: 11, open: 0.5, chew: 0.08, dy: 0.02, lip: "#5a1018" }, // too many flat teeth
    wide: { w: 0.84, h: 0.2, teeth: 14, open: 0.35, chew: 0.05, dy: 0, lip: "#1a0808" }, // ear to ear
    maw: { w: 0.62, h: 0.42, teeth: 7, sharp: true, tongue: true, open: 0.6, dy: 0.08 },
    fangs: { w: 0.52, h: 0.32, teeth: 6, sharp: true, open: 0.45, dy: 0.05 },
    jaw: { w: 0.38, h: 0.44, teeth: 5, open: 0.7, dy: 0.1 },
    open: { w: 0.34, h: 0.34, teeth: 5, open: 0.75, dy: 0.05 },
    tongue: { w: 0.46, h: 0.34, teeth: 6, sharp: true, tongue: true, open: 0.6, dy: 0.05 },
};

/** A face round (cx, cy), `r` its size, in the monster's mood. */
function face(c, L, P, cx, cy, r, t, e) {
    const seed = L.seed, blink = ((t * 0.37 + rand(seed, 1) * 3) % 3) < 0.12;
    if (L.mood === "creepy" && ((t * 1.7 + rand(seed, 2) * 4) % 4) < 0.07) { cx += (rand(seed, Math.floor(t * 30)) - 0.5) * 2; cy += (rand(seed, Math.floor(t * 30) + 7) - 0.5) * 2; } // a twitch
    const E = L.eyes;
    const socket = (x, y, rx, ry) => { if (L.mood === "creepy") { c.globalAlpha *= 0.4; ell(c, x, y + ry * 0.15, rx, ry, "#000"); c.globalAlpha /= 0.4; } }; // sunk in a dark hollow
    if (E.style === "big") {
        const xs = E.n === 1 ? [0] : [-0.38, 0.38], er = r * (E.n === 1 ? 0.42 : 0.27);
        for (const dx of xs) {
            const x = cx + dx * r, y = cy - r * 0.1;
            if (e?.team === "bad") { glowDot(c, x, y, er * 0.6, P.glow); poly(c, [x - er, y - er * 0.2, x + er, y - er * 0.6, x + er * 0.8, y + er * 0.4, x - er * 0.8, y + er * 0.5], P.glow); continue; } // an evil cute one: sweet shape, mean eyes
            if (blink) { limb(c, [x - er, y, x + er, y], r * 0.08, P.eye); continue; }
            ell(c, x, y, er, er * 1.1, P.eye);
            ell(c, x - er * 0.3, y - er * 0.35, er * 0.35, er * 0.35, "#ffffff");
            ell(c, x + er * 0.35, y + er * 0.35, er * 0.15, er * 0.15, "#ffffff");
        }
        if (L.blush) { c.globalAlpha *= 0.6; ell(c, cx - r * 0.66, cy + r * 0.22, r * 0.18, r * 0.1, "#ff7aa8"); ell(c, cx + r * 0.66, cy + r * 0.22, r * 0.18, r * 0.1, "#ff7aa8"); c.globalAlpha /= 0.6; }
    } else if (E.style === "star") { // stars for eyes, turning
        for (const dx of [-0.38, 0.38]) { const x = cx + dx * r, y = cy - r * 0.12, q = r * (0.27 + Math.sin(t * 4 + dx) * 0.02); ell(c, x, y, r * 0.3, r * 0.32, P.eye); c.fillStyle = ink(P, "#fff36a"); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.571 + Math.sin(t) * 0.2, k = i % 2 ? q * 0.45 : q; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.fill(); }
    } else if (E.style === "heart") { // in love with everyone
        for (const dx of [-0.38, 0.38]) { const x = cx + dx * r, y = cy - r * 0.14, q = r * 0.15 * (1 + Math.max(0, Math.sin(t * 5)) * 0.15), col = ink(P, "#ff2a6a"); ell(c, x - q * 0.75, y - q * 0.3, q, q, col); ell(c, x + q * 0.75, y - q * 0.3, q, q, col); poly(c, [x - q * 1.65, y + q * 0.1, x + q * 1.65, y + q * 0.1, x, y + q * 2], col); ell(c, x - q * 0.9, y - q * 0.6, q * 0.3, q * 0.25, "#ffffff"); }
    } else if (E.style === "hypno") { // spirals going round
        for (const dx of [-0.38, 0.38]) { const x = cx + dx * r, y = cy - r * 0.12; ell(c, x, y, r * 0.3, r * 0.3, ink(P, "#ffffff")); c.strokeStyle = P.eye; c.lineWidth = r * 0.055; c.beginPath(); for (let a = 0; a < 12; a += 0.4) c.lineTo(x + Math.cos(a - t * 4) * a * r * 0.022, y + Math.sin(a - t * 4) * a * r * 0.022); c.stroke(); }
    } else if (E.style === "googly") { // plastic eyes of different sizes, the pupils rolling about
        for (let i = 0; i < E.n; i++) { const q = r * (0.24 + rand(seed, i + 70) * 0.14), x = cx + (E.n === 1 ? 0 : (i / (E.n - 1) - 0.5) * r * 0.95), y = cy - r * (0.12 + rand(seed, i + 80) * 0.22), a = t * (1.5 + i) + rand(seed, i) * 6; ell(c, x, y, q * 1.1, q * 1.1, P.dark); ell(c, x, y, q, q, ink(P, "#ffffff")); ell(c, x + Math.cos(a) * q * 0.42, y + Math.sin(a * 1.3) * q * 0.42, q * 0.45, q * 0.45, P.eye); }
    } else if (E.style === "stalks") { // on stalks, like a snail's
        for (const s of [-1, 1]) { const x = cx + s * r * 0.55 + Math.sin(t * 2 + s) * r * 0.08, y = cy - r * 1.25; limb(c, [cx + s * r * 0.35, cy - r * 0.5, x, y], r * 0.16, P.body); ell(c, x, y, r * 0.24, r * 0.24, ink(P, "#ffffff")); ell(c, x + Math.sin(t) * r * 0.07, y, r * 0.11, r * 0.13, P.eye); }
    } else if (E.style === "visor") { // one dark visor, a light sweeping in it
        const y = cy - r * 0.2, q = Math.sin(t * 2.5 + seed) * r * 0.42; limb(c, [cx - r * 0.62, y, cx + r * 0.62, y], r * 0.34, ink(P, "#0c0e12")); glowDot(c, cx + q, y, r * 0.13, P.glow); limb(c, [cx + q - r * 0.13, y, cx + q + r * 0.13, y], r * 0.16, P.glow);
    } else if (E.style === "lamps") { // two round lamps in rings
        for (const dx of [-0.38, 0.38]) { const x = cx + dx * r, y = cy - r * 0.18; ell(c, x, y, r * 0.27, r * 0.27, ink(P, "#2a2e34")); glowDot(c, x, y, r * 0.12, P.glow); ell(c, x, y, r * 0.18, blink ? r * 0.03 : r * 0.18, P.glow); ell(c, x - r * 0.06, y - r * 0.06, r * 0.05, r * 0.05, "#ffffff"); }
    } else if (E.style === "carved") { // cut out like a pumpkin's, a fire behind them
        const f = 0.85 + Math.sin(t * 11 + seed) * 0.15; for (const s of [-1, 1]) { const x = cx + s * r * 0.38, y = cy - r * 0.1; glowDot(c, x, y, r * 0.2 * f, P.glow); poly(c, [x - r * 0.24, y + r * 0.1, x + r * 0.24, y + r * 0.1, x - s * r * 0.12, y - r * 0.3], P.glow); }
    } else if (E.style === "void") { // big black glossy eyes, one a little bigger, that never blink
        const big = 1 + rand(seed, 5) * 0.25;
        for (const [i, dx] of [[0, -0.36], [1, 0.36]]) { const k = i ? big : 2 - big; voidEye(c, cx + dx * r, cy - r * 0.12, r * 0.25 * k, r * 0.31 * k, P); }
    } else if (E.style === "huge") {
        const look = Math.sin(t * 0.7 + seed) * r * 0.12;
        socket(cx, cy - r * 0.15, r * 0.6, r * 0.52);
        ell(c, cx, cy - r * 0.15, r * 0.5, r * 0.42, "#f4f1e8");
        for (let i = 0; i < 4; i++) limb(c, [cx + Math.cos(i * 1.7) * r * 0.48, cy - r * 0.15 + Math.sin(i * 1.7) * r * 0.4, cx + Math.cos(i * 1.7) * r * 0.25, cy - r * 0.15 + Math.sin(i * 1.7) * r * 0.2], r * 0.03, "#c4302a");
        ell(c, cx + look, cy - r * 0.15, r * 0.16, r * 0.16, "#3a6b3a");
        ell(c, cx + look, cy - r * 0.15, r * 0.07, r * 0.07, P.eye);
    } else if (E.style === "many") {
        for (let i = 0; i < E.n; i++) {
            const x = cx + (rand(seed, i * 3) - 0.5) * r * 1.4, y = cy - r * 0.5 + rand(seed, i * 3 + 1) * r * 0.75, er = r * (0.08 + rand(seed, i * 3 + 2) * 0.1);
            if (((t * 0.5 + rand(seed, i + 40) * 5) % 5) < 0.15) { limb(c, [x - er, y, x + er, y], r * 0.04, P.eye); continue; }
            ell(c, x, y, er, er, "#f4f1e8"); ell(c, x, y, er * 0.45, er * 0.45, P.eye);
        }
    } else if (E.style === "human") {
        for (const dx of [-0.5, 0.5]) {
            const x = cx + dx * r, y = cy - r * 0.18;
            socket(x, y, r * 0.3, r * 0.2);
            poly(c, [x - r * 0.22, y, x, y - r * 0.1, x + r * 0.22, y, x, y + r * 0.1], "#f4f1e8");
            ell(c, x + Math.sin(t * 0.5) * r * 0.04, y, r * 0.05, r * 0.05, P.eye);
            const d = (t * 0.25 + dx) % 1; limb(c, [x, y + r * 0.1, x, y + r * 0.1 + d * r * 0.6], r * 0.05, "rgba(10,5,5,.8)"); // a black tear
        }
    } else if (E.style === "column") {
        for (let i = 0; i < 3; i++) { const y = cy - r * 0.55 + i * r * 0.32; socket(cx, y, r * 0.2, r * 0.15); ell(c, cx, y, r * 0.13, r * 0.11, "#f4f1e8"); ell(c, cx, y, r * 0.05, r * 0.07, P.eye); }
    } else if (E.style === "glow") {
        const n = E.n, w = r * 1.1;
        for (let i = 0; i < n; i++) {
            const x = cx - w / 2 + (n === 1 ? w / 2 : (i * w) / (n - 1)), y = cy - r * 0.2 - (n > 2 && (i === 0 || i === n - 1) ? 0 : r * 0.05);
            glowDot(c, x, y, r * 0.12, P.glow);
            poly(c, [x - r * 0.16, y - r * 0.03, x + r * 0.16, y - r * 0.09, x + r * 0.12, y + r * 0.05, x - r * 0.12, y + r * 0.06], P.glow);
        }
        limb(c, [cx - r * 0.65, cy - r * 0.42, cx - r * 0.12, cy - r * 0.3], r * 0.1, P.dark); limb(c, [cx + r * 0.65, cy - r * 0.42, cx + r * 0.12, cy - r * 0.3], r * 0.1, P.dark);
    } else if (E.style === "white") { // glowing white, no pupils
        for (const dx of [-0.38, 0.38]) { glowDot(c, cx + dx * r, cy - r * 0.15, r * 0.14, "#ffffff"); c.fillStyle = ink(P, "#ffffff"); c.fillRect(cx + dx * r - r * 0.17, cy - r * 0.22, r * 0.34, r * 0.14); }
    } else if (E.style === "blind") { // no eyes at all: just folds of skin
        for (const dx of [-0.38, 0.38]) limb(c, [cx + dx * r - r * 0.18, cy - r * 0.15, cx + dx * r, cy - r * 0.1, cx + dx * r + r * 0.18, cy - r * 0.15], r * 0.05, P.dark);
    } else if (E.style === "hollow") { // empty dark holes with a tiny light deep inside
        for (const dx of [-0.36, 0.36]) { ell(c, cx + dx * r, cy - r * 0.15, r * 0.17, r * 0.22, ink(P, "#070505")); ell(c, cx + dx * r, cy - r * 0.12, r * 0.04, r * 0.04, P.glow); }
    } else if (E.style === "pixel") { // square eyes that glitch
        const g = Math.floor(t * 8 + seed) % 5 === 0;
        for (const dx of [-0.38, 0.38]) { c.fillStyle = ink(P, g ? "#ff2ad8" : "#2af0ff"); c.fillRect(cx + dx * r - r * 0.13 + (g ? r * 0.1 : 0), cy - r * 0.28, r * 0.26, r * 0.26); c.fillStyle = ink(P, "#111"); c.fillRect(cx + dx * r - r * 0.04, cy - r * 0.2, r * 0.1, r * 0.1); }
    } else if (E.style === "hands") { // hands over its eyes: it must not look
        for (const s of [-1, 1]) { ell(c, cx + s * r * 0.36, cy - r * 0.15, r * 0.28, r * 0.22, P.light); for (let k = 0; k < 3; k++) limb(c, [cx + s * r * (0.2 + k * 0.12), cy - r * 0.3, cx + s * r * (0.2 + k * 0.12), cy - r * 0.48], r * 0.07, P.light); }
    } else if (E.style === "screen") { // a little TV for a face
        c.fillStyle = ink(P, "#2a2622"); c.fillRect(cx - r * 0.7, cy - r * 0.6, r * 1.4, r * 0.95);
        c.fillStyle = ink(P, "#8fd8e0"); c.fillRect(cx - r * 0.58, cy - r * 0.5, r * 1.16, r * 0.75);
        for (const dx of [-0.25, 0.25]) ell(c, cx + dx * r, cy - r * 0.15, r * 0.1, blink ? r * 0.02 : r * 0.12, ink(P, "#10303a"));
        c.globalAlpha *= 0.3; for (let i = 0; i < 4; i++) { c.fillStyle = "#fff"; c.fillRect(cx - r * 0.58, cy - r * 0.5 + ((t * 0.6 + i * 0.25) % 1) * r * 0.75, r * 1.16, r * 0.04); } c.globalAlpha /= 0.3;
    } else if (E.style === "keyhole") { // something peeks out of the keyhole
        ell(c, cx, cy - r * 0.25, r * 0.16, r * 0.16, ink(P, "#0a0606")); poly(c, [cx - r * 0.08, cy - r * 0.2, cx + r * 0.08, cy - r * 0.2, cx + r * 0.14, cy + r * 0.15, cx - r * 0.14, cy + r * 0.15], ink(P, "#0a0606"));
        glowDot(c, cx + Math.sin(t) * r * 0.04, cy - r * 0.25, r * 0.05, P.glow); ell(c, cx + Math.sin(t) * r * 0.04, cy - r * 0.25, r * 0.05, r * 0.05, ink(P, "#ffe14a"));
    } else if (E.style === "pin" && E.n) {
        for (const dx of [-0.22, 0.22]) { glowDot(c, cx + dx * r, cy - r * 0.1, r * 0.06, P.glow); ell(c, cx + dx * r, cy - r * 0.1, r * 0.05, r * 0.05, P.eye); }
    }
    const my = cy + r * 0.32, HM = (L.form || L.mood === "weird") && HORROR_MOUTHS[L.mouth]; // only the horror ones: the others keep the faces of their kind
    if (HM) { maw(c, P, cx, my + r * HM.dy, r * HM.w, r * HM.h, t, { ...HM, seed, drool: L.drool && HM.sharp, snap: snapOf(e) }); snout(c, L, P, cx, cy, r, t); return; }
    switch (L.mouth) {
        case "smile": c.strokeStyle = P.mouth; c.lineWidth = r * 0.08; c.beginPath(); c.arc(cx, my - r * 0.12, r * 0.2, 0.3, Math.PI - 0.3); c.stroke(); break;
        case "tongue": ell(c, cx, my, r * 0.2, r * 0.14, P.mouth); ell(c, cx, my + r * 0.06, r * 0.12, r * 0.07, "#ff7aa8"); break;
        case "cat": c.strokeStyle = P.mouth; c.lineWidth = r * 0.07; c.beginPath(); c.arc(cx - r * 0.1, my - r * 0.04, r * 0.1, 0.2, Math.PI - 0.2); c.arc(cx + r * 0.1, my - r * 0.04, r * 0.1, 0.2, Math.PI - 0.2); c.stroke(); break;
        case "open": ell(c, cx, my, r * 0.16, r * 0.12, P.mouth); break;
        case "wide": limb(c, [cx - r * 0.6, my - r * 0.1, cx - r * 0.3, my + r * 0.08, cx + r * 0.3, my + r * 0.08, cx + r * 0.6, my - r * 0.1], r * 0.07, P.mouth); break;
        case "laugh": { // laughing out loud
            const q = 0.24 + Math.abs(Math.sin(t * 6)) * 0.12; c.fillStyle = P.mouth; c.beginPath(); c.moveTo(cx - r * 0.42, my - r * 0.1); c.lineTo(cx + r * 0.42, my - r * 0.1); c.quadraticCurveTo(cx + r * 0.36, my + r * q * 1.6, cx, my + r * q * 1.6); c.quadraticCurveTo(cx - r * 0.36, my + r * q * 1.6, cx - r * 0.42, my - r * 0.1); c.fill();
            ell(c, cx, my + r * q, r * 0.2, r * q * 0.4, ink(P, "#ff6a8a")); c.fillStyle = ink(P, "#ffffff"); c.fillRect(cx - r * 0.34, my - r * 0.1, r * 0.68, r * 0.09); break;
        }
        case "wobble": c.strokeStyle = P.mouth; c.lineWidth = r * 0.09; c.lineCap = "round"; c.beginPath(); for (let i = 0; i <= 10; i++) c.lineTo(cx - r * 0.42 + i * r * 0.084, my + Math.sin(i * 1.3 + t * 6) * r * 0.07); c.stroke(); break;
        case "grille": c.fillStyle = P.mouth; c.fillRect(cx - r * 0.4, my - r * 0.1, r * 0.8, r * 0.28); for (let i = 0; i < 5; i++) { const q = Math.max(0.15, Math.abs(Math.sin(t * 7 + i * 1.4))); c.fillStyle = P.glow; c.fillRect(cx - r * 0.35 + i * r * 0.15, my + r * 0.04 - r * 0.1 * q, r * 0.09, r * 0.2 * q); } break;
        case "carved": { // a jagged grin with the fire behind it
            const pts = [cx - r * 0.6, my - r * 0.16]; for (let i = 1; i < 6; i++) pts.push(cx - r * 0.6 + i * r * 0.2, my + (i % 2 ? r * 0.08 : -r * 0.04)); pts.push(cx + r * 0.6, my - r * 0.16); for (let i = 5; i > 0; i--) pts.push(cx - r * 0.6 + i * r * 0.2, my + (i % 2 ? r * 0.3 : r * 0.16));
            glowDot(c, cx, my + r * 0.1, r * 0.22, P.glow); poly(c, pts, P.glow); break;
        }
        case "grin": { // too wide, too many teeth
            const w = r * 0.75;
            c.fillStyle = P.mouth; c.beginPath(); c.moveTo(cx - w, my - r * 0.1); c.quadraticCurveTo(cx, my + r * 0.4, cx + w, my - r * 0.1); c.quadraticCurveTo(cx, my + r * 0.15, cx - w, my - r * 0.1); c.fill();
            for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9, x = cx - w + 2 * w * k, y = my - r * 0.1 + Math.sin(k * Math.PI) * r * 0.2; c.fillStyle = "#f4f1e8"; c.fillRect(x - r * 0.04, y - r * 0.02, r * 0.07, r * 0.1); }
            break;
        }
        case "stitched": limb(c, [cx - r * 0.5, my, cx + r * 0.5, my], r * 0.05, P.mouth); for (let i = 0; i < 5; i++) { const x = cx - r * 0.4 + i * r * 0.2; limb(c, [x, my - r * 0.08, x, my + r * 0.08], r * 0.04, P.mouth); } break;
        case "maw": case "fangs": {
            const open = L.mouth === "maw" ? 0.22 + Math.sin(t * 3) * 0.05 : 0.1;
            ell(c, cx, my, r * 0.4, r * open, P.mouth);
            for (let i = 0; i < 4; i++) { const x = cx - r * 0.3 + i * r * 0.2; poly(c, [x - r * 0.06, my - r * open * 0.8, x + r * 0.06, my - r * open * 0.8, x, my - r * open * 0.8 + r * 0.16], "#f4f1e8"); poly(c, [x, my + r * open * 0.8, x + r * 0.1, my + r * open * 0.8, x + r * 0.05, my + r * open * 0.8 - r * 0.12], "#f4f1e8"); }
            if (L.drool) { const d = (t * 0.8 + rand(seed, 9)) % 1; limb(c, [cx + r * 0.2, my + r * open, cx + r * 0.2, my + r * open + d * r * 0.5], r * 0.05, "rgba(220,240,200,.8)"); }
            break;
        }
        case "jaw": ell(c, cx, my + r * 0.1, r * 0.25, r * 0.3, P.mouth); for (let i = 0; i < 3; i++) c.fillRect(cx - r * 0.18 + i * r * 0.14, my - r * 0.08, r * 0.06, r * 0.1); break;
        case "buck": c.strokeStyle = P.mouth; c.lineWidth = r * 0.06; c.beginPath(); c.arc(cx, my - r * 0.12, r * 0.2, 0.3, Math.PI - 0.3); c.stroke(); c.fillStyle = ink(P, "#fffaf0"); c.fillRect(cx - r * 0.13, my + r * 0.02, r * 0.12, r * 0.2); c.fillRect(cx + r * 0.01, my + r * 0.02, r * 0.12, r * 0.2); break;
        case "keys": { // a piano for teeth
            c.fillStyle = P.mouth; c.fillRect(cx - r * 0.55, my - r * 0.12, r * 1.1, r * 0.32);
            for (let i = 0; i < 7; i++) { c.fillStyle = ink(P, "#fffaf0"); c.fillRect(cx - r * 0.53 + i * r * 0.155, my - r * 0.1, r * 0.13, r * 0.28); }
            for (const i of [0, 1, 3, 4, 5]) { c.fillStyle = ink(P, "#111"); c.fillRect(cx - r * 0.42 + i * r * 0.155, my - r * 0.1, r * 0.07, r * 0.16); }
            break;
        }
        case "lid": { const open = 0.15 + Math.max(0, Math.sin(t * 2.5)) * 0.2; ell(c, cx, my, r * 0.5, r * open + r * 0.05, ink(P, "#f4f4f4")); ell(c, cx, my, r * 0.36, r * open, P.mouth); break; } // it opens and shuts
    }
    snout(c, L, P, cx, cy, r, t);
}

/** Noses, beaks, whiskers, pincers and glasses: what a part brings to the face. */
function snout(c, L, P, cx, cy, r, t) {
    const T = L.traits ?? {}, nx = cx + r * 0.15, ny = cy + r * 0.12;
    switch (T.nose) {
        case "pigSnout": ell(c, nx, ny, r * 0.3, r * 0.22, ink(P, "#ff9fb8")); ell(c, nx - r * 0.1, ny, r * 0.05, r * 0.08, ink(P, "#a3405a")); ell(c, nx + r * 0.1, ny, r * 0.05, r * 0.08, ink(P, "#a3405a")); break;
        case "muzzle": ell(c, nx, ny + r * 0.1, r * 0.42, r * 0.26, ink(P, "#f0b8b0")); ell(c, nx - r * 0.15, ny + r * 0.06, r * 0.06, r * 0.05, ink(P, "#6a3030")); ell(c, nx + r * 0.15, ny + r * 0.06, r * 0.06, r * 0.05, ink(P, "#6a3030")); break;
        case "beak": poly(c, [nx, ny - r * 0.12, nx + r * 0.6, ny + r * 0.02, nx, ny + r * 0.16], ink(P, "#ffb020")); limb(c, [nx, ny + r * 0.02, nx + r * 0.45, ny + r * 0.02], r * 0.03, ink(P, "#a06010")); break;
        case "hookBeak": c.fillStyle = ink(P, "#ffc23a"); c.beginPath(); c.moveTo(nx, ny - r * 0.16); c.quadraticCurveTo(nx + r * 0.7, ny - r * 0.2, nx + r * 0.55, ny + r * 0.25); c.lineTo(nx + r * 0.35, ny + r * 0.08); c.lineTo(nx, ny + r * 0.14); c.fill(); break;
        case "dogNose": ell(c, nx + r * 0.1, ny - r * 0.02, r * 0.16, r * 0.11, ink(P, "#1a1416")); ell(c, nx + r * 0.05, ny - r * 0.06, r * 0.05, r * 0.03, ink(P, "#888")); break;
        case "clownNose": ell(c, nx, ny, r * 0.18, r * 0.18, ink(P, "#ff2a2a")); ell(c, nx - r * 0.06, ny - r * 0.06, r * 0.05, r * 0.05, ink(P, "#ffb0b0")); break;
        case "carrot": poly(c, [nx, ny - r * 0.1, nx + r * 0.8, ny + r * 0.02, nx, ny + r * 0.12], ink(P, "#ff8a1a")); break;
        case "whiskers": for (const s of [-1, 1]) for (let i = 0; i < 3; i++) limb(c, [nx + s * r * 0.2, ny + r * 0.05 + i * r * 0.06, nx + s * r * 0.9, ny - r * 0.08 + i * r * 0.14], r * 0.03, P.dark); ell(c, nx, ny, r * 0.07, r * 0.05, ink(P, "#ff7aa8")); break;
    }
    if (T.jaw === "mandibles") for (const s of [-1, 1]) { const o = Math.sin(t * 6) * r * 0.06; limb(c, [cx + s * r * 0.18, cy + r * 0.45, cx + s * (r * 0.42 + o), cy + r * 0.72, cx + s * (r * 0.16 + o), cy + r * 0.95], r * 0.1, P.dark); }
    if (T.jaw === "tusks") for (const s of [-1, 1]) poly(c, [cx + s * r * 0.3, cy + r * 0.35, cx + s * r * 0.42, cy + r * 0.35, cx + s * r * 0.5, cy - r * 0.05], ink(P, "#fffaf0"));
    if (T.eyes === "glasses") { c.strokeStyle = ink(P, "#2a2018"); c.lineWidth = r * 0.07; for (const dx of [-0.38, 0.38]) { c.beginPath(); c.arc(cx + dx * r, cy - r * 0.12, r * 0.25, 0, 7); c.stroke(); } limb(c, [cx - r * 0.13, cy - r * 0.14, cx + r * 0.13, cy - r * 0.14], r * 0.06, ink(P, "#2a2018")); }
}


// ── Features from the parts ─────────────────────────────────────────

/** A lumpy spot. */
function splotch(c, x, y, r, col, seed) { ell(c, x, y, r, r * 0.8, col); ell(c, x + r * 0.6, y + r * 0.3, r * 0.55, r * 0.5, col); ell(c, x - r * 0.5, y - r * 0.4, r * 0.5, r * 0.45, col); void seed; }

/** What its skin looks like, inside the body's oval: spots, stripes, scales, bark, bricks… */
function pattern(c, L, P, cx, cy, rx, ry, t) {
    const pt = L.traits?.pattern;
    if (!pt) { materialOn(c, L, P, cx, cy, rx, ry, t); return; }
    const R = i => rand(L.seed, i + 50), lw = Math.max(0.35, Math.min(rx, ry) * 0.08);
    if (pt === "wool") { for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + i * 0.11), x = cx + Math.cos(a) * rx * 0.95, y = cy + Math.sin(a) * ry * 0.95; ell(c, x, y, rx * 0.28, ry * 0.3, ink(P, "#f6f2ea")); } }
    c.save(); c.beginPath(); c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); c.clip();
    switch (pt) {
        case "spots": for (let i = 0; i < 5; i++) splotch(c, cx + (R(i) - 0.5) * rx * 1.7, cy + (R(i + 9) - 0.5) * ry * 1.5, rx * (0.15 + R(i + 20) * 0.12), P.spot); break;
        case "mud": for (let i = 0; i < 4; i++) splotch(c, cx + (R(i) - 0.5) * rx * 1.6, cy + ry * 0.2 + R(i + 9) * ry * 0.7, rx * 0.14, ink(P, "#6a4a2a")); break;
        case "patches": ell(c, cx, cy - ry * 0.5, rx * 1.1, ry * 0.85, P.spot); ell(c, cx + rx * 0.45, cy - ry * 0.25, rx * 0.22, ry * 0.15, ink(P, "#f6f6f6")); ell(c, cx, cy + ry * 0.6, rx, ry * 0.5, ink(P, "#f6f6f6")); break;
        case "stripes": case "ridges": for (let i = -3; i <= 3; i++) limb(c, [cx + i * rx * 0.3, cy - ry, cx + i * rx * 0.3 + (pt === "stripes" ? rx * 0.15 : 0), cy + ry], lw * 1.6, pt === "ridges" ? P.dark : P.spot); break;
        case "scales": for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { c.strokeStyle = P.dark; c.lineWidth = lw * 0.6; c.beginPath(); c.arc(cx - rx + i * rx * 0.38 + (j % 2) * rx * 0.19, cy - ry + j * ry * 0.5, rx * 0.17, 0, Math.PI); c.stroke(); } break;
        case "feathers": case "petals": for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) ell(c, cx - rx * 0.8 + i * rx * 0.4 + (j % 2) * rx * 0.2, cy - ry * 0.5 + j * ry * 0.45, rx * 0.16, ry * 0.2, pt === "petals" ? ink(P, "#ffb0d0") : P.light); break;
        case "fuzz": for (let i = 0; i < 14; i++) { const x = cx - rx + R(i) * rx * 2, y = cy - ry + R(i + 30) * ry * 2; limb(c, [x, y, x + 0.4, y - rx * 0.15], lw * 0.6, P.dark); } break;
        case "bark": case "planks": for (let i = -2; i <= 2; i++) limb(c, [cx + i * rx * 0.4, cy - ry, cx + i * rx * 0.4 + Math.sin(i) * rx * 0.1, cy, cx + i * rx * 0.4, cy + ry], lw, pt === "bark" ? ink(P, "#4a2e18") : P.dark); if (pt === "bark") ell(c, cx + rx * 0.2, cy, rx * 0.12, ry * 0.15, ink(P, "#3a2010")); break;
        case "bricks": case "stone": for (let j = 0; j < 5; j++) { const y = cy - ry + j * ry * 0.45; limb(c, [cx - rx, y, cx + rx, y], lw * 0.7, P.dark); for (let i = 0; i < 4; i++) limb(c, [cx - rx + i * rx * 0.6 + (j % 2) * rx * 0.3, y, cx - rx + i * rx * 0.6 + (j % 2) * rx * 0.3, y + ry * 0.45], lw * 0.7, P.dark); } break;
        case "metal": case "plates": for (let i = 0; i < 3; i++) { c.strokeStyle = P.light; c.lineWidth = lw; c.beginPath(); c.arc(cx, cy - ry * 1.2 + i * ry * 0.7, rx * 1.1, 0.3, Math.PI - 0.3); c.stroke(); } for (let i = 0; i < 4; i++) ell(c, cx - rx * 0.6 + i * rx * 0.4, cy - ry * 0.1, lw, lw, P.light); break;
        case "obsidian": for (let i = 0; i < 4; i++) { const x = cx + (R(i) - 0.5) * rx * 1.6, y = cy + (R(i + 5) - 0.5) * ry * 1.6; if (Math.sin(t * 3 + i * 2) > 0.3) ell(c, x, y, lw, lw, ink(P, "#c35cff")); } break;
        case "cracks": for (let i = 0; i < 3; i++) { const x = cx - rx * 0.6 + i * rx * 0.6; c.globalAlpha = 0.7 + Math.sin(t * 4 + i) * 0.3; limb(c, [x, cy - ry, x + rx * 0.15, cy - ry * 0.4, x - rx * 0.1, cy + ry * 0.1, x + rx * 0.1, cy + ry * 0.7], lw * 1.3, ink(P, "#ffa020")); c.globalAlpha = 1; } break;
        case "crystals": case "glass": for (let i = 0; i < 4; i++) { const x = cx - rx * 0.7 + i * rx * 0.45, y = cy - ry * 0.3 + (i % 2) * ry * 0.4; poly(c, [x, y - ry * 0.3, x + rx * 0.12, y, x, y + ry * 0.3, x - rx * 0.12, y], pt === "glass" ? "rgba(255,255,255,.45)" : ink(P, "#d8f6ff")); } break;
        case "rot": for (let i = 0; i < 3; i++) splotch(c, cx + (R(i) - 0.5) * rx * 1.4, cy + (R(i + 9) - 0.5) * ry * 1.2, rx * 0.15, ink(P, "#6f8a4a")); break;
        case "glitch": for (let i = 0; i < 6; i++) { if (rand(Math.floor(t * 9), i + L.seed) < 0.5) continue; c.fillStyle = ink(P, ["#ff2ad8", "#2af0ff", "#000", "#fff"][i % 4]); c.fillRect(cx - rx + rand(Math.floor(t * 9) + 3, i) * rx * 2, cy - ry + rand(i, Math.floor(t * 9)) * ry * 2, rx * 0.5, ry * 0.15); } break;
        case "ribs": for (let i = 0; i < 4; i++) { c.strokeStyle = ink(P, "#efe6d2"); c.lineWidth = lw; c.beginPath(); c.arc(cx + rx * 0.1, cy - ry * 0.6 + i * ry * 0.35, rx * 0.55, 0.3, Math.PI - 0.3); c.stroke(); } break;
        case "sand": case "snow": for (let i = 0; i < 14; i++) ell(c, cx - rx + R(i) * rx * 2, cy - ry + R(i + 30) * ry * 2, lw * 0.8, lw * 0.8, pt === "snow" ? ink(P, "#ffffff") : P.dark); break;
        case "polka": for (let i = 0; i < 5; i++) ell(c, cx + (R(i) - 0.5) * rx * 1.5, cy + (R(i + 9) - 0.5) * ry * 1.4, rx * 0.15, rx * 0.13, ink(P, "#fffaf0")); break;
        case "frosting": { c.fillStyle = ink(P, "#ffd0e8"); c.beginPath(); c.moveTo(cx - rx, cy - ry); for (let i = 0; i <= 6; i++) c.quadraticCurveTo(cx - rx + (i - 0.5) * rx / 3, cy - ry * 0.1 + (i % 2) * ry * 0.35, cx - rx + i * rx / 3, cy - ry * 0.2); c.lineTo(cx + rx, cy - ry); c.fill(); for (let i = 0; i < 8; i++) { c.fillStyle = ink(P, ["#ff5c8a", "#5cc8ff", "#ffe14a", "#7cff6b"][i % 4]); c.fillRect(cx - rx * 0.7 + R(i) * rx * 1.4, cy - ry * 0.8 + R(i + 9) * ry * 0.5, lw * 1.5, lw * 0.8); } break; }
        case "rainbow": ["#ff5a5a", "#ffb02e", "#ffe14a", "#5ad86a", "#5aa8ff", "#b05aff"].forEach((col, i) => { c.globalAlpha = 0.55; c.fillStyle = ink(P, col); c.fillRect(cx - rx, cy - ry + i * ry / 3, rx * 2, ry / 3); }); c.globalAlpha = 1; break;
        case "web": c.strokeStyle = ink(P, "rgba(255,255,255,.7)"); c.lineWidth = lw * 0.5; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); c.stroke(); } for (const k of [0.4, 0.75]) { c.beginPath(); c.ellipse(cx, cy, rx * k, ry * k, 0, 0, 7); c.stroke(); } break;
        case "pages": for (let i = 0; i < 7; i++) { c.fillStyle = ink(P, ["#a33", "#36a", "#3a6", "#a83", "#636"][i % 5]); c.fillRect(cx - rx + i * rx * 0.3, cy - ry * 0.3, rx * 0.22, ry * 0.9); } break;
        case "suit": c.fillStyle = ink(P, "#15151a"); c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2); poly(c, [cx - rx * 0.3, cy - ry, cx + rx * 0.3, cy - ry, cx, cy - ry * 0.1], ink(P, "#f4f4f4")); poly(c, [cx - rx * 0.08, cy - ry * 0.85, cx + rx * 0.08, cy - ry * 0.85, cx + rx * 0.1, cy - ry * 0.1, cx, cy + ry * 0.05, cx - rx * 0.1, cy - ry * 0.1], ink(P, "#c0202a")); break;
        case "suckers": for (let i = 0; i < 5; i++) { c.strokeStyle = P.light; c.lineWidth = lw * 0.6; c.beginPath(); c.arc(cx - rx * 0.6 + i * rx * 0.3, cy + ry * 0.45, rx * 0.08, 0, 7); c.stroke(); } break;
        case "sheet": ell(c, cx, cy, rx, ry, "rgba(255,255,255,.35)"); break;
        case "belly": ell(c, cx + rx * 0.1, cy + ry * 0.6, rx * 0.9, ry * 0.6, P.light); break;
        case "knuckles": for (let i = 0; i < 4; i++) ell(c, cx - rx * 0.5 + i * rx * 0.33, cy - ry * 0.3, rx * 0.12, ry * 0.1, P.dark); break;
        case "shine": { const k = (t * 0.4) % 1.6 - 0.3; limb(c, [cx - rx + k * rx * 2, cy - ry, cx - rx * 1.4 + k * rx * 2, cy + ry], lw * 2.5, "rgba(255,255,255,.5)"); break; }
        case "swirl": c.strokeStyle = ink(P, "#c35cff"); c.lineWidth = lw; c.beginPath(); for (let a = 0; a < 14; a += 0.3) c.lineTo(cx + Math.cos(a + t * 2) * a * rx * 0.06, cy + Math.sin(a + t * 2) * a * ry * 0.06); c.stroke(); break;
        case "arrows": for (let i = 0; i < 3; i++) limb(c, [cx - rx * 0.6 + i * rx * 0.5, cy - ry * 0.4, cx - rx * 0.35 + i * rx * 0.5, cy, cx - rx * 0.6 + i * rx * 0.5, cy + ry * 0.4], lw * 1.4, ink(P, "#ffe14a")); break;
        case "zigzag": limb(c, [cx - rx, cy, cx - rx * 0.5, cy - ry * 0.4, cx, cy + ry * 0.3, cx + rx * 0.5, cy - ry * 0.4, cx + rx, cy], lw * 1.5, ink(P, "#ffe14a")); break;
        case "tassels": for (let i = 0; i < 10; i++) limb(c, [cx - rx + i * rx * 0.22, cy + ry * 0.7, cx - rx + i * rx * 0.22, cy + ry], lw, P.light); break;
        case "paint": for (let i = 0; i < 4; i++) limb(c, [cx - rx * 0.6 + i * rx * 0.4, cy - ry, cx - rx * 0.6 + i * rx * 0.4, cy - ry * 0.3 + R(i) * ry * 0.6], lw * 2, P.second); break;
        case "waves": for (let j = 0; j < 3; j++) { c.strokeStyle = ink(P, "#bfe6ff"); c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(cx - rx + i * rx / 4, cy - ry * 0.4 + j * ry * 0.4 + Math.sin(i * 1.6 + t * 3) * ry * 0.06); c.stroke(); } break;
    }
    c.restore();
    if (L.traits?.pattern !== "suit") materialOn(c, L, P, cx, cy, rx, ry, t);
}

/** Ears, horns and things on top of a head at (cx, cy), radius r; `behind`: the ones that go behind it. */
function headTop(c, L, P, cx, cy, r, t, behind = false) {
    const T = L.traits ?? {}, head = T.head;
    if (behind) {
        if (head === "mane") for (let i = 0; i < 7; i++) { const a = Math.PI * (0.65 + i * 0.13), sway = Math.sin(t * 3 + i) * r * 0.05; ell(c, cx - r * 0.3 + Math.cos(a) * r * 1.05 + sway, cy + Math.sin(a) * r * 1.05 + r * 0.1, r * 0.32, r * 0.45, P.second); }
        if (head === "hood") ell(c, cx - r * 0.1, cy - r * 0.05, r * 1.2, r * 1.15, ink(P, "#3d6b2a"));
        if (L.ears === "dog" || L.ears === "sheep") for (const s of [-1, 1]) { c.save(); c.translate(cx + s * r * 0.75, cy - r * 0.45); c.rotate(s * (0.4 + Math.sin(t * 3) * 0.08)); ell(c, 0, r * 0.4, r * 0.24, r * 0.55, L.ears === "dog" ? P.dark : P.light); c.restore(); }
        if (L.ears === "cow") for (const s of [-1, 1]) { ell(c, cx + s * r * 1.0, cy - r * 0.45, r * 0.38, r * 0.17, P.body); ell(c, cx + s * r * 1.0, cy - r * 0.45, r * 0.22, r * 0.09, ink(P, "#f0b8b0")); }
        if (L.horns === "tendrils") for (const s of [-1, 1]) limb(c, [cx + s * r * 0.5, cy - r * 0.6, cx + s * r * 1.1, cy - r * 1.1 + Math.sin(t * 2 + s) * r * 0.1, cx + s * r * 1.5, cy - r * 0.9], r * 0.22, P.second);
        return;
    }
    if (L.ears === "round") for (const s of [-1, 1]) { ell(c, cx + s * r * 0.7, cy - r * 0.75, r * 0.3, r * 0.3, P.body); ell(c, cx + s * r * 0.7, cy - r * 0.75, r * 0.15, r * 0.15, P.belly); }
    if (L.ears === "cat" || L.ears === "pointy" || L.ears === "horse") for (const s of [-1, 1]) { poly(c, [cx + s * r * 0.3, cy - r * 0.7, cx + s * r * 0.85, cy - r * 0.6, cx + s * r * 0.7, cy - r * (L.ears === "horse" ? 1.45 : 1.25)], P.body); poly(c, [cx + s * r * 0.42, cy - r * 0.72, cx + s * r * 0.72, cy - r * 0.67, cx + s * r * 0.65, cy - r * 1.05], ink(P, "#ffb0c0")); }
    if (L.ears === "bunny") for (const s of [-1, 1]) { const sway = Math.sin(t * 2 + s) * r * 0.08; ell(c, cx + s * r * 0.35 + sway, cy - r * 1.3, r * 0.17, r * 0.55, P.body); ell(c, cx + s * r * 0.35 + sway, cy - r * 1.28, r * 0.08, r * 0.4, ink(P, "#ffb0c0")); }
    if (L.ears === "pig") for (const s of [-1, 1]) poly(c, [cx + s * r * 0.3, cy - r * 0.75, cx + s * r * 0.8, cy - r * 0.7, cx + s * r * 0.75, cy - r * 0.3], ink(P, "#ff9fb8"));
    if (L.horns === "nubs") for (const s of [-1, 1]) ell(c, cx + s * r * 0.45, cy - r * 0.85, r * 0.13, r * 0.18, P.light);
    if (L.horns === "spike") for (const s of [-1, 1]) poly(c, [cx + s * r * 0.3, cy - r * 0.7, cx + s * r * 0.6, cy - r * 0.6, cx + s * r * 0.55, cy - r * 1.6], ink(P, "#e8dcc8"));
    if (L.horns === "cow") for (const s of [-1, 1]) limb(c, [cx + s * r * 0.45, cy - r * 0.75, cx + s * r * 0.95, cy - r * 0.95, cx + s * r * 1.05, cy - r * 1.3], r * 0.16, ink(P, "#f2ead8"));
    if (L.horns === "ram" || L.horns === "curl") for (const s of [-1, 1]) { c.strokeStyle = ink(P, "#d8c8a8"); c.lineWidth = r * 0.2; c.lineCap = "round"; c.beginPath(); c.arc(cx + s * r * 0.75, cy - r * 0.55, r * 0.33, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.4 : -Math.PI * 1.4, s < 0); c.stroke(); }
    if (L.horns === "antler") for (const s of [-1, 1]) limb(c, [cx + s * r * 0.3, cy - r * 0.7, cx + s * r * 0.7, cy - r * 1.4, cx + s * r * 1.1, cy - r * 1.7, cx + s * r * 0.7, cy - r * 1.4, cx + s * r * 0.6, cy - r * 1.9], r * 0.1, ink(P, "#cdbb98"));
    if (L.horns === "dragon") for (const s of [-1, 1]) poly(c, [cx + s * r * 0.2 - r * 0.2, cy - r * 0.8, cx + s * r * 0.2 + r * 0.1, cy - r * 0.75, cx + s * r * 0.2 - r * 1.1, cy - r * 1.5], P.light);
    if (L.horns === "unicorn") { poly(c, [cx + r * 0.1, cy - r * 0.85, cx + r * 0.4, cy - r * 0.85, cx + r * 0.45, cy - r * 1.9], ink(P, "#ffe9a8")); }
    switch (head) {
        case "comb": for (let i = 0; i < 3; i++) ell(c, cx - r * 0.2 + i * r * 0.25, cy - r * 1.05 - (i === 1 ? r * 0.1 : 0), r * 0.16, r * 0.22, ink(P, "#e8302a")); break;
        case "crest": case "whiteCap": if (head === "whiteCap") { c.save(); c.beginPath(); c.ellipse(cx, cy, r, r, 0, 0, 7); c.clip(); ell(c, cx, cy - r * 0.95, r * 1.1, r * 0.4, ink(P, "#f6f6f2")); c.restore(); } else for (let i = 0; i < 4; i++) poly(c, [cx - r * 0.6 + i * r * 0.3, cy - r * 0.85, cx - r * 0.4 + i * r * 0.3, cy - r * 0.9, cx - r * 0.7 + i * r * 0.3, cy - r * 1.5], P.second); break;
        case "helmet": { c.save(); c.beginPath(); c.ellipse(cx, cy, r * 1.05, r * 1.05, 0, Math.PI, 0); c.lineTo(cx + r * 1.05, cy - r * 0.05); c.lineTo(cx - r * 1.05, cy - r * 0.05); c.fillStyle = ink(P, "#a8b0b8"); c.fill(); c.restore(); limb(c, [cx - r * 0.7, cy - r * 0.35, cx + r * 0.9, cy - r * 0.35], r * 0.12, ink(P, "#2a2e34")); ell(c, cx - r * 0.3, cy - r * 0.75, r * 0.2, r * 0.1, ink(P, "#e4e8ee")); poly(c, [cx - r * 0.1, cy - r * 1.0, cx + r * 0.1, cy - r * 1.0, cx - r * 0.3, cy - r * 1.6], ink(P, "#e8302a")); break; }
        case "hood": { c.save(); c.beginPath(); c.ellipse(cx, cy, r * 1.05, r * 1.05, 0, Math.PI, 0); c.fillStyle = ink(P, "#4a7a32"); c.fill(); c.restore(); break; }
        case "hair": ell(c, cx - r * 0.1, cy - r * 0.7, r * 0.9, r * 0.4, ink(P, "#4a2c1a")); break;
        case "clownHat": poly(c, [cx - r * 0.55, cy - r * 0.75, cx + r * 0.55, cy - r * 0.75, cx + r * 0.1, cy - r * 2], ink(P, "#7a3ad8")); for (let i = 0; i < 3; i++) ell(c, cx - r * 0.15 + i * r * 0.15, cy - r * (0.95 + i * 0.3), r * 0.07, r * 0.07, ink(P, "#ffe14a")); ell(c, cx + r * 0.1, cy - r * 2.05, r * 0.18, r * 0.18, ink(P, "#ff2a2a")); break;
        case "crown": poly(c, [cx - r * 0.6, cy - r * 0.75, cx + r * 0.6, cy - r * 0.75, cx + r * 0.6, cy - r * 1.35, cx + r * 0.3, cy - r * 1.05, cx, cy - r * 1.45, cx - r * 0.3, cy - r * 1.05, cx - r * 0.6, cy - r * 1.35], ink(P, "#ffd23a")); ell(c, cx, cy - r * 0.9, r * 0.1, r * 0.1, ink(P, "#e8302a")); break;
        case "flower": for (let i = 0; i < 5; i++) { const a = i * 1.257 + t * 0.5; ell(c, cx + r * 0.3 + Math.cos(a) * r * 0.25, cy - r * 1.05 + Math.sin(a) * r * 0.25, r * 0.17, r * 0.17, ink(P, "#ff7ab0")); } ell(c, cx + r * 0.3, cy - r * 1.05, r * 0.13, r * 0.13, ink(P, "#ffe14a")); break;
        case "mushroomCap": ell(c, cx, cy - r * 0.75, r * 1.35, r * 0.75, ink(P, "#e8302a")); for (let i = 0; i < 4; i++) ell(c, cx - r * 0.8 + i * r * 0.55, cy - r * (0.9 + (i % 2) * 0.25), r * 0.15, r * 0.12, ink(P, "#fffaf0")); break;
        case "snowHat": c.fillStyle = ink(P, "#1a1a1f"); c.fillRect(cx - r * 0.75, cy - r * 0.9, r * 1.5, r * 0.15); c.fillRect(cx - r * 0.45, cy - r * 1.6, r * 0.9, r * 0.75); c.fillStyle = ink(P, "#c0202a"); c.fillRect(cx - r * 0.45, cy - r * 1.05, r * 0.9, r * 0.14); break;
        case "nightcap": c.fillStyle = ink(P, "#5a7ad8"); c.beginPath(); c.moveTo(cx - r * 0.8, cy - r * 0.6); c.quadraticCurveTo(cx, cy - r * 1.6, cx - r * 1.3, cy - r * 1.2 + Math.sin(t * 2) * r * 0.1); c.lineTo(cx + r * 0.8, cy - r * 0.6); c.fill(); ell(c, cx - r * 1.3, cy - r * 1.2 + Math.sin(t * 2) * r * 0.1, r * 0.17, r * 0.17, ink(P, "#fff")); break;
        case "lampshade": limb(c, [cx, cy - r * 0.85, cx, cy - r * 1.2], r * 0.1, ink(P, "#555")); poly(c, [cx - r * 0.5, cy - r * 1.9, cx + r * 0.5, cy - r * 1.9, cx + r * 0.85, cy - r * 1.15, cx - r * 0.85, cy - r * 1.15], ink(P, "#f0d890")); glowDot(c, cx, cy - r * 1.15, r * 0.3, "#fff2b0"); break;
        case "cherry": limb(c, [cx, cy - r * 0.9, cx + r * 0.2, cy - r * 1.35], r * 0.06, ink(P, "#3a7a1a")); ell(c, cx, cy - r * 0.95, r * 0.22, r * 0.22, ink(P, "#d8102a")); ell(c, cx - r * 0.07, cy - r * 1.02, r * 0.06, r * 0.06, ink(P, "#ffb0b8")); break;
        case "antenna": for (const s of [-1, 1]) { limb(c, [cx, cy - r * 0.9, cx + s * r * 0.7, cy - r * 1.8], r * 0.06, ink(P, "#555")); ell(c, cx + s * r * 0.7, cy - r * 1.8, r * 0.08, r * 0.08, ink(P, "#888")); } break;
        case "skull": ell(c, cx, cy - r * 1.05, r * 0.4, r * 0.35, ink(P, "#efe6d2")); ell(c, cx - r * 0.14, cy - r * 1.05, r * 0.08, r * 0.1, ink(P, "#111")); ell(c, cx + r * 0.14, cy - r * 1.05, r * 0.08, r * 0.1, ink(P, "#111")); break;
        case "flame": for (let i = 0; i < 3; i++) { const k = Math.sin(t * 9 + i * 2) * r * 0.1; poly(c, [cx - r * 0.5 + i * r * 0.35, cy - r * 0.8, cx - r * 0.15 + i * r * 0.35, cy - r * 0.8, cx - r * 0.32 + i * r * 0.35 + k, cy - r * (1.7 + (i === 1 ? 0.4 : 0))], ink(P, i === 1 ? "#ffd23a" : "#ff6a1a")); } glowDot(c, cx, cy - r * 1.2, r * 0.4, "#ffb02e"); break;
    }
    if (L.antennae && head !== "antenna") for (const s of [-1, 1]) { const tx = cx + s * r * 0.6 + Math.sin(t * 3 + s) * r * 0.1, ty = cy - r * 1.4; limb(c, [cx + s * r * 0.2, cy - r * 0.8, tx, ty], r * 0.06, P.dark); ell(c, tx, ty, r * 0.13, r * 0.13, P.accent); }
}

/** One head: what goes behind it, the head, its face and what goes on top. */
function headAt(c, L, P, e, t, x, y, r) {
    const big = L.build?.head ?? 1;
    y -= r * (big - 1) * 0.6; r *= big; // a bigger head sits higher on the neck
    headTop(c, L, P, x, y, r, t, true);
    if (L.traits?.head === "pumpkin") { // a carved pumpkin for a head, lit from inside
        for (const dx of [-0.5, 0, 0.5]) ell(c, x + dx * r, y, r * 0.65, r * 0.95, ink(P, dx ? "#e8701a" : "#ff8a1a"));
        limb(c, [x, y - r * 0.9, x + r * 0.2, y - r * 1.3], r * 0.18, ink(P, "#3a6a1a"));
        for (const dx of [-0.35, 0.35]) { glowDot(c, x + dx * r + r * 0.1, y - r * 0.2, r * 0.15, "#ffd23a"); poly(c, [x + dx * r - r * 0.05, y - r * 0.05, x + dx * r + r * 0.25, y - r * 0.05, x + dx * r + r * 0.1, y - r * 0.4], ink(P, "#ffd23a")); }
        poly(c, [x - r * 0.4, y + r * 0.25, x + r * 0.6, y + r * 0.25, x + r * 0.5, y + r * 0.5, x + r * 0.3, y + r * 0.38, x + r * 0.1, y + r * 0.55, x - r * 0.1, y + r * 0.38, x - r * 0.3, y + r * 0.5], ink(P, "#ffd23a"));
        return;
    }
    round(c, x, y, r, r, P.body);
    if (L.traits?.pattern === "patches") { c.save(); c.beginPath(); c.ellipse(x, y, r, r, 0, 0, 7); c.clip(); ell(c, x, y - r * 0.6, r * 1.2, r * 0.7, P.spot); ell(c, x + r * 0.3, y - r * 0.2, r * 0.3, r * 0.18, ink(P, "#f6f6f6")); c.restore(); }
    if (L.traits?.pattern === "suit" || L.traits?.eyes === "blind" && L.mood !== "cute") { /* a plain face */ }
    face(c, L, P, x + r * 0.15, y, r, t, e);
    headTop(c, L, P, x, y, r, t);
}

/** A tail starting at (x, y), going back (left). */
function tail(c, L, P, x, y, t) {
    const T = L.tail, w = Math.sin(t * 4), wag = Math.sin(t * 12);
    switch (T) {
        case "tuft": limb(c, [x, y, x - 4, y + 2 + w, x - 5, y + 7], 1, P.dark); ell(c, x - 5, y + 8, 1.4, 2, P.spot); break;
        case "curly": c.strokeStyle = ink(P, "#ff9fb8"); c.lineWidth = 1.2; c.beginPath(); c.arc(x - 2, y - 1, 1.8, 0, Math.PI * 1.7 + w * 0.3); c.stroke(); break;
        case "fluffy": limb(c, [x, y, x - 3, y - 4, x - 4 + w, y - 9], 3.4, P.body); ell(c, x - 4 + w, y - 9, 2, 2.4, P.light); break;
        case "wag": limb(c, [x, y, x - 3 + wag, y - 4, x - 4 + wag * 2, y - 7], 1.8, P.body); break;
        case "feather": for (let i = 0; i < 3; i++) { c.save(); c.translate(x, y); c.rotate(-0.4 + i * 0.35 + w * 0.05); ell(c, -4, 0, 4, 1.2, i === 1 ? P.light : P.second); c.restore(); } break;
        case "puff": ell(c, x - 0.5, y - 1, 2.6, 2.6, ink(P, "#fffaf4")); break;
        case "long": case "spiked": limb(c, [x, y, x - 5, y - 1 + w, x - 10, y + 1 + w * 1.5, x - 13, y - 1], 2.2, P.body); if (T === "spiked") for (let i = 1; i <= 3; i++) poly(c, [x - i * 3.5 - 1, y - 0.5 + w * (i / 3), x - i * 3.5 + 1, y - 0.5 + w * (i / 3), x - i * 3.5, y - 3.5 + w * (i / 3)], P.light); break;
        case "fish": case "fluke": limb(c, [x, y, x - 4, y + w], 2.4, P.body); poly(c, T === "fish" ? [x - 4, y + w, x - 9, y - 4 + w, x - 8, y + w, x - 9, y + 4 + w] : [x - 4, y + w, x - 8, y - 4 + w * 2, x - 6, y + w, x - 10, y + 2 + w], P.dark); break;
        case "stinger": limb(c, [x, y, x - 4, y - 4, x - 3, y - 9, x + 0.5, y - 11], 2, P.dark); poly(c, [x, y - 11.5, x + 2.5, y - 10, x + 0.5, y - 9], ink(P, "#f4f1e8")); break;
        case "abdomen": round(c, x - 3, y - 1, 5, 4, P.dark); for (let i = 0; i < 2; i++) limb(c, [x - 6 + i * 3, y - 4.5, x - 5 + i * 3, y + 2.5], 0.5, P.second); break;
        case "plug": limb(c, [x, y, x - 4, y + 3, x - 8, y + 2, x - 10, y + 4], 0.8, ink(P, "#333")); c.fillStyle = ink(P, "#ddd"); c.fillRect(x - 12, y + 3, 2.2, 1.6); limb(c, [x - 12.5, y + 3.4, x - 13.5, y + 3.4], 0.4, ink(P, "#bbb")); limb(c, [x - 12.5, y + 4.4, x - 13.5, y + 4.4], 0.4, ink(P, "#bbb")); break;
    }
}

/** A foot at the end of a leg at (x, y). */
function foot(c, L, P, x, y, s = 1) {
    switch (L.traits?.feet) {
        case "hooves": c.fillStyle = ink(P, "#2a2220"); c.fillRect(x - 1.6, y - 1.3, 3.2, 1.6); break;
        case "claws": for (let i = 0; i < 3; i++) poly(c, [x - 1 + i, y - 0.8, x + i, y - 0.8, x + 0.8 + i * 1.1, y + 0.6], ink(P, "#f4f1e8")); break;
        case "talons": for (const d of [-1.6, 0, 1.6]) limb(c, [x, y - 0.5, x + d + 0.8, y + 0.2], 0.6, ink(P, "#ffb020")); break;
        case "paws": ell(c, x + 0.5, y - 0.4, 1.9, 1.2, P.light); break;
        case "roots": for (const d of [-2.5, 0, 2.5]) limb(c, [x, y - 1, x + d * 0.5, y, x + d, y + 0.3], 0.7, ink(P, "#5a3a1a")); break;
        case "springs": c.strokeStyle = ink(P, "#a8b0b8"); c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(x + (i % 2 ? 1.4 : -1.4), y - 3 + i * 0.38); c.stroke(); break;
        default: void s;
    }
}

/** What it holds in its front hand at (x, y). */
function held(c, L, P, x, y, t) {
    switch (L.traits?.held) {
        case "sword": limb(c, [x, y + 1, x + 0.5, y - 9], 1.3, ink(P, "#dfe6ec")); limb(c, [x - 2, y - 0.5, x + 2, y - 0.5], 0.9, ink(P, "#8a6a30")); break;
        case "bow": c.strokeStyle = ink(P, "#8a5a2a"); c.lineWidth = 0.9; c.beginPath(); c.arc(x - 1, y - 2, 5, -1.2, 1.2); c.stroke(); limb(c, [x + 0.8, y - 6.7, x + 0.8, y + 2.7], 0.3, ink(P, "#eee")); break;
        case "shield": ell(c, x + 1, y - 2, 3.2, 4, ink(P, "#7a2a1a")); ell(c, x + 1, y - 2, 2.2, 3, ink(P, "#ff8a1a")); ell(c, x + 1, y - 2, 0.8, 0.8, ink(P, "#ffd23a")); break;
        case "fists": round(c, x, y, 3, 2.8, P.body); for (let i = 0; i < 3; i++) limb(c, [x + 1 + i * 0.1, y - 1.6 + i * 1.3, x + 2.5, y - 1.6 + i * 1.3], 0.35, P.dark); break;
    }
    void t;
}

/** Things worn on its front: a cow bell, a clown's ruff, a clock, a glowing heart. */
function belly(c, L, P, x, y, r, t) {
    switch (L.traits?.belly) {
        case "bell": limb(c, [x - r * 0.7, y - r * 0.5, x + r * 0.7, y - r * 0.5], r * 0.12, ink(P, "#a8302a")); poly(c, [x - r * 0.18, y - r * 0.45, x + r * 0.18, y - r * 0.45, x + r * 0.28, y, x - r * 0.28, y], ink(P, "#ffd23a")); ell(c, x + Math.sin(t * 4) * r * 0.05, y + r * 0.03, r * 0.07, r * 0.07, ink(P, "#8a6a10")); break;
        case "ruff": for (let i = 0; i < 6; i++) ell(c, x - r * 0.75 + i * r * 0.3, y - r * 0.55, r * 0.22, r * 0.17, ink(P, i % 2 ? "#ffffff" : "#ff5a8a")); break;
        case "soulGlow": glowDot(c, x, y, r * 0.2, "#3ad8ff"); for (const s of [-1, 1]) ell(c, x + s * r * 0.2, y, r * 0.12, r * 0.14, ink(P, "#5ae8ff")); break;
        case "clock": ell(c, x, y, r * 0.45, r * 0.45, ink(P, "#fff6dc")); c.strokeStyle = ink(P, "#2a2018"); c.lineWidth = r * 0.05; c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.stroke(); limb(c, [x, y, x + Math.cos(t - 1.57) * r * 0.35, y + Math.sin(t - 1.57) * r * 0.35], r * 0.05, ink(P, "#2a2018")); limb(c, [x, y, x + Math.cos(t / 12 - 1.57) * r * 0.22, y + Math.sin(t / 12 - 1.57) * r * 0.22], r * 0.07, ink(P, "#2a2018")); break;
        case "door": limb(c, [x - r * 0.8, y - r * 0.2, x + r * 0.8, y - r * 0.2], r * 0.05, P.dark); limb(c, [x + r * 0.55, y - r * 0.05, x + r * 0.55, y + r * 0.4], r * 0.1, ink(P, "#c8ccd0")); break;
    }
}

/** On its back, from (x0, y0) to (x1, y1) along the top: wings, fins, spikes, leaves, flames, candles… `behind` for what goes behind the body. */
function back(c, L, P, x0, y0, x1, y1, t, behind) {
    const B = L.back, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, len = Math.abs(x1 - x0);
    if (behind) {
        if (L.wings) smallWings(c, mx - len * 0.1, my, t, P, L.wingStyle);
        if (B === "tendrils") for (let i = 0; i < 4; i++) limb(c, [mx - 2 + i, my, mx - 6 - i * 2 + Math.sin(t * 2 + i) * 2, my - 6 - i, mx - 4 - i * 3 + Math.sin(t * 2 + i + 1) * 3, my - 12 - i * 2], 0.9, ink(P, "#0b0a0d"));
        if (B === "cannon") { c.save(); c.translate(mx, my); c.rotate(-0.5); c.fillStyle = ink(P, "#3a3f46"); c.fillRect(-1, -2, 9, 4); ell(c, 8, 0, 1, 2, ink(P, "#1a1d22")); c.restore(); }
        if (B === "spout") { const k = (t * 1.5) % 1; for (let i = 0; i < 5; i++) { c.globalAlpha = 1 - k * 0.6; ell(c, mx + (i - 2) * (1 + k * 2), my - 3 - k * 8 - Math.abs(i - 2) * -1, 1, 1.4, ink(P, "#bfe6ff")); } c.globalAlpha = 1; }
        return;
    }
    switch (B) {
        case "dorsal": poly(c, [mx - len * 0.25, my + 1, mx + len * 0.15, my + 1, mx - len * 0.15, my - 6], P.accent); break;
        case "spikes": spikes(c, x0, y0, x1, y1, 5, 3.2, P.light); break;
        case "plates": for (let i = 0; i < 4; i++) { const k = (i + 0.5) / 4, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; poly(c, [x - 1.5, y + 0.5, x + 1.5, y + 0.5, x + 1.2, y - 3, x, y - 4.2, x - 1.2, y - 3], ink(P, "#7cff8a")); glowDot(c, x, y - 2, 1.2, "#7cff8a"); } break;
        case "leaves": case "blossom": for (let i = 0; i < 6; i++) ell(c, mx - len * 0.35 + i * len * 0.14, my - 1.5 - (i % 2) * 2 - Math.sin(i * 1.7) * 1.2, 2.4, 2, ink(P, B === "blossom" ? (i % 2 ? "#ffb0d0" : "#ff8ab8") : i % 2 ? "#3f9a3a" : "#5cbf4a")); break;
        case "flames": for (let i = 0; i < 4; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / 4, y = y0 + (y1 - y0) * (i + 0.5) / 4, k = Math.sin(t * 10 + i * 2); poly(c, [x - 1.4, y + 0.5, x + 1.4, y + 0.5, x + k * 0.6, y - 5 - k], ink(P, i % 2 ? "#ffd23a" : "#ff6a1a")); } glowDot(c, mx, my - 2, 3, "#ff8a1a"); break;
        case "icicles": case "crystals": for (let i = 0; i < 5; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / 5, y = y0 + (y1 - y0) * (i + 0.5) / 5, h = 3 + rand(L.seed, i) * 3; poly(c, [x - 1, y + 0.5, x + 1, y + 0.5, x, y - h], ink(P, B === "crystals" ? "#c8a8ff" : "#dff6ff")); } break;
        case "candles": for (let i = 0; i < 3; i++) { const x = mx - 3 + i * 3; c.fillStyle = ink(P, ["#ff7aa8", "#5cc8ff", "#ffe14a"][i]); c.fillRect(x - 0.6, my - 4.5, 1.2, 4); ell(c, x, my - 5.4 + Math.sin(t * 12 + i) * 0.2, 0.6, 1, ink(P, "#ffb02e")); glowDot(c, x, my - 5.5, 0.6, "#ffd23a"); } break;
        case "fuse": limb(c, [mx, my, mx + 1, my - 3, mx - 0.5, my - 5], 0.6, ink(P, "#3a2a1a")); if (Math.sin(t * 14) > 0) { ell(c, mx - 0.5, my - 5.3, 0.9, 0.9, ink(P, "#ffe14a")); glowDot(c, mx - 0.5, my - 5.3, 0.6, "#ffb02e"); } break;
        case "nails": for (let i = 0; i < 3; i++) limb(c, [mx - 3 + i * 3, my, mx - 3.5 + i * 3, my - 2.5], 0.5, ink(P, "#8a8f96")); break;
        case "shell": round(c, mx - 1, my + 1, len * 0.35, 4.5, P.second); c.strokeStyle = P.dark; c.lineWidth = 0.5; c.beginPath(); for (let a = 0; a < 12; a += 0.3) c.lineTo(mx - 1 + Math.cos(a) * a * 0.3, my + 1 + Math.sin(a) * a * 0.3); c.stroke(); break;
    }
}

/** Wings in its style: bat, feathered, bug or dragon. */
function smallWings(c, x, y, t, P, style = "batWings") {
    const f = Math.sin(t * 10) * 3;
    if (style === "featherWings") { for (let i = 0; i < 3; i++) { c.save(); c.translate(x, y); c.rotate(-2.3 + i * 0.3 - f * 0.05); ell(c, 5, 0, 5 - i, 1.6, i % 2 ? P.light : P.second); c.restore(); } return; }
    if (style === "bugWings") { c.globalAlpha *= 0.6; for (const a of [-2.2, -2.7]) { c.save(); c.translate(x, y); c.rotate(a + f * 0.1); ell(c, 5, 0, 5, 1.8, ink(P, "#e8f6ff")); c.restore(); } c.globalAlpha /= 0.6; return; }
    const col = style === "dragonWings" ? P.second : P.light;
    poly(c, [x, y, x - 9, y - 6 - f, x - 6, y - 1, x - 8, y + 2 - f * 0.4], col);
    poly(c, [x, y, x - 7, y - 8 - f, x - 3, y - 2], P.accent);
}

/** What its material adds when no part gave it a skin: leaves, cracks of fire, crystals, a fuse, sprinkles, sparkle. */
function materialOn(c, L, P, cx, cy, rx, ry, t) {
    switch (L.material) {
        case "fire": for (let i = 0; i < 3; i++) { const x = cx - rx * 0.5 + i * rx * 0.5; c.globalAlpha *= 0.6 + Math.sin(t * 5 + i) * 0.4; limb(c, [x, cy - ry * 0.6, x + rx * 0.15, cy - ry * 0.1, x - rx * 0.1, cy + ry * 0.4], Math.max(0.6, rx * 0.08), ink(P, "#ff8a1a")); c.globalAlpha = 1; } break;
        case "tnt": c.fillStyle = ink(P, "rgba(30,15,15,.75)"); c.fillRect(cx - rx * 0.9, cy - ry * 0.12, rx * 1.8, ry * 0.24); break;
        case "gold": if (Math.sin(t * 4) > 0.3) { const x = cx + Math.sin(t) * rx * 0.5; limb(c, [x - rx * 0.15, cy - ry * 0.5, x + rx * 0.15, cy - ry * 0.5], Math.max(0.4, rx * 0.04), "#fff"); limb(c, [x, cy - ry * 0.65, x, cy - ry * 0.35], Math.max(0.4, rx * 0.04), "#fff"); } break;
        case "water": { const k = (t * 0.7) % 1; c.globalAlpha *= 1 - k; ell(c, cx + rx * 0.3, cy - ry * (0.2 + k), rx * 0.08, rx * 0.08, "#bfe6ff"); c.globalAlpha = 1; break; }
    }
}

/** Spikes along a back from (x0, y0) to (x1, y1). */
function spikes(c, x0, y0, x1, y1, n, h, col) {
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; poly(c, [x - h * 0.4, y, x + h * 0.4, y, x, y - h], col); }
}
function stitches(c, x0, y0, x1, y1, col) {
    limb(c, [x0, y0, x1, y1], 0.5, col);
    for (let i = 0; i <= 4; i++) { const k = i / 4, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; limb(c, [x - 0.8, y - 1, x + 0.8, y + 1], 0.45, col); }
}

// ── The horror kit: mouths, eyes, legs, necks and bits for any body ────

/** A dark glossy eye, too big and too still, with one small shine. */
function voidEye(c, x, y, rx, ry, P) {
    ell(c, x, y, rx, ry, ink(P, "#050405"));
    ell(c, x - rx * 0.32, y - ry * 0.38, rx * 0.24, ry * 0.17, ink(P, "#ffffff"));
    ell(c, x + rx * 0.3, y + ry * 0.35, rx * 0.08, ry * 0.07, ink(P, "rgba(255,255,255,.7)"));
}
/** A glowing eye in a dark hollow: a hot white middle, its colour round it, light round that. */
function glowEye(c, x, y, r, col, P) {
    ell(c, x, y, r * 1.5, r * 1.3, ink(P, "#0a0404"));
    glowDot(c, x, y, r * 0.9, col);
    ell(c, x, y, r, r * 0.85, ink(P, col));
    ell(c, x, y, r * 0.45, r * 0.4, ink(P, "#fff8e0"));
}
/** Eyes on a head that has no round face to put them on, in the look's eye style. */
function smallEyes(c, L, P, t, x, y, r) {
    const s = L.eyes?.style, seed = L.seed;
    if (s === "many") for (let i = 0; i < 5; i++) { const ex = x + (rand(seed, i) - 0.5) * r * 1.6, ey = y + (rand(seed, i + 9) - 0.5) * r * 0.8, er = r * (0.1 + rand(seed, i + 3) * 0.08); ell(c, ex, ey, er, er, ink(P, "#f4f1e8")); ell(c, ex, ey, er * 0.5, er * 0.5, ink(P, "#0b0b0b")); }
    else if (s === "void" || s === "huge" || s === "big") for (const dx of [-0.35, 0.35]) voidEye(c, x + dx * r, y, r * 0.24, r * 0.3, P);
    else if (s === "blind") for (const dx of [-0.35, 0.35]) limb(c, [x + dx * r - r * 0.15, y, x + dx * r, y + r * 0.05, x + dx * r + r * 0.15, y], r * 0.05, P.dark);
    else if (s === "hollow") for (const dx of [-0.35, 0.35]) { ell(c, x + dx * r, y, r * 0.16, r * 0.2, ink(P, "#070505")); ell(c, x + dx * r, y, r * 0.04, r * 0.04, P.glow); }
    else { const col = s === "white" ? "#ffffff" : L.mood === "weird" ? "#ffffff" : P.glow; for (const dx of [-0.35, 0.35]) glowEye(c, x + dx * r, y, r * 0.12, col, P); }
}

/**
 * A big mouth round (x, y), `w` wide and `h` tall when open: red gums, a dark
 * throat, rows of uneven teeth (sharp fangs or flat, too-human teeth), maybe a
 * tongue and drool. It chews slowly and snaps wide when it bites (`snap`).
 */
function maw(c, P, x, y, w, h, t, o = {}) {
    const seed = o.seed ?? 1;
    const open = Math.min(1, (o.open ?? 0.6) + Math.sin(t * (o.speed ?? 2) + seed) * (o.chew ?? 0.15) + (o.snap ? 0.35 : 0));
    const hh = Math.max(h * 0.14, h * open);
    ell(c, x, y, w, hh + h * 0.16, ink(P, o.lip ?? "#8a1a26"));
    ell(c, x, y, w * 0.9, hh, ink(P, "#140305"));
    if (o.tongue) ell(c, x + w * 0.15, y + hh * 0.5, w * 0.42, hh * 0.36, ink(P, "#c8455e"));
    const n = o.teeth ?? 8, tc = ink(P, o.toothCol ?? "#efe7d2"), tw = (w * 1.7) / n;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, tx = x + (k * 2 - 1) * w * 0.85;
        const rim = Math.sqrt(Math.max(0, 1 - ((tx - x) / (w * 0.9)) ** 2)) * hh, ey = y + side * rim;
        const len = h * (o.sharp ? 0.42 : 0.24) * (0.6 + rand(seed, i * 2 + (side > 0 ? 40 : 0)) * 0.7) * (0.45 + (rim / hh) * 0.55);
        if (o.sharp) poly(c, [tx - tw * 0.5, ey + side * h * 0.05, tx + tw * 0.5, ey + side * h * 0.05, tx + (rand(seed, i + 7) - 0.5) * tw * 0.5, ey - side * len], tc);
        else { c.fillStyle = tc; c.fillRect(tx - tw * 0.42, side < 0 ? ey - h * 0.04 : ey - len, tw * 0.84, len + h * 0.04); }
    }
    if (o.drool) { const d = (t * 0.7 + rand(seed, 9)) % 1; limb(c, [x + w * 0.3, y + hh, x + w * 0.3, y + hh + d * h * 1.2], Math.max(0.3, w * 0.07), "rgba(220,235,200,.75)"); }
}

/** A round mouth seen from the front, lined with rings of fangs that point in, pulsing. */
function ringMaw(c, P, x, y, rx, ry, t, seed) {
    const p = 1 + Math.sin(t * 2.5 + seed) * 0.08;
    ell(c, x, y, rx, ry, ink(P, "#8a1a26"));
    ell(c, x, y, rx * 0.8 * p, ry * 0.8 * p, ink(P, "#4a0a12"));
    for (const [f, n, len, off] of [[0.92, 12, 0.34, 0], [0.6, 9, 0.26, 0.3]]) for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + off + Math.sin(t * 0.8) * 0.05, ca = Math.cos(a), sa = Math.sin(a), bw = 0.13;
        const bx = x + ca * rx * f * p, by = y + sa * ry * f * p, tx = x + ca * rx * (f - len) * p, ty = y + sa * ry * (f - len) * p;
        poly(c, [bx - sa * rx * bw, by + ca * ry * bw, bx + sa * rx * bw, by - ca * ry * bw, tx, ty], ink(P, "#efe7d2"));
    }
    ell(c, x, y, rx * 0.28 * p, ry * 0.28 * p, ink(P, "#0a0203"));
}

/** A long jointed leg from the hip (hx, hy) to the foot (fx, fy), its knee raised `lift` above: thick at the hip, a thin point at the end. */
function spiderLeg(c, hx, hy, fx, fy, lift, w, col) {
    const kx = hx + (fx - hx) * 0.45, ky = Math.min(hy, fy) - lift, ax = kx + (fx - kx) * 0.55, ay = ky + (fy - ky) * 0.3;
    limb(c, [hx, hy, kx, ky], w, col); limb(c, [kx, ky, ax, ay], w * 0.75, col); limb(c, [ax, ay, fx, fy], w * 0.45, col);
    ell(c, kx, ky, w * 0.6, w * 0.6, col); ell(c, ax, ay, w * 0.42, w * 0.42, col);
}

/** A tube along a curve from (x0, y0) bending toward (cx, cy) to (x1, y1), `w0` wide at the start and `w1` at the end; `band` colours every fourth ring. */
function tube(c, x0, y0, cx, cy, x1, y1, w0, w1, col, band = null, steps = 22) {
    for (let i = 0; i <= steps; i++) {
        const k = i / steps, u = 1 - k, x = u * u * x0 + 2 * u * k * cx + k * k * x1, y = u * u * y0 + 2 * u * k * cy + k * k * y1, r = (w0 + (w1 - w0) * k) / 2;
        ell(c, x, y, r, r, band && i % 4 === 2 ? band : col);
    }
}
/** The point a fraction `k` along that curve. */
const along = (x0, y0, cx, cy, x1, y1, k) => { const u = 1 - k; return [u * u * x0 + 2 * u * k * cx + k * k * x1, u * u * y0 + 2 * u * k * cy + k * k * y1]; };

/** Tentacles hanging down from (x, y), waving. */
function tendrils(c, x, y, n, len, w, col, t, seed, spread) {
    for (let i = 0; i < n; i++) {
        const x0 = x + (i - (n - 1) / 2) * spread, l = len * (0.75 + rand(seed, i + 20) * 0.5), s = k => Math.sin(t * 2 + i * 1.3 + k) * (1 + k * 1.2);
        limb(c, [x0, y, x0 + s(0), y + l * 0.35, x0 + s(1), y + l * 0.65], w, col);
        limb(c, [x0 + s(1), y + l * 0.65, x0 + s(2), y + l], w * 0.55, col);
    }
}
/** Ribs showing through the skin, round (x, y). */
function ribs(c, x, y, w, h, col) {
    limb(c, [x, y - h * 0.5, x, y + h * 0.45], Math.max(0.4, w * 0.12), col);
    for (let i = 0; i < 4; i++) { const yy = y - h * 0.38 + i * h * 0.24; for (const s of [-1, 1]) limb(c, [x, yy, x + s * w * 0.6, yy - h * 0.06, x + s * w * 0.9, yy + h * 0.12], Math.max(0.35, w * 0.09), col); }
}
/** Hair or flaps of skin sticking out round a head and hanging down its sides. */
function crest(c, x, y, r, col, t, seed) {
    for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.85 + i * 0.13), l = r * (0.55 + rand(seed, i + 30) * 0.6), sway = Math.sin(t * 1.5 + i) * r * 0.06;
        const bx = x + Math.cos(a) * r * 0.85, by = y + Math.sin(a) * r * 0.85, droop = i < 2 || i > 8 ? r * 0.6 : 0;
        limb(c, [bx, by, bx + Math.cos(a) * l * 0.6 + sway, by + Math.sin(a) * l * 0.6 + droop * 0.5, bx + Math.cos(a) * l + sway * 2, by + Math.sin(a) * l + droop], r * 0.2, col);
    }
}

/** A bare skull with a long jaw that drops open, a light deep in its eye. */
function skullHead(c, L, P, e, t, x, y, r) {
    const bone = ink(P, L.mood === "scary" ? "#d6cab0" : "#efe6d2"), seam = ink(P, "#8a7f6a");
    const open = 0.15 + Math.max(0, Math.sin(t * 1.8 + L.seed)) * 0.35 + (e?.lunge > 0 ? 0.4 : 0);
    headTop(c, L, P, x, y, r, t, true);
    c.save(); c.translate(x + r * 0.1, y + r * 0.42); c.rotate(open * 0.7); // the lower jaw, hinged at the back
    poly(c, [0, -r * 0.05, r * 1.5, r * 0.05, r * 1.4, r * 0.32, 0, r * 0.4], bone);
    for (let i = 0; i < 5; i++) { const tx = r * 0.4 + i * r * 0.22; poly(c, [tx - r * 0.07, r * 0.06, tx + r * 0.07, r * 0.06, tx, -r * (0.16 + rand(L.seed, i) * 0.12)], bone); }
    c.restore();
    round(c, x, y, r, r * 0.88, bone);
    poly(c, [x + r * 0.3, y - r * 0.45, x + r * 1.6, y - r * 0.1, x + r * 1.6, y + r * 0.28, x + r * 0.2, y + r * 0.5], bone); // the snout
    for (let i = 0; i < 6; i++) { const k = i / 5, tx = x + r * (0.35 + k * 1.15), ty = y + r * (0.48 - k * 0.2); poly(c, [tx - r * 0.07, ty - r * 0.04, tx + r * 0.07, ty - r * 0.04, tx, ty + r * (0.18 + rand(L.seed, i + 5) * 0.12)], bone); }
    ell(c, x + r * 0.25, y - r * 0.18, r * 0.32, r * 0.36, ink(P, "#0a0606"));
    if (L.mood === "weird") voidEye(c, x + r * 0.25, y - r * 0.18, r * 0.22, r * 0.26, P); else glowEye(c, x + r * 0.27, y - r * 0.15, r * 0.1, L.eyes?.style === "white" ? "#ffffff" : P.glow, P);
    ell(c, x + r * 1.45, y - r * 0.02, r * 0.08, r * 0.1, ink(P, "#0a0606"));
    limb(c, [x - r * 0.4, y - r * 0.7, x - r * 0.1, y - r * 0.45, x - r * 0.25, y - r * 0.2], r * 0.05, seam);
    headTop(c, L, P, x, y, r, t);
}

/** A long head split by a mouth full of fangs, the lower jaw swinging open. */
function snoutHead(c, L, P, e, t, x, y, r) {
    const open = 0.25 + Math.max(0, Math.sin(t * 2 + L.seed)) * 0.45 + (e?.lunge > 0 ? 0.5 : 0), tooth = ink(P, "#efe7d2");
    headTop(c, L, P, x, y, r, t, true);
    c.save(); c.translate(x, y + r * 0.3); c.rotate(open * 0.55);
    poly(c, [0, -r * 0.05, r * 2.6, r * 0.12, r * 2.0, r * 0.55, 0, r * 0.7], P.dark);
    ell(c, r * 1.2, r * 0.05, r * 1.15, r * 0.14, ink(P, "#8a1a26"));
    for (let i = 0; i < 7; i++) { const tx = r * 0.55 + i * r * 0.28; poly(c, [tx - r * 0.09, r * 0.08, tx + r * 0.09, r * 0.08, tx, -r * (0.25 + rand(L.seed, i + 3) * 0.2)], tooth); }
    c.restore();
    round(c, x, y, r, r * 0.85, P.body);
    poly(c, [x + r * 0.3, y - r * 0.65, x + r * 2.8, y - r * 0.05, x + r * 2.7, y + r * 0.35, x + r * 0.2, y + r * 0.45], P.body);
    ell(c, x + r * 1.5, y + r * 0.37, r * 1.2, r * 0.1, ink(P, "#8a1a26"));
    for (let i = 0; i < 8; i++) { const k = i / 7, tx = x + r * (0.45 + k * 2.15), ty = y + r * (0.42 - k * 0.07); poly(c, [tx - r * 0.09, ty - r * 0.05, tx + r * 0.09, ty - r * 0.05, tx, ty + r * (0.3 + rand(L.seed, i + 11) * 0.22)], tooth); }
    ell(c, x + r * 2.6, y + r * 0.02, r * 0.1, r * 0.08, ink(P, "#0a0606"));
    smallEyes(c, L, P, t, x + r * 0.6, y - r * 0.3, r * 0.9);
    pattern(c, L, P, x, y, r, r * 0.8, t);
    headTop(c, L, P, x, y, r, t);
}
const snapOf = e => (e?.lunge ?? 0) > 0;

// ── The bodies ─────────────────────────────────────────────────────────
// Each draws itself and returns how tall it is, in units. They face right.

function blob(c, L, P, e, t, sw) {
    const b = 1 + Math.sin(t * 3) * 0.05, rx = 11 / b, ry = 10 * b, tent = L.traits?.feet === "tentacles";
    back(c, L, P, -8, -ry * 1.8, 6, -ry * 1.9, t, true);
    if (L.tail) tail(c, L, P, -rx + 1, -ry * 0.7, t);
    if (tent) for (let i = 0; i < 5; i++) { const x = -8 + i * 4; limb(c, [x, -3, x + Math.sin(t * 3 + i) * 2, 1, x + Math.sin(t * 3 + i + 1) * 3, 2], 2, P.dark); }
    else { ell(c, -5 + sw, -1.2, 3.6, 2, P.dark); ell(c, 5 - sw, -1.2, 3.6, 2, P.dark); }
    round(c, 0, -ry - 0.5, rx, ry, P.body);
    ell(c, 1, -ry * 0.7, rx * 0.65, ry * 0.55, P.belly);
    pattern(c, L, P, 0, -ry - 0.5, rx, ry, t);
    if (L.mood === "creepy" || L.material === "water") for (let i = 0; i < 4; i++) { const d = (t * 0.5 + rand(L.seed, i)) % 1; ell(c, -8 + i * 5, -1 + d * 2, 1, 1.5 + d * 2, P.body); }
    back(c, L, P, -9, -ry * 1.6, 7, -ry * 1.9, t, false);
    if (L.stitches) stitches(c, -6, -ry * 1.4, -2, -ry * 0.6, P.dark);
    belly(c, L, P, 2, -ry * 0.55, 7, t);
    headTop(c, L, P, 1, -ry * 1.25, 7, t, true);
    face(c, L, P, 2, -ry * 1.15, 8, t, e);
    headTop(c, L, P, 1, -ry * 1.25, 7, t);
    return 24 + (L.ears === "bunny" || L.traits?.head === "clownHat" ? 8 : 0);
}

function beast(c, L, P, e, t, sw) {
    const b = Math.sin(t * 2.6) * 0.4;
    back(c, L, P, -10, -19 + b, 6, -20 + b, t, true);
    if (L.tail) tail(c, L, P, -11, -14 + b, t);
    for (const [dx, k] of [[-8, 1], [6, -1]]) { limb(c, [dx, -10, dx + sw * k * 2, -4, dx + sw * k * 3, 0], 3, P.dark); foot(c, L, P, dx + sw * k * 3, 0); } // far legs
    round(c, 0, -13 + b, 12.5, 7.5, P.body);
    ell(c, 1, -9.5 + b, 9, 3.5, P.belly);
    pattern(c, L, P, 0, -13 + b, 12.5, 7.5, t);
    if (L.traits?.pattern === "fuzz") for (let i = 0; i < 7; i++) poly(c, [-9 + i * 3, -19 + b, -7.5 + i * 3, -22 + b - (i % 2), -6 + i * 3, -19 + b], P.dark);
    back(c, L, P, -10, -19 + b, 6, -20 + b, t, false);
    for (const [dx, k] of [[-5, -1], [9, 1]]) { limb(c, [dx, -10, dx + sw * k * 2, -4, dx + sw * k * 3, 0], 3.2, P.body); foot(c, L, P, dx + sw * k * 3, 0); } // near legs
    if (L.stitches) stitches(c, -6, -16 + b, 2, -14 + b, P.dark);
    limb(c, [8, -15 + b, 11, -20 + b], 5.5, P.body);
    belly(c, L, P, 11, -16 + b, 5, t);
    headAt(c, L, P, e, t, 13, -22 + b, 6.5);
    return 32;
}

function biped(c, L, P, e, t, sw) {
    if (L.mood === "creepy" && !L.traits?.held) return hunched(c, L, P, e, t, sw);
    const bob = Math.abs(sw) * 0.6, heads = L.heads;
    back(c, L, P, -5, -24 - bob, 5, -24 - bob, t, true);
    if (L.tail) tail(c, L, P, -5, -12, t);
    limb(c, [-3.5, -12, -3.5 + sw * 1.5, -6, -3.5 + sw * 3, 0], 4, P.dark); foot(c, L, P, -3.5 + sw * 3, 0);
    limb(c, [3.5, -12, 3.5 - sw * 1.5, -6, 3.5 - sw * 3, 0], 4, P.body); foot(c, L, P, 3.5 - sw * 3, 0);
    limb(c, [-7, -22 - bob, -10 - sw * 1.5, -16, -9 - sw * 2.5, -10], 3.2, P.body); // far arm
    round(c, 0, -18 - bob, 8, 8.5, P.body);
    ell(c, 0.5, -16 - bob, 5, 5, P.belly);
    pattern(c, L, P, 0, -18 - bob, 8, 8.5, t);
    back(c, L, P, -6, -25 - bob, 6, -25 - bob, t, false);
    if (L.stitches) stitches(c, -4, -22 - bob, 4, -13 - bob, P.dark);
    belly(c, L, P, 1, -19 - bob, 7, t);
    const hx = 9 + sw * 2.5, hy = -10;
    if (L.traits?.held === "sword" || L.traits?.held === "bow") held(c, L, P, hx, hy, t);
    limb(c, [7, -22 - bob, 10 + sw * 1.5, -16, hx, hy], 3.2, P.body); // near arm
    if (L.traits?.held && L.traits.held !== "sword" && L.traits.held !== "bow") held(c, L, P, hx, hy, t);
    for (let h = 0; h < heads; h++) headAt(c, L, P, e, t, heads === 1 ? 0 : (h - (heads - 1) / 2) * 8, -31 - bob + (heads > 1 ? Math.sin(t * 2 + h) - (h === 1 && heads === 3 ? 3 : 0) : 0), 6.5);
    return 38 + (L.traits?.head === "clownHat" || L.traits?.head === "lampshade" ? 8 : 0);
}

/** The creepy walker: bent over, arms hanging far too long, the head tipped over at a wrong angle. */
function hunched(c, L, P, e, t, sw) {
    const tilt = 0.45 + Math.sin(t * 0.7 + L.seed) * 0.15, bob = Math.abs(sw) * 0.5;
    back(c, L, P, -4, -24, 4, -26, t, true);
    if (L.tail) tail(c, L, P, -3, -13, t);
    limb(c, [-2, -13, -2 + sw * 1.5, -6, -2.5 + sw * 3, 0], 2.6, P.dark); foot(c, L, P, -2.5 + sw * 3, 0);
    limb(c, [3, -13, 3 - sw * 1.5, -6, 3.5 - sw * 3, 0], 2.6, P.body); foot(c, L, P, 3.5 - sw * 3, 0);
    const arm = (sx, col, ph) => { const hx = sx + 5 + Math.sin(t * 1.3 + ph) * 1.2; limb(c, [sx, -24 - bob, sx + 4, -14, hx, -2], 1.8, col); for (let k = 0; k < 4; k++) limb(c, [hx, -2, hx + (k - 1.5) * 0.8, 0.8], 0.5, col); };
    arm(-1, P.dark, 0);
    c.save(); c.translate(1, -13 - bob); c.rotate(0.35); round(c, 0, -7, 6.5, 8, P.body); ell(c, 0.5, -5, 3.5, 4, P.belly); pattern(c, L, P, 0, -7, 6.5, 8, t); c.restore(); // bent forward
    back(c, L, P, -3, -23, 5, -25, t, false);
    if (L.stitches) stitches(c, -1, -22, 4, -14, P.dark);
    limb(c, [5, -23 - bob, 8, -25 - bob], 2.6, P.body); // a neck, pushed forward
    c.save(); c.translate(10, -26 - bob); c.rotate(tilt); headAt(c, L, P, e, t, 0, 0, 6); c.restore();
    arm(5, P.body, 1.5);
    return 34;
}

function crawler(c, L, P, e, t, sw, moving) {
    const n = L.legs / 2;
    const leg = (i, side, col) => {
        const spread = i - (n - 1) / 2, hx = -3 + spread * 2.4, ph = moving ? Math.sin((e.walk ?? 0) * 8 + i * 1.3 + (side > 0 ? 0 : 2)) : 0;
        const kx = hx + spread * 3.5 + ph, ky = -16 - (side > 0 ? 1.2 : 0) - Math.abs(ph) * 1.5, fx = hx + spread * 6.5 + ph * 2.5;
        limb(c, [hx, -8, kx, ky, fx, side > 0 ? -0.5 : 0], side > 0 ? 1.2 : 1.5, col);
        if (side < 0) foot(c, L, P, fx, 0);
    };
    back(c, L, P, -10, -14, 3, -15, t, true);
    for (let i = 0; i < n; i++) leg(i, 1, P.dark);
    if (L.tail) tail(c, L, P, -11, -9, t);
    round(c, -3, -9, 10, 6.5, P.body);
    ell(c, -3, -7, 7, 3, P.belly);
    pattern(c, L, P, -3, -9, 10, 6.5, t);
    back(c, L, P, -10, -14, 3, -15, t, false);
    if (L.stitches) stitches(c, -8, -12, 0, -10, P.dark);
    for (let i = 0; i < n; i++) leg(i, -1, P.body);
    headAt(c, L, P, e, t, 8, -9.5, 5.5);
    return 20;
}

/** Many short legs down a long, low body. */
function centipede(c, L, P, e, t, sw, moving) {
    const segs = L.legs || 8, wv = moving ? 8 : 2;
    back(c, L, P, -14, -9, 8, -9, t, true);
    if (L.tail) tail(c, L, P, -17, -5, t);
    for (let i = segs - 1; i >= 0; i--) {
        const x = -15 + i * (24 / segs), y = -5 - Math.sin(t * wv - i * 0.8) * 0.8, r = 3.2 + (i === segs - 1 ? 0.6 : 0), ph = Math.sin(t * wv * 1.5 - i);
        limb(c, [x, y, x - 1 + ph, y + 3, x - 2 + ph * 1.5, 0], 0.8, P.dark);
        round(c, x, y - 1, r, r * 0.85, i % 2 ? P.body : P.second);
        limb(c, [x + 1, y, x + 2 - ph, y + 3, x + 3 - ph * 1.5, 0], 0.9, P.dark);
        if (i === Math.floor(segs / 2)) pattern(c, L, P, x, y - 1, r, r * 0.85, t);
    }
    back(c, L, P, -14, -9, 8, -9, t, false);
    headAt(c, L, P, e, t, 12, -8, 5);
    return 16;
}

function serpent(c, L, P, e, t, sw, moving) {
    const segs = 13;
    back(c, L, P, -8, -10, 8, -10, t, true);
    if (L.tail && ["fish", "fluke", "spiked", "stinger"].includes(L.tail)) tail(c, L, P, -17, -4, t);
    for (let i = 0; i < segs; i++) {
        const k = i / segs, x = -16 + i * 2.4, y = -4 - Math.sin(t * (moving ? 6 : 3) - i * 0.6) * 1.8, r = 2.4 + k * 2.6;
        ell(c, x, y - r + 1, r, r, i % 3 === 0 ? P.dark : P.body);
        ell(c, x, y + 0.2, r * 0.7, r * 0.35, P.belly);
        if (L.spikes && i % 2) poly(c, [x - 1, y - r * 2 + 1, x + 1, y - r * 2 + 1, x, y - r * 2 - 2], P.light);
    }
    pattern(c, L, P, 4, -6, 9, 3.5, t);
    back(c, L, P, -6, -10, 8, -11, t, false);
    const heads = L.heads;
    for (let h = 0; h < heads; h++) {
        const off = heads === 1 ? 0 : (h - 1), hx = 17 + off * 2, hy = -16 - (off === 0 ? 3 : 0) + Math.sin(t * 2.5 + h * 2) * 1.5;
        limb(c, [14, -6, 15 + off * 4, -11, hx, hy], 5, P.body);
        headAt(c, L, P, e, t, hx + 1, hy, 5.2);
        if (L.mood !== "cute" && Math.sin(t * 5 + h) > 0.7) limb(c, [hx + 7, hy + 1.5, hx + 10, hy + 1, hx + 11, hy + 2], 0.6, ink(P, "#ff4a7a")); // a flicking tongue
    }
    return 26;
}

function floater(c, L, P, e, t) {
    const bob = Math.sin(t * 2) * 2, y0 = -10 - bob;
    back(c, L, P, -8, y0 - 16, 8, y0 - 16, t, true);
    if (L.traits?.feet === "tentacles" || L.tags.includes("water") || L.mood === "scary" || (L.seed & 1)) for (let i = 0; i < 6; i++) { // tentacles
        const x = -7 + i * 2.8;
        limb(c, [x, y0 - 4, x + Math.sin(t * 2.5 + i) * 2, y0 + 3, x + Math.sin(t * 2.5 + i + 1) * 3, y0 + 9], 1.8, i % 2 ? P.body : P.dark);
    } else { // a ghost's skirt
        c.fillStyle = P.body; c.beginPath(); c.moveTo(-10, y0 - 8);
        for (let i = 0; i <= 5; i++) c.quadraticCurveTo(-10 + i * 4 - 2, y0 + 4 + Math.sin(t * 4 + i) * 1.5, -10 + i * 4, y0 + 1);
        c.lineTo(10, y0 - 8); c.fill();
    }
    round(c, 0, y0 - 9, 10.5, 9.5, P.body);
    pattern(c, L, P, 0, y0 - 9, 10.5, 9.5, t);
    ell(c, -3, y0 - 13, 4, 3, "rgba(255,255,255,.25)");
    back(c, L, P, -8, y0 - 16, 8, y0 - 16, t, false);
    if (L.stitches) stitches(c, -5, y0 - 4, 5, y0 - 4, P.dark);
    belly(c, L, P, 0, y0 - 3, 6, t);
    if (L.traits?.head === "threeSkulls") for (const s of [-1, 1]) { round(c, s * 8, y0 - 15, 4, 4, P.body); face(c, L, P, s * 8 + 0.5, y0 - 15, 4, t + s, e); }
    headTop(c, L, P, 0, y0 - 12, 7, t, true);
    face(c, L, P, 1, y0 - 9, 8, t, e);
    headTop(c, L, P, 0, y0 - 12, 7, t);
    return 30 + bob;
}

function winged(c, L, P, e, t) {
    const bob = Math.sin(t * 3) * 1.5, y0 = -14 - bob, f = Math.sin(t * 9), style = L.wingStyle;
    const feathers = (side, col) => { for (let i = 0; i < 3; i++) { c.save(); c.translate(side * 2, y0 - 1); c.rotate(side * (-0.9 + i * 0.45 - f * 0.5)); ell(c, side * 7, 0, 7 - i, 2.6, i === 1 ? P.second : col); c.restore(); } };
    const wing = (side, col) => {
        if (style === "featherWings") { feathers(side, col); return; }
        if (style === "bugWings") { c.globalAlpha *= 0.65; for (const a of [-0.5, 0.2]) { c.save(); c.translate(side * 2, y0 - 2); c.rotate(side * (a - f * 0.4)); ell(c, side * 8, 0, 8, 2.6, ink(P, "#e8f6ff")); c.restore(); } c.globalAlpha /= 0.65; return; }
        const tip = -12 - f * 7;
        c.fillStyle = style === "dragonWings" ? P.second : col; c.beginPath(); c.moveTo(0, y0);
        c.lineTo(side * 7, y0 + tip * 0.5); c.lineTo(side * 18, y0 + tip); c.lineTo(side * 15, y0 + 2);
        c.quadraticCurveTo(side * 11, y0 + 1, side * 9, y0 + 5); c.quadraticCurveTo(side * 6, y0 + 2, side * 3, y0 + 5); c.closePath(); c.fill();
    };
    wing(-1, P.dark);
    for (const dx of [-2, 2]) { limb(c, [dx, y0 + 5, dx, y0 + 9], 1, P.dark); foot(c, L, P, dx, y0 + 9.5); }
    if (L.tail) tail(c, L, P, -4, y0 + 3, t);
    round(c, 0, y0, 6.5, 7, P.body);
    ell(c, 0.5, y0 + 2, 4, 4, P.belly);
    pattern(c, L, P, 0, y0, 6.5, 7, t);
    back(c, L, P, -4, y0 - 6, 4, y0 - 6, t, false);
    wing(1, P.light);
    belly(c, L, P, 0.5, y0 + 2, 5, t);
    headTop(c, L, P, 0.5, y0 - 3, 5, t, true);
    face(c, L, P, 1, y0 - 1.5, 5.5, t, e);
    headTop(c, L, P, 0.5, y0 - 3, 5, t);
    return 30;
}

/** A fish: a round body, fins and a tail; it hovers just off the ground, swimming in the air. */
function fish(c, L, P, e, t, sw, moving) {
    const bob = Math.sin(t * 2.2) * 1.2, y0 = -9 - bob, wig = Math.sin(t * (moving ? 10 : 4));
    back(c, L, P, -6, y0 - 7, 6, y0 - 7, t, true);
    poly(c, [-10, y0, -17, y0 - 6 + wig * 2, -15, y0 + wig, -17, y0 + 6 + wig * 2], P.dark); // tail fin
    round(c, 0, y0, 11, 7.5, P.body);
    ell(c, 1, y0 + 3, 8, 3.5, P.belly);
    pattern(c, L, P, 0, y0, 11, 7.5, t);
    for (let i = 0; i < 3; i++) { c.strokeStyle = P.dark; c.lineWidth = 0.5; c.beginPath(); c.arc(-2 + i * 2.5, y0, 5, -0.6, 0.6); c.stroke(); } // gills, scales
    poly(c, [-1, y0 + 2, 3, y0 + 3, -2 + wig, y0 + 7], P.accent); // a side fin
    if (!L.back) poly(c, [-6, y0 - 6, 3, y0 - 7, -4, y0 - 12], P.accent);
    back(c, L, P, -6, y0 - 7, 6, y0 - 7, t, false);
    headTop(c, L, P, 6, y0 - 2, 5, t, true);
    face(c, L, P, 6.5, y0 - 1, 5.5, t, e);
    headTop(c, L, P, 6, y0 - 2, 5, t);
    if (moving && Math.sin(t * 3) > 0.6) ell(c, 12, y0 - 4 - ((t * 2) % 1) * 4, 0.9, 0.9, "rgba(200,235,255,.8)"); // a bubble
    return 22;
}

/** A soft body under a big spiral shell, like a snail. */
function shell(c, L, P, e, t, sw, moving) {
    const stretch = moving ? Math.sin((e.walk ?? 0) * 5) * 1 : 0;
    if (L.traits?.feet === "tentacles") for (let i = 0; i < 4; i++) limb(c, [-6 + i * 4, -2, -7 + i * 4 + Math.sin(t * 3 + i) * 2, 1], 1.6, P.dark);
    c.fillStyle = P.body; c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-12, -6, -4, -5); c.lineTo(9 + stretch, -6); c.quadraticCurveTo(13 + stretch, -3, 12 + stretch, 0); c.closePath(); c.fill(); // the foot
    ell(c, 0, -1, 11, 1.5, P.dark);
    const col = L.traits?.head === "pumpkin" ? ink(P, "#ff8a1a") : L.traits?.pattern === "bricks" ? P.light : P.second;
    round(c, -3, -12, 9.5, 9, col);
    c.strokeStyle = P.dark; c.lineWidth = 0.9; c.beginPath(); for (let a = 0; a < 15; a += 0.25) c.lineTo(-3 + Math.cos(a) * a * 0.55, -12 + Math.sin(a) * a * 0.52); c.stroke();
    pattern(c, L, P, -3, -12, 9.5, 9, t);
    back(c, L, P, -9, -20, 3, -21, t, false);
    limb(c, [8 + stretch, -4, 10 + stretch, -10], 4, P.body);
    const hx = 11 + stretch, hy = -12;
    for (const s of [-1, 1]) { limb(c, [hx, hy - 2, hx + 2 + s, hy - 7], 0.7, P.body); ell(c, hx + 2 + s, hy - 7.5, 1, 1, P.body); } // eye stalks
    face(c, { ...L, traits: { ...L.traits, head: null } }, P, hx + 1, hy, 4.5, t, e);
    headTop(c, { ...L, ears: null, horns: null, antennae: false }, P, hx, hy, 4.5, t);
    return 24;
}

/** Squat, with big back legs, always ready to hop. */
function hopper(c, L, P, e, t, sw, moving) {
    const hop = moving ? Math.abs(Math.sin((e.walk ?? 0) * 3)) * 4 : Math.max(0, Math.sin(t * 2.5)) ** 8 * 2, y0 = -hop;
    back(c, L, P, -7, y0 - 18, 5, y0 - 18, t, true);
    if (L.tail) tail(c, L, P, -9, y0 - 8, t);
    const legs = (col, dx) => { limb(c, [-5 + dx, y0 - 7, -10 + dx, y0 - 4 + hop * 0.3, -6 + dx, y0 + hop], 3.4, col); limb(c, [-6 + dx, y0 + hop, -2 + dx, hop > 0.5 ? y0 + hop : 0], 2, col); foot(c, L, P, -2 + dx, hop > 0.5 ? y0 + hop : 0); };
    legs(P.dark, 2);
    round(c, 0, y0 - 10, 9.5, 8.5, P.body);
    ell(c, 1.5, y0 - 7, 6, 5, P.belly);
    pattern(c, L, P, 0, y0 - 10, 9.5, 8.5, t);
    back(c, L, P, -7, y0 - 17, 5, y0 - 18, t, false);
    legs(P.body, 0);
    limb(c, [5, y0 - 6, 7, y0 - 2, 7.5, y0], 2, P.body); // a little arm
    belly(c, L, P, 2, y0 - 9, 6, t);
    headTop(c, L, P, 3, y0 - 17, 6, t, true);
    face(c, L, P, 4, y0 - 15, 7, t, e);
    headTop(c, L, P, 3, y0 - 17, 6, t);
    return 26 + hop + (L.ears === "bunny" ? 8 : 0);
}

/** Blocks piled into a walking giant: square limbs, a square head. */
function golem(c, L, P, e, t, sw) {
    const bob = Math.abs(sw) * 0.8, sq = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x - w / 2, y - h / 2, w, h); c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x - w / 2, y + h / 2 - h * 0.18, w, h * 0.18); c.fillStyle = "rgba(255,255,255,.14)"; c.fillRect(x - w / 2, y - h / 2, w, h * 0.15); };
    back(c, L, P, -7, -28 - bob, 6, -28 - bob, t, true);
    if (L.tail) tail(c, L, P, -6, -12, t);
    sq(-4 + sw * 2, -5, 5, 10, P.dark); foot(c, L, P, -4 + sw * 2, 0);
    sq(-11, -16 - bob, 5, 13, P.dark); // far arm
    sq(0, -19 - bob, 15, 13, P.body);
    pattern(c, L, P, 0, -19 - bob, 7.5, 6.5, t);
    sq(4 - sw * 2, -5, 5.5, 10, P.body); foot(c, L, P, 4 - sw * 2, 0);
    back(c, L, P, -7, -26 - bob, 6, -26 - bob, t, false);
    belly(c, L, P, 1, -19 - bob, 7, t);
    if (L.traits?.held === "sword" || L.traits?.held === "bow") held(c, L, P, 11, -9 - bob, t);
    sq(10, -15 - bob, 5.5, 13, P.body); // near arm
    if (L.traits?.held === "shield" || L.traits?.held === "fists") held(c, L, P, 11, -9 - bob, t);
    if (L.traits?.head === "pumpkin" || L.heads > 1) headAt(c, L, P, e, t, 1, -31 - bob, 6);
    else {
        headTop(c, L, P, 1, -31 - bob, 6, t, true);
        sq(1, -31 - bob, 11, 10, P.body);
        face(c, L, P, 2.5, -31 - bob, 6, t, e);
        headTop(c, L, P, 1, -31 - bob, 6, t);
    }
    return 40;
}

/** An object come to life: a chest, a fridge, a toilet, a TV… with legs and a face. */
function box(c, L, P, e, t, sw) {
    const bob = Math.abs(sw) * 0.8, kind = L.box, own = !!L.skin; // of a kind with a skin of its own: the whole object is made of it
    const wood = own ? P.body : ink(P, "#9a6a3a"), white = own ? P.body : ink(P, "#eef0f2"), roof = own ? P.dark : ink(P, "#3a2a1e");
    const legs = (h, w) => { if (L.legless) return; for (const [dx, col] of [[-w, P.dark], [w, P.dark]]) { limb(c, [dx, -h, dx + sw * (dx > 0 ? -2 : 2), -h * 0.5, dx + sw * (dx > 0 ? -2.5 : 2.5), 0], L.traits?.feet === "chairLegs" ? 1.4 : 2.6, L.traits?.feet === "chairLegs" ? wood : col); foot(c, L, P, dx + sw * (dx > 0 ? -2.5 : 2.5), 0); } };
    const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    back(c, L, P, -8, -22 - bob, 8, -22 - bob, t, true);
    if (L.tail) tail(c, L, P, -9, -8 - bob, t);
    const shade = (x, y, w, h) => { const g = c.createLinearGradient(x, y, x + w, y); g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(1, "rgba(0,0,0,.22)"); if (skin) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const q = Math.max(w, h) / 2; skin.paint(c, x + w / 2, y + h / 2, q, q, skin); c.restore(); } rect(x, y, w, h, g); };
    let fx = 2, fy = -15 - bob, fr = 6, h = 26;
    switch (kind) {
        case "chest": { // the lid is its mouth: it snaps at you
            legs(6, 5); const open = Math.max(0, Math.sin(t * 2.4)) * 0.5;
            rect(-9, -16 - bob, 18, 10, wood); shade(-9, -16 - bob, 18, 10); rect(-9, -12 - bob, 18, 1.2, ink(P, "#ffd23a"));
            ell(c, 0, -16 - bob, 8, 2 + open * 6, P.mouth); for (let i = 0; i < 6; i++) poly(c, [-7 + i * 2.8, -16 - bob, -5.6 + i * 2.8, -16 - bob, -6.3 + i * 2.8, -14 - bob], ink(P, "#fffaf0"));
            ell(c, 0, -17 - bob, 4, 1.4, ink(P, "#ff5a8a"));
            c.save(); c.translate(-9, -16 - bob); c.rotate(-open); rect(0, -5, 18, 5, wood); shade(0, -5, 18, 5); rect(0, -1.2, 18, 1.2, ink(P, "#ffd23a")); c.restore();
            fx = 2; fy = -21 - bob - open * 8; fr = 4.5; h = 26;
            const L2 = { ...L, mouth: "none" }; headTop(c, L2, P, fx, fy, fr, t, true); face(c, L2, P, fx, fy + 1, fr, t, e); headTop(c, L2, P, fx, fy, fr, t);
            return h + open * 8;
        }
        case "house": { // a little house come alive: lit windows for eyes, the door a mouth of teeth, a straw roof
            legs(5, 6);
            rect(-10, -24 - bob, 20, 19, own ? P.body : ink(P, "#6a4a30")); shade(-10, -24 - bob, 20, 19);
            for (let i = 0; i < 4; i++) rect(-10, -21 - bob + i * 4.5, 20, 0.4, ink(P, "#4a3220"));
            rect(5, -35 - bob, 3, 7, ink(P, "#4a3a32"));
            poly(c, [-13, -23 - bob, 13, -23 - bob, 0, -36 - bob], roof);
            for (let i = 0; i < 10; i++) limb(c, [-12.5 + i * 2.7, -23.5 - bob, -12.8 + i * 2.7 + Math.sin(t * 2 + i) * 0.3, -21 - bob - (i % 2)], 0.6, ink(P, "#5a4428"));
            const blink = ((t * 0.3 + rand(L.seed, 1) * 3) % 3) < 0.1;
            for (const dx of [-6.5, 3]) { rect(dx, -19 - bob, 3.6, blink ? 0.6 : 3.6, ink(P, "#ffcf4a")); if (!blink) { glowDot(c, dx + 1.8, -17.2 - bob, 2, "#ffb02e"); rect(dx + 1.55, -19 - bob, 0.5, 3.6, ink(P, "#2a1a10")); } }
            maw(c, P, 0, -10 - bob, 4.2, 4.2, t, { sharp: true, teeth: 5, seed: L.seed, lip: "#2a1208", snap: snapOf(e) });
            return 38;
        }
        case "fridge": legs(4, 5); rect(-8, -32 - bob, 16, 28, white); shade(-8, -32 - bob, 16, 28); rect(-8, -22 - bob, 16, 0.8, ink(P, "#b8bcc2")); rect(5, -30 - bob, 1.2, 6, ink(P, "#9aa0a8")); rect(5, -19 - bob, 1.2, 9, ink(P, "#9aa0a8")); ell(c, -4, -12 - bob, 1.2, 1.2, ink(P, "#ff5a5a")); ell(c, -1, -9 - bob, 1.2, 1.2, ink(P, "#5ac8ff")); fy = -27 - bob; fr = 5; h = 34; break;
        case "wardrobe": legs(4, 6); rect(-10, -34 - bob, 20, 30, wood); shade(-10, -34 - bob, 20, 30); rect(-0.4, -33 - bob, 0.8, 28, ink(P, "#5a3a1a")); { const gap = Math.max(0, Math.sin(t * 0.8)) * 1.5; rect(-0.75 - gap / 2, -30 - bob, gap + 1.5, 20, ink(P, "#0a0606")); if (gap > 0.6) { glowDot(c, 0, -24 - bob, 0.5, P.glow); ell(c, 0, -24 - bob, 0.5, 0.5, ink(P, "#ffe14a")); } } fy = -40 - bob; fr = 4.5; h = 44; break;
        case "tv": legs(5, 4); rect(-10, -24 - bob, 20, 15, own ? P.body : ink(P, "#3a3430")); shade(-10, -24 - bob, 20, 15); for (const s of [-1, 1]) limb(c, [s * 2, -24 - bob, s * 6, -30 - bob], 0.5, ink(P, "#555")); fy = -16.5 - bob; fr = 7.5; h = 31; { const L2 = { ...L, eyes: { n: 2, style: "screen" } }; face(c, L2, P, 0, fy, fr, t, e); headTop(c, { ...L2, traits: { ...L.traits, head: null } }, P, 0, -24 - bob, 4, t); return h; } 
        case "stove": legs(4, 5); rect(-9, -22 - bob, 18, 18, white); shade(-9, -22 - bob, 18, 18); rect(-7, -16 - bob, 14, 9, ink(P, "#2a2a2e")); for (const dx of [-4, 4]) { ell(c, dx, -22.5 - bob, 3, 0.9, ink(P, "#333")); glowDot(c, dx, -23 - bob, 1.2, "#ff6a1a"); } fy = -11.5 - bob; fr = 5; h = 26; break;
        case "toilet": legs(3, 4); rect(-4, -14 - bob, 9, 10, white); shade(-4, -14 - bob, 9, 10); ell(c, 2, -14 - bob, 8, 3, white); rect(-8, -28 - bob, 6, 13, white); shade(-8, -28 - bob, 6, 13); { const open = Math.max(0, Math.sin(t * 2)) * 0.9; c.save(); c.translate(-6, -15 - bob); c.rotate(-open); ell(c, 8, 0, 8, 1.4, ink(P, "#d8dadc")); c.restore(); } fy = -22 - bob; fr = 3.5; h = 30; { const L2 = { ...L, mouth: "none" }; face(c, L2, P, -5, fy, fr, t, e); ell(c, 2, -14 - bob, 5, 1.4, P.mouth); return h; }
        case "bed": legs(3, 8); rect(-14, -11 - bob, 28, 7, wood); rect(-13, -14 - bob, 26, 4, ink(P, "#5a7ad8")); rect(-14, -18 - bob, 3, 14, wood); ell(c, 8, -15 - bob, 4.5, 2.5, white); fx = 8; fy = -18 - bob; fr = 4.5; h = 22; break;
        case "sofa": legs(3, 8); rect(-12, -14 - bob, 24, 9, P.body); rect(-12, -21 - bob, 24, 8, P.body); shade(-12, -21 - bob, 24, 16); for (const dx of [-12, 9]) rect(dx, -17 - bob, 3, 11, P.dark); for (const dx of [-8, 0]) rect(dx, -14 - bob, 7.5, 2, P.light); fy = -17 - bob; fr = 5.5; h = 24; break;
        case "table": legs(8, 9); rect(-13, -12 - bob, 26, 3, wood); shade(-13, -12 - bob, 26, 3); rect(-11, -9 - bob, 22, 3, wood); fy = -17 - bob; fr = 4.5; h = 22; break;
        case "piano": legs(6, 7); rect(-11, -22 - bob, 22, 16, own ? P.dark : ink(P, "#1a1416")); shade(-11, -22 - bob, 22, 16); fy = -14 - bob; fr = 8; h = 26; { const L2 = { ...L, mouth: "keys" }; face(c, L2, P, 0, fy, fr, t, e); headTop(c, L2, P, 0, -20 - bob, 5, t); return h; }
        case "bookshelf": legs(4, 6); rect(-9, -30 - bob, 18, 26, wood); shade(-9, -30 - bob, 18, 26); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) rect(-8 + i * 2.7, -28 - bob + j * 12 + (j ? 5 : 0), 2.2, 6, ink(P, ["#a33", "#36a", "#3a6", "#a83", "#636", "#2a7a8a"][(i + j * 2) % 6])); fy = -17 - bob; fr = 5; h = 34; break;
        case "tnt": legs(4, 4); for (let i = 0; i < 3; i++) { rect(-7 + i * 4.8, -24 - bob, 4.4, 20, ink(P, "#d8312a")); shade(-7 + i * 4.8, -24 - bob, 4.4, 20); } rect(-7.5, -16 - bob, 15, 5, white); c.fillStyle = ink(P, "#111"); c.font = "bold 4px monospace"; c.textAlign = "center"; c.fillText("TNT", 0, -12.2 - bob); fy = -20 - bob; fr = 4; h = 30; break;
        default: legs(5, 5); rect(-9, -24 - bob, 18, 19, P.body); shade(-9, -24 - bob, 18, 19); fy = -16 - bob; fr = 6; h = 28;
    }
    pattern(c, L, P, 0, fy + 6, 6, 4, t);
    back(c, L, P, -8, h * -0.9 - bob, 8, h * -0.9 - bob, t, false);
    belly(c, L, P, 0, fy + 8, 6, t);
    headTop(c, L, P, fx, -h + 4 - bob, 5, t, true);
    face(c, L, P, fx, fy, fr, t, e);
    headTop(c, L, P, fx, -h + 4 - bob, 5, t);
    return h;
}

/** A tall one's look before builds existed (and for any tall monster without one). */
const TALL_PLAIN = { build: "thin", legs: "straight", tone: "shadow", arms: 2, legLen: 1, armLen: 1, torso: 1, neck: 0.5, lean: 0 };

/**
 * Tall and thin, an object for a head, swaying slowly. Its build (L.tall, from
 * tallBuild in engine.js) picks the body (thin, bare bones, a long coat, a robe,
 * hunched, broad-shouldered), the legs (straight, bent back like a bird's, stilts,
 * three, or no legs, just trailing rags), two or four arms, and how long its legs,
 * body, arms and neck are.
 */
function stalker(c, L, P, e, t, sw, moving) {
    const V = { ...TALL_PLAIN, ...L.tall };
    const step = moving ? Math.sin((e.walk ?? 0) * 2.5) : 0, sway = Math.sin(t * 0.8 + L.seed) * 1.5, pose = L.seed % 3; // 0 upright, 1 arms to the ground, 2 leaning in
    const float = V.legs === "tendrils" ? Math.sin(t * 1.3 + L.seed) * 1.2 - 3 : 0; // no legs: it hovers
    const legH = Math.round(42 * V.legLen), hipY = -legH + float, torso = 17 * V.torso;
    const shY = hipY - torso, neckY = shY - 1 - 9 * V.neck, hy = neckY - 4;
    const wide = V.build === "broad" ? 1.6 : V.build === "bones" ? 0.8 : 1;
    const hunch = V.build === "hunched" ? 3 : 0; // its head and shoulders hang forward
    c.save(); c.rotate(Math.sin(t * 0.6 + L.seed) * 0.025 + (pose === 2 ? 0.1 : 0) + V.lean);

    // Legs
    const legCol = s => s < 0 ? P.dark : P.body;
    switch (V.legs) {
        case "bent": for (const s of [-1, 1]) limb(c, [s * 2.4, hipY, s * 2 + 4, hipY * 0.55, s * 2 - 1 + step * s * 3, hipY * 0.22, s * 2 + 1.5 + step * s * 5, 0], 2, legCol(s)); break; // knees bend back, like a bird's
        case "stilts": for (const s of [-1, 1]) { limb(c, [s * 2.2, hipY, s * 2.6 + step * s * 4, 0], 1.1, legCol(s)); c.fillStyle = P.dark; c.fillRect(s * 2.6 + step * s * 4 - 1.6, -1, 3.2, 1.2); } break;
        case "three": for (const s of [-1, 0, 1]) limb(c, [s * 2.2, hipY, s * 4 + step * s * 3, hipY * 0.5, s * 3 + step * s * 5 + (s ? 0 : step * 2), 0], 1.8, s < 0 ? P.dark : P.body); break;
        case "tendrils": for (let i = 0; i < 5; i++) { // rags and tendrils trailing under it
            const x0 = -4 + i * 2, w = Math.sin(t * 2 + i * 1.7 + L.seed);
            limb(c, [x0, hipY, x0 + w * 1.5, hipY * 0.6, x0 - w * 2, hipY * 0.25, x0 + w * 1.2, -1 + float * 0.3], 1.1 - i % 2 * 0.3, i % 2 ? P.dark : P.body);
        } break;
        default: for (const s of [-1, 1]) limb(c, [s * 2.4, hipY, s * 3.4 + step * s * 3, hipY / 2, s * 2 + step * s * 5, 0], 2.2, legCol(s));
    }

    back(c, L, P, -3, shY - 1, 3, shY - 1, t, true);
    if (L.tail) tail(c, L, P, -3, hipY + 2, t);

    // Body
    const midY = (shY + hipY) / 2, rx = 4.8 * wide, ry = torso / 2 + 0.5;
    switch (V.build) {
        case "bones": { // nothing but a spine and a ribcage
            limb(c, [0, hipY, 0.5, shY], 1.4, P.light);
            for (let i = 0; i < 5; i++) { const y = shY + 2 + i * (torso - 4) / 5, w = 3.6 - Math.abs(i - 1.5) * 0.4; c.strokeStyle = P.light; c.lineWidth = 0.7; c.beginPath(); c.ellipse(0, y + 1, w, 1.4, 0, Math.PI * 1.05, Math.PI * 1.95, true); c.stroke(); }
            ell(c, 0, hipY, 3.2, 1.6, P.light); // the hips
            break;
        }
        case "coat": { // a long dark coat, open over a shirt and tie
            poly(c, [-4.5, shY, 4.5, shY, 6.5, hipY + legH * 0.45, -6.5, hipY + legH * 0.45], P.dark);
            poly(c, [-1.6, shY, 1.6, shY, 0.9, hipY + 2, -0.9, hipY + 2], ink(P, "#e8e4da"));
            poly(c, [-0.6, shY + 0.5, 0.6, shY + 0.5, 0.9, shY + torso * 0.6, 0, shY + torso * 0.7, -0.9, shY + torso * 0.6], P.accent);
            for (let i = 0; i < 3; i++) ell(c, 2.2, shY + 4 + i * 4, 0.45, 0.45, P.light);
            break;
        }
        case "robe": { // a hooded robe, flaring to the ground (or to ragged ends, if it hovers)
            const hem = V.legs === "tendrils" ? hipY + legH * 0.35 : -1;
            const pts = [-3.5, shY, 3.5, shY]; // shoulders, then the hem from right to left, jagged
            for (let i = 6; i >= 0; i--) pts.push(-7 + i * (14 / 6), hem + (i % 2 ? 2.5 : 0) + Math.sin(t * 2 + i) * 0.5);
            poly(c, pts, P.dark);
            limb(c, [-1.5, shY + 2, -2.5, hem], 0.4, P.body); limb(c, [1.5, shY + 2, 2, hem], 0.4, P.body); // folds
            break;
        }
        case "broad": { // shoulders far too wide for it
            poly(c, [-7.5, shY, 7.5, shY, 3, hipY, -3, hipY], P.body);
            const g = c.createLinearGradient(-7.5, 0, 7.5, 0); g.addColorStop(0, "rgba(255,255,255,.15)"); g.addColorStop(1, "rgba(0,0,0,.25)");
            poly(c, [-7.5, shY, 7.5, shY, 3, hipY, -3, hipY], g);
            break;
        }
        case "hunched": {
            ell(c, 0, midY, rx, ry, P.body);
            ell(c, -1.5, shY + 3, 5, 4.5, P.body); // the hump
            pattern(c, L, P, 0, midY, rx, ry, t);
            break;
        }
        default: {
            ell(c, 0, midY, rx, ry, P.body);
            pattern(c, L, P, 0, midY, rx, ry, t);
            for (let i = 0; i < 4; i++) limb(c, [-3, shY + 4 + i * 2.5, 3, shY + 4 + i * 2.5], 0.5, P.light); // ribs
        }
    }
    if (L.stitches) stitches(c, -2, midY, 2, midY + 4, P.light);

    // Arms: two, or four (a second, shorter pair lower down)
    const reach = 33 * V.armLen, sx = 4 * wide;
    for (let pair = 0; pair < (V.arms === 4 ? 2 : 1); pair++) {
        const y0 = shY + pair * 5, len = pair ? reach * 0.6 : reach;
        for (const s of [-1, 1]) {
            const hx = s * (6 + pair * 3) * wide + hunch + sway * (s > 0 ? 1 : 0.6) + (pose === 1 && !pair ? s * 2 : 0);
            const hy2 = pose === 1 && !pair ? -3 : Math.min(-2, y0 + len);
            limb(c, [s * sx, y0, s * (sx + 3.5), y0 + len * 0.45, hx, hy2], pair ? 1.2 : 1.6, s < 0 ? P.dark : P.body);
            for (let k = 0; k < 4; k++) limb(c, [hx, hy2, hx + s * (k - 1.5) * 0.9, hy2 + 4 + (k % 2)], 0.45, P.body); // long fingers
        }
    }
    back(c, L, P, -3, shY - 1, 3, shY - 2, t, false);
    if (L.traits?.held) held(c, L, P, 6 + sway, Math.min(-4, shY + reach), t);
    const hx = sway * 0.5 + hunch;
    limb(c, [hunch * 0.5, shY - 1, hx, neckY], 1.6, P.body);
    c.save(); c.translate(hx, hy + 4); c.scale(1.6, 1.6); c.translate(-hx, -hy - 4); // a big head: the thing everyone notices
    tallHead(c, L, P, hx, hy, t);
    c.restore();
    if (!["skull", "pumpkin", "mask", "moon"].includes(L.head) && L.eyes.n) face(c, { ...L, mouth: "none", traits: { ...L.traits, nose: null, jaw: null } }, P, hx, (shY + neckY) / 2 - 1, 3, t, e); // eyes in the dark of its neck
    if (L.ears || L.horns) headTop(c, L, P, hx, hy, 4, t);
    c.restore();
    return Math.round(-hy + 16);
}

/** The object a tall one has for a head, centred on (hx, hy). */
function tallHead(c, L, P, hx, hy, t) {
    switch (L.head) {
        case "lamp": {
            limb(c, [hx, hy + 4, hx, hy - 1, hx + 4, hy - 3], 0.8, "#333");
            poly(c, [hx + 1.5, hy - 3, hx + 6.5, hy - 3, hx + 7.5, hy, hx + 0.5, hy], "#2a2a2a");
            const on = Math.sin(t * 7 + L.seed) > -0.8 ? 1 : 0.2; // it flickers
            afterwards(c, cc => {
                cc.globalAlpha *= on;
                const g = cc.createLinearGradient(hx + 4, hy, hx + 4, hy + 16); g.addColorStop(0, "rgba(255,240,180,.5)"); g.addColorStop(1, "rgba(255,240,180,0)");
                cc.fillStyle = g; cc.beginPath(); cc.moveTo(hx + 1, hy); cc.lineTo(hx + 7, hy); cc.lineTo(hx + 12, hy + 16); cc.lineTo(hx - 4, hy + 16); cc.fill();
            });
            ell(c, hx + 4, hy + 0.5, 2, 1.2, on > 0.5 ? "#fff6c8" : "#6a6450");
            break;
        }
        case "tv": {
            c.fillStyle = "#2a2622"; c.fillRect(hx - 6, hy - 5, 12, 9);
            c.fillStyle = "#9aa"; c.fillRect(hx - 4.8, hy - 3.8, 9.6, 6.6);
            for (let i = 0; i < 18; i++) { c.fillStyle = rand(Math.floor(t * 12), i) > 0.5 ? "#e8eef0" : "#3a4446"; c.fillRect(hx - 4.8 + rand(i, Math.floor(t * 12)) * 9, hy - 3.8 + rand(i + 5, Math.floor(t * 12)) * 6, 1.2, 0.8); }
            if (Math.sin(t * 0.9 + L.seed) > 0.7) { ell(c, hx - 1.5, hy - 1, 0.8, 0.8, "#111"); ell(c, hx + 1.5, hy - 1, 0.8, 0.8, "#111"); } // a face on the screen, now and then
            limb(c, [hx - 2, hy - 5, hx - 5, hy - 10], 0.5, "#444"); limb(c, [hx + 2, hy - 5, hx + 5, hy - 10], 0.5, "#444");
            break;
        }
        case "radio": {
            c.fillStyle = "#5a3a22"; c.fillRect(hx - 5.5, hy - 4, 11, 7.5);
            for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ell(c, hx - 3.5 + i * 1.6, hy - 2 + j * 1.6, 0.45, 0.45, "#1a120a");
            ell(c, hx + 3.2, hy - 0.5, 1.2, 1.2, "#c8b070");
            limb(c, [hx + 4, hy - 4, hx + 7, hy - 12 + Math.sin(t) * 0.5], 0.4, "#aaa");
            if (Math.sin(t * 2) > 0.5) for (let k = 1; k < 3; k++) { c.strokeStyle = `rgba(255,255,255,${0.5 / k})`; c.lineWidth = 0.4; c.beginPath(); c.arc(hx - 6, hy, k * 2, Math.PI * 0.7, Math.PI * 1.3); c.stroke(); }
            break;
        }
        case "bell": {
            const swing = Math.sin(t * 1.2) * 0.25;
            c.save(); c.translate(hx, hy - 4); c.rotate(swing);
            c.fillStyle = "#8a6a2a"; c.beginPath(); c.moveTo(-2, 0); c.quadraticCurveTo(-3, 4, -6, 8); c.lineTo(6, 8); c.quadraticCurveTo(3, 4, 2, 0); c.closePath(); c.fill();
            ell(c, Math.sin(t * 1.2 + 1) * 1.5, 8.5, 1.2, 1.2, "#3a2a10");
            c.restore();
            break;
        }
        case "cage": {
            c.strokeStyle = "#3a3a3a"; c.lineWidth = 0.5;
            for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(hx - 4 + i * 2, hy + 3); c.quadraticCurveTo(hx - 4 + i * 2, hy - 6, hx, hy - 7); c.stroke(); }
            c.beginPath(); c.ellipse(hx, hy + 3, 4.2, 1, 0, 0, 7); c.stroke();
            glowDot(c, hx, hy - 1, 1.2, "#ffe14a"); ell(c, hx, hy - 1, 1, 1, "#fff3a8");
            break;
        }
        case "hands": for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.5 + Math.sin(t * 1.5 + i) * 0.1, x2 = hx + Math.sin(a) * 9, y2 = hy - Math.cos(a) * 9 + 4; limb(c, [hx, hy + 3, x2, y2], 1.4, P.body); for (let k = 0; k < 4; k++) limb(c, [x2, y2, x2 + Math.sin(a + (k - 1.5) * 0.25) * 3, y2 - Math.cos(a + (k - 1.5) * 0.25) * 3], 0.45, P.body); } break;
        case "pumpkin": { // a carved pumpkin, lit from inside
            for (const dx of [-2.5, 0, 2.5]) ell(c, hx + dx, hy, 3.4, 4.6, ink(P, dx ? "#e8701a" : "#ff8a1a"));
            limb(c, [hx, hy - 4.5, hx + 1, hy - 6.5], 1, ink(P, "#3a6a1a"));
            for (const dx of [-1.8, 1.8]) { glowDot(c, hx + dx, hy - 1, 0.8, "#ffd23a"); poly(c, [hx + dx - 1, hy - 0.2, hx + dx + 1, hy - 0.2, hx + dx, hy - 2], ink(P, "#ffd23a")); }
            poly(c, [hx - 2.5, hy + 1.5, hx + 2.5, hy + 1.5, hx + 2, hy + 2.8, hx + 1, hy + 2, hx, hy + 3, hx - 1, hy + 2, hx - 2, hy + 2.8], ink(P, "#ffd23a"));
            break;
        }
        case "clock": { // a round wall clock whose hands spin too fast
            ell(c, hx, hy, 5, 5, ink(P, "#6a4a2a")); ell(c, hx, hy, 4.2, 4.2, ink(P, "#efe6cf"));
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillStyle = ink(P, "#2a2018"); c.fillRect(hx + Math.sin(a) * 3.5 - 0.2, hy - Math.cos(a) * 3.5 - 0.2, 0.4, 0.4); }
            const a1 = t * 3 + L.seed, a2 = t * 0.4;
            limb(c, [hx, hy, hx + Math.sin(a1) * 3.2, hy - Math.cos(a1) * 3.2], 0.35, ink(P, "#1a1410"));
            limb(c, [hx, hy, hx + Math.sin(a2) * 2.2, hy - Math.cos(a2) * 2.2], 0.6, ink(P, "#1a1410"));
            break;
        }
        case "candle": { // a fat candle, dripping wax, its flame for a face
            c.fillStyle = ink(P, "#efe4c8"); c.fillRect(hx - 3, hy - 3, 6, 8);
            for (const [dx, l] of [[-2, 3], [0.5, 5], [2.2, 2]]) limb(c, [hx + dx, hy - 3, hx + dx, hy - 3 + l], 0.9, ink(P, "#f7efd8"));
            limb(c, [hx, hy - 3, hx, hy - 4.2], 0.3, "#222");
            const fl = Math.sin(t * 9 + L.seed) * 0.4;
            glowDot(c, hx, hy - 6, 2, "#ffb02e");
            poly(c, [hx - 1.2, hy - 4.5, hx + 1.2, hy - 4.5, hx + fl, hy - 8.5], ink(P, "#ffcf3a")); ell(c, hx, hy - 5.2, 0.6, 0.8, ink(P, "#fff6c8"));
            break;
        }
        case "mask": { // a smooth white mask with a fixed smile
            ell(c, hx, hy, 4.2, 5.4, ink(P, "#f2eee6"));
            for (const s of [-1, 1]) ell(c, hx + s * 1.6, hy - 1, 1, 0.6, "#0a0808");
            c.strokeStyle = "#0a0808"; c.lineWidth = 0.4; c.beginPath(); c.arc(hx, hy + 1, 2.2, 0.3, Math.PI - 0.3); c.stroke();
            for (const s of [-1, 1]) ell(c, hx + s * 2.6, hy + 1.2, 0.7, 0.4, ink(P, "#e8a0a0"));
            break;
        }
        case "horn": { // an old gramophone horn that hums
            c.fillStyle = ink(P, "#b08a3a"); c.beginPath(); c.moveTo(hx - 1, hy + 4); c.lineTo(hx + 1, hy + 4); c.quadraticCurveTo(hx + 2, hy - 2, hx + 7, hy - 6); c.lineTo(hx - 7, hy - 6); c.quadraticCurveTo(hx - 2, hy - 2, hx - 1, hy + 4); c.fill();
            ell(c, hx, hy - 6, 7, 1.8, ink(P, "#3a2a10")); ell(c, hx, hy - 6, 5.5, 1.1, ink(P, "#1a120a"));
            if (Math.sin(t * 3) > 0) for (let k = 1; k < 3; k++) { c.strokeStyle = `rgba(255,240,200,${0.5 / k})`; c.lineWidth = 0.4; c.beginPath(); c.arc(hx, hy - 7, k * 3, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
            break;
        }
        case "moon": { // a pale crescent moon with a sleepy face
            glowDot(c, hx, hy, 3, "#fff6d0");
            c.fillStyle = ink(P, "#f4ecc0"); c.beginPath(); c.arc(hx, hy, 5, 0, 7); c.arc(hx + 2.6, hy - 1, 4.2, 0, 7, true); c.fill("evenodd");
            ell(c, hx - 2.6, hy - 0.5, 0.5, 0.3, "#3a3010");
            break;
        }
        case "lantern": { // a ship's lantern with a ghost light inside
            c.fillStyle = ink(P, "#2a2a2a"); c.fillRect(hx - 3.5, hy - 4, 7, 1); c.fillRect(hx - 3.5, hy + 3, 7, 1);
            c.strokeStyle = ink(P, "#2a2a2a"); c.lineWidth = 0.5; c.beginPath(); c.arc(hx, hy - 4.5, 2, Math.PI, 0); c.stroke();
            c.fillStyle = "rgba(160,255,200,.35)"; c.fillRect(hx - 3, hy - 3, 6, 6);
            for (const dx of [-3, 0, 3]) limb(c, [hx + dx, hy - 3, hx + dx, hy + 3], 0.4, ink(P, "#2a2a2a"));
            glowDot(c, hx, hy, 1.6, "#9cffc8"); ell(c, hx, hy + Math.sin(t * 2) * 0.6, 1, 1.3, ink(P, "#d8ffe8"));
            break;
        }
        case "camera": { // an old camera, its lens staring, its flash going off now and then
            c.fillStyle = ink(P, "#2a2a2a"); c.fillRect(hx - 5.5, hy - 3, 11, 7); c.fillRect(hx - 2, hy - 4.5, 4, 1.5);
            ell(c, hx, hy + 0.5, 2.8, 2.8, ink(P, "#555")); ell(c, hx, hy + 0.5, 1.8, 1.8, ink(P, "#0a0a1a")); ell(c, hx - 0.6, hy - 0.1, 0.5, 0.5, "#9ab");
            if (Math.sin(t * 1.1 + L.seed) > 0.97) glowDot(c, hx + 4, hy - 2, 4, "#ffffff");
            c.fillStyle = ink(P, "#ddd"); c.fillRect(hx + 3, hy - 2.5, 1.8, 1);
            break;
        }
        case "fishbowl": { // a round bowl of water with a little fish going round
            ell(c, hx, hy, 5, 4.6, "rgba(170,220,255,.45)");
            c.strokeStyle = "rgba(230,250,255,.8)"; c.lineWidth = 0.4; c.beginPath(); c.ellipse(hx, hy, 5, 4.6, 0, 0, 7); c.stroke();
            const fx = hx + Math.sin(t * 1.4 + L.seed) * 2.5, d = Math.cos(t * 1.4 + L.seed) > 0 ? 1 : -1;
            ell(c, fx, hy + 0.5, 1.3, 0.8, ink(P, "#ff8a1a")); poly(c, [fx - d * 1.2, hy + 0.5, fx - d * 2.4, hy - 0.4, fx - d * 2.4, hy + 1.4], ink(P, "#ff8a1a"));
            ell(c, hx - 2, hy - 2, 0.8, 0.5, "rgba(255,255,255,.7)");
            break;
        }
        case "umbrella": { // a black umbrella, open, where a head should be
            c.fillStyle = ink(P, "#1a1a22"); c.beginPath(); c.moveTo(hx - 7, hy + 1); c.quadraticCurveTo(hx, hy - 9, hx + 7, hy + 1);
            for (let i = 3; i >= 0; i--) c.quadraticCurveTo(hx - 7 + (i + 0.5) * 3.5, hy - 0.5, hx - 7 + i * 3.5, hy + 1);
            c.fill();
            limb(c, [hx, hy - 4.5, hx, hy - 6.5], 0.5, ink(P, "#888"));
            for (let i = 1; i < 4; i++) limb(c, [hx, hy - 4, hx - 7 + i * 3.5, hy + 0.8], 0.25, ink(P, "#3a3a4a"));
            break;
        }
        case "teapot": { // a china teapot, steam rising from its spout
            ell(c, hx, hy, 4.6, 3.6, ink(P, "#e8eef4"));
            ell(c, hx, hy - 3.6, 2.2, 0.8, ink(P, "#c8d4e0")); ell(c, hx, hy - 4.5, 0.7, 0.7, ink(P, "#c8d4e0"));
            limb(c, [hx + 4, hy, hx + 6.5, hy - 2.5, hx + 7.5, hy - 3], 1, ink(P, "#e8eef4"));
            c.strokeStyle = ink(P, "#e8eef4"); c.lineWidth = 0.8; c.beginPath(); c.arc(hx - 4.6, hy, 2, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
            for (let i = 0; i < 3; i++) limb(c, [hx - 3 + i * 3, hy + 0.5, hx - 2 + i * 3, hy - 0.5], 0.4, ink(P, "#5a8ad8"));
            const k = (t * 0.6) % 1; c.save(); c.globalAlpha *= 1 - k; ell(c, hx + 8, hy - 4 - k * 5, 0.8 + k, 0.8 + k, "rgba(255,255,255,.6)"); c.restore();
            break;
        }
        default: { // an antlered skull
            ell(c, hx, hy, 3.8, 4.5, "#e8dfcc");
            poly(c, [hx - 2, hy + 3, hx + 2, hy + 3, hx, hy + 8], "#e8dfcc");
            for (const s of [-1, 1]) { ell(c, hx + s * 1.5, hy - 0.5, 1.1, 1.4, "#0a0808"); glowDot(c, hx + s * 1.5, hy - 0.5, 0.4, P.glow); }
            for (const s of [-1, 1]) limb(c, [hx + s * 2, hy - 3, hx + s * 5, hy - 9, hx + s * 8, hy - 11, hx + s * 5, hy - 9, hx + s * 4.5, hy - 14], 0.8, "#cdbb98");
        }
    }
}

// ── The horror forms (look.form): how a mixed monster is built ─────────
// Each faces right, has its feet at 0, and returns how tall it is.

/** A body, or an object come to life (a house, a fridge, a TV…), walking on long jointed spider legs. */
function spiderThing(c, L, P, e, t, sw, moving) {
    const n = L.legs >= 6 ? Math.min(3, L.legs / 4) : 2 + (L.seed % 2); // legs on each end (front and back)
    const walk = (e.walk ?? 0) * 7, bob = moving ? Math.abs(Math.sin(walk)) : Math.sin(t * 1.5) * 0.5;
    const hipY = (L.box ? -17 : -15) - bob, hipX = L.box ? 6 : 3;
    const leg = (j, side, far) => {
        const ph = moving ? Math.sin(walk + j * 1.7 + (side > 0 ? 0 : 2) + (far ? Math.PI : 0)) : Math.sin(t * 0.9 + j + side) * 0.2;
        const fx = side * (13 + j * 9 + (far ? -3 : 1)) + ph * 3, fy = moving ? -Math.max(0, ph) * 2.5 : 0;
        spiderLeg(c, side * (hipX - j * 1.5), hipY + 2 + j, fx, fy, 9 + j * 4 + (far ? 3 : 0), far ? 1.1 : 1.4, far ? P.dark : P.body);
        if (!far) foot(c, L, P, fx, fy);
    };
    for (let j = n - 1; j >= 0; j--) for (const side of [-1, 1]) leg(j, side, true);
    let h;
    if (L.box) { // the object sits up on its legs; all its legs come out from under it
        for (let j = n - 1; j >= 0; j--) for (const side of [-1, 1]) leg(j, side, false);
        c.save(); c.translate(0, hipY + 4); h = box(c, { ...L, legless: true }, P, e, t, 0) - hipY - 4; c.restore();
        return h + 4;
    }
    back(c, L, P, -12, hipY - 11, 0, hipY - 13, t, true);
    if (L.tail) tail(c, L, P, -14, hipY - 3, t);
    round(c, -6, hipY - 4, 9, 7.5, P.body); // its big back end
    pattern(c, L, P, -6, hipY - 4, 9, 7.5, t);
    if (L.mood !== "weird") for (let i = 0; i < 3; i++) limb(c, [-12 + i * 3, hipY - 9 + i * 0.5, -10 + i * 3, hipY + 1], 0.5, P.dark);
    round(c, 3, hipY - 2, 6, 5, P.dark);
    back(c, L, P, -12, hipY - 11, 0, hipY - 13, t, false);
    if (L.seed % 3 === 0) { // a long neck, up from its front, to a face too big for it
        const hy = hipY - 22 + Math.sin(t * 1.3 + L.seed) * 1.5;
        tube(c, 5, hipY - 4, 12, hipY - 10, 9, hy + 4, 4, 3, P.body);
        headAt(c, L, P, e, t, 9, hy, 7);
        h = -hy + 8;
    } else { headAt(c, L, P, e, t, 9, hipY - 3, 6); h = -hipY + 11; }
    for (let j = n - 1; j >= 0; j--) for (const side of [-1, 1]) leg(j, side, false);
    return h + 4;
}

/** A head (often a bare skull) on a long snake neck, rising from a coil on the ground or a small low body. */
function longNeck(c, L, P, e, t, sw, moving) {
    const coil = L.plan === "serpent" || L.plan === "fish" || L.seed % 3 === 0;
    const sway = Math.sin(t * 1.1 + L.seed) * 3, nod = Math.sin(t * 1.7 + L.seed) * 1.5 + (snapOf(e) ? 3 : 0);
    let bx, by;
    if (coil) {
        if (L.tail) tail(c, L, P, -16, -3, t);
        for (let i = 0; i < 3; i++) { round(c, -6 + i * 1.5, -3 - i * 4, 12 - i * 2.5, 3.4, i % 2 ? P.dark : P.body); ell(c, -5 + i * 1.5, -1.5 - i * 4, 8 - i * 2, 1, P.belly); }
        pattern(c, L, P, -5, -6, 10, 4, t);
        bx = 0; by = -13;
    } else {
        back(c, L, P, -10, -15, 4, -16, t, true);
        if (L.tail) tail(c, L, P, -11, -10, t);
        for (const [dx, k, col] of [[-8, 1, P.dark], [4, -1, P.dark], [-5, -1, P.body], [7, 1, P.body]]) { limb(c, [dx, -8, dx - 2 + sw * k, -4, dx + sw * k * 2.5, 0], 2.2, col); foot(c, L, P, dx + sw * k * 2.5, 0); }
        round(c, -1, -11, 10, 5.5, P.body); ell(c, 0, -8.5, 7, 2.2, P.belly);
        pattern(c, L, P, -1, -11, 10, 5.5, t);
        back(c, L, P, -10, -15, 4, -16, t, false);
        bx = 7; by = -13;
    }
    const hx = 12 + sway, hy = -54 + nod, band = L.seed % 2 ? P.dark : null;
    tube(c, bx, by, bx + 16, by - 18, hx - 4, hy + 6, 6.5, 3.5, P.body, band, 26);
    if (L.spikes || L.mood === "scary") for (let i = 1; i < 6; i++) { const [x, y] = along(bx, by, bx + 16, by - 18, hx - 4, hy + 6, i / 6); poly(c, [x - 2.5, y - 1, x - 2.5, y + 1, x - 5, y - 1.5], P.light); }
    if (L.traits?.head === "skull" || L.mood === "scary" || L.seed % 3 === 1) skullHead(c, L, P, e, t, hx, hy, 6);
    else headAt(c, L, P, e, t, hx, hy, 6.5);
    return 62;
}

/** A gaunt beast on very long thin legs, ribs showing, with a long snout full of fangs. */
function stiltBeast(c, L, P, e, t, sw, moving) {
    const walk = moving ? (e.walk ?? 0) * 5 : 0, by = -38 + Math.sin(t * 2) * 0.5;
    back(c, L, P, -10, by - 5, 6, by - 6, t, true);
    if (L.tail) tail(c, L, P, -12, by - 1, t); else limb(c, [-12, by, -16, by + 4, -18, by + 12 + Math.sin(t * 2)], 0.9, P.dark);
    const leg = (dx, ph, col, w) => { const s = moving ? Math.sin(walk + ph) : 0, fx = dx + s * 4; limb(c, [dx, by + 3, dx + (dx < 0 ? -3 : 3) + s, by + 16, dx + s * 2, by + 26, fx, 0], w, col); foot(c, L, P, fx, 0); };
    leg(-9, 0, P.dark, 1.3); leg(7, Math.PI, P.dark, 1.3);
    round(c, 0, by, 12, 5.5, P.body);
    pattern(c, L, P, 0, by, 12, 5.5, t);
    if (L.mood !== "weird" || L.seed % 2) for (let i = 0; i < 5; i++) { const x = -6 + i * 3; limb(c, [x, by - 3.5, x + 1, by, x, by + 3.5], 0.55, P.dark); } // its ribs
    back(c, L, P, -10, by - 5, 6, by - 6, t, false);
    if (L.stitches) stitches(c, -7, by - 2, 0, by + 1, P.dark);
    leg(-6, Math.PI, P.body, 1.5); leg(10, 0, P.body, 1.5);
    tube(c, 9, by - 2, 14, by - 9, 16, by - 9, 5, 3.5, P.body);
    snoutHead(c, L, P, e, t, 17, by - 10, 4.5);
    return -by + 16;
}

/** A huge face, low and forward, on a pale crawling body with long thin arms. */
function faceCrawler(c, L, P, e, t, sw, moving) {
    const walk = moving ? (e.walk ?? 0) * 6 : 0, b = Math.sin(t * 2.2) * 0.6;
    back(c, L, P, -12, -12 + b, 0, -13 + b, t, true);
    if (L.tail) tail(c, L, P, -13, -8, t);
    for (const [dx, col, ph] of [[-9, P.dark, 0], [-6, P.body, Math.PI]]) { const s = Math.sin(walk + ph); limb(c, [dx, -7, dx - 5, -15 + s * 2, dx - 2 + s * 2, 0], 1.8, col); foot(c, L, P, dx - 2 + s * 2, 0); } // back legs, bent up high like a frog's
    const arm = (sx, col, ph) => { const s = Math.sin(walk + ph), hx = 17 + s * 3; limb(c, [sx, -10 + b, sx + 6, -19 + b + s, hx, 0], 1.5, col); for (let k = 0; k < 4; k++) limb(c, [hx, 0, hx + 1 + k * 0.8, 0.5 - (k % 2) * 0.4], 0.45, col); };
    arm(2, P.dark, 1);
    round(c, -4, -8 + b, 10, 5, P.body);
    pattern(c, L, P, -4, -8 + b, 10, 5, t);
    if (!L.back) spikes(c, -12, -12 + b, 2, -13 + b, 5, 1.6, P.light);
    back(c, L, P, -12, -12 + b, 0, -13 + b, t, false);
    if (L.stitches) stitches(c, -8, -10 + b, -1, -9 + b, P.dark);
    const r = 9.5, hx = 9, hy = -15 + b;
    if (!L.traits?.head || L.traits.head === "hair") crest(c, hx, hy, r, L.mood === "weird" ? P.dark : ink(P, L.seed % 2 ? "#b8241c" : "#1a1210"), t, L.seed);
    headAt(c, L, P, e, t, hx, hy, r);
    arm(5, P.body, 2.5);
    return 28;
}

/** A body that is one big mouth: thin arms and legs, eyes above it, tentacles below. A TV's screen is all mouth. */
function mawBody(c, L, P, e, t, sw, moving) {
    const bob = Math.abs(sw) * 0.8, cy = -27 - bob + Math.sin(t * 1.6) * 0.6, snap = snapOf(e);
    back(c, L, P, -8, cy - 11, 6, cy - 12, t, true);
    if (L.tail) tail(c, L, P, -9, cy + 4, t);
    limb(c, [-3.5, -14, -3.5 + sw * 1.5, -7, -3.5 + sw * 3, 0], 1.6, P.dark); foot(c, L, P, -3.5 + sw * 3, 0);
    limb(c, [-8, cy - 3, -13 - sw, cy + 6, -11 - sw * 2, cy + 14], 1.3, P.dark);
    if (L.seed % 2 || L.mood === "scary") tendrils(c, 0, cy + 8, 4, 9, 1.2, P.dark, t, L.seed, 3);
    limb(c, [3.5, -14, 3.5 - sw * 1.5, -7, 3.5 - sw * 3, 0], 1.6, P.body); foot(c, L, P, 3.5 - sw * 3, 0);
    if (L.box === "tv") {
        for (const s of [-1, 1]) limb(c, [s * 2, cy - 10, s * 6, cy - 16], 0.5, ink(P, "#555"));
        c.fillStyle = ink(P, "#3a3430"); c.fillRect(-11, cy - 10, 22, 19);
        c.fillStyle = ink(P, "#0e1416"); c.fillRect(-9, cy - 8, 18, 15);
        maw(c, P, 0, cy - 0.5, 8, 6.5, t, { sharp: true, teeth: 8, tongue: true, seed: L.seed, snap, lip: "#3a0a12" });
        c.globalAlpha *= 0.25; for (let i = 0; i < 3; i++) { c.fillStyle = "#cfe"; c.fillRect(-9, cy - 8 + ((t * 0.6 + i / 3) % 1) * 15, 18, 0.5); } c.globalAlpha /= 0.25;
        for (const dx of [-7, 7]) glowEye(c, dx, cy - 6.5, 0.8, P.glow, P);
    } else {
        headTop(c, L, P, 1, cy - 5, 7, t, true);
        round(c, 0, cy, 10.5, 12, P.body);
        pattern(c, L, P, 0, cy, 10.5, 12, t);
        if (L.stitches) stitches(c, -6, cy - 6, -2, cy + 8, P.dark);
        maw(c, P, 1, cy + 2, 8, 6.5, t, { sharp: L.mood !== "weird", teeth: L.mood === "weird" ? 11 : 8, tongue: L.seed % 2 === 0, drool: L.drool, seed: L.seed, snap });
        smallEyes(c, L, P, t, 1, cy - 8, 6);
        headTop(c, L, P, 1, cy - 5, 7, t);
    }
    back(c, L, P, -8, cy - 11, 6, cy - 12, t, false);
    const hx = 11 + sw * 2, hy = cy + 13;
    limb(c, [8, cy - 3, 13 + sw, cy + 5, hx, hy], 1.3, P.body);
    if (L.traits?.held) held(c, L, P, hx, hy, t); else for (let k = 0; k < 3; k++) limb(c, [hx, hy, hx + (k - 1) * 0.9, hy + 3], 0.4, P.body);
    return -cy + 14;
}

/** A thick ringed worm rearing up out of the ground, its front one round mouth of fangs. */
function worm(c, L, P, e, t, sw, moving) {
    const sway = Math.sin(t * 1.2 + L.seed) * 3, wig = moving ? (e.walk ?? 0) * 6 : t * 2, mx = 9 + sway, my = -36 + (snapOf(e) ? 2 : 0);
    if (L.tail) tail(c, L, P, -22, -3, t);
    back(c, L, P, -6, -16, 4, -26, t, true);
    const segs = 15;
    for (let i = 0; i < segs; i++) {
        const k = i / (segs - 1), [x, y0] = along(-20, -3, 12, -1, mx - 1, my + 3, k), y = y0 + Math.sin(wig - i * 0.7) * 0.8 * (1 - k), r = 3.3 + k * 5.2;
        round(c, x, y, r, r, i % 2 ? P.body : P.dark);
        if (L.spikes && i % 2) poly(c, [x - 1, y - r + 0.5, x + 1, y - r + 0.5, x - 1.5, y - r - 2.5], P.light);
    }
    pattern(c, L, P, 4, -12, 7, 6, t);
    back(c, L, P, -6, -16, 4, -26, t, false);
    ringMaw(c, P, mx + 1.5, my, 6.5, 8.5, t, L.seed);
    if (L.mood === "scary" || L.eyes?.style === "many" || L.eyes?.style === "glow") for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.5; glowEye(c, mx + 1.5 + Math.cos(a) * 8, my + Math.sin(a) * 10, 0.7, P.glow, P); }
    else if (L.mood === "weird") for (const dx of [-3, 3]) voidEye(c, mx + 1.5 + dx, my - 10, 1.6, 2, P);
    return -my + 11;
}

/** A hulking brute with a small head and a second, much bigger mouth on its belly, and eyes where eyes should not be. */
function manyMouths(c, L, P, e, t, sw, moving) {
    const bob = Math.abs(sw) * 0.7, cy = -24 - bob;
    back(c, L, P, -8, cy - 10, 8, cy - 10, t, true);
    if (L.tail) tail(c, L, P, -10, cy + 8, t);
    limb(c, [-5, -14, -5 + sw * 1.5, -7, -5 + sw * 3, 0], 4.5, P.dark); foot(c, L, P, -5 + sw * 3, 0);
    limb(c, [-10, cy - 6, -15 - sw, cy + 6, -14 - sw * 2, -3], 3, P.dark);
    for (let k = 0; k < 3; k++) poly(c, [-15 - sw * 2 + k, -3, -14 - sw * 2 + k, -3, -14.5 - sw * 2 + k * 1.2, -0.5], ink(P, "#efe7d2"));
    limb(c, [5, -14, 5 - sw * 1.5, -7, 5 - sw * 3, 0], 4.5, P.body); foot(c, L, P, 5 - sw * 3, 0);
    round(c, 0, cy, 12, 11, P.body);
    pattern(c, L, P, 0, cy, 12, 11, t);
    maw(c, P, 1.5, cy + 3, 7.5, 5.5, t, { sharp: L.mood !== "weird", teeth: 8, tongue: true, drool: L.drool, seed: L.seed + 3, snap: snapOf(e) });
    for (let i = 0; i < 3; i++) { const x = -6 + rand(L.seed, i + 50) * 12, y = cy - 8 + rand(L.seed, i + 60) * 4, er = 1 + rand(L.seed, i + 70) * 0.8; if (L.mood === "weird") voidEye(c, x, y, er, er * 1.2, P); else if (L.mood === "scary") glowEye(c, x, y, er * 0.6, P.glow, P); else { ell(c, x, y, er, er * 0.8, ink(P, "#f4f1e8")); ell(c, x, y, er * 0.4, er * 0.4, ink(P, "#0b0b0b")); } }
    back(c, L, P, -8, cy - 10, 8, cy - 10, t, false);
    if (L.stitches) stitches(c, -7, cy - 4, -3, cy + 8, P.dark);
    belly(c, L, P, 1, cy + 9, 6, t);
    headAt(c, L, P, e, t, 2, cy - 14, 5);
    const hx = 14 + sw * 2, hy = -4;
    limb(c, [10, cy - 6, 15 + sw, cy + 4, hx, hy], 3.2, P.body);
    if (L.traits?.held) held(c, L, P, hx, hy, t); else for (let k = 0; k < 3; k++) poly(c, [hx - 1 + k, hy, hx + k, hy, hx + 0.5 + k * 1.2, hy + 2.8], ink(P, "#efe7d2"));
    return -cy + 25;
}

/** A thin figure, ribs showing, legs bent back like a bird's, arms down past its knees, spines or tentacles down its back. */
function ribbed(c, L, P, e, t, sw, moving) {
    const bob = Math.abs(sw) * 0.6, hipY = -21, sh = -37 - bob, my = (sh + hipY) / 2;
    back(c, L, P, -4, sh, 3, sh - 1, t, true);
    if (L.tail) tail(c, L, P, -3, hipY, t);
    if (L.seed % 2) tendrils(c, -4, sh + 3, 3, 15, 0.8, P.dark, t, L.seed, 1.4);
    const leg = (dx, col, ph) => { const f = sw * ph; limb(c, [dx, hipY, dx + 4 + f, hipY + 9, dx - 2 + f * 2, -3, dx + f * 2.5, 0], 1.4, col); foot(c, L, P, dx + f * 2.5, 0); };
    const arm = (sx, col, ph) => { const hx = sx + 4 + Math.sin(t * 1.1 + ph) * 1, hy = sh + 26; limb(c, [sx, sh + 1, sx + 3, sh + 13, hx, hy], 1, col); for (let k = 0; k < 4; k++) limb(c, [hx, hy, hx + (k - 1.5) * 0.9, hy + 3.8], 0.35, col); };
    leg(-2, P.dark, 1); arm(-3, P.dark, 0);
    round(c, 0, my, 4.8, 9, P.body);
    ribs(c, 0.5, my - 1, 4.5, 11, P.dark);
    for (let i = 0; i < 5; i++) { const y = sh + 2 + i * 3.2; poly(c, [-4, y - 1, -4, y + 1, -7.5, y - 0.8], P.light); } // spines down its back
    leg(2, P.body, -1);
    back(c, L, P, -4, sh, 3, sh - 1, t, false);
    limb(c, [1, sh, 2, sh - 4], 1.6, P.body);
    headAt(c, L, P, e, t, 2.5, sh - 8, 5.5);
    arm(3, P.body, 1.5);
    return -sh + 16;
}

const FORM_DRAW = { spiderThing, longNeck, stiltBeast, faceCrawler, mawBody, worm, manyMouths, ribbed };

const BODIES = { blob, beast, biped, crawler, serpent, floater, winged, stalker, fish, shell, hopper, centipede, golem, box };

const OUTLINE = { shiny: "#3a2a10", candy: "#6a2048", silly: "#241438", slimy: "#0e2a14", starry: "#8fb4ff", robot: "#15181c", spooky: "#120820", random: "#141018", weird: "#0c0b0b", cute: "#3a2440", creepy: "#141010", scary: "#060303", tall: "#000000" };
const [spriteCv, spriteC] = canvas(8, 8), [edgeCv, edgeC] = canvas(8, 8);

/** What hangs in the air round it: hearts and sparkles, buzzing flies, smoke and embers, or fog. */
function moodAir(c, L, P, t, h) {
    const seed = L.seed;
    if (L.mood === "cute") for (let i = 0; i < 2; i++) {
        const k = (t * 0.45 + i * 0.5 + rand(seed, i)) % 1, x = -6 + i * 12 + Math.sin(t * 2 + i) * 2, y = -h * 0.85 - k * 12;
        c.globalAlpha = (1 - k) * 0.9;
        if ((seed + i) % 2) { c.fillStyle = "#ff7aa8"; c.beginPath(); c.arc(x - 1, y, 1.1, 0, 7); c.arc(x + 1, y, 1.1, 0, 7); c.fill(); poly(c, [x - 2.1, y + 0.3, x + 2.1, y + 0.3, x, y + 2.6], "#ff7aa8"); }
        else { c.fillStyle = "#fff6c8"; c.fillRect(x - 0.3, y - 1.6, 0.6, 3.2); c.fillRect(x - 1.6, y - 0.3, 3.2, 0.6); }
    } else if (L.mood === "shiny") for (let i = 0; i < 4; i++) { // glints popping up all over it
        const n = Math.floor(t * 1.3 + i / 4), k = (t * 1.3 + i / 4) % 1, x = -11 + rand(seed + n, i) * 22, y = -h * (0.15 + rand(seed + n, i + 5) * 0.85), q = Math.sin(k * Math.PI) * 2.6;
        c.fillStyle = "#ffffff"; poly(c, [x, y - q, x + q * 0.2, y - q * 0.2, x + q, y, x + q * 0.2, y + q * 0.2, x, y + q, x - q * 0.2, y + q * 0.2, x - q, y, x - q * 0.2, y - q * 0.2], "#ffffff");
    } else if (L.mood === "starry") for (let i = 0; i < 5; i++) { // little stars going round it
        const a = t * 0.9 + i * 1.257, front = Math.sin(a) > 0; c.globalAlpha = front ? 1 : 0.35; ell(c, Math.cos(a) * 14, -h * 0.5 + Math.sin(a) * 4 + Math.sin(t * 2 + i) * 1.5, 0.8, 0.8, i % 2 ? "#ffe14a" : "#bfe6ff");
    } else if (L.mood === "slimy") for (let i = 0; i < 4; i++) { // drips
        const k = (t * 0.6 + rand(seed, i)) % 1; c.globalAlpha = 0.9 - k * 0.5; ell(c, -8 + i * 5.4, -h * 0.35 * (1 - k * k), 0.8, 1.3, P.body);
    } else if (L.mood === "robot") { // steam from its joints, and now and then a spark
        for (let i = 0; i < 2; i++) { const k = (t * 0.7 + i / 2) % 1; c.globalAlpha = (1 - k) * 0.35; ell(c, (i ? 9 : -9) + (i ? k * 5 : -k * 5), -h * 0.7 - k * 5, 1 + k * 2.5, 1 + k * 2, "#ffffff"); }
        c.globalAlpha = 1; if (Math.sin(t * 9 + seed) > 0.9) limb(c, [6, -h * 0.5, 9, -h * 0.58, 8, -h * 0.62, 12, -h * 0.7], 0.5, "#fff36a");
    } else if (L.mood === "spooky") for (let i = 0; i < 3; i++) { // bats flapping round
        const a = t * 1.4 + i * 2.1, x = Math.cos(a) * 13, y = -h * 0.8 + Math.sin(a * 1.7) * 5, f = Math.sin(t * 16 + i) * 1.3; c.globalAlpha = 0.9;
        poly(c, [x, y + 0.5, x - 1.4, y - f, x - 3, y + 0.3, x - 1.4, y + 0.5, x, y + 1.3, x + 1.4, y + 0.5, x + 3, y + 0.3, x + 1.4, y - f], "#1a0f24");
    } else if (["silly", "candy", "random"].includes(L.mood)) for (let i = 0; i < 6; i++) { // confetti
        const k = (t * 0.4 + i / 6) % 1, x = -11 + rand(seed, i) * 22 + Math.sin(t * 3 + i) * 1.5; c.globalAlpha = Math.sin(k * Math.PI); c.save(); c.translate(x, -h * 1.15 + k * h); c.rotate(t * 4 + i); c.fillStyle = CANDY[i % 6]; c.fillRect(-0.8, -0.4, 1.6, 0.8); c.restore();
    } else if (L.mood === "weird") for (let i = 0; i < 4; i++) { // static, flickering round it
        if (rand(Math.floor(t * 12), i + seed) < 0.55) continue;
        c.globalAlpha = 0.55; c.fillStyle = i % 2 ? "#ffffff" : "#1a1a1a";
        c.fillRect(-10 + rand(i, Math.floor(t * 12) + seed) * 20, -h * (0.2 + rand(i + 3, Math.floor(t * 12)) * 0.9), 2 + rand(i + 6, Math.floor(t * 12)) * 3, 0.5);
    } else if (L.mood === "creepy") for (let i = 0; i < 3; i++) { // flies, buzzing round its head
        const a = t * (4 + i) + i * 2, x = 4 + Math.cos(a) * (5 + i * 2) + Math.sin(t * 13 + i) * 0.6, y = -h * 0.8 + Math.sin(a * 1.3) * 3;
        c.globalAlpha = 0.9; c.fillStyle = "#111"; c.fillRect(x - 0.5, y - 0.5, 1, 1);
        c.globalAlpha = 0.4; c.fillStyle = "#dde"; c.fillRect(x - 0.9, y - 1.1, 0.7, 0.5); c.fillRect(x + 0.2, y - 1.1, 0.7, 0.5);
    } else if (L.mood === "scary") for (let i = 0; i < 4; i++) { // smoke curling up, and embers
        const k = (t * 0.35 + i * 0.25 + rand(seed, i)) % 1, x = -4 + i * 3 + Math.sin(t + i) * 2, y = -h * 0.6 - k * 16;
        c.globalAlpha = (1 - k) * 0.25; ell(c, x, y, 2 + k * 4, 1.5 + k * 3, "#2a2420");
        if (i % 2) { c.globalAlpha = 1 - k; c.fillStyle = P.glow; c.fillRect(x + Math.sin(t * 3 + i) * 3, y + 3, 0.7, 0.7); }
    } else for (let i = 0; i < 3; i++) { // fog round its feet
        const x = -10 + i * 10 + Math.sin(t * 0.4 + i * 2) * 3;
        c.globalAlpha = 0.18; ell(c, x, -1, 9, 2.6, "#c8ccd0");
    }
    c.globalAlpha = 1;
}

/** What a part puts in the air round it: fire, frost, glitches, notes, bubbles, "zzz"… */
function aura(c, L, P, t, h) {
    const A = L.traits?.aura, seed = L.seed;
    if (!A) { moodAir(c, L, P, t, h); return; }
    const rise = (n, speed, fn) => { for (let i = 0; i < n; i++) { const k = (t * speed + i / n + rand(seed, i)) % 1; c.globalAlpha = Math.sin(k * Math.PI); fn(i, k, -10 + rand(seed, i + 7) * 20 + Math.sin(t * 2 + i) * 2, -h * (0.3 + k * 0.9)); } c.globalAlpha = 1; };
    switch (A) {
        case "fire": rise(5, 0.8, (i, k, x, y) => { ell(c, x, y, 1.6 - k, 2.2 - k * 1.5, i % 2 ? "#ffd23a" : "#ff5a1a"); }); break;
        case "frost": case "sparkle": case "sparks": rise(5, 0.4, (i, k, x, y) => { c.fillStyle = A === "frost" ? "#e4f8ff" : A === "sparks" ? "#ffb02e" : "#fff6c8"; c.fillRect(x - 0.3, y - 1.4, 0.6, 2.8); c.fillRect(x - 1.4, y - 0.3, 2.8, 0.6); }); break;
        case "glitch": for (let i = 0; i < 3; i++) { if (rand(Math.floor(t * 10), i + seed) < 0.6) continue; c.globalAlpha = 0.8; c.fillStyle = ["#ff2ad8", "#2af0ff", "#111"][i]; c.fillRect(-12 + rand(i, Math.floor(t * 10)) * 24, -h * rand(i + 4, Math.floor(t * 10)), 3 + rand(i + 8, Math.floor(t * 10)) * 6, 1.2); } c.globalAlpha = 1; break;
        case "shadow": case "wisps": rise(4, 0.3, (i, k, x, y) => ell(c, x, y + h * 0.3, 2 + k * 3, 1.5 + k * 2, A === "shadow" ? "rgba(20,10,30,.45)" : "rgba(220,230,255,.4)")); break;
        case "glow": { const g = c.createRadialGradient(0, -h * 0.5, 0, 0, -h * 0.5, h * 0.8); g.addColorStop(0, `rgba(255,255,220,${0.18 + Math.sin(t * 2) * 0.06})`); g.addColorStop(1, "rgba(255,255,220,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, -h * 0.5, h * 0.8, 0, 7); c.fill(); break; }
        case "notes": rise(3, 0.35, (i, k, x, y) => { c.fillStyle = ["#ff7aa8", "#5cc8ff", "#ffe14a"][i]; ell(c, x, y, 1.1, 0.8, c.fillStyle); c.fillRect(x + 0.8, y - 3, 0.4, 3); }); break;
        case "bubbles": rise(4, 0.5, (i, k, x, y) => { c.strokeStyle = "rgba(220,245,255,.9)"; c.lineWidth = 0.4; c.beginPath(); c.arc(x, y, 0.8 + k, 0, 7); c.stroke(); }); break;
        case "drips": for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; c.globalAlpha = 1 - k; ell(c, 6 + i, -h * 0.45 + k * h * 0.45, 0.6, 0.9, "#a8e04a"); } c.globalAlpha = 1; break;
        case "waves": for (let i = 0; i < 2; i++) { const k = (t * 0.6 + i * 0.5) % 1; c.globalAlpha = 1 - k; c.strokeStyle = "#fff"; c.lineWidth = 0.6; c.beginPath(); c.arc(4, -h * 0.85, 3 + k * 10, -0.6, 0.6); c.stroke(); } c.globalAlpha = 1; break;
        case "zzz": rise(3, 0.25, (i, k, x, y) => { c.fillStyle = "#e8f0ff"; c.font = `bold ${2 + k * 2}px monospace`; c.fillText("z", 6 + k * 6, -h * (0.8 + k * 0.4)); }); break;
        case "speed": for (let i = 0; i < 3; i++) { c.globalAlpha = 0.5; limb(c, [-14 - i * 2, -h * (0.3 + i * 0.2), -8 - i, -h * (0.3 + i * 0.2)], 0.5, "#fff"); } c.globalAlpha = 1; break;
        case "dust": rise(4, 0.4, (i, k, x, y) => ell(c, x, -1 - k * 4, 1 + k * 2, 0.8 + k, "rgba(200,180,140,.5)")); break;
        case "boing": case "tick": rise(2, 0.6, (i, k, x, y) => { c.fillStyle = "#fff"; c.font = "bold 3px monospace"; c.fillText(A === "tick" ? (i ? "tock" : "tick") : "boing", x - 4, y); }); break;
        case "swirl": c.strokeStyle = "rgba(195,92,255,.6)"; c.lineWidth = 0.6; c.beginPath(); for (let a = 0; a < 12; a += 0.3) c.lineTo(Math.cos(a + t * 3) * a, -h * 0.5 + Math.sin(a + t * 3) * a * 0.5); c.stroke(); break;
        case "zap": if (Math.sin(t * 13) > 0.6) { limb(c, [-8, -h * 0.9, -5, -h * 0.7, -7, -h * 0.6, -3, -h * 0.4], 0.6, "#fff36a"); } break;
        default: moodAir(c, L, P, t, h);
    }
}

/**
 * Draw a mixed monster with its feet at (x, y). It is drawn on its own
 * canvas first, then given a dark outline in its mood's colour, so it stands
 * out from any ground; light (glows, a lamp) and what floats round it go on
 * top of that.
 */
export function drawMutant(c, x, y, e, t = 0) {
    const L = e.look;
    if (!L?.plan) return; // made before mixed monsters were redrawn: nothing to show
    const k = Math.max(0.3, e.size ?? L.size ?? 1), moving = Math.hypot(e.vx ?? 0, e.vy ?? 0) > 0.15;
    const f = e.dir === "left" ? -1 : e.dir === "right" ? 1 : e.lastF ?? 1;
    e.lastF = f;
    const P = e.flash > 0 ? WHITE : (e.pal ??= paletteOf(e));
    const sw = moving ? Math.sin((e.walk ?? 0) * 6) : 0;
    const fade = e.born > 0 ? Math.max(0.15, 1 - e.born) : 1;
    c.save();
    c.globalAlpha *= 0.35 * fade; c.fillStyle = e.team === "bad" ? "#ff2a1a" : "#7cff6b"; // a faint ring on the ground: red for evil, green for a friend
    c.beginPath(); c.ellipse(x, y, 7 * k + 3, 2.5 * k + 1, 0, 0, 7); c.fill();
    if (L.plan === "floater" || L.plan === "winged") { c.globalAlpha = 0.25 * fade; c.fillStyle = "#000"; c.beginPath(); c.ellipse(x, y - 0.5 * k, 7 * k, 2 * k, 0, 0, 7); c.fill(); } // its shadow, far below it
    c.restore();
    // Its own canvas: wide enough for wings and tails, tall enough for the tallest.
    const wide = L.build?.wide ?? 1, high = L.build?.high ?? 1; // its own build: chubby or skinny, squat or stretched
    const w = Math.ceil((L.form ? 72 : 64) * k * Math.max(1, wide)) + 8, hh = Math.ceil((L.plan === "stalker" || L.form ? 116 : 96) * k * Math.max(1, high)) + 8, ox = Math.round(w / 2), oy = hh - Math.ceil(4 * k) - 4;
    // As fine as it will show: drawn big (a fine 3D card, the book) its smooth shapes are drawn at that size, not blown up from a small picture.
    const shown = c.getTransform(), R = Math.max(1, Math.min(8, Math.round(Math.hypot(shown.a, shown.b)), Math.floor(2048 / Math.max(w, hh))));
    const W2 = w * R, H2 = hh * R;
    for (const cv of [spriteCv, edgeCv]) if (cv.width < W2 || cv.height < H2) { cv.width = Math.max(cv.width, W2); cv.height = Math.max(cv.height, H2); }
    spriteC.setTransform(1, 0, 0, 1, 0, 0); spriteC.globalAlpha = 1; spriteC.clearRect(0, 0, W2, H2);
    spriteC.scale(R, R); spriteC.translate(ox, oy); spriteC.scale(f * k * wide, k * high);
    later = [];
    skin = SKINS[L.skin] && !P.white ? { paint: SKINS[L.skin], t, seed: L.seed, P } : null;
    const h = (FORM_DRAW[L.form] ?? BODIES[L.plan])(spriteC, L, P, e, t, sw, moving) * high;
    skin = null;
    spriteC.setTransform(1, 0, 0, 1, 0, 0);
    // The outline: the picture, one pixel out every way, filled dark.
    edgeC.setTransform(1, 0, 0, 1, 0, 0); edgeC.globalCompositeOperation = "source-over"; edgeC.clearRect(0, 0, W2, H2);
    const o = R > 1 ? [[-R, 0], [R, 0], [0, -R], [0, R], [-R * 0.7, -R * 0.7], [R * 0.7, -R * 0.7], [-R * 0.7, R * 0.7], [R * 0.7, R * 0.7]] : [[-1, 0], [1, 0], [0, -1], [0, 1]]; // fine: a round outline
    for (const [dx, dy] of o) edgeC.drawImage(spriteCv, 0, 0, W2, H2, dx, dy, W2, H2);
    edgeC.globalCompositeOperation = "source-in"; edgeC.fillStyle = OUTLINE[L.mood]; edgeC.fillRect(0, 0, W2, H2);
    edgeC.globalCompositeOperation = "source-over";
    const sx = Math.round(x - ox), sy = Math.round(y - oy);
    c.save();
    c.globalAlpha *= fade;
    const smooth = c.imageSmoothingEnabled;
    if (R > 1) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; }
    c.drawImage(edgeCv, 0, 0, W2, H2, sx, sy, w, hh);
    c.drawImage(spriteCv, 0, 0, W2, H2, sx, sy, w, hh);
    c.imageSmoothingEnabled = smooth;
    const base = c.getTransform();
    for (const l of later) { c.save(); c.setTransform(base.multiply(new DOMMatrix().translate(sx, sy).scale(1 / R)).multiply(l.m)); c.globalAlpha = l.a * fade; l.fn(c); c.restore(); }
    later = [];
    if (e.flash <= 0) { c.translate(x, y); c.scale(f * k, k); c.globalAlpha = fade; aura(c, L, P, t, h); }
    c.restore();
    if (e.born > 0) { c.globalAlpha = Math.min(1, e.born); c.fillStyle = "#d9ffd2"; c.beginPath(); c.ellipse(x, y - 4, 8 * k + 2, Math.max(3, 6 * k), 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    e.top = Math.round(h * k);
    if (e.rare) for (let i = 0; i < 6; i++) { // super legendary: gold stars fly round it
        const a = i / 6 * Math.PI * 2 + t * 1.3, s = Math.max(1, Math.min(4, k)) * (1 + Math.sin(t * 5 + i) * 0.25);
        const X = x + Math.cos(a) * (9 * k + 5), Y = y - h * k * (0.5 + Math.sin(a * 2 + i) * 0.3) + Math.sin(a) * 3 * k;
        c.fillStyle = i % 2 ? "#ffd23d" : "#fff3b0";
        c.fillRect(X - s * 2, Y - s / 2, s * 4, s); c.fillRect(X - s / 2, Y - s * 2, s, s * 4); c.fillRect(X - s, Y - s, s * 2, s * 2);
    }
}

export const MUTANT_SHAPES = { mutant: drawMutant };
