/**
 * monsters.js — the horror monsters and the legends that can be placed while
 * building. Each one is good or bad like any placed creature; the art tints
 * the good ones. Most share a few ways of fighting, set by the numbers below.
 */
import { B } from "./blocks.js";
import { bite, chase, enemies, ringSpot } from "./creatures.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const speedOf = (g, c) => MONSTERS[c.type].speed * g.cfg.cSpeed;
/** Which way someone looks, as a unit vector. */
const facing = e => e.kind === "player" ? e.aim : { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 } }[e.dir] ?? { x: 0, y: 1 };

function approach(g, c, t, speed, dt) {
    if (dist(c, t) > c.rad + t.rad + 0.25) chase(g, c, t, speed, dt);
    else g.drive(c, 0, 0, dt);
}

/** Floats along as a sweet smiling yellow orb. Only a hit turns it into its real self. */
function verity() {
    const hunt = walker({ dmg: 5, sprint: 1.8 });
    return (g, c, dt) => {
        if (c.orb === undefined) c.orb = true;
        if (c.orb) {
            if (c.flash > 0) { // it was hit
                c.orb = false; c.morph = 0.9; c.flash = 0.2; g.emit("blink", { x: c.x, y: c.y }); g.drive(c, 0, 0, dt); return; }
            const t = c.target;
            if (t && dist(c, t) > 2) g.chase(c, t, 1.5, 0, dt); else if (t) g.drive(c, 0, 0, dt); else g.wander(c, 1, dt);
            return;
        }
        if (c.morph > 0) { c.morph -= dt; g.drive(c, 0, 0, dt); return; } // it grows; nobody is safe
        hunt(g, c, dt);
    };
}

/** A free spot in sight of `t`, `r0`–`r1` tiles away, walls or not in between. */
function blinkSpot(g, t, r0, r1) {
    for (let n = 0; n < 30; n++) {
        const a = g.rng() * Math.PI * 2, r = g.rand(r0, r1), x = Math.floor(t.x + Math.cos(a) * r), y = Math.floor(t.y + Math.sin(a) * r);
        if (!g.world.inside(x, y) || g.solidFor({}, x, y)) continue;
        const s = { x: x + 0.5, y: y + 0.5 };
        if (!g.wallBetween(s, t)) return s;
    }
    return null;
}

/** Slenderman never walks: every few seconds he blinks closer, then grabs. Near a torch he keeps away. */
function slenderman(g, c, dt) {
    const t = c.target;
    c.t -= dt;
    if (!t) return;
    g.face(c, t);
    if (bite(g, c, t, 6, 1, 1.4)) return;
    if (c.t > 0) return;
    c.t = g.rand(1.8, 2.8);
    const lit = g.nearBlock(t, B.TORCH, 4), d = dist(c, t);
    const r = lit ? 5 : Math.max(0.8, d - 3.5);
    const s = blinkSpot(g, t, r, r + (lit ? 2 : 0.5));
    if (!s) return;
    g.emit("blink", { x: c.x, y: c.y });
    c.x = s.x; c.y = s.y; c.vx = c.vy = 0;
    g.emit("blink", { x: c.x, y: c.y });
}

/** Falsity floats through walls as a grinning blue orb and nips. It never changes. */
function falsity(g, c, dt) {
    const t = c.target, speed = speedOf(g, c), fly = { fly: true, noclip: true };
    if (!t) { g.drive(c, Math.cos(g.time * 0.5 + c.id) * speed * 0.4, Math.sin(g.time * 0.4 + c.id) * speed * 0.4, dt, fly); return; }
    const d = dist(c, t) || 1;
    g.face(c, t);
    bite(g, c, t, 3, 0.4, 1);
    if (d > c.rad + t.rad + 0.2) g.drive(c, (t.x - c.x) / d * speed, (t.y - c.y) / d * speed, dt, fly);
    else g.drive(c, 0, 0, dt, fly);
}

