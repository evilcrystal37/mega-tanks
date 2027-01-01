/** Run from the project root: node --test tests/v2/*.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { AIR, B, BLOCKS, PALETTE, GROUPS } from "../../frontend/v2/blocks.js";
import { World, W, H, generateWorld, pathField, serialize, deserialize, worldFromV1, makeRng } from "../../frontend/v2/world.js";
import { Game, ZOMBIES, dist, mutantStats, mutantName, HOLE_REACH, MOODS, PLANS, FORMS, TALL_HEADS, TALL_BUILDS, TALL_LEGS, TALL_TONES } from "../../frontend/v2/engine.js";
import { SOUNDS, WORDS_3, WORDS_4, WordDeck, makeCoins, clipPath, randomSound, soundPool } from "../../frontend/v2/phonics.js";
import { TREASURE, TREASURES } from "../../frontend/v2/treasures.js";
import { LEGENDS, legendFor } from "../../frontend/v2/legends.js";
import { CREATURE_GENES } from "../../frontend/v2/genes.js";
import { allWeapons, makeWeapon, weaponName, weaponStats, landHit, ELEMENTS, HOWS } from "../../frontend/v2/weapons.js";
import { existsSync, readFileSync } from "node:fs";
import { UNITS, UNIT } from "../../frontend/v2/units.js";
import { spawnCreature, CREATURES } from "../../frontend/v2/creatures.js";
import { startWeather, WEATHER } from "../../frontend/v2/weather.js";

import { DEFAULTS, PRESETS, SECTIONS, START, applyPreset, cleanSettings, matchPreset } from "../../frontend/v2/settings.js";

/** Settings on the Little kid preset (fresh settings are the family's own: START). */
const KID = () => cleanSettings(applyPreset({ ...DEFAULTS }, "kid"));
const RULES = { ...DEFAULTS, playerHp: DEFAULTS.hearts * 2, night: DEFAULTS.nightLen, day: DEFAULTS.dayLen };
const DT = 1 / 60;

/** An empty world with nothing random. */
function quiet({ seed = 7, ...settings } = {}) {
    const world = new World();
    const g = new Game(world, { seed, settings: { ...DEFAULTS, ...settings } });
    g.player.x = 20.5; g.player.y = 20.5;
    g.spawnT = g.creatureT = g.weatherT = g.phaseT = 1e9;
    return g;
}
/** A random world without its placed guys: the plain game of nights. */
const plain = seed => { const w = generateWorld(seed); w.restore(w.cells, []); return w; };
const run = (g, s, each) => { for (let i = 0; i < Math.round(s / DT); i++) { each?.(g); g.step(DT); } };
const keepAlive = g => { g.player.hp = 20; };

test("every palette block has a name, group, colour and description", () => {
    assert.ok(PALETTE.length >= 20);
    for (const id of PALETTE) {
        const d = BLOCKS[id];
        assert.ok(d.name && d.group && d.color && d.desc, `block ${id}`);
        if (d.solid) assert.ok(d.hp > 0, `${d.name} needs hp`);
    }
});

test("a generated world is repeatable and has no beacon", () => {
    const a = generateWorld(42), b = generateWorld(42);
    assert.deepEqual(a.cells, b.cells);
    assert.equal(a.cells.filter(c => c === 23).length, 0);
    assert.notDeepEqual(a.cells, generateWorld(43).cells);
});

test("saving and loading a world keeps every block; bad data is refused", () => {
    const a = generateWorld(5), b = deserialize(JSON.parse(JSON.stringify(serialize(a))));
    assert.deepEqual(a.cells, b.cells);
    assert.throws(() => deserialize({ w: W, h: H, cells: [1, 2] }));
    assert.throws(() => deserialize({ ...serialize(a), cells: Array(W * H).fill(300) }));
    // An old save with a beacon (23) opens, with air in its place.
    const old = serialize(a); old.cells[5] = 23;
    assert.equal(deserialize(old).cells[5], AIR);
    assert.throws(() => deserialize(null));
});

test("V1 maps import with matching blocks", () => {
    const grid = Array.from({ length: H }, () => Array(W).fill(0));
    grid[1][1] = 1; grid[1][2] = 2; grid[1][3] = 3; grid[1][4] = 14; grid[1][5] = 300; grid[1][6] = 301;
    grid[5][5] = grid[5][6] = grid[6][5] = grid[6][6] = 25;
    grid[9][9] = 6;
    const w = worldFromV1(grid, [{ id: 300, tank_solid: true, destructible: true }, { id: 301, slippery: true }]);
    assert.deepEqual([1, 2, 3, 4, 5, 6].map(x => w.get(x, 1)), [B.BRICK, B.OBSIDIAN, B.WATER, B.TNT, B.PLANKS, B.ICE]);
    assert.equal(w.cells.filter(c => c === B.TURRET).length, 1);
    assert.equal(w.get(9, 9), AIR, "the old beacon is gone");
    const small = Array.from({ length: 42 }, () => Array(64).fill(0));
    small[0][0] = 1;
    assert.equal(worldFromV1(small).get((W - 64) >> 1, (H - 42) >> 1), B.BRICK, "a V1-sized map sits in the middle of the bigger world");
});

test("path field reaches every cell and prefers walking around walls", () => {
    const w = new World();
    for (let y = 0; y < H - 1; y++) w.set(30, y, B.OBSIDIAN);
    const f = pathField(w, 40, 5, undefined, true, Infinity);
    assert.ok(f.every(Number.isFinite));
    const near = pathField(w, 40, 5);
    assert.equal(near[5 * W + 45], f[5 * W + 45], "close by, the capped search is the same");
    assert.equal(near[(H - 1) * W + (W - 1)], Infinity, "far off on the big map it is not searched");
    assert.ok(f[5 * W + 20] > 45, "goes around or pays to break through");
});

test("path field finishes on huge TNT fields and crowded worlds", () => {
    for (const fill of [(x) => x < 32 ? B.TNT : AIR, (x, y) => [B.TNT, AIR, B.SAND, B.BRICK, B.WATER][(x * 7 + y * 3) % 5], () => B.TNT]) {
        const w = new World();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) w.set(x, y, fill(x, y));
        for (const [x, y] of [[0, 0], [W >> 1, H >> 1], [W - 1, H - 1]]) assert.ok(pathField(w, x, y, undefined, true, Infinity).every(Number.isFinite));
    }
});

test("during a game nothing can be placed or removed", () => {
    const g = quiet();
    g.world.set(22, 20, B.BRICK);
    assert.equal(g.placeProblem(25, 20, B.BRICK), "playing");
    assert.equal(g.place(25, 20, B.BRICK), false);
    assert.equal(g.remove(22, 20), false);
    assert.equal(g.place(25, 20, "knight"), false);
    assert.equal(g.world.get(25, 20), AIR);
    assert.equal(g.world.get(22, 20), B.BRICK);
});

test("build mode: blocks go anywhere and nothing attacks", () => {
    const g = new Game(plain(1), { mode: "build" });
    assert.ok(g.place(Math.floor(g.player.x), Math.floor(g.player.y), B.BRICK));
    run(g, 60);
    assert.equal(g.zombies.length + g.creatures.length, 0);
    assert.equal(g.weather, null);
    assert.equal(g.player.hp, RULES.playerHp);
});

test("the player walks, is stopped by walls, and passes doors", () => {
    const g = quiet();
    g.world.set(22, 20, B.COBBLE);
    g.input.x = 1;
    run(g, 2);
    assert.ok(g.player.x < 22 && g.player.x > 21.5);
    g.world.set(22, 20, B.DOOR);
    run(g, 1.5);
    assert.ok(g.player.x > 23);
});

test("sword and bow kill zombies and score", () => {
    for (const weapon of ["sword", "bow"]) {
        const g = quiet();
        g.player.aim = { x: 1, y: 0 };
        g.spawnZombie("shambler", { x: weapon === "sword" ? 21.6 : 26.5, y: 20.5 });
        g.input[weapon] = true;
        run(g, 4, keepAlive);
        assert.equal(g.zombies.length, 0, weapon);
        assert.equal(g.score, ZOMBIES.shambler.score);
    }
});

test("zombies walk to the player and bite", () => {
    const g = quiet();
    g.spawnZombie("runner", { x: 30.5, y: 20.5 });
    run(g, 6);
    assert.ok(g.player.hp < 20);
});

test("zombies break through a closed room", () => {
    const g = quiet();
    for (let y = 18; y <= 22; y++) for (let x = 18; x <= 22; x++) if (x === 18 || x === 22 || y === 18 || y === 22) g.world.set(x, y, B.PLANKS);
    const before = g.world.cells.filter(c => c === B.PLANKS).length;
    g.spawnZombie("shambler", { x: 28.5, y: 20.5 });
    run(g, 16, keepAlive);
    assert.ok(g.world.cells.filter(c => c === B.PLANKS).length < before);
});

test("a bush hides the player until they attack", () => {
    const g = quiet();
    g.world.set(20, 20, B.BUSH);
    run(g, 0.1);
    assert.equal(g.player.hidden, true);
    g.input.bow = true;
    run(g, 0.1);
    assert.equal(g.player.hidden, false);
});

test("losing every life ends the game; before that the player comes back", () => {
    const g = quiet();
    for (let n = RULES.lives; n > 0; n--) {
        g.player.safe = 0;
        g.hurt(g.player, 99);
        assert.equal(g.player.dead, true);
        assert.equal(g.lives, n - 1);
        if (n > 1) { run(g, 3); assert.equal(g.player.dead, false); }
    }
    assert.equal(g.state, "lost");
});

test("TNT chains and clears walls", () => {
    const g = quiet();
    g.world.set(30, 20, B.TNT); g.world.set(32, 20, B.TNT); g.world.set(34, 20, B.BRICK);
    g.damageBlock(30, 20, 1);
    run(g, 2);
    assert.deepEqual([30, 32, 34].map(x => g.world.get(x, 20)), [AIR, AIR, AIR]);
});

test("turret shoots, lava burns, spring throws", () => {
    const g = quiet();
    g.world.set(30, 20, B.TURRET);
    g.spawnZombie("shambler", { x: 35.5, y: 20.5 });
    run(g, 8, keepAlive);
    assert.equal(g.zombies.length, 0);
    g.world.set(20, 20, B.LAVA);
    g.player.x = g.player.y = 20.5;
    run(g, 1);
    assert.ok(g.player.hp < 20);
    g.player.x = 10.5; g.player.y = 10.5;
    g.world.set(10, 10, B.SPRING);
    let top = 0;
    run(g, 1, () => { top = Math.max(top, g.player.z); });
    assert.ok(top > 1);
});

test("nights come, zombies spawn, and night seven is the win", () => {
    const g = new Game(plain(3), { seed: 3 });
    g.creatureT = g.weatherT = 1e9;
    let seen = 0;
    const len = RULES.firstDay + RULES.nightsToWin * (RULES.night + RULES.day);
    run(g, len, () => {
        g.player.hp = 20; g.lives = 3;
        seen = Math.max(seen, g.zombies.length);
    });
    assert.ok(seen > 5);
    assert.equal(g.state, "won");
    g.continueEndless();
    run(g, 1);
    assert.equal(g.state, "playing");
});

const WILD = ["raptor", "strider", "slender", "spider", "ghost"];
for (const type of Object.keys(CREATURES).filter(t => t !== "hero" && !CREATURES[t].aquatic && !CREATURES[t].animal)) {
    for (const side of ["player", "zombies"]) {
        if ((type === "knight" || type === "archer") && side === "player") continue; // helpers are only ever good
        test(`${type} attacks when hunting ${side}`, () => {
            const g = quiet();
            g.isNight = true;
            const z = g.spawnZombie("brute", { x: 34.5, y: 20.5 });
            z.speed = 0; z.hp = 60;
            const prey = side === "player" ? g.player : z;
            // This zombie stands still looking west at the player, so nothing behind it is seen.
            const at = side === "player" ? { x: 26.5, y: 20.5 } : { x: 40.5, y: 20.5 };
            const pack = spawnCreature(g, type, at, WILD.includes(type) ? {} : { team: side === "player" ? "bad" : "good" });
            if (type === "verity") for (const c of pack) c.orb = false; // it was hit, so it shows its real self
            let hit = false;
            run(g, 25, () => {
                for (const c of pack) { c.team = side === "player" ? "bad" : "good"; c.thinkT = 9; }
                if (prey.hp < (prey === z ? 60 : 20) || prey.gone) hit = true;
            });
            assert.ok(hit, `${type} never hurt ${side}`);
        });
    }
}

test("creatures change sides at random", () => {
    const g = quiet();
    const [c] = spawnCreature(g, "strider", { x: 50.5, y: 35.5 });
    const sides = new Set();
    run(g, 120, () => { c.life = 50; c.hp = 60; keepAlive(g); g.lives = 3; sides.add(c.team); });
    assert.deepEqual([...sides].sort(), ["bad", "good"]);
});

test("a torch keeps Slenderman from draining the player", () => {
    const g = quiet();
    g.isNight = true;
    g.world.set(21, 21, B.TORCH);
    spawnCreature(g, "slender", { x: 30.5, y: 20.5 });
    run(g, 20);
    assert.equal(g.player.hp, 20);
});

test("wind pushes the player, and a wall gives shelter", () => {
    const push = wall => {
        const g = quiet();
        Object.assign(startWeather(g, "wind"), { dx: 1, dy: 0 });
        if (wall) g.world.set(19, 20, B.BRICK);
        run(g, 6);
        return g.player.x - 20.5;
    };
    assert.ok(push(false) > 1);
    assert.ok(push(true) < push(false));
});

test("snow builds up, freezes water and melts again", () => {
    const g = quiet();
    startWeather(g, "snow");
    run(g, 10);
    assert.equal(g.frozen, true);
    assert.ok(g.footing(g.player) < 0.7);
    g.weather = null; g.weatherT = 1e9;
    run(g, 15);
    assert.equal(g.snow, 0);
});

