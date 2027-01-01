/**
 * engine.js — all V2 game rules. No drawing and no DOM, so tests can run it
 * in Node. Distances are in tiles, times in seconds. An entity's (x, y) is
 * the point between its feet.
 */
import { AIR, B, BLOCKS, PALETTE, isBlock, isMixer, onePerMap, canStack, STACK_MAX } from "./blocks.js";
import { WordDeck, makeCoins, randomSound, soundPool } from "./phonics.js";
import { dnaRng, ingredientKey, isSuper, makeDna, matchRecipe, spellRight } from "./potions.js";
import { TREASURES, TREASURE } from "./treasures.js";
import { legendFor } from "./legends.js";
import { PLANS, mixGenes } from "./genes.js";
import { allWeapons, makeWeapon, weaponName, weaponStats, fireWeapon, stepMagicShot, landStrike, stepStatus, HOWS } from "./weapons.js";
import { W, H, makeRng, pathField, spread } from "./world.js";
import { stepCreature, spawnCreature, pickCreatureType, CREATURES } from "./creatures.js";
import { DEFAULTS } from "./settings.js";
import { UNIT, fitsHabitat } from "./units.js";
import { stepWeather, startWeather, pickWeatherType, windPush } from "./weather.js";

const PLAYER_SPEED = 4.3;
const PUSH = { [B.PUSH_UP]: [0, -2], [B.PUSH_DOWN]: [0, 2], [B.PUSH_LEFT]: [-2, 0], [B.PUSH_RIGHT]: [2, 0] };
/** Blocks that shoot: reach in tiles, seconds between shots, and the shot. */
const SHOOTERS = {
    [B.TURRET]: { reach: 7, wait: 1, speed: 13, shot: { type: "arrow", dmg: 3 } },
    [B.SNOW_TURRET]: { reach: 7, wait: 0.8, speed: 11, shot: { type: "snow", dmg: 1 } },
    [B.CANNON]: { reach: 9, wait: 2.6, speed: 11, shot: { type: "ball", dmg: 7 } },
};

/** Blocks that do something by themselves. */
const WORKING = new Uint8Array(256);
for (const id of [...Object.keys(SHOOTERS), B.PORTAL, B.CAMPFIRE]) WORKING[id] = 1;

export const ZOMBIES = {
    shambler: { hp: 12, speed: 1.35, dmg: 3, smash: 6, score: 10, rad: 0.3 },
    runner: { hp: 8, speed: 2.9, dmg: 2, smash: 4, score: 15, rad: 0.28 },
    spitter: { hp: 10, speed: 1.2, dmg: 2, smash: 6, score: 20, rad: 0.3 },
    brute: { hp: 45, speed: 0.95, dmg: 6, smash: 22, score: 40, rad: 0.42 },
};

/** How far the black hole pulls, in tiles, and how long it chews before spitting out bones. */
export const HOLE_REACH = 2.4, HOLE_CHEW = 0.9, BONES_LAST = 3;
/** How often the black hole gives out a treasure, by what it swallowed: mostly from mixed monsters, rarely from others, never from objects. */
export const TREASURE_CHANCE = { mutant: 0.5, alive: 0.03, object: 0 };
/** Seconds between blocks the black hole tears out of its field, and how long what it throws out flies. */
export const HOLE_TUG = 0.45, HOLE_FLIGHT = 0.9;
/** Wrong coins before the mixer spits everything out, seconds its alarm rings, and how often a mixed monster is evil. */
export const WRONG_LIMIT = 2, ALARM_TIME = 2, EVIL_CHANCE = 0.35;
/** Seconds the potion portal waits for the spell once the player has left the box, and how long it boils over before the monster comes out. */
export const SPELL_WAIT = 15, BREW_TIME = 1.8;
/** Seconds the mixer shakes before the monster comes out. */
const MIX_TIME = 2.4;

export const dist = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }; // much faster than Math.hypot, and called most of all
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The map in squares of 4 × 4 tiles, to find who is near without asking everyone. */
const BIN = 4, BINS_X = Math.ceil(W / BIN), BINS_Y = Math.ceil(H / BIN);
const binX = x => clamp(Math.floor(x / BIN), 0, BINS_X - 1) || 0, binY = y => clamp(Math.floor(y / BIN), 0, BINS_Y - 1) || 0;
const binAt = (x, y) => binY(y) * BINS_X + binX(x);
const makeSide = () => ({ list: [], fresh: false, binned: false, bins: new Int32Array(BINS_X * BINS_Y), next: new Int32Array(8192) });
const cellOf = e => clamp(Math.floor(e.y), 0, H - 1) * W + clamp(Math.floor(e.x), 0, W - 1);
/** Seconds between new routes to a whole side, and to one target; and how many of the latter are worked out in one step. */
const HORDE = 150; // zombies, from which on they think in turns
const FLOW_EVERY = 0.35, ROUTE_EVERY = 0.6, ROUTES_A_STEP = 2;

/** Bad guys hit walls this much harder than the plain numbers, so walls really fall. */
const WALL_HIT = 2;

export class Game {
    /**
     * mode "build": time stands still for enemies and the player flies.
     * mode "play":  the full game.
     * demo: no player; used behind the title screen.
     * deck: the words the mixer deals (phonics.js).
     * spellDeck: the words the potion portal asks for, dealt the same way.
     * brews: gives the monsters a potion can bring back, as pages of the Monster Book with their recipes (potions.js).
     * settings: see settings.js. Kept by reference, so changes work at once.
     */
    constructor(world, { mode = "play", seed = 1, demo = false, settings = DEFAULTS, deck = new WordDeck(), spellDeck = new WordDeck(), brews = () => [] } = {}) {
        this.spellDeck = spellDeck;
        this.brews = brews;
        this.deck = deck; // which words the mixer asked for already, kept from game to game
        this.cfg = settings;
        this.world = world;
        this.mode = mode;
        this.demo = demo;
        this.rng = makeRng(seed);
        this.state = "playing"; // playing | won | lost
        this.endless = false;
        this.time = 0;
        this.score = 0;
        this.kills = 0;
        this.lives = settings.lives;
        this.nextId = 1;
        this.stepping = false; // inside step(): lists of who is on which side are shared
        this.sides = { good: makeSide(), bad: makeSide() };
        this.lookouts = new WeakMap(); // whom each one saw nearest, see nearestSeen()
        this.flows = [];          // routes to the nearest of a whole side, see flow()
        this.routes = new Map();  // routes to one target, see route()

        this.zombies = [];
        this.creatures = [];
        this.shots = [];
        this.pickups = [];
        this.strikes = []; // telegraphed hits: lightning, meteors, stomps
        this.landing = []; // blocks the mixer or the black hole spat out, still in the air
        this.chewing = []; // things the black hole swallowed, each about to come out as bones
        this.fading = []; // bones from the black hole, crumbling away after a few seconds
        this.found = {}; // treasures collected in this game: { diamond: 2 }; every game starts with none
        this.fuses = new Map(); // cell index -> seconds until TNT explodes
        this.turrets = new Map(); // cell index -> cooldown
        this.portals = []; // cell indexes
        this.fx = []; // one-off events for the renderer and the sounds

        this.night = 0;
        this.isNight = false;
        this.phaseT = demo ? 1 : settings.firstDay;
        this.phaseLen = this.phaseT;
        this.toSpawn = 0;
        this.spawnT = 4;

        this.weather = null;
        this.weatherT = demo ? 6 : 14;
        this.lastWeather = null;
        this.snow = 0;
        this.creatureT = demo ? 2 : 20;
        this.lastCreature = null;

        this.fields = { player: new Float32Array(W * H) };
        this.fieldT = 0;
        this.input = { x: 0, y: 0, sword: false, bow: false };
        this.hazT = 0;

        // Creatures placed while building. A bad one makes this a battle: no
        // one else comes, and it ends when one side is gone.
        const hero = world.units.find(u => u.id === "hero");
        this.heroSpot = hero ? { x: hero.x + 0.5, y: hero.y + 0.5 } : null;
        const watch = mode === "play" && !demo && !hero && world.units.length > 0;
        const team = t => world.units.some(u => UNIT[u.id].team === t);
        this.battle = mode === "play" && !demo && team("bad") && (!!hero || team("good"));
        const p = this.heroSpot ?? this.homeSpot();
        this.player = {
            kind: "player", id: 0, x: p.x, y: p.y, vx: 0, vy: 0, z: 0, vz: 0, rad: 0.28,
            hp: settings.hearts * 2, maxHp: settings.hearts * 2, dir: "down", aim: { x: 0, y: 1 }, walk: 0,
            swordCd: 0, bowCd: 0, swing: 0, safe: 0, calm: 0, flash: 0, web: 0,
            power: 0, shield: 0, dead: demo || watch, respawn: demo || watch ? Infinity : 0, sanity: 1, exposed: 0,
            absent: watch, // nobody to play: the keys move the view
        };
        this.spawnUnits();
        this.mixer = null;
        this.potion = null;
        this.findMachines();
    }

    /** Bring the placed creatures in. While building they stand still to be seen. */
    spawnUnits() {
        this.unitsSeen = this.world.unitsVersion;
        this.zombies = [];
        this.creatures = [];
        for (const u of this.world.units) {
            const d = UNIT[u.id], at = { x: u.x + 0.5, y: u.y + 0.5 };
            if (u.id === "hero") { if (this.mode === "build") spawnCreature(this, "hero", at, { team: "good" }); continue; }
            if (d.kind === "zombie") Object.assign(this.spawnZombie(d.type, at), { placed: true, team: "bad" });
            else spawnCreature(this, d.type, at, { team: d.team });
        }
    }

    // ── Small helpers ─────────────────────────────────────────────────

    emit(t, data) { if (this.fx.length < 400) this.fx.push({ t, ...data }); }
    say(text, tone = "info") { if (!this.demo) this.emit("banner", { text, tone }); }
    rand(lo, hi) { return lo + (hi - lo) * this.rng(); }
    choose(list) { return list[Math.floor(this.rng() * list.length)]; }
    get frozen() { return this.snow > 0.45; }

    /** The bad side: everything the player, turrets and arrows can hit. */
    foes() { return this.side("bad").list; }

    /** The good side: the player and the creatures fighting with him. */
    goodies() { return this.side("good").list; }

    /**
     * One side's list. During a step it is made once and shared, since hundreds ask for it; whoever dies
     * meanwhile stays in it, marked `gone`. Between steps it is always made new.
     */
    side(which) {
        const s = this.sides[which];
        if (this.stepping && s.fresh) return s;
        s.fresh = true; s.binned = false;
        const list = s.list = [], p = this.player;
        if (which === "bad") {
            for (const z of this.zombies) if (!z.held) list.push(z);
            for (const c of this.creatures) if (c.team === "bad" && !c.buried && !c.held) list.push(c);
        } else {
            if (!p.dead && !p.hidden) list.push(p);
            for (const c of this.creatures) if (c.team === "good" && !c.buried && !c.held && c.type !== "hero") list.push(c);
        }
        return s;
    }

    /** Those of one side who are, or may be, within `r` tiles of (x, y): check the distance after. Far quicker than going through everyone. */
    around(which, x, y, r) {
        const s = this.side(which);
        if (s.list.length < 24) return s.list;
        if (!s.binned) {
            s.binned = true;
            s.bins.fill(-1);
            s.list.forEach((e, i) => { const b = binAt(e.x, e.y); s.next[i] = s.bins[b]; s.bins[b] = i; });
        }
        const out = [], pad = r + 0.6; // a little more, for those who moved since the start of the step
        const x0 = binX(x - pad), x1 = binX(x + pad), y1 = binY(y + pad);
        for (let by = binY(y - pad); by <= y1; by++) for (let bx = x0; bx <= x1; bx++) for (let i = s.bins[by * BINS_X + bx]; i >= 0; i = s.next[i]) out.push(s.list[i]);
        return out;
    }

    blockAt(e) { return this.world.get(Math.floor(e.x), Math.floor(e.y)); }

    nearBlock(e, id, r) {
        const cx = Math.floor(e.x), cy = Math.floor(e.y), n = Math.ceil(r);
        for (let y = cy - n; y <= cy + n; y++) for (let x = cx - n; x <= cx + n; x++) {
            if (this.world.get(x, y) === id && Math.hypot(x + 0.5 - e.x, y + 0.5 - e.y) <= r) return { x, y };
        }
        return null;
    }

    solidFor(e, cx, cy) {
        if (!(cx >= 0 && cy >= 0 && cx < W && cy < H)) return true;
        const id = this.world.cells[cy * W + cx];
        if (id === AIR) return false; // nearly always
        if (e.kind === "shot") return !!BLOCKS[id].solid && !BLOCKS[id].low;
        if (id === B.DOOR && e.kind === "player") return false;
        return !!BLOCKS[id].solid;
    }