/** Siren Head strides about and now and then wails: everyone near goes slow and gets hurt a little. */
function sirenhead(g, c, dt) {
    const t = c.target;
    c.t -= dt;
    c.wail = Math.max(0, (c.wail ?? 0) - dt);
    if (t && c.t <= 0 && dist(c, t) < 8) {
        c.t = 6; c.wail = 1.4;
        g.emit("siren", { x: c.x, y: c.y });
        for (const e of enemies(g, c)) if (dist(e, c) < 7) { e.web = Math.max(e.web ?? 0, 1.8); g.hurt(e, 2, "creature"); }
    }
    SIREN_WALK(g, c, dt);
}

/** Walks up and hits. `sprint` speeds it up near the target, `slow` slows who it hits. */
const walker = ({ dmg, cd = 0.9, reach = 0.4, sprint = 1, slow = 0, swing = false }) => (g, c, dt) => {
    const t = c.target;
    if (!t) { g.wander(c, speedOf(g, c) * 0.4, dt); return; }
    const d = dist(c, t), speed = speedOf(g, c) * (d < 5 ? sprint : 1);
    g.face(c, t);
    if (bite(g, c, t, dmg, reach, cd)) { if (slow) t.web = Math.max(t.web ?? 0, slow); if (swing) g.emit("swing", { x: c.x, y: c.y }); }
    approach(g, c, t, speed, dt);
};

/** Darts in, bites, jumps back, and comes again. */
const pouncer = ({ dmg, cd = 0.8 }) => (g, c, dt) => {
    const t = c.target, speed = speedOf(g, c);
    if (!t) { g.wander(c, speed * 0.4, dt); return; }
    g.face(c, t);
    if (bite(g, c, t, dmg, 0.4, cd)) c.back = 0.5;
    if (c.back > 0) {
        c.back -= dt;
        const k = dist(c, t) || 1;
        g.drive(c, (c.x - t.x) / k * speed, (c.y - t.y) / k * speed, dt);
        return;
    }
    approach(g, c, t, speed, dt);
};

/** Moves only while nobody on the other side looks at it from afar. Up close it strikes anyway. */
const watched = opts => {
    const walk = walker(opts);
    return (g, c, dt) => {
        c.frozen = enemies(g, c).some(e => {
            const d = dist(e, c);
            if (d > 12 || d < 3) return false;
            const f = facing(e);
            return ((c.x - e.x) * f.x + (c.y - e.y) * f.y) / d > 0.45 && !g.wallBetween({ ...e, kind: "shot" }, c);
        });
        if (c.frozen) { c.vx = c.vy = 0; return; }
        walk(g, c, dt);
    };
};

/** Flickers to a spot near its target every few seconds. */
const glitch = opts => {
    const walk = walker(opts);
    return (g, c, dt) => {
        c.t -= dt;
        const t = c.target;
        if (t && c.t <= 0) {
            c.t = g.rand(1.6, 2.8);
            const s = ringSpot(g, t, 1.2, 2.5, c);
            if (s) { g.emit("blink", { x: c.x, y: c.y }); c.x = s.x; c.y = s.y; g.emit("blink", { x: c.x, y: c.y }); }
        }
        walk(g, c, dt);
    };
};

const near = (g, c, ids, r) => ids.some(id => g.nearBlock(c, id, r));

// ── Legends ───────────────────────────────────────────────────────────

