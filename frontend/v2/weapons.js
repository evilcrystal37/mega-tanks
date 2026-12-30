/**
 * weapons.js — every mixed monster and legend carries a weapon. A weapon is an
 * element (fire, snow, bricks, bees…), a way of firing it (breath, cannon,
 * ray, rain…) and sometimes a twist (Mega, Twin, Homing…): over a thousand
 * of them. The rider fires it with the fight button; a monster nobody rides
 * uses it by itself. No drawing here: weaponArt.js draws the shots.
 */
import { AIR, B, BLOCKS } from "./blocks.js";
import { W, H } from "./world.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * look: how a shot is drawn. col: its colours. What a hit does: burn and
 * poison hurt over time, chill slows, stun holds still, push knocks back,
 * chain jumps to more foes, boom hits all round, heal mends friends nearby.
 * builds: a rider's shot that stops leaves this block. ghost: goes through walls.
 * moods: the kind of monster that tends to get it. mat: the block material that brings it.
 */
export const ELEMENTS = {
    fire: { name: "Fire", look: "flame", col: ["#ff4a1a", "#ffb02e", "#fff3a0"], burn: 3, moods: "scary tall creepy", mat: "fire" },
    lava: { name: "Lava", look: "blob", col: ["#ff5a1f", "#ffcf3a", "#8a1d08"], burn: 4, dmg: 1.2, moods: "scary", mat: "fire" },
    ice: { name: "Ice", look: "shard", col: ["#bfe8ff", "#6fc4ff", "#ffffff"], chill: 2.5, moods: "tall scary", mat: "ice" },
    snow: { name: "Snow", look: "ball", col: ["#ffffff", "#dff2ff", "#a9c9e0"], chill: 1.6, moods: "cute", mat: "ice" },
    lightning: { name: "Lightning", look: "spark", col: ["#fff7a0", "#9fe0ff", "#ffffff"], chain: 2, moods: "scary tall" },
    water: { name: "Water", look: "drop", col: ["#3ba0ff", "#8fd0ff", "#e0f4ff"], push: 9, moods: "cute", mat: "water", tags: "water" },
    bubble: { name: "Bubble", look: "bubble", col: ["#c6f2ff", "#ffffff", "#ffc8f0"], stun: 1.4, dmg: 0.6, moods: "cute", mat: "water", tags: "water" },
    acid: { name: "Acid", look: "drop", col: ["#b6f04a", "#6fcf2a", "#eaffb0"], poison: 3, moods: "creepy scary" },
    rock: { name: "Rock", look: "rock", col: ["#8a7f72", "#b3a898", "#5e564c"], dmg: 1.4, push: 5, moods: "scary", mat: "stone" },
    wind: { name: "Wind", look: "swirl", col: ["#e8f4ff", "#bfd6ea", "#ffffff"], push: 15, dmg: 0.5, moods: "tall cute", tags: "wings" },
    lightbeam: { name: "Sun", look: "orb", col: ["#fff6b0", "#ffd23a", "#ffffff"], burn: 1, moods: "cute", mat: "gold" },
    gold: { name: "Gold Coin", look: "coin", col: ["#ffd23a", "#c99a12", "#fff6c8"], dmg: 1.1, moods: "cute scary", mat: "gold" },
    candy: { name: "Candy", look: "candy", col: ["#ff7aa8", "#ffffff", "#7ad8ff"], stun: 0.8, moods: "cute", mat: "sweet" },
    star: { name: "Star", look: "star", col: ["#ffe45c", "#fff6c8", "#ffb02e"], moods: "cute" },
    heart: { name: "Heart", look: "heart", col: ["#ff5a8a", "#ffb0c8", "#ffffff"], heal: 3, moods: "cute" },
    rainbow: { name: "Rainbow", look: "orb", col: ["#ff5a5a", "#ffd23a", "#5ad86a", "#5aa8ff", "#b05aff"], moods: "cute" },
    music: { name: "Music", look: "note", col: ["#2a2440", "#ff7aa8", "#ffffff"], stun: 1, moods: "cute creepy" },
    bee: { name: "Bee", look: "bee", col: ["#ffd23a", "#2a2018", "#ffffff"], homing: true, moods: "cute scary", tags: "wings legs" },
    ghost: { name: "Ghost", look: "ghost", col: ["#f4f6ff", "#b8c0e8", "#20203a"], ghost: true, chill: 1, moods: "creepy tall", tags: "ghost" },
    shadow: { name: "Shadow", look: "orb", col: ["#3a1e5a", "#8a4ad8", "#0e0618"], poison: 2, moods: "creepy tall scary" },
    bone: { name: "Bone", look: "bone", col: ["#f2ead8", "#c9bfa6", "#8a8070"], dmg: 1.2, moods: "creepy scary", tags: "bones" },
    web: { name: "Web", look: "web", col: ["#ffffff", "#d8d8e0", "#a0a0b0"], stun: 2.2, dmg: 0.5, moods: "creepy", tags: "legs" },
    boom: { name: "Boom", look: "bomb", col: ["#23272d", "#ff7a2a", "#ffd23a"], boom: 1.3, moods: "scary", mat: "tnt" },
    leaf: { name: "Leaf", look: "leaf", col: ["#5ad86a", "#2f9a3e", "#c8ff8a"], dmg: 0.9, moods: "cute", mat: "wood" },
    feather: { name: "Feather", look: "feather", col: ["#ffffff", "#ffd2e6", "#c9b8ff"], dmg: 0.9, moods: "cute tall", tags: "wings" },
    // Builders: where a rider's shot stops, a block appears.
    brick: { name: "Brick", look: "block", col: ["#b5523b", "#d87a5a", "#7e3424"], builds: B.BRICK, dmg: 1.2, moods: "scary cute", mat: "stone" },
    plank: { name: "Plank", look: "block", col: ["#b08850", "#d6ac6a", "#7a5a30"], builds: B.PLANKS, moods: "cute", mat: "wood" },
    stone: { name: "Stone", look: "block", col: ["#8d8d8d", "#b4b4b4", "#5e5e5e"], builds: B.COBBLE, dmg: 1.2, moods: "tall scary", mat: "stone" },
    snowblock: { name: "Snow Block", look: "block", col: ["#f2f8ff", "#ffffff", "#bcd8ec"], builds: B.SNOW, chill: 1, moods: "cute", mat: "ice" },
    glass: { name: "Glass", look: "block", col: ["#bfe8f0", "#ffffff", "#7fb8c8"], builds: B.GLASS, moods: "creepy", mat: "ice" },
    hay: { name: "Hay", look: "block", col: ["#e8c454", "#f6dc7a", "#a88a2a"], builds: B.HAY, moods: "cute", mat: "wood" },
    pumpkin: { name: "Pumpkin", look: "block", col: ["#ff8a1a", "#ffb04a", "#3a7a1a"], builds: B.PUMPKIN, moods: "creepy cute" },
    goldblock: { name: "Gold Block", look: "block", col: ["#ffd23a", "#fff0a0", "#c99a12"], builds: B.GOLD, moods: "scary", mat: "gold" },
};