test("a tornado throws the player and rips weak walls, not obsidian", () => {
    const g = quiet();
    const w = startWeather(g, "tornado");
    w.x = 22; w.y = 20;
    for (let x = 18; x < 27; x++) { g.world.set(x, 22, B.PLANKS); g.world.set(x, 18, B.OBSIDIAN); }
    let top = 0;
    run(g, 10, () => { w.to = { x: 22, y: 20 }; top = Math.max(top, g.player.z); keepAlive(g); });
    assert.ok(top > 1);
    assert.ok(g.world.cells.filter(c => c === B.PLANKS).length < 9);
    assert.equal(g.world.cells.filter(c => c === B.OBSIDIAN).length, 9);
});

test("storm and meteors land strikes, and they announce themselves first", () => {
    for (const type of ["storm", "meteors"]) {
        const g = quiet();
        startWeather(g, type);
        let warned = false, landed = false;
        run(g, 10, () => {
            keepAlive(g);
            if (g.strikes.length) warned = true;
            if (g.fx.some(f => f.t === "zap" || f.t === "boom")) landed = true;
            g.fx.length = 0;
        });
        assert.ok(warned && landed, type);
    }
});

test("weather and creatures arrive on their own during play", () => {
    const g = new Game(plain(9), { seed: 9 });
    const weather = new Set(), wild = new Set();
    run(g, 330, () => {
        keepAlive(g); g.lives = 3;
        if (g.weather) weather.add(g.weather.type);
        g.creatures.forEach(c => wild.add(c.type));
    });
    assert.ok(weather.size >= 4, [...weather].join());
    assert.ok(wild.size >= 4, [...wild].join());
    assert.equal(Object.keys(WEATHER).length, 6);
});

test("long random games stay sane and fast", () => {
    for (const seed of [11, 12, 13]) {
        const g = new Game(plain(seed), { seed });
        const t0 = performance.now();
        run(g, 240, () => {
            g.input.x = Math.sin(g.time * 0.7); g.input.y = Math.cos(g.time * 0.43);
            g.input.sword = g.time % 2 < 1; g.input.bow = !g.input.sword;
            g.lives = 3; g.fx.length = 0;
            for (const e of [g.player, ...g.zombies, ...g.creatures]) {
                assert.ok(Number.isFinite(e.x + e.y + e.hp + e.z), `${e.kind} ${e.type}`);
                assert.ok(e.x >= 0 && e.x < W && e.y >= 0 && e.y < H);
            }
        });
        const perStep = (performance.now() - t0) / (240 / DT);
        assert.ok(perStep < 4, `step took ${perStep.toFixed(2)} ms`);
    }
});

// ── Settings ──────────────────────────────────────────────────────────

test("settings: presets match themselves, Normal is the default game, damaged data is repaired", () => {
    for (const name of Object.keys(PRESETS)) assert.equal(matchPreset(applyPreset({ ...DEFAULTS }, name)), name);
    assert.equal(matchPreset(DEFAULTS), "normal");
    assert.deepEqual({ ...cleanSettings(null), hidden: undefined }, { ...DEFAULTS, ...START, hidden: undefined }, "a new player starts with the family's settings");
    assert.equal(matchPreset(KID()), "kid");
    assert.equal(cleanSettings({ tilt: true, tiltMax: 10 }).tilt, 10, "an old on/off tilt becomes the 10° tilt");
    const s = cleanSettings({ zSpeed: 99, zCount: "x", zombies: 1, zTarget: "moon", hidden: [3, 3, 999], junk: 1 });
    const max = SECTIONS.flatMap(x => x.items).find(i => i.key === "zSpeed").max;
    assert.equal(s.zSpeed, max);
    assert.deepEqual([s.zCount, s.zombies, s.zTarget, s.hidden, s.junk], [1, true, undefined, [3], undefined]);
    for (const p of Object.values(PRESETS)) for (const k of Object.keys(p.set)) assert.ok(k in DEFAULTS, k);
});

test("the Words settings: saved as lists, never empty, taken over from the old switches, and left alone by presets", () => {
    const words = raw => { const s = cleanSettings(raw); return [s.mixerWords, s.portalWords]; };
    assert.deepEqual(words(null), [[3], [3]]);
    assert.deepEqual(words({ twoLetterSounds: true, fourLetterWords: true }), [[2, 3, 4], [3]]);
    assert.deepEqual(words({ twoLetterSounds: false, fourLetterWords: true }), [[3, 4], [3]]);
    assert.deepEqual(words({ mixerWords: [4, 2], portalWords: [3], fourLetterWords: false }), [[2, 4], [3]]);
    assert.deepEqual(words({ mixerWords: [], portalWords: [7, "3"] }), [[3], [3]]);
    const s = applyPreset(cleanSettings({ mixerWords: [2, 3, 4], portalWords: [2] }), "easy");
    assert.deepEqual([s.mixerWords, s.portalWords, matchPreset(s)], [[2, 3, 4], [2], "easy"]);
});

test("Little kid: an idle player survives the nights and never loses", () => {
    for (const seed of [1, 2, 3]) {
        const g = new Game(plain(seed), { seed, settings: KID() });
        run(g, 400, () => { g.fx.length = 0; });
        assert.equal(g.state, "won", `seed ${seed}`);
        assert.ok(g.kills > 0, "the hero fights on his own");
    }
});

test("the hero fights on his own, or with one button, but not through walls or from a bush", () => {
    const fight = (settings, setup) => {
        const g = quiet(settings);
        g.player.aim = { x: -1, y: 0 }; // looking away
        g.spawnZombie("shambler", { x: 26.5, y: 20.5 }).speed = 0;
        setup?.(g);
        run(g, 3);
        return g.kills;
    };
    assert.equal(fight({}), 0);
    assert.equal(fight({ autoFight: true }), 1);
    assert.equal(fight({ oneButton: true }), 0);
    assert.equal(fight({ oneButton: true }, g => { g.input.sword = true; }), 1);
    assert.equal(fight({ autoFight: true }, g => { for (let y = 10; y < 31; y++) g.world.set(23, y, B.OBSIDIAN); }), 0);
    assert.equal(fight({ autoFight: true }, g => g.world.set(20, 20, B.BUSH)), 0);
});

test("switches turn things off, also in the middle of a game", () => {
    const settings = { ...DEFAULTS, zombies: false, creatures: false, weather: false };
    const g = new Game(plain(4), { seed: 4, settings });
    run(g, 120, () => assert.ok(!g.weather && !g.zombies.length && !g.creatures.length));
    Object.assign(settings, { zombies: true, creatures: true, weather: true });
    let seen = { z: 0, c: 0, w: 0 };
    run(g, 60, () => { keepAlive(g); g.lives = 3; seen.z += g.zombies.length; seen.c += g.creatures.length; seen.w += g.weather ? 1 : 0; });
    assert.ok(seen.z && seen.c && seen.w, JSON.stringify(seen));
});

test("only the chosen kinds appear, and limits hold", () => {
    const only = (prefix, keep) => Object.fromEntries(Object.keys(DEFAULTS).filter(k => k.startsWith(prefix)).map(k => [k, k === prefix + keep]));
    const settings = { ...DEFAULTS, ...only("z_", "brute"), ...only("c_", "raptor"), ...only("w_", "snow"), zMax: 4, cMax: 2, cOften: 3, safe: true };
    const g = new Game(plain(6), { seed: 6, settings });
    const z = new Set(), c = new Set(), w = new Set();
    run(g, 200, () => {
        g.zombies.forEach(e => z.add(e.type)); g.creatures.forEach(e => c.add(e.type)); if (g.weather) w.add(g.weather.type);
        assert.ok(g.zombies.length <= 4 && g.creatures.length <= 2);
    });
    assert.deepEqual([[...z], [...c], [...w]], [["brute"], ["raptor"], ["snow"]]);
    for (const p of ["z_", "c_", "w_"]) for (const k of Object.keys(DEFAULTS)) if (k.startsWith(p)) settings[k] = false;
    run(g, 120); // nothing left to choose must not crash
});

test("numbers change the game: hearts, speed, damage, lives, block strength", () => {
    assert.equal(quiet({ hearts: 4 }).player.hp, 8);
    const walk = speed => { const g = quiet({ speed }); g.input.x = 1; run(g, 1); return g.player.x - 20.5; };
    assert.ok(walk(2) > walk(1) * 1.8);
    const hit = (by, settings) => { const g = quiet(settings); g.hurt(g.player, 4, by); return 20 - g.player.hp; };
    assert.deepEqual([hit("zombie", {}), hit("zombie", { zPower: 2 }), hit("creature", { cPower: 0.5 }), hit("world", { wPower: 0 }), hit("trap", { trapsHurt: false }), hit("zombie", { safe: true })], [4, 8, 2, 0, 0, 0]);
    const g = quiet({ unlimitedLives: true });
    for (let i = 0; i < 5; i++) { g.player.safe = 0; g.hurt(g.player, 999); run(g, 3); }
    assert.equal(g.state, "playing");
    const s = quiet({ bStrength: 2 });
    s.world.set(5, 5, B.PLANKS);
    assert.equal(s.damageBlock(5, 5, 40), false);
    assert.equal(s.damageBlock(5, 5, 40), true);
});

test("creatures follow the 'they attack' setting", () => {
    for (const [cHunt, kind] of [["you", "player"], ["zombies", "zombie"]]) {
        const g = quiet({ cHunt });
        g.spawnZombie("shambler", { x: 40.5, y: 30.5 }).speed = 0;
        const [c] = spawnCreature(g, "strider", { x: 30.5, y: 25.5 });
        run(g, 15, () => { c.hp = 60; c.life = 50; if (c.target) assert.equal(c.target.kind, kind); });
    }
});

// ── New blocks ────────────────────────────────────────────────────────

test("portals link up, push floors carry, speed floor is fast", () => {
    const g = quiet();
    g.world.set(22, 20, B.PORTAL);
    g.input.x = 1; run(g, 0.5);
    assert.ok(g.player.x > 21 && g.player.x < 30, "one portal alone does nothing");
    g.player.x = 20.5; g.world.set(40, 30, B.PORTAL);
    run(g, 0.45, () => { if (g.player.y > 25) g.input.x = 0; });
    assert.ok(Math.hypot(g.player.x - 40.5, g.player.y - 30.5) < 1);
    g.input.x = 0; run(g, 1);
    assert.ok(g.player.y > 25, "stays until it steps off");

    const b = quiet();
    for (let x = 18; x < 30; x++) b.world.set(x, 20, B.PUSH_RIGHT);
    run(b, 2);
    assert.ok(b.player.x > 23);
    const dash = id => { const q = quiet(); for (let x = 18; x < 40; x++) q.world.set(x, 20, id); q.input.x = 1; run(q, 1); return q.player.x; };
    assert.ok(dash(B.SPEED) > dash(AIR) + 2);
});

test("cake heals once, zap plates spare the player, music floor plays", () => {
    const g = quiet();
    g.world.set(20, 20, B.CAKE);
    run(g, 0.2);
    assert.equal(g.world.get(20, 20), B.CAKE, "kept while healthy");
    g.player.hp = 5; run(g, 0.2);
    assert.ok(g.player.hp >= 13 && g.world.get(20, 20) === AIR);
    g.world.set(20, 20, B.ZAP);
    const z = g.spawnZombie("brute", { x: 30.5, y: 30.5 }); z.speed = 0; g.world.set(30, 30, B.ZAP);
    const hp = g.player.hp, zhp = z.hp;
    run(g, 2);
    assert.ok(g.player.hp >= hp && z.hp < zhp);
    g.world.set(22, 20, B.NOTE); run(g, 0.1); g.fx.length = 0; g.player.x = 22.5; run(g, 0.5);
    assert.equal(g.fx.filter(f => f.t === "note").length, 1);
});

test("snow turret slows, cannon hits a group and no blocks", () => {
    const g = quiet();
    g.world.set(30, 20, B.SNOW_TURRET);
    const z = g.spawnZombie("brute", { x: 34.5, y: 20.5 });
    let slowed = false;
    run(g, 2, () => { if (z.web > 0) slowed = true; });
    assert.ok(slowed);
    const c = quiet();
    c.world.set(30, 20, B.CANNON); c.world.set(36, 22, B.GLASS);
    const pack = [0, 1, 2].map(i => { const e = c.spawnZombie("brute", { x: 35.5 + i * 0.4, y: 20.5 + i * 0.5 }); e.speed = 0; return e; });
    run(c, 2);
    assert.ok(pack.filter(e => e.hp < e.maxHp).length >= 2);
    assert.equal(c.world.get(36, 22), B.GLASS);
});

test("V1 conveyors and wormholes become push floors and portals", () => {
    const grid = Array.from({ length: H }, () => Array(W).fill(0));
    [8, 9, 10, 11].forEach((id, i) => { grid[1][i] = id; });
    for (const x of [10, 20]) grid[5][x] = grid[5][x + 1] = grid[6][x] = grid[6][x + 1] = 93;
    const w = worldFromV1(grid);
    assert.deepEqual([0, 1, 2, 3].map(x => w.get(x, 1)), [B.PUSH_UP, B.PUSH_DOWN, B.PUSH_LEFT, B.PUSH_RIGHT]);
    assert.equal(w.cells.filter(c => c === B.PORTAL).length, 2);
});

test("settings changed during play count for what is already there", () => {
    const g = quiet();
    const z = g.spawnZombie("brute", { x: 50.5, y: 35.5 }), hp = z.hp;
    const [c] = spawnCreature(g, "strider", { x: 5.5, y: 35.5 });
    startWeather(g, "wind");
    g.phaseT = 20;
    run(g, 0.1);
    Object.assign(g.cfg, { zHealth: 2, hearts: 15, firstDay: 50 });
    run(g, 0.1);
    assert.equal(Math.round(z.hp), Math.round(hp * 2));
    assert.deepEqual([g.player.hp, g.player.maxHp, g.phaseLen], [30, 30, 50]);
    assert.ok(g.phaseT > 35);
    Object.assign(g.cfg, { z_brute: false, creatures: false, weather: false });
    run(g, 1.2);
    assert.ok(z.gone && c.gone && !g.zombies.length && !g.creatures.length && !g.weather);
    run(g, 0.1);
    assert.equal(g.phaseLen, 50);
});