/** Swims only in water and reaches out to the shore. */
const swimmer = ({ dmg, reach, cd, sweep }) => (g, c, dt) => {
    const t = c.target, speed = speedOf(g, c);
    const wet = (x, y) => { const id = g.world.get(Math.floor(x), Math.floor(y)); return id === B.WATER || id === B.ICE; };
    if (t && dist(c, t) < reach + t.rad && c.atk <= 0) {
        c.atk = cd;
        c.lunge = 0.3;
        g.face(c, t);
        g.emit("swing", { x: c.x, y: c.y });
        for (const e of sweep ? enemies(g, c) : [t]) {
            const d = dist(c, e) || 1;
            if (d > reach + e.rad) continue;
            g.hurt(e, dmg, "creature", (c.x - e.x) / d * (sweep ? -6 : 5), (c.y - e.y) / d * (sweep ? -6 : 5)); // the leviathan pulls, the kraken throws
        }
    }
    const goal = t ?? c.roam ?? c;
    if (!t && (!c.roam || dist(c, c.roam) < 0.5 || g.rng() < 0.005)) c.roam = { x: c.x + g.rand(-4, 4), y: c.y + g.rand(-4, 4) };
    const d = dist(c, goal) || 1, x = c.x, y = c.y;
    g.face(c, goal);
    g.drive(c, (goal.x - c.x) / d * speed, (goal.y - c.y) / d * speed, dt, { fly: true });
    if (!wet(c.x, c.y)) { c.x = x; c.y = y; c.vx = c.vy = 0; c.roam = null; }
};

/** Flies over walls and shoots or breathes from above. */
const flier = ({ keep, cd, shot, breath }) => (g, c, dt) => {
    const t = c.target, speed = speedOf(g, c);
    if (!t) { g.drive(c, Math.cos(g.time * 0.4 + c.id) * speed * 0.4, Math.sin(g.time * 0.3 + c.id) * speed * 0.4, dt, { fly: true, noclip: true }); return; }
    const d = dist(c, t) || 1;
    // Circle round the target at a distance.
    c.orbit = (c.orbit ?? g.rng() * 6) + dt * 0.5;
    const gx = t.x + Math.cos(c.orbit) * keep, gy = t.y + Math.sin(c.orbit) * keep * 0.7, gd = Math.hypot(gx - c.x, gy - c.y) || 1;
    g.face(c, t);
    g.drive(c, (gx - c.x) / gd * speed, (gy - c.y) / gd * speed, dt, { fly: true, noclip: true });
    const hits = c.team === "good" ? "bad" : "good";
    if (breath && c.dive > 0) { // swoop down and bite: now walkers can hit back
        c.dive -= dt;
        g.drive(c, (t.x - c.x) / d * speed * 1.6, (t.y - c.y) / d * speed * 1.6, dt, { fly: true, noclip: true });
        if (bite(g, c, t, breath * 0.6, 0.6, 0.5)) c.dive = Math.min(c.dive, 0.4);
        return;
    }
    if (c.atk > 0) return;
    c.atk = cd;
    if (breath && (c.breaths = (c.breaths ?? 0) + 1) % 2 === 0) { c.dive = 2; return; }
    if (shot) {
        g.shoot({ ...shot, team: "creature", by: "creature", hits, over: true, x: c.x, y: c.y, vx: (t.x - c.x) / d * 9, vy: (t.y - c.y) / d * 9, t: d / 9 + 0.3 });
        g.emit("spit", { x: c.x, y: c.y });
    }
    if (breath) g.strike({ type: "stomp", x: t.x + (t.vx ?? 0) * 0.5, y: t.y + (t.vy ?? 0) * 0.5, r: 1.8, warn: 0.6, dmg: breath, hits, blocks: false, color: "#b45cff" });
};

/** A giant that hits hard and now and then shakes the ground. */
const giant = ({ dmg, cd, slam, every, color, lava }) => {
    const walk = walker({ dmg, cd, reach: 0.5, swing: true });
    return (g, c, dt) => {
        const t = c.target;
        c.t -= dt;
        if (t && c.t <= 0 && dist(c, t) < 6) {
            c.t = every;
            const hits = c.team === "good" ? "bad" : "good", d = dist(c, t) || 1;
            g.strike({ type: "stomp", x: slam.atTarget ? t.x : c.x, y: slam.atTarget ? t.y : c.y, r: slam.r, warn: 0.8, dmg: slam.dmg, hits, blocks: c.team === "bad", color });
            if (lava && d > 2.5) g.shoot({ type: "ball", color: "#ff7a2a", team: "creature", by: "creature", hits, over: true, x: c.x, y: c.y, vx: (t.x - c.x) / d * 8, vy: (t.y - c.y) / d * 8, dmg: 5, t: d / 8 + 0.3 });
        }
        walk(g, c, dt);
    };
};

