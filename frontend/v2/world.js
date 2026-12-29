/**
 * world.js — the block grid, world generation, V1 map import and path fields.
 */
import { AIR, B, BLOCKS, PALETTE, isBlock, canStack, STACK_MAX } from "./blocks.js";
import { UNIT, UNITS, fitsHabitat } from "./units.js";

export const W = 64;
export const H = 42;

/** Small seeded random generator, so a world can be rebuilt from its seed. */
export function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Blocks that no longer exist (like the old beacon) become air. */
const OLD_MEGA_MIXER = 60;
function clearUnknown(cells) {
    for (let i = 0; i < cells.length; i++) {
        if (cells[i] === OLD_MEGA_MIXER) cells[i] = B.MIXER; // the 3-funnel mixer is gone: a normal one takes its place
        else if (BLOCKS[cells[i]] === undefined) cells[i] = AIR;
    }
}

/** How the bare ground looks. Only a look: real lava and ice are blocks. */
export const GROUNDS = ["grass", "snow", "desert", "blacksand", "ice", "lava", "swamp", "mars"];
export const randomGround = rng => GROUNDS[Math.floor(rng() * GROUNDS.length)];

export class World {
    constructor(cells, units = [], ground = "grass", tall = null) {
        this.ground = GROUNDS.includes(ground) ? ground : "grass";
        this.cells = cells ? Uint8Array.from(cells) : new Uint8Array(W * H);
        this.tall = new Uint8Array(W * H); // how many blocks stand on top of the first one: a wall 3 high has 2
        if (tall) this.tall.set(tall);
        this.units = cleanUnits(units, this.cells); // { id, x, y } in cells, see units.js
        this.unitsVersion = 0;
        this.damage = new Float32Array(W * H);
        this.version = 0;
        clearUnknown(this.cells);
        this.cleanTall();
    }

    /** Only wall blocks are stacked, and never past STACK_MAX. */
    cleanTall() {
        for (let i = 0; i < this.tall.length; i++) this.tall[i] = canStack(this.cells[i]) ? Math.min(STACK_MAX - 1, this.tall[i]) : 0;
    }

    inside(cx, cy) { return cx >= 0 && cy >= 0 && cx < W && cy < H; }
    get(cx, cy) { return this.inside(cx, cy) ? this.cells[cy * W + cx] : -1; }
    def(cx, cy) { return BLOCKS[this.get(cx, cy)] ?? null; }

    set(cx, cy, id) {
        if (!this.inside(cx, cy) || !isBlock(id)) return false;
        const i = cy * W + cx;
        if (this.cells[i] !== id) this.tall[i] = 0;
        this.cells[i] = id;
        this.damage[i] = 0;
        this.version++;
        return true;
    }

    /** How many blocks high the cell is: 0 for nothing, 1 for one block, more for a wall built up. */
    height(cx, cy) { const id = this.get(cx, cy); return id > AIR ? 1 + this.tall[cy * W + cx] : 0; }
    /** Put one more of the same block on top. */
    raise(cx, cy) {
        const id = this.get(cx, cy), i = cy * W + cx;
        if (!canStack(id) || this.tall[i] >= STACK_MAX - 1) return false;
        this.tall[i]++; this.damage[i] = 0; this.version++;
        return true;
    }
    /** Take the top block off a wall that is more than one high. */
    lower(cx, cy) {
        const i = cy * W + cx;
        if (!this.inside(cx, cy) || this.tall[i] === 0) return false;
        this.tall[i]--; this.damage[i] = 0; this.version++;
        return true;
    }

    unitAt(cx, cy) { return this.units.find(u => u.x === cx && u.y === cy) ?? null; }

    /** Put a creature on a cell. There is one hero at most. */
    setUnit(cx, cy, id) {
        if (!this.inside(cx, cy) || !UNIT[id]) return false;
        const rest = this.units.filter(u => !(u.x === cx && u.y === cy) && !(id === "hero" && u.id === "hero"));
        this.units = rest;
        this.units.push({ id, x: cx, y: cy });
        this.unitsVersion++;
        return true;
    }

    removeUnit(cx, cy) {
        const n = this.units.length;
        this.units = this.units.filter(u => !(u.x === cx && u.y === cy));
        if (this.units.length === n) return false;
        this.unitsVersion++;
        return true;
    }

    restore(cells, units = this.units, ground = this.ground, tall = null) {
        this.ground = GROUNDS.includes(ground) ? ground : "grass";
        this.units = cleanUnits(units, cells);
        this.unitsVersion++;
        this.cells.set(cells);
        clearUnknown(this.cells);
        if (tall) this.tall.set(tall); else this.tall.fill(0);
        this.cleanTall();
        this.damage.fill(0);
        this.version++;
    }
}

// ── Saving ────────────────────────────────────────────────────────────