test("a save that hides every block is repaired", () => {
    assert.deepEqual(cleanSettings({ hidden: PALETTE }).hidden, []);
});

// ── Solid walls and placed creatures ───────────────────────────────────

/** An open room of obsidian around (20, 20), five cells across. */
function room(g) { for (let i = 17; i <= 23; i++) for (const [x, y] of [[i, 17], [i, 23], [17, i], [23, i]]) g.world.set(x, y, B.OBSIDIAN); }

test("nothing walks, floats or flies through a wall that holds", () => {
    for (const type of ["raptor", "strider", "spider", "ghost", "slender", "knight"]) {
        const g = quiet({ zBreak: 0 });
        room(g);
        const pack = spawnCreature(g, type, { x: 30.5, y: 20.5 }, { team: "bad" });
        run(g, 20, () => { keepAlive(g); for (const c of pack) assert.ok(Math.abs(c.x - 20) > 3 || Math.abs(c.y - 20) > 3, `${type} got in`); });
    }
    const g = quiet({ zBreak: 0 });
    room(g);
    g.launch(g.player, 12, 0, 9); // thrown hard at the wall
    run(g, 1.5);
    assert.ok(g.player.x < 23, "the player is not thrown over a wall");
});

test("obsidian cannot be broken by monsters, zombies, bombs or storms", () => {
    const g = quiet({ zBreak: 3 });
    room(g);
    const count = () => g.world.cells.filter(c => c === B.OBSIDIAN).length;
    const all = count();
    for (const type of ["brute", "brute", "shambler"]) g.spawnZombie(type, { x: 28.5, y: 20.5 });
    for (const type of ["raptor", "knight", "warden", "siren"]) if (CREATURES[type]) spawnCreature(g, type, { x: 30.5, y: 22.5 }, { team: "bad" });
    g.explode(24.5, 20.5, 4, 20, 500);
    assert.equal(g.damageBlock(23, 19, 1e6), false);
    g.breakBlock(23, 21);
    run(g, 30, () => keepAlive(g));
    assert.equal(count(), all, "every obsidian block is still there");
});

test("good helpers walk around walls and never break them", () => {
    const g = quiet();
    g.world.set(60, 2, AIR);
    for (let y = 10; y < 31; y++) g.world.set(30, y, B.PLANKS);
    const z = g.spawnZombie("shambler", { x: 36.5, y: 20.5 }); z.speed = 0;
    spawnCreature(g, "knight", { x: 24.5, y: 20.5 }, { team: "good" });
    run(g, 30, () => keepAlive(g));
    assert.ok(z.gone, "the knight went round and won");
    for (let y = 10; y < 31; y++) assert.equal(g.world.get(30, y), B.PLANKS);
});

test("a world with placed bad guys is a battle; beating them all turns it into a normal endless game", () => {
    const w = new World();
    w.setUnit(10, 10, "knight"); w.setUnit(12, 10, "archer"); w.setUnit(20, 10, "shambler"); w.setUnit(21, 12, "spider");
    const g = new Game(w, { seed: 3, settings: { ...DEFAULTS } });
    assert.ok(g.battle && g.player.absent && g.player.dead);
    assert.deepEqual([g.zombies.length, g.creatures.length], [1, 3]);
    run(g, 120, () => { if (g.battle) assert.ok(g.zombies.every(z => z.placed), "nobody else came during the battle"); });
    assert.ok(g.cleared ? g.state === "playing" && !g.battle && g.endless : g.state === "lost", `state ${g.state}`);
    if (g.cleared) { // now zombies come at night and the game never stops on its own
        g.isNight = false; g.phaseT = 0.1;
        run(g, 20);
        assert.equal(g.state, "playing");
        assert.ok(g.zombies.some(z => !z.placed), "zombies came");
    }
});

test("the placed hero is played; you can watch without one", () => {
    const w = new World();
    w.setUnit(5, 6, "hero"); w.setUnit(30, 6, "hero"); // only one hero
    assert.deepEqual(w.units, [{ id: "hero", x: 30, y: 6 }]);
    const g = new Game(w, { seed: 1, settings: { ...DEFAULTS } });
    assert.deepEqual([g.player.x, g.player.y, g.battle, g.player.absent], [30.5, 6.5, false, false]);

    const v = new World(); v.setUnit(9, 9, "brute");
    const s = new Game(v, { seed: 1, settings: { ...DEFAULTS } });
    s.world.set(30, 30, B.OBSIDIAN);
    s.input.x = 1; run(s, 3);
    assert.ok(s.player.x > 30, "the view moves, through walls");
    assert.equal(s.zombies[0].hp, s.zombies[0].maxHp, "nobody fights the brute");
});

test("creatures are placed only while building, are saved, and blocks replace them", () => {
    const b = new Game(new World(), { mode: "build", settings: { ...DEFAULTS } });
    assert.ok(b.place(4, 4, "ghost") && b.place(5, 4, "hero"));
    b.step(DT);
    assert.equal(b.creatures.length, 2, "shown while building");
    b.world.set(6, 6, B.BRICK);
    assert.equal(b.place(6, 6, "knight"), false, "not inside a wall");
    assert.ok(b.place(4, 4, B.BRICK));
    assert.deepEqual(b.world.units, [{ id: "hero", x: 5, y: 4 }]);
    assert.ok(b.remove(5, 4) && b.world.units.length === 0);
    b.place(7, 7, "runner");
    const back = deserialize(JSON.parse(JSON.stringify(serialize(b.world))));
    assert.deepEqual(back.units, [{ id: "runner", x: 7, y: 7 }]);
    assert.deepEqual(deserialize({ ...serialize(b.world), units: [{ id: "x", x: 1, y: 1 }, { id: "brute", x: 1.5, y: 2 }, "junk"] }).units, []);
    assert.deepEqual(deserialize({ ...serialize(b.world), units: undefined }).units, [], "old saves still open");
    const g = quiet();
    assert.equal(g.place(9, 9, "knight"), false, "not during play");
});

test("the player and turrets never hurt good creatures", () => {
    const g = quiet();
    const [k] = spawnCreature(g, "knight", { x: 21.3, y: 20.5 }, { team: "good" });
    g.world.set(25, 20, B.TURRET);
    g.input.sword = true;
    run(g, 2, () => { k.vx = k.vy = 0; });
    assert.equal(k.hp, k.maxHp);
});

test("wide bodies cannot slip through one block; the builder flies over walls", () => {
    for (const y of [20.5, 20.45]) {
        const g = quiet();
        g.world.set(30, 20, B.OBSIDIAN);
        const [w] = spawnCreature(g, "strider", { x: 26.5, y }, { team: "bad" });
        run(g, 3, () => { g.drive(w, 4, 0, DT); assert.ok(w.x < 30 - 0.4 || w.y !== y, `got to ${w.x}`); });
    }
    const b = new Game(new World(), { mode: "build", settings: { ...DEFAULTS } });
    b.player.x = 10.5; b.player.y = 10.5;
    for (let y = 0; y < H; y++) b.world.set(13, y, B.BRICK);
    b.input.x = 1; run(b, 1);
    assert.ok(b.player.x > 14);
});

test("good guys go for bad guys they can reach; bad guys alone are only watched", () => {
    const g = quiet();
    room(g); // a zombie shut in, and a free one further away
    const pen = g.spawnZombie("shambler", { x: 20.5, y: 20.5 }); pen.speed = 0;
    const free = g.spawnZombie("shambler", { x: 45.5, y: 30.5 }); free.speed = 0;
    g.player.x = 5.5; g.player.y = 5.5;
    spawnCreature(g, "knight", { x: 26.5, y: 20.5 }, { team: "good" });
    run(g, 40, () => keepAlive(g));
    assert.ok(free.gone && !pen.gone);
    const w = new World(); w.setUnit(5, 5, "brute");
    const s = new Game(w, { seed: 2, settings: { ...DEFAULTS } });
    run(s, 2);
    assert.deepEqual([s.battle, s.state, s.player.absent], [false, "playing", true]);
});

test("strange saved creature names are ignored", () => {
    const w = new World(undefined, [{ id: "constructor", x: 1, y: 1 }, { id: "__proto__", x: 2, y: 2 }, { id: "toString", x: 3, y: 3 }, { id: "ghost", x: 4, y: 4 }]);
    assert.deepEqual(w.units.map(u => u.id), ["ghost"]);
    run(new Game(w, { seed: 1, settings: { ...DEFAULTS } }), 1);
});

// ── Monsters and legends ──────────────────────────────────────────────

test("every monster and legend can be placed on both sides, as many legends as you like", () => {
    const w = new World();
    const monsters = UNITS.filter(u => u.kind === "creature" && u.team !== "wild" && !["knight", "archer", "raptor", "strider", "spider", "ghost"].includes(u.type));
    assert.equal(monsters.length, 52, "26 monsters, good and bad");
    for (const u of monsters) assert.ok(UNIT[u.id].team === "good" ? u.id.startsWith("good_") : !u.id.startsWith("good_"));
    assert.ok(w.setUnit(5, 5, "warden") && w.setUnit(7, 5, "good_dragon"));
    for (let i = 0; i < 30; i++) assert.ok(w.setUnit(10 + i, 9, i % 2 ? "kraken" : "good_tremorzilla"), "legend " + i);
    assert.equal(new World(undefined, ["warden", "wither", "dragon"].map((id, i) => ({ id, x: i, y: 1 }))).units.length, 3);
});

test("sea legends bring a pond and stay in the water", () => {
    const b = new Game(new World(), { mode: "build", settings: { ...DEFAULTS } });
    assert.ok(b.place(20, 20, "leviathan"));
    assert.equal(b.world.get(20, 20), B.WATER);
    assert.equal(b.world.get(22, 20), B.WATER);
    b.world.setUnit(30, 20, "good_knight") || b.world.setUnit(30, 20, "knight");
    const g = new Game(new World(b.world.cells, b.world.units), { seed: 1, settings: { ...DEFAULTS } });
    const lev = g.creatures.find(c => c.type === "leviathan");
    run(g, 15, () => assert.ok([B.WATER, B.ICE].includes(g.world.get(Math.floor(lev.x), Math.floor(lev.y))), "left the water"));
});

test("the stalker and the angel freeze while watched", () => {
    for (const type of ["stalker", "angel"]) {
        const g = quiet();
        const [m] = spawnCreature(g, type, { x: 28.5, y: 20.5 }, { team: "bad" });
        g.player.aim = { x: 1, y: 0 }; // looking at it
        run(g, 2);
        assert.ok(Math.abs(m.x - 28.5) < 0.05, `${type} moved while watched`);
        g.player.aim = { x: -1, y: 0 }; // looking away
        run(g, 1);
        assert.ok(m.x < 27.5, `${type} did not come closer`);
    }
});

test("fliers cross walls; walkers among the monsters do not", () => {
    const g = quiet({ zBreak: 0 });
    room(g);
    const [d] = spawnCreature(g, "dragon", { x: 30.5, y: 20.5 }, { team: "bad" });
    const [k] = spawnCreature(g, "rake", { x: 30.5, y: 26.5 }, { team: "bad" });
    let over = false;
    run(g, 15, () => { keepAlive(g); if (Math.abs(d.x - 20) < 2.5 && Math.abs(d.y - 20) < 2.5) over = true; assert.ok(Math.abs(k.x - 20) > 3 || Math.abs(k.y - 20) > 3, "the rake got in"); });
    assert.ok(over, "the dragon flew over the wall");
});

test("big bodies fit a one-block gap and never stand inside a block", () => {
    for (const type of ["tremorzilla", "sirenhead", "strider", "monstrosity"]) {
        const g = quiet({ zBreak: 0 });
        for (let y = 0; y < H; y++) if (y !== 20) g.world.set(25, y, B.OBSIDIAN);
        const [m] = spawnCreature(g, type, { x: 30.5, y: 22.5 }, { team: "bad" });
        g.player.x = 15.5; g.player.y = 20.5;
        run(g, 25, () => { keepAlive(g); assert.ok(!BLOCKS[g.world.get(Math.floor(m.x), Math.floor(m.y))].solid); });
        assert.ok(m.x < 25, `${type} did not get through the gap`);
    }
});

test("Verity stays a harmless smiling orb until it is hit", () => {
    const g = quiet();
    const [v] = spawnCreature(g, "verity", { x: 30.5, y: 20.5 }, { team: "bad" });
    const hp = g.player.hp;
    run(g, 40);
    assert.equal(v.orb, true, "it never changes by itself");
    assert.equal(g.player.hp, hp, "the orb never hurts");
    g.hurt(v, 2, "player");
    run(g, 0.2);
    assert.equal(v.orb, false, "a hit wakes it");
    run(g, 6);
    assert.ok(g.player.hp < hp, "then it hunts");
});

test("Slenderman blinks closer and grabs, but keeps away from a torch", () => {
    const g = quiet();
    const [s] = spawnCreature(g, "slenderman", { x: 44.5, y: 20.5 }, { team: "bad" });
    const hp = g.player.hp;
    run(g, 12, () => { g.player.x = 30.5; g.player.y = 20.5; });
    assert.ok(g.player.hp < hp, "he grabbed");
    const t = quiet();
    t.world.set(31, 21, B.TORCH);
    const [s2] = spawnCreature(t, "slenderman", { x: 44.5, y: 20.5 }, { team: "bad" });
    const hp2 = t.player.hp;
    run(t, 12, () => { t.player.x = 30.5; t.player.y = 20.5; assert.ok(Math.hypot(s2.x - 30.5, s2.y - 20.5) > 3.5 || s2 === s, "came close to the torch"); });
    assert.equal(t.player.hp, hp2, "the torch kept him away");
});

