/**
 * world.js — the block grid, world generation, V1 map import and path fields.
 */
import { AIR, B, BLOCKS, PALETTE, isBlock, canStack, onePerMap, STACK_MAX } from "./blocks.js";
import { UNIT, UNITS, fitsHabitat } from "./units.js";

export const W = 192;
export const H = 126;
/** The size worlds were before they grew: saved ones that small are put in the middle of new land. */
const AREA_BEFORE = 64 * 42, MORE = Math.max(1, Math.round(W * H / AREA_BEFORE)); // about 9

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
    const w = data?.w, h = data?.h;
    const ok = data && Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= W && h <= H && Array.isArray(data.cells)
        && data.cells.length === w * h && data.cells.every(c => Number.isInteger(c) && c >= 0 && c < 256);
    if (!ok) throw new Error("This saved world cannot be read.");
    const tall = Array.isArray(data.tall) && data.tall.length === w * h && data.tall.every(n => Number.isInteger(n) && n >= 0 && n < 256) ? data.tall : null;
    if (w === W && h === H) return new World(data.cells, data.units, data.ground, tall);
    // A world saved when worlds were smaller: it sits in the middle, with new land all round it.
    const ox = (W - w) >> 1, oy = (H - h) >> 1, inOld = (x, y) => x >= ox && y >= oy && x < ox + w && y < oy + h;
    let seed = w * 31 + h;
    for (const c of data.cells) seed = (Math.imul(seed, 33) + c) >>> 0; // the same land every time it is opened
    const around = generateWorld(seed), cells = Uint8Array.from(around.cells), up = new Uint8Array(W * H);
    const has = new Set(data.cells.filter(onePerMap));
    for (let i = 0; i < cells.length; i++) if (has.has(cells[i])) cells[i] = AIR; // its own mixer, not a second one
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        cells[(y + oy) * W + x + ox] = data.cells[y * w + x];
        up[(y + oy) * W + x + ox] = tall ? tall[y * w + x] : 0;
    }
    const units = [
        ...around.units.filter(u => u.id !== "hero" && !inOld(u.x, u.y)),
        ...(Array.isArray(data.units) ? data.units : []).filter(u => u && Number.isInteger(u.x) && Number.isInteger(u.y)).map(u => ({ ...u, x: u.x + ox, y: u.y + oy })),
    ];
    return new World(cells, units, data.ground, up);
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
    for (let n = 0; n < 5 * MORE; n++) {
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
    for (let round = 0; round < Math.ceil(MORE / 2); round++) for (const id of PALETTE) {
        if (round > 0 && (onePerMap(id) || id === B.PORTAL)) continue; // one mixer, one pair of portals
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
    // Further out, over the rest of the big map: more bad guys and animals to find.
    for (let n = 1; n < MORE; n++) {
        for (const u of pick(bad, 1 + Math.floor(rng() * 2))) if (!u.aquatic) place(u, spot(32, Math.max(W, H)));
        for (const u of pick(of("land"), 1 + Math.floor(rng() * 2))) { const s = spot(20, Math.max(W, H)); if (s && fitsHabitat(u, world.get(s.x, s.y))) place(u, s); }
    }
    for (const u of pick(of("water"), (2 + Math.floor(rng() * 2)) * Math.ceil(MORE / 3))) {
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
    const gh = Math.min(H, grid.length), gw = Math.min(W, Math.max(0, ...grid.map(r => r?.length ?? 0)));
    const ox = (W - gw) >> 1, oy = (H - gh) >> 1; // a V1 map is smaller: in the middle
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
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
        if (to !== AIR) world.set(x + ox, y + oy, to);
    }
    return world;
}

// ── Path field ────────────────────────────────────────────────────────

/** What stepping out of each kind of block costs, and whether it stops walkers, as plain tables: this runs for every cell. */
const COST = new Float64Array(256).fill(1), SOLID = new Uint8Array(256);
for (const d of BLOCKS) if (d) { COST[d.id] = 1 + enterCost(d.id); SOLID[d.id] = d.solid ? 1 : 0; }

// The cells still to visit, sorted into buckets by whole cost. Every step costs at least 1, so all the cells of
// one bucket are final when their turn comes and need no sorting among themselves. The buckets go round in a ring,
// longer than the dearest single step.
const RING = 1024, heads = new Int32Array(RING).fill(-1);
const queueCell = new Int32Array(W * H * 9), queueNext = new Int32Array(W * H * 9);
const settled = new Uint32Array(W * H);
let round = 0;

/**
 * Walking cost from every cell to the nearest of `sources` (cell numbers), into `out`. Solid blocks are passable
 * at a price, because zombies can break them, so a path always exists; without `breakWalls` they cannot be crossed.
 * `owner` (optional) gets, for each cell reached, which source is the nearest one.
 */
export function spread(world, sources, out, owner = null, breakWalls = true, maxCost = PATH_REACH) {
    const { cells } = world;
    out.fill(Infinity);
    round++;
    let n = 0, left = 0;
    for (let i = 0; i < sources.length; i++) {
        const at = sources[i];
        if (out[at] === 0) continue; // two in one cell: the first one counts
        out[at] = 0;
        if (owner) owner[at] = i;
        queueCell[n] = at; queueNext[n] = heads[0]; heads[0] = n++; left++;
    }
    for (let k = 0; left > 0; k++) {
        const b = k & (RING - 1);
        let q = heads[b];
        heads[b] = -1;
        for (; q >= 0; q = queueNext[q]) {
            left--;
            const cell = queueCell[q];
            if (settled[cell] === round) continue;
            settled[cell] = round;
            const cost = out[cell], id = cells[cell], shut = SOLID[id];
            const step = cost === 0 ? 1 : COST[id]; // the price of walking out of this cell toward the target
            const cx = cell % W, west = cx > 0, east = cx < W - 1, north = cell >= W, south = cell < W * (H - 1);
            for (let d = 0; d < 8; d++) {
                let next;
                switch (d) {
                    case 0: if (!north) continue; next = cell - W; break;
                    case 1: if (!west) continue; next = cell - 1; break;
                    case 2: if (!east) continue; next = cell + 1; break;
                    case 3: if (!south) continue; next = cell + W; break;
                    // Diagonals only across open ground.
                    case 4: if (shut || !north || !west || SOLID[cells[cell - W]] || SOLID[cells[cell - 1]]) continue; next = cell - W - 1; break;
                    case 5: if (shut || !north || !east || SOLID[cells[cell - W]] || SOLID[cells[cell + 1]]) continue; next = cell - W + 1; break;
                    case 6: if (shut || !south || !west || SOLID[cells[cell + W]] || SOLID[cells[cell - 1]]) continue; next = cell + W - 1; break;
                    default: if (shut || !south || !east || SOLID[cells[cell + W]] || SOLID[cells[cell + 1]]) continue; next = cell + W + 1;
                }
                if (settled[next] === round) continue;
                if ((d > 3 || !breakWalls) && SOLID[cells[next]]) continue;
                const total = Math.fround(cost + (d > 3 ? step * 1.414 : step));
                if (total >= out[next]) continue;
                out[next] = total;
                if (owner) owner[next] = owner[cell];
                if (total > maxCost) continue; // reached, but nobody goes on from here
                const nb = Math.floor(total) & (RING - 1);
                queueCell[n] = next; queueNext[n] = heads[nb]; heads[nb] = n++; left++;
            }
        }
    }
    return out;
}

/**
 * Walking cost to (tx, ty) from every cell. Without `breakWalls` solid blocks cannot be crossed.
 * Only as far as `maxCost` (about that many steps): on a big map the rest stays Infinity, and whoever is
 * that far off heads straight for the target until it is near enough (Game.follow).
 */
export const PATH_REACH = 100;
export const pathField = (world, tx, ty, out = new Float32Array(W * H), breakWalls = true, maxCost = PATH_REACH) => spread(world, [ty * W + tx], out, null, breakWalls, maxCost);

/** Number the open areas of the world: two open cells with the same number can be walked between. 0 is a wall. Kept until a block changes. */
export function regions(world) {
    const r = world.regions ??= { version: -1, at: new Int32Array(W * H) };
    if (r.version === world.version) return r.at;
    r.version = world.version;
    const { cells } = world, { at } = r;
    at.fill(0);
    let area = 0;
    for (let s = 0; s < cells.length; s++) {
        if (at[s] || SOLID[cells[s]]) continue;
        area++;
        let n = 0;
        const go = i => { if (!at[i] && !SOLID[cells[i]]) { at[i] = area; queueCell[n++] = i; } };
        go(s);
        while (n > 0) {
            const i = queueCell[--n], x = i % W;
            if (x > 0) go(i - 1);
            if (x < W - 1) go(i + 1);
            if (i >= W) go(i - W);
            if (i < W * (H - 1)) go(i + W);
        }
    }
    return at;
}

/** The areas that can be walked to from cell (cx, cy): its own, or from inside a wall the ones beside it. */
export function areasFrom(world, cx, cy) {
    const at = regions(world), own = at[cy * W + cx], out = new Set();
    if (own) return out.add(own);
    for (const [x, y] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) if (world.inside(x, y) && at[y * W + x]) out.add(at[y * W + x]);
    return out;
}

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