export function serialize(world) {
    const out = { v: 2, w: W, h: H, ground: world.ground, cells: Array.from(world.cells), units: world.units.map(u => ({ ...u })) };
    if (world.tall.some(n => n > 0)) out.tall = Array.from(world.tall); // walls built up; older saves have none
    return out;
}

/** Placed creatures from saved data that may be old or damaged. */
export function cleanUnits(list, cells) {
    const out = [], used = new Set();
    for (const u of Array.isArray(list) ? list : []) {
        if (!u || !UNIT[u.id] || !Number.isInteger(u.x) || !Number.isInteger(u.y)) continue;
        if (u.x < 0 || u.y < 0 || u.x >= W || u.y >= H || used.has(u.y * W + u.x)) continue;
        if (u.id === "hero" && out.some(o => o.id === "hero")) continue;
        if (cells && BLOCKS[cells[u.y * W + u.x]]?.solid) continue;
        used.add(u.y * W + u.x);
        out.push({ id: u.id, x: u.x, y: u.y });
    }
    return out;
}

export function deserialize(data) {
    const ok = data && data.w === W && data.h === H && Array.isArray(data.cells)
        && data.cells.length === W * H && data.cells.every(c => Number.isInteger(c) && c >= 0 && c < 256);
    if (!ok) throw new Error("This saved world cannot be read.");
    const tall = Array.isArray(data.tall) && data.tall.length === W * H && data.tall.every(n => Number.isInteger(n) && n >= 0 && n < 256) ? data.tall : null;
    return new World(data.cells, data.units, data.ground, tall);
}

// ── Generation ────────────────────────────────────────────────────────

function noiseField(rng, step) {
    const gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2;
    const g = Array.from({ length: gw * gh }, rng);
    const s = t => t * t * (3 - 2 * t);
    return (x, y) => {
        const fx = x / step, fy = y / step, ix = Math.floor(fx), iy = Math.floor(fy);
        const u = s(fx - ix), v = s(fy - iy), a = iy * gw + ix;
        return (g[a] * (1 - u) + g[a + 1] * u) * (1 - v) + (g[a + gw] * (1 - u) + g[a + gw + 1] * u) * v;
    };
}

export function generateWorld(seed) {
    const rng = makeRng(seed);
    const world = new World(undefined, [], randomGround(rng));
    const wet = noiseField(rng, 8), green = noiseField(rng, 6), dry = noiseField(rng, 11);
    const mx = W >> 1, my = H >> 1;
    const put = (x, y, id) => { if (world.get(x, y) === AIR) world.set(x, y, id); };

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (Math.hypot(x - mx, (y - my) * 1.2) < 7) continue; // clearing around home
        const w = wet(x, y), g = green(x, y), d = dry(x, y);
        if (w > 0.77) put(x, y, B.WATER);
        else if (w > 0.71) put(x, y, B.SAND);
        else if (d > 0.78) { if (rng() < 0.09) put(x, y, B.CACTUS); else if (rng() < 0.6) put(x, y, B.SAND); }
        else if (g > 0.68 && rng() < 0.42) put(x, y, B.TREE);
        else if (g > 0.58 && rng() < 0.18) put(x, y, B.BUSH);
        else if (rng() < 0.012) put(x, y, B.TREE);
    }

    // Ruined huts to loot for cover. Their furniture is put in later.
    const rooms = []; // the free cells inside each hut
    for (let n = 0; n < 5; n++) {
        const w = 4 + Math.floor(rng() * 3), h = 4 + Math.floor(rng() * 2);
        const x0 = 3 + Math.floor(rng() * (W - w - 6)), y0 = 3 + Math.floor(rng() * (H - h - 6));
        if (Math.hypot(x0 + w / 2 - mx, y0 + h / 2 - my) < 12) continue;
        const wall = rng() < 0.5 ? B.COBBLE : B.BRICK;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
            const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
            world.set(x, y, edge && rng() < 0.72 ? wall : AIR);
        }
        const inside = [];
        for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) inside.push({ x, y });
        rooms.push(inside);
    }

    // Home: a few starter walls and torches round the middle, where the hero starts.
    for (const [dx, dy] of [[-3, -3], [-2, -3], [2, -3], [3, -3], [-3, -2], [3, -2], [-3, 2], [3, 2], [-3, 3], [-2, 3], [2, 3], [3, 3]]) {
        world.set(mx + dx, my + dy, B.COBBLE);
    }
    world.set(mx - 1, my - 2, B.TORCH);
    world.set(mx + 1, my - 2, B.TORCH);
    world.set(mx + 5, my, B.CAMPFIRE);

    addGuys(world, rng, mx, my);
    scatterEveryBlock(world, rng, mx, my, rooms);
    return world;
}

/** Things that hurt: kept away from home. */
const HAZARD = new Set([B.LAVA, B.SPIKES, B.TNT, B.WEB]);