test("Falsity floats through walls; Siren Head wails and makes everyone near slow", () => {
    const g = quiet({ zBreak: 0 });
    room(g);
    g.player.x = 20.5; g.player.y = 20.5;
    const [f] = spawnCreature(g, "falsity", { x: 30.5, y: 20.5 }, { team: "bad" });
    const hp = g.player.hp;
    run(g, 8, () => { g.player.x = 20.5; g.player.y = 20.5; });
    assert.ok(g.player.hp < hp, "Falsity got into the room");
    const h = quiet();
    const [s] = spawnCreature(h, "sirenhead", { x: 26.5, y: 20.5 }, { team: "bad" });
    let slowed = false;
    run(h, 2, () => { if (h.player.web > 0) slowed = true; });
    assert.ok(slowed && s.wail >= 0, "the wail slowed the hero");
});

test("a dragon battle ends, and good fliers cross walls to reach bad guys", () => {
    const battle = (ids, walls) => {
        const w = new World();
        if (walls) for (let y = 0; y < H; y++) { w.set(30, y, B.OBSIDIAN); w.set(31, y, B.OBSIDIAN); }
        const b = new Game(w, { mode: "build", seed: 3 });
        ids.forEach(([id, x, y]) => assert.ok(b.place(x, y, id), id));
        const g = new Game(w, { seed: 3, settings: { ...DEFAULTS, zBreak: 0.001 } });
        for (let i = 0; i < 60 * 120 && g.state === "playing" && !g.cleared; i++) g.step(1 / 60);
        return g.cleared ? "won" : g.state;
    };
    assert.notEqual(battle([["dragon", 24, 20], ["knight", 32, 19], ["knight", 32, 20], ["knight", 32, 21]]), "playing");
    assert.equal(battle([["good_wither", 24, 20], ["shambler", 40, 19], ["shambler", 40, 20]], true), "won");
    assert.equal(battle([["good_dragon", 24, 20], ["shambler", 40, 19], ["shambler", 40, 20]], true), "won");
});

test("a world full of legends still plays fast", () => {
    const b = new Game(new World(), { mode: "build", seed: 2 });
    const legends = UNITS.filter(u => u.legend && !u.aquatic).map(u => u.id);
    for (let i = 0; i < 120; i++) assert.ok(b.place(4 + (i % 20) * 3, 4 + Math.floor(i / 20) * 6, legends[i % legends.length]));
    const g = new Game(new World(b.world.cells, b.world.units), { seed: 2, settings: { ...DEFAULTS } });
    const t0 = performance.now();
    run(g, 10);
    const ms = (performance.now() - t0) / (10 / DT);
    console.log(`# a step with 120 legends: ${ms.toFixed(2)} ms`);
    assert.ok(ms < 12, `a step took ${ms.toFixed(2)} ms`);
});
test("bad guys break into a brick room, even on Little kid, and good guys never break walls", () => {
    for (const [id, team] of [["shambler", "bad"], ["warden", "bad"], ["good_knocker", "good"]]) {
        const w = new World();
        for (let x = 28; x <= 34; x++) for (let y = 17; y <= 23; y++) if (x === 28 || x === 34 || y === 17 || y === 23) w.set(x, y, B.BRICK);
        const b = new Game(w, { mode: "build", seed: 2 });
        b.place(31, 20, team === "bad" ? "hero" : "shambler"); b.place(12, 20, id);
        const g = new Game(w, { seed: 2, settings: { ...DEFAULTS, ...PRESETS.kid.set } });
        let broken = false, goodSmash = false;
        const follow = g.follow.bind(g);
        g.follow = (e, f, body, speed, smash, dt) => { if (e.team === "good" && smash > 0) goodSmash = true; return follow(e, f, body, speed, smash, dt); };
        if (team === "good") { run(g, 40); assert.equal(goodSmash, false, "a good guy tried to break a wall"); continue; }
        for (let i = 0; i < 60 * 40 && !broken; i++) {
            g.step(1 / 60);
            for (let y = 17; y <= 23 && !broken; y++) if (w.get(28, y) !== B.BRICK) broken = true;
        }
        assert.ok(broken, `${id} never broke in`);
    }
});

test("changing creature health mid-game does not wake Verity", () => {
    const g = quiet();
    const [v] = spawnCreature(g, "verity", { x: 30.5, y: 20.5 }, { team: "bad" });
    run(g, 0.5);
    g.cfg.cHealth = (g.cfg.cHealth ?? 1) / 2;
    run(g, 1);
    assert.equal(v.orb, true);
});

test("a new random world has every block, a hero, and good and bad guys of every sort", () => {
    const sorts = new Set();
    for (let seed = 1; seed <= 12; seed++) {
        const w = generateWorld(seed), have = new Set(w.cells);
        assert.deepEqual(PALETTE.filter(id => !have.has(id) && !BLOCKS[id].mixer), [], `seed ${seed}: every block`);
        assert.equal(w.cells.filter(id => BLOCKS[id]?.mixer).length, 1, `seed ${seed}: one mixer`);
        assert.equal(w.units.filter(u => u.id === "hero").length, 1);
        assert.ok(w.units.some(u => UNIT[u.id].team === "good" && u.id !== "hero") && w.units.some(u => UNIT[u.id].team === "bad"));
        for (const u of w.units) { sorts.add(u.id); assert.ok(!BLOCKS[w.get(u.x, u.y)].solid, `${u.id} inside a block`); }
        if (seed <= 3) assert.deepEqual(new World(w.cells, w.units).units, w.units, "a reload keeps every guy");
    }
    assert.ok(sorts.size > 40, `only ${sorts.size} sorts in 12 worlds`);
    const g = new Game(generateWorld(1), { seed: 1, settings: KID() });
    run(g, 400, () => { g.fx.length = 0; });
    // The big map has bad guys far out to find; the ones round home are beaten, and the game goes on.
    const home = { x: W / 2, y: H / 2 }, near = g.creatures.filter(e => !e.gone && !e.dead && e.team === "bad" && Math.hypot(e.x - home.x, e.y - home.y) < 20);
    assert.ok(near.length <= 1, `the bad guys round home are beaten (left: ${near.map(e => e.type)})`); // a sea monster may still be in its pond
    assert.equal(g.state, "playing");
});

test("there is no limit on how many fighters are placed", () => {
    const w = new World();
    for (let i = 0; i < 400; i++) assert.ok(w.setUnit(i % 60, Math.floor(i / 60), i % 2 ? "shambler" : "good_hound"));
    assert.equal(new World(w.cells, w.units).units.length, 400, "a reload keeps them all");
});

test("new worlds get a random ground look, kept when saved", () => {
    const looks = new Set();
    for (let seed = 1; seed <= 30; seed++) looks.add(generateWorld(seed).ground);
    assert.ok(looks.size >= 5, [...looks].join());
    const w = generateWorld(4), back = deserialize(JSON.parse(JSON.stringify(serialize(w))));
    assert.equal(back.ground, w.ground);
    assert.equal(new World().ground, "grass");
    assert.equal(deserialize({ ...serialize(w), ground: "moon" }).ground, "grass", "an unknown look falls back");
});

// ── Animals ───────────────────────────────────────────────────────────

test("animals go only where they live: fish in water, farm animals on dry land, birds anywhere open", () => {
    const b = new Game(new World(), { mode: "build", settings: { ...DEFAULTS } });
    b.world.set(10, 10, B.WATER); b.world.set(11, 10, B.WATER); b.world.set(12, 10, B.LAVA);
    for (const id of ["piranha", "orca", "whale"]) {
        assert.equal(b.placeProblem(20, 20, id), "habitat", `${id} on grass`);
        assert.ok(b.place(10, 10, id), `${id} in water`);
    }
    for (const id of ["dog", "cat", "cow", "pig", "sheep", "chicken", "horse"]) {
        assert.equal(b.placeProblem(11, 10, id), "habitat", `${id} in water`);
        assert.equal(b.placeProblem(12, 10, id), "habitat", `${id} in lava`);
        assert.ok(b.place(20, 20, id), `${id} on grass`);
    }
    assert.ok(b.place(11, 10, "bird") && b.place(30, 30, "eagle"), "birds over water or land");
    b.world.set(31, 31, B.BRICK);
    assert.equal(b.placeProblem(31, 31, "bird"), "occupied", "not inside a block");
    // Water poured under a cow, or a wall built on it, takes the cow away.
    assert.ok(b.place(25, 25, "cow") && b.place(25, 25, B.WATER));
    assert.equal(b.world.unitAt(25, 25), null);
    assert.ok(b.place(26, 25, "pig") && b.place(26, 25, B.BRICK));
    assert.equal(b.world.unitAt(26, 25), null);
    assert.ok(b.place(27, 25, "dog") && b.place(27, 25, B.FLOWERS) && b.world.unitAt(27, 25), "flowers are fine");
});

test("animals are on nobody's side and keep to where they live", () => {
    const w = new World();
    for (let y = 5; y < 15; y++) for (let x = 5; x < 20; x++) w.set(x, y, B.WATER);
    for (const [id, x, y] of [["whale", 10, 9], ["orca", 15, 7], ["piranha", 7, 12], ["cow", 25, 9], ["sheep", 22, 6], ["chicken", 21, 12], ["bird", 30, 20], ["dog", 34, 20], ["horse", 20, 16]]) assert.ok(w.setUnit(x, y, id), id);
    w.setUnit(36, 20, "hero");
    const g = new Game(w, { seed: 2, settings: { ...DEFAULTS, zombies: false, creatures: false } });
    assert.ok(!g.battle, "animals alone make no battle");
    const animals = g.creatures.filter(c => c.team === "wild");
    assert.equal(animals.length, 14, "three piranhas, three birds and two chickens");
    assert.ok(animals.every(a => !g.foes().includes(a) && !g.goodies().includes(a)));
    const wet = a => [B.WATER, B.ICE].includes(g.world.get(Math.floor(a.x), Math.floor(a.y)));
    run(g, 30, () => {
        for (const a of animals) {
            if (["piranha", "orca", "whale"].includes(a.type)) assert.ok(wet(a), `${a.type} left the water`);
            else if (!CREATURES[a.type].flier) assert.ok(!wet(a), `${a.type} walked into water`);
        }
    });
    assert.ok(Math.hypot(animals.find(a => a.type === "dog").x - g.player.x, animals.find(a => a.type === "dog").y - g.player.y) < 4, "the dog follows the hero");
    assert.ok(animals.every(a => a.hp === a.maxHp), "nobody hurt an animal");
    assert.equal(g.state, "playing");
});

test("piranhas nip anyone who steps into their water", () => {
    const g = quiet();
    for (let y = 18; y < 24; y++) for (let x = 28; x < 34; x++) g.world.set(x, y, B.WATER);
    spawnCreature(g, "piranha", { x: 31.5, y: 20.5 }, { team: "wild" });
    const hp = g.player.hp;
    run(g, 6, () => { g.player.x = 29.5; g.player.y = 20.5; });
    assert.ok(g.player.hp < hp);
});

test("a random world also holds animals, each where it lives", () => {
    const kinds = new Set();
    for (let seed = 1; seed <= 6; seed++) {
        const w = generateWorld(seed);
        for (const u of w.units) if (UNIT[u.id].team === "wild") {
            kinds.add(UNIT[u.id].habitat);
            const cell = w.get(u.x, u.y);
            if (UNIT[u.id].habitat === "water") assert.equal(cell, B.WATER, `${u.id} not in water`);
            if (UNIT[u.id].habitat === "land") assert.ok(cell !== B.WATER && cell !== B.LAVA, `${u.id} not on land`);
        }
    }
    assert.deepEqual([...kinds].sort(), ["air", "land", "water"]);
});

// ── The hand and the Monster Mixer ───────────────────────────────────

const emptyWorld = () => new World(undefined, []);
const playing = w => new Game(w, { seed: 5, settings: KID() });

test("the hand picks a creature up, holds it still, and puts it down; a fish dropped on land goes back", () => {
    const w = emptyWorld();
    for (let x = 10; x < 14; x++) for (let y = 10; y < 13; y++) w.set(x, y, B.WATER);
    const g = playing(w);
    const [cow] = spawnCreature(g, "cow", { x: 5.5, y: 5.5 }, { team: "wild" });
    assert.equal(g.grabAt(5.5, 5.1), cow, "aim at the body");
    assert.ok(g.grab(cow));
    g.holdAt(cow, 20.5, 20.5);
    run(g, 1);
    assert.deepEqual([cow.x, cow.y], [20.5, 20.5], "it does nothing while held");
    assert.ok(!g.goodies().includes(cow) && !g.foes().includes(cow));
    assert.equal(g.drop(cow, 20.5, 20.5), null);
    assert.equal(cow.held, null);
    assert.equal(cow.z, 0);
    const [fish] = spawnCreature(g, "piranha", { x: 11.5, y: 11.5 }, { team: "wild" });
    g.grab(fish);
    g.holdAt(fish, 30.5, 30.5);
    assert.equal(g.drop(fish, 30.5, 30.5), "habitat");
    assert.deepEqual([fish.x, fish.y], [11.5, 11.5], "back in its water");
    assert.equal(g.grabAt(40, 40), null, "nothing there");
});

test("only one mixer fits on a map: placing another moves it; it is a tool, not on a page", () => {
    const g = new Game(emptyWorld(), { mode: "build", seed: 1, settings: KID() });
    assert.ok(g.place(5, 5, B.MIXER));
    assert.ok(g.place(9, 9, B.MIXER));
    assert.equal(g.world.cells.filter(id => BLOCKS[id]?.mixer).length, 1);
    assert.equal(g.world.get(9, 9), B.MIXER);
    assert.ok(!PALETTE.includes(B.MIXER));
    assert.equal(BLOCKS.filter(d => d?.mixer).length, 1, "only the 2-funnel mixer");
});

test("an old map with a Mega Mixer gets a normal Mixer in its place", () => {
    const data = serialize(emptyWorld());
    data.cells[10 * W + 10] = 60;
    assert.equal(deserialize(data).get(10, 10), B.MIXER);
});

