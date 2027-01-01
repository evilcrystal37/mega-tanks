/**
 * render.js — draws a Game onto a small canvas (one art pixel per canvas
 * pixel). CSS scales the canvas up, so every pixel keeps the same size.
 */
import { AIR, B, BLOCKS, isMixer } from "./blocks.js";
import { W, H } from "./world.js";
import { ELEMENTS } from "./weapons.js";
import { LEGEND } from "./legends.js";
import { drawMagic, drawBeam, shotHeight, drawRideBubble } from "./weaponArt.js";
import { Tilt } from "./tilt.js";
import { T, RISE, IMG, SNOWY, CRACKS, GLOW, CREATURE_TOP, GROUND_LOOK, canvas, makeGround, drawHero, drawZombie, drawCreature, drawIcon, unitIcon, blockIcon, drawTreasure, treasureIcon, drawMachine, drawPotion, drawPotionSmoke, monsterPicture, funnelAt, MACHINE_W, MACHINE_H } from "./art.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Creatures that float, swim, or draw their own shadow. */
/** A zombie's pose picture: its size, and where its feet are on it. */
export const POSE_SIZE = 64, POSE_X = 32, POSE_Y = 61;
const shadowPictures = new Map();
function shadowPicture(r) {
    if (!shadowPictures.has(r)) {
        const w = Math.ceil(r + 1) * 2, h = Math.ceil(r * 0.45 + 1) * 2, [cv, c] = canvas(w, h);
        c.fillStyle = "rgba(15,25,15,.32)"; c.beginPath(); c.ellipse(w / 2, h / 2, r, r * 0.45, 0, 0, 7); c.fill();
        shadowPictures.set(r, cv);
    }
    return shadowPictures.get(r);
}
const NO_SHADOW = new Set(["piranha", "orca", "whale", "falsity", "ghost", "eyes", "leviathan", "kraken", "wither", "dragon"]);

/** Fixed random places for flakes, drops and streaks. */
const SCATTER = Array.from({ length: 500 }, () => Math.random() * 4000);
const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** Blocks that stand up but are not cubes: drawn with the rows. */
const STANDING = new Set([B.TORCH, B.CAMPFIRE]);
const isTree = id => id === B.TREE || id === B.BLOSSOM;
/** How far the black hole pulls, in tiles (engine.js uses the same). */
const HOLE_REACH = 2.4;
/** Seconds the potion portal boils over before the monster comes out (engine.js uses the same). */
const BREW_TIME = 1.8;
/** Seconds the mixer shakes before the monster comes out (engine.js uses the same). */
export const MIX_TIME = 2.4;
const slotIcons = new Map();
/** A heart, apple or shield, for when the black hole swallows one. */
function pickupIcon(type) {
    const [img, c] = canvas(8, 8);
    drawIcon(c, type, 1, 1);
    return img;
}
/** A small picture of a creature, zombie or block in a mixer funnel. */
function slotIcon(e) {
    if (e.type === "mutant") return monsterPicture(e.who ?? e);
    const key = `${e.kind}:${e.type}:${e.team}`;
    if (!slotIcons.has(key)) slotIcons.set(key, e.kind === "block" ? blockIcon(e.type) : e.kind === "treasure" ? treasureIcon(e.type) : unitIcon(key, e.kind, e.type, e.team));
    return slotIcons.get(key);
}

/** Floors that keep their own look under snow. */
/** Floor blocks whose picture changes all the time. */
const MOVES = new Uint8Array(256);
for (const id of [B.WATER, B.PORTAL, B.LAVA, ...Object.keys(IMG.belts)]) MOVES[id] = 1;
const NO_SNOW = new Set([B.SPIKES, B.WEB, B.ZAP, B.PORTAL, B.CAKE, B.SPRING, B.NOTE, B.SPEED, B.PUSH_UP, B.PUSH_DOWN, B.PUSH_LEFT, B.PUSH_RIGHT, B.ICE]);

export class Renderer {
    constructor(el, settings) {
        this.el = el;
        this.cfg = settings;
        this.c = el.getContext("2d");
        this.grounds = new Map(); // ground look -> its pictures, made when first needed
        this.ground = this.groundFor("grass");
        [this.dark, this.dc] = canvas(1, 1);
        this.cam = { x: W * T / 2, y: H * T / 2 };
        this.bits = [];
        this.beams = []; // rays and lightning from monster weapons, fading out
        this.rideBox = null; // the "Ride!" bubble, in map pixels, for clicks
        this.texts = [];
        this.sucks = [];
        this.flings = []; // blocks the mixer spits out, flying to where they land
        this.poses = new Map(); // zombie pictures, by pose
        this.gulps = []; // things spiralling into the black hole
        this.holeWaves = []; // rings of light when the black hole throws something out
        this.holeFlash = 0;
        this.shake = 0;
        this.flash = 0;
        this.t = 0;
        this.tilt = new Tilt(); // the camera leans back by the "Camera tilt" setting (tilt.js)
        this.tilted = false;
        this.tiltCss = "";
        this.resize();
    }

    /**
     * Size the canvas to the screen. While tilted it is larger than the screen
     * (fx, fy: where the screen's top-left lies on it, in canvas pixels) and
     * leaned back with CSS; fw, fh are the screen's size in canvas pixels.
     */
    resize() {
        const r = this.el.parentElement.getBoundingClientRect();
        if (!r.width || !r.height) return;
        // A phone held sideways is short: size the world for its width more, or everything comes out tiny.
        const tall = document.body.dataset.device === "phone" ? 190 : 270;
        const auto = clamp(Math.round(Math.min(r.width / 430, r.height / tall)), 1, 6);
        // Quarter steps keep the pixels nearly even at every scale.
        this.scale = clamp(Math.round(auto * this.cfg.zoom / 100 * 4) / 4, 0.5, 12);
        this.frameW = r.width; this.frameH = r.height;
        this.fw = Math.ceil(r.width / this.scale);
        this.fh = Math.ceil(r.height / this.scale);
        const st = this.el.style;
        if (this.tilted) {
            const k = Tilt.reach(r.height, this.tilt.max), sc = this.scale;
            this.fx = Math.ceil(r.width * (k.wide - 1) / 2 / sc) + 2;
            this.fy = Math.ceil((k.above - r.height / 2) / sc) + 2;
            this.vw = this.fw + this.fx * 2;
            this.vh = this.fy + Math.ceil((r.height / 2 + k.below) / sc) + 2;
            Object.assign(st, { position: "absolute", left: `${-this.fx * sc}px`, top: `${-this.fy * sc}px`, width: `${this.vw * sc}px`, height: `${this.vh * sc}px`,
                transformOrigin: `${this.fx * sc + r.width / 2}px ${this.fy * sc + r.height / 2}px` });
        } else {
            this.fx = this.fy = 0;
            this.vw = this.fw; this.vh = this.fh;
            Object.assign(st, { position: "", left: "", top: "", width: "", height: "", transformOrigin: "", transform: "" });
        }
        this.tiltCss = "";
        for (const e of [this.el, this.dark]) { e.width = this.vw; e.height = this.vh; }
        this.c.imageSmoothingEnabled = false;
    }

    /** A mouse position (client coordinates) on the canvas, in canvas pixels, or null off the screen. */
    toCanvas(clientX, clientY) {
        const r = this.el.parentElement.getBoundingClientRect();
        if (clientX < r.left || clientY < r.top || clientX >= r.right || clientY >= r.bottom) return null;
        const dx = clientX - r.left - r.width / 2, dy = clientY - r.top - r.height / 2;
        const q = this.tilted ? this.tilt.unproject(dx, dy, r.height) : { x: dx, y: dy };
        return { x: (q.x + r.width / 2) / this.scale + this.fx, y: (q.y + r.height / 2) / this.scale + this.fy };
    }

    /** Which cell is under a mouse position (client coordinates). */
    cellAt(clientX, clientY) {
        if (this.in3d) { const w = this.v3.pick(clientX, clientY); return w && w.x >= 0 && w.y >= 0 && w.x < W && w.y < H ? { x: Math.floor(w.x), y: Math.floor(w.y) } : null; }
        const q = this.toCanvas(clientX, clientY);
        if (!q) return null;
        const x = Math.floor((q.x + this.ox) / T), y = Math.floor((q.y + this.oy) / T);
        return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
    }

    /** The point on the mixer under the mouse, in flat-map tiles: its picture in 3D, the map when flat. */
    mixerAt(clientX, clientY) { return this.cardAt(clientX, clientY, "mixer"); }
    /** The same for the potion portal. */
    potionAt(clientX, clientY) { return (this.in3d && this.v3.pickCard(clientX, clientY, "potion-top")) || this.cardAt(clientX, clientY, "potion"); }
    /** The point on a standing card (by its key) under the mouse in 3D, in flat-map tiles; the map point when flat. */
    cardAt(clientX, clientY, key) {
        return (this.in3d && this.v3.pickCard(clientX, clientY, key)) || this.worldAt(clientX, clientY);
    }

    /** The point under a mouse position in tiles, with fractions, or null off the field. */
    worldAt(clientX, clientY) {
        if (this.in3d) return this.v3.pick(clientX, clientY);
        const q = this.toCanvas(clientX, clientY);
        return q && { x: (q.x + this.ox) / T, y: (q.y + this.oy) / T };
    }

    /** Ease the tilt, switch the canvas between flat and tilted, and lean it back. */
    updateTilt(dt) {
        // Settings (Screen): tilt on or off, and the most tilt. A change applies at once.
        // The Screen setting "Camera tilt", in degrees, on every screen. A change eases in; the first one is at once.
        const want = Number.isFinite(this.cfg.tilt) ? this.cfg.tilt : 10;
        if (want !== this.tilt.max || this.tilt.target !== want) {
            this.tilt.max = want;
            this.tilt.target = want;
            if (!this.tiltStarted) this.tilt.pitch = want;
            if (this.tilted) this.resize(); // the leaned-back canvas is sized for the tilt
        }
        this.tiltStarted = true;
        this.tilt.update(dt);
        // Tilted, the world turns into real 3D (view3d.js, loaded the first time); with the
        // "3D view" setting off, or if WebGL fails, the flat picture just leans back instead.
        const want3d = this.tilt.on && this.cfg.view3d !== false && !this.v3failed;
        if (want3d && !this.v3 && !this.v3loading) {
            this.v3loading = true;
            import("./view3d.js").then(m => { this.v3 = new m.View3D(this.el.parentElement, this.el); }).catch(err => { console.warn("3D view unavailable:", err); this.v3failed = true; });
        }
        this.in3d = want3d && !!this.v3;
        this.v3?.show(this.in3d);
        this.el.style.opacity = this.in3d ? "0" : ""; // still there, invisible: it takes the mouse
        const lean = this.tilt.on && !want3d;
        if (lean !== this.tilted) { this.tilted = lean; this.resize(); }
        if (this.tilted) {
            const css = this.tilt.css(this.frameH);
            if (css !== this.tiltCss) { this.tiltCss = css; this.el.style.transform = css; }
        }
    }

    reset() { this.holeWaves = []; this.holeFlash = 0; this.gulps = []; this.flings = []; this.sucks = []; this.bits = []; this.texts = []; this.shake = this.flash = 0; this.bolt = null; this.snap = true; this.look = null; this.free = null; }

    /** Free camera, for building: it starts on the player and then only moves when panned. */
    pan(dx, dy) { if (this.look) { this.look.x += dx * T; this.look.y += dy * T; } }
    /** In a game: move the camera away from the hero to look around (tiles), until lookHome(). */
    lookAround(dx, dy) { this.free ??= { x: this.cam.x, y: this.cam.y }; this.free.x += dx * T; this.free.y += dy * T; }
    lookHome() { this.free = null; }

    // ── Particles ─────────────────────────────────────────────────────