/**
 * Ways to fire. dmg: per hit. cd: seconds between shots (breath and stream
 * fire for as long as the button is held). range in tiles. bolt: shoots
 * things that fly, so twists that change flying fit it.
 */
export const HOWS = {
    blaster: { name: "Blaster", dmg: 5, cd: 0.32, range: 7, bolt: true },
    cannon: { name: "Cannon", dmg: 9, cd: 0.85, range: 8, bolt: true },
    spray: { name: "Spray", dmg: 3, cd: 0.6, range: 5, bolt: true },
    breath: { name: "Breath", dmg: 0.9, cd: 0.05, range: 3.2, held: true },
    stream: { name: "Stream", dmg: 1.8, cd: 0.09, range: 5.5, held: true, bolt: true },
    ray: { name: "Ray", dmg: 7, cd: 0.7, range: 7.5 },
    bomb: { name: "Bomb", dmg: 10, cd: 1.1, range: 6 },
    rain: { name: "Rain", dmg: 6, cd: 1.4, range: 6 },
    nova: { name: "Burst", dmg: 4, cd: 1.1, range: 4, bolt: true },
    swarm: { name: "Swarm", dmg: 3, cd: 0.8, range: 7, bolt: true },
    boomerang: { name: "Boomerang", dmg: 5, cd: 1, range: 6, bolt: true },
    wall: { name: "Wall", dmg: 0, cd: 1.2, range: 3, builder: true },
};
/** Builders lay blocks with these; a ray or a breath of bricks would make no sense. */
const BUILDER_HOWS = ["blaster", "cannon", "spray", "stream", "bomb", "rain", "nova", "boomerang", "wall"];

