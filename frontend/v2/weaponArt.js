/**
 * weaponArt.js — how monster weapons look: every kind of shot, rays and
 * lightning, things falling from the sky, the saddle, the rider and the
 * "Ride!" bubble. Sizes are in screen pixels at normal zoom.
 */
import { ELEMENTS } from "./weapons.js";
import { IMG, drawHero } from "./art.js";

const TAU = Math.PI * 2;
const colOf = (s, i, t) => {
    const col = ELEMENTS[s.el]?.col ?? ["#fff", "#ddd", "#999"];
    return s.el === "rainbow" ? col[(Math.floor(t * 12) + i) % col.length] : col[i % col.length];
};
function ell(c, x, y, rx, ry, col, rot = 0) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot, 0, TAU); c.fill(); }
function glow(c, x, y, r, col, a = 0.45) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha *= a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha /= a;
}
function star(c, x, y, r, col, rot) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.fill();
}

/** How high above the ground a shot flies, in pixels: from the mouth, settling low. */
export function shotHeight(s) {
    const age = (s.life ?? 1) - s.t;
    if (s.lob) { const k = 1 - s.t / s.life; return 10 + Math.sin(k * Math.PI) * (30 + s.life * 50) + (s.mouth - 10) * (1 - k); }
    if (s.breath) return 6 + (s.mouth - 6) * Math.exp(-age * 2.2);
    return 10 + ((s.mouth ?? 10) - 10) * Math.exp(-age * 4);
}