    burst(x, y, colors, n, speed = 40, life = 0.5, up = 30) {
        if (!this.cfg.bits || this.bits.length > 700) return;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * 7, s = Math.random() * speed;
            this.bits.push({ x: x * T, y: y * T, z: 4 + Math.random() * 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: Math.random() * up, t: life * (0.5 + Math.random()), c: colors[i % colors.length], s: 1 + (Math.random() < 0.5) });
        }
    }

    /** Turn game events into particles, shakes and floating numbers. */
    effects(fx) {
        for (const f of fx) {
            const col = f.id ? BLOCKS[f.id].color : "#fff";
            switch (f.t) {
                case "place": this.burst(f.x, f.y, [col, "#fff"], 6, 30, 0.3); break;
                case "dig": this.burst(f.x, f.y, ["#80583a", "#b9a184"], 8, 30, 0.4); break;
                case "chip": this.burst(f.x, f.y, [col], 3, 30, 0.35); break;
                case "break": this.burst(f.x, f.y, [col, col, "#3a2a20"], 14, 55, 0.6, 50); break;
                case "rip": this.burst(f.x, f.y, [col], 10, 110, 1.1, 130); break;
                case "hurt": this.burst(f.x, f.y, f.kind === "player" ? ["#e8413a"] : f.kind === "zombie" ? ["#79a85a", "#4c7038"] : ["#8d5bb0", "#c9c2d6"], 5, 45, 0.4); if (f.kind === "player") this.shake = Math.max(this.shake, 3); break;
                case "death": this.burst(f.x, f.y, f.kind === "zombie" ? ["#79a85a", "#4f6f8a", "#e9e9e9"] : ["#5d4c73", "#c9c2d6", "#e9e9e9"], 18, 60, 0.7, 60); break;
                case "playerDeath": this.burst(f.x, f.y, ["#f0b429", "#31507f", "#e0aa7e"], 30, 80, 0.9, 80); this.shake = 6; break;
                case "weapon": { const k = ELEMENTS[f.el]?.col ?? ["#fff"]; this.burst(f.x, f.y - 0.3, [...k, "#fff"], f.how === "breath" || f.how === "stream" ? 1 : 5, 30, 0.25, 40); break; }
                case "magic-hit": case "magic-pop": { const k = ELEMENTS[f.el]?.col ?? ["#fff"]; this.burst(f.x, f.y, [...k, "#fff"], f.t === "magic-hit" ? 9 : 4, 50, 0.4, 50); break; }
                case "beam": this.beams.push({ ...f, t: f.chain ? 0.18 : 0.28, dur: f.chain ? 0.18 : 0.28 }); if (!f.chain) this.shake = Math.max(this.shake, 1.5); break;
                case "build": this.burst(f.x, f.y, [BLOCKS[f.id]?.color ?? "#fff", "#fff", "#b9a184"], 10, 40, 0.4, 50); break;
                case "climb": this.burst(f.x, f.y, ["#b9a184", "#fff"], 8, 30, 0.4, 30); break;
                case "mounted": this.burst(f.x, f.y - 1, ["#ffd23a", "#fff", "#ff7aa8", "#7cff6b"], 26, 70, 0.8, 90); this.texts.push({ x: f.x * T, y: f.y * T - 50, text: "YOU'RE IN!", t: 1.4 }); break;
                case "dismount": this.burst(f.x, f.y, ["#b9a184", "#fff"], 10, 40, 0.4, 40); break;
                case "rider-fall": this.burst(f.x, f.y, ["#b9a184", "#e8413a", "#fff"], 16, 60, 0.6, 60); this.shake = Math.max(this.shake, 3); break;
                case "boom": if (f.el) { const k = ELEMENTS[f.el]?.col ?? ["#fff"]; this.burst(f.x, f.y, [...k, ...k, "#fff"], f.small ? 22 : 40, f.small ? 80 : 120, 0.6, 70); this.shake = Math.max(this.shake, f.small ? 2 : 5); break; }
                    if (f.small) { this.burst(f.x, f.y, ["#fff3b0", "#ffab3d", "#4a4340"], 18, 80, 0.5, 60); break; } this.burst(f.x, f.y, ["#fff3b0", "#ffab3d", "#e2571f", "#4a4340"], 46, 130, 0.7, 90); this.shake = Math.max(this.shake, 8); this.flash = Math.max(this.flash, 0.18); break;
                case "zap": this.bolt = { x: f.x, y: f.y, t: 0.22 }; this.flash = Math.max(this.flash, 0.35); this.shake = Math.max(this.shake, 4); this.burst(f.x, f.y, ["#fff", "#bfe3ff"], 16, 90, 0.4); break;
                case "stomp": this.burst(f.x, f.y, ["#80583a", "#b9a184"], 22, 80, 0.5); this.shake = Math.max(this.shake, 5); break;
                case "land": case "spring": this.burst(f.x, f.y, ["#b9a184", "#80583a"], 8, 40, 0.4); break;
                case "spout": this.burst(f.x, f.y, ["#dff4ff", "#bfe6ff", "#fff"], 14, 30, 0.8, 70); break;
                case "splash": this.burst(f.x, f.y, ["#9fd3f0", "#e3f4ff"], 12, 50, 0.5, 60); break;
                case "siren": this.burst(f.x, f.y, ["#ffd24a", "#ff3b30", "#fff"], 24, 130, 0.7, 40); this.shake = Math.max(this.shake, 4); break;
                case "blink": this.burst(f.x, f.y, ["#15141a", "#3a3742"], 16, 40, 0.6); break;
                case "vanish": this.burst(f.x, f.y, ["#b7b3c4", "#6c667d"], 14, 40, 0.7); break;
                case "respawn": this.burst(f.x, f.y, ["#6ff0e0", "#fff"], 24, 50, 0.8, 70); break;
                case "portal": this.burst(f.x, f.y, ["#a15cf0", "#e7c9ff", "#fff"], 18, 60, 0.6, 60); break;
                case "spark": this.burst(f.x, f.y, ["#8cf0ff", "#fff"], 6, 50, 0.3); break;
                case "note": this.burst(f.x, f.y, ["#c78be0", "#ffe27a"], 5, 20, 0.8, 70); break;
                case "pickup": this.burst(f.x, f.y, ["#fff3b0", "#fff"], 12, 40, 0.5); break;
                case "grab": this.burst(f.x, f.y, ["#fff", "#ffe0bd"], 8, 40, 0.4, 40); break;
                case "stomp": this.shake = Math.max(this.shake, 3); this.burst(f.x, f.y, ["#8a7a5a", "#6a5a40"], 10, 50, 0.5, 30); break;
                case "toss": this.burst(f.x, f.y, f.hole ? ["#a15cf0", "#e3b1ff", "#ffd27a", "#fff"] : ["#7cff6b", "#d9ffd2", "#3fbf3a", "#fff"], f.hole ? 14 : 26, 120, 0.8, 110); this.shake = Math.max(this.shake, f.hole ? 1 : 3);
                    if (f.to) this.flings.push({ x: f.x, y: f.y, to: f.to, icon: f.kind === "treasure" ? treasureIcon(f.type) : slotIcon(f), t: 0, dur: f.dur ?? 0.6, hole: !!f.hole }); break;
                case "treasure": this.burst(f.x, f.y - 0.4, ["#fff3b0", "#ffffff", "#9fe8ff", "#ffd23d"], 22, 70, 0.7, 80); this.texts.push({ x: f.x * T, y: f.y * T - 24, text: "Treasure!", t: 1.2 }); break;
                case "swallow": {
                    // Its own picture, as it looked when it went in (a creature drawn whole); a block or pickup as its icon.
                    const icon = (f.who && this.snapshot(f.who)) || (f.kind === "block" ? blockIcon(f.type) : f.kind === "pickup" ? pickupIcon(f.type) : slotIcon(f));
                    const big = f.who ? Math.min(2.2, Math.max(1, (f.size ?? 1) * 0.6)) : Math.min(3, f.size ?? 1);
                    this.gulps.push({ icon, hx: f.hx, hy: f.hy, r0: Math.max(0.8, Math.hypot(f.x - f.hx, f.y - f.hy)), a0: Math.atan2(f.y - f.hy, f.x - f.hx), size: big, t: 0, real: !!f.who });
                    break;
                }
                case "crumble": this.burst(f.x, f.y, ["#e9e4d0", "#cfc8b4", "#a8978a", "#ffffff"], 16, 45, 0.6, 35); break;
                case "hole-burp": this.burst(f.x, f.y, ["#a15cf0", "#e3b1ff", "#ffd27a", "#fff"], 30, 110, 0.7, 70); this.shake = Math.max(this.shake, 2); this.holeWaves.push({ t: 0 }); this.holeFlash = 1; break;
                case "hole-throw": this.burst(f.x, f.y, ["#ffd27a", "#a15cf0", "#fff"], 30, 140, 0.6, 60); this.shake = Math.max(this.shake, 4); break;
                case "coin-wrong": this.shake = Math.max(this.shake, 2); this.burst(f.x, f.y - 2.5, ["#ff3b30", "#ff8a7a", "#fff"], 18, 60, 0.6, 50); break;
                case "feed": this.sucks.push({ x: f.from.x, y: f.from.y, to: f, icon: slotIcon(f), t: 0 }); this.burst(f.x, f.y, ["#7cff6b", "#d9ffd2", "#fff"], 14, 40, 0.6, 50); break;
                case "mixer-go": this.burst(f.x, f.y - 1, ["#7cff6b", "#ffe27a", "#fff", "#a15cf0"], 40, 90, 1.2, 80); this.shake = Math.max(this.shake, 3); break;
                case "potion-add": this.burst(f.x, f.y - 1.5, ["#9fe2f2", "#ffffff", "#ffd23d"], 12, 40, 0.6, 60); break;
                case "potion-no": this.burst(f.x, f.y - 2, ["#ff3b30", "#ff8a7a", "#fff"], 14, 60, 0.5, 50); break;
                case "potion-ready": this.burst(f.x, f.y - 2, ["#ff5ca8", "#ffd23d", "#5fe38a", "#6a8cff", "#ffffff"], 50, 110, 1.1, 120); this.shake = Math.max(this.shake, 2); break;
                case "potion-cast": this.burst(f.x, f.y - 2, ["#ffd23d", "#ffffff", "#e3b1ff", "#8ff0ff"], 90, 150, 1.4, 140); this.shake = Math.max(this.shake, 4); this.flash = Math.max(this.flash, 0.3); break;
                case "potion-cold": this.burst(f.x, f.y - 2, ["#9fe2f2", "#c9c9c9", "#ffffff"], 26, 60, 0.8, 50); break;
                case "mutant": if (f.legend) { this.burst(f.x, f.y, ["#fff3b0", "#ffffff", "#9fe8ff", "#ffd23d", "#e3b1ff"], 160, 180, 1.6, 140); this.flash = 0.8; }
                    else this.burst(f.x, f.y, ["#7cff6b", "#3fbf3a", "#8a0f12", "#1a0d10"], 90, 140, 1.2, 110); this.bolt = { x: f.x, y: f.y, t: 0.3 }; this.shake = Math.max(this.shake, 9); this.flash = Math.max(this.flash, 0.45); this.texts.push({ x: f.x * T, y: f.y * T - 50, text: `${f.name}!`, t: 2.5 }); break;
                case "points": this.texts.push({ x: f.x * T, y: f.y * T - 24, text: `+${f.pts}`, t: 0.9 }); break;
            }
        }
    }

    // ── Frame ─────────────────────────────────────────────────────────

    draw(g, dt, { ghost = null, landing = null, hover = null, drift = false } = {}) {
        this.marks = { ghost, landing, hover }; // the 3D view draws them too
        const { c, vw, vh } = this;
        if (!vw) return;
        this.t += dt;
        this.updateTilt(dt);
        if (this.vw !== vw) return; // the canvas was just resized for the tilt: draw from the next frame
        // Heights while tilted: standing things are stretched up from their feet by as much as the
        // tilt flattens them, so they stay upright; blocks' front faces grow, so walls rise.
        const rad = this.tilt.pitch * Math.PI / 180;
        this.up = 1 / Math.cos(rad);
        this.face = Math.round(RISE + T * 0.9 * Math.tan(rad)); // a block's front face, in map pixels (RISE when flat)
        this.follow(g, dt, drift);
        const t = this.t;
        if (this.in3d) {
            this.up = this.v3.reach; this.face = RISE;
            this.v3.draw(this, g, dt, t, this.tilt.pitch);
            return;
        }

        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = "#22361f";
        c.fillRect(0, 0, vw, vh);
        c.translate(-this.ox, -this.oy);

        this.ground = this.groundFor(g.world.ground);
        c.drawImage(this.ground.grass, 0, 0);
        if (g.snow > 0) { c.globalAlpha = g.snow * 0.92; c.drawImage(this.ground.snow, 0, 0); c.globalAlpha = 1; }

        const x0 = clamp(Math.floor(this.ox / T) - 1, 0, W - 1), x1 = clamp(Math.ceil((this.ox + vw) / T) + 1, 0, W - 1);
        const y0 = clamp(Math.floor(this.oy / T) - 1, 0, H - 1), y1 = clamp(Math.ceil((this.oy + vh) / T) + 2, 0, H - 1);
        this.flatBlocks(g, x0, x1, y0, y1, t);
        this.warnings(g, t);
        this.blackHole(g, t, dt);
        this.rideRing(g, t);
        this.grabRing(t);
        if (landing?.kind === "spot") this.landingMark(landing, t); // on the ground: the creature, and others, stand over it

        // Rows from back to front, so near things cover far things.
        const rows = Array.from({ length: H }, () => []), air = [];
        const add = (e, draw) => { if (Number.isFinite(e.x + e.y) && e.x * T > this.ox - 160 && e.x * T < this.ox + vw + 160) (e.z > 0.3 ? air : rows[clamp(Math.floor(e.y), 0, H - 1)]).push({ y: e.y, draw: () => this.standing(e.y * T, draw) }); }; // something broken is skipped, never the whole picture
        const p = g.player;
        if (p.riding && p.climb) add({ x: p.riding.x, y: p.riding.y + 0.05, z: p.riding.z }, () => this.climber(g, p, t)); // scrambling up its side
        else if (!p.dead && g.mode !== "build" && !p.riding) add(p, () => this.hero(g, p)); // while building only a placed hero shows; a rider is drawn on its monster
        for (const z of g.zombies) add(z, () => this.zombie(z));
        for (const e of g.creatures) {
            if (e.buried) { drawCreature(c, Math.round(e.x * T), Math.round(e.y * T), e, t); this.badge(g, e, 12); } else add(e, () => this.creature(g, e, t));
        }
        for (const k of g.pickups) add(k, () => this.pickup(k, t));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) this.standingBlock(g, x, y, t);
            rows[y].sort((a, b) => a.y - b.y).forEach(d => d.draw());
            for (let x = x0; x <= x1; x++) if (g.world.get(x, y) === B.BUSH) this.standing((y + 1) * T, () => {
                const inside = !p.dead && Math.floor(p.x) === x && Math.floor(p.y) === y;
                c.globalAlpha = inside ? 0.72 : 1;
                c.drawImage(IMG[B.BUSH], x * T - 2, y * T - 3);
                if (g.snow > 0) { c.globalAlpha *= g.snow; c.drawImage(SNOWY[B.BUSH], x * T - 2, y * T - 3); }
                c.globalAlpha = 1;
            });
        }
        air.sort((a, b) => a.y - b.y).forEach(d => d.draw());
        this.holeFront(t, dt);
        this.shots(g, t);
        this.magic(g, t, dt);
        this.sucked(dt);
        this.particles(dt);
        this.rideHint(g, t);
        if (g.weather?.type === "tornado") this.tornado(g.weather, t);
        this.lights(g, t);
        this.sky(g, t, dt);
        if (ghost) this.ghostBlock(g, ghost, t);
        if (landing?.kind === "cell") {
            this.landingMark(landing, t);
            if (landing.blocked) { // the mouse is over a taken cell: red, it can't go there
                const b = landing.blocked, X = b.x * T, Y = b.y * T - (b.level > 0 ? (b.level + 1) * (this.face ?? RISE) : 0);
                this.c.fillStyle = "rgba(255,90,69,.35)"; this.c.fillRect(X, Y, T, T);
                this.c.strokeStyle = "#ff5a45"; this.c.lineWidth = 2; this.c.strokeRect(X + 1, Y + 1, T - 2, T - 2); this.c.lineWidth = 1;
            }
        }
        this.labels(dt);
        this.overlay(g, dt);
    }

    groundFor(look) {
        if (!this.grounds.has(look)) this.grounds.set(look, makeGround(look));
        return this.grounds.get(look);
    }

    follow(g, dt, drift) {
        const p = g.player, fit = (v, view, world) => view >= world ? world / 2 : clamp(v, view / 2, world - view / 2);
        let tx = p.x * T, ty = p.y * T - 8;
        if (g.mode === "build") {
            this.look ??= { x: tx, y: ty };
            // Keep the free camera inside the map, so panning back starts at once.
            this.look.x = fit(this.look.x, this.fw, W * T);
            this.look.y = fit(this.look.y, this.fh, H * T + RISE);
            tx = this.look.x; ty = this.look.y; this.snap = true;
        } else if (this.free) { // looking around in a game: inside the map
            this.free.x = fit(this.free.x, this.fw, W * T);
            this.free.y = fit(this.free.y, this.fh, H * T + RISE);
            tx = this.free.x; ty = this.free.y;
        }
        if (drift) { tx = (W / 2 + Math.sin(this.t * 0.07) * 14) * T; ty = (H / 2 + Math.cos(this.t * 0.09) * 8) * T; }
        const k = this.snap ? 1 : Math.min(1, dt * 7);
        this.snap = false;
        this.cam.x += (tx - this.cam.x) * k;
        this.cam.y += (ty - this.cam.y) * k;
        this.shake = Math.max(0, this.shake - dt * 18);
        const s = calmMotion.matches || !this.cfg.shake ? 0 : this.shake;
        // The flat view stops at the map's edges; tilted, it slides toward keeping you in the
        // middle, where the tilt pivots, so you never end up off the bottom of the screen.
        const tk = Math.min(1, this.tilt.pitch / 45);
        const cx = fit(this.cam.x, this.fw, W * T), cy = fit(this.cam.y, this.fh, H * T + RISE);
        this.ox = Math.round(cx + (this.cam.x - cx) * tk - this.fw / 2 - this.fx + (Math.random() - 0.5) * s);
        this.oy = Math.round(cy + (this.cam.y - cy) * tk - this.fh / 2 - RISE / 2 - this.fy + (Math.random() - 0.5) * s);
    }

    /**
     * The floor blocks that never move, painted once on a picture of the whole map. Later only the cells that
     * changed are painted again. What moves (water, lava, belts, portals) is listed, to be drawn every frame.
     */
    floorPicture(w) {
        const f = this.floor ??= { world: null, version: -1, was: new Uint8Array(W * H), moving: [] };
        if (f.world === w && f.version === w.version) return f;
        if (!f.cv) { [f.cv, f.c] = canvas(W * T, H * T); }
        if (f.world !== w) { f.c.clearRect(0, 0, W * T, H * T); f.was.fill(AIR); f.world = w; }
        f.version = w.version;
        f.moving.length = 0;
        const { cells } = w;
        for (let i = 0; i < cells.length; i++) {
            const id = cells[i];
            if (id === f.was[i]) { if (MOVES[id]) f.moving.push(i); continue; }
            const moves = MOVES[id], flat = id !== AIR && !BLOCKS[id].solid && id !== B.BUSH && !STANDING.has(id);
            if (moves) f.moving.push(i);
            f.was[i] = id;
            const X = i % W * T, Y = Math.floor(i / W) * T;
            f.c.clearRect(X, Y, T, T);
            if (flat && !moves) f.c.drawImage(IMG[id], 0, 0, T, T, X, Y, T, T);
        }
        return f;
    }

    flatBlocks(g, x0, x1, y0, y1, t) {
        const { c } = this, w = g.world;
        if (!(g.snow > 0) && !g.frozen) {
            const f = this.floorPicture(w), X0 = x0 * T, Y0 = y0 * T, wide = (x1 - x0 + 1) * T, high = (y1 - y0 + 1) * T;
            c.drawImage(f.cv, X0, Y0, wide, high, X0, Y0, wide, high);
            for (const i of f.moving) { const x = i % W, y = (i - x) / W; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) this.movingFloor(g, x, y, w.cells[i], t); }
            return;
        }
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const id = w.get(x, y);
            if (id === AIR || BLOCKS[id].solid || id === B.BUSH || STANDING.has(id)) continue;
            const X = x * T, Y = y * T;
            if (!this.movingFloor(g, x, y, id, t)) {
                c.drawImage(IMG[id], X, Y);
                if (!NO_SNOW.has(id) && g.snow > 0) { c.globalAlpha = g.snow * (id === B.FLOWERS || id === B.MUSHROOM ? 0.4 : 0.8); c.drawImage(this.ground.snow, X, Y, T, T, X, Y, T, T); c.globalAlpha = 1; }
            }
        }
    }

    /** A floor block that moves, as it is now. False for one that does not move. */
    movingFloor(g, x, y, id, t) {
        const { c } = this, X = x * T, Y = y * T;
        if (id === B.WATER) {
            c.drawImage(g.frozen ? IMG[B.ICE] : IMG.water[Math.floor(t * 3 + x * 0.5) % 4], X, Y);
            if (g.world.get(x, y - 1) !== B.WATER) { c.fillStyle = "rgba(20,40,30,.35)"; c.fillRect(X, Y, T, 2); }
        } else if (id === B.PORTAL) c.drawImage(IMG.portal[Math.floor(t * 6 + x) % 4], X, Y);
        else if (IMG.belts[id]) c.drawImage(IMG.belts[id][Math.floor(t * 8) % 4], X, Y);
        else if (id === B.LAVA) c.drawImage(IMG.lava[Math.floor(t * 2 + x + y) % 3], X, Y);
        else return false;
        return true;
    }

    /** Draw something that stands on the ground at map row `footY`, kept upright while tilted. */
    standing(footY, draw) {
        if (!(this.up > 1.0005)) { draw(); return; }
        const { c } = this;
        c.save(); c.translate(0, footY); c.scale(1, this.up); c.translate(0, -footY);
        draw();
        c.restore();
    }

    /**
     * A block's picture with its front face (the bottom RISE rows) grown to
     * `this.face` pixels and the rest lifted on top of it: walls rise as the
     * camera tilts. `bottom` is where the front face meets the ground.
     */
    blockImage(img, X, bottom) {
        const { c } = this, f = this.face ?? RISE;
        if (f <= RISE) { c.drawImage(img, X, bottom - img.height); return; }
        const top = img.height - RISE;
        c.drawImage(img, 0, top, img.width, RISE, X, bottom - f, img.width, f);
        c.drawImage(img, 0, 0, img.width, top, X, bottom - f - top, img.width, top);
    }

    standingBlock(g, x, y, t) {
        const { c } = this, w = g.world, id = w.get(x, y);
        if (id <= AIR) return;
        const d = BLOCKS[id], X = x * T, Y = y * T - RISE;
        if (!d.solid && !STANDING.has(id)) return;
        if (STANDING.has(id) || isTree(id)) { this.standing((y + 1) * T, () => this.standingBlockAt(g, x, y, t, id, d, X, Y)); return; }
        this.standingBlockAt(g, x, y, t, id, d, X, Y);
    }

    standingBlockAt(g, x, y, t, id, d, X, Y) {
        const { c } = this, w = g.world, lift = Math.max(0, (this.face ?? RISE) - RISE);
        if (STANDING.has(id)) {
            c.drawImage(IMG[id], X, Y);
            const f = Math.floor(t * 9 + x * 3 + y) % 3;
            c.fillStyle = "#ffe27a";
            if (id === B.TORCH) c.fillRect(X + 7 + (f === 1 ? 1 : 0), Y + 7 - (f === 2 ? 1 : 0), 2, 3);
            else { c.fillRect(X + 6 + f, Y + 9 - f, 3, 4); c.fillStyle = "#ff7a2a"; c.fillRect(X + 4 + f * 2, Y + 11, 2, 3); }
            return;
        }
        const i = y * W + x;
        if (isTree(id)) {
            c.fillStyle = "rgba(20,35,20,.28)"; c.fillRect(X - 1, Y + 20, 18, 5);
            c.drawImage(IMG[id], X - 5, Y - 16);
        } else if (isMixer(id)) {
            if (g.mixer) this.mixer(g, id, t); else c.drawImage(IMG[id], X + (T - MACHINE_W) / 2, Y + T + RISE - MACHINE_H); // while building
            return;
        } else if (id === B.POTION) {
            this.potion(g, t, g.potion?.cell === i ? null : { x: x + 0.5, y: y + 0.5 });
            return;
        } else if (id === B.DOOR) {
            const p = g.player;
            this.blockImage(!p.dead && Math.abs(p.x - x - 0.5) < 1 && Math.abs(p.y - y - 0.5) < 1 ? IMG.doorOpen : IMG[id], X, Y + T + RISE);
        } else {
            if (id !== B.FENCE && id !== B.CACTUS && id !== B.ROCK && !BLOCKS[Math.max(0, w.get(x, y + 1))].solid) { c.fillStyle = "rgba(20,30,20,.25)"; c.fillRect(X, Y + T + RISE, T, 3); }
            // A wall built up: one block on another, each a front face higher. Tall furniture reaches up;
            // walls rise as the camera tilts.
            for (let k = 0; k < w.height(x, y); k++) this.blockImage(IMG[id], X, Y + T + RISE - k * (this.face ?? RISE));
        }
        const stackUp = (Math.max(1, w.height(x, y)) - 1) * (this.face ?? RISE); // the top block of a built-up wall is this much higher
        if (g.snow > 0) { c.globalAlpha = g.snow; if (isTree(id)) c.drawImage(SNOWY[id], X - 5, Y - 16); else this.blockImage(SNOWY[id], X, Y + T + RISE - stackUp); c.globalAlpha = 1; }
        const top = isTree(id) ? 0 : lift + stackUp; // the top face moved up by this much
        if (w.damage[i] > 0 && d.hp) {
            const k = w.damage[i] / g.strength(id);
            if (k > 0.12) c.drawImage(CRACKS[k > 0.7 ? 2 : k > 0.4 ? 1 : 0], X, Y - top);
        }
        if (g.fuses.has(i) && Math.floor(t * 12) % 2) { c.fillStyle = "rgba(255,255,255,.75)"; c.fillRect(X, Y - top, T, T + RISE + top); }
    }

    /** The machine's top-left corner in world pixels. It stands on its cell, three tiles tall. */
    static machineAt(m) { return { x: m.x * T - MACHINE_W / 2, y: (m.y + 0.5) * T - MACHINE_H }; }
    /** Where the mixer's speaker button is, in tiles: just above the machine. */
    static speakerAt(m) { return { x: m.x, y: (Renderer.machineAt(m).y - 9) / T }; }
    /** Where funnel `i` opens, in tiles. */
    static funnelAt(m, i) { const a = Renderer.machineAt(m), f = funnelAt(m.need, i); return { x: (a.x + f.x + f.w / 2) / T, y: (a.y + 6) / T }; }

    /** The machine, the creatures in its funnels, and the speaker while it waits for a coin. */
    mixer(g, id, t) {
        const { c } = this, m = g.mixer, a = Renderer.machineAt(m ?? { x: 0, y: 0, need: 2 });
        const mix = m?.mixT > 0 ? 1 - m.mixT / MIX_TIME : 0, alarm = m?.alarmT > 0, k = alarm ? 2 : mix * 2.5;
        const sx = mix || alarm ? Math.round(Math.sin(t * 60) * k) : 0, sy = mix || alarm ? Math.round(Math.cos(t * 47) * k * 0.6) : 0;
        c.fillStyle = "rgba(10,20,10,.35)"; c.beginPath(); c.ellipse(m.x * T, (m.y + 0.5) * T, 26, 5, 0, 0, 7); c.fill();
        drawMachine(c, Math.round(a.x) + sx, Math.round(a.y) + sy, BLOCKS[id].mixer, BLOCKS[id].color, {
            t, mix, alarm, waiting: !!m.sound, open: Math.max(0, m.openT ?? 0) / 0.9, icons: m.slots.map(slotIcon),
        });
        this.machineHint(m, a, t);
        if (alarm) { // a red siren spins on top (the goo and lights go red in drawMachine)
            const on = Math.floor(t * 8) % 2, bx = m.x * T, by = a.y - 4, ang = t * 9;
            for (const side of [0, Math.PI]) {
                c.fillStyle = "rgba(255,40,30,.22)"; c.beginPath(); c.moveTo(bx, by);
                c.arc(bx, by, 70, ang + side - 0.35, ang + side + 0.35); c.closePath(); c.fill();
            }
            c.fillStyle = "#1c1512"; c.fillRect(Math.round(bx - 6), Math.round(by - 3), 12, 6);
            c.fillStyle = on ? "#ff3b30" : "#a3140c"; c.fillRect(Math.round(bx - 4), Math.round(by - 9), 8, 7);
            c.fillStyle = "rgba(255,255,255,.6)"; c.fillRect(Math.round(bx - 3), Math.round(by - 8), 2, 3);
        }
        if (mix && Math.random() < 0.35) this.burst(m.x + (Math.random() < 0.5 ? -1.4 : 1.4), m.y - 1.5, ["#d8d8d8", "#9a9a9a"], 2, 20, 0.8, 40); // steam
        if (m.sound && !mix && !alarm) { // the speaker button pulses: click me
            const s = Renderer.speakerAt(m), bx = s.x * T, by = s.y * T, r = 7 + Math.sin(t * 6) * 1.2;
            c.fillStyle = "rgba(255,194,71,.3)"; c.beginPath(); c.arc(bx, by, r + 4, 0, 7); c.fill();
            c.fillStyle = "#1c1512"; c.beginPath(); c.arc(bx, by, r + 1.5, 0, 7); c.fill();
            c.fillStyle = "#ffc247"; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill();
            c.fillStyle = "#1c1512"; c.fillRect(bx - 4, by - 1.5, 2, 3); // a speaker with sound waves
            c.beginPath(); c.moveTo(bx - 2, by - 1.5); c.lineTo(bx + 1, by - 4); c.lineTo(bx + 1, by + 4); c.lineTo(bx - 2, by + 1.5); c.fill();
            c.fillRect(bx + 2.5, by - 1, 1, 2); c.fillRect(bx + 4, by - 2.5, 1, 5);
        }
    }

    /** Something carried close: the machine lights up, and bright when letting go puts it in. `a` is its top-left corner. */
    machineHint(m, a, t) {
        if (!m.hint) return;
        const { c } = this;
        const on = m.hint === "in", p = 0.6 + Math.sin(t * 8) * 0.4, x0 = Math.round(a.x) - 4, y0 = Math.round(a.y) - 4, w = MACHINE_W + 8, h = MACHINE_H + 8;
        c.fillStyle = `rgba(255,214,40,${on ? 0.18 + p * 0.12 : 0.08})`; c.fillRect(x0, y0, w, h);
        c.lineWidth = on ? 3 : 2; c.setLineDash(on ? [] : [5, 4]);
        if (on) { c.strokeStyle = "#3a2a00"; c.strokeRect(x0 - 1.5, y0 - 1.5, w + 3, h + 3); }
        c.strokeStyle = on ? `rgba(255,214,40,${0.7 + p * 0.3})` : "rgba(255,214,40,.75)"; c.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
        c.setLineDash([]); c.lineWidth = 1;
        if (on) { // a bouncing arrow: let go here
            const ax = Math.round(m.x * T), ay = Math.round(y0 - 8 - Math.abs(Math.sin(t * 7)) * 5);
            c.fillStyle = "#3a2a00"; c.beginPath(); c.moveTo(ax - 8, ay - 7); c.lineTo(ax + 8, ay - 7); c.lineTo(ax, ay + 3); c.closePath(); c.fill();
            c.fillStyle = "#ffd23d"; c.beginPath(); c.moveTo(ax - 6, ay - 6); c.lineTo(ax + 6, ay - 6); c.lineTo(ax, ay + 1); c.closePath(); c.fill();
        }
    }

    /** The potion portal; above it the smoke and the ingredients so far, each with a green tick. In 3D the two `part`s are cards of their own. */
    potion(g, t, at = null, part = "all") {
        const { c } = this, m = at ?? g.potion, a = Renderer.machineAt(m), brew = m.brewT > 0 ? 1 - m.brewT / BREW_TIME : 0, wild = !!m.word || brew > 0;
        const shake = brew ? Math.round(Math.sin(t * 60) * 2) : m.badT > 0 ? Math.round(Math.sin(t * 45) * 2) : m.word ? Math.round(Math.sin(t * 40) * 0.6) : 0;
        const st = { t, keys: m.keys, ready: !!m.word, brew, bad: m.badT > 0 };
        if (part !== "top") {
            c.fillStyle = "rgba(10,20,10,.35)"; c.beginPath(); c.ellipse(m.x * T, (m.y + 0.5) * T, 24, 5, 0, 0, 7); c.fill();
            drawPotion(c, Math.round(a.x) + shake, Math.round(a.y), st);
            this.machineHint(m, a, t);
        }
        if (part === "jar") return;
        drawPotionSmoke(c, Math.round(a.x), Math.round(a.y), st);
        const n = m.slots?.length ?? 0, w = 17;
        for (let i = 0; i < n; i++) {
            const x = Math.round(m.x * T - n * w / 2 + i * w), y = Math.round(a.y - 13 + Math.sin(t * 3 + i) * (wild ? 2 : 1));
            c.fillStyle = "#120c0a"; c.fillRect(x, y, 16, 16); c.fillStyle = "#f3e6c4"; c.fillRect(x + 1, y + 1, 14, 14);
            const smooth = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
            c.drawImage(slotIcon(m.slots[i]), x + 1, y + 1, 14, 14);
            c.imageSmoothingEnabled = smooth;
            c.lineJoin = "round"; c.beginPath(); c.moveTo(x + 9, y + 12); c.lineTo(x + 11.5, y + 14.5); c.lineTo(x + 16, y + 8.5); // the tick
            c.strokeStyle = "#0e3a12"; c.lineWidth = 4; c.stroke(); c.strokeStyle = "#5dff5a"; c.lineWidth = 2; c.stroke(); c.lineWidth = 1;
        }
    }

    /**
     * The black hole, drawn under everything that stands: the ground inside its
     * halo is bent and slowly turned (light bending round it), shadowed toward
     * the middle; streams of dust spiral in; the far half of a tilted disc of
     * fire glows behind a black core with a bright ring, and a thin arc of the
     * disc's light bends over the top. Whatever it swallows spirals in,
     * stretching long and glowing red, and is gone in a flash. The near half of
     * the disc, the shockwaves and the flashes come after the creatures, in
     * holeFront(). The halo is exactly as far as it pulls.
     */
    blackHole(g, t, dt, part = "all") {
        const h = g.hole?.();
        this.holeAt = h;
        if (!h) { this.gulps = []; this.holeWaves = []; return; }
        const { c } = this, X = h.x * T, Y = h.y * T, R = HOLE_REACH * T, core = T * 0.55;
        if (part === "body") return this.holeBody(X, Y, R, core, t, dt); // in 3D: standing up on its own card

        // Bent light: the ground under the halo, copied, turned and magnified.
        const size = Math.ceil(R * 2 + 6);
        const lens = this.lens ??= document.createElement("canvas");
        // Roomier than the picture on it: a small canvas is kept off the graphics card, and copying the ground to one stalls every frame.
        if (lens.width < Math.max(256, size)) lens.width = lens.height = Math.max(256, size);
        const lc = lens.getContext("2d");
        lc.clearRect(0, 0, size, size);
        lc.drawImage(c.canvas, Math.round(X - this.ox - size / 2), Math.round(Y - this.oy - size / 2), size, size, 0, 0, size, size);
        c.save();
        c.beginPath(); c.ellipse(X, Y, R, R * 0.8, 0, 0, 7); c.clip();
        c.translate(X, Y); c.rotate(t * 0.35); c.scale(1.18, 1.18);
        c.drawImage(lens, 0, 0, size, size, -size / 2, -size / 2, size, size);
        c.restore();
        const shade = c.createRadialGradient(X, Y, core * 0.8, X, Y, R);
        shade.addColorStop(0, "rgba(10,0,20,.9)"); shade.addColorStop(0.45, "rgba(40,5,70,.45)"); shade.addColorStop(1, "rgba(40,5,70,0)");
        c.fillStyle = shade; c.beginPath(); c.ellipse(X, Y, R, R * 0.8, 0, 0, 7); c.fill();
        // Three streams of dust spiralling in.
        for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 22; k++) {
            const ph = (t * 0.45 + k / 22) % 1, r = R * (1 - ph) + core * ph, a = arm * 2.094 + ph * 5.5 + t * 0.9;
            c.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
            c.fillStyle = ph > 0.7 ? "#ffd27a" : ph > 0.4 ? "#e07bff" : "#8a5cff";
            c.fillRect(Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r * 0.8), ph > 0.6 ? 2 : 1, ph > 0.6 ? 2 : 1);
        }
        c.globalAlpha = 1;
        if (part === "all") this.holeBody(X, Y, R, core, t, dt);
    }

    /** A creature's picture on its own small canvas (feet at the bottom middle), for the swallow animation. */
    snapshot(e) {
        try {
            const top = Math.min(120, e.top ?? CREATURE_TOP[e.type] ?? 30), w = Math.ceil(Math.max(32, top * 1.3)), h = Math.ceil(top + 12);
            const [cv, c] = canvas(w, h), copy = { ...e, held: null, gone: false, flash: 0, born: 0, z: 0, vx: 0, vy: 0 };
            if (e.kind === "zombie") drawZombie(c, w / 2, h - 4, copy); else drawCreature(c, w / 2, h - 4, copy, this.t ?? 0);
            return cv;
        } catch { return null; }
    }

    /** The black hole's far disc, what it swallows, and its core: on the ground when flat, floating up on a card in 3D. */
    holeBody(X, Y, R, core, t, dt) {
        const { c } = this;
        this.holeDisc(X, Y, R, core, t, false);
        // Whatever it swallows: first it struggles and is lifted off its feet, then it whirls in faster and faster,
        // stretched long toward the middle and glowing hot, leaving ghostly copies behind; gone in a flash and a ring of light.
        const DUR = 1.5;
        const where = k => k < 0.15 ? 0 : ((k - 0.15) / 0.85) ** 1.7; // along the spiral: it hangs on, then speeds up
        for (const q of this.gulps) {
            q.t += dt;
            const k = Math.min(1, q.t / DUR);
            const at = kk => {
                const e = where(kk), rr = q.r0 * T * (1 - e) ** 1.3 + core * 0.2 * (1 - e), a = q.a0 + e * 12;
                return { x: X + Math.cos(a) * rr + (kk < 0.15 ? Math.sin(q.t * 60) * 1.5 : 0), y: Y + Math.sin(a) * rr * 0.8 - Math.sin(Math.min(1, kk / 0.15) * Math.PI / 2) * 6 * (1 - e), e };
            };
            const p = at(k), e = p.e, s = 16 * q.size * (1 - e * 0.88), ang = Math.atan2(Y - p.y, X - p.x);
            // the dust it drags in with it
            if (k > 0.15 && k < 0.95 && Math.random() < 0.7) this.bits.push({ x: p.x, y: p.y, z: 0, vx: (X - p.x) * 2.2, vy: (Y - p.y) * 2.2, vz: 0, t: 0.35, c: Math.random() < 0.5 ? "#e3b1ff" : "#ffd27a", s: 1 });
            // ghostly copies behind it, in purple
            for (let i = 3; i >= 1; i--) {
                const g2 = at(Math.max(0, k - i * 0.035));
                if (g2.e <= 0) continue;
                c.save(); c.globalAlpha = 0.18 * (4 - i) * (1 - e * 0.5); c.translate(g2.x, g2.y); c.rotate(ang); c.scale(1 + g2.e * 3, Math.max(0.12, 1 - g2.e * 0.85));
                const gs = 16 * q.size * (1 - g2.e * 0.88);
                c.fillStyle = "#b46cff"; c.beginPath(); c.ellipse(0, -gs * 0.3, gs * 0.45, gs * 0.45, 0, 0, 7); c.fill();
                c.restore();
            }
            // hot glow round it as it nears the middle
            if (e > 0.25) {
                const gl = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.1);
                gl.addColorStop(0, `rgba(255,${Math.round(220 - e * 160)},120,${Math.min(0.9, e)})`); gl.addColorStop(1, "rgba(255,60,20,0)");
                c.fillStyle = gl; c.beginPath(); c.arc(p.x, p.y, s * 1.1, 0, 7); c.fill();
            }
            c.save(); c.translate(p.x, p.y); c.rotate(e > 0 ? ang : Math.sin(q.t * 30) * 0.15); c.scale(1 + e * 3, Math.max(0.12, 1 - e * 0.85));
            c.globalAlpha = 1 - e * 0.3;
            const ih = q.icon ? s * q.icon.height / Math.max(q.icon.width, q.icon.height) : s, iw = q.icon ? s * q.icon.width / Math.max(q.icon.width, q.icon.height) : s;
            if (q.icon) c.drawImage(q.icon, -iw / 2, q.real && !e ? -ih : -ih / 2, iw, ih); else { c.fillStyle = "#6a1f8c"; c.fillRect(-s / 2, -s / 2, s, s); }
            c.restore();
            if (k >= 1 && !q.done) { // gulp: the core swells, a flash, a ring of light, sparks
                q.done = true;
                this.holeFlash = 1; this.holeGulp = 1; this.holeWaves.push({ t: 0 });
                this.shake = Math.max(this.shake, 2.5);
                this.burst(q.hx, q.hy, ["#ffffff", "#ffd27a", "#e3b1ff", "#a15cf0"], 18, 90, 0.5, 40);
            }
        }
        c.globalAlpha = 1;
        this.gulps = this.gulps.filter(q => q.t < DUR);
        this.holeGulp = Math.max(0, (this.holeGulp ?? 0) - dt * 2.5);
        // The core: black, with a bright ring and the disc's light bent over the top.
        const pulse = 1 + Math.sin(t * 4) * 0.05 + (this.holeGulp ?? 0) * 0.45; // it swells with each gulp
        const glow = c.createRadialGradient(X, Y, core, X, Y, core * 2.4);
        glow.addColorStop(0, "rgba(255,200,120,.7)"); glow.addColorStop(0.4, "rgba(255,120,60,.25)"); glow.addColorStop(1, "rgba(150,60,255,0)");
        c.fillStyle = glow; c.beginPath(); c.arc(X, Y, core * 2.4 * pulse, 0, 7); c.fill();
        c.fillStyle = "#000"; c.beginPath(); c.arc(X, Y, core, 0, 7); c.fill();
        c.lineWidth = 2; c.strokeStyle = "rgba(255,170,80,.85)";
        c.beginPath(); c.ellipse(X, Y - 1, core * 1.75, core * 1.45, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); // the far disc, bent over the top
        c.lineWidth = 1; c.strokeStyle = "rgba(255,240,200,.9)";
        c.beginPath(); c.arc(X, Y, core * 1.08 * pulse, 0, 7); c.stroke();
        if (Math.random() < 0.04) this.holeSparks = { t: 0.12, a: Math.random() * 7 }; // a crackle now and then
    }

    /** The near half of the black hole's disc, its shockwaves, flashes and crackles: over the creatures. */
    holeFront(t, dt) {
        const h = this.holeAt;
        if (!h) return;
        const { c } = this, X = h.x * T, Y = h.y * T, R = HOLE_REACH * T, core = T * 0.55;
        this.holeDisc(X, Y, R, core, t, true);
        for (const w of this.holeWaves) { // out comes something: a ring of light runs out past the halo
            w.t += dt;
            const k = w.t / 0.55, r = core + (R * 1.4 - core) * k;
            c.globalAlpha = (1 - k) * 0.9; c.lineWidth = 3 * (1 - k) + 1;
            c.strokeStyle = k < 0.3 ? "#fff3c4" : "#c58cff";
            c.beginPath(); c.ellipse(X, Y, r, r * 0.8, 0, 0, 7); c.stroke();
        }
        c.globalAlpha = 1; c.lineWidth = 1;
        this.holeWaves = this.holeWaves.filter(w => w.t < 0.55);
        if (this.holeFlash > 0) { // the core flashes white
            const f = this.holeFlash, fl = c.createRadialGradient(X, Y, 0, X, Y, core * 3);
            fl.addColorStop(0, `rgba(255,255,255,${f})`); fl.addColorStop(0.5, `rgba(230,180,255,${f * 0.5})`); fl.addColorStop(1, "rgba(200,140,255,0)");
            c.fillStyle = fl; c.beginPath(); c.arc(X, Y, core * 3, 0, 7); c.fill();
            this.holeFlash -= dt * 2.2;
        }
        const sp = this.holeSparks;
        if (sp && (sp.t -= dt) > 0) { // a little purple lightning across the disc
            c.strokeStyle = "#e3b1ff"; c.lineWidth = 1; c.beginPath();
            let x = X + Math.cos(sp.a) * core, y = Y + Math.sin(sp.a) * core * 0.4;
            c.moveTo(x, y);
            for (let i = 1; i <= 5; i++) { const r = core + (R - core) * i / 5; x = X + Math.cos(sp.a + (Math.random() - 0.5) * 0.5) * r; y = Y + Math.sin(sp.a) * r * 0.32 + (Math.random() - 0.5) * 4; c.lineTo(x, y); }
            c.stroke();
        }
    }

    /** Half of the tilted disc of fire round the core: the far half (behind) or the near half (in front). Brighter on the side turning toward us. */
    holeDisc(X, Y, R, core, t, near) {
        const { c } = this, tilt = 0.32, rIn = core * 1.35;
        c.save();
        c.beginPath(); c.rect(X - R - 2, near ? Y : Y - R, R * 2 + 4, R); c.clip();
        const band = c.createRadialGradient(X, Y, rIn, X, Y, R);
        band.addColorStop(0, "rgba(255,240,190,.75)"); band.addColorStop(0.3, "rgba(255,150,60,.55)"); band.addColorStop(0.7, "rgba(200,60,160,.3)"); band.addColorStop(1, "rgba(110,40,220,0)");
        c.translate(X, Y); c.scale(1, tilt); c.translate(-X, -Y);
        c.fillStyle = band; c.beginPath(); c.arc(X, Y, R, 0, 7); c.arc(X, Y, rIn, 0, 7, true); c.fill();
        c.restore();
        const rings = 7;
        for (let ring = 0; ring < rings; ring++) {
            const rr = rIn + (R - rIn) * ring / (rings - 1), n = 18 + ring * 5, spin = t * (5.5 - ring * 0.6);
            for (let k = 0; k < n; k++) {
                const a = spin + k / n * Math.PI * 2, sy = Math.sin(a);
                if ((sy > 0) !== near) continue;
                const bright = 0.35 + 0.65 * (0.5 - Math.cos(a) * 0.5); // the side coming toward us is brighter
                c.globalAlpha = bright * (1 - ring / (rings + 1));
                c.fillStyle = ["#ffffff", "#fff3c4", "#ffd27a", "#ffa24a", "#ff6a3c", "#d9479b", "#8a3fd1"][ring];
                c.fillRect(Math.round(X + Math.cos(a) * rr), Math.round(Y + sy * rr * tilt), ring < 3 ? 2 : 1, 1 + (ring < 2));
            }
        }
        c.globalAlpha = 1;
    }

    /** Creatures being sucked up into a funnel: they shrink and spin on the way. Spat-out blocks fly in an arc. */
    sucked(dt) {
        const { c } = this;
        for (const f of this.flings) {
            f.t += dt;
            const at = k => [(f.x + (f.to.x - f.x) * k) * T, (f.y + (f.to.y - f.y) * k) * T - Math.sin(k * Math.PI) * (40 + 30 * f.dur)];
            const k = Math.min(1, f.t / f.dur), [x, y] = at(k), s = (f.hole ? Math.min(1, 0.25 + k * 3) : 1) * (18 + Math.sin(k * Math.PI) * 8); // out of the core it grows to full size
            if (f.hole && k < 0.95) { // a glowing streak behind it
                const [px, py] = at(Math.max(0, k - 0.12)), streak = c.createLinearGradient(px, py, x, y);
                streak.addColorStop(0, "rgba(197,140,255,0)"); streak.addColorStop(1, "rgba(255,243,196,.85)");
                c.strokeStyle = streak; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); c.lineWidth = 1;
            }
            if (Math.random() < 0.6) this.bits.push({ x, y: y + 6, z: 6, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, vz: 0, t: 0.35, c: Math.random() < 0.5 ? "#e3b1ff" : "#fff3c4", s: 1 }); // a sparkle trail
            c.save(); c.translate(x, y); c.rotate(k * 9); c.drawImage(f.icon, -s / 2, -s / 2, s, s); c.restore();
        }
        this.flings = this.flings.filter(f => f.t < f.dur);
        for (const s of this.sucks) {
            s.t += dt;
            const p = Math.min(1, s.t / 0.5), e = p * p, size = 26 * (1 - p * 0.6);
            const x = (s.x + (s.to.x - s.x) * e) * T, y = (s.y - 1 + (s.to.y - s.y + 1) * e) * T;
            c.save(); c.translate(x, y); c.rotate(p * 8); c.globalAlpha = 1 - p * 0.3; c.drawImage(s.icon, -size / 2, -size / 2, size, size); c.restore();
        }
        this.sucks = this.sucks.filter(s => s.t < 0.5);
    }

    warnings(g, t) {
        const { c } = this;
        for (const s of g.strikes) {
            const k = 1 - s.t / s.warn;
            const el = s.type === "magic" && ELEMENTS[s.base.el];
            c.strokeStyle = el ? el.col[0] : s.color ?? (s.type === "lightning" ? "#e6f4ff" : "#ff5a36");
            c.fillStyle = el ? "rgba(255,255,255,.22)" : s.type === "lightning" ? "rgba(200,230,255,.28)" : "rgba(255,80,40,.26)";
            c.beginPath(); c.ellipse(s.x * T, s.y * T, s.r * T, s.r * T * 0.75, 0, 0, 7); c.stroke();
            c.beginPath(); c.ellipse(s.x * T, s.y * T, s.r * T * k, s.r * T * 0.75 * k, 0, 0, 7); c.fill();
        }
        for (const e of g.creatures) if (e.phase === "warn") {
            c.strokeStyle = Math.floor(t * 10) % 2 ? "#ff5a36" : "#ffd3a0";
            c.beginPath(); c.ellipse(e.x * T, e.y * T, 1.4 * T, 1.4 * T * 0.75, 0, 0, 7); c.stroke();
        }
    }

    shadow(e, r) {
        if (this.noShadow) return; // drawn on a card: its shadow lies on the ground already
        if (this.layShadow) { this.layShadow(e.x, e.y, r / (1 + Math.max(0, e.z || 0) * 0.4)); return; } // the 3D view draws them all at once
        if (!(e.z > 0)) { // on the ground, nearly always: a ready-made picture is much quicker than a path
            const s = shadowPicture(r);
            (this.shadowCtx ?? this.c).drawImage(s, Math.round(e.x * T) - s.width / 2, Math.round(e.y * T) - s.height / 2);
            return;
        }
        const k = 1 / (1 + e.z * 0.4), c = this.shadowCtx ?? this.c; // in 3D, shadows go on the ground, not on the card
        c.fillStyle = "rgba(15,25,15,.32)";
        c.beginPath(); c.ellipse(Math.round(e.x * T), Math.round(e.y * T), r * k, r * 0.45 * k, 0, 0, 7); c.fill();
    }

    /**
     * For the 3D view: paint the whole map's floor on `ctx` (grass, floor
     * blocks, warnings, the black hole), then let `standing` draw everything
     * that stands (its shadows land here), then shots, magic and sparks.
     */
    paintGround(g, dt, t, ctx, standing, gx = 0, gy = 0, gw = W, gh = H) {
        const keep = [this.c, this.ox, this.oy, this.vw, this.vh];
        this.c = ctx; this.ox = gx * T; this.oy = gy * T; this.vw = gw * T; this.vh = gh * T;
        const { ox, oy, vw, vh } = this;
        try {
            ctx.setTransform(1, 0, 0, 1, -ox, -oy); ctx.globalAlpha = 1; // map pixels; the canvas holds the window (gx, gy, gw, gh)
            this.ground = this.groundFor(g.world.ground);
            ctx.drawImage(this.ground.grass, ox, oy, vw, vh, ox, oy, vw, vh);
            if (g.snow > 0) { ctx.globalAlpha = g.snow * 0.92; ctx.drawImage(this.ground.snow, ox, oy, vw, vh, ox, oy, vw, vh); ctx.globalAlpha = 1; }
            this.flatBlocks(g, gx, gx + gw - 1, gy, gy + gh - 1, t);
            this.warnings(g, t);
            this.blackHole(g, t, dt, "floor"); // the bent light and dust on the floor; the hole itself stands up (view3d)
            this.rideRing(g, t);
            this.grabRing(t);
            for (const e of g.creatures) if (e.buried) drawCreature(ctx, Math.round(e.x * T), Math.round(e.y * T), e, t);
            this.shadowCtx = ctx;
            standing();
            this.shadowCtx = null;
            this.c = ctx;
            this.shots(g, t);
            this.magic(g, t, dt);
            this.sucked(dt);
            this.particles(dt);
            this.labels(dt);
        } finally {
            [this.c, this.ox, this.oy, this.vw, this.vh] = keep;
            this.shadowCtx = null;
        }
    }

    /** How dark the night (or a storm) makes the world, 0..0.92. */
    darkness(g) {
        const night = this.nightLevel(g), w = g.weather;
        const ease = w ? Math.min(1, (w.dur - w.t) / 2, w.t / 2) : 0;
        const gloom = w?.type === "storm" ? ease * 0.35 : w?.type === "snow" ? ease * 0.12 : 0;
        return Math.min(0.92, Math.max(night * 0.74 * this.cfg.nightDark / 100, gloom));
    }

    /** How much of the health bar is left, in pixels of 14; 0 when no bar shows. */
    barLeft(e) { return this.cfg.bars && e.hp < e.maxHp ? Math.max(1, Math.min(14, Math.round(14 * e.hp / e.maxHp))) : 0; }
    /** Which mark a creature has over it: 1 hunts you, 2 hunts the bad guys, 0 none. */
    markOf(g, e) { return !this.cfg.marks || e.type === "hero" || e.team === "wild" || !(e.target || g.mode === "build") ? 0 : e.team === "bad" ? 1 : 2; }
    /** How high a creature's picture reaches, for what goes over it. */
    topOf(e) { return e.type === "verity" && e.orb !== false ? 30 : e.type === "mutant" || e.type === "legend" ? e.top ?? 40 : CREATURE_TOP[e.type]; } // the orb is small

    bar(e, top) {
        if (this.noMarks) return; // the 3D view shows bars and marks on cards of their own
        if (!this.cfg.bars || e.hp >= e.maxHp) return;
        const { c } = this, x = Math.round(e.x * T) - 7, y = Math.round((e.y - e.z) * T) - top;
        c.fillStyle = "#1c1512"; c.fillRect(x - 1, y - 1, 16, 4);
        c.fillStyle = "#e8413a"; c.fillRect(x, y, Math.max(1, Math.round(14 * e.hp / e.maxHp)), 2);
    }

    hero(g, p) {
        const { c } = this, x = Math.round(p.x * T), y = Math.round((p.y - p.z) * T);
        this.shadow(p, 7);
        if (p.safe > 0.5 && Math.floor(this.t * 12) % 2) c.globalAlpha = 0.45;
        const wet = p.z <= 0 && g.blockAt(p) === B.WATER && !g.frozen && g.mode === "play";
        if (wet) { c.save(); c.beginPath(); c.rect(x - 24, y - 40, 48, 36); c.clip(); drawHero(c, x, y, p); c.restore(); } else drawHero(c, x, y, p);
        c.globalAlpha = 1;
        if (p.shield > 0) { c.strokeStyle = Math.floor(this.t * 8) % 2 ? "#a7dcf7" : "#58b7e8"; c.beginPath(); c.ellipse(x, y - 11, 12, 15, 0, 0, 7); c.stroke(); }
        if (p.web > 0) c.drawImage(IMG[B.WEB], x - 8, y - 16);
    }

    zombie(z) {
        this.tireArm(z);
        this.shadow(z, z.type === "brute" ? 9 : 6);
        const p = this.pose(z);
        this.c.drawImage(p, Math.round(z.x * T) - POSE_X, Math.round((z.y - z.z) * T) - POSE_Y);
    }

    /** The arm a zombie struck with comes down again. */
    tireArm(z) { z.lunge = Math.max(0, (z.lunge ?? 0) - 0.016); }

    /**
     * The picture of a zombie as it is now, feet at (POSE_X, POSE_Y). Zombies only have so many poses, so
     * a whole horde shares a few dozen pictures, each painted once.
     */
    pose(z) {
        const brute = z.type === "brute", moving = Math.hypot(z.vx, z.vy) > 0.2;
        const legs = moving ? Math.round(Math.sin(z.walk * (brute ? 0.7 : 1) * 5) * 2) : 9;
        const hurt = this.noMarks ? 0 : this.barLeft(z);
        const sick = (z.burning ? 1 : 0) + (z.burn > 0 ? 2 : 0) + (z.poison > 0 ? 4 : 0) + (z.chill > 0 ? 8 : 0), flicker = sick ? Math.floor(this.t * 15) % 4 : 0;
        const key = `${z.type}${z.dir}${legs},${z.flash > 0 ? 1 : 0}${z.lunge > 0 ? 1 : 0}${z.web > 0 ? 1 : 0}${hurt},${sick},${flicker}`;
        let cv = this.poses.get(key);
        if (cv) return cv;
        if (this.poses.size > 900) for (const k of [...this.poses.keys()].slice(0, 300)) this.poses.delete(k); // the oldest go
        const [made, c] = canvas(POSE_SIZE, POSE_SIZE), x = POSE_X, y = POSE_Y - (z.lunge > 0 ? 1 : 0);
        const keep = this.c, still = { ...z, x: x / T, y: POSE_Y / T, z: 0 };
        this.c = c;
        try {
            drawZombie(c, x, y, z);
            if (z.burning) for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#ffc247" : "#ff7a2a"; c.fillRect(x - 5 + Math.random() * 9, y - 6 - Math.random() * 18, 2, 3); }
            if (z.web > 0) c.drawImage(IMG[B.WEB], x - 8, y - 16);
            this.status(still, 24);
            this.bar(still, brute ? 37 : 28);
        } finally { this.c = keep; }
        this.poses.set(key, made);
        return made;
    }

    creatureShadow(e) { if (!NO_SHADOW.has(e.type)) this.shadow(e, e.rad > 0.45 ? 14 : 8); }

    creature(g, e, t) {
        const { c } = this;
        this.creatureShadow(e);
        const x = Math.round(e.x * T), y = Math.round((e.y - e.z) * T), sq = e.hop > 0 ? Math.sin(e.hop / 0.35 * Math.PI) * 0.14 : 0;
        if (sq) { c.save(); c.translate(x, y); c.scale(1 + sq, 1 - sq); c.translate(-x, -y); } // a happy squash as the rider lands
        drawCreature(c, x, y, e, t);
        if (sq) c.restore();
        if (g.player.riding === e && !g.player.climb) this.ridden(g, g.player, e, t);
        this.status(e, Math.min(60, e.top ?? CREATURE_TOP[e.type] ?? 24));
        const top = this.topOf(e);
        this.bar(e, top + 4);
        this.badge(g, e, top + 8);
    }

    /** On fire, poisoned or frozen: flames, green bubbles, frost. */
    status(e, h) {
        if (!(e.burn > 0 || e.poison > 0 || e.chill > 0)) return;
        const { c } = this, x = Math.round(e.x * T), y = Math.round((e.y - e.z) * T), w = Math.max(6, e.rad * T * 0.8);
        if (e.burn > 0) for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#ffc247" : "#ff5a1f"; c.fillRect(x - w + Math.random() * w * 2, y - 4 - Math.random() * h, 2, 3); }
        if (e.poison > 0) for (let i = 0; i < 2; i++) { c.fillStyle = "#9be04a"; c.beginPath(); c.arc(x - w * 0.6 + Math.random() * w * 1.2, y - h * 0.4 - Math.random() * h * 0.7, 1 + Math.random(), 0, 7); c.fill(); }
        if (e.chill > 0) {
            c.globalAlpha = 0.3; c.fillStyle = "#bfe8ff"; c.beginPath(); c.ellipse(x, y - h * 0.45, w + 2, h * 0.55, 0, 0, 7); c.fill(); c.globalAlpha = 1;
            c.fillStyle = "#fff"; for (let i = 0; i < 2; i++) c.fillRect(Math.round(x - w + Math.random() * w * 2), Math.round(y - Math.random() * h), 1, 1);
        }
    }

    /** The hero is inside the monster, steering it: just a bouncing yellow arrow over it, "this one is you". */
    ridden(g, p, e, t) {
        const { c } = this, x = Math.round(e.x * T), top = Math.min(90, e.top ?? CREATURE_TOP[e.type] ?? 30);
        const y = Math.round((e.y - e.z) * T - top - 16 - Math.abs(Math.sin(t * 5)) * 4);
        c.fillStyle = "#3a2a00"; c.beginPath(); c.moveTo(x - 7, y - 6); c.lineTo(x + 7, y - 6); c.lineTo(x, y + 3); c.closePath(); c.fill();
        c.fillStyle = "#ffd23d"; c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y - 5); c.lineTo(x, y + 1); c.closePath(); c.fill();
    }

    /** Getting in: the hero leaps at the monster, shrinking and spinning, and vanishes into it in a sparkle. */
    climber(g, p, t) {
        const e = p.riding, cl = p.climb, u = Math.min(1, cl.t / cl.dur), c = this.c;
        const ex = e.x * T, ey = (e.y - e.z) * T - Math.min(40, (e.top ?? 30) * 0.45);
        const x = cl.fx * T + (ex - cl.fx * T) * u, y = cl.fy * T + (ey - cl.fy * T) * u - Math.sin(u * Math.PI) * 18, s = 1 - u * 0.9;
        c.save(); c.globalAlpha = 1 - u * 0.6; c.translate(x, y); c.rotate(u * 7); c.scale(s, s);
        drawHero(c, 0, 0, p);
        c.restore();
    }

    /** Red "!" = a bad guy. Green arrow = a good guy that hunts the bad ones. */
    badge(g, e, top) {
        if (this.noMarks || !this.markOf(g, e)) return;
        this.markPicture(this.c, Math.round(e.x * T) - 4, Math.round((e.y - e.z) * T) - top - 9, e.team === "bad");
    }
    /** The mark itself, 9 × 10 pixels, its top left at (x, y). */
    markPicture(c, x, y, you) {
        x += 4; y += 1;
        c.fillStyle = "#1c1512"; c.fillRect(x - 4, y - 1, 9, 10);
        if (you) { c.fillStyle = "#ff5a45"; c.fillRect(x - 1, y + 1, 3, 4); c.fillRect(x - 1, y + 6, 3, 2); } else { c.fillStyle = "#8fdc6a"; c.fillRect(x - 1, y + 1, 3, 3); c.fillRect(x - 3, y + 4, 7, 1); c.fillRect(x - 2, y + 5, 5, 1); c.fillRect(x - 1, y + 6, 3, 1); c.fillRect(x, y + 7, 1, 1); }
    }

    pickup(k, t) {
        if (k.t < 4 && Math.floor(t * 8) % 2) return; // about to go: it blinks (treasures never go)
        const x = Math.round(k.x * T), y = Math.round(k.y * T + Math.sin(t * 4) * 2);
        this.shadow({ ...k, z: 0 }, 5);
        if (k.type === "treasure") { // a sparkling treasure with a soft glow, bobbing
            const g = this.c.createRadialGradient(x, y - 7, 1, x, y - 7, 11);
            g.addColorStop(0, "rgba(255,245,200,.55)"); g.addColorStop(1, "rgba(255,245,200,0)");
            this.c.fillStyle = g; this.c.fillRect(x - 11, y - 18, 22, 22);
            drawTreasure(this.c, k.kind, x, y, t);
            return;
        }
        drawIcon(this.c, k.type, x - 3, y - 12);
    }

    shots(g, t) {
        const { c } = this;
        for (const s of g.shots) {
            if (s.el) { // a monster's weapon: a small shadow, then the shot up in the air
                const h = shotHeight(s);
                if (h > 14) { c.fillStyle = "rgba(15,25,15,.22)"; c.beginPath(); c.ellipse(s.x * T, s.y * T, 3 * (s.size ?? 1), 1.3 * (s.size ?? 1), 0, 0, 7); c.fill(); }
                drawMagic(c, s, Math.round(s.x * T), Math.round(s.y * T - h), t);
                if (this.cfg.bits && Math.random() < (s.breath ? 0.15 : 0.35) && this.bits.length < 600) this.bits.push({ x: s.x * T, y: s.y * T, z: h, vx: (Math.random() - 0.5) * 10, vy: 0, vz: 8, t: 0.25, c: ELEMENTS[s.el].col[Math.floor(Math.random() * 3)], s: 1 });
                continue;
            }
            const x = s.x * T, y = s.y * T - (s.over ? 14 : 9), n = Math.hypot(s.vx, s.vy) || 1;
            if (s.type === "arrow") {
                const dx = s.vx / n, dy = s.vy / n;
                c.lineWidth = 2; c.strokeStyle = "#6e4f29"; c.beginPath(); c.moveTo(x - dx * 8, y - dy * 8); c.lineTo(x, y); c.stroke(); c.lineWidth = 1;
                c.fillStyle = "#eef2f5"; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
                c.fillStyle = "#fff"; c.fillRect(Math.round(x - dx * 8) - 1, Math.round(y - dy * 8) - 1, 2, 2);
            } else {
                c.fillStyle = s.color ?? (s.type === "acid" ? "#b6f04a" : s.type === "ball" ? "#23272d" : "#eceff2");
                c.beginPath(); c.arc(x, y, (s.type === "ball" ? 4 : 3) + Math.sin(t * 20), 0, 7); c.fill();
            }
        }
    }

    /** Rays fading out, and what the magic rain drops from the sky. */
    magic(g, t, dt) {
        const { c } = this;
        for (const b of this.beams) { b.t -= dt; drawBeam(c, b, T, t); }
        this.beams = this.beams.filter(b => b.t > 0);
        for (const s of g.strikes) if (s.type === "magic") {
            const k = Math.max(0, s.t / s.warn), b = s.base;
            drawMagic(c, { ...b, x: s.x, y: s.y, vx: 0, vy: 8, t: 1, life: 1, size: (b.size ?? 1) * 1.4 }, Math.round(s.x * T), Math.round(s.y * T - 10 - k * 140), t);
        }
    }

    /** "Ride!" over your monster when the hero is close. */
    /** What the hand is over and can pick up: a white ring round its feet. */
    grabRing(t) {
        const e = this.marks?.hover;
        if (!e) return;
        const { c } = this, X = e.x * T, Y = e.y * T, r = ((e.rad ?? 0.4) + 0.35) * T * (1 + Math.sin(t * 8) * 0.05);
        c.save();
        c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.ellipse(X, Y, r, r * 0.55, 0, 0, 7); c.fill();
        c.lineWidth = 4; c.strokeStyle = "rgba(20,20,30,.7)"; c.stroke();
        c.lineWidth = 2; c.strokeStyle = "#ffffff"; c.stroke();
        c.restore();
    }

    /** A monster close enough to ride: a bright ring round its feet, on the ground. */
    rideRing(g, t) {
        const e = g.mode === "play" && !g.player.riding && g.rideTarget?.();
        if (!e) return;
        const { c } = this, X = e.x * T, Y = e.y * T, r = ((e.rad ?? 0.4) + 0.45) * T * (1 + Math.sin(t * 6) * 0.06);
        c.save();
        c.fillStyle = "rgba(255,214,40,.22)"; c.beginPath(); c.ellipse(X, Y, r, r * 0.55, 0, 0, 7); c.fill();
        c.lineWidth = 4; c.strokeStyle = "#3a2a00"; c.stroke();
        c.lineWidth = 2; c.strokeStyle = "#ffd23d"; c.stroke();
        c.restore();
    }

    rideHint(g, t) {
        this.rideBox = null;
        if (g.mode !== "play" || g.player.riding) return;
        const e = g.rideTarget?.();
        if (!e) return;
        const top = e.type === "mutant" || e.type === "legend" ? e.top ?? 40 : CREATURE_TOP[e.type] ?? 30;
        this.rideBox = drawRideBubble(this.c, Math.round(e.x * T), Math.round((e.y - e.z) * T) - Math.min(top, 64) - 6, t); // over a giant, low enough to stay on screen
    }

    particles(dt) {
        const { c } = this;
        for (const b of this.bits) {
            b.t -= dt; b.vz -= 160 * dt; b.z += b.vz * dt;
            if (b.z < 0) { b.z = 0; b.vz = 0; b.vx *= 0.8; b.vy *= 0.8; }
            b.x += b.vx * dt; b.y += b.vy * dt;
            c.fillStyle = b.c;
            c.fillRect(Math.round(b.x), Math.round(b.y - b.z), b.s, b.s);
        }
        this.bits = this.bits.filter(b => b.t > 0);
    }

    tornado(w, t) {
        const { c } = this, x = w.x * T, y = w.y * T, k = Math.min(1, w.t, (w.dur - w.t) * 2);
        c.globalAlpha = 0.3 * k; c.fillStyle = "#4d4438";
        c.beginPath(); c.ellipse(x, y, 20, 9, 0, 0, 7); c.fill();
        for (let i = 0; i < 26; i++) {
            const h = i * 4, r = 5 + i * 1.5, o = Math.sin(t * 5 + i * 0.5) * (2 + i * 0.35);
            c.globalAlpha = (0.5 - i * 0.008) * k;
            c.fillStyle = i % 3 ? "#b7ab98" : "#8f8270";
            c.fillRect(Math.round(x - r + o), Math.round(y - h - 4), Math.round(r * 2), 4);
            c.globalAlpha = 0.75 * k; c.fillStyle = i % 2 ? "#6b4a2e" : "#e6dccb";
            const a = t * 9 + i * 1.3;
            c.fillRect(Math.round(x + Math.cos(a) * r * 1.2 + o), Math.round(y - h - 3 + Math.sin(a) * 3), 2, 2);
        }
        c.globalAlpha = 1;
    }

    // ── Light and sky ─────────────────────────────────────────────────

    /** 0 = full day, 1 = full night, with a slow change at dusk and dawn. */
    nightLevel(g) {
        if (g.mode === "build") return 0;
        const sinceFlip = g.phaseLen - g.phaseT;
        return g.isNight ? clamp(sinceFlip / 4, 0, 1) : Math.max(g.night > 0 ? clamp(1 - sinceFlip / 4, 0, 1) : 0, clamp(1 - g.phaseT / 6, 0, 1) * 0.6);
    }

    lights(g, t) {
        const night = this.nightLevel(g), w = g.weather;
        const ease = w ? Math.min(1, (w.dur - w.t) / 2, w.t / 2) : 0;
        const fog = w?.type === "fog" ? ease : 0, gloom = w?.type === "storm" ? ease * 0.35 : w?.type === "snow" ? ease * 0.12 : 0;
        const dark = Math.min(0.92, Math.max(night * 0.74 * this.cfg.nightDark / 100, gloom));
        if (dark > 0.01) this.veil(g, t, `rgba(13,16,48,${dark})`, 1);
        if (fog > 0.01) this.veil(g, t, `rgba(188,199,201,${fog * 0.86})`, 0.75);
    }

    veil(g, t, color, reach) {
        const { dc, c, vw, vh, ox, oy } = this;
        dc.globalCompositeOperation = "source-over";
        dc.clearRect(0, 0, vw, vh);
        dc.fillStyle = color;
        dc.fillRect(0, 0, vw, vh);
        dc.globalCompositeOperation = "destination-out";
        const glow = (x, y, r) => { const R = r * reach * T; dc.drawImage(GLOW, x * T - ox - R, y * T - oy - R, R * 2, R * 2); };
        if (!g.player.dead) glow(g.player.x, g.player.y - 0.5, 4.6);
        const x0 = Math.floor(ox / T) - 7, x1 = Math.ceil((ox + vw) / T) + 7, y0 = Math.floor(oy / T) - 7, y1 = Math.ceil((oy + vh) / T) + 7;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const l = BLOCKS[g.world.get(x, y)]?.light;
            if (l) glow(x + 0.5, y + 0.3, l + Math.sin(t * 7 + x * 3 + y) * 0.12);
        }
        for (const s of g.strikes) if (s.type === "meteor") glow(s.x, s.y, 3);
        for (const z of g.zombies) if (z.burning) glow(z.x, z.y - 0.5, 1.6);
        c.drawImage(this.dark, ox, oy);
    }

    sky(g, t, dt) {
        const { c, vw, vh, ox, oy } = this, w = g.weather;
        for (const s of g.strikes) if (s.type === "meteor" && s.t < 0.7) {
            const x = s.x * T + s.t * 130, y = s.y * T - s.t * 340;
            for (let i = 6; i >= 0; i--) { c.fillStyle = ["#fff3b0", "#ffc247", "#ff9b2e", "#e2571f", "#a13a18", "#6b2f1c", "#4a2a20"][i]; const q = 9 - i; c.fillRect(Math.round(x + i * 4 - q / 2), Math.round(y - i * 10 - q / 2), q, q); }
        }
        if (this.bolt) {
            this.bolt.t -= dt;
            let x = this.bolt.x * T, y = this.bolt.y * T;
            c.fillStyle = "#f4faff";
            for (let i = 0; i < 26; i++) { const nx = x + (Math.random() - 0.5) * 16; for (let k = 0; k < 10; k++) c.fillRect(Math.round(x + (nx - x) * k / 10), Math.round(y - k), 2, 2); x = nx; y -= 10; }
            if (this.bolt.t <= 0) this.bolt = null;
        }
        if (!w) return;
        const wrap = (v, n) => ((v % n) + n) % n, ease = Math.min(1, w.t / 2, (w.dur - w.t) / 2);
        if (w.type === "snow") {
            c.fillStyle = "#fff";
            for (let i = 0; i < 220 * ease; i++) c.fillRect(ox + Math.floor(wrap(SCATTER[i] + Math.sin(t + i) * 12 + t * 18 - ox * 0.6, vw)), oy + Math.floor(wrap(SCATTER[i + 250] + t * (26 + i % 4 * 9) - oy * 0.6, vh)), 1 + i % 2, 1 + i % 2);
        } else if (w.type === "storm") {
            c.fillStyle = "rgba(170,200,235,.5)";
            for (let i = 0; i < 180 * ease; i++) c.fillRect(ox + Math.floor(wrap(SCATTER[i] - t * 70, vw)), oy + Math.floor(wrap(SCATTER[i + 250] + t * 420, vh)), 1, 7);
        } else if (w.type === "wind") {
            for (let i = 0; i < 46 * ease; i++) {
                const sp = 190 + i % 5 * 45, x = wrap(SCATTER[i] + w.dx * t * sp, vw), y = wrap(SCATTER[i + 250] + w.dy * t * sp, vh);
                c.strokeStyle = i % 4 ? "rgba(255,255,255,.42)" : "rgba(116,181,87,.9)";
                c.beginPath(); c.moveTo(ox + x, oy + y); c.lineTo(ox + x - w.dx * (i % 4 ? 16 : 4), oy + y - w.dy * (i % 4 ? 16 : 4)); c.stroke();
            }
        }
    }

    /** The yellow mark where a carried creature or block lands if it is let go now. Pulses gently. */
    landingMark(l, t) {
        const { c } = this, a = 0.75 + Math.sin(t * 6) * 0.2;
        c.fillStyle = `rgba(255,214,40,${a * 0.6})`; c.strokeStyle = "#ffd23d"; c.lineWidth = 2;
        if (l.kind === "spot") {
            c.beginPath(); c.ellipse(l.x * T, l.y * T, l.r * T, l.r * T * 0.5, 0, 0, 7); c.fill(); c.stroke();
            c.lineWidth = 1;
            return;
        }
        const up = l.level > 0 ? (l.level + 1) * (this.face ?? RISE) : 0; // on top of a wall: the new top face
        const X = l.x * T, Y = l.y * T - up;
        c.fillRect(X, Y, T, T);
        c.strokeStyle = "#3a2a00"; c.strokeRect(X - 1, Y - 1, T + 2, T + 2); // a dark edge, so it shows on sand and snow too
        c.strokeStyle = "#ffd23d"; c.strokeRect(X + 1, Y + 1, T - 2, T - 2);
        c.lineWidth = 1;
    }

    ghostBlock(g, { x, y, id, erase, moving }, t) {
        const { c } = this, X = x * T, Y = y * T, bad = !erase && g.placeProblem(x, y, id);
        const ok = !bad || bad === "same";
        if (!erase && ok && typeof id === "number" && IMG[id]) {
            const img = IMG[id];
            c.globalAlpha = 0.62;
            c.drawImage(img, X + (T - img.width) / 2, Y + T - img.height);
            c.globalAlpha = 1;
        }
        c.strokeStyle = erase ? "#ffb13d" : ok ? (moving ? "#ffd23d" : "#ffffff") : "#ff5a45";
        if (moving && ok && !erase) { c.fillStyle = "rgba(255,214,40,.45)"; c.fillRect(X, Y, T, T); c.lineWidth = 2; } // something carried: a bright yellow tile under it
        c.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
        c.lineWidth = 1;
        if (!ok) { c.beginPath(); c.moveTo(X + 3, Y + 3); c.lineTo(X + 13, Y + 13); c.moveTo(X + 13, Y + 3); c.lineTo(X + 3, Y + 13); c.stroke(); }
    }

    labels(dt) {
        const { c } = this;
        c.font = "8px 'Press Start 2P', monospace"; c.textAlign = "center";
        for (const l of this.texts) {
            l.t -= dt; l.y -= dt * 16;
            c.fillStyle = "#1c1512"; c.fillText(l.text, Math.round(l.x) + 1, Math.round(l.y) + 1);
            c.fillStyle = "#ffe27a"; c.fillText(l.text, Math.round(l.x), Math.round(l.y));
        }
        this.texts = this.texts.filter(l => l.t > 0);
    }

    overlay(g, dt) {
        const { c, vw, vh } = this;
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (!this.cfg.flashes) this.flash = 0;
        if (this.flash > 0) {
            c.fillStyle = `rgba(255,255,255,${calmMotion.matches ? this.flash * 0.3 : this.flash})`;
            c.fillRect(0, 0, vw, vh);
            this.flash = Math.max(0, this.flash - dt * 1.6);
        }
        const p = g.player;
        if (!p.dead && p.sanity < 1) { // Slenderman static
            const k = 1 - p.sanity;
            for (let i = 0; i < 260 * k; i++) { c.fillStyle = i % 2 ? "rgba(240,240,240,.5)" : "rgba(0,0,0,.55)"; c.fillRect(Math.random() * vw, Math.random() * vh, 2 + Math.random() * 12, 1); }
        }
        if (!p.dead && g.mode === "play" && p.hp <= 6) {
            const a = 0.3 + 0.12 * Math.sin(this.t * 5);
            c.fillStyle = `rgba(190,20,20,${a})`;
            const { fx, fy, fw, fh } = this; // round the edges of the screen, even when tilted
            for (const [x, y, w, h] of [[fx, fy, fw, 4], [fx, fy + fh - 4, fw, 4], [fx, fy, 4, fh], [fx + fw - 4, fy, 4, fh]]) c.fillRect(x, y, w, h);
        }
        if (this.tilted && this.tilt.pitch > 0) { // haze over the far part, like a horizon
            const k = Math.min(1, this.tilt.pitch / 45), end = this.fy + this.fh * 0.35, sky = c.createLinearGradient(0, 0, 0, end);
            sky.addColorStop(0, `rgba(200,220,235,${(0.55 * k).toFixed(3)})`); sky.addColorStop(1, "rgba(200,220,235,0)");
            c.fillStyle = sky; c.fillRect(0, 0, vw, end);
        }
    }
}