/** Twists. Only some fit every way of firing; `bolt` ones need flying shots. */
export const MODS = {
    mega: { name: "Mega", size: 1.7, dmg: 1.6, cd: 1.35 },
    rapid: { name: "Rapid", dmg: 0.65, cd: 0.5 },
    twin: { name: "Twin", twin: true },
    bouncy: { name: "Bouncy", bounce: 3, bolt: true },
    homing: { name: "Homing", homing: true, bolt: true },
    split: { name: "Splitting", split: true, bolt: true },
};

/** Spelled as a child would say it: "Snow Cannon", "Mega Brick Stream", "Homing Bee Swarm". */
export function weaponName(w) {
    const el = ELEMENTS[w.el], how = HOWS[w.how], mod = w.mod ? MODS[w.mod].name + " " : "";
    if (w.el === "bee" && w.how === "swarm") return `${mod}Bee Swarm`;
    return `${mod}${el.name} ${how.name}`;
}

/** Every weapon there can be. */
export function allWeapons() {
    const out = [];
    for (const el of Object.keys(ELEMENTS)) for (const how of Object.keys(HOWS)) {
        if (!fits(el, how)) continue;
        for (const mod of [null, ...Object.keys(MODS)]) if (!mod || modFits(mod, how)) out.push({ el, how, mod });
    }
    return out;
}
const fits = (el, how) => ELEMENTS[el].builds ? BUILDER_HOWS.includes(how) : !HOWS[how].builder;
const modFits = (mod, how) => !MODS[mod].bolt || HOWS[how].bolt;

/** The newer kinds of monster choose their weapons like an older one. */
const LIKE = { shiny: "cute", candy: "cute", silly: "cute", slimy: "cute", weird: "creepy", spooky: "creepy", starry: "tall", robot: "scary" };

/** A weapon that suits the monster: its mood, what it is made of, what went into it. */
export function makeWeapon(rng, look = {}) {
    const mood = look.mood ?? "weird", tags = look.tags ?? [], mat = look.material;
    const pick = list => { let sum = 0; for (const [, w] of list) sum += w; let r = rng() * sum; for (const [v, w] of list) if ((r -= w) <= 0) return v; return list[list.length - 1][0]; };
    const el = pick(Object.entries(ELEMENTS).map(([id, e]) => {
        let w = 1;
        if (e.moods?.split(" ").includes(LIKE[mood] ?? mood)) w += 3;
        if (mat && e.mat === mat) w += 14; // an ice monster mostly gets something cold
        if (e.tags && tags.some(t => e.tags.split(" ").includes(t))) w += 3;
        if (e.builds) w *= 0.5; // there are many builders; they should not crowd out the rest
        return [id, w];
    }));
    const hows = Object.keys(HOWS).filter(h => fits(el, h));
    const how = pick(hows.map(h => [h, h === "breath" && /fire|lava|ice|snow|acid|shadow|lightning|water/.test(el) ? 4 : h === "wall" ? 2 : 1]));
    const mods = Object.keys(MODS).filter(m => modFits(m, how));
    const mod = rng() < 0.45 ? mods[Math.floor(rng() * mods.length)] : null;
    return { el, how, mod };
}

/** How much farther a monster of this size shoots: a Giant about twice, a Colossal three and a half times as far. */
export const reachOf = size => Math.max(1, Math.min(4, 1 + ((size ?? 1) - 1) * 0.5));

/** The numbers a weapon fires with: by the weapon, and a bigger monster reaches farther. */
export function weaponStats(w, size = 1) {
    const el = ELEMENTS[w.el], how = HOWS[w.how], mod = w.mod ? MODS[w.mod] : {};
    return {
        dmg: how.dmg * (el.dmg ?? 1) * (mod.dmg ?? 1),
        cd: how.cd * (mod.cd ?? 1),
        size: mod.size ?? 1,
        range: how.range * reachOf(size),
    };
}

// ── Firing ───────────────────────────────────────────────────────────

/**
 * Fire from `src` (the monster) along `aim`. `team` "player" for a rider,
 * else the side it hits. `power` scales damage (a monster fights weaker on
 * its own). `build`: a rider's builder shots leave blocks.
 */