/** The warden is blind: it rushes at what moves, and slowly sniffs out what keeps still, smashing walls on the way. */
function warden(g, c, dt) {
    const t = c.target;
    if (t && Math.hypot(t.vx, t.vy) < 0.4 && dist(c, t) > 3.5) { // only a smell to go on
        g.face(c, t);
        chase(g, c, t, speedOf(g, c) * 0.45, dt);
        return;
    }
    WARDEN_WALK(g, c, dt);
}
const WARDEN_WALK = walker({ dmg: 12, cd: 1.4, reach: 0.5, swing: true });
const SIREN_WALK = walker({ dmg: 7, cd: 1.3, reach: 0.6, swing: true });

/** Eyes in the Darkness: strong at night, weak near light. */
function eyes(g, c, dt) {
    const lit = !g.isNight || near(g, c, [B.TORCH, B.LAMP, B.CAMPFIRE], 3);
    c.weak = lit;
    (lit ? EYES_WEAK : EYES_STRONG)(g, c, dt);
}
const EYES_WEAK = walker({ dmg: 1.5, cd: 1.2 });
const EYES_STRONG = walker({ dmg: 4, cd: 0.8 });

/** The Obsessed keeps up with whoever it follows. */
function obsessed(g, c, dt) {
    const t = c.target;
    if (t) c.copy = Math.max(MONSTERS.obsessed.speed, Math.hypot(t.vx, t.vy) / g.cfg.cSpeed);
    OBSESSED_WALK(g, c, dt);
}
const OBSESSED_WALK = (g, c, dt) => {
    const t = c.target;
    if (!t) { g.wander(c, 1, dt); return; }
    g.face(c, t);
    bite(g, c, t, 3, 0.4, 0.9);
    approach(g, c, t, (c.copy ?? 2) * g.cfg.cSpeed, dt);
};

/** The frozen stalker turns nearby water to ice. */
function frost(g, c, dt) {
    c.t -= dt;
    if (c.t <= 0) {
        c.t = 1;
        for (let y = Math.floor(c.y) - 2; y <= c.y + 2; y++) for (let x = Math.floor(c.x) - 2; x <= c.x + 2; x++) if (g.world.get(x, y) === B.WATER) g.world.set(x, y, B.ICE);
    }
    FROST_WALK(g, c, dt);
}
const FROST_WALK = walker({ dmg: 3, cd: 1, slow: 1.5 });

/**
 * name, health, speed (tiles a second), body size, how blocks get broken
 * (bad ones only), and how it fights. `legend`: big, two in a world at most.
 */