    /** First solid cell under the entity's feet box at (x, y), or null. */
    hit(e, x, y) {
        // Only the feet meet walls: big bodies still fit a one-block gap.
        const r = Math.min(e.rad, 0.42);
        for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
            if (this.solidFor(e, cx, cy)) return { x: cx, y: cy };
        }
        return null;
    }

    freeSpot(x, y, e = { rad: 0.3 }, maxR = 40) {
        const cx = clamp(Math.floor(x), 0, W - 1), cy = clamp(Math.floor(y), 0, H - 1);
        for (let r = 0; r <= maxR; r++) {
            let best = null, bd = Infinity;
            for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
                if (Math.max(Math.abs(i), Math.abs(j)) !== r || this.solidFor(e, cx + i, cy + j)) continue;
                const id = this.world.get(cx + i, cy + j);
                if (id === B.LAVA || id === B.SPIKES) continue;
                const d = Math.hypot(cx + i + 0.5 - x, cy + j + 0.5 - y);
                if (d < bd) { bd = d; best = { x: cx + i + 0.5, y: cy + j + 0.5 }; }
            }
            if (best) return best;
        }
        return null;
    }

    homeSpot() {
        const b = this.heroSpot ?? { x: W / 2, y: H / 2 };
        return this.freeSpot(b.x, b.y + 1) ?? { x: b.x, y: b.y };
    }

    // ── Player building ───────────────────────────────────────────────

    /** Why a block cannot go here, or null when it can. The world only changes while building. */
    placeProblem(cx, cy, id) {
        if (this.mode !== "build") return "playing";
        if (UNIT[id]) return this.unitProblem(cx, cy, id);
        const { world } = this;
        if (!world.inside(cx, cy) || !isBlock(id)) return "outside";
        if (world.get(cx, cy) === id) return canStack(id) && world.height(cx, cy) < STACK_MAX ? null : "same"; // the same wall block again: one higher
        return null;
    }

    /** Why a creature cannot be placed here, or null. Only while building. */
    unitProblem(cx, cy, id) {
        const { world } = this;
        if (this.mode !== "build" || !world.inside(cx, cy) || !UNIT[id]) return "outside";
        if (world.unitAt(cx, cy)?.id === id) return "same";
        if (BLOCKS[Math.max(0, world.get(cx, cy))].solid) return "occupied";
        if (!fitsHabitat(UNIT[id], world.get(cx, cy))) return "habitat";
        return null;
    }

    placeUnit(cx, cy, id) {
        if (this.unitProblem(cx, cy, id) || !this.world.setUnit(cx, cy, id)) return false;
        if (UNIT[id].aquatic) { // sea giants bring their own pond
            for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
                const here = this.world.get(x, y);
                if (here >= 0 && Math.hypot(x - cx, y - cy) < 2.3 && !BLOCKS[here].solid && !this.world.unitAt(x, y)) this.world.set(x, y, B.WATER);
            }
            this.world.set(cx, cy, B.WATER);
        }
        this.emit("place", { x: cx + 0.5, y: cy + 0.5, id: B.PLANKS });
        return true;
    }

    place(cx, cy, id) {
        if (UNIT[id]) return this.placeUnit(cx, cy, id);
        if (this.placeProblem(cx, cy, id)) return false;
        if (this.world.get(cx, cy) === id) { // building up
            this.world.raise(cx, cy);
            this.emit("place", { x: cx + 0.5, y: cy + 0.5, id });
            return true;
        }
        const u = this.world.unitAt(cx, cy);
        if (u && !fitsHabitat(UNIT[u.id], id)) this.world.removeUnit(cx, cy); // a wall on it, or a cow in new water
        if (onePerMap(id)) this.world.cells.forEach((k, i) => { if (k === id) this.world.set(i % W, Math.floor(i / W), AIR); }); // one mixer, one black hole, one potion portal
        this.world.set(cx, cy, id);
        this.fuses.delete(cy * W + cx);
        this.emit(id === AIR ? "dig" : "place", { x: cx + 0.5, y: cy + 0.5, id });
        return true;
    }

    remove(cx, cy) {
        if (this.mode !== "build") return false;
        if (this.world.removeUnit(cx, cy)) { this.emit("dig", { x: cx + 0.5, y: cy + 0.5, id: AIR }); return true; }
        if (this.world.lower(cx, cy)) { this.emit("dig", { x: cx + 0.5, y: cy + 0.5, id: AIR }); return true; } // a tall wall: the top block goes
        return this.world.get(cx, cy) > AIR && this.place(cx, cy, AIR);
    }

    // ── Tools in a game ───────────────────────────────────────────────

    /** The eraser in a game: a creature or zombie whose picture is under (x, y), or else the block there, goes in a puff. Never the hero. */
    eraseAt(x, y, height) {
        const e = this.grabAt(x, y, height);
        if (e && !e.held) {
            e.gone = true; e.dead = true;
            this.emit("dig", { x: e.x, y: e.y, id: AIR });
            return true;
        }
        const cx = Math.floor(x), cy = Math.floor(y), id = this.world.get(cx, cy);
        if (id <= AIR) return false;
        if (this.world.lower(cx, cy)) { this.emit("dig", { x: cx + 0.5, y: cy + 0.5, id: AIR }); return true; } // the top block of a tall wall
        this.world.set(cx, cy, AIR);
        this.world.damage[cy * W + cx] = 0;
        this.fuses.delete(cy * W + cx);
        this.findMachines(); // whoever was inside comes back out
        this.emit("dig", { x: cx + 0.5, y: cy + 0.5, id: AIR });
        return true;
    }

    /** Put the black hole (or the potion portal) on an empty cell in a game; the one already there moves. */
    moveTool(cx, cy, id = B.BLACK_HOLE) {
        if (!this.world.inside(cx, cy) || this.world.get(cx, cy) !== AIR) return false;
        const old = this.world.cells.indexOf(id);
        if (old >= 0) this.world.set(old % W, Math.floor(old / W), AIR);
        if (this.putBlock(cx, cy, id)) return true;
        if (old >= 0) this.world.set(old % W, Math.floor(old / W), id);
        return false;
    }

    // ── The grabbing hand ─────────────────────────────────────────────
    // While playing, a creature or zombie can be picked up and carried. It
    // does nothing while it is held, and nothing can hit it.

    /**
     * The creature or zombie whose picture is under (x, y) in tiles, or null.
     * `height(e)` is how tall it is drawn, in tiles, so big ones can be caught
     * by the head. Where pictures overlap, the one whose middle is nearest wins.
     */
    /** Can the hand pick this one up? */
    canGrab(e) { return !!e && !e.gone && !e.buried && e.type !== "hero" && !e.ridden && !e.dead; }

    grabAt(x, y, height = () => 1.6) {
        let best = null, bd = Infinity;
        for (const e of [...this.zombies, ...this.creatures]) {
            if (!this.canGrab(e)) continue;
            const h = Math.max(0.8, height(e)), feet = e.y - (e.z ?? 0), half = Math.max(0.75, e.rad + 0.55, h * 0.35); // a little room to spare
            if (Math.abs(x - e.x) > half || y < feet - h - 0.4 || y > feet + 0.6) continue;
            const d = Math.hypot(e.x - x, feet - h / 2 - y);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }

    /** The hand picks up a block: it leaves its cell until it is put down. */
    liftBlock(cx, cy) {
        const id = this.world.get(cx, cy);
        if (id <= AIR) return null;
        if (this.world.lower(cx, cy)) { this.emit("grab", { x: cx + 0.5, y: cy + 0.5 }); return id; } // the top block of a tall wall comes off
        if (isMixer(id) || id === B.POTION) this.lifted = id; // keep what is inside while it is carried
        this.world.set(cx, cy, AIR);
        this.world.damage[cy * W + cx] = 0;
        this.emit("grab", { x: cx + 0.5, y: cy + 0.5 });
        return id;
    }

    /**
     * Where a carried block would land on this cell: 0 on the ground, 1 or more
     * on top of a wall of the same block, or -1 if it cannot go there.
     */
    landLevel(cx, cy, id) {
        const { world } = this, here = world.get(cx, cy);
        if (here === id && canStack(id)) return world.height(cx, cy) < STACK_MAX ? world.height(cx, cy) : -1;
        if (here !== AIR) return -1;
        const inCell = e => !e.gone && Math.floor(e.x) === cx && Math.floor(e.y) === cy;
        if (BLOCKS[id].solid && (world.unitAt(cx, cy) || [this.player, ...this.zombies, ...this.creatures].some(e => !e.dead && !e.held && inCell(e)))) return -1;
        return 0;
    }

    /** Put a carried block down on an empty cell, or on top of a wall of the same block. A solid one does not go on top of someone. */
    putBlock(cx, cy, id) {
        const { world } = this, level = this.landLevel(cx, cy, id);
        if (level < 0) return false;
        if (level > 0) { world.raise(cx, cy); this.emit("place", { x: cx + 0.5, y: cy + 0.5, id }); return true; }
        world.set(cx, cy, id);
        if (this.lifted === id) this.lifted = null;
        if (onePerMap(id)) this.findMachines();
        this.emit("place", { x: cx + 0.5, y: cy + 0.5, id });
        return true;
    }

    grab(e) {
        if (!e || e.held) return false;
        e.held = { x: e.x, y: e.y }; // where it came from
        e.vx = e.vy = 0;
        e.z = 0.8;
        this.emit("grab", { x: e.x, y: e.y });
        return true;
    }

    holdAt(e, x, y) {
        if (!e?.held) return;
        e.x = clamp(x, 0.5, W - 0.5); e.y = clamp(y, 0.5, H - 0.5);
        e.vx = e.vy = 0;
    }

    /** Let go at (x, y). A fish goes back where it was if dropped on land. */
    drop(e, x, y) {
        if (!e?.held) return null;
        if (this.recycle(e, x, y)) return "recycled";
        const brewed = this.feedPotion(e, x, y);
        if (brewed === "in" || (!brewed && this.feed(e, x, y))) return "fed";
        const from = e.held, d = UNIT[e.type];
        if (brewed === "no") { // not in the recipe: back where it was
            Object.assign(e, from, { held: null, z: 0, vx: 0, vy: 0 });
            return "potion";
        }
        const cell = this.world.get(Math.floor(x), Math.floor(y));
        let problem = d?.habitat && !fitsHabitat(d, cell) ? "habitat" : null;
        const spot = problem ? null : this.freeSpot(x, y, e, 3);
        if (!spot) problem ??= "occupied";
        Object.assign(e, spot ?? from, { held: null, z: 0, vx: 0, vy: 0 });
        this.emit("place", { x: e.x, y: e.y, id: B.PLANKS });
        return problem;
    }

    // ── The Monster Mixer ─────────────────────────────────────────────
    // Creatures and blocks dropped into it fill its funnels. When it is full it
    // says a two-letter sound and offers five coins; the right coin makes it mix
    // them into one big monster, mostly a friend, sometimes evil. A wrong coin
    // sets off a red alarm; then the coins come back shuffled. After a second
    // wrong coin the machine spits out everything that went in: start over.

    /** Keep `this.mixer` in step with the map: one mixer at most. */
    findMixer() {
        const i = this.world.cells.findIndex(isMixer), m = this.mixer;
        if (i < 0 && isMixer(this.lifted)) return; // carried by the hand: everyone stays inside
        const need = i < 0 ? 0 : BLOCKS[this.world.cells[i]].mixer;
        if (m && m.need === need && i >= 0) { Object.assign(m, { cell: i, x: i % W + 0.5, y: Math.floor(i / W) + 0.5 }); return; } // the same machine, maybe moved
        if (m) { m.mixT = m.alarmT = 0; while (m.slots.length) this.unfeed(0); } // broken or replaced: everyone comes back out
        this.mixer = i < 0 ? null : { cell: i, x: i % W + 0.5, y: Math.floor(i / W) + 0.5, need, slots: [], sound: null, coins: [], mixT: 0 };
    }

    /** Is there room in the mixer, and is (x, y) on it? */
    canFeed(x, y) {
        const m = this.mixer;
        if (!m || m.sound || m.mixT > 0 || m.alarmT > 0 || m.slots.length >= m.need) return false;
        return Math.abs(x - m.x) <= 1.9 && y >= m.y - 4.6 && y <= m.y + 1.2; // anywhere on the machine, three tiles tall
    }

    /** Put a held creature into the mixer, if it was let go close to it and there is room. */
    feed(e, x, y) {
        if (e.type === "mutant" || e.type === "legend" || !this.canFeed(x, y)) return false;
        const from = { x: e.x, y: e.y };
        Object.assign(e, { held: null, gone: true, z: 0, vx: 0, vy: 0 });
        this.addSlot(e, from);
        return true;
    }

    /** Put a carried block into the mixer: a tree, a wall, TNT, anything but a mixer. */
    /** A treasure from the collection, dragged onto the mixer: in it goes, and a legend will come out. */
    feedTreasure(type, x, y) {
        if (!(this.found[type] > 0) || !TREASURE[type] || !this.canFeed(x, y)) return false;
        this.found[type]--;
        this.addSlot({ kind: "treasure", type, team: "good" }, { x, y });
        return true;
    }

    feedBlock(id, x, y, from = { x, y }) {
        if (!(id > AIR) || !BLOCKS[id] || onePerMap(id) || !this.canFeed(x, y)) return false; // not the mixer itself, not the black hole
        this.addSlot({ kind: "block", type: id, team: "good" }, from);
        return true;
    }

    addSlot(e, from) {
        const m = this.mixer;
        m.slots.push(e);
        const n = m.slots.length - 1, w = m.need === 2 ? 16 : 12, gap = (40 - m.need * w) / (m.need + 1); // the funnel's middle, as art.js draws it
        this.emit("feed", { x: m.x - 1.5 + (4 + gap + n * (w + gap) + w / 2) / 16, y: m.y + 0.5 - 68 / 16 + 0.4, from, kind: e.kind, type: e.type, team: e.team });
        if (m.slots.length === m.need) {
            m.sound = randomSound(this.rng, { two: this.cfg.twoLetterSounds, four: this.cfg.fourLetterWords }, this.deck);
            m.coins = makeCoins(m.sound, this.rng, 5, this.deck);
            this.emit("mixer-sound", { letters: m.sound });
        }
    }

    /** Give back what is in funnel `i`, next to the machine. */
    unfeed(i) {
        const m = this.mixer, e = m?.slots[i];
        if (!e || m.mixT > 0 || m.alarmT > 0) return null; // not while it mixes or rings
        m.slots.splice(i, 1);
        m.sound = null; m.coins = []; m.wrong = 0;
        return this.putBack(e, m);
    }

    /** Something comes back out of a machine, next to it. */
    putBack(e, m) {
        if (e.kind === "treasure") { this.found[e.type] = (this.found[e.type] ?? 0) + 1; this.emit("treasure-back", { type: e.type }); return e; } // back into the collection
        if (e.kind === "block") { // the nearest free cell in front of the machine
            const cx = Math.floor(m.x), cy = Math.floor(m.y) + 1;
            for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) === r && this.putBlock(cx + dx, cy + dy, e.type)) return e;
            }
            return e; // no room anywhere: it is lost
        }
        const spot = this.freeSpot(m.x, m.y + 1, e, 6) ?? { x: m.x, y: m.y + 1 };
        Object.assign(e, spot, { gone: false, held: null, z: 0 });
        (e.kind === "zombie" ? this.zombies : this.creatures).push(e);
        this.emit("place", { x: e.x, y: e.y, id: B.PLANKS });
        return e;
    }

    /** A coin dropped into the mixer: "right" starts it, "wrong" takes that coin away. */
    payCoin(letters) {
        const m = this.mixer;
        if (!m?.sound || m.mixT > 0 || m.alarmT > 0 || !m.coins.includes(letters)) return null;
        if (letters !== m.sound) { // a red alarm; then the coins come back shuffled, or after the second time everything is spat out
            m.wrong = (m.wrong ?? 0) + 1;
            m.alarmT = ALARM_TIME;
            this.emit("coin-wrong", { letters, x: m.x, y: m.y, wrong: m.wrong });
            return "wrong";
        }
        m.coins = []; m.wrong = 0;
        m.mixT = MIX_TIME;
        this.emit("mixer-go", { x: m.x, y: m.y });
        return "right";
    }

    /** The alarm is over: shuffle the coins and ask again, or spit everything out. */
    alarmOver() {
        const m = this.mixer;
        if (m.wrong >= WRONG_LIMIT) { this.spitOut(); return; }
        for (let i = m.coins.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [m.coins[i], m.coins[j]] = [m.coins[j], m.coins[i]]; }
        this.emit("mixer-sound", { letters: m.sound, again: true });
    }

    // ── The Black Hole ─────────────────────────────────────────────────
    // One per map. In a game it pulls in creatures and zombies that come too
    // close (harder the closer they are) and swallows them; the hero is pulled
    // too, but only spun and thrown back out. Monsters and blocks dropped on it
    // with the hand are recycled. What goes in comes out as bones, or now and
    // then as some other block, flying out to land nearby.

    /** Where the black hole is, in tiles, or null. */
    hole() {
        const i = this.world.cells.indexOf(B.BLACK_HOLE);
        return i < 0 ? null : { x: i % W + 0.5, y: Math.floor(i / W) + 0.5 };
    }

    stepHole(dt) {
        const h = this.hole();
        if (!h) { this.chewing = []; return; }
        const p = this.player, body = p.riding ?? p; // a monster with a rider is thrown out like the hero
        for (const e of [...this.creatures, ...this.zombies]) {
            if (e.gone || e.held || e.buried || e === p.riding) continue;
            const d = dist(e, h);
            if (d > HOLE_REACH + (e.rad ?? 0.4)) continue;
            if (d < 0.45 + (e.rad ?? 0.4) * 0.3) { this.swallow(e, h); continue; }
            this.pullTo(e, h, d, 2 + 6 * Math.max(0, 1 - d / HOLE_REACH) ** 1.2, dt); // a small field, but strong: nothing walks out of it
        }
        if (!p.dead && !p.held && !p.climb) {
            const d = dist(body, h);
            if (d < 0.5 && !(p.spunT > 0)) { // too close: spun round and thrown out, but never eaten
                const a = this.rng() * Math.PI * 2;
                p.spunT = 1.2;
                this.launch(body, Math.cos(a) * 9, Math.sin(a) * 9, 7);
                this.emit("hole-throw", { x: h.x, y: h.y });
            } else if (d < HOLE_REACH && !(p.spunT > 0)) this.pullTo(body, h, d, 0.8 + 2.6 * Math.max(0, 1 - d / HOLE_REACH) ** 1.4, dt);
            if (p.spunT > 0) p.spunT -= dt;
        }
        if ((this.tugT = (this.tugT ?? 0) - dt) <= 0) { this.tugT = HOLE_TUG; this.tugBlock(h); }
        for (const k of this.pickups) if (k.type !== "treasure" && k.t > 0 && dist(k, h) < HOLE_REACH) { // hearts, apples, shields: in they go
            const d = dist(k, h);
            if (d < 0.5) { k.t = 0; this.chewing.push({ t: HOLE_CHEW, what: "object" }); this.emit("swallow", { x: k.x, y: k.y, hx: h.x, hy: h.y, kind: "pickup", type: k.type, size: 0.6 }); }
            else { const s = Math.min(1, (0.8 + 4 * Math.max(0, 1 - d / HOLE_REACH)) * dt / d); k.x += (h.x - k.x) * s; k.y += (h.y - k.y) * s; }
        }
        for (const k of this.chewing) if ((k.t -= dt) <= 0) this.spitLoot(h, k.what);
        this.chewing = this.chewing.filter(k => k.t > 0);
    }

    /** Tear the nearest block inside the field out of the ground and into the hole (not obsidian, not the machines). */
    tugBlock(h) {
        const hx = Math.floor(h.x), hy = Math.floor(h.y), r = Math.ceil(HOLE_REACH);
        let best = null, bd = HOLE_REACH;
        for (let y = hy - r; y <= hy + r; y++) for (let x = hx - r; x <= hx + r; x++) {
            const id = this.world.get(x, y);
            if (id <= AIR || onePerMap(id) || BLOCKS[id].unbreakable || this.fading.some(f => f.x === x && f.y === y)) continue;
            const d = Math.hypot(x + 0.5 - h.x, (y + 0.5 - h.y) / 0.75);
            if (d < bd) { bd = d; best = { x, y, id }; }
        }
        if (!best) return false;
        this.world.set(best.x, best.y, AIR);
        this.world.damage[best.y * W + best.x] = 0;
        this.chewing.push({ t: HOLE_CHEW + this.rng() * 0.4, what: "object" });
        this.emit("swallow", { x: best.x + 0.5, y: best.y + 0.5, hx: h.x, hy: h.y, kind: "block", type: best.id, size: 1 });
        return true;
    }

    /** A cell outside the black hole's field for something it throws out to land on. */
    outsideField(h) {
        for (let n = 0; n < 12; n++) {
            const a = this.rng() * Math.PI * 2, d = HOLE_REACH + 1 + this.rng() * 2.5;
            const to = this.landingCell(Math.floor(h.x + Math.cos(a) * d), Math.floor(h.y + Math.sin(a) * d * 0.8), h);
            if (to) return to;
        }
        return null;
    }

    /** Slide e toward the hole, round in a spiral, without going through walls. */
    pullTo(e, h, d, speed, dt) {
        if (!Number.isFinite(speed) || !Number.isFinite(e.x + e.y)) return; // never move anything to "not a number"
        const ux = (h.x - e.x) / (d || 1), uy = (h.y - e.y) / (d || 1), swirl = 0.55;
        const nx = e.x + (ux - uy * swirl) * speed * dt, ny = e.y + (uy + ux * swirl) * speed * dt;
        if (!this.hit(e, nx, e.y)) e.x = nx;
        if (!this.hit(e, e.x, ny)) e.y = ny;
    }

    /** Gone into the hole. */
    swallow(e, h = this.hole()) {
        Object.assign(e, { gone: true, held: null });
        this.chewing.push({ t: HOLE_CHEW + this.rng() * 0.5, what: e.type === "mutant" || e.type === "legend" ? "mutant" : "alive" });
        this.emit("swallow", { x: e.x, y: e.y, hx: h.x, hy: h.y, kind: e.kind, type: e.type, team: e.team, size: e.size ?? 1, who: e });
    }

    /** A held creature let go on the black hole: recycled. */
    recycle(e, x, y) {
        const h = this.hole();
        if (!h || Math.abs(x - h.x) > 1.3 || y < h.y - 1 || y > h.y + 1.9) return false; // its feet hang below the hand
        this.swallow(e, h);
        return true;
    }

    /** A carried block let go on the black hole: recycled too. */
    recycleBlock(id, x, y, from = { x, y }) {
        const h = this.hole();
        if (!h || id <= AIR || onePerMap(id) || Math.hypot(x - h.x, y - h.y) > 1.3) return false;
        this.chewing.push({ t: HOLE_CHEW, what: "object" });
        this.emit("swallow", { x: from.x, y: from.y, hx: h.x, hy: h.y, kind: "block", type: id, size: 1 });
        return true;
    }

    /**
     * Out comes what the swallowed thing turns into. Something alive comes out
     * as two or three bones; an object (a block, a heart) as another object,
     * never bones. Now and then a treasure instead: mostly from mixed monsters.
     */
    spitLoot(h, what = "alive") {
        if (this.rng() < (TREASURE_CHANCE[what] ?? 0)) { this.tossTreasure(h, this.choose(TREASURES).type); this.emit("hole-burp", { x: h.x, y: h.y }); return; }
        const loot = what === "object"
            ? [this.choose(PALETTE.filter(id => id !== B.PORTAL && id !== B.BONES))]
            : Array.from({ length: 2 + Math.floor(this.rng() * 2) }, () => B.BONES);
        for (const id of loot) { // thrown out past the edge of the field, so it is not pulled straight back in
            const to = this.outsideField(h);
            if (!to) continue;
            this.landing.push({ id, x: to.x, y: to.y, t: HOLE_FLIGHT, fade: id === B.BONES, away: h }); // bones crumble away soon after
            this.emit("toss", { x: h.x, y: h.y, to: { x: to.x + 0.5, y: to.y + 0.5 }, kind: "block", type: id, hole: true, dur: HOLE_FLIGHT });
        }
        this.emit("hole-burp", { x: h.x, y: h.y });
    }

    /** A treasure flies out of the hole and lies sparkling where it lands, until it is collected. */
    tossTreasure(h, type) {
        const cell = this.outsideField(h) ?? { x: Math.floor(h.x), y: Math.floor(h.y) + 6 };
        const to = { x: clamp(cell.x + 0.5, 0.5, W - 0.5), y: clamp(cell.y + 0.5, 0.5, H - 0.5) };
        this.landing.push({ treasure: type, x: to.x, y: to.y, t: HOLE_FLIGHT });
        this.emit("toss", { x: h.x, y: h.y, to, kind: "treasure", type, hole: true, dur: HOLE_FLIGHT });
    }

    /** Take a treasure: into the collection. */
    collect(k) {
        if (k.type !== "treasure" || k.t <= 0) return false;
        k.t = 0;
        this.found[k.kind] = (this.found[k.kind] ?? 0) + 1;
        this.emit("treasure", { x: k.x, y: k.y, type: k.kind });
        return true;
    }

    /** The hand clicks a treasure lying at (x, y). */
    collectAt(x, y) {
        const k = this.pickups.find(k => k.type === "treasure" && k.t > 0 && Math.abs(k.x - x) < 0.8 && y > k.y - 1.3 && y < k.y + 0.6);
        return k ? this.collect(k) : false;
    }

    /** Everything that went in flies back out of the chute, in an arc; the child starts over. */
    spitOut() {
        const m = this.mixer, out = m.slots;
        m.slots = []; m.sound = null; m.coins = []; m.wrong = 0; m.openT = 0.9;
        this.tossOut(out, m);
    }

    /** Throw all of these out of a machine, in arcs. */
    tossOut(out, m) {
        const chute = { x: m.x, y: m.y + 0.6 };
        out.forEach((e, i) => {
            const side = out.length === 1 ? (this.rng() < 0.5 ? -1 : 1) : i % 2 ? 1 : -1, ang = side * (0.5 + this.rng() * 0.6);
            if (e.kind === "treasure") { // it flies out and lies sparkling, to be picked up again
                const to = this.landingCell(Math.round(m.x - 0.5 + Math.sin(ang) * 3), Math.round(m.y + 1 + Math.cos(ang) * 2)) ?? { x: Math.floor(m.x), y: Math.floor(m.y) + 2 };
                this.landing.push({ treasure: e.type, x: to.x + 0.5, y: to.y + 0.5, t: 0.6 });
                this.emit("toss", { x: chute.x, y: chute.y, to: { x: to.x + 0.5, y: to.y + 0.5 }, kind: "treasure", type: e.type });
                return;
            }
            if (e.kind === "block") { // it lands a few cells away, a moment later
                const to = this.landingCell(Math.round(m.x - 0.5 + Math.sin(ang) * 3), Math.round(m.y + 1 + Math.cos(ang) * 2));
                if (!to) return;
                this.landing.push({ id: e.type, x: to.x, y: to.y, t: 0.6 });
                this.emit("toss", { x: chute.x, y: chute.y, to: { x: to.x + 0.5, y: to.y + 0.5 }, kind: "block", type: e.type, team: e.team });
                return;
            }
            Object.assign(e, chute, { gone: false, held: null, z: 0.01 });
            this.launch(e, Math.sin(ang) * 6, Math.cos(ang) * 3 + 2, 8); // a high arc out of the jaw
            (e.kind === "zombie" ? this.zombies : this.creatures).push(e);
            this.emit("toss", { x: chute.x, y: chute.y, kind: e.kind, type: e.type, team: e.team });
        });
    }

    /** A free cell near (cx, cy) for a block to land on, nearest first; outside the black hole's field if `away` is given. */
    landingCell(cx, cy, away = null) {
        const taken = new Set(this.landing.map(l => l.y * W + l.x));
        for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const x = cx + dx, y = cy + dy;
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !this.world.inside(x, y) || this.world.get(x, y) !== AIR || taken.has(y * W + x)) continue;
            if (this.world.unitAt(x, y) || isMixer(this.world.get(x, y))) continue;
            if (away && Math.hypot(x + 0.5 - away.x, (y + 0.5 - away.y) / 0.75) < HOLE_REACH + 0.6) continue;
            return { x, y };
        }
        return null;
    }

    /** Out of the chute comes one big monster made of the parts that went in. */
    /** A treasure was in the mixer: out comes the legend that treasure belongs to, always a friend. */
    spawnLegend(treasure) {
        const m = this.mixer, L = legendFor(treasure);
        const spot = this.freeSpot(m.x, m.y + 1.4, { rad: 0.7 }, 6) ?? { x: m.x, y: m.y + 1.4 };
        const [c] = spawnCreature(this, "legend", spot, { team: "good" });
        Object.assign(c, { legend: L.id, name: L.name, hp: L.hp, maxHp: L.hp, dmg: L.dmg, mSpeed: L.speed, flies: !!L.flies, born: 0.9 });
        c.weapon = { ...L.weapon };
        c.weaponName = weaponName(c.weapon);
        m.slots = []; m.sound = null; m.coins = []; m.mixT = 0; m.openT = 0.9;
        this.emit("mutant", { x: c.x, y: c.y, name: L.name, team: "good", legend: true });
        return c;
    }

    spawnMutant() {
        const gem = this.mixer.slots.find(e => e.kind === "treasure");
        if (gem) return this.spawnLegend(gem.type);
        const m = this.mixer, parts = m.slots.map(e => ({ kind: e.kind, type: e.type, team: e.team }));
        const spot = this.freeSpot(m.x, m.y + 1.2, { rad: 0.45 }, 6) ?? { x: m.x, y: m.y + 1 };
        const evil = this.rng() < EVIL_CHANCE;
        const [c] = spawnCreature(this, "mutant", spot, { team: evil ? "bad" : "good" });
        const dna = makeDna(parts, evil, this.rng), rng = dna ? dnaRng(dna) : this.rng; // it all grows from one number, which its potion recipe spells out
        Object.assign(c, mutantStats(parts, rng, { evil }), { born: 0.9, dna });
        c.weapon = makeWeapon(rng, c.look);
        c.weaponName = weaponName(c.weapon);
        if (evil) c.name = `Evil ${c.name}`;
        this.crown(c);
        if (c.rad > 0.45) Object.assign(c, this.freeSpot(c.x, c.y, c, 6) ?? {}); // a giant needs room
        m.slots = []; m.sound = null; m.coins = []; m.mixT = 0; m.openT = 0.9;
        this.emit("mutant", { x: c.x, y: c.y, name: c.name, team: c.team });
        return c;
    }

    /** One in twenty mixed monsters is super legendary: twice as tough, and it hits harder. Gold stars go round it. */
    crown(c) {
        c.rare = isSuper(c);
        if (c.rare) { c.hp = c.maxHp = c.hp * 2; c.dmg = Math.round(c.dmg * 1.5); }
    }

    // ── The Potion Portal ─────────────────────────────────────────────
    // A glass jar that brings a mixed monster back. Its recipe is in the
    // Monster Book: 3 to 5 ingredients, dropped in one by one, in order. What
    // does not come next in any recipe is pushed back out. After the last one
    // it boils and says a word; written right, out comes that very monster. If
    // the player leaves the spell box for SPELL_WAIT seconds it throws everything out again.

    /** Keep the machines in step with the map. */
    findMachines() { this.findMixer(); this.findPotion(); }

    findPotion() {
        const i = this.world.cells.indexOf(B.POTION), m = this.potion;
        if (i < 0 && this.lifted === B.POTION) return; // carried by the hand
        const at = { cell: i, x: i % W + 0.5, y: Math.floor(i / W) + 0.5 };
        if (m && i >= 0) { Object.assign(m, at); return; }
        this.potion = i < 0 ? null : { ...at, slots: [], keys: [], page: null, word: null, idleT: 0, brewT: 0 };
        if (m) for (const e of m.slots) this.putBack(e, m); // broken: everything comes back out
    }

    /** May something be dropped in now, and is (x, y) on the jar? It is as big as the mixer; between the two the nearer one gets it. */
    canBrew(x, y) {
        const p = this.potion, m = this.mixer;
        if (!p || p.word || p.brewT > 0) return false;
        if (Math.abs(x - p.x) > 1.9 || y < p.y - 4.6 || y > p.y + 1.2) return false;
        return !(this.canFeed(x, y) && Math.abs(x - m.x) < Math.abs(x - p.x));
    }

    /** Drop something alive into the portal: "in", "no" when no recipe goes on with it, or false when it is not over the jar. */
    feedPotion(e, x, y) {
        if (!this.canBrew(x, y)) return false;
        const from = { x: e.x, y: e.y };
        if (!this.stir(e, from)) return "no";
        Object.assign(e, { held: null, gone: true, z: 0, vx: 0, vy: 0 });
        return "in";
    }
    /** The same for a block the hand carries. */
    feedPotionBlock(id, x, y, from = { x, y }) {
        if (!(id > AIR) || !BLOCKS[id] || onePerMap(id) || !this.canBrew(x, y)) return false;
        return this.stir({ kind: "block", type: id, team: "good" }, from) ? "in" : "no";
    }

    /** The next ingredient. True if a recipe the player knows goes on with it. */
    stir(e, from) {
        const p = this.potion, key = ingredientKey(e), keys = [...p.keys, key], brews = this.brews(), fit = key && matchRecipe(keys, brews);
        if (!fit) {
            p.badT = 0.8;
            this.emit("potion-no", { x: p.x, y: p.y, known: brews.length > 0, first: !p.keys.length });
            return false;
        }
        p.slots.push(e); p.keys = keys;
        this.emit("feed", { x: p.x, y: p.y - 2.6, from, kind: e.kind, type: e.type, team: e.team, who: e });
        this.emit("potion-add", { x: p.x, y: p.y, n: keys.length });
        if (fit !== "part") {
            p.page = fit;
            p.word = this.spellDeck.next(this.rng, soundPool({ four: true }));
            p.idleT = SPELL_WAIT;
            this.emit("potion-ready", { x: p.x, y: p.y, word: p.word });
        }
        return true;
    }

    /** Take the last ingredient back out. */
    unstir() {
        const p = this.potion;
        if (!p?.slots.length || p.word) return null;
        p.keys = p.keys.slice(0, -1);
        return this.putBack(p.slots.pop(), p);
    }

    /** The player is at the spell box, or listens to the word again: the wait starts over. */
    keepWarm() { if (this.potion?.word) this.potion.idleT = SPELL_WAIT; }

    /** The word is written. Only the right one does something. */
    castSpell(text) {
        const p = this.potion;
        if (!p?.word || !spellRight(text, p.word)) return false;
        p.word = null;
        p.brewT = BREW_TIME;
        this.emit("potion-cast", { x: p.x, y: p.y });
        return true;
    }

    stepPotion(dt) {
        const p = this.potion;
        if (!p) return;
        if (p.badT > 0) p.badT -= dt;
        if (p.word && (p.idleT -= dt) <= 0) {
            const out = p.slots;
            Object.assign(p, { slots: [], keys: [], page: null, word: null });
            this.tossOut(out, p);
            this.emit("potion-cold", { x: p.x, y: p.y });
        }
        if (p.brewT > 0 && (p.brewT -= dt) <= 0) {
            const { page } = p;
            Object.assign(p, { slots: [], keys: [], page: null });
            this.revive(page, p);
        }
    }

    /** The very monster of a page in the book, alive next to the portal `m`. */
    revive(page, m) {
        const look = JSON.parse(JSON.stringify(page.look));
        const parts = (page.parts ?? []).filter(p => p.kind === "block" ? BLOCKS[p.type] : p.kind === "zombie" ? ZOMBIES[p.type] : CREATURES[p.type]);
        const stats = bodyStats(parts.length ? parts : [{ kind: "creature", type: "cow" }], look);
        const [c] = spawnCreature(this, "mutant", this.freeSpot(m.x, m.y + 1.2, { rad: 0.45 }, 6) ?? { x: m.x, y: m.y + 1 }, { team: page.team });
        Object.assign(c, stats, { name: page.name, size: page.size, dna: page.dna ?? null, born: 0.9 });
        c.weapon = allWeapons().find(w => weaponName(w) === page.weapon) ?? makeWeapon(makeRng(look.seed), look);
        c.weaponName = weaponName(c.weapon);
        this.crown(c);
        if (c.rad > 0.45) Object.assign(c, this.freeSpot(c.x, c.y, c, 6) ?? {}); // a giant needs room
        this.emit("mutant", { x: c.x, y: c.y, name: c.name, team: c.team, brewed: true });
        return c;
    }

    /** The first cell in front of the player that the player does not touch. */
    frontCell() {
        const p = this.player, ahead = (v, d) => { const s = Math.sign(Math.round(d)); return Math.floor(v + s * p.rad) + s; };
        return { x: ahead(p.x, p.aim.x), y: ahead(p.y, p.aim.y) };
    }

    /** Full strength of a block with the current settings. */
    strength(id) { return BLOCKS[id].hp * this.cfg.bStrength; }

    // ── Blocks taking damage ──────────────────────────────────────────

    damageBlock(cx, cy, amount) {
        const { world } = this;
        const id = world.get(cx, cy);
        if (id <= AIR || BLOCKS[id].unbreakable) return false; // obsidian: no monster, bomb or storm breaks it
        const d = BLOCKS[id], i = cy * W + cx;
        if (id === B.TNT) { if (!this.fuses.has(i)) this.fuses.set(i, 0.6); return false; }
        if (!d.hp || amount <= 0) return false;
        world.damage[i] += amount;
        this.emit("chip", { x: cx + 0.5, y: cy + 0.5, id });
        if (world.damage[i] < this.strength(id)) return false;
        this.breakBlock(cx, cy);
        return true;
    }

    breakBlock(cx, cy) {
        const id = this.world.get(cx, cy);
        if (id <= AIR || BLOCKS[id].unbreakable) return;
        if (this.world.lower(cx, cy)) { this.emit("break", { x: cx + 0.5, y: cy + 0.5, id }); return; } // a tall wall loses its top block
        this.world.set(cx, cy, AIR);
        this.emit("break", { x: cx + 0.5, y: cy + 0.5, id });
    }

    explode(x, y, r, dmg, blockDmg, by = "world") {
        this.emit("boom", { x, y, r });
        for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
            const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y);
            if (d > r) continue;
            const id = this.world.get(cx, cy);
            if (blockDmg > 0 && (id === B.WEB || id === B.BUSH || id === B.TORCH || id === B.CAMPFIRE || id === B.CAKE || id === B.FLOWERS)) this.breakBlock(cx, cy);
            else this.damageBlock(cx, cy, blockDmg);
        }
        for (const e of this.bodies()) {
            const d = dist(e, { x, y });
            if (d > r + e.rad) continue;
            const k = 9 * (1 - d / (r + 1));
            this.hurt(e, dmg * (1 - 0.5 * d / (r + e.rad)), by, (e.x - x) / (d || 1) * k, (e.y - y) / (d || 1) * k);
        }
    }

    bodies() { return this.player.dead ? this.foes() : [this.player, ...this.foes()]; }

    // ── Damage ────────────────────────────────────────────────────────

    hurt(e, amount, by = "world", kx = 0, ky = 0) {
        if (e.dead || e.gone) return false;
        if (e.kind === "player" && e.riding) return e.climb ? false : this.hurt(e.riding, amount * 0.6, by, kx, ky); // the monster takes the hits for its rider
        if (e.kind === "player") {
            if (this.mode === "build" || e.safe > 0 || e.shield > 0 || this.cfg.safe) return false;
            // "How hard they hit" settings only change what reaches the player.
            const { zPower, cPower, wPower, trapsHurt } = this.cfg;
            amount *= by === "zombie" ? zPower : by === "creature" ? cPower : by === "world" ? wPower : by === "trap" ? Number(trapsHurt) : 1;
            if (amount <= 0) return false;
            e.safe = 0.45;
            e.calm = 0;
        }
        const heavy = e.type === "brute" || e.type === "strider" ? 0.3 : 1;
        e.hp -= amount;
        e.flash = 0.14;
        e.vx += kx * heavy;
        e.vy += ky * heavy;
        this.emit("hurt", { x: e.x, y: e.y, kind: e.kind, amount });
        if (e.hp <= 0) this.kill(e, by);
        else if (e.kind === "creature" && (by === "player" || by === "turret")) CREATURES[e.type].onHit?.(this, e);
        return true;
    }

    kill(e, by) {
        if (e.kind === "player") {
            e.dead = true;
            e.hp = 0;
            e.respawn = 2.5;
            if (!this.cfg.unlimitedLives) this.lives--;
            this.emit("playerDeath", { x: e.x, y: e.y });
            if (this.lives <= 0) this.lose("You ran out of lives.");
            return;
        }
        e.gone = true;
        this.emit("death", { x: e.x, y: e.y, kind: e.kind, type: e.type });
        const yours = by === "player" || by === "turret" || by === "trap";
        if (yours) {
            const pts = e.kind === "zombie" ? ZOMBIES[e.type].score : CREATURES[e.type].score;
            this.score += pts;
            this.kills++;
            this.emit("points", { x: e.x, y: e.y, pts });
        }
        if (!this.demo && this.rng() < (e.kind === "creature" ? 0.6 : yours ? 0.16 : 0.06) * this.cfg.drops) {
            const r = this.rng();
            this.pickups.push({ type: r < 0.6 ? "heart" : r < 0.82 ? "apple" : "shield", x: e.x, y: e.y, t: 18 });
        }
    }

    lose(reason) {
        if (this.state !== "playing" || this.demo) return;
        this.state = "lost";
        this.reason = reason;
        this.emit("lost", {});
    }

    // ── Main step ─────────────────────────────────────────────────────

    step(dt) {
        if (this.state !== "playing") return;
        this.time += dt;
        if (this.mode === "build") {
            if (this.unitsSeen !== this.world.unitsVersion) this.spawnUnits();
            this.stepPlayer(dt);
            return;
        }

        this.stepping = true;
        this.routesLeft = ROUTES_A_STEP; this.flowsLeft = 1; this.steps = (this.steps ?? 0) + 1;
        this.newSides();
        try { this.stepPlay(dt); } finally { this.stepping = false; }
    }

    /** Someone came, died, hid or changed sides: list both sides again when next asked. */
    newSides() { this.sides.good.fresh = this.sides.bad.fresh = false; }

    stepPlay(dt) {
        this.followSettings();
        this.stepCycle(dt);
        stepWeather(this, dt);
        this.newSides();

        this.fieldT -= dt;
        if (this.fieldT <= 0) { this.fieldT = 0.35; this.refreshFields(); }

        this.stepPlayer(dt);
        this.newSides();
        // A horde thinks in turns: half of it each step, while the other half walks on.
        const turns = this.zombies.length > HORDE;
        for (const z of this.zombies) if (!z.gone && !z.held) { if (turns && (z.id + this.steps) % 2 && z.z === 0) this.coast(z, dt); else this.stepZombie(z, dt); }
        this.separate();
        for (const c of this.creatures) if (!c.gone && !c.held && !c.ridden) stepCreature(this, c, dt);
        this.newSides();
        for (const e of [this.player, ...this.zombies, ...this.creatures]) if (e.burn > 0 || e.poison > 0 || e.chill > 0) stepStatus(this, e, dt);
        this.stepShots(dt);
        this.newSides();
        this.stepStrikes(dt);
        if (this.mode !== "build") this.stepHole(dt);
        this.stepBlocks(dt);
        this.stepPickups(dt);

        this.hazT -= dt;
        if (this.hazT <= 0) { this.hazT = 0.5; this.newSides(); for (const e of this.bodies()) this.floorHazard(e); }

        this.zombies = this.zombies.filter(z => !z.gone);
        this.creatures = this.creatures.filter(c => !c.gone);
        if (this.battle) this.judgeBattle();
    }

    judgeBattle() {
        if (this.state !== "playing") return;
        const bad = this.zombies.length + this.creatures.filter(c => c.team === "bad").length;
        const good = this.creatures.filter(c => c.team === "good").length + (this.player.absent ? 0 : 1);
        if (!bad) { // the game goes on as a normal one: days, nights and zombies, with no end
            this.battle = false;
            this.cleared = true;
            this.endless = true;
            this.spawnT = 3;
            this.creatureT = 25;
            this.score += 200;
            this.emit("won-battle", {});
            this.say("You beat every bad guy! Now zombies come at night.", "good");
        } else if (!good) this.lose("The bad guys win.");
        else if (bad <= 2 && !this.fewLeft) { this.fewLeft = true; this.say(bad === 1 ? "One bad guy left! Find the red dot on the map." : "Two bad guys left! Find the red dots on the map."); }
    }

    /** Make settings that were changed during play count for what is already here. */
    followSettings() {
        const { cfg } = this, now = {
            zHealth: cfg.zHealth, cHealth: cfg.cHealth, cStay: cfg.cStay,
            phase: this.isNight ? cfg.nightLen : this.night ? cfg.dayLen : cfg.firstDay,
        };
        const was = this.seen ?? now, half = `${this.night}${this.isNight}`;
        const grow = (list, k) => { if (k !== 1) for (const e of list) { e.hp *= k; e.maxHp *= k; } };
        grow(this.zombies, now.zHealth / was.zHealth);
        grow(this.creatures, now.cHealth / was.cHealth);
        if (now.cStay !== was.cStay) for (const c of this.creatures) c.life *= now.cStay / was.cStay;
        if (half === this.seenHalf && now.phase !== was.phase) {
            this.phaseT *= now.phase / was.phase;
            this.phaseLen = now.phase;
        }
        this.seen = now;
        this.seenHalf = half;

        for (const z of this.zombies) if (!z.placed && (!cfg.zombies || !cfg[`z_${z.type}`])) this.vanish(z);
        for (const c of this.creatures) if (!c.placed && (!cfg.creatures || !cfg[`c_${c.type}`])) this.vanish(c);
        const w = this.weather;
        if (w && (!cfg.weather || !cfg[`w_${w.type}`])) w.t = Math.min(w.t, 1);
    }

    vanish(e) {
        if (e.gone) return;
        e.gone = true;
        this.emit("vanish", { x: e.x, y: e.y, type: e.type });
    }

    refreshFields() {
        const p = this.player;
        if (!p.dead) pathField(this.world, clamp(Math.floor(p.x), 0, W - 1), clamp(Math.floor(p.y), 0, H - 1), this.fields.player);
    }

    stepCycle(dt) {
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
            this.isNight = !this.isNight;
            this.phaseLen = this.phaseT = this.isNight ? this.cfg.nightLen : this.cfg.dayLen;
            if (this.isNight) {
                this.night++;
                this.toSpawn = this.nightSize();
                this.spawnT = 1;
                this.emit("night", {});
                this.say(`Night ${this.night}. They are coming.`, "bad");
            } else {
                this.score += 100;
                this.spawnT = 6;
                this.emit("dawn", {});
                this.say(`You survived night ${this.night}.`, "good");
                if (this.night >= this.cfg.nightsToWin && !this.battle && !this.endless && !this.cfg.endless && !this.demo) { this.state = "won"; this.emit("won", {}); return; }
            }
        }

        if (this.battle) return; // only the placed creatures fight
        this.spawnT -= dt;
        if (this.spawnT <= 0 && this.cfg.zombies && this.zombies.length < this.cfg.zMax) {
            if (this.isNight && this.toSpawn > 0) {
                this.toSpawn--;
                this.spawnT = (this.cfg.nightLen * 0.75) / this.nightSize() * this.rand(0.5, 1.5);
                this.spawnZombie();
            } else if (!this.isNight && this.phaseT > 8 && this.cfg.zDay) {
                this.spawnT = this.rand(5, 8);
                this.spawnZombie(this.cfg.z_shambler ? "shambler" : undefined);
            }
        }

        this.creatureT -= dt;
        if (this.creatureT <= 0) {
            this.creatureT = this.demo ? this.rand(6, 10) : this.rand(18, 30) * Math.max(0.55, 1 - this.night * 0.06) / this.cfg.cOften;
            const type = this.cfg.creatures && this.creatures.filter(c => c.team !== "wild").length < this.cfg.cMax && pickCreatureType(this);
            if (type) spawnCreature(this, type);
        }
        this.weatherT -= dt;
        if (this.weatherT <= 0 && !this.weather) {
            const type = this.cfg.weather && pickWeatherType(this);
            if (type) startWeather(this, type);
            else this.weatherT = 2; // look again soon, in case it gets switched on
        }
    }

    /** How many zombies come tonight. */
    nightSize() { return Math.max(1, Math.round((8 + this.night * 5) * this.cfg.zCount)); }

    continueEndless() {
        if (this.state !== "won") return;
        this.endless = true;
        this.state = "playing";
    }

    // ── Moving ────────────────────────────────────────────────────────

    /** Speed factor from the ground, snow and webs. */
    footing(e) {
        if (e.z > 0.1) return 1;
        let m = this.cfg.snowSlows ? 1 - 0.35 * this.snow : 1;
        const id = this.blockAt(e);
        if (id === B.WATER && !this.frozen) m *= 0.45;
        else if (id === B.SAND) m *= 0.65;
        else if (id === B.WEB) m *= 0.2;
        else if (id === B.SPEED) m *= 1.9;
        if (e.web > 0) m *= 0.4;
        if (e.chill > 0) m *= 0.5;
        return m;
    }

    /** Steer toward the wanted velocity, then move with wall collisions. */
    /** `fly` skips what the floor does; only `noclip` (building, watching) goes through walls. */
    drive(e, wx, wy, dt, { fly = false, noclip = false } = {}) {
        const id = this.blockAt(e);
        const icy = !fly && (id === B.ICE || (id === B.WATER && this.frozen));
        const m = fly ? 1 : this.footing(e);
        const push = this.mode === "build" ? { x: 0, y: 0 } : windPush(this, e);
        const belt = !fly && e.z <= 0.1 && PUSH[id];
        if (belt) { push.x += belt[0]; push.y += belt[1]; }
        const a = Math.min(1, (e.z > 0.1 ? 1 : icy ? 2 : 13) * dt);
        e.vx += (wx * m + push.x - e.vx) * a;
        e.vy += (wy * m + push.y - e.vy) * a;
        const sp = Math.hypot(e.vx, e.vy);
        if (sp > 14) { e.vx *= 14 / sp; e.vy *= 14 / sp; }

        if (e.z > 0 || e.vz > 0) {
            e.vz -= 20 * dt;
            e.z += e.vz * dt;
            if (e.z <= 0) { e.z = 0; e.vz = 0; this.emit("land", { x: e.x, y: e.y }); }
        }
        const free = noclip;
        e.bump = null;
        if (free) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
        } else {
            if (this.hit(e, e.x, e.y)) {
                const s = this.freeSpot(e.x, e.y, e);
                if (s) { e.x = s.x; e.y = s.y; }
            }
            const hx = this.hit(e, e.x + e.vx * dt, e.y);
            if (hx) { e.bump = hx; e.vx = 0; } else e.x += e.vx * dt;
            const hy = this.hit(e, e.x, e.y + e.vy * dt);
            if (hy) { e.bump = hy; e.vy = 0; } else e.y += e.vy * dt;
            if (e.bump && this.world.get(e.bump.x, e.bump.y) === B.CACTUS && !(e.prickT > this.time)) {
                e.prickT = this.time + 0.6;
                this.hurt(e, 1.5, "trap", (e.x - e.bump.x - 0.5) * 5, (e.y - e.bump.y - 0.5) * 5);
            }
            if (id === B.SPRING && e.z === 0 && !(e.springT > this.time) && this.mode === "play") {
                e.springT = this.time + 0.8;
                const s = Math.hypot(e.vx, e.vy) || 1;
                this.launch(e, e.vx / s * 7, e.vy / s * 7, 8);
                this.emit("spring", { x: e.x, y: e.y });
            }
        }
        if (!fly && e.z === 0) this.usePortal(e);
        e.x = clamp(e.x, e.rad, W - e.rad - 0.001);
        e.y = clamp(e.y, e.rad, H - e.rad - 0.001);
        e.walk += Math.hypot(e.vx, e.vy) * dt;
        e.flash = Math.max(0, e.flash - dt);
        e.web = Math.max(0, (e.web ?? 0) - dt);
    }

    /** Step into a portal, come out of the next one. Step off to use it again. */
    usePortal(e) {
        const here = Math.floor(e.y) * W + Math.floor(e.x);
        if (this.world.cells[here] !== B.PORTAL) { e.ported = false; return; }
        if (e.ported || this.portals.length < 2) return;
        const to = this.portals[(this.portals.indexOf(here) + 1) % this.portals.length];
        if (this.world.cells[to] !== B.PORTAL) return;
        this.emit("portal", { x: e.x, y: e.y });
        e.x = to % W + 0.5;
        e.y = Math.floor(to / W) + 0.5;
        e.vx = e.vy = 0;
        e.ported = true;
        this.emit("portal", { x: e.x, y: e.y });
    }

    launch(e, vx, vy, vz) { e.vx = vx; e.vy = vy; e.vz = vz; e.z = Math.max(e.z, 0.01); }

    floorHazard(e) {
        if (e.z > 0.1 || e.buried || CREATURES[e.type]?.flier) return;
        const id = this.blockAt(e);
        if (id === B.LAVA) this.hurt(e, 4, "trap");
        else if (id === B.SPIKES) this.hurt(e, 3, "trap");
        else if (id === B.ZAP && e.kind !== "player") { this.hurt(e, 3, "trap"); this.emit("spark", { x: e.x, y: e.y }); }
    }

    // ── Player ────────────────────────────────────────────────────────

    stepPlayer(dt) {
        const p = this.player, { input, cfg } = this;
        if (cfg.hearts * 2 > p.maxHp && !p.dead) p.hp += cfg.hearts * 2 - p.maxHp; // new hearts arrive full
        p.maxHp = cfg.hearts * 2;
        p.hp = Math.min(p.hp, p.maxHp);
        if (p.absent) {
            const n = Math.hypot(input.x, input.y) || 1;
            this.drive(p, input.x / n * 9, input.y / n * 9, dt, { fly: true, noclip: true });
            return;
        }
        if (p.dead) {
            p.respawn -= dt;
            if (p.respawn > 0) return;
            const s = this.homeSpot();
            Object.assign(p, { dead: false, hp: p.maxHp, x: s.x, y: s.y, vx: 0, vy: 0, z: 0, vz: 0, safe: 3, web: 0, sanity: 1 });
            this.emit("respawn", { x: p.x, y: p.y });
        }
        for (const k of ["swordCd", "bowCd", "swing", "safe", "power", "shield", "exposed"]) p[k] = Math.max(0, p[k] - dt);
        if (p.riding && this.mode !== "build") { this.stepRide(p, dt); return; }

        const n = Math.hypot(input.x, input.y);
        const ix = n ? input.x / n : 0, iy = n ? input.y / n : 0;
        if (n) {
            p.aim = { x: ix, y: iy };
            if (p.swing <= 0.05) p.dir = Math.abs(ix) >= Math.abs(iy) ? (ix > 0 ? "right" : "left") : (iy > 0 ? "down" : "up");
        }
        const build = this.mode === "build";
        const speed = build ? 8 : PLAYER_SPEED * cfg.speed * (p.power > 0 ? 1.25 : 1);
        this.drive(p, ix * speed, iy * speed, dt, { fly: build, noclip: build });
        p.moving = n > 0;
        if (build) return;

        p.calm += dt;
        if (p.calm > 6 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 0.7 * cfg.heal);
        p.hidden = this.blockAt(p) === B.BUSH && p.exposed <= 0;
        p.sanity = Math.min(1, p.sanity + dt * 0.25);

        const cell = Math.floor(p.y) * W + Math.floor(p.x), on = p.z === 0 ? this.world.cells[cell] : AIR;
        if (on === B.CAKE && p.hp < p.maxHp) {
            this.world.set(Math.floor(p.x), Math.floor(p.y), AIR);
            p.hp = Math.min(p.maxHp, p.hp + 8);
            this.emit("pickup", { x: p.x, y: p.y, type: "cake" });
        }
        if (on === B.NOTE && p.noteCell !== cell) this.emit("note", { x: p.x, y: p.y, n: Math.floor(p.x) + Math.floor(p.y) });
        p.noteCell = cell;

        if ((cfg.autoFight && !p.hidden) || (cfg.oneButton && input.sword)) this.smartAttack(p, input.sword);
        else if (input.sword && p.swordCd <= 0) this.swingSword(p);
        if (input.bow && p.bowCd <= 0) this.shootBow(p);
    }

    // ── Riding ────────────────────────────────────────────────────────

    /** Your own mixed monster or legend near enough to climb on. */
    rideTarget() {
        const p = this.player;
        if (p.dead || p.riding || p.absent || this.mode === "build" || p.z > 0.2) return null;
        let best = null, bd = Infinity;
        for (const e of this.creatures) {
            if (e.gone || e.held || e.buried || e.born > 0 || e.team !== "good" || !e.weapon) continue;
            const d = dist(p, e) - e.rad;
            if (d < 1.5 && d < bd) { bd = d; best = e; }
        }
        return best;
    }

    /** Get inside: the hero shrinks and dives into the monster, then steers it from within (hidden). */
    mount(e = this.rideTarget()) {
        const p = this.player;
        if (!e || p.riding) return false;
        p.riding = e;
        p.climb = { t: 0, dur: 0.45, fx: p.x, fy: p.y, side: p.x < e.x ? -1 : 1 };
        p.vx = p.vy = 0; p.z = 0; p.vz = 0;
        p.dir = p.x < e.x ? "right" : "left"; p.aim = { x: p.x < e.x ? 1 : -1, y: 0 };
        e.ridden = true; e.vx = e.vy = 0; e.target = null;
        e.wcd = 0;
        this.emit("climb", { x: e.x, y: e.y, name: e.name, weapon: e.weaponName });
        return true;
    }

    /** Hop off to one side, or fall off when the monster is lost. */
    dismount(fall = false) {
        const p = this.player, e = p.riding;
        if (!e) return false;
        p.riding = null; p.climb = null; e.ridden = false;
        const side = (e.lastF ?? 1) > 0 ? -1 : 1, top = Math.min(3, ((e.top ?? 30) * 0.75) / 16);
        const land = this.freeSpot(e.x + side * (e.rad + 0.6), e.y + 0.3, p, 3) ?? { x: e.x, y: e.y };
        p.x = e.x; p.y = e.y;
        p.z = Math.max(0.3, top); p.vz = fall ? 2 : 5;
        p.vx = (land.x - e.x) * 2.2; p.vy = (land.y - e.y) * 2.2;
        p.safe = Math.max(p.safe, 1.2);
        this.emit(fall ? "rider-fall" : "dismount", { x: e.x, y: e.y });
        return true;
    }

    stepRide(p, dt) {
        const e = p.riding, { input } = this;
        if (e.gone || e.dead || e.held) { this.dismount(true); return; }
        if (p.climb) { // the climbing: the monster waits
            const c = p.climb;
            c.t += dt;
            const k = Math.min(1, c.t / c.dur);
            p.x = c.fx + (e.x - c.fx) * k; p.y = c.fy + (e.y + 0.02 - c.fy) * k;
            this.drive(e, 0, 0, dt);
            if (c.t >= c.dur) { p.climb = null; e.hop = 0.35; this.emit("mounted", { x: e.x, y: e.y, name: e.name, weapon: e.weaponName }); }
            return;
        }
        const n = Math.hypot(input.x, input.y), ix = n ? input.x / n : 0, iy = n ? input.y / n : 0;
        if (n) {
            p.aim = { x: ix, y: iy };
            p.dir = Math.abs(ix) >= Math.abs(iy) ? (ix > 0 ? "right" : "left") : (iy > 0 ? "down" : "up");
            if (Math.abs(ix) > 0.2) e.dir = ix > 0 ? "right" : "left";
        }
        // A rider makes any monster a bit quicker; fliers and giants go over walls.
        const speed = Math.max(3.4, (e.mSpeed ?? 2.2) * 1.6) * (p.power > 0 ? 1.2 : 1);
        const opts = e.flies ? { fly: true, noclip: true } : e.giant ? { noclip: true } : undefined;
        this.drive(e, ix * speed, iy * speed, dt, opts);
        if (e.giant && Math.hypot(e.vx, e.vy) > 0.3 && (e.stompT = (e.stompT ?? 0) - dt) <= 0) { e.stompT = 0.7; this.emit("stomp", { x: e.x, y: e.y }); }
        e.hop = Math.max(0, (e.hop ?? 0) - dt);
        p.x = e.x; p.y = e.y + 0.02; p.z = 0; p.vx = e.vx; p.vy = e.vy;
        p.moving = n > 0;
        p.hidden = false;
        // The fight button fires the monster's weapon.
        e.wcd = Math.max(0, (e.wcd ?? 0) - dt);
        const st = weaponStats(e.weapon, e.size), held = HOWS[e.weapon.how].held;
        let aim = p.aim, target = null, best = st.range + 1;
        for (const f of this.foes()) { // help the aim, like the bow does
            const d = dist(e, f);
            if (d >= best || d < 0.01) continue;
            if (((f.x - e.x) * aim.x + (f.y - e.y) * aim.y) / d < (held ? 0.6 : 0.75)) continue;
            best = d; target = f;
        }
        if (target && !held) aim = { x: (target.x - e.x) / best, y: (target.y - e.y) / best };
        const auto = this.cfg.autoFight && target && best < st.range;
        if ((input.sword || input.bow || auto) && e.wcd <= 0) {
            e.wcd = st.cd;
            e.firing = 0.25;
            p.swing = 0.12; p.hitAim = aim;
            fireWeapon(this, e, aim, { hits: "bad", by: "player", power: p.power > 0 ? 1.4 : 1, build: true, target });
        }
        e.firing = Math.max(0, (e.firing ?? 0) - dt);
    }

    /** Pick the weapon and the target for the player. */
    smartAttack(p, pressed) {
        let foe = null, best = 8;
        for (const e of this.foes()) {
            const d = dist(p, e) - e.rad;
            if (d < best && (d < 1.4 || !this.wallBetween({ ...p, kind: "shot" }, e))) { best = d; foe = e; }
        }
        if (!foe) { if (pressed && p.swordCd <= 0) this.swingSword(p); return; }
        const d = dist(p, foe) || 1, aim = { x: (foe.x - p.x) / d, y: (foe.y - p.y) / d };
        if (best < 1.4) { if (p.swordCd <= 0) this.swingSword(p, aim); } else if (p.bowCd <= 0) this.shootBow(p, aim);
    }

    swingSword(p, aim = p.aim) {
        p.hitAim = aim;
        p.swordCd = 0.36 / this.cfg.attackSpeed;
        p.swing = 0.18;
        p.exposed = 1.5;
        this.emit("swing", { x: p.x, y: p.y });
        const dmg = (p.power > 0 ? 10 : 5) * this.cfg.swordPower;
        for (const e of this.foes()) {
            const d = dist(p, e);
            if (d > 1.55 + e.rad) continue;
            const dot = ((e.x - p.x) * aim.x + (e.y - p.y) * aim.y) / (d || 1);
            if (d > 0.7 && dot < 0.3) continue;
            this.hurt(e, dmg, "player", (e.x - p.x) / (d || 1) * 8, (e.y - p.y) / (d || 1) * 8);
        }
        const f = this.frontCell();
        if (this.world.get(f.x, f.y) === B.TNT) this.damageBlock(f.x, f.y, 1);
    }

    shootBow(p, aim = p.aim) {
        p.bowCd = 0.45 / this.cfg.attackSpeed;
        p.exposed = 1.5;
        let { x: ax, y: ay } = aim, best = 10;
        // Help the aim: snap to the closest foe roughly in front.
        for (const e of this.foes()) {
            const d = dist(p, e);
            if (d >= best || d < 0.01) continue;
            if (((e.x - p.x) * aim.x + (e.y - p.y) * aim.y) / d < 0.8) continue;
            best = d; ax = (e.x - p.x) / d; ay = (e.y - p.y) / d;
        }
        this.shoot({ type: "arrow", team: "player", by: "player", x: p.x, y: p.y, vx: ax * 14, vy: ay * 14, dmg: (p.power > 0 ? 8 : 4) * this.cfg.bowPower, t: 1 });
        this.emit("bow", { x: p.x, y: p.y });
    }

    // ── Shots ─────────────────────────────────────────────────────────

    shoot(s) { this.shots.push({ kind: "shot", z: 0, rad: 0.1, ...s }); }

    stepShots(dt) {
        for (const s of this.shots) {
            if (s.el) { stepMagicShot(this, s, dt); continue; } // a monster's weapon
            const push = windPush(this, s);
            s.vx += push.x * dt * 2;
            s.vy += push.y * dt * 2;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.t -= dt;
            if (s.t <= 0) { s.gone = true; continue; }
            const cx = Math.floor(s.x), cy = Math.floor(s.y), d = this.world.def(cx, cy);
            if (!d) { s.gone = true; continue; }
            if (d.solid && !d.low && !s.over) {
                s.gone = true;
                if (d.id === B.TNT) this.damageBlock(cx, cy, 1);
                else if (s.type === "acid") this.damageBlock(cx, cy, 6 * this.cfg.zBreak);
                this.emit("thunk", { x: s.x, y: s.y, id: d.id });
                continue;
            }
            const targets = this.around(s.hits ?? (s.team === "player" ? "bad" : "good"), s.x, s.y, 2);
            for (const e of targets) {
                if (e.gone || e.buried || dist(s, e) > e.rad + 0.3) continue;
                s.gone = true;
                if (s.type === "web") e.web = 2.5;
                if (s.type === "snow") e.web = 1.6;
                if (s.type === "ball") { // hits the whole group, never the player or blocks
                    this.emit("boom", { x: s.x, y: s.y, r: 1.4, small: true });
                    for (const o of targets) if (o !== e && !o.gone && dist(o, s) < 1.7) this.hurt(o, s.dmg * 0.7, s.by, (o.x - s.x) * 4, (o.y - s.y) * 4);
                }
                this.hurt(e, s.dmg, s.by, s.vx * 0.2, s.vy * 0.2);
                break;
            }
        }
        this.shots = this.shots.filter(s => !s.gone);
    }

    /** A hit that shows a warning on the ground first. */
    strike(s) { this.strikes.push({ t: s.warn, ...s }); }

    stepStrikes(dt) {
        const now = [];
        for (const s of this.strikes) { s.t -= dt; if (s.t <= 0) now.push(s); }
        this.strikes = this.strikes.filter(s => s.t > 0);
        for (const s of now) {
            if (s.type === "meteor") this.explode(s.x, s.y, s.r, 8, this.cfg.wBreaks ? 60 : 0);
            else if (s.type === "magic") landStrike(this, s);
            else if (s.type === "lightning") {
                this.emit("zap", { x: s.x, y: s.y });
                const cx = Math.floor(s.x), cy = Math.floor(s.y), d = this.world.def(cx, cy);
                if (d?.flammable && this.cfg.wBreaks) this.breakBlock(cx, cy);
                else if (d?.id === B.TNT && this.cfg.wBreaks) this.damageBlock(cx, cy, 1);
                for (const e of this.bodies()) if (dist(e, s) < s.r + e.rad) this.hurt(e, 8);
            } else if (s.type === "stomp") {
                this.emit("stomp", { x: s.x, y: s.y, r: s.r });
                if (s.blocks) for (let cy = Math.floor(s.y - 1); cy <= s.y + 1; cy++) for (let cx = Math.floor(s.x - 1); cx <= s.x + 1; cx++) {
                    if (Math.hypot(cx + 0.5 - s.x, cy + 0.5 - s.y) < s.r) this.damageBlock(cx, cy, 30);
                }
                const hit = s.hits === "bad" ? this.foes() : this.goodies();
                for (const e of hit) {
                    const d = dist(e, s);
                    if (d < s.r + e.rad) this.hurt(e, s.dmg, "creature", (e.x - s.x) / (d || 1) * 7, (e.y - s.y) / (d || 1) * 7);
                }
            }
        }
    }

    // ── Working blocks ────────────────────────────────────────────────

    stepBlocks(dt) {
        const { world } = this, p = this.player;
        for (const [i, t] of this.fuses) {
            if (world.cells[i] !== B.TNT) { this.fuses.delete(i); continue; }
            if (t > dt) { this.fuses.set(i, t - dt); continue; }
            this.fuses.delete(i);
            const cx = i % W, cy = Math.floor(i / W);
            world.set(cx, cy, AIR);
            this.explode(cx + 0.5, cy + 0.5, 2.8 * this.cfg.tntPower, 16, 90, "trap");
        }

        if (this.scanVersion !== world.version) {
            this.scanVersion = world.version;
            const old = this.turrets;
            this.turrets = new Map();
            this.campfires = [];
            this.portals = [];
            const { cells } = world;
            for (let i = 0; i < cells.length; i++) {
                const id = cells[i];
                if (!WORKING[id]) continue;
                if (SHOOTERS[id]) this.turrets.set(i, old.get(i) ?? 0.4);
                else if (id === B.PORTAL) this.portals.push(i);
                else if (id === B.CAMPFIRE) this.campfires.push({ x: i % W + 0.5, y: Math.floor(i / W) + 0.5 });
            }
            this.findMachines();
        }
        this.stepPotion(dt);
        const m = this.mixer;
        if (m?.mixT > 0 && (m.mixT -= dt) <= 0) this.spawnMutant();
        if (m?.alarmT > 0 && (m.alarmT -= dt) <= 0) this.alarmOver();
        for (const l of this.landing) if ((l.t -= dt) <= 0) { // a spat-out block or treasure lands
            if (l.treasure) { this.pickups.push({ type: "treasure", kind: l.treasure, x: l.x, y: l.y, t: Infinity }); continue; }
            const to = this.putBlock(l.x, l.y, l.id) ? l : this.landingCell(l.x, l.y, l.away);
            if (to !== l && to) this.putBlock(to.x, to.y, l.id);
            if (to && l.fade) this.fading.push({ x: to.x, y: to.y, id: l.id, t: BONES_LAST });
        }
        for (const f of this.fading) if ((f.t -= dt) <= 0 && this.world.get(f.x, f.y) === f.id) { // gone in a puff
            this.world.set(f.x, f.y, AIR);
            this.emit("crumble", { x: f.x + 0.5, y: f.y + 0.5 });
        }
        this.fading = this.fading.filter(f => f.t > 0);
        this.landing = this.landing.filter(l => l.t > 0);
        if (m?.openT > 0) m.openT -= dt;
        for (const [i, cd] of this.turrets) {
            if (cd > dt) { this.turrets.set(i, cd - dt); continue; }
            const t = { x: i % W + 0.5, y: Math.floor(i / W) + 0.5 };
            const gun = SHOOTERS[world.cells[i]];
            if (!gun) continue; // broken a moment ago
            let best = gun.reach * this.cfg.turretRange, aim = null;
            for (const e of this.around("bad", t.x, t.y, best)) { const d = dist(t, e); if (!e.gone && d < best) { best = d; aim = e; } }
            if (!aim) { this.turrets.set(i, 0.2); continue; }
            this.turrets.set(i, gun.wait);
            const d = best || 1;
            this.shoot({ ...gun.shot, team: "player", by: "turret", over: true, x: t.x, y: t.y, vx: (aim.x - t.x) / d * gun.speed, vy: (aim.y - t.y) / d * gun.speed, dmg: gun.shot.dmg * this.cfg.turretPower, t: best / gun.speed + 0.4 });
            this.emit("turret", t);
        }
        for (const f of this.campfires) {
            if (!p.dead && dist(f, p) < 2.6) p.hp = Math.min(p.maxHp, p.hp + dt * 1.2);
        }
    }

    stepPickups(dt) {
        const p = this.player;
        for (const k of this.pickups) {
            k.t -= dt;
            if (p.dead || dist(k, p) > 0.8) continue;
            if (k.type === "treasure") { this.collect(k); continue; }
            k.t = 0;
            if (k.type === "heart") p.hp = Math.min(p.maxHp, p.hp + 6);
            else if (k.type === "apple") p.power = 10;
            else p.shield = 8;
            this.emit("pickup", { x: k.x, y: k.y, type: k.type });
        }
        this.pickups = this.pickups.filter(k => k.t > 0);
    }

    // ── Zombies ───────────────────────────────────────────────────────

    /** An open cell on the edge of the world, away from the player. */
    edgeSpot(minDist = 10) {
        const p = this.player;
        // On a big map: just out of sight round the hero, so the night's zombies arrive in time.
        if (!p.dead && Math.min(W, H) > 80) for (let n = 0; n < 60; n++) {
            const a = this.rng() * Math.PI * 2, r = Math.max(minDist, 18) + this.rng() * 8;
            const x = Math.floor(p.x + Math.cos(a) * r), y = Math.floor(p.y + Math.sin(a) * r * 0.75);
            if (!this.world.inside(x, y) || this.solidFor({}, x, y) || this.world.get(x, y) === B.LAVA) continue;
            return { x: x + 0.5, y: y + 0.5 };
        }
        for (let n = 0; n < 60; n++) {
            const side = Math.floor(this.rng() * 4), deep = Math.floor(this.rng() * 3) + (n > 40 ? 6 : 0);
            const x = side < 2 ? Math.floor(this.rng() * W) : side === 2 ? deep : W - 1 - deep;
            const y = side === 0 ? deep : side === 1 ? H - 1 - deep : Math.floor(this.rng() * H);
            if (this.solidFor({}, x, y) || this.world.get(x, y) === B.LAVA) continue;
            const s = { x: x + 0.5, y: y + 0.5 };
            if (p.dead || dist(s, p) >= minDist) return s;
        }
        return this.freeSpot(p.x < W / 2 ? W - 2 : 1, p.y < H / 2 ? H - 2 : 1);
    }

    spawnZombie(type, at) {
        if (!type) {
            const n = this.night, r = this.rng();
            type = n >= 3 && r < 0.08 + n * 0.01 ? "brute" : n >= 2 && r < 0.28 ? "spitter" : r < 0.3 + n * 0.04 ? "runner" : "shambler";
        }
        if (!at && !this.cfg[`z_${type}`]) type = this.choose(Object.keys(ZOMBIES).filter(t => this.cfg[`z_${t}`]));
        const s = at ?? this.edgeSpot();
        if (!s || !type) return null;
        const d = ZOMBIES[type], hp = d.hp * this.cfg.zHealth * (1 + Math.max(0, this.night - 1) * 0.08);
        const z = {
            kind: "zombie", id: this.nextId++, type, x: s.x, y: s.y, vx: 0, vy: 0, z: 0, vz: 0, rad: d.rad,
            hp, maxHp: hp, speed: d.speed * this.rand(0.85, 1.15), dir: "down", walk: this.rng() * 5,
            atk: 0, flash: 0, web: 0, nightborn: this.isNight,
        };
        this.zombies.push(z);
        return z;
    }

    /** Walk on as before, without looking round: for zombies whose turn to think is the next step. */
    coast(z, dt) {
        z.atk = Math.max(0, z.atk - dt);
        z.flash = Math.max(0, z.flash - dt);
        z.web = Math.max(0, (z.web ?? 0) - dt);
        if (z.burning) z.hp -= dt * 2.5; // its next turn sees to the rest
        const nx = z.x + z.vx * dt, ny = z.y + z.vy * dt;
        if (!this.hit(z, nx, z.y)) z.x = clamp(nx, z.rad, W - z.rad - 0.001);
        if (!this.hit(z, z.x, ny)) z.y = clamp(ny, z.rad, H - z.rad - 0.001);
        z.walk += Math.sqrt(z.vx * z.vx + z.vy * z.vy) * dt;
    }

    stepZombie(z, dt) {
        const d = ZOMBIES[z.type], p = this.player, speed = z.speed * this.cfg.zSpeed;
        z.atk = Math.max(0, z.atk - dt);
        if (!this.isNight && !this.demo && this.phaseLen - this.phaseT > 3 && z.nightborn && this.cfg.zBurn) {
            // Night zombies burn in the sun.
            z.burning = true;
            z.hp -= dt * 2.5;
            if (z.hp <= 0) { this.kill(z, "sun"); return; }
        }

        // Bite whatever is in reach: the player, or a creature fighting back.
        const seesPlayer = !p.dead && !(p.hidden && dist(z, p) > 1.6);
        let prey = null, pd = Infinity;
        if (seesPlayer) { prey = p; pd = dist(z, p); }
        for (const c of this.around("good", z.x, z.y, 2.5)) {
            if (c === p || c.gone) continue;
            const cd = dist(z, c);
            if (cd < Math.min(2.5, pd)) { prey = c; pd = cd; }
        }
        if (prey && pd < z.rad + prey.rad + 0.35) {
            this.face(z, prey);
            if (z.atk <= 0 && prey.z < 0.5) {
                z.atk = 0.9;
                z.lunge = 0.2;
                this.hurt(prey, d.dmg, "zombie", (prey.x - z.x) * 5, (prey.y - z.y) * 5);
            }
            this.drive(z, 0, 0, dt);
            return;
        }
        if (z.type === "spitter" && prey && pd < 6 && pd > 1.5) {
            this.face(z, prey);
            if (z.atk <= 0) {
                z.atk = 2.2;
                this.shoot({ type: "acid", team: "zombie", by: "zombie", x: z.x, y: z.y, vx: (prey.x - z.x) / pd * 7, vy: (prey.y - z.y) / pd * 7, dmg: 2.5, t: 1.1 });
                this.emit("spit", { x: z.x, y: z.y });
            }
            if (pd < 5) { this.drive(z, 0, 0, dt); return; }
        }

        const goal = seesPlayer ? "player" : null;

        // In a battle, or with nobody else to go for, hunt the nearest good guy.
        if (this.battle || !goal) {
            const near = this.nearestWalk(z, "good", d.smash * this.cfg.zBreak > 0) ?? this.nearestSeen(z, "good");
            if (near) { this.chase(z, near, speed, d.smash * this.cfg.zBreak, dt); return; }
        }
        if (prey && prey !== p && pd < 2.5) this.walkTo(z, prey, speed, dt);
        else if (goal) this.follow(z, this.fields.player, p, speed, d.smash * this.cfg.zBreak, dt);
        else this.wander(z, speed * 0.5, dt);
    }

    face(e, t) {
        const dx = t.x - e.x, dy = t.y - e.y;
        e.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    }

    walkTo(e, t, speed, dt, opts) {
        const d = dist(e, t) || 1;
        this.face(e, t);
        this.drive(e, (t.x - e.x) / d * speed, (t.y - e.y) / d * speed, dt, opts);
    }

    wander(e, speed, dt, opts) {
        if (!e.roam || dist(e, e.roam) < 0.6 || e.roamT < this.time || e.bump) {
            e.roam = { x: clamp(e.x + this.rand(-7, 7), 1, W - 1), y: clamp(e.y + this.rand(-7, 7), 1, H - 1) };
            e.roamT = this.time + 4;
        }
        this.walkTo(e, e.roam, speed, dt, opts);
    }

    /**
     * Go after `t` the way a walker can. With `smash` 0 walls are walked
     * around and never broken.
     */
    chase(e, t, speed, smash, dt) {
        if (t === this.player && smash > 0) { this.follow(e, this.fields.player, t, speed, smash, dt); return; }
        const side = t.kind === "zombie" || t.team === "bad" ? "bad" : "good", f = this.flow(side, smash > 0);
        if (f.list[f.owner[cellOf(e)]] === t && f.field[cellOf(e)] < Infinity) { this.follow(e, f.field, t, speed, smash, dt); return; }
        const field = this.route(t, smash > 0); // after someone else than the nearest
        if (field) this.follow(e, field, t, speed, smash, dt);
        else if (f.field[cellOf(e)] < Infinity) this.follow(e, f.field, t, speed, smash, dt);
        else this.walkTo(e, t, speed, dt);
    }

    /**
     * The way from every cell to the nearest one of a side, and who that is: one map for everyone who hunts that
     * side, instead of one for each hunter. `smash`: walls can be broken through, at a price.
     */
    flow(side, smash) {
        const key = (side === "good" ? 2 : 0) + (smash ? 1 : 0), f = this.flows[key] ??= { at: -Infinity, field: new Float32Array(W * H), owner: new Int16Array(W * H), list: [] };
        const { list } = this.side(side), age = this.time - f.at;
        const crowd = list.length >= 40;
        // Someone came or went: at once in a small fight. In a big one the way changes little: a bit later, and one map a step.
        if (crowd ? age < FLOW_EVERY || (this.flowsLeft <= 0 && age < 1) : age < FLOW_EVERY && list.length === f.list.length) return f;
        this.flowsLeft--;
        f.at = this.time;
        f.list = list.filter(e => !e.gone && !e.dead && Number.isFinite(e.x + e.y) && (smash || !BLOCKS[this.world.cells[cellOf(e)]].solid));
        spread(this.world, f.list.map(cellOf), f.field, f.owner, smash);
        if (f.list.length !== list.length) f.list.length = list.length; // so a same-sized side is known as unchanged; the holes are nobody's
        return f;
    }

    /** The one of a side that `e` can walk to soonest, or null. */
    nearestWalk(e, side, smash) {
        const f = this.flow(side, smash);
        let i = cellOf(e);
        if (f.field[i] === Infinity) { // standing in a wall's cell: from the open cell beside it
            i = [i - 1, i + 1, i - W, i + W].find(k => f.field[k] < Infinity);
            if (i === undefined) return null;
        }
        const t = f.list[f.owner[i]];
        return !t || t.gone || t.dead || t.held || t.buried || t === e ? null : t;
    }

    /** The nearest of a side in a straight line. In a big fight each one looks round only a few times a second. */
    nearestSeen(e, side) {
        const { list } = this.side(side), was = this.lookouts.get(e), t = was?.t; // kept beside the creatures, not on them: they would hold on to each other after they are gone
        if (list.length >= 40 && t && was.side === side && this.time < was.until && !t.gone && !t.dead && !t.held && !t.buried && !t.hidden) return t;
        let best = null, bd = Infinity;
        for (const o of list) {
            if (o.gone || o === e) continue;
            const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
            if (d < bd) { bd = d; best = o; }
        }
        this.lookouts.set(e, { t: best, side, until: this.time + 0.2 + (e.id % 10) * 0.02 });
        return best;
    }

    /** The way to one target, shared by all who go after it. Only a few new ones a step: null when it has to wait. */
    route(t, smash) {
        const key = `${t.kind}${t.id}${smash}`, r = this.routes.get(key);
        if (r && this.time - r.at < ROUTE_EVERY) return r.field;
        if (this.routesLeft <= 0) return r?.field ?? null;
        this.routesLeft--;
        const cell = cellOf(t), field = pathField(this.world, cell % W, Math.floor(cell / W), r?.field ?? this.oldRoute(), smash);
        this.routes.delete(key);
        this.routes.set(key, { at: this.time, field });
        return field;
    }
    /** The longest unused route's array, to write over, once there are many. */
    oldRoute() {
        if (this.routes.size < 48) return undefined;
        const [key, r] = this.routes.entries().next().value;
        this.routes.delete(key);
        return r.field;
    }

    /** Walk down a path field; smash the block in the way if there is one. */
    follow(e, field, body, speed, smash, dt) {
        const cx = clamp(Math.floor(e.x), 0, W - 1), cy = clamp(Math.floor(e.y), 0, H - 1);
        if (body && Math.abs(body.x - e.x) < 1.2 && Math.abs(body.y - e.y) < 1.2 && !this.wallBetween(e, body)) {
            this.walkTo(e, body, speed, dt);
            return;
        }
        let best = field[cy * W + cx], nx = cx, ny = cy;
        if (best === Infinity && body) { this.walkTo(e, body, speed, dt); return; } // too far for the path: straight there, until it is near
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const x = cx + dx, y = cy + dy;
            if (!this.world.inside(x, y)) continue;
            if (dx && dy && (this.solidFor(e, x, y) || this.solidFor(e, cx + dx, cy) || this.solidFor(e, cx, cy + dy))) continue;
            const v = field[y * W + x];
            if (v < best) { best = v; nx = x; ny = y; }
        }
        const to = { x: nx + 0.5, y: ny + 0.5 };
        if ((nx !== cx || ny !== cy) && this.solidFor(e, nx, ny)) {
            this.face(e, to);
            const near = Math.abs(to.x - e.x) < 0.5 + e.rad + 0.25 && Math.abs(to.y - e.y) < 0.5 + e.rad + 0.25;
            if (near && e.atk <= 0) {
                e.atk = 0.75;
                e.lunge = 0.2;
                this.damageBlock(nx, ny, smash * WALL_HIT);
            }
            if (near) this.drive(e, 0, 0, dt);
            else this.walkTo(e, to, speed, dt);
            return;
        }
        this.walkTo(e, to, speed, dt);
    }

    wallBetween(a, b) {
        for (let k = 1; k < 4; k++) {
            if (this.solidFor(a, Math.floor(a.x + (b.x - a.x) * k / 4), Math.floor(a.y + (b.y - a.y) * k / 4))) return true;
        }
        return false;
    }

    /** Keep zombies from standing inside each other. Each looks only at those in its own cell and the cells round it. */
    separate() {
        const z = this.zombies, n = z.length;
        if (n < 2) return;
        this.crowd ??= new Int32Array(W * H);
        if (!this.crowdNext || this.crowdNext.length < n) this.crowdNext = new Int32Array(n * 2);
        const { crowd, crowdNext } = this;
        crowd.fill(-1);
        for (let i = 0; i < n; i++) {
            const a = z[i];
            if (a.held) continue;
            const cx = clamp(Math.floor(a.x), 0, W - 1), cy = clamp(Math.floor(a.y), 0, H - 1);
            for (let y = Math.max(0, cy - 1); y <= cy + 1 && y < H; y++) for (let x = Math.max(0, cx - 1); x <= cx + 1 && x < W; x++) for (let j = crowd[y * W + x]; j >= 0; j = crowdNext[j]) {
                const b = z[j], dx = b.x - a.x, dy = b.y - a.y, min = a.rad + b.rad;
                if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
                const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
                if (d >= min) continue;
                const k = (min - d) * 4 / d;
                a.vx -= dx * k; a.vy -= dy * k; b.vx += dx * k; b.vy += dy * k;
            }
            const at = cy * W + cx;
            crowdNext[i] = crowd[at]; crowd[at] = i;
        }
    }
}