test("feeding the mixer: when full it asks for a sound with 5 coins; a wrong coin goes back; the right one makes a mixed monster", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    assert.equal(g.mixer.need, 2);
    const [cow] = spawnCreature(g, "cow", { x: 10.5, y: 10.5 }, { team: "wild" });
    const [slender] = spawnCreature(g, "slenderman", { x: 12.5, y: 10.5 }, { team: "bad" });
    g.grab(cow);
    assert.equal(g.drop(cow, 15.5, 15.5), null, "too far from the mixer: just put down");
    g.grab(cow);
    assert.equal(g.drop(cow, 20.5, 19.6), "fed");
    assert.ok(cow.gone);
    assert.equal(g.mixer.sound, null, "not full yet");
    g.grab(slender);
    assert.equal(g.drop(slender, 20.6, 20.2), "fed");
    const m = g.mixer;
    assert.ok(SOUNDS.some(s => s.letters === m.sound));
    assert.equal(m.coins.length, 5);
    assert.ok(m.coins.includes(m.sound));
    const like = l => SOUNDS.find(s => s.letters === l).like ?? l;
    assert.equal(new Set(m.coins.map(like)).size, 5, "no two coins sound the same");
    assert.ok(g.fx.some(f => f.t === "mixer-sound" && f.letters === m.sound));
    const [hen] = spawnCreature(g, "chicken", { x: 8.5, y: 8.5 }, { team: "wild" });
    g.grab(hen);
    assert.notEqual(g.drop(hen, 20.5, 19.6), "fed", "full");
    const wrong = m.coins.find(k => k !== m.sound);
    assert.equal(g.payCoin(wrong), "wrong");
    assert.ok(m.alarmT > 0, "a red alarm rings");
    assert.equal(g.payCoin(m.sound), null, "no coins while it rings");
    const before = [...m.coins].sort().join();
    run(g, 2.2, keepAlive);
    assert.equal(m.alarmT <= 0 && [...m.coins].sort().join(), before, "the same five coins come back, the wrong one too");
    assert.ok(g.fx.some(f => f.t === "mixer-sound" && f.again), "it says the sound again");
    assert.equal(m.slots.length, 2, "one wrong coin keeps what is inside");
    assert.ok(g.fx.some(f => f.t === "coin-wrong" && f.letters === wrong));
    assert.equal(g.payCoin("zz"), null, "not a coin on offer");
    assert.equal(g.payCoin(m.sound), "right");
    assert.equal(g.payCoin(m.sound), null, "already mixing");
    run(g, 3, keepAlive);
    const mutant = g.creatures.find(c => c.type === "mutant");
    assert.ok(mutant, "out it comes");
    assert.ok(["good", "bad"].includes(mutant.team));
    assert.deepEqual(mutant.parts.map(p => p.type), ["cow", "slenderman"]);
    assert.match(mutant.name, mutant.team === "bad" ? /^Evil ((Tiny|Giant|Colossal) )?(The )?[A-Z][a-z]+ Cowman$/ : /^((Tiny|Giant|Colossal) )?(The )?[A-Z][a-z]+ Cowman$/);
    assert.ok(mutant.size >= 0.35 && mutant.size <= 10 && mutant.look, "a random size and look");
    const base = (CREATURES.cow.hp + CREATURES.slenderman.hp) * 1.2;
    assert.equal(mutant.maxHp, Math.round(Math.min(4000, base * mutant.size ** 0.9)));
    assert.deepEqual([m.slots.length, m.sound, m.coins.length], [0, null, 0]);
    g.grab(mutant);
    assert.notEqual(g.drop(mutant, 20.5, 19.6), "fed", "a mixed monster is not mixed again");
});

test("a creature can be taken back out of the mixer, and a broken mixer lets everyone out", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    assert.equal(g.mixer.need, 2);
    const [dog] = spawnCreature(g, "dog", { x: 10.5, y: 10.5 }, { team: "wild" });
    g.grab(dog); g.drop(dog, 20.5, 19.6);
    assert.equal(g.unfeed(0), dog);
    assert.ok(!dog.gone && g.creatures.includes(dog));
    assert.ok(dog.y > 20, "it comes out in front");
    g.grab(dog); g.drop(dog, 20.5, 19.6);
    g.step(DT);
    assert.ok(!g.creatures.includes(dog), "inside");
    g.breakBlock(20, 20);
    g.step(DT);
    assert.equal(g.mixer, null);
    assert.ok(g.creatures.includes(dog) && !dog.gone, "let out");
});

test("blocks go into the mixer too: a tree and TNT make a monster; a block comes back out next to the machine", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    assert.equal(g.feedBlock(B.TREE, 30.5, 30.5), false, "too far away");
    assert.equal(g.feedBlock(B.MIXER, 20.5, 19.5), false, "not a mixer into a mixer");
    assert.ok(g.feedBlock(B.STONE ?? B.COBBLE, 20.5, 19.5));
    assert.equal(g.mixer.slots[0].kind, "block");
    assert.ok(g.fx.some(f => f.t === "feed" && f.kind === "block"));
    const back = g.unfeed(0);
    assert.equal(back.kind, "block");
    assert.equal(g.world.cells.filter(id => id === (B.STONE ?? B.COBBLE)).length, 1, "put down next to the machine");
    assert.ok(g.feedBlock(B.TREE, 20.5, 19.5));
    assert.ok(g.feedBlock(B.TNT, 20.5, 19.5));
    assert.equal(g.feedBlock(B.BRICK, 20.5, 19.5), false, "full");
    const m = g.mixer;
    assert.ok(m.sound && m.coins.length === 5);
    g.payCoin(m.sound);
    run(g, 3, keepAlive);
    const mutant = g.creatures.find(c => c.type === "mutant");
    assert.ok(mutant, "out it comes");
    assert.deepEqual(mutant.parts.map(p => [p.kind, p.type]), [["block", B.TREE], ["block", B.TNT]]);
    assert.ok(mutant.maxHp > 0 && mutant.name.length > 0);
});

test("two wrong coins: after the alarm the mixer spits out everything that went in, to start over", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    const [cow] = spawnCreature(g, "cow", { x: 10.5, y: 10.5 }, { team: "wild" });
    g.grab(cow); g.drop(cow, 20.5, 19.6);
    assert.ok(g.feedBlock(B.TREE, 20.5, 19.5));
    const m = g.mixer, wrong = () => m.coins.find(k => k !== m.sound);
    g.payCoin(wrong());
    run(g, 2.2, keepAlive);
    assert.equal(m.slots.length, 2);
    g.payCoin(wrong());
    assert.equal(g.unfeed(0), null, "nothing comes out by hand while it rings");
    run(g, 2.2, keepAlive);
    assert.ok(g.fx.some(f => f.t === "toss"));
    assert.deepEqual([m.slots.length, m.sound, m.coins.length, m.wrong], [0, null, 0, 0], "empty: start over");
    assert.ok(!cow.gone && g.creatures.includes(cow), "the cow is back out");
    run(g, 2, keepAlive);
    assert.ok(Math.hypot(cow.x - 20.5, cow.y - 20.5) > 1 && cow.z === 0, "thrown clear, and landed");
    assert.equal(g.world.cells.filter(id => id === B.TREE).length, 1, "the tree landed next to the machine");
    assert.equal(g.world.get(20, 20), B.MIXER);
    g.grab(cow);
    assert.equal(g.drop(cow, 20.5, 19.6), "fed", "and it can be fed again");
});

test("the mixer makes friends and evil monsters", () => {
    const teams = { good: 0, bad: 0 };
    for (let seed = 1; seed <= 40; seed++) {
        const w = emptyWorld();
        w.set(20, 20, B.MIXER);
        const g = new Game(w, { seed, settings: KID() });
        for (const type of ["cow", "dog"]) { const [e] = spawnCreature(g, type, { x: 10.5, y: 10.5 }, { team: "wild" }); g.grab(e); g.drop(e, 20.5, 19.6); }
        g.payCoin(g.mixer.sound);
        run(g, 3, keepAlive);
        const c = g.creatures.find(c => c.type === "mutant");
        teams[c.team]++;
        assert.equal(c.name.startsWith("Evil "), c.team === "bad");
    }
    assert.ok(teams.good > teams.bad && teams.bad > 3, JSON.stringify(teams));
});

test("the black hole: one per map, in the tools row; bones are a block on the Nature page", () => {
    const g = new Game(emptyWorld(), { mode: "build", seed: 1, settings: KID() });
    assert.ok(g.place(5, 5, B.BLACK_HOLE));
    assert.ok(g.place(9, 9, B.BLACK_HOLE));
    assert.equal(g.world.cells.filter(id => id === B.BLACK_HOLE).length, 1);
    assert.ok(g.place(12, 12, B.MIXER), "a mixer still fits next to it");
    assert.ok(!PALETTE.includes(B.BLACK_HOLE) && PALETTE.includes(B.BONES) && BLOCKS[B.BONES].group === "Nature");
    const [cow] = spawnCreature(g, "cow", { x: 11.5, y: 9.5 }, { team: "wild" });
    run(g, 2);
    assert.ok(!cow.gone, "while building it pulls nobody");
});

test("the black hole pulls in whoever comes close and spits out bones; the hero is only thrown back out", () => {
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    const g = playing(w);
    g.player.x = 40.5; g.player.y = 30.5;
    const [cow] = spawnCreature(g, "cow", { x: 22.3, y: 20.5 }, { team: "wild" });
    const [far] = spawnCreature(g, "pig", { x: 24.5, y: 20.5 }, { team: "wild" });
    const zombie = g.spawnZombie("shambler", { x: 20.5, y: 22.2 });
    const start = dist(cow, { x: 20.5, y: 20.5 });
    run(g, 0.5, keepAlive);
    assert.ok(cow.gone || dist(cow, { x: 20.5, y: 20.5 }) < start, "pulled closer");
    run(g, 6, keepAlive);
    assert.ok(cow.gone && (zombie?.gone ?? true), "swallowed");
    assert.ok(!far.gone, "outside the halo: not pulled");
    assert.ok(g.fx.some(f => f.t === "swallow" && f.type === "cow"));
    run(g, 2.5, keepAlive);
    const out = g.fx.filter(f => f.t === "toss" && f.hole).length;
    assert.ok(out >= 2, `out came bones, blocks or treasures: ${out}`);
    // The hero is pulled too, but only spun and thrown back out.
    g.player.x = 22.5; g.player.y = 20.5; g.player.hp = 10;
    run(g, 4, () => { keepAlive(g); });
    assert.ok(!g.player.dead && !g.player.gone, "never eaten");
    assert.ok(g.fx.some(f => f.t === "hole-throw"), "thrown out");
});

test("monsters and blocks dropped on the black hole with the hand are recycled into bones", () => {
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    const g = playing(w);
    const [dog] = spawnCreature(g, "dog", { x: 35.5, y: 30.5 }, { team: "wild" });
    g.grab(dog);
    assert.equal(g.drop(dog, 20.5, 21.6), "recycled", "let go with the hand over the hole: its feet hang lower");
    assert.ok(dog.gone);
    assert.ok(g.recycleBlock(B.BRICK, 20.5, 20.5));
    assert.equal(g.recycleBlock(B.MIXER, 20.5, 20.5), false, "not a mixer");
    assert.equal(g.recycleBlock(B.BRICK, 30.5, 30.5), false, "too far");
    run(g, 2.5, keepAlive);
    assert.ok(g.world.cells.filter(id => id !== AIR && id !== B.BLACK_HOLE).length >= 2, "bones came out");
});

test("bones from the black hole fly out, land, and crumble away after 3 seconds; placed bones stay", () => {
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    w.set(5, 5, B.BONES);
    const g = playing(w);
    g.player.x = 45.5; g.player.y = 35.5;
    g.rng = () => 0.9; // bones, not a treasure or a block
    g.spitLoot({ x: 20.5, y: 20.5 });
    assert.ok(g.fx.some(f => f.t === "toss" && f.type === B.BONES), "they fly out");
    const bones = () => g.world.cells.filter(id => id === B.BONES).length;
    run(g, 1, keepAlive);
    assert.ok(bones() >= 3, `landed: ${bones()}`);
    for (let i = 0; i < W * H; i++) if (g.world.cells[i] === B.BONES && i !== 5 * W + 5) assert.ok(Math.hypot(i % W + 0.5 - 20.5, (Math.floor(i / W) + 0.5 - 20.5) / 0.75) > HOLE_REACH, "landed outside the field");
    run(g, 1.8, keepAlive);
    assert.ok(bones() >= 3, "still there after 2 seconds");
    run(g, 1.3, keepAlive);
    assert.equal(bones(), 1, "gone after 3 seconds; only the placed bones stay");
    assert.ok(g.fx.some(f => f.t === "crumble"));
});

test("anything at the very edge of the black hole's halo is never moved to a broken spot (the blank-screen bug)", () => {
    for (let seed = 1; seed < 25; seed++) {
        const w = emptyWorld();
        w.set(20, 20, B.BLACK_HOLE);
        const g = new Game(w, { seed, settings: KID() });
        g.player.x = 5.5; g.player.y = 5.5;
        const guys = ["eagle", "cow", "dog", "spider"].flatMap((t, i) => spawnCreature(g, t, { x: 20.5 + Math.cos(i * 1.7) * 2.6, y: 20.5 + Math.sin(i * 1.7) * 2.6 }, { team: "wild" }));
        g.pickups.push({ type: "heart", x: 20.5 + 2.39, y: 20.5, t: 18 });
        run(g, 6, keepAlive);
        for (const e of [...guys, ...g.pickups, g.player]) assert.ok(Number.isFinite(e.x + e.y), `seed ${seed}: ${e.type} at ${e.x},${e.y}`);
    }
});

