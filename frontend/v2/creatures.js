/**
 * creatures.js — the wild creatures. Each one hunts either the player or the
 * zombies, and changes its mind every few seconds.
 */
import { B, BLOCKS } from "./blocks.js";
import { W, H, pathField } from "./world.js";
import { MONSTERS } from "./monsters.js";
import { ANIMALS } from "./animals.js";
import { fireWeapon, weaponStats, HOWS, ELEMENTS } from "./weapons.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const CREATURES = {
    raptor: { name: "Raptor pack", hp: 14, speed: 4.4, rad: 0.3, score: 30, life: 45, group: 3, smash: 5, step: stepRaptor },
    strider: { name: "Strider", hp: 60, speed: 1.7, rad: 0.5, score: 80, life: 55, smash: 10, step: stepStrider },
    slender: { name: "Slenderman", hp: 40, speed: 0, rad: 0.3, score: 70, life: 40, step: stepSlender, onHit: blink },
    spider: { name: "Giant spider", hp: 26, speed: 2.9, rad: 0.45, score: 40, life: 45, smash: 4, step: stepSpider },
    ghost: { name: "Ghost", hp: 16, speed: 2.3, rad: 0.3, score: 40, life: 40, smash: 3, step: stepGhost },
    // Only placed while building, never wild:
    knight: { name: "Knight", hp: 30, speed: 3.1, rad: 0.28, score: 30, life: 1e9, smash: 5, step: stepKnight },
    archer: { name: "Archer", hp: 18, speed: 2.8, rad: 0.28, score: 30, life: 1e9, smash: 4, step: stepArcher },
    hero: { name: "You", hp: 1, speed: 0, rad: 0.28, score: 0, life: 1e9, step() {} }, // where the hero starts
    // Made by the Monster Mixer; its numbers come from its parts (engine.js mutantStats).
    mutant: { name: "Mixed monster", hp: 60, speed: 2.2, rad: 0.6, score: 0, life: 1e9, step: stepMutant },
    // A treasure in the mixer brings out a legend (legends.js) instead: on no page, found only by trying.
    legend: { name: "Legend", hp: 900, speed: 3, rad: 0.7, score: 0, life: 1e9, step: stepMutant },
};

Object.assign(CREATURES, MONSTERS, ANIMALS);

const ARRIVAL = {
    raptor: "A raptor pack is on the hunt.",
    strider: "A strider steps out of the mist.",
    slender: "Slenderman is here. Stay near a torch.",
    spider: "A giant spider crawls closer.",
    ghost: "Something cold floats closer.",
};

export function pickCreatureType(g) {
    const dark = g.isNight || g.weather?.type === "fog";
    const pool = ["raptor", "strider", "spider"];
    if (dark) pool.push("slender", "slender", "ghost");
    const on = pool.filter(t => g.cfg[`c_${t}`]), fresh = on.filter(t => t !== g.lastCreature);
    return g.choose(fresh.length ? fresh : on);
}

/** Wild creatures come in a pack. `team` makes one placed creature that stays on its side. */
export function spawnCreature(g, type, at, { team } = {}) {
    const d = CREATURES[type], placed = !!team;
    if (!placed) g.lastCreature = type;
    const s = at ?? (type === "slender" && !g.player.dead ? ringSpot(g, g.player, 8, 10, g.edgeSpot(9)) : g.edgeSpot(9));
    if (!s) return [];
    const hp = d.hp * g.cfg.cHealth;
    const out = [];
    const room = placed ? (d.count ?? (d.pair ? 2 : 1)) : at ? Infinity : Math.max(1, g.cfg.cMax - g.creatures.filter(c => c.team !== "wild").length);
    const school = [[0, 0], [0.3, 0.2], [-0.3, -0.2]]; // a flock or school starts in the cell it was put in, where it can live
    for (let n = 0; n < (placed ? room : Math.min(d.group ?? 1, room)); n++) {
        const p = !n ? s : d.animal ? { x: s.x + school[n % 3][0], y: s.y + school[n % 3][1] } : g.freeSpot(s.x + n, s.y) ?? s;
        const c = {
            kind: "creature", id: g.nextId++, type, x: p.x, y: p.y, vx: 0, vy: 0, z: 0, vz: 0, rad: d.rad,
            hp, maxHp: hp, dir: "down", walk: g.rng() * 5, flash: 0, web: 0, atk: 1, phase: "", t: 0,
            life: placed ? 1e9 : d.life * g.cfg.cStay, team: team ?? pickTeam(g), placed, thinkT: g.rand(6, 10),
            target: null,
        };
        g.creatures.push(c);
        out.push(c);
    }
    if (!placed) { g.say(ARRIVAL[type], "odd"); g.emit("creature", { x: s.x, y: s.y, type }); }
    return out;
}