let mapPicture = null;
/** Small map for the panel. */
export function drawMinimap(el, g) {
    if (!el.offsetParent) return; // hidden
    const c = el.getContext("2d"), k = el.width / W;
    c.fillStyle = g.snow > 0.4 ? "#dbe6ec" : (GROUND_LOOK[g.world.ground] ?? GROUND_LOOK.grass).tones[0];
    c.fillRect(0, 0, el.width, el.height);
    if (mapPicture?.world !== g.world || mapPicture.k !== k) { const [cv, m] = canvas(el.width, el.height); mapPicture = { world: g.world, version: -1, k, cv, m, was: new Uint8Array(W * H).fill(AIR) }; }
    if (mapPicture.version !== g.world.version) { // only the blocks that changed are painted again
        const { m, was } = mapPicture;
        g.world.cells.forEach((id, i) => {
            if (id === was[i]) return;
            was[i] = id;
            const x = i % W * k, y = Math.floor(i / W) * k;
            m.clearRect(x, y, k, k);
            if (id) { m.fillStyle = BLOCKS[id].color; m.fillRect(x, y, k, k); }
        });
        mapPicture.version = g.world.version;
    }
    c.drawImage(mapPicture.cv, 0, 0);
    const dot = (e, color, s) => { c.fillStyle = "#1c1512"; c.fillRect(e.x * k - s / 2 - 1, e.y * k - s / 2 - 1, s + 2, s + 2); c.fillStyle = color; c.fillRect(e.x * k - s / 2, e.y * k - s / 2, s, s); };
    // Bad guys red, good guys blue, so the last ones are easy to find.
    for (const z of g.zombies) dot(z, "#ff4a3d", 3);
    for (const e of g.creatures) if (e.type !== "hero" && e.team !== "wild") dot(e, e.team === "good" ? "#6fd0ff" : "#ff4a3d", 4);
    if (g.weather?.type === "tornado") dot(g.weather, "#ffffff", 6);
    if (!g.player.dead) dot(g.player, "#ffd23d", 5);
}
