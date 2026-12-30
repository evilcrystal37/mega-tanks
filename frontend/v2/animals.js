/**
 * animals.js — ordinary animals. They are on nobody's side: nobody fights
 * them and they fight nobody, except piranhas, which nip anyone who steps
 * into their water. Each one lives in its own place: water, dry land or the
 * sky (see `habitat` in units.js).
 */
import { B } from "./blocks.js";
import { bite } from "./creatures.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cellAt = (g, x, y) => g.world.get(Math.floor(x), Math.floor(y));
const wetAt = (g, x, y) => { const id = cellAt(g, x, y); return id === B.WATER || id === B.ICE; };
const dryAt = (g, x, y) => { const id = cellAt(g, x, y); return id >= 0 && id !== B.WATER && id !== B.LAVA; };

/** Swim towards `goal`, or about, and never leave the water. */
function swim(g, c, dt, speed, goal) {
    if (!goal) {
        if (!c.roam || dist(c, c.roam) < 0.5 || g.rng() < 0.004) c.roam = { x: c.x + g.rand(-5, 5), y: c.y + g.rand(-5, 5) };
        goal = c.roam;
    }
    const d = dist(c, goal) || 1, x = c.x, y = c.y;
    g.face(c, goal);
    g.drive(c, (goal.x - c.x) / d * speed, (goal.y - c.y) / d * speed, dt, { fly: true });
    if (!wetAt(g, c.x, c.y)) { c.x = x; c.y = y; c.vx = c.vy = 0; c.roam = null; }
}

/** Walk, but never into water or lava. */
function walkDry(g, c, vx, vy, dt) {
    const x = c.x, y = c.y;
    g.drive(c, vx, vy, dt);
    if (!dryAt(g, c.x, c.y)) { c.x = x; c.y = y; c.vx = c.vy = 0; c.roam = null; }
}

/** Piranhas rush at anyone standing in their water. */
function piranha(g, c, dt) {
    let prey = null, pd = 4;
    for (const e of [...g.around("good", c.x, c.y, pd), ...g.around("bad", c.x, c.y, pd)]) {
        if (e.z > 0.2 || !wetAt(g, e.x, e.y)) continue;
        const d = dist(c, e);
        if (d < pd) { pd = d; prey = e; }
    }
    if (prey) { g.face(c, prey); bite(g, c, prey, 1.5, 0.3, 1); }
    swim(g, c, dt, prey ? 3.4 : 1.4, prey && { x: prey.x, y: prey.y });
}

/** The blue whale glides slowly and now and then blows a spout of water. */
function whale(g, c, dt) {
    c.t -= dt;
    if (c.t <= 0) { c.t = g.rand(6, 10); c.spout = 1.2; g.emit("spout", { x: c.x, y: c.y - 0.8 }); }
    c.spout = Math.max(0, (c.spout ?? 0) - dt);
    swim(g, c, dt, 0.9);
}

/** The orca swims fast and jumps out of the water. */
function orca(g, c, dt) {
    c.t -= dt;
    if (c.t <= 0) { c.t = g.rand(4, 8); c.jump = 0.9; g.emit("splash", { x: c.x, y: c.y }); }
    c.jump = Math.max(0, (c.jump ?? 0) - dt);
    swim(g, c, dt, c.jump > 0 ? 4 : 2.4);
}

/** Little birds flit about near home and fly off when the hero comes close. */
function bird(g, c, dt) {
    const fly = { fly: true, noclip: true }, p = g.player;
    c.home ??= { x: c.x, y: c.y };
    if (!p.dead && !p.absent && dist(c, p) < 2.5) {
        const d = dist(c, p) || 1;
        g.face(c, { x: c.x * 2 - p.x, y: c.y * 2 - p.y });
        g.drive(c, (c.x - p.x) / d * 6, (c.y - p.y) / d * 6, dt, fly);
        return;
    }
    if (!c.roam || dist(c, c.roam) < 0.6 || g.rng() < 0.01) c.roam = { x: c.home.x + g.rand(-8, 8), y: c.home.y + g.rand(-6, 6) };
    g.walkTo(c, c.roam, 3, dt, fly);
}