function nearest(list, c) {
    let best = null, bd = Infinity;
    for (const e of list) { if (e.gone || e === c) continue; const d = dist(e, c); if (d < bd) { bd = d; best = e; } }
    return best;
}

/** A wild creature is good (hunts the bad side) or bad (hunts you and your friends). */
const pickTeam = g => g.cfg.cHunt === "you" ? "bad" : g.cfg.cHunt === "zombies" ? "good" : g.rng() < 0.5 ? "bad" : "good";

/**
 * Bad creatures go for the nearest good one. Good ones never break walls, so
 * they go for the nearest bad one they can walk to.
 */
function pickTarget(g, c) {
    if (c.team !== "good" || CREATURES[c.type].flier || CREATURES[c.type].blinks || c.flies) return nearest(c.team === "good" ? g.foes() : g.goodies(), c); // fliers and blinkers reach anyone
    c.reachT = (c.reachT ?? 0) - 1 / 60;
    if (c.reachT <= 0 || !c.reach) {
        c.reachT = 1;
        c.reach = pathField(g.world, clamp(Math.floor(c.x), 0, W - 1), clamp(Math.floor(c.y), 0, H - 1), c.reach, false);
    }
    const open = e => c.reach[clamp(Math.floor(e.y), 0, H - 1) * W + clamp(Math.floor(e.x), 0, W - 1)] < Infinity;
    return nearest(g.foes().filter(open), c);
}

/** The other side, for hits that land on an area. */
export function enemies(g, c) { return c.team === "good" ? g.foes() : g.goodies(); }

/** Walk to the target around walls; bad creatures break through. */
export function chase(g, c, t, speed, dt) { g.chase(c, t, speed, c.team === "good" ? 0 : (CREATURES[c.type].smash ?? 0) * g.cfg.zBreak, dt); }

export function stepCreature(g, c, dt) {
    c.life -= dt;
    c.atk = Math.max(0, c.atk - dt);
    c.thinkT -= dt;
    if (c.thinkT <= 0) {
        c.thinkT = g.rand(6, 10);
        if (!c.placed) c.team = pickTeam(g);
    }
    if (!c.placed && (c.type === "slender" || c.type === "ghost") && !g.isNight && g.weather?.type !== "fog") c.life = Math.min(c.life, 1.5);
    if (c.life <= 0) {
        c.gone = true;
        g.emit("vanish", { x: c.x, y: c.y, type: c.type });
        return;
    }
    if (c.team === "wild") { c.target = null; CREATURES[c.type].step(g, c, dt); return; } // animals are on nobody's side
    c.target = pickTarget(g, c);
    CREATURES[c.type].step(g, c, dt);
}

export function bite(g, c, t, dmg, reach, cd) {
    if (c.atk > 0 || t.z > 0.5 || dist(c, t) > c.rad + t.rad + reach) return false;
    c.atk = cd;
    c.lunge = 0.2;
    const d = dist(c, t) || 1;
    g.hurt(t, dmg, "creature", (t.x - c.x) / d * 6, (t.y - c.y) / d * 6);
    return true;
}

// ── Raptor: fast pack hunter that runs around walls ───────────────────

function stepRaptor(g, c, dt) {
    const t = c.target, d = { speed: CREATURES.raptor.speed * g.cfg.cSpeed };
    if (!t) { g.wander(c, d.speed * 0.5, dt); return; }
    if (bite(g, c, t, 2.5, 0.35, 0.8)) { c.back = 0.45; }
    if (c.back > 0) { // hop away after a bite, then circle in again
        c.back -= dt;
        const k = dist(c, t) || 1;
        g.drive(c, (c.x - t.x) / k * d.speed, (c.y - t.y) / k * d.speed, dt);
        return;
    }
    chase(g, c, t, d.speed, dt);
}

// ── Strider: long legs, stomps ────────────────────────────────────────

function stepStrider(g, c, dt) {
    const t = c.target;
    c.t = Math.max(0, c.t - dt);
    if (c.t > 0) { g.drive(c, 0, 0, dt); return; } // leg is in the air
    if (!t) { g.wander(c, 1.2, dt); return; }
    if (dist(c, t) < 1.7 && c.atk <= 0) {
        c.t = 1;
        c.atk = 2.2;
        g.strike({ type: "stomp", x: t.x, y: t.y, r: 1.2, warn: 0.85, dmg: 6, hits: c.team === "good" ? "bad" : "good", blocks: c.team === "bad" });
        return;
    }
    if (dist(c, t) > 1.2) chase(g, c, t, CREATURES.strider.speed * g.cfg.cSpeed, dt);
    else g.drive(c, 0, 0, dt);
}