/** A creature's or zombie's name, health and speed, for mixing. */
export function partInfo(p) {
    if (p.kind === "block") { // a block part: tough as the block, slow and heavy
        const d = BLOCKS[p.type];
        return { name: d.name.replace(/ (wall|block|floor|turret)$/i, ""), hp: clamp(d.hp ?? 30, 25, 300), speed: 1.8 };
    }
    if (p.kind === "zombie") return { name: p.type[0].toUpperCase() + p.type.slice(1), hp: ZOMBIES[p.type].hp, speed: ZOMBIES[p.type].speed };
    const d = CREATURES[p.type];
    return { name: d.name.replace(/^(The|Giant) /, "").replace(/ pack$/, ""), hp: d.hp, speed: d.speed, flier: !!d.flier };
}

/** Pieces of a name for mashing: "Slenderman" -> Slen, der, man. */
export const chunks = name => name.split(" ")[0].match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$|[^aeiouy](?=[^aeiouy]))?/gi) ?? [name];

/** A name made of the start of the first part, the middle of the next, the end of the last. */
export function mutantName(names) {
    const bits = names.map(chunks), last = bits.length - 1;
    const pick = (b, i) => i === 0 ? b[0] : i === last ? b[b.length - 1] : b[Math.floor(b.length / 2)];
    const name = bits.map(pick).join("").toLowerCase();
    return name[0].toUpperCase() + name.slice(1);
}