/** Every block from the panel shows up somewhere, in small groups (portals as one pair, and one mixer near home). */
function scatterEveryBlock(world, rng, mx, my, rooms = []) {
    const free = (x, y) => world.get(x, y) === AIR && !world.unitAt(x, y);
    for (let tries = 0; tries < 200; tries++) { // a mixer, a short walk from home, with room in front
        const x = mx + Math.round((rng() - 0.5) * 12), y = my + Math.round((rng() - 0.5) * 8);
        if (Math.hypot(x - mx, y - my) >= 3 && world.inside(x, y + 1) && free(x, y) && free(x, y + 1)) { world.set(x, y, B.MIXER); break; }
    }
    for (const id of PALETTE) {
        if (BLOCKS[id].group === "Home") { // furniture goes inside a hut, if there is room
            const spots = rooms.flat().filter(p => free(p.x, p.y) && !world.units.some(u => u.x === p.x && u.y === p.y));
            if (spots.length) { const p = spots[Math.floor(rng() * spots.length)]; world.set(p.x, p.y, id); continue; }
        }
        const far = HAZARD.has(id) ? 12 : 8;
        let cx = 0, cy = 0;
        for (let tries = 0; tries < 40; tries++) {
            cx = 2 + Math.floor(rng() * (W - 4)); cy = 2 + Math.floor(rng() * (H - 4));
            if (Math.hypot(cx - mx, cy - my) >= far && free(cx, cy)) break;
        }
        if (free(cx, cy)) world.set(cx, cy, id); // at least one of each
        const n = id === B.PORTAL ? 0 : 1 + Math.floor(rng() * 3);
        for (let k = 0; k < n; k++) {
            const x = cx + Math.floor(rng() * 3) - 1, y = cy + Math.floor(rng() * 3) - 1;
            if (free(x, y)) world.set(x, y, id);
        }
        if (id === B.PORTAL) { // the other end, across the map
            const x = W - 1 - cx, y = H - 1 - cy;
            if (world.inside(x, y) && !BLOCKS[world.get(x, y)].solid) world.set(x, y, B.PORTAL);
        }
    }
}

/** The hero at home, a few good guys nearby and a mix of bad guys further out, from every kind there is. */
function addGuys(world, rng, mx, my) {
    const pick = (list, n) => { const l = list.slice(), out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(rng() * l.length), 1)[0]); return out; };
    const spot = (rMin, rMax) => {
        for (let tries = 0; tries < 200; tries++) {
            const a = rng() * Math.PI * 2, r = rMin + rng() * (rMax - rMin);
            const x = Math.round(mx + Math.cos(a) * r), y = Math.round(my + Math.sin(a) * r * 0.7);
            if (world.inside(x, y) && !BLOCKS[world.get(x, y)].solid && !world.unitAt(x, y)) return { x, y };
        }
        return null;
    };
    world.setUnit(mx, my, "hero");
    const good = UNITS.filter(u => u.team === "good" && u.id !== "hero"), bad = UNITS.filter(u => u.team === "bad");
    const place = (u, at) => {
        if (!at) return;
        if (u.aquatic) for (let y = at.y - 1; y <= at.y + 1; y++) for (let x = at.x - 2; x <= at.x + 2; x++) if (world.inside(x, y) && !world.unitAt(x, y)) world.set(x, y, B.WATER);
        world.setUnit(at.x, at.y, u.id);
    };
    for (const u of pick(good, 5 + Math.floor(rng() * 3))) place(u, spot(3, 8));
    // Sea monsters stay in their pond, so theirs is nearer home where the fight can reach it.
    for (const u of pick(bad, 7 + Math.floor(rng() * 4))) place(u, u.aquatic ? spot(10, 14) : spot(16, 30));
    // Animals, each where it lives: farm animals and pets round home, birds above, and fish in the water.
    const wild = UNITS.filter(u => u.team === "wild"), of = h => wild.filter(u => u.habitat === h);
    const home = u => { for (let i = 0; i < 30; i++) { const s = spot(4, 14); if (s && fitsHabitat(u, world.get(s.x, s.y))) return s; } return null; };
    for (const u of [...pick(of("land"), 4 + Math.floor(rng() * 3)), ...pick(of("air"), 1 + Math.floor(rng() * 2))]) place(u, home(u));
    const water = [];
    for (let i = 0; i < world.cells.length; i++) if (world.cells[i] === B.WATER && !world.unitAt(i % W, Math.floor(i / W))) water.push(i);
    for (const u of pick(of("water"), 2 + Math.floor(rng() * 2))) {
        if (!water.length) break;
        const i = water.splice(Math.floor(rng() * water.length), 1)[0];
        world.setUnit(i % W, Math.floor(i / W), u.id);
    }
}

// ── V1 maps ───────────────────────────────────────────────────────────