/** The eagle circles high above where it was put. */
function eagle(g, c, dt) {
    c.home ??= { x: c.x, y: c.y };
    c.turn = (c.turn ?? g.rng() * 6) + dt * 0.45;
    g.walkTo(c, { x: c.home.x + Math.cos(c.turn) * 5, y: c.home.y + Math.sin(c.turn) * 3.5 }, 4, dt, { fly: true, noclip: true });
}

/**
 * Farm animals and pets wander, stop to graze, and run from bad guys.
 * `follow`: keeps near the hero, like a dog.
 */
const graze = ({ speed, follow = false, flees = true }) => (g, c, dt) => {
    const p = g.player;
    if (flees) {
        let foe = null, fd = 3;
        for (const e of g.around("bad", c.x, c.y, fd)) { if (e.gone) continue; const d = dist(c, e); if (d < fd) { fd = d; foe = e; } }
        if (foe) {
            const d = fd || 1;
            g.face(c, { x: c.x * 2 - foe.x, y: c.y * 2 - foe.y });
            walkDry(g, c, (c.x - foe.x) / d * speed * 2.2, (c.y - foe.y) / d * speed * 2.2, dt);
            return;
        }
    }
    if (follow && !p.dead && !p.absent) {
        const d = dist(c, p);
        if (d > 2.2) {
            const v = Math.min(5, speed * (d > 5 ? 2.4 : 1.4));
            g.face(c, p);
            walkDry(g, c, (p.x - c.x) / d * v, (p.y - c.y) / d * v, dt);
            return;
        }
    }
    c.rest = (c.rest ?? g.rand(0, 3)) - dt;
    if (c.rest > 0) { g.drive(c, 0, 0, dt); return; }
    if (c.roam && (dist(c, c.roam) < 0.5 || g.time > c.roamT || c.bump)) { c.roam = null; c.rest = g.rand(1.5, 5); return; }
    if (!c.roam) { c.roam = { x: c.x + g.rand(-4, 4), y: c.y + g.rand(-4, 4) }; c.roamT = g.time + 5; }
    const d = dist(c, c.roam) || 1;
    g.face(c, c.roam);
    walkDry(g, c, (c.roam.x - c.x) / d * speed, (c.roam.y - c.y) / d * speed, dt);
};

/** name, health, body size, how many come when one is placed, and how it lives. */
export const ANIMALS = {
    piranha: { name: "Piranhas", hp: 6, speed: 1.4, rad: 0.2, count: 3, step: piranha },
    orca: { name: "Orca", hp: 120, speed: 2.4, rad: 0.55, step: orca },
    whale: { name: "Blue whale", hp: 300, speed: 0.9, rad: 0.9, step: whale },
    bird: { name: "Birds", flier: true, hp: 4, speed: 3, rad: 0.18, count: 3, step: bird },
    eagle: { name: "Eagle", flier: true, hp: 10, speed: 4, rad: 0.3, step: eagle },
    dog: { name: "Dog", hp: 20, speed: 2.2, rad: 0.25, step: graze({ speed: 2.2, follow: true, flees: false }) },
    cat: { name: "Cat", hp: 12, speed: 1.8, rad: 0.22, step: graze({ speed: 1.8 }) },
    cow: { name: "Cow", hp: 30, speed: 0.9, rad: 0.4, step: graze({ speed: 0.9 }) },
    pig: { name: "Pig", hp: 20, speed: 1.1, rad: 0.32, step: graze({ speed: 1.1 }) },
    sheep: { name: "Sheep", hp: 20, speed: 1, rad: 0.32, step: graze({ speed: 1 }) },
    chicken: { name: "Chickens", hp: 6, speed: 1.4, rad: 0.18, count: 2, step: graze({ speed: 1.4 }) },
    horse: { name: "Horse", hp: 40, speed: 2.4, rad: 0.42, step: graze({ speed: 2.4 }) },
};
for (const a of Object.values(ANIMALS)) Object.assign(a, { animal: true, score: 0, life: 1e9 });