// What a part brings to a mixed monster: a hint of body (legs, wings, fins...)
// and, for a block, a material it is made of.
const PART_TAGS = [
    [/spider|scorp|crab|ant\b|bug|bee|insect/i, "legs"],
    [/bird|eagle|chicken|owl|bat\b|dragon|phoenix|wing|moth/i, "wings"],
    [/fish|piranha|orca|whale|shark|squid|octo|kraken|frog|jelly|eel/i, "water"],
    [/slender|siren|strider|long|tall|falsity|verity|wendigo|stalker/i, "tall"],
    [/ghost|wraith|spirit|phantom|spook/i, "ghost"],
    [/skelet|bone/i, "bones"],
    [/dog|cat\b|cow|pig|sheep|horse|wolf|fox|bear|rabbit|bunny|deer|raptor|lion|tiger|goat/i, "beast"],
    [/slime|blob|goo/i, "blob"],
    [/dragon|lizard|raptor|snake|serpent|croc|worm/i, "scales"],
    [/knight|archer|hero|man\b|giant|troll|ogre|golem/i, "biped"],
];
const MATERIALS = [
    [/tree|wood|plank|leaf|leaves|bush|log|cactus/i, "wood"], [/lava|fire|magma|torch|camp/i, "fire"],
    [/ice|snow|glass|crystal|diamond/i, "ice"], [/stone|brick|obsidian|iron|rock|cobble|wall|castle/i, "stone"],
    [/tnt|bomb/i, "tnt"], [/water/i, "water"], [/gold|coin/i, "gold"], [/flower|cake|mushroom|candy|sweet/i, "sweet"],
];
function partTags(p) {
    if (p.kind === "block") { const n = BLOCKS[p.type]?.name ?? ""; return { tags: ["biped"], material: MATERIALS.find(([re]) => re.test(n))?.[1] ?? "stone" }; }
    const text = `${p.type} ${CREATURES[p.type]?.name ?? ""}`, tags = PART_TAGS.filter(([re]) => re.test(text)).map(([, t]) => t);
    if (p.kind === "zombie") tags.push("biped", "rot");
    if (CREATURES[p.type]?.flier) tags.push("wings");
    return { tags, material: null };
}