export function fireWeapon(g, src, aim, { hits = "bad", by = "player", power = 1, build = false, target = null } = {}) {
    const w = src.weapon, el = ELEMENTS[w.el], st = weaponStats(w, src.size), mod = w.mod ? MODS[w.mod] : {};
    const k = src.size ?? 1, mouth = Math.min(90, Math.max(10, (src.top ?? 30) * 0.7));
    const base = { el: w.el, look: el.look, hits, by, power, mouth, size: st.size * (0.8 + Math.min(2.4, k * 0.3)), born: g.time, owner: src };
    if (build && el.builds) base.builds = el.builds;
    if (el.ghost) base.over = true;
    if (el.homing || mod.homing || w.how === "swarm") base.homing = true;
    if (mod.bounce) base.bounce = mod.bounce;
    if (mod.split) base.split = true;
    const n = Math.hypot(aim.x, aim.y) || 1, ax = aim.x / n, ay = aim.y / n;
    const reach = src.rad + 0.2; // from the edge of its body, so a giant's shots are seen leaving it
    const at = (side = 0) => ({ x: src.x + ax * reach - ay * side, y: src.y + ay * reach + ax * side });
    const shots = mod.twin ? [-0.35, 0.35] : [0];
    g.emit("weapon", { x: src.x, y: src.y, el: w.el, how: w.how });
    for (const side of shots) {
        const o = at(side), dmg = st.dmg * power;
        const bolt = (ang, speed, life, extra = {}) => g.shoot({ ...base, ...o, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, t: life, life, ...extra });
        const a0 = Math.atan2(ay, ax);
        switch (w.how) {
            case "blaster": bolt(a0, 12, st.range / 12); break;
            case "cannon": bolt(a0, 8, st.range / 8, { size: base.size * 1.8, boom: 1.2 }); break;
            case "spray": for (let i = -2; i <= 2; i++) bolt(a0 + i * 0.22, 11, st.range / 11); break;
            case "breath": for (let i = 0; i < 2; i++) bolt(a0 + (g.rng() - 0.5) * 0.7, 7 + g.rng() * 3, 0.3 + g.rng() * 0.15, { breath: true, mouth }); break;
            case "stream": bolt(a0 + (g.rng() - 0.5) * 0.12, 13, (st.range / 13) * (base.builds ? 0.35 + g.rng() * 0.65 : 1)); break;
            case "nova": for (let i = 0; i < 10; i++) bolt(a0 + i * Math.PI / 5, 9, st.range / 9); break;
            case "swarm": for (let i = -1; i <= 1; i++) bolt(a0 + i * 0.5, 8, st.range / 8, { homing: true }); break;
            case "boomerang": bolt(a0, 11, 1.1, { back: true, spin: true, pierce: new Set() }); break;
            case "ray": ray(g, o, ax, ay, st.range, dmg, base); break;
            case "bomb": lob(g, o, target ?? { x: o.x + ax * 4.5 * reachOf(k), y: o.y + ay * 4.5 * reachOf(k) }, st.range, dmg, base); break;
            case "rain": rain(g, target ?? { x: o.x + ax * 4, y: o.y + ay * 4 }, dmg, base); break;
            case "wall": wall(g, o, ax, ay, base); break;
        }
    }
}

/** A straight line, hitting everything on it until a wall. */
function ray(g, o, ax, ay, range, dmg, base) {
    let len = range;
    if (!base.over) for (let d = 0.2; d < range; d += 0.2) {
        const def = g.world.def(Math.floor(o.x + ax * d), Math.floor(o.y + ay * d));
        if (!def || (def.solid && !def.low)) { len = d; break; }
    }
    const x2 = o.x + ax * len, y2 = o.y + ay * len;
    for (const e of targetsFor(g, base.hits)) {
        const px = e.x - o.x, py = e.y - o.y, along = px * ax + py * ay;
        if (along < 0 || along > len || Math.abs(px * ay - py * ax) > e.rad + 0.35 * base.size) continue;
        landHit(g, e, { ...base, x: e.x, y: e.y, vx: ax * 10, vy: ay * 10, dmg });
    }
    g.emit("beam", { x: o.x, y: o.y, x2, y2, el: base.el, size: base.size, mouth: base.mouth });
}