export const MONSTERS = {
    herobrine: { name: "Herobrine", hp: 40, speed: 3.6, rad: 0.28, smash: 6, step: walker({ dmg: 4, cd: 0.6, swing: true }) },
    rake: { name: "The Rake", hp: 30, speed: 4.6, rad: 0.32, smash: 5, step: pouncer({ dmg: 3.5 }) },
    bunny: { name: "Horror Bunny", hp: 22, speed: 4.2, rad: 0.28, smash: 3, step: pouncer({ dmg: 2.5, cd: 0.7 }) },
    verity: { name: "Verity", hp: 34, speed: 2.4, rad: 0.28, smash: 5, step: verity() },
    stalker: { name: "Stalker", hp: 45, speed: 3.4, rad: 0.3, smash: 6, step: watched({ dmg: 5, cd: 1 }) },
    boiled: { name: "The Boiled One", hp: 40, speed: 2, rad: 0.3, smash: 6, step: walker({ dmg: 4, sprint: 2.3 }) },
    obsessed: { name: "The Obsessed", hp: 32, speed: 2.2, rad: 0.28, smash: 5, step: obsessed },
    knocker: { name: "The Knocker", hp: 36, speed: 2.2, rad: 0.3, smash: 24, step: walker({ dmg: 4, cd: 1 }) },
    angel: { name: "Weeping Angel", hp: 60, speed: 5.5, rad: 0.3, smash: 8, step: watched({ dmg: 6, cd: 1.2 }) },
    script: { name: "The Broken Script", hp: 28, speed: 2.4, rad: 0.28, smash: 5, step: glitch({ dmg: 3 }) },
    error: { name: "Error 422", hp: 30, speed: 2.2, rad: 0.32, smash: 6, step: walker({ dmg: 2, slow: 2 }) },
    eyes: { name: "Eyes in the Darkness", hp: 26, speed: 2.8, rad: 0.3, smash: 3, step: eyes },
    jacky: { name: "Jacky the Clown", hp: 30, speed: 3.6, rad: 0.28, smash: 4, step: pouncer({ dmg: 3 }) },
    frost: { name: "Frozen Stalker", hp: 38, speed: 2.4, rad: 0.3, smash: 5, step: frost },
    hound: { name: "The Pale Hound", hp: 20, speed: 4.8, rad: 0.3, smash: 3, pair: true, step: pouncer({ dmg: 2.5, cd: 0.7 }) },
    slenderman: { name: "Slenderman", blinks: true, hp: 40, speed: 0, rad: 0.3, step: slenderman },
    falsity: { name: "Falsity", flier: true, hp: 30, speed: 2.6, rad: 0.28, step: falsity },

    leviathan: { name: "Leviathan", legend: true, aquatic: true, hp: 180, speed: 2.6, rad: 0.8, step: swimmer({ dmg: 7, reach: 3.2, cd: 1.6 }) },
    kraken: { name: "Kraken", legend: true, aquatic: true, hp: 160, speed: 2.2, rad: 0.8, step: swimmer({ dmg: 5, reach: 3, cd: 2.2, sweep: true }) },
    ignis: { name: "Ignis", legend: true, hp: 150, speed: 2.2, rad: 0.5, smash: 20, step: giant({ dmg: 6, cd: 1, every: 3, slam: { r: 1.4, dmg: 5, atTarget: true }, color: "#ff8a2a" }) },
    monstrosity: { name: "Netherite Monstrosity", legend: true, hp: 220, speed: 1.4, rad: 0.7, smash: 40, step: giant({ dmg: 8, cd: 1.3, every: 4, slam: { r: 2.2, dmg: 6 }, color: "#ff5a36", lava: true }) },
    tremorzilla: { name: "Tremorzilla", legend: true, hp: 240, speed: 1.8, rad: 0.8, smash: 40, step: giant({ dmg: 9, cd: 1.2, every: 5, slam: { r: 3, dmg: 4 }, color: "#9cff5a" }) },
    warden: { name: "Warden", legend: true, hp: 260, speed: 1.7, rad: 0.55, smash: 30, step: warden },
    wither: { name: "Wither", legend: true, flier: true, hp: 160, speed: 2.6, rad: 0.6, step: flier({ keep: 4.5, cd: 1.4, shot: { type: "ball", color: "#2a2a2e", dmg: 4 } }) },
    sirenhead: { name: "Siren Head", legend: true, hp: 200, speed: 2, rad: 0.55, smash: 30, step: sirenhead },
    dragon: { name: "Ender Dragon", legend: true, flier: true, hp: 260, speed: 3.6, rad: 0.9, step: flier({ keep: 4, cd: 3, breath: 6 }) },
};
for (const m of Object.values(MONSTERS)) Object.assign(m, { score: m.legend ? 150 : 50, life: 1e9 });