export { PLANS };
export const MOODS = ["cute", "shiny", "candy", "silly", "slimy", "starry", "robot", "spooky", "creepy", "scary", "tall", "weird", "random"];
/** How often each kind comes out: a friend, and an evil one. */
const KIND_ODDS = {
    good: { cute: 16, shiny: 10, candy: 8, silly: 9, slimy: 9, starry: 8, robot: 8, spooky: 8, creepy: 6, scary: 4, tall: 6, weird: 5, random: 8 },
    evil: { cute: 2, shiny: 3, candy: 2, silly: 2, slimy: 8, starry: 6, robot: 8, spooky: 15, creepy: 15, scary: 19, tall: 11, weird: 9, random: 7 },
};
/** What went in makes some kinds likelier: by the name of a block or creature. */
const KIND_LEAN = [
    [/gold|glass|crystal|diamond|ice|lamp/i, { shiny: 5 }], [/iron|cannon|turret|tv|fridge|stove|zap|piano|clock|knight/i, { robot: 5 }],
    [/cake|rainbow|flower|blossom|candy|pink/i, { candy: 5, cute: 2 }], [/water|sink|bath|toilet|fish|piranha|kraken|orca|whale|spitter|leviathan/i, { slimy: 4 }],
    [/ghost|web|pumpkin|bone|skelet|wither|shambler|torch/i, { spooky: 5 }], [/portal|hole|dragon|obsidian|falsity|error|script/i, { starry: 5 }],
    [/jacky|clown|spring|music|note|toy|chicken/i, { silly: 5 }], [/cat|dog|bunny|sheep|bird|cow|pig|horse/i, { cute: 1.6 }], [/lava|fire|tnt|brute|ignis/i, { scary: 2.5 }],
];
/** Each kind's skin (painted on every round part of its body), eyes, mouths and hats; `form` is how often it is built in a horror form. */
const KINDS = {
    cute: { eyes: ["big", "big", "big", "big1"], mouth: ["smile", "tongue", "cat", "open"], hat: ["flower"], hats: 0.12 },
    shiny: { skin: ["metal", "metal", "gem"], eyes: ["star", "star", "big"], mouth: ["smile", "laugh", "cat"], hat: ["crown"], hats: 0.4 },
    candy: { skin: ["stripes", "sprinkles", "swirl"], eyes: ["heart", "hypno", "big"], mouth: ["laugh", "tongue", "smile"], hat: ["cherry", "cherry", "flower"], hats: 0.5 },
    silly: { skin: ["patches", "dots", "rainbow"], eyes: ["googly", "googly", "googly3"], mouth: ["laugh", "buck", "tongue", "wobble"], hat: ["clownHat", "comb", "mushroomCap", "nightcap"], hats: 0.6 },
    slimy: { skin: ["slime"], eyes: ["googly", "googly1", "stalks"], mouth: ["wobble", "laugh", "open"], hats: 0 },
    starry: { skin: ["stars"], eyes: ["white", "star", "white3"], mouth: ["none", "smile", "carved"], hats: 0 },
    robot: { skin: ["panels"], eyes: ["visor", "visor", "lamps"], mouth: ["grille", "grille", "none"], hat: ["antenna"], hats: 0.6 },
    spooky: { skin: ["mist"], eyes: ["carved", "carved", "hollow"], mouth: ["carved", "carved", "stitched"], hat: ["flame", "skull"], hats: 0.3, form: 0.1 },
    creepy: { eyes: ["huge", "many", "human", "column"], mouth: ["grin", "grin", "stitched", "none"], form: 0.15 },
    scary: { eyes: ["glow"], mouth: ["maw", "fangs", "maw"], form: 0.2 },
    tall: { eyes: ["pin"], mouth: ["none", "jaw", "none"] },
    weird: { eyes: ["void", "void", "huge"], mouth: ["wide", "wide", "grin", "none"], form: 0.95 },
};
const any = key => Object.values(KINDS).flatMap(k => k[key] ?? []);
KINDS.random = { skin: [...any("skin"), null, null], eyes: any("eyes").filter(e => e !== "pin"), mouth: any("mouth"), hat: any("hat"), hats: 0.5, form: 0.15 }; // a bit of everything
/**
 * How a mixed monster is built, on top of the body its parts lean to: a thing
 * on long spider legs, a head on a long snake neck, a beast on stilts, a huge
 * face on a crawling body, a body that is one big mouth, a worm with a round
 * mouth of fangs, a hulk with a mouth on its belly, or a thin ribbed figure.
 * null keeps the plain body.
 */