/** A ball thrown high over walls that bursts where it lands. */
function lob(g, o, to, range, dmg, base) {
    let dx = to.x - o.x, dy = to.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > range) { dx *= range / d; dy *= range / d; }
    const dur = 0.55 + Math.min(d, range) * 0.06;
    g.shoot({ ...base, x: o.x, y: o.y, vx: dx / dur, vy: dy / dur, dmg, t: dur, life: dur, over: true, lob: true, boom: 1.6 * Math.max(1, base.size * 0.8) });
}

/** Warnings on the ground, then the element falls from the sky on each. */
function rain(g, at, dmg, base) {
    for (let i = 0; i < 5; i++) {
        const a = g.rng() * 7, r = i ? 0.8 + g.rng() * 1.2 : 0;
        g.strike({ type: "magic", warn: 0.35 + i * 0.08, x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, r: 0.85 * Math.min(1.6, base.size), dmg, base });
    }
}

/** A row of blocks across the way it faces. */
function wall(g, o, ax, ay, base) {
    if (!base.builds) return;
    const cx = o.x + ax * 1.6, cy = o.y + ay * 1.6, n = base.size > 1.2 ? 3 : 2;
    for (let i = -n; i <= n; i++) buildAt(g, cx - ay * i * 0.9, cy + ax * i * 0.9, base.builds);
}

/** Leave a block, but only on an empty cell where nobody stands. */
export function buildAt(g, x, y, id) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1 || g.world.get(cx, cy) !== AIR) return false;
    for (const e of [g.player, ...g.zombies, ...g.creatures]) if (!e.gone && !e.dead && Math.abs(e.x - cx - 0.5) < 0.5 + e.rad && Math.abs(e.y - cy - 0.5) < 0.5 + e.rad) return false;
    g.world.set(cx, cy, id);
    g.emit("build", { x: cx + 0.5, y: cy + 0.5, id });
    return true;
}

const targetsFor = (g, hits) => hits === "bad" ? g.foes() : g.goodies();

// ── Shots in flight ──────────────────────────────────────────────────

/** Move one weapon shot. Returns nothing; sets s.gone when it is done. */
export function stepMagicShot(g, s, dt) {
    if (s.homing) {
        let best = null, bd = 6;
        for (const e of g.around(s.hits, s.x, s.y, bd)) { const d = dist(e, s); if (!e.gone && d < bd) { bd = d; best = e; } }
        if (best) {
            const sp = Math.hypot(s.vx, s.vy) || 1, d = bd || 1, turn = Math.min(1, dt * 5);
            s.vx += ((best.x - s.x) / d * sp - s.vx) * turn; s.vy += ((best.y - s.y) / d * sp - s.vy) * turn;
        }
    }
    if (s.back && s.t < s.life * 0.5 && s.owner) { // the boomerang turns home
        const o = s.owner, d = dist(o, s) || 1, sp = 11;
        s.vx += ((o.x - s.x) / d * sp - s.vx) * Math.min(1, dt * 6); s.vy += ((o.y - s.y) / d * sp - s.vy) * Math.min(1, dt * 6);
        if (d < 0.5) { s.gone = true; return; }
    }
    if (s.breath) { s.vx *= 1 - dt * 2; s.vy *= 1 - dt * 2; }
    const ox = s.x, oy = s.y;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.t -= dt;
    if (s.t <= 0) { stop(g, s, ox, oy); return; }
    if (s.lob) return; // high in the air until it lands
    const cx = Math.floor(s.x), cy = Math.floor(s.y), d = g.world.def(cx, cy);
    if (!d) { s.gone = true; return; }
    if (d.solid && !d.low && !s.over) {
        if (s.bounce > 0) { // bounce off the wall the way it came in
            s.bounce--;
            if (Math.floor(ox) !== cx) s.vx = -s.vx;
            if (Math.floor(oy) !== cy) s.vy = -s.vy;
            s.x = ox; s.y = oy;
            g.emit("thunk", { x: s.x, y: s.y, id: d.id });
            return;
        }
        if (d.id === B.TNT) g.damageBlock(cx, cy, 1);
        stop(g, s, ox, oy);
        return;
    }
    for (const e of g.around(s.hits, s.x, s.y, 2.5 + s.size * 0.25)) {
        if (e.gone || e.buried || e.dead || dist(s, e) > e.rad + 0.25 * s.size + 0.05) continue;
        if (s.pierce) { if (s.pierce.has(e)) continue; s.pierce.add(e); landHit(g, e, s); continue; }
        landHit(g, e, s);
        s.gone = true;
        if (s.split) splitShot(g, s);
        return;
    }
}