// ── Slenderman: teleports closer and drains whoever he looks at ───────

const reach = new Float32Array(W * H);

/** A free spot near `at` that `from` could walk to without passing a wall. */
export function ringSpot(g, at, rMin, rMax, from) {
    if (!from) return null;
    pathField(g.world, clamp(Math.floor(from.x), 0, W - 1), clamp(Math.floor(from.y), 0, H - 1), reach, false);
    for (let n = 0; n < 24; n++) {
        const a = g.rng() * Math.PI * 2, r = g.rand(rMin, rMax);
        const x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r;
        if (g.solidFor({}, Math.floor(x), Math.floor(y))) continue;
        const s = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
        if (g.wallBetween(s, at) || !(reach[Math.floor(s.y) * W + Math.floor(s.x)] < Infinity)) continue;
        if (!g.nearBlock(s, B.TORCH, 4)) return s;
    }
    return null;
}

function blink(g, c) {
    const t = c.target ?? c;
    const s = ringSpot(g, t, 4, 8, c);
    if (!s) return;
    g.emit("blink", { x: c.x, y: c.y });
    c.x = s.x; c.y = s.y; c.vx = c.vy = 0;
    c.t = 2.5;
}

function stepSlender(g, c, dt) {
    const t = c.target;
    c.t -= dt;
    c.flash = Math.max(0, c.flash - dt);
    if (g.nearBlock(c, B.TORCH, 4)) { blink(g, c); c.life -= dt * 3; }
    if (!t) return;
    g.face(c, t);
    if (c.t <= 0) {
        c.t = g.rand(2.4, 3.6);
        c.close = clamp((c.close ?? 6) - 1.5, 1.6, 6);
        const s = ringSpot(g, t, c.close, c.close + 1, c);
        if (s) {
            g.emit("blink", { x: c.x, y: c.y });
            c.x = s.x; c.y = s.y;
            g.emit("blink", { x: c.x, y: c.y });
            g.face(c, t);
        }
        if (t !== g.player && dist(c, t) < 4.5) g.hurt(t, 20, "creature"); // zombies just drop
    }
    if (t === g.player && dist(c, t) < 5 && !g.nearBlock(t, B.TORCH, 3.5)) {
        t.sanity = Math.max(0, t.sanity - dt * 0.7);
        if (t.sanity <= 0 && c.atk <= 0) { c.atk = 0.9; g.hurt(t, 2, "creature"); }
    }
}

// ── Spider: spits webs ────────────────────────────────────────────────

function stepSpider(g, c, dt) {
    const t = c.target, speed = CREATURES.spider.speed * g.cfg.cSpeed;
    if (!t) { g.wander(c, speed * 0.5, dt); return; }
    bite(g, c, t, 3, 0.3, 1);
    const d = dist(c, t);
    c.webT = (c.webT ?? 2) - dt;
    if (c.webT <= 0 && d > 2 && d < 7) {
        c.webT = 3.5;
        g.shoot({ type: "web", team: "creature", by: "creature", hits: c.team === "good" ? "bad" : "good", over: true, x: c.x, y: c.y, vx: (t.x - c.x) / d * 8, vy: (t.y - c.y) / d * 8, dmg: 1, t: 1 });
        g.emit("spit", { x: c.x, y: c.y });
    }
    if (d > c.rad + t.rad + 0.1) chase(g, c, t, speed, dt);
    else g.drive(c, 0, 0, dt);
}

// ── Ghost: floats, hates fire ─────────────────────────────────────────

function stepGhost(g, c, dt) {
    const t = c.target;
    if (g.nearBlock(c, B.CAMPFIRE, 3)) { c.hp -= dt * 6; if (c.hp <= 0) { g.kill(c, "trap"); return; } }
    if (!t) { g.wander(c, 1.2, dt); return; }
    if (bite(g, c, t, 3, 0.25, 1.4)) c.hp = Math.min(c.maxHp, c.hp + 3);
    if (dist(c, t) > c.rad + t.rad + 0.1) chase(g, c, t, CREATURES.ghost.speed * g.cfg.cSpeed, dt);
    else g.drive(c, 0, 0, dt);
}

// ── Knight and archer: helpers placed while building ─────────────────