export const FORMS = ["spiderThing", "longNeck", "stiltBeast", "faceCrawler", "mawBody", "worm", "manyMouths", "ribbed"];
const FORM_ODDS = {
    crawler: { spiderThing: 6, faceCrawler: 3, null: 1 },
    centipede: { worm: 4, spiderThing: 4, null: 2 },
    box: { spiderThing: 5, null: 4, mawBody: 1 },
    serpent: { longNeck: 5, worm: 4, null: 1 },
    fish: { worm: 4, longNeck: 2, null: 4 },
    beast: { stiltBeast: 5, longNeck: 3, faceCrawler: 1, null: 1 },
    hopper: { stiltBeast: 4, faceCrawler: 3, ribbed: 2, null: 1 },
    biped: { ribbed: 2, manyMouths: 3, mawBody: 2, faceCrawler: 2, spiderThing: 1, null: 2 },
    golem: { manyMouths: 6, mawBody: 2, null: 2 },
    blob: { mawBody: 5, faceCrawler: 3, spiderThing: 1, null: 1 },
    shell: { mawBody: 3, spiderThing: 3, null: 4 },
    floater: { null: 1 }, winged: { null: 1 },
};
/** What a tall one has for a head. */
export const TALL_HEADS = ["lamp", "tv", "radio", "bell", "cage", "hands", "skull", "pumpkin",
    "clock", "candle", "mask", "horn", "moon", "lantern", "camera", "fishbowl", "umbrella", "teapot"];