/** A shot that ran out or hit a wall: bursts, builds or splits. */
function stop(g, s, ox, oy) {
    s.gone = true;
    if (s.boom) burst(g, s.x, s.y, s.boom, s);
    if (s.builds) buildAt(g, s.lob ? s.x : ox, s.lob ? s.y : oy, s.builds);
    if (s.split && !s.boom) splitShot(g, s);
    if (!s.boom && !s.breath) g.emit("magic-pop", { x: s.x, y: s.y, el: s.el });
}

function splitShot(g, s) {
    const a = Math.atan2(s.vy, s.vx), sp = Math.max(6, Math.hypot(s.vx, s.vy) * 0.8);
    for (const d of [-0.6, 0, 0.6]) g.shoot({ ...s, gone: false, split: false, builds: undefined, size: s.size * 0.6, dmg: s.dmg * 0.5, vx: Math.cos(a + Math.PI + d) * sp, vy: Math.sin(a + Math.PI + d) * sp, t: 0.35, life: 0.35, x: s.x - Math.cos(a) * 0.2, y: s.y - Math.sin(a) * 0.2, pierce: undefined });
}

/** Everything near is hit; never blocks, so a weapon cannot wreck the world. */
export function burst(g, x, y, r, s) {
    g.emit("boom", { x, y, r, small: r < 1.5, el: s.el });
    for (const e of targetsFor(g, s.hits)) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < r + e.rad) landHit(g, e, { ...s, vx: (e.x - x) / (d || 1) * 8, vy: (e.y - y) / (d || 1) * 8, dmg: s.dmg * (d < r * 0.5 ? 1 : 0.7) });
    }
}

/** What a hit does, by element. */
export function landHit(g, e, s) {
    const el = ELEMENTS[s.el];
    const push = (el.push ?? 1) * 0.25;
    g.hurt(e, s.dmg, s.by, s.vx * push, s.vy * push);
    if (e.gone || e.dead) return;
    e.statusBy = s.by;
    if (el.burn) e.burn = Math.max(e.burn ?? 0, el.burn);
    if (el.poison) e.poison = Math.max(e.poison ?? 0, el.poison);
    if (el.chill) e.chill = Math.max(e.chill ?? 0, el.chill);
    if (el.stun) e.web = Math.max(e.web ?? 0, el.stun);
    if (el.chain && !s.chained) { // lightning jumps to the next ones
        let from = e;
        const hit = new Set([e]);
        for (let i = 0; i < el.chain; i++) {
            let next = null, bd = 3;
            for (const o of targetsFor(g, s.hits)) if (!hit.has(o) && !o.gone && dist(o, from) < bd) { bd = dist(o, from); next = o; }
            if (!next) break;
            g.emit("beam", { x: from.x, y: from.y, x2: next.x, y2: next.y, el: s.el, size: 0.6, mouth: 12, chain: true });
            g.hurt(next, s.dmg * 0.6, s.by);
            hit.add(next); from = next;
        }
    }
    if (el.heal) { // hearts mend friends nearby
        const friends = s.hits === "bad" ? g.goodies() : g.foes();
        for (const f of friends) if (dist(f, e) < 2.5 && f.hp < f.maxHp && f.kind !== "player") f.hp = Math.min(f.maxHp, f.hp + el.heal);
    }
    g.emit("magic-hit", { x: e.x, y: e.y, el: s.el });
}

/** A magic strike from the rain lands. */
export function landStrike(g, s) {
    const b = s.base;
    burst(g, s.x, s.y, s.r, { ...b, dmg: s.dmg, x: s.x, y: s.y, vx: 0, vy: 0 });
    if (b.builds) buildAt(g, s.x, s.y, b.builds);
}

/** Burning, poison and cold wear off; the first two hurt while they last. */
export function stepStatus(g, e, dt) {
    if (e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT ?? 0) - dt; if (e.burnT <= 0) { e.burnT = 0.5; g.hurt(e, 1.2, e.statusBy ?? "creature"); } }
    if (e.poison > 0) { e.poison -= dt; e.poisonT = (e.poisonT ?? 0) - dt; if (e.poisonT <= 0) { e.poisonT = 0.6; g.hurt(e, 1, e.statusBy ?? "creature"); } }
    if (e.chill > 0) e.chill -= dt;
}