/** One weapon shot, with its middle at (x, y). */
export function drawMagic(c, s, x, y, t) {
    const r = 3 * (s.size ?? 1), ang = Math.atan2(s.vy, s.vx), spin = (s.spin ? t * 25 : 0) + (s.born ?? 0) * 7;
    const c0 = colOf(s, 0, t), c1 = colOf(s, 1, t), c2 = colOf(s, 2, t);
    const fade = s.breath ? Math.min(1, s.t / 0.15) : 1;
    c.save();
    c.globalAlpha = fade;
    switch (s.look) {
        case "flame": { // grows and turns from yellow to red as it goes
            const k = s.breath ? 1 - s.t / s.life : 0, rr = r * (0.8 + k * 1.6);
            glow(c, x, y, rr * 2.6, c0, 0.35);
            ell(c, x, y, rr, rr * 0.85, k > 0.5 ? c0 : c1);
            ell(c, x - 0.5, y - 0.5, rr * 0.5, rr * 0.45, c2);
            break;
        }
        case "blob": glow(c, x, y, r * 2.5, c0, 0.4); ell(c, x, y, r * 1.1, r, c0); ell(c, x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.4, c1); ell(c, x + r * 0.4, y + r * 0.3, r * 0.3, r * 0.25, c2); break;
        case "shard": c.translate(x, y); c.rotate(ang); c.fillStyle = c0; c.beginPath(); c.moveTo(r * 2, 0); c.lineTo(0, -r * 0.7); c.lineTo(-r * 1.4, 0); c.lineTo(0, r * 0.7); c.fill(); c.fillStyle = c2; c.fillRect(-r * 0.4, -r * 0.25, r * 1.6, r * 0.3); break;
        case "ball": ell(c, x, y, r, r, c0); ell(c, x + r * 0.3, y + r * 0.3, r * 0.6, r * 0.5, c1); ell(c, x - r * 0.35, y - r * 0.35, r * 0.3, r * 0.3, "#fff"); break;
        case "spark": {
            glow(c, x, y, r * 3, c1, 0.5);
            c.strokeStyle = c0; c.lineWidth = Math.max(1, r * 0.5); c.beginPath();
            for (let i = 0; i < 6; i++) { const a = i * 1.1 + t * 30; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6); }
            c.stroke(); ell(c, x, y, r * 0.6, r * 0.6, c2);
            break;
        }
        case "drop": c.translate(x, y); c.rotate(ang); ell(c, 0, 0, r * 1.3, r * 0.8, c0); ell(c, r * 0.3, -r * 0.2, r * 0.4, r * 0.25, c2); break;
        case "bubble": c.strokeStyle = c0; c.lineWidth = 1; c.globalAlpha *= 0.85; c.beginPath(); c.arc(x, y + Math.sin(t * 9 + s.born) * 1.5, r * 1.3, 0, TAU); c.stroke(); ell(c, x - r * 0.5, y - r * 0.5, r * 0.35, r * 0.25, "#fff"); break;
        case "rock": c.translate(x, y); c.rotate(spin); c.fillStyle = c0; c.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, rr = r * (1 + ((i * 37) % 5) * 0.07); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill(); ell(c, -r * 0.3, -r * 0.3, r * 0.35, r * 0.3, c1); break;
        case "swirl": c.strokeStyle = c0; c.lineWidth = 1.5; c.globalAlpha *= 0.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y, r * (0.6 + i * 0.5), spin * 2 + i, spin * 2 + i + 3.6); c.stroke(); } break;
        case "orb": glow(c, x, y, r * 3.2, c0, 0.6); ell(c, x, y, r, r, c0); ell(c, x, y, r * 0.55, r * 0.55, c2); break;
        case "coin": { const w = Math.abs(Math.cos(t * 12 + s.born * 3)); ell(c, x, y, r * w + 0.6, r, c0); if (w > 0.4) ell(c, x, y, r * w * 0.55, r * 0.55, c2); break; }
        case "candy": c.translate(x, y); c.rotate(spin); ell(c, 0, 0, r, r * 0.8, c0); c.fillStyle = c1; c.fillRect(-r * 0.2, -r * 0.8, r * 0.4, r * 1.6); c.fillStyle = c0; c.beginPath(); c.moveTo(-r, 0); c.lineTo(-r * 1.8, -r * 0.7); c.lineTo(-r * 1.8, r * 0.7); c.fill(); c.beginPath(); c.moveTo(r, 0); c.lineTo(r * 1.8, -r * 0.7); c.lineTo(r * 1.8, r * 0.7); c.fill(); break;
        case "star": glow(c, x, y, r * 3, c0, 0.4); star(c, x, y, r * 1.5, c0, spin); star(c, x, y, r * 0.7, c1, spin); break;
        case "heart": { const k = 1 + Math.sin(t * 14) * 0.12, rr = r * k; c.fillStyle = c0; c.beginPath(); c.arc(x - rr * 0.5, y - rr * 0.2, rr * 0.6, 0, TAU); c.arc(x + rr * 0.5, y - rr * 0.2, rr * 0.6, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - rr * 1.08, y); c.lineTo(x + rr * 1.08, y); c.lineTo(x, y + rr * 1.1); c.fill(); ell(c, x - rr * 0.5, y - rr * 0.4, rr * 0.2, rr * 0.15, c2); break; }
        case "note": { const wob = Math.sin(t * 10 + s.born) * 2; c.fillStyle = c0; ell(c, x, y + wob, r * 0.8, r * 0.6, c0, -0.4); c.fillRect(x + r * 0.55, y + wob - r * 2, 1.2, r * 2); c.fillRect(x + r * 0.55, y + wob - r * 2, r * 0.9, 1.2); glow(c, x, y + wob, r * 2.2, c1, 0.3); break; }
        case "bee": { const wob = Math.sin(t * 20 + s.born * 9) * 1.5; c.translate(x, y + wob); c.rotate(ang); ell(c, 0, 0, r * 1.1, r * 0.75, c0); c.fillStyle = c1; c.fillRect(-r * 0.3, -r * 0.75, r * 0.3, r * 1.5); c.fillRect(r * 0.3, -r * 0.7, r * 0.25, r * 1.4); c.globalAlpha *= 0.7; ell(c, -r * 0.1, -r * 0.9 + Math.sin(t * 60) * 0.6, r * 0.5, r * 0.35, c2); break; }
        case "ghost": { c.globalAlpha *= 0.85; const wob = Math.sin(t * 6 + s.born) * 1.5; c.fillStyle = c0; c.beginPath(); c.arc(x, y - r * 0.3 + wob, r * 1.1, Math.PI, 0); for (let i = 0; i <= 4; i++) c.lineTo(x + r * 1.1 - i * r * 0.55, y + r * (i % 2 ? 0.6 : 1) + wob); c.fill(); ell(c, x - r * 0.4, y - r * 0.4 + wob, r * 0.2, r * 0.3, c2); ell(c, x + r * 0.4, y - r * 0.4 + wob, r * 0.2, r * 0.3, c2); break; }
        case "bone": c.translate(x, y); c.rotate(spin); c.fillStyle = c0; c.fillRect(-r * 1.2, -r * 0.25, r * 2.4, r * 0.5); for (const sx of [-1, 1]) for (const sy of [-1, 1]) ell(c, sx * r * 1.2, sy * r * 0.3, r * 0.35, r * 0.35, c0); break;
        case "web": c.strokeStyle = c0; c.lineWidth = 0.8; c.translate(x, y); c.rotate(spin * 0.3); c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6); } for (const rr of [0.7, 1.3]) { c.moveTo(r * rr * 1.2, 0); for (let i = 1; i <= 6; i++) { const a = i * TAU / 6; c.lineTo(Math.cos(a) * r * rr * 1.2, Math.sin(a) * r * rr * 1.2); } } c.stroke(); break;
        case "bomb": ell(c, x, y, r * 1.1, r * 1.1, c0); ell(c, x - r * 0.35, y - r * 0.35, r * 0.3, r * 0.3, "#5a606a"); c.fillStyle = "#8a6a40"; c.fillRect(x + r * 0.4, y - r * 1.5, 1, r * 0.6); ell(c, x + r * 0.5, y - r * 1.6, 1.2 + Math.random(), 1.2 + Math.random(), Math.random() < 0.5 ? c1 : c2); break;
        case "leaf": c.translate(x, y); c.rotate(spin); ell(c, 0, 0, r * 1.3, r * 0.6, c0); c.fillStyle = c1; c.fillRect(-r * 1.1, -0.4, r * 2.2, 0.8); break;
        case "feather": c.translate(x, y); c.rotate(ang + Math.sin(t * 8 + s.born) * 0.4); ell(c, 0, 0, r * 1.6, r * 0.55, c0); c.fillStyle = c2; c.fillRect(-r * 1.6, -0.4, r * 3.2, 0.8); ell(c, r * 0.8, 0, r * 0.5, r * 0.4, c1); break;
        case "block": {
            c.translate(x, y); c.rotate(spin * 0.5);
            const img = s.builds && IMG[s.builds], w = r * 2.4;
            if (img) c.drawImage(img, 0, 0, img.width, Math.min(img.height, img.width), -w / 2, -w / 2, w, w);
            else { c.fillStyle = c0; c.fillRect(-w / 2, -w / 2, w, w); c.fillStyle = c2; c.fillRect(-w / 2, w / 4, w, w / 4); }
            break;
        }
        default: ell(c, x, y, r, r, c0);
    }
    c.restore();
}