function stepKnight(g, c, dt) {
    const t = c.target, speed = CREATURES.knight.speed * g.cfg.cSpeed;
    if (!t) { g.drive(c, 0, 0, dt); return; }
    g.face(c, t);
    if (bite(g, c, t, 4, 0.5, 0.7)) g.emit("swing", { x: c.x, y: c.y });
    if (dist(c, t) > c.rad + t.rad + 0.3) chase(g, c, t, speed, dt);
    else g.drive(c, 0, 0, dt);
}

/** The mixed monster stomps to the nearest bad guy and hits hard. If its top part flies, so does it. */
function stepMutant(g, c, dt) {
    if (c.born > 0) { c.born -= dt; g.drive(c, 0, 0, dt); return; } // still crawling out of the chute
    const t = c.target, speed = (c.mSpeed ?? 2.2) * g.cfg.cSpeed, opts = c.flies ? { fly: true, noclip: true } : c.giant ? { noclip: true } : undefined;
    if (c.giant && Math.hypot(c.vx, c.vy) > 0.3 && (c.stompT = (c.stompT ?? 0) - dt) <= 0) { c.stompT = 0.7; g.emit("stomp", { x: c.x, y: c.y }); } // the ground shakes
    const p = g.player;
    if (!t && c.team === "good" && c.weapon && !p.dead && !p.riding && g.mode === "play" && dist(c, p) < c.rad + 2.6) { g.face(c, p); g.drive(c, 0, 0, dt, opts); return; } // your monster waits for you to climb on
    if (!t) { g.wander(c, speed * 0.4, dt, opts); return; }
    g.face(c, t);
    if (bite(g, c, t, c.dmg ?? 5, 0.6, 0.9)) g.emit("swing", { x: c.x, y: c.y });
    useWeapon(g, c, t, dt);
    const d = dist(c, t) || 1;
    if (d <= c.rad + t.rad + 0.3) g.drive(c, 0, 0, dt);
    else if (c.flies || c.giant) g.drive(c, (t.x - c.x) / d * speed, (t.y - c.y) / d * speed, dt, opts); // over walls
    else chase(g, c, t, speed, dt);
}

/**
 * A monster nobody rides fires its weapon by itself: slower than a rider, and
 * softer on the player's side, so an evil one is a fright but no wipe-out.
 * It never builds; that is a rider's job.
 */
function useWeapon(g, c, t, dt) {
    if (!c.weapon) return;
    c.wcd = (c.wcd ?? 1.5) - dt;
    c.burstT = Math.max(0, (c.burstT ?? 0) - dt);
    c.firing = Math.max(0, (c.firing ?? 0) - dt);
    const st = weaponStats(c.weapon), how = HOWS[c.weapon.how], d = dist(c, t);
    if (how.builder || d > st.range * 0.9) { c.burstT = 0; return; }
    const fire = () => {
        const n = d || 1;
        c.firing = 0.25;
        fireWeapon(g, c, { x: (t.x - c.x) / n, y: (t.y - c.y) / n }, { hits: c.team === "good" ? "bad" : "good", by: "creature", power: c.team === "bad" ? 0.3 : 0.6, target: t });
    };
    if (c.burstT > 0) { if (c.wcd <= 0) { c.wcd = st.cd; fire(); } if (c.burstT <= dt) c.wcd = 2.2; return; }
    if (c.wcd > 0) return;
    const over = ELEMENTS[c.weapon.el].ghost || how === HOWS.bomb || how === HOWS.rain;
    if (!over && g.wallBetween({ ...c, kind: "shot" }, t)) return;
    if (how.held) { c.burstT = 0.7; c.wcd = 0; } else { c.wcd = Math.max(1.2, st.cd * 3.5); fire(); }
}

function stepArcher(g, c, dt) {
    const t = c.target, speed = CREATURES.archer.speed * g.cfg.cSpeed;
    if (!t) { g.drive(c, 0, 0, dt); return; }
    const d = dist(c, t) || 1, clear = !g.wallBetween({ ...c, kind: "shot" }, t);
    g.face(c, t);
    if (clear && d < 7) {
        if (c.atk <= 0) {
            c.atk = 1.1;
            g.shoot({ type: "arrow", team: "creature", by: "creature", hits: c.team === "good" ? "bad" : "good", x: c.x, y: c.y, vx: (t.x - c.x) / d * 13, vy: (t.y - c.y) / d * 13, dmg: 3, t: 0.8 });
            g.emit("bow", { x: c.x, y: c.y });
        }
        if (d < 2.5) g.drive(c, (c.x - t.x) / d * speed, (c.y - t.y) / d * speed, dt); // step back
        else g.drive(c, 0, 0, dt);
        return;
    }
    chase(g, c, t, speed, dt);
}