/** The ways a tall one can be built, so no two look alike (see tallBuild). */
export const TALL_BUILDS = ["thin", "bones", "coat", "robe", "hunched", "broad"];
export const TALL_LEGS = ["straight", "bent", "stilts", "three", "tendrils"];
export const TALL_TONES = ["shadow", "pale", "rust", "moss", "ink", "bark", "violet", "crimson"];

/**
 * A tall one's body, from its seed: build, legs, colour, arms and proportions.
 * Made from the seed alone, so it draws no extra numbers from the game's random
 * stream and every other monster stays as it was.
 */
export function tallBuild(seed) {
    let r = (seed % 2147483646) + 1;
    const next = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const pick = list => list[Math.floor(next() * list.length)];
    const build = pick(TALL_BUILDS);
    return {
        build,
        legs: build === "robe" && next() < 0.6 ? "tendrils" : pick(TALL_LEGS),
        tone: pick(TALL_TONES),
        arms: next() < 0.25 ? 4 : 2,
        legLen: 0.75 + next() * 0.5,  // how long its legs are
        armLen: 0.7 + next() * 0.6,   // how far down its hands hang
        torso: 0.8 + next() * 0.5,    // how long its body is
        neck: next(),                 // 0 no neck … 1 a long neck
        lean: (next() - 0.4) * 0.25,  // leaning back (−) or in (+)
    };
}