const V1 = {
    8: B.PUSH_UP, 9: B.PUSH_DOWN, 10: B.PUSH_LEFT, 11: B.PUSH_RIGHT, 41: B.GOLD, 93: B.PORTAL, 94: B.PORTAL,
    0: AIR, 1: B.BRICK, 2: B.OBSIDIAN, 3: B.WATER, 4: B.BUSH, 5: B.ICE, 6: AIR, 7: B.LAVA,
    12: B.SAND, 13: B.SPRING, 14: B.TNT, 15: B.GLASS, 16: B.GLASS, 17: B.GLASS, 18: B.FLOWERS,
    20: AIR, 21: AIR, 25: B.TURRET, 36: B.TNT, 63: B.SPRING, 91: B.TNT, 92: B.OBSIDIAN,
    95: B.GLASS, 96: B.BRICK, 97: B.COBBLE, 545: B.LAVA, 565: B.LAVA, 666: AIR,
};

/**
 * Turn a V1 map grid into a V2 world. `tiles` is the V1 tile list from
 * /api/tiles; it decides how tiles without a direct match behave.
 */
export function worldFromV1(grid, tiles = []) {
    const byId = new Map(tiles.map(t => [t.id, t]));
    const world = new World();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const id = grid[y]?.[x] ?? 0;
        // V1 stores turrets and wormholes as 2×2 blocks; keep one of each.
        if ((id === 25 || id === 93 || id === 94) && (grid[y][x - 1] === id || grid[y - 1]?.[x] === id)) continue;
        let to = V1[id];
        if (to === undefined) {
            const t = byId.get(id);
            if (!t) to = AIR;
            else if (t.slippery) to = B.ICE;
            else if (t.tank_solid) to = t.destructible ? B.PLANKS : B.COBBLE;
            else to = AIR;
        }
        if (to !== AIR) world.set(x, y, to);
    }
    return world;
}

// ── Path field ────────────────────────────────────────────────────────

// Every cell is expanded once, so it can be pushed at most once per neighbour.
const heapCell = new Int32Array(W * H * 8 + 1);
const heapCost = new Float32Array(W * H * 8 + 1);

/**
 * Walking cost from every cell to (tx, ty). Solid blocks are passable at a
 * price, because zombies can break them, so a path always exists.
 */
/** Walking cost to (tx, ty) from every cell. Without `breakWalls` solid blocks cannot be crossed. */
export function pathField(world, tx, ty, out = new Float32Array(W * H), breakWalls = true) {
    out.fill(Infinity);
    let n = 0;
    const push = (cell, cost) => {
        let i = n++;
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (heapCost[p] <= cost) break;
            heapCell[i] = heapCell[p]; heapCost[i] = heapCost[p]; i = p;
        }
        heapCell[i] = cell; heapCost[i] = cost;
    };
    const start = ty * W + tx;
    out[start] = 0;
    push(start, 0);
    while (n > 0) {
        const cell = heapCell[0], cost = heapCost[0];
        n--;
        const lc = heapCell[n], lk = heapCost[n];
        let i = 0;
        for (;;) {
            let c = 2 * i + 1;
            if (c >= n) break;
            if (c + 1 < n && heapCost[c + 1] < heapCost[c]) c++;
            if (heapCost[c] >= lk) break;
            heapCell[i] = heapCell[c]; heapCost[i] = heapCost[c]; i = c;
        }
        heapCell[i] = lc; heapCost[i] = lk;
        if (cost > out[cell]) continue;

        const cx = cell % W, cy = (cell - cx) / W;
        // Price of walking out of this cell toward the target.
        const step = 1 + (cell === start ? 0 : enterCost(world.cells[cell]));
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const next = ny * W + nx;
            if (!breakWalls && blocked(world, next)) continue;
            let c = step;
            if (dx && dy) {
                // Diagonals only across open ground.
                if (blocked(world, cell) || blocked(world, next) || blocked(world, cy * W + nx) || blocked(world, ny * W + cx)) continue;
                c *= 1.414;
            }
            // Round like the stored value, or equal costs look cheaper forever.
            const total = Math.fround(cost + c);
            if (total < out[next]) { out[next] = total; push(next, total); }
        }
    }
    return out;
}

const blocked = (world, i) => !!BLOCKS[world.cells[i]].solid;

function enterCost(id) {
    const d = BLOCKS[id];
    if (d.unbreakable) return 500; // cannot be chewed through: go round if there is any way
    if (d.solid) return 2 + d.hp / 10;
    if (id === B.LAVA) return 8;
    if (id === B.BLACK_HOLE) return 40; // walk round it, nobody wants to go in
    if (id === B.SPIKES || id === B.WEB || id === B.ZAP) return 4;
    if (id === B.WATER) return 2;
    if (id === B.SAND) return 0.5;
    return 0;
}