/** A ray: wide and bright, thinning out. Lightning crackles in a zigzag. */
export function drawBeam(c, b, T, t) {
    const k = Math.max(0, b.t / b.dur), x1 = b.x * T, y1 = b.y * T - (b.mouth ?? 12), x2 = b.x2 * T, y2 = b.y2 * T - 10;
    const s = { el: b.el }, w = (b.chain ? 2 : 5) * (b.size ?? 1) * k + 1;
    const zig = b.el === "lightning" || b.chain;
    const path = () => {
        c.beginPath(); c.moveTo(x1, y1);
        if (zig) { const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 10)); for (let i = 1; i < n; i++) { const f = i / n; c.lineTo(x1 + (x2 - x1) * f + (Math.random() - 0.5) * 8, y1 + (y2 - y1) * f + (Math.random() - 0.5) * 8); } }
        c.lineTo(x2, y2);
    };
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    c.globalAlpha = 0.35 * k; c.strokeStyle = colOf(s, 0, t); c.lineWidth = w * 2.6; path(); c.stroke();
    c.globalAlpha = Math.min(1, k * 1.5); c.lineWidth = w; path(); c.stroke();
    c.strokeStyle = "#fff"; c.lineWidth = Math.max(1, w * 0.35); path(); c.stroke();
    glow(c, x2, y2, 10 * (b.size ?? 1), colOf(s, 1, t), k);
    c.restore();
}