/** Eyes a part brings, as the face draws them. */
const GENE_EYES = {
    many: rng => ({ n: 5 + Math.floor(rng() * 5), style: "many" }), huge: () => ({ n: 1, style: "huge" }), big: () => ({ n: 2, style: "big" }),
    glowWhite: () => ({ n: 2, style: "white" }), blind: () => ({ n: 0, style: "blind" }), hollow: () => ({ n: 2, style: "hollow" }),
    glow: () => ({ n: 2, style: "glow" }), pixel: () => ({ n: 2, style: "pixel" }), hands: () => ({ n: 0, style: "hands" }),
    screen: () => ({ n: 2, style: "screen" }), keyhole: () => ({ n: 1, style: "keyhole" }),
};
const GENE_MOUTH = { grin: "grin", fangs: "fangs", open: "open", tongue: "tongue", bigTeeth: "buck", keys: "keys", lid: "lid", drool: "maw" };

/**
 * How a mixed monster looks: one whole creature, not pieces stitched
 * together. Its body and its features come from what went in (genes.js): a
 * cow brings spots, cow horns and a muzzle; a spider legs, many eyes and fangs;
 * a fridge makes it a fridge come to life. On top of that it is of one kind
 * (its `mood`, see KINDS): cute, shiny, candy, silly, slimy, starry, robot,
 * spooky, creepy, scary, tall (an object for a head), weird (built in one of
 * the horror FORMS) or random (a bit of everything). What went in makes some
 * kinds likelier; evil ones are mostly scary, creepy or spooky. Its colours
 * come from its parts (art), tuned to its kind.
 */
export function mutantLook(parts, rng, evil = false) {
    const pick = list => list[Math.floor(rng() * list.length)], chance = p => rng() < p;
    const info = parts.map(partTags), tags = new Set(info.flatMap(i => i.tags)), material = info.find(i => i.material)?.material ?? null;
    const mix = mixGenes(parts, rng), T = mix.traits;
    // The kind: by chance, leaning to what went in.
    const odds = { ...KIND_ODDS[evil ? "evil" : "good"] };
    for (const name of parts.map(p => p.kind === "block" ? BLOCKS[p.type]?.name ?? "" : `${p.type}`)) for (const [re, more] of KIND_LEAN) if (re.test(name)) for (const [k, x] of Object.entries(more)) odds[k] *= x;
    const roll = w => { let r = rng() * Object.values(w).reduce((a, b) => a + b, 0); return Object.keys(w).find(k => (r -= w[k]) < 0) ?? Object.keys(w)[0]; };
    let mood = roll(odds);
    if (mix.plan === "stalker" && chance(0.6)) mood = "tall"; // a tall thing in, mostly a tall thing out
    const plan = mood === "tall" ? "stalker" : mix.plan === "stalker" ? "biped" : mix.plan, kind = KINDS[mood];
    const s = rng();
    const size = mood === "tall" ? 0.62 + rng() * 1.88 // tall for its width, but no taller than a big monster
        : s < 0.22 ? 0.35 + rng() * 0.4 : s < 0.62 ? 0.9 + rng() * 1.3 : s < 0.88 ? 2.5 + rng() * 2.5 : 6 + rng() * 4;
    // Eyes and mouth. A part's own win where they suit the kind: sweet ones never get a mouth full of fangs.
    const sweet = ["cute", "candy", "shiny", "silly"].includes(mood);
    const EYES = { big1: { n: 1, style: "big" }, huge: { n: 1, style: "huge" }, many: { n: 5 + Math.floor(rng() * 5), style: "many" }, column: { n: 3, style: "column" }, glow: { n: pick([2, 2, 3, 4]), style: "glow" }, pin: { n: pick([0, 2]), style: "pin" }, googly1: { n: 1, style: "googly" }, googly3: { n: 3, style: "googly" }, white3: { n: 3, style: "white" } };
    const eyeName = pick(kind.eyes), geneEyes = GENE_EYES[T.eyes]?.(rng), geneMouth = GENE_MOUTH[T.jaw];
    const eyes = geneEyes && (sweet ? ["big", "screen", "keyhole", "huge"].includes(geneEyes.style) : !kind.skin || chance(0.35)) ? geneEyes : EYES[eyeName] ?? { n: 2, style: eyeName };
    const mouth = geneMouth && !(sweet && ["grin", "fangs", "maw"].includes(geneMouth)) && (!kind.skin || chance(0.4)) ? geneMouth : pick(kind.mouth);
    const hat = T.head ?? (kind.hat && chance(kind.hats) ? pick(kind.hat) : undefined);
    const back = T.back ?? (mood === "scary" && chance(0.35) ? "spikes" : null);
    const wingStyle = /Wings$/.test(back ?? "") ? back : sweet ? "featherWings" : "batWings";
    let head = null;
    if (mood === "tall") head = T.head === "lampshade" ? "lamp" : T.head === "pumpkin" ? "pumpkin" : T.box === "tv" || T.eyes === "screen" ? "tv" : T.head === "threeSkulls" || T.head === "skull" ? "skull" : pick(TALL_HEADS);
    const formName = roll(FORM_ODDS[plan] ?? { null: 1 }), form = mood === "tall" || formName === "null" || !chance(kind.form ?? 0) ? null : formName;
    const look = {
        size, mood, plan, form, skin: kind.skin ? pick(kind.skin) : null, material, tags: [...tags].sort(), eyes, mouth, traits: hat ? { ...T, head: hat } : T, from: mix.from,
        horns: T.horns ?? (chance({ scary: 0.4, tall: 0.2, cute: 0.1, shiny: 0.25, random: 0.3 }[mood] ?? 0.12) ? pick(mood === "cute" ? ["nubs"] : mood === "shiny" ? ["unicorn"] : ["spike", "ram", "antler", ...(mood === "random" ? ["unicorn", "nubs"] : [])]) : null),
        ears: T.ears ?? (chance({ cute: 0.4, candy: 0.4, silly: 0.3, weird: 0.3, random: 0.4 }[mood] ?? 0) ? pick(mood === "weird" ? ["cat", "pointy"] : ["round", "cat", "bunny"]) : null),
        back, wingStyle, spikes: back === "spikes", fins: back === "dorsal",
        wings: plan !== "winged" && /Wings$/.test(back ?? ""),
        tail: T.tail ?? (["beast", "crawler", "biped", "hopper"].includes(plan) && chance(0.25) ? "long" : null),
        antennae: hat === "antenna" || (["cute", "weird", "slimy"].includes(mood) && !hat && !T.horns && chance(0.15)),
        stitches: T.pattern === "rot" || tags.has("rot") || (mood === "creepy" && chance(0.25)),
        blush: ["cute", "candy"].includes(mood) && chance(0.7), drool: T.jaw === "drool" || (mood === "scary" && chance(0.5)) || (mood === "creepy" && chance(0.2)),
        heads: T.head === "threeSkulls" ? 3 : plan === "serpent" && chance(0.2) ? 3 : plan === "biped" && chance(0.08) ? 2 : 1,
        legs: plan === "crawler" ? pick([6, 8, 8, 10]) : plan === "centipede" ? 7 + Math.floor(rng() * 4) : 0,
        box: plan === "box" ? (T.box ?? pick(["chest", "wardrobe", "fridge", "house", "house"])) : null,
        head, hue: Math.round((rng() - 0.5) * 40), seed: Math.floor(rng() * 1e6),
    };
    if (look.mood === "tall") look.tall = tallBuild(look.seed);
    else { // chubby or skinny, squat or stretched, a big head or a small one: silly and random ones the most
        const far = ["silly", "random", "weird"].includes(mood) ? 1.4 : 1, off = by => 1 + (rng() * 2 - 1) * by * far;
        look.build = { wide: off(0.2), high: off(0.13), head: mood === "cute" || mood === "candy" ? 1.1 + rng() * 0.4 : off(0.28) };
    }
    return look;
}

export const MOOD_WORDS = { cute: ["Fluffy", "Cuddly", "Sweet", "Snuggly", "Bubbly"], weird: ["Wobbly", "Grinning", "Staring", "Stretchy", "Odd"], shiny: ["Shiny", "Golden", "Sparkly", "Glittery", "Diamond"], candy: ["Candy", "Sugar", "Lollipop", "Yummy", "Jelly"], silly: ["Silly", "Goofy", "Wacky", "Funny", "Giggly"], slimy: ["Slimy", "Gooey", "Drippy", "Sticky", "Squishy"], starry: ["Starry", "Cosmic", "Galaxy", "Moon", "Comet"], robot: ["Robo", "Mecha", "Turbo", "Metal", "Rusty"], spooky: ["Spooky", "Haunted", "Ghostly", "Midnight", "Boo"], random: ["Crazy", "Jumbled", "Wild", "Zany"], creepy: ["Smiling", "Hollow", "Whispering", "Crooked", "Pale"], scary: ["Dread", "Fang", "Doom", "Night", "Gloom"], tall: ["The Long", "The Tall", "The Thin", "The Far"] };

/**
 * Health adds up, speed is the average, it hits like its strongest part, and
 * flies if its top part flies or it has wings. With `rng` it also gets a random
 * look and size: a tiny one is quick and weak, a colossal one slow, strong,
 * and it strides over walls.
 */
export function mutantStats(parts, rng, { evil = false } = {}) {
    return bodyStats(parts, rng ? mutantLook(parts, rng, evil) : null);
}

/** The same from a look that is already there: nothing by chance, so a monster from the book comes back just as it was. */
function bodyStats(parts, look) {
    const info = parts.map(partInfo), strongest = Math.max(...info.map(p => p.hp)), size = look?.size ?? 1;
    const hp = Math.round(Math.min(4000, Math.max(5, info.reduce((a, p) => a + p.hp, 0) * 1.2 * size ** 0.9)));
    const speed = clamp(info.reduce((a, p) => a + p.speed, 0) / info.length, 1.6, 3.4) || 2.2;
    const base = mutantName(info.map(p => p.name));
    const word = look ? MOOD_WORDS[look.mood][look.seed % MOOD_WORDS[look.mood].length] : null, name = word ? `${word} ${base}` : base;
    return {
        parts, look, size, hp, maxHp: hp,
        name: look?.mood === "tall" ? name : size < 0.8 ? `Tiny ${name}` : size >= 6 ? `Colossal ${name}` : size >= 2.5 ? `Giant ${name}` : name,
        rad: clamp(0.3 * size ** 0.7, 0.2, 1.6) * (look ? 1 : 2),
        mSpeed: speed * (size < 1 ? 1.4 : size ** -0.2),
        dmg: clamp(Math.round((3 + strongest / 25) * size ** 0.6), 1, 60),
        flies: look ? ["winged", "floater"].includes(look.plan) || look.wings : !!info[0].flier, giant: size >= 5,
    };
}