test("the black hole tears every block in its field out of the ground, but not obsidian or the mixer; it eats hearts too", () => {
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    for (const [x, y, id] of [[21, 20, B.BRICK], [19, 21, B.TREE], [21, 21, B.TNT], [19, 19, B.LAVA], [22, 20, B.OBSIDIAN], [18, 20, B.MIXER], [24, 20, B.BRICK]]) w.set(x, y, id);
    const g = playing(w);
    g.player.x = 45.5; g.player.y = 35.5;
    g.pickups.push({ type: "heart", x: 21.5, y: 21.0, t: 18 });
    run(g, 0.5, keepAlive);
    assert.equal(g.world.get(21, 20), AIR, "the nearest block goes first");
    assert.ok(g.fx.some(f => f.t === "swallow" && f.kind === "block" && f.type === B.BRICK));
    run(g, 4, keepAlive);
    for (const [x, y] of [[19, 21], [21, 21], [19, 19]]) assert.ok(![B.TREE, B.TNT, B.LAVA].includes(g.world.get(x, y)), `pulled in from ${x},${y}`);
    assert.equal(g.world.get(22, 20), B.OBSIDIAN, "obsidian stays");
    assert.equal(g.world.get(18, 20), B.MIXER, "the mixer stays");
    assert.equal(g.world.get(24, 20), B.BRICK, "outside the halo nothing moves");
    assert.ok(!g.pickups.some(k => k.type === "heart"), "the heart was eaten");
    for (const f of g.fx.filter(f => f.t === "toss" && f.hole)) assert.ok(Math.hypot(f.to.x - 20.5, (f.to.y - 20.5) / 0.75) > HOLE_REACH, "everything it throws lands outside its field");
});

test("in a game the eraser takes away a creature or a block, never the hero; the black hole can be put down and moved", () => {
    const w = emptyWorld();
    w.set(10, 10, B.BRICK);
    const g = playing(w);
    g.player.x = 30.5; g.player.y = 30.5;
    const [cow] = spawnCreature(g, "cow", { x: 15.5, y: 15.5 }, { team: "wild" });
    assert.ok(g.eraseAt(15.5, 15.2));
    assert.ok(cow.gone, "the cow went");
    assert.ok(g.eraseAt(10.5, 10.5));
    assert.equal(g.world.get(10, 10), AIR, "the brick went");
    assert.equal(g.eraseAt(30.5, 30.2), false, "never the hero");
    assert.ok(!g.player.dead);
    assert.ok(g.moveTool(5, 5));
    assert.equal(g.world.get(5, 5), B.BLACK_HOLE);
    assert.ok(g.moveTool(40, 8), "it moves");
    assert.equal(g.world.get(5, 5), AIR);
    assert.equal(g.world.cells.filter(id => id === B.BLACK_HOLE).length, 1);
    g.world.set(20, 20, B.OBSIDIAN);
    assert.equal(g.moveTool(20, 20), false, "only on an empty spot");
    assert.equal(g.world.get(40, 8), B.BLACK_HOLE, "the old one stays");
});

test("the black hole turns living things into bones and objects into other objects; treasures come mostly from mixed monsters", () => {
    const count = what => {
        const w = emptyWorld();
        w.set(32, 20, B.BLACK_HOLE);
        const g = playing(w);
        const out = [];
        for (let i = 0; i < 300; i++) { g.spitLoot({ x: 32.5, y: 20.5 }, what); out.push(...g.fx.filter(f => f.t === "toss" && f.hole)); g.fx = []; g.landing = []; }
        return { bones: out.filter(f => f.type === B.BONES).length, gems: out.filter(f => f.kind === "treasure").length, things: out.filter(f => f.kind === "block" && f.type !== B.BONES).length };
    };
    const object = count("object"), alive = count("alive"), mutant = count("mutant");
    assert.equal(object.bones, 0, "an object never comes out as bones");
    assert.equal(object.gems, 0);
    assert.ok(object.things > 100, `objects come out as objects: ${object.things}`);
    assert.equal(alive.things, 0, "a living thing comes out as bones");
    assert.ok(alive.bones > 100);
    assert.ok(alive.gems <= 25, `a treasure is rare from a normal monster: ${alive.gems}`);
    assert.ok(mutant.gems > 100, `but common from a mixed one: ${mutant.gems}`);
    // What the hole swallows decides it.
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    w.set(21, 20, B.BRICK);
    const g = playing(w);
    g.player.x = 45.5; g.player.y = 35.5;
    run(g, 3, keepAlive);
    assert.ok(g.fx.some(f => f.t === "swallow" && f.type === B.BRICK));
    assert.ok(!g.fx.some(f => f.t === "toss" && f.type === B.BONES), "the brick did not turn into bones");
});

test("a treasure in the mixer with a monster brings out its own legend, always a friend; treasures last one game", () => {
    assert.equal(LEGENDS.length, TREASURES.length);
    assert.equal(new Set(LEGENDS.map(l => l.treasure)).size, TREASURES.length, "one legend for each treasure");
    assert.ok(LEGENDS.every(l => !UNIT[l.id] && !PALETTE.includes(l.id)), "no legend is on any page");
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    g.player.x = 40.5; g.player.y = 30.5;
    assert.deepEqual(g.found, {}, "a game starts with no treasures");
    assert.equal(g.feedTreasure("ruby", 20.5, 19.6), false, "not found yet");
    g.pickups.push({ type: "treasure", kind: "ruby", x: 30.5, y: 5.5, t: Infinity });
    assert.ok(g.collectAt(30.5, 5));
    assert.equal(g.found.ruby, 1);
    assert.equal(g.feedTreasure("ruby", 5.5, 5.5), false, "far from the mixer");
    assert.ok(g.feedTreasure("ruby", 20.5, 19.6));
    assert.equal(g.found.ruby, 0);
    assert.equal(g.unfeed(0)?.kind, "treasure", "taken back out");
    assert.equal(g.found.ruby, 1, "back in the collection");
    assert.ok(g.feedTreasure("ruby", 20.5, 19.6));
    const [cow] = spawnCreature(g, "cow", { x: 10.5, y: 10.5 }, { team: "wild" });
    g.grab(cow);
    assert.equal(g.drop(cow, 20.5, 19.6), "fed");
    assert.ok(g.mixer.sound, "the coins are asked for, as always");
    assert.equal(g.payCoin(g.mixer.sound), "right");
    run(g, 3, keepAlive);
    const legend = g.creatures.find(c => c.type === "legend");
    assert.ok(legend, "out comes a legend");
    assert.ok(!g.creatures.some(c => c.type === "mutant"), "not a mix");
    assert.equal(legend.legend, legendFor("ruby").id);
    assert.equal(legend.name, "Ruby Phoenix");
    assert.equal(legend.team, "good");
    assert.ok(legend.maxHp >= 500 && legend.flies);
    assert.ok(g.fx.some(f => f.t === "mutant" && f.legend));
    g.grab(legend);
    assert.notEqual(g.drop(legend, 20.5, 19.6), "fed", "a legend is not mixed again");
    assert.deepEqual(playing(w).found, {}, "the next game starts with none again");
});

test("a treasure spat out by the mixer after two wrong coins lands on the ground, to be picked up again", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    const g = playing(w);
    g.player.x = 40.5; g.player.y = 30.5;
    g.found.star = 1;
    assert.ok(g.feedTreasure("star", 20.5, 19.6));
    assert.ok(g.feedBlock(B.TREE, 20.5, 19.6));
    const wrong = () => g.mixer.coins.find(k => k !== g.mixer.sound);
    g.payCoin(wrong()); run(g, 2.2, keepAlive);
    g.payCoin(wrong()); run(g, 3, keepAlive);
    assert.ok(g.pickups.some(k => k.type === "treasure" && k.kind === "star"), "the star lies on the ground");
});

test("the black hole sometimes gives out a treasure that is not on the panel; the hero or the hand collects it, and it never goes away", () => {
    const w = emptyWorld();
    w.set(20, 20, B.BLACK_HOLE);
    const g = playing(w);
    g.player.x = 45.5; g.player.y = 35.5;
    for (let i = 0; i < 40; i++) g.spitLoot({ x: 20.5, y: 20.5 }, "mutant");
    run(g, 1, keepAlive);
    const gems = g.pickups.filter(k => k.type === "treasure");
    assert.ok(gems.length >= 10 && gems.length <= 30, `about every other mixed monster: ${gems.length}`);
    assert.ok(gems.every(k => TREASURE[k.kind] && !PALETTE.includes(k.kind)));
    assert.ok(g.fx.some(f => f.t === "toss" && f.kind === "treasure"));
    run(g, 30, keepAlive);
    assert.equal(g.pickups.filter(k => k.type === "treasure").length, gems.length, "treasures wait to be collected");
    const [a, b] = gems;
    assert.ok(g.collectAt(a.x, a.y - 0.5), "the hand clicks one");
    assert.ok(g.fx.some(f => f.t === "treasure" && f.type === a.kind));
    g.player.x = b.x; g.player.y = b.y;
    run(g, 0.1, keepAlive);
    assert.ok(!g.pickups.includes(b), "the hero walks over one");
    assert.ok(g.fx.filter(f => f.t === "treasure").length >= 2, "both went into the collection (maybe one more lay next to it)");
    assert.equal(g.collectAt(1.5, 1.5), false, "nothing there");
});

test("a mixed monster: health adds up, it flies if its top part flies, and its name is made of the parts", () => {
    const s = mutantStats([{ kind: "creature", type: "falsity" }, { kind: "zombie", type: "brute" }, { kind: "creature", type: "cow" }]);
    assert.ok(s.flies);
    assert.equal(s.hp, Math.round((CREATURES.falsity.hp + ZOMBIES.brute.hp + CREATURES.cow.hp) * 1.2));
    assert.ok(!mutantStats([{ kind: "creature", type: "cow" }, { kind: "creature", type: "falsity" }]).flies);
    assert.equal(mutantName(["Slenderman", "Siren Head", "Pig"]), "Slenrenpig");
    assert.equal(mutantName(["Verity", "Cow"]), "Vecow");
});

test("the 200 mixer sounds: 50 of two letters and real words, 100 of three letters and 50 of four, all different, each with a clip; coins never repeat a sound", () => {
    assert.equal(SOUNDS.length, 200);
    assert.equal(new Set(SOUNDS.map(s => s.letters)).size, 200);
    assert.equal(WORDS_3.length, 100); assert.equal(WORDS_4.length, 50);
    assert.ok(WORDS_3.every(w => w.length === 3) && WORDS_4.every(w => w.length === 4));
    for (const s of SOUNDS) {
        assert.match(s.letters, /^[a-z]{2,4}$/);
        assert.ok(existsSync(new URL(`../../frontend/v2/${clipPath(s.letters)}`, import.meta.url)), `clip for ${s.letters}`);
    }
    let r = 7;
    const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (const s of SOUNDS) for (let n = 0; n < 5; n++) {
        const coins = makeCoins(s.letters, rand);
        assert.equal(coins.length, 5);
        assert.ok(coins.every(k => k.length === s.letters.length), "all coins as long as the answer, so length gives nothing away");
        assert.equal(coins.filter(k => k === s.letters).length, 1);
        assert.equal(new Set(coins.map(k => SOUNDS.find(x => x.letters === k).like ?? k)).size, 5);
        for (const k of coins) if (k !== s.letters) {
            const same = new Set([...k].filter(ch => s.letters.includes(ch))).size;
            assert.ok(s.letters.length < 4 ? same === 0 : same < 2 && k[0] !== s.letters[0], `${k} is easy to tell from ${s.letters}`);
        }
    }
    // The words cover the sounds: every letter that starts a short word, and each vowel in the middle often enough.
    for (const ch of "abcdefghijklmnoprstvwyz") assert.ok(WORDS_3.some(w => w[0] === ch), `a word that starts with ${ch}`);
    for (const v of "aeiou") assert.ok(WORDS_3.filter(w => w[1] === v).length >= 9, `enough words with a short ${v}`);
    for (const s of SOUNDS) assert.match(s.word, /^[a-z]+$/, "every sound has a word that goes with it");
    // Two-letter sounds are cut from real recordings; three-letter ones are real words, each its own recording.
    const two = SOUNDS.filter(s => s.letters.length === 2);
    for (const s of SOUNDS.filter(s => s.letters.length >= 3)) assert.equal(s.word, s.letters, `${s.letters} is a real word`);
    for (const s of SOUNDS) assert.ok(existsSync(new URL(`./recordings/${s.word}.ogg`, import.meta.url)), `a real recording of "${s.word}"`);
    const cuts = JSON.parse(readFileSync(new URL("./recordings/cuts.json", import.meta.url), "utf8"));
    for (const s of two) assert.ok(cuts[s.word] && cuts[s.word].to > cuts[s.word].from, `where the sound is in "${s.word}"`);
});