/** Where a rider sits, by body: how high up the monster (part of its height) and how far back. */
const SEAT = {
    blob: [0.92, 0], beast: [0.6, -4], biped: [1, 0], crawler: [0.72, -2], serpent: [0.32, -9], floater: [0.95, 0], winged: [0.78, 0], stalker: [1, 0],
    dragon: [0.58, -5], bird: [0.72, -2], kraken: [0.92, 0], golem: [1, 0],
};
export function seatOf(e, legendBody) {
    const plan = e.type === "legend" ? legendBody : e.look?.plan;
    const [h, dx] = SEAT[plan] ?? [0.85, 0];
    const k = e.type === "legend" ? 1 : Math.max(0.3, e.size ?? 1), f = e.type === "legend" ? (e.dir === "left" ? -1 : 1) : (e.lastF ?? 1);
    const top = e.top ?? 30, hunch = e.look?.mood === "creepy" && plan === "biped" ? 0.85 : 1;
    return { h: Math.round(top * h * hunch), dx: Math.round(dx * k * f), f };
}

/** A red saddle with straps hanging down each side. */
function saddle(c, x, y) {
    c.fillStyle = "#4a2416"; c.fillRect(x - 6, y, 1, 6); c.fillRect(x + 5, y, 1, 6);
    c.fillStyle = "#c9a040"; c.fillRect(x - 7, y + 6, 3, 2); c.fillRect(x + 4, y + 6, 3, 2);
    ell(c, x, y + 1, 7, 2.8, "#5a2014");
    ell(c, x, y, 6.5, 2.4, "#b8442a");
    ell(c, x - 1.5, y - 0.6, 3, 1, "#e0704a");
}

/** The hero sitting astride, legs down either side, bobbing with each step. */
export function drawRider(c, p, x, y, t, moving, firing) {
    saddle(c, x, y);
    const leg = (sx, col) => { c.strokeStyle = col; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.moveTo(x + sx * 2, y - 1); c.lineTo(x + sx * 4.5, y + 3); c.lineTo(x + sx * 4, y + 7); c.stroke(); c.fillStyle = "#2a2420"; c.fillRect(Math.round(x + sx * 4) - 2, Math.round(y + 7) - 1, 4, 2); };
    leg(-1, "#25406a");
    c.save();
    c.beginPath(); c.rect(x - 40, y - 70, 80, 70); c.clip(); // only the top half shows: the legs are round the monster
    const lean = firing ? 1.5 : 0;
    drawHero(c, x + lean * (p.dir === "left" ? -1 : 1), y + 7 + (moving ? 0 : Math.round(Math.sin(t * 2.5) * 0.5)), p);
    c.restore();
    leg(1, "#31507f");
}

/** The bubble over a monster you can ride: "E Ride!", bobbing. Returns its box in screen pixels. */
export function drawRideBubble(c, x, y, t) {
    const by = Math.round(y - 10 + Math.sin(t * 4) * 2), w = 46, h = 17;
    c.save();
    c.fillStyle = "rgba(20,15,30,.85)"; c.beginPath(); c.roundRect(x - w / 2 - 1, by - h - 1, w + 2, h + 2, 6); c.fill();
    c.fillStyle = "#fff7d6"; c.beginPath(); c.roundRect(x - w / 2, by - h, w, h, 5); c.fill();
    c.beginPath(); c.moveTo(x - 4, by); c.lineTo(x + 4, by); c.lineTo(x, by + 5); c.fill();
    c.fillStyle = "#2a2440"; c.beginPath(); c.roundRect(x - w / 2 + 3, by - h + 3, 11, 11, 2); c.fill();
    c.fillStyle = "#fff"; c.font = "bold 9px monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("E", x - w / 2 + 8.5, by - h / 2 + 0.5);
    c.fillStyle = "#b8442a"; c.font = "bold 10px monospace"; c.fillText("RIDE!", x + 6, by - h / 2 + 0.5);
    c.restore();
    return { x: x - w / 2, y: by - h, w, h };
}