test("mixed monsters: whole creatures with a mood and a body; what goes in shapes them; sizes run from tiny to colossal", () => {
    let r = 11;
    const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    // Anything can go in: creatures, zombies, blocks.
    const pool = [...Object.keys(CREATURE_GENES).filter(k => CREATURES[k]).map(type => ({ kind: "creature", type })), ...["shambler", "brute"].map(type => ({ kind: "zombie", type })), ...[B.TREE, B.FRIDGE, B.PUMPKIN, B.SNOW, B.TOILET, B.COBBLE, B.SPRING, B.BED, B.TV, B.WEB].map(type => ({ kind: "block", type }))];
    const all = Array.from({ length: 400 }, (_, i) => mutantStats([pool[Math.floor(rng() * pool.length)], pool[Math.floor(rng() * pool.length)]], rng, { evil: i % 2 === 1 }));
    const sizes = all.map(m => m.size);
    assert.ok(Math.min(...sizes) < 0.5 && Math.max(...sizes) > 8, "tiny and 10x both happen");
    assert.ok(all.some(m => m.name.startsWith("Tiny ")) && all.some(m => m.name.startsWith("Colossal ")) && all.some(m => m.name.startsWith("Giant ")));
    const crowd = Array.from({ length: 3000 }, () => mutantStats([pool[Math.floor(rng() * pool.length)], pool[Math.floor(rng() * pool.length)]], rng).look); // the rare ones need many tries
    for (const mood of MOODS) assert.ok(crowd.some(l => l.mood === mood), `some are ${mood}`);
    for (const plan of PLANS) assert.ok(crowd.some(l => l.plan === plan), `some have the ${plan} body`);
    const tall = all.filter(m => m.look.mood === "tall"), kinds = new Set(tall.map(m => [m.look.head, m.look.tall.build, m.look.tall.legs, m.look.tall.tone].join()));
    assert.ok(kinds.size > tall.length * 0.9, `tall ones hardly ever look alike (${kinds.size} looks among ${tall.length})`);
    for (const key of ["build", "legs", "tone"]) assert.ok(new Set(tall.map(m => m.look.tall[key])).size >= 4, `tall ones differ in ${key}`);
    const friends = all.filter((_, i) => i % 2 === 0), evil = all.filter((_, i) => i % 2 === 1), share = (list, mood) => list.filter(m => m.look.mood === mood).length / list.length;
    // Many kinds, and no kind crowds out the others.
    for (const list of [friends, evil]) for (const mood of MOODS) assert.ok(share(list, mood) < 0.3, `not too many ${mood}: ${share(list, mood)}`);
    const sweet = list => ["cute", "shiny", "candy", "silly"].reduce((a, m) => a + share(list, m), 0), nasty = list => ["scary", "creepy", "spooky", "weird", "tall"].reduce((a, m) => a + share(list, m), 0);
    assert.ok(sweet(friends) > 0.3 && sweet(evil) < 0.2, `friends are often sweet, evil ones seldom: ${sweet(friends)}, ${sweet(evil)}`);
    assert.ok(nasty(evil) > 0.5 && nasty(evil) > nasty(friends) * 1.3, `evil ones are mostly nasty: ${nasty(evil)}, ${nasty(friends)}`);
    // Some are built as a horror form: things on spider legs, skulls on snake necks, beasts on stilts, worms all mouth…
    for (const form of FORMS) assert.ok(crowd.some(l => l.form === form), `some are built as ${form}`);
    const formed = all.filter(m => m.look.form).length / all.length;
    assert.ok(formed > 0.03 && formed < 0.25, `but only now and then: ${formed}`);
    assert.ok(all.every(m => m.look.mood !== "tall" || !m.look.form), "the tall ones keep their own build");
    assert.ok(new Set(all.filter(m => m.look.build).map(m => [m.look.build.wide, m.look.build.head].map(v => Math.round(v * 10)).join())).size > 20, "chubby, skinny, big-headed: each has its own build");
    for (const m of all) {
        assert.ok(MOODS.includes(m.look.mood) && PLANS.includes(m.look.plan) && (m.look.form === null || FORMS.includes(m.look.form)));
        assert.equal(m.look.plan === "stalker", m.look.mood === "tall", "the tall ones, and only they, are tall and thin");
        if (m.look.mood === "tall") assert.ok(m.size >= 0.62 && m.size <= 2.5 && TALL_HEADS.includes(m.look.head), "tall for its width, half the old height; an object for a head");
        if (m.look.mood === "tall") assert.ok(TALL_BUILDS.includes(m.look.tall.build) && TALL_LEGS.includes(m.look.tall.legs) && TALL_TONES.includes(m.look.tall.tone), "each tall one has a build");
        assert.ok(new Set(Object.values(m.look.from)).size === m.parts.length || m.parts[0].type === m.parts[1].type || Object.keys(m.look.traits).length >= 3, "every part shows");
        assert.ok(m.hp >= 5 && m.hp <= 4000 && m.rad >= 0.2 && m.rad <= 1.6);
        assert.equal(m.flies, ["winged", "floater"].includes(m.look.plan) || m.look.wings);
    }
    const looks = new Set(all.map(m => JSON.stringify([m.look.mood, m.look.plan, m.look.form, m.look.eyes, m.look.mouth, m.look.horns, m.look.ears, m.look.head, m.look.spikes, m.look.tail, m.look.heads])));
    assert.ok(looks.size > 120, `most look different: ${looks.size}`);
    const tiny = all.find(m => m.size < 0.6), huge = all.find(m => m.size > 8);
    assert.ok(tiny.mSpeed > huge.mSpeed && huge.hp > tiny.hp && huge.dmg > tiny.dmg && huge.giant && !tiny.giant);
    // What goes in shapes it: a spider brings legs, a bird wings, a tree is wood.
    const plans = mix => { let q = 5; const rr = () => ((q = (q * 16807) % 2147483647) / 2147483647); return Array.from({ length: 300 }, () => mutantStats(mix, rr).look); };
    const count = (looks, f) => looks.filter(f).length;
    const spidery = plans([{ kind: "creature", type: "spider" }, { kind: "creature", type: "cow" }]), plain = plans([{ kind: "creature", type: "dog" }, { kind: "creature", type: "cow" }]);
    assert.ok(count(spidery, l => l.plan === "crawler") > 2 * count(plain, l => l.plan === "crawler"), "a spider makes many legs likely");
    const birdy = plans([{ kind: "creature", type: "eagle" }, { kind: "creature", type: "pig" }]);
    assert.ok(count(birdy, l => l.plan === "winged" || l.wings) > 2 * count(plain, l => l.plan === "winged" || l.wings), "a bird makes wings likely");
    const woody = plans([{ kind: "block", type: B.TREE }, { kind: "creature", type: "cow" }]);
    assert.ok(woody.every(l => l.material === "wood"), "a tree makes it wooden");
    // You can always tell what went in: a cow shows cow things, a fridge makes a fridge.
    const cowy = plans([{ kind: "creature", type: "cow" }, { kind: "creature", type: "spider" }]);
    assert.ok(cowy.every(l => ["spots", "cow", "muzzle", "tuft", "hooves", "bell"].some(v => Object.values(l.traits).includes(v))), "a cow always shows");
    assert.ok(cowy.every(l => ["many", "mandibles", "fuzz", "abdomen"].some(v => Object.values(l.traits).includes(v)) || l.plan === "crawler"), "and so does the spider");
    const fridgy = plans([{ kind: "block", type: B.FRIDGE }, { kind: "creature", type: "dog" }]);
    assert.ok(count(fridgy, l => l.plan === "box" && l.box === "fridge") > 120, "a fridge mostly comes out a fridge on legs");
    // And it leans to a kind: gold makes shiny ones, water slimy ones.
    const golden = plans([{ kind: "block", type: B.GOLD }, { kind: "creature", type: "horse" }]);
    assert.ok(count(golden, l => l.mood === "shiny") > 2 * count(plain, l => l.mood === "shiny"), "gold makes a shiny one likely");
});

test("the hand grabs tall monsters by the head, and in a game moves any block, the mixer too", () => {
    const w = emptyWorld();
    w.set(20, 20, B.MIXER);
    w.set(10, 10, B.TREE ?? B.STONE);
    const g = playing(w);
    const [tall] = spawnCreature(g, "slenderman", { x: 30.5, y: 20.5 }, { team: "good" });
    assert.equal(g.grabAt(30.5, 20.5 - 0.4), tall, "by the body");
    assert.equal(g.grabAt(30.5, 18.4), null, "a short guess misses the head");
    assert.equal(g.grabAt(30.5, 18.4, () => 3), tall, "the drawn height catches the head");
    const id = w.get(10, 10);
    assert.equal(g.liftBlock(10, 10), id);
    assert.equal(w.get(10, 10), AIR);
    assert.ok(g.putBlock(12, 10, id));
    assert.equal(w.get(12, 10), id);
    assert.ok(!g.putBlock(12, 10, id), "not on top of another block");
    const [cow] = spawnCreature(g, "cow", { x: 25.5, y: 25.5 }, { team: "good" });
    g.grab(cow);
    assert.equal(g.drop(cow, 20.5, 19.6), "fed");
    const m = g.mixer;
    assert.equal(g.liftBlock(20, 20), B.MIXER);
    g.step(0.1);
    assert.equal(g.mixer.slots.length, 1, "while carried, what is inside stays");
    assert.ok(g.putBlock(30, 30, B.MIXER));
    g.step(0.1);
    assert.equal(g.mixer, m);
    assert.deepEqual([m.x, m.y, m.slots.length], [30.5, 30.5, 1], "it moved with the cow still inside");
});

test("the Home page: furniture to build a house; arrows fly over low pieces; random huts get furnished", () => {
    assert.ok(GROUPS.includes("Home"));
    const home = PALETTE.filter(id => BLOCKS[id].group === "Home");
    assert.equal(home.length, 19);
    const g = playing(emptyWorld());
    const arrow = { kind: "shot" };
    for (const id of home) {
        g.world.set(5, 5, id);
        if (BLOCKS[id].solid) assert.equal(g.solidFor({ kind: "player" }, 5, 5), true, `${BLOCKS[id].name} blocks feet`);
        assert.equal(g.solidFor(arrow, 5, 5), !!BLOCKS[id].solid && !BLOCKS[id].low, `${BLOCKS[id].name} and arrows`);
    }
    assert.equal(g.solidFor({ kind: "player" }, 5, 5), false, "a floor is walked on");
    let inHuts = 0, all = 0;
    for (let seed = 1; seed <= 6; seed++) {
        const w = generateWorld(seed);
        for (let i = 0; i < w.cells.length; i++) if (BLOCKS[w.cells[i]]?.group === "Home") {
            all++;
            const x = i % W, y = Math.floor(i / W);
            if ([[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => [B.COBBLE, B.BRICK].includes(w.get(x + dx, y + dy)))) inHuts++;
        }
    }
    assert.ok(inHuts / all > 0.8, `furniture by hut walls: ${inHuts} of ${all}`);
});

// ── Riding and monster weapons ───────────────────────────────────────

/** A friendly mixed monster next to the player, with this weapon. */
function steed(g, weapon = { el: "fire", how: "blaster", mod: null }, at = { x: g.player.x + 1, y: g.player.y }, team = "good") {
    const [m] = spawnCreature(g, "mutant", at, { team });
    Object.assign(m, mutantStats([{ kind: "creature", type: "cow" }, { kind: "creature", type: "dragon" }], g.rng, {}), { born: 0, size: 1, rad: 0.45, weapon, weaponName: weaponName(weapon) });
    return m;
}

test("there are over a thousand monster weapons, each with its own name, and every monster gets one that fits", () => {
    const all = allWeapons(), names = new Set(all.map(weaponName));
    assert.ok(all.length > 1000, `${all.length} weapons`);
    assert.equal(names.size, all.length);
    assert.ok(names.has("Snow Cannon") && names.has("Fire Breath") && names.has("Brick Stream") && names.has("Lightning Ray"));
    const key = w => `${w.el}/${w.how}/${w.mod}`, ok = new Set(all.map(key));
    let rng = makeRng(5);
    for (let i = 0; i < 300; i++) {
        const look = mutantStats([{ kind: "creature", type: "cow" }, { kind: "block", type: B.ICE }], rng, {}).look;
        assert.ok(ok.has(key(makeWeapon(rng, look))));
    }
    for (const L of LEGENDS) assert.ok(ok.has(key({ mod: null, ...L.weapon })), L.name);
    // What it is made of shows: an ice monster mostly gets something cold.
    rng = makeRng(9);
    const cold = Array.from({ length: 200 }, () => makeWeapon(rng, { mood: "cute", material: "ice", tags: [] })).filter(w => ELEMENTS[w.el].mat === "ice").length;
    assert.ok(cold > 80, `${cold} of 200 cold`);
});

test("mixed monsters and legends come out of the mixer armed", () => {
    const w = emptyWorld();
    w.set(20, 18, B.MIXER);
    const g = playing(w);
    g.mixer.slots = [{ kind: "creature", type: "cow", team: "wild" }, { kind: "creature", type: "dragon", team: "bad" }];
    const m = g.spawnMutant();
    assert.ok(m.weapon && m.weaponName, "a mixed monster has a weapon");
    g.mixer.slots = [{ kind: "treasure", type: "diamond" }, { kind: "creature", type: "cow" }];
    const L = g.spawnMutant();
    assert.equal(L.weaponName, "Mega Ice Breath");
});

test("the hero climbs onto a friendly monster, steers it, and hops off", () => {
    const g = quiet(), p = g.player, m = steed(g);
    assert.equal(g.rideTarget(), m);
    assert.ok(g.mount());
    assert.ok(p.climb, "first the climb");
    run(g, 1);
    assert.ok(!p.climb && p.riding === m && m.ridden);
    assert.ok(g.fx.some(f => f.t === "mounted"));
    const x0 = m.x;
    g.input = { x: 1, y: 0, sword: false, bow: false };
    run(g, 1);
    assert.ok(m.x > x0 + 2.5, "the rider steers it");
    assert.equal(p.x, m.x, "the hero goes where it goes");
    p.safe = 0;
    const hp = m.hp;
    g.hurt(p, 4, "zombie");
    assert.equal(p.hp, p.maxHp, "a hit on the rider lands on the monster");
    assert.ok(m.hp < hp);
    g.input = { x: 0, y: 0 };
    assert.ok(g.dismount());
    run(g, 1);
    assert.ok(!p.riding && !m.ridden && p.z === 0, "back on the ground");
    assert.ok(dist(p, m) > 0.5, "beside it, not in it");
});

test("only your own mixed monsters and legends can be ridden", () => {
    const g = quiet(), p = g.player;
    const [cow] = spawnCreature(g, "cow", { x: p.x + 0.8, y: p.y });
    steed(g, undefined, { x: p.x - 0.9, y: p.y }, "bad");
    assert.equal(g.rideTarget(), null);
    assert.ok(!g.mount());
    assert.ok(cow);
    const far = steed(g, undefined, { x: p.x + 6, y: p.y });
    assert.equal(g.rideTarget(), null, "too far away");
    assert.ok(far);
});

test("a rider falls off when its monster is lost, and the black hole throws a ridden monster out instead of eating it", () => {
    let g = quiet(), p = g.player, m = steed(g);
    g.mount(); run(g, 1);
    assert.ok(g.eraseAt(m.x, m.y - 0.3, () => 1.6) || (m.gone = true));
    run(g, 0.2);
    assert.ok(!p.riding && g.fx.some(f => f.t === "rider-fall"));
    g = quiet(); p = g.player; m = steed(g);
    g.mount(); run(g, 1);
    g.world.set(Math.floor(p.x) + 2, Math.floor(p.y), B.BLACK_HOLE);
    run(g, 4);
    assert.ok(!m.gone, "a monster with a rider is never eaten");
    assert.equal(p.riding, m);
});

test("the fight button fires the monster's weapon; every way of firing hurts the bad guys", () => {
    for (const how of Object.keys(HOWS).filter(h => h !== "wall")) {
        const g = quiet(), p = g.player, m = steed(g, { el: "fire", how, mod: null });
        g.mount(); run(g, 1);
        const zs = [0, 1, 2].map(i => g.spawnZombie("shambler", { x: m.x + 3 + i * 0.5, y: m.y + (i - 1) * 0.4 }));
        zs.forEach(z => { z.speed = 0; });
        const hp = zs.reduce((a, z) => a + z.hp, 0);
        g.input = { x: 0, y: 0, sword: true, bow: false };
        p.aim = { x: 1, y: 0 };
        run(g, 1.5, () => zs.forEach(z => { z.vx = z.vy = 0; }));
        const left = zs.reduce((a, z) => a + Math.max(0, z.gone ? 0 : z.hp), 0);
        assert.ok(left < hp, `${how}: ${hp} -> ${left}`);
        assert.ok(g.fx.some(f => f.t === "weapon"));
    }
});

test("a rider's brick weapon lays bricks; weapons never break the world, and a monster on its own never builds", () => {
    let g = quiet(), p = g.player, m = steed(g, { el: "brick", how: "stream", mod: null });
    g.mount(); run(g, 1);
    g.input = { x: 0, y: 0, sword: true };
    p.aim = { x: 1, y: 0 }; m.lastF = 1;
    run(g, 1.2);
    const bricks = () => g.world.cells.filter(c => c === B.BRICK).length;
    assert.ok(bricks() >= 2, `${bricks()} bricks`);
    g = quiet(); p = g.player; m = steed(g, { el: "plank", how: "wall", mod: null });
    g.mount(); run(g, 1);
    g.input = { x: 0, y: 0, sword: true }; p.aim = { x: 0, y: -1 };
    run(g, 0.1);
    assert.ok(g.world.cells.filter(c => c === B.PLANKS).length >= 4, "a wall of planks");
    // A bomb next to a wall: the wall stays.
    g = quiet(); p = g.player; m = steed(g, { el: "boom", how: "cannon", mod: "mega" });
    for (let y = 15; y < 26; y++) g.world.set(Math.floor(m.x) + 3, y, B.COBBLE);
    g.mount(); run(g, 1);
    g.input = { x: 0, y: 0, sword: true }; p.aim = { x: 1, y: 0 };
    run(g, 2);
    assert.equal(g.world.cells.filter(c => c === B.COBBLE).length, 11, "no wall is broken");
    // On its own, a brick monster only throws bricks.
    g = quiet();
    m = steed(g, { el: "brick", how: "blaster", mod: null }, { x: 20.5, y: 10.5 });
    g.spawnZombie("shambler", { x: 25.5, y: 10.5 }).hp = 999; // tough, so the bite does not end it first
    run(g, 4);
    assert.ok(g.fx.some(f => f.t === "weapon"), "it fires by itself");
    assert.equal(g.world.cells.filter(c => c === B.BRICK).length, 0);
});

test("fire burns, ice slows, lightning jumps, hearts mend friends", () => {
    const g = quiet(), p = g.player;
    const z = g.spawnZombie("shambler", { x: 30.5, y: 30.5 });
    landHit(g, z, { el: "fire", dmg: 1, by: "player", hits: "bad", vx: 0, vy: 0 });
    const hp = z.hp;
    run(g, 1.6, () => { z.vx = z.vy = 0; });
    assert.ok(z.hp < hp, "it keeps burning");
    const z2 = g.spawnZombie("shambler", { x: 10.5, y: 30.5 });
    landHit(g, z2, { el: "ice", dmg: 0.1, by: "player", hits: "bad", vx: 0, vy: 0 });
    assert.ok(z2.chill > 0 && g.footing(z2) <= 0.5);
    const a = g.spawnZombie("shambler", { x: 10.5, y: 10.5 }), b = g.spawnZombie("shambler", { x: 12, y: 10.5 });
    const bHp = b.hp;
    landHit(g, a, { el: "lightning", dmg: 3, by: "player", hits: "bad", vx: 0, vy: 0 });
    assert.ok(b.hp < bHp, "the lightning jumped");
    const friend = steed(g, undefined, { x: 31, y: 10.5 });
    friend.hp = friend.maxHp - 10;
    const z3 = g.spawnZombie("shambler", { x: 31.5, y: 11 });
    landHit(g, z3, { el: "heart", dmg: 1, by: "player", hits: "bad", vx: 0, vy: 0 });
    assert.ok(friend.hp > friend.maxHp - 10);
    assert.ok(p);
});

test("the mixer deals its words like cards: all once before any again, none soon again, also from game to game; four letters only when switched on", () => {
    let r = 5;
    const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    assert.ok(String(DEFAULTS.mixerWords) === "3" && String(START.mixerWords) === "3", "only three letters by default");
    let kept = null, deck = new WordDeck(null, d => { kept = JSON.stringify(d); });
    const heard = [], coins = {};
    for (let i = 0; i < 1000; i++) {
        if (i % 7 === 0) deck = new WordDeck(JSON.parse(kept), d => { kept = JSON.stringify(d); }); // a new game: it goes on where it was
        const w = randomSound(rand, [3], deck);
        heard.push(w);
        for (const c of makeCoins(w, rand, 5, deck)) coins[c] = (coins[c] ?? 0) + 1;
    }
    assert.ok(heard.every(w => WORDS_3.includes(w)), "three-letter words only");
    for (let k = 0; k < 10; k++) assert.equal(new Set(heard.slice(k * 100, k * 100 + 100)).size, 100, "each of the hundred once a round");
    for (let i = 0; i < heard.length; i++) assert.ok(!heard.slice(Math.max(0, i - 18), i).includes(heard[i]), `${heard[i]} came again too soon`);
    assert.notEqual(heard.slice(0, 100).join(), heard.slice(100, 200).join(), "in another order each round");
    const seen = WORDS_3.map(w => coins[w]);
    assert.ok(Math.max(...seen) < 2 * Math.min(...seen), `on the coins evenly too: ${Math.min(...seen)} to ${Math.max(...seen)}`);
    // Switched on, the four-letter words are mixed in from the start, not all at once.
    const mixed = Array.from({ length: 150 }, () => randomSound(rand, [3, 4], deck)), fours = mixed.slice(0, 60).filter(w => w.length === 4).length;
    assert.equal(new Set(mixed).size, 150, "all 150 once");
    assert.ok(fours > 8 && fours < 35, `about a third of them: ${fours} of 60`);
    const two = Array.from({ length: 150 }, () => randomSound(rand, [2, 3], deck));
    assert.ok(two.some(k => k.length === 2) && two.some(k => k.length === 3) && !two.some(k => k.length === 4));
    // Broken or old saves do no harm.
    for (const bad of [null, 5, "x", {}, { asked: 3, last: 7 }, { asked: { cat: "many" }, last: [1, 2] }]) assert.ok(WORDS_3.includes(randomSound(rand, [3], new WordDeck(bad))));
    // In a game the setting decides.
    for (const mixerWords of [[2], [3], [4], [2, 3], [2, 4], [3, 4], [2, 3, 4]]) {
        const g = quiet({ mixerWords, portalWords: [3] }), said = new Set();
        g.world.set(30, 20, B.MIXER); g.findMachines();
        for (let i = 0; i < 40; i++) {
            g.mixer.slots = []; g.mixer.sound = null;
            g.feedBlock(B.TREE, 30.5, 20); g.feedBlock(B.TREE, 30.5, 20);
            said.add(g.mixer.sound.length);
            assert.equal(g.mixer.coins.length, 5);
        }
        assert.deepEqual([...said].sort(), mixerWords, "all that is ticked, and nothing else");
    }
    assert.deepEqual([soundPool([2]).length, soundPool([3]).length, soundPool([4]).length, soundPool([2, 3, 4]).length], [50, 100, 50, 200]);
});

test("walls can be built up: the same wall block again goes on top, up to 4 high", () => {
    const g = quiet({ }), w = g.world;
    g.mode = "build";
    assert.ok(g.place(5, 5, B.BRICK));
    assert.equal(w.height(5, 5), 1);
    for (let i = 0; i < 3; i++) assert.ok(g.place(5, 5, B.BRICK), "one higher");
    assert.equal(w.height(5, 5), 4);
    assert.ok(!g.place(5, 5, B.BRICK), "no higher than 4");
    assert.ok(g.place(6, 5, B.TREE));
    assert.ok(!g.place(6, 5, B.TREE), "a tree is not stacked");
    assert.equal(w.height(6, 5), 1);
    assert.ok(g.place(5, 5, B.COBBLE), "another block replaces the whole wall");
    assert.equal(w.height(5, 5), 1);
    g.place(5, 5, B.COBBLE); g.place(5, 5, B.COBBLE);
    assert.ok(g.remove(5, 5));
    assert.equal(w.height(5, 5), 2, "the eraser takes the top block");
    // Saved and loaded, undone and redone: the heights stay.
    const back = deserialize(JSON.parse(JSON.stringify(serialize(w))));
    assert.equal(back.height(5, 5), 2);
    assert.equal(deserialize({ ...serialize(new World()), tall: undefined }).height(5, 5), 0, "old saves have no heights");
    const copy = new World(); copy.restore(w.cells, w.units, w.ground, w.tall);
    assert.equal(copy.height(5, 5), 2);
});

test("in a game the hand lifts the top block off a wall and builds it up again; breaking takes one block at a time", () => {
    const w = new World();
    w.set(10, 10, B.BRICK); w.raise(10, 10); w.raise(10, 10);
    w.set(14, 10, B.BRICK);
    const g = playing(w);
    assert.equal(g.landLevel(14, 10, B.BRICK), 1, "a brick on a brick lands one up");
    assert.equal(g.landLevel(14, 10, B.COBBLE), -1, "a different block does not");
    assert.equal(g.landLevel(15, 10, B.BRICK), 0, "on the ground");
    assert.equal(g.liftBlock(10, 10), B.BRICK);
    assert.equal(w.height(10, 10), 2, "only the top block came off");
    assert.ok(g.putBlock(14, 10, B.BRICK));
    assert.equal(w.height(14, 10), 2);
    g.breakBlock(10, 10);
    assert.equal(w.height(10, 10), 1);
    g.breakBlock(10, 10);
    assert.equal(w.get(10, 10), AIR);
});

test("the Monster Book keeps only mixed monsters and legends, each once, and drops broken pages", async () => {
    const { canSave, pageOf, addPage, cleanPages, MAX_PAGES } = await import("../../frontend/v2/bookPages.js");
    const g = quiet();
    const [m] = spawnCreature(g, "mutant", { x: 10.5, y: 10.5 }, { team: "good" });
    Object.assign(m, mutantStats([{ kind: "creature", type: "cow" }, { kind: "creature", type: "slender" }], makeRng(3)), { weaponName: "Fire breath" });
    const [cow] = spawnCreature(g, "cow", { x: 12.5, y: 10.5 }, { team: "good" });
    assert.ok(canSave(m));
    assert.ok(!canSave(cow), "a cow is not kept");
    assert.ok(canSave({ type: "legend", legend: "crystal-dragon", name: "Crystal Dragon" }));
    const page = pageOf(m);
    assert.equal(page.name, m.name);
    assert.equal(page.look.seed, m.look.seed);
    assert.deepEqual(JSON.parse(JSON.stringify(page)), page, "plain data, ready to save");
    let r = addPage([], page);
    assert.ok(r.added); assert.equal(r.pages.length, 1);
    r = addPage(r.pages, pageOf(m));
    assert.ok(!r.added, "the same monster again"); assert.equal(r.index, 0); assert.equal(r.pages.length, 1);
    const kept = cleanPages([page, null, { type: "mutant", name: "x" }, { type: "legend", legend: "crystal-dragon", name: "Crystal Dragon" }, "junk"]);
    assert.equal(kept.length, 2);
    assert.ok(addPage(Array(MAX_PAGES).fill(page).map((p, i) => ({ ...p, name: `M${i}` })), { ...page, name: "new" }).full, "the book has a last page");
});

test("a bigger monster's weapon reaches farther: a Giant about twice, a Colossal three and a half times", () => {
    const w = { el: "fire", how: "blaster", mod: null }, r = s => weaponStats(w, s).range;
    assert.equal(r(0.6), r(1), "a tiny one shoots as far as a normal one");
    assert.ok(Math.abs(r(3) / r(1) - 2) < 1e-9);
    assert.ok(Math.abs(r(6) / r(1) - 3.5) < 1e-9);
    assert.equal(r(20), r(1) * 4, "never more than four times");
});

test("a world saved when worlds were 64 × 42 opens in the middle of new land, with its own blocks, walls and guys", () => {
    const w = 64, h = 42, cells = new Array(w * h).fill(0), tall = new Array(w * h).fill(0);
    cells[5 * w + 7] = B.BRICK; tall[5 * w + 7] = 2;
    cells[10 * w + 20] = B.MIXER;
    const old = { v: 2, w, h, ground: "snow", cells, tall, units: [{ id: "hero", x: 30, y: 20 }, { id: "cow", x: 3, y: 4 }] };
    const a = deserialize(old), b = deserialize(old), ox = (W - w) >> 1, oy = (H - h) >> 1;
    assert.equal(a.get(7 + ox, 5 + oy), B.BRICK);
    assert.equal(a.height(7 + ox, 5 + oy), 3, "its walls keep their height");
    assert.equal(a.get(20 + ox, 10 + oy), B.MIXER);
    assert.equal(a.cells.filter(id => BLOCKS[id]?.mixer).length, 1, "only its own mixer");
    assert.equal(a.units.filter(u => u.id === "hero").length, 1);
    assert.deepEqual(a.units.find(u => u.id === "hero"), { id: "hero", x: 30 + ox, y: 20 + oy });
    assert.ok(a.units.some(u => u.id === "cow" && u.x === 3 + ox && u.y === 4 + oy));
    assert.ok(a.cells.some((id, i) => id !== AIR && (i % W < ox || i % W >= ox + w)), "new land round it");
    assert.deepEqual(Array.from(a.cells), Array.from(b.cells), "the same land each time it is opened");
    assert.equal(a.ground, "snow");
});
