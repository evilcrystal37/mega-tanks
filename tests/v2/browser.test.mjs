/**
 * Plays V2 in a real Chrome with real mouse and key events.
 * Run from the project root: node --test tests/v2/browser.test.mjs
 * SHOTS=1 also saves screenshots to tests/v2/.tmp/shots.
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { blockNear, button, haveChrome, near, openPage, sleep, startServer } from "./chrome.mjs";

const BRICK = 3, SPIKES = 16, TNT = 17;
const slot = id => `document.querySelector('[data-block="${id}"]')`;
const tool = id => `document.querySelector('#tools [data-tool="${id}"]')`;
const MIXER = 59, HOLE = 80;
/** Where a point of the world (in tiles) is on the screen. */
const screenAt = (x, y) => `(() => { const r = v2.renderer, b = r.el.getBoundingClientRect(); return [b.left + (${x} * 16 - r.ox) * r.scale, b.top + (${y} * 16 - r.oy) * r.scale]; })()`;
/** Press at one place, move, and let go at another. */
async function dragFromTo(p, from, to) {
    await p.mouse("mouseMoved", from); await p.mouse("mousePressed", from, "left", 1);
    await p.mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], "left", 1);
    await p.mouse("mouseMoved", to, "left", 1); await p.mouse("mouseReleased", to, "left", 0);
}
/** Click to pick up, move, click to put down: no holding the button. */
async function clickClick(p, from, to, between) {
    await p.mouse("mouseMoved", from); await p.mouse("mousePressed", from, "left", 1); await p.mouse("mouseReleased", from, "left", 0);
    await p.mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
    await p.mouse("mouseMoved", to);
    await between?.();
    await p.mouse("mousePressed", to, "left", 1); await p.mouse("mouseReleased", to, "left", 0);
}
/** Wait until the camera stops gliding, so screen positions worked out now stay right. */
async function settle(p) {
    for (let last = null, i = 0; i < 40; i++) { const now = await p.ev("[v2.renderer.ox, v2.renderer.oy].join()"); if (now === last) return; last = now; await sleep(100); }
}
let server;
before(async () => { if (haveChrome) server = await startServer(); });
after(() => server?.stop());

async function withPage(path, run, size) {
    const p = await openPage(server.url + path, size);
    try { await run(p); } finally { await p.close(); }
}
const v2 = (name, run, size, kid, opts = {}) => test(name, { skip: !haveChrome && "Google Chrome is not installed" }, () => withPage("/v2/", async p => {
    await p.until("window.v2?.game");
    await p.ev("document.fonts.ready.then(() => 1)");
    // Fresh settings start tilted in 3D (settings.js START). Most tests work out screen positions on the
    // flat view, so they start with the plain screen settings; a test that wants the tilt sets it.
    if (!opts.fresh) {
        await p.ev("Object.assign(v2.settings, { tilt: 0, zoom: 80, uiSize: 100, showMap: true, nightDark: 100 }), 0");
        await p.ev(`v2.preset('${kid ? "kid" : "normal"}')`);
        await p.until("v2.renderer.tilt.pitch === 0 && !v2.renderer.in3d");
    }
    await run(p);
    assert.deepEqual(p.errors, []);
}, size));

/** Open the panel page that holds a block. */
const turnTo = (p, id) => p.ev(typeof id === "string" ? `v2.showTab({ wild: "animals" }[v2.UNIT["${id}"].team] ?? v2.UNIT["${id}"].team)` : `v2.showTab(v2.BLOCKS[${id}].group)`);

/** Drag a block from the panel and drop it on a cell. */
async function dragBlock(p, id, dx, dy, middle) {
    const inTools = await p.ev(`!!${tool(id)}`); // the mixer is in the tools row, not on a page
    if (!inTools) await turnTo(p, id);
    const from = await p.ev(`(() => { const r = ${inTools ? tool(id) : `document.querySelector('[data-block="${id}"]')`}.getBoundingClientRect(); return [r.x + 12, r.y + 12]; })()`);
    await p.mouse("mouseMoved", from);
    await p.mouse("mousePressed", from, "left", 1);
    await p.mouse("mouseMoved", [from[0] + 14, from[1] + 10], "left", 1);
    assert.ok(await p.ev("document.querySelector('#drag-icon').classList.contains('on')"), "icon follows the mouse");
    const to = await p.ev(near(dx, dy));
    await p.mouse("mouseMoved", to, "left", 1);
    await middle?.();
    await p.mouse("mouseReleased", to, "left", 0);
}

v2("building: pick, C, drag, draw, remove, undo, save", async p => {
    await p.click(button("Build"));
    assert.equal(await p.ev("v2.screen"), "build");
    await p.click(button("Empty"));
    await turnTo(p, BRICK);
    await p.click(slot(BRICK));
    assert.equal(await p.ev("v2.selected"), BRICK);

    await p.mouse("mouseMoved", await p.ev(near(4, 2)));
    await p.down("KeyC");
    for (const x of [5, 6, 7]) { await p.mouse("mouseMoved", await p.ev(near(x, 2))); await p.until(`${blockNear(x, 2)} === ${BRICK}`); }
    await p.up("KeyC");
    assert.equal(await p.ev(blockNear(4, 2)), BRICK, "C places at the mouse");

    await dragBlock(p, TNT, -4, 2, () => p.shot("drag"));
    assert.equal(await p.ev(blockNear(-4, 2)), TNT);

    const a = await p.ev(near(-4, 4)), b = await p.ev(near(3, 4));
    await p.mouse("mouseMoved", a); await p.mouse("mousePressed", a, "left", 1); await p.mouse("mouseMoved", b, "left", 1); await p.mouse("mouseReleased", b, "left", 0);
    for (let x = -4; x <= 3; x++) assert.equal(await p.ev(blockNear(x, 4)), TNT, "no gaps in a line");
    await p.mouse("mousePressed", a, "right", 2); await p.mouse("mouseReleased", a, "right", 0);
    assert.equal(await p.ev(blockNear(-4, 4)), 0);
    await p.press("KeyZ"); await p.press("KeyZ");
    assert.equal(await p.ev(blockNear(2, 4)), 0);
    assert.equal(await p.ev(blockNear(-4, 2)), TNT);

    await p.click("document.querySelector('#world-name')");
    await p.send("Input.insertText", { text: "Test fort" });
    await p.click(button("Save"));
    assert.ok(await p.ev("!!JSON.parse(localStorage.mega_zombies_v2).worlds['Test fort']"));
    await p.shot("build");
    // Coming back later, the same name asks before it replaces the saved world.
    await p.click(button("Menu")); await p.click(button("Build")); // Menu leads to the title screen; Build starts empty
    assert.equal(await p.ev("v2.game.world.cells.some(c => c)"), false, "a new world is empty");
    await p.click("document.querySelector('#world-name')");
    await p.send("Input.insertText", { text: "Test fort" });
    const saved = "JSON.parse(localStorage.mega_zombies_v2).worlds['Test fort'].cells.filter(c => c).length";
    await p.click(button("Save"));
    assert.ok(await p.ev(`${saved} > 0`));
    await p.click(button("Save"));
    assert.equal(await p.ev(saved), 0);
});

v2("opening another world keeps the unsaved one behind Undo", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.cells.fill(0), v2.game.world.restore(v2.game.world.cells.slice())");
    await dragBlock(p, BRICK, 3, 2); // a dragged block must survive too
    assert.equal(await p.ev(blockNear(3, 2)), BRICK);
    await p.ev("window.before = v2.game.world.cells.join()");
    await p.click(button("Menu")); await p.click(button("Worlds"));
    await p.until("document.querySelectorAll('.world-list')[1].querySelector('button')");
    await p.shot("worlds");
    await p.click("document.querySelectorAll('.world-list')[1].querySelectorAll('button')[1]");
    await p.until("v2.screen === 'build' && !v2.paused && v2.game.world.cells.join() !== before");
    await p.press("KeyZ");
    assert.ok(await p.ev("v2.game.world.cells.join() === before"));
});

v2("playing: walk and fight; the world cannot change; Esc goes to the title screen", async p => {
    await p.click(button("Play"));
    assert.equal(await p.ev("v2.screen"), "play");
    await p.ev("v2.game.spawnT = v2.game.creatureT = v2.game.weatherT = 1e9, v2.game.world.cells.fill(0), v2.game.world.version++");
    assert.equal(await p.ev("getComputedStyle(document.querySelector('#panel')).display"), "none", "no side panel in a game");
    const x = await p.ev("v2.game.player.x");
    await p.down("KeyD"); await p.until(`v2.game.player.x > ${x} + 1.2`); await p.up("KeyD");
    await p.until("Math.abs(v2.game.player.vx) < .01");

    // Nothing the player does changes the world.
    await p.mouse("mouseMoved", await p.ev(near(3, 2)));
    await p.press("KeyC");
    const a = await p.ev(near(-2, 3));
    await p.mouse("mousePressed", a, "left", 1); await p.mouse("mouseReleased", a, "left", 0);
    assert.equal(await p.ev("v2.game.world.cells.some(c => c)"), false);
    assert.equal(await p.ev("v2.cursor"), null, "no place marker in a game");

    await p.down("Space"); await p.until("v2.game.player.swordCd > 0"); await p.up("Space");
    assert.equal(await p.ev("v2.screen + v2.paused"), "playfalse", "Space must not press a panel button");
    await p.down("KeyF"); await p.until("v2.game.player.bowCd > 0"); await p.up("KeyF");
    await p.shot("play");

    await p.press("Escape");
    assert.equal(await p.ev("v2.screen"), "title");
    assert.deepEqual(await p.ev("[...document.querySelectorAll('.title-sheet > button')].map(b => b.textContent)"), ["Play", "Build", "Edit"]);
    await p.shot("title-menu");
    await p.click(button("Help")); await p.click(button("All keys and tips")); await p.shot("keys");
    assert.ok(await p.ev("document.querySelector('.sheet').getBoundingClientRect().bottom <= innerHeight"), "help fits the window");
    await p.press("Escape"); await p.press("Escape");
    await p.click(button("Play"));
    assert.equal(await p.ev("v2.screen"), "play");

    await p.ev("v2.game.score = 70, v2.game.lose('test'), 0");
    await p.until("document.querySelector('#menu.end')");
    await p.shot("game-over");
    await p.press("Space"); // a late sword swing must not press "Play again"
    assert.ok(await p.ev("v2.game.state === 'lost' && !!document.querySelector('#menu.end')"));
    await p.click(button("Play again"));
    assert.ok(await p.ev("v2.game.state === 'playing' && v2.game.score === 0"));
});

v2("gamepad: menus, walking, fighting, Start for the title, and no accidental restart", async p => {
    await p.ev(`window.pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        navigator.getGamepads = () => [pad, null, null, null];
        window.frames2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); 0`);
    const set = (b, on) => p.ev(`pad.buttons[${b}].pressed = ${on}, frames2().then(() => 1)`);
    const tap = async b => { await set(b, true); await set(b, false); };
    await tap(13); await tap(12); await tap(0); // down, up, A on "Play"
    assert.equal(await p.ev("v2.screen"), "play");
    await p.ev("v2.game.spawnT = v2.game.creatureT = v2.game.weatherT = 1e9, v2.game.world.cells.fill(0), v2.game.world.version++");
    const x = await p.ev("v2.game.player.x");
    await p.ev("pad.axes[0] = 1"); await p.until(`v2.game.player.x > ${x} + 1`); await p.ev("pad.axes[0] = 0");
    await p.until("Math.abs(v2.game.player.vx) < .01");
    await tap(1); await tap(2);
    assert.equal(await p.ev("v2.game.world.cells.some(c => c)"), false, "B and X change nothing in a game");
    await set(0, true); assert.ok(await p.ev("v2.game.player.swordCd > 0")); await set(0, false);
    await tap(9); assert.equal(await p.ev("v2.screen"), "title", "Start leads to the title screen");
    await tap(0); assert.equal(await p.ev("v2.screen"), "play", "A on Play");
    await p.ev("v2.game.lose('test')"); await p.until("document.querySelector('#menu.end')");
    await tap(0);
    assert.equal(await p.ev("v2.game.state"), "lost");
    await sleep(1250); await tap(0);
    assert.equal(await p.ev("v2.game.state"), "playing");
});

v2("a damaged save still opens the game", async p => {
    for (const bad of ['{"settings":{"hidden":[' + Array.from({ length: 58 }, (_, i) => i + 1) + ']}}', '{"settings":7,"draft":3,"worlds":5}', "nonsense"]) {
        await p.ev(`localStorage.mega_zombies_v2 = ${JSON.stringify(bad)}, window.onpagehide = null, delete window.v2, 0`);
        await p.send("Page.reload");
        await p.until("window.v2?.game && document.readyState === 'complete'");
        assert.ok(await p.ev("document.querySelectorAll('#block-list .slot').length > 0"));
    }
});

v2("small window: every block and the Play button can be reached", async p => {
    await p.click(button("Build"));
    await turnTo(p, 58);
    await p.click(slot(58));
    assert.equal(await p.ev("v2.selected"), 58);
    assert.ok(await p.ev(`(() => { const r = ${button("Play")}.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; })()`));
    for (const [w, h] of [[1024, 640], [1440, 900]]) for (const size of [70, 100, 130, 150]) {
        await p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await p.ev(`v2.settings.uiSize = ${size}, v2.preset("normal"), new Promise(r => requestAnimationFrame(() => r(1)))`);
        for (const id of ["btn-play", "btn-menu", "btn-settings"]) assert.ok(await p.ev(`document.getElementById("${id}").getBoundingClientRect().bottom <= innerHeight`), `${id} at ${w}x${h}, ${size}%`);
        if (size === 150) await p.shot(`panel-150-${w}`);
    }
}, { width: 1024, height: 640 });

v2("every creature and weather draws without errors, and fast", async p => {
    await p.until("v2.game.time > 2");
    await p.shot("title");
    await p.ev("Promise.all([import('/v2/creatures.js'), import('/v2/weather.js')]).then(([c, w]) => { window.C = c; window.We = w; })");
    await p.click(button("Play"));
    await p.ev("v2.openMenu('settings'), 0"); // a menu stops the game loop
    await p.ev(`document.querySelector("#menu").style.display = "none";
        window.pose = night => {
            const g = v2.game, h = g.homeSpot();
            Object.assign(g, { zombies: [], creatures: [], shots: [], strikes: [], weather: null, snow: 0, spawnT: 1e9, creatureT: 1e9, weatherT: 1e9, isNight: night, night: 1, phaseLen: 65, phaseT: 40 });
            Object.assign(g.player, { hp: 20, dead: false, x: h.x, y: h.y, vx: 0, vy: 0 });
            v2.renderer.reset();
            return g;
        };
        window.run = s => { const g = v2.game; for (let i = 0; i < s * 60; i++) { g.player.hp = 20; g.step(1 / 60); v2.renderer.effects(g.fx); g.fx.length = 0; } }; 0`);
    await p.ev(`{ const g = pose(true), b = g.player;
        [["raptor", -9, -3], ["strider", -5, -2], ["spider", 5, -4], ["slender", 9, 1], ["ghost", -6, 4], ["slenderman", 4, 3]].forEach(([t, x, y]) => C.spawnCreature(g, t, { x: b.x + x, y: b.y + y }));
        ["shambler", "runner", "spitter", "brute"].forEach((t, i) => g.spawnZombie(t, { x: b.x - 3 + i * 2, y: b.y + 5 }));
        for (const c of g.creatures) { c.target = c.id % 2 ? g.player : g.zombies[0]; } } 0`);
    await sleep(100); await p.shot("creatures-night");
    await p.ev("Object.assign(v2.game, { isNight: false, phaseT: 30, phaseLen: 40 }), 0");
    await sleep(100); await p.shot("creatures-day");
    for (const type of ["wind", "snow", "storm", "tornado", "fog", "meteors"]) {
        await p.ev(`{ const g = pose(false); g.phaseLen = g.phaseT = 60;
            const w = We.startWeather(g, "${type}");
            if (w.type === "tornado") { w.x = g.player.x + 5; w.y = g.player.y + 2; w.to = { x: w.x, y: w.y }; }
            for (let i = 0; i < 3; i++) g.spawnZombie("shambler", { x: g.player.x - 4 + i * 2, y: g.player.y + 4 });
            run(${type === "snow" ? 9 : 3});
            for (let i = 0; i < 300 && "${type}".match(/storm|meteors/) && !g.strikes.some(s => s.t < .5); i++) run(1 / 60); }`);
        await sleep(100); await p.shot(`weather-${type}`);
    }
    await p.ev("{ const g = pose(false); g.world.cells.fill(0); Object.keys(v2.BLOCKS).slice(1).forEach((id, i) => g.world.set(21 + i % 12 * 2, 14 + Math.floor(i / 12) * 3, Number(id))); g.player.x = 33; g.player.y = 20.8; }");
    await sleep(100); await p.shot("all-blocks");
    await p.ev("v2.game.snow = 1, 0"); await sleep(100); await p.shot("all-blocks-snow");
    // A crowded night: 60 zombies, 8 creatures, lots of lights.
    const ms = await p.ev(`(() => { const g = pose(true);
        for (let i = 0; i < 60; i++) g.spawnZombie("shambler", g.edgeSpot(0));
        for (const t of Object.keys(C.CREATURES)) C.spawnCreature(g, t);
        We.startWeather(g, "snow");
        const t0 = performance.now();
        for (let i = 0; i < 120; i++) { g.player.hp = 20; g.step(1 / 60); v2.renderer.effects(g.fx); g.fx.length = 0; v2.renderer.draw(g, 1 / 60); }
        v2.renderer.c.getImageData(0, 0, 1, 1);
        return (performance.now() - t0) / 120; })()`);
    console.log(`crowded frame: ${ms.toFixed(1)} ms`);
    assert.ok(ms < 16, `a crowded frame took ${ms.toFixed(1)} ms`);
});

v2("a new player gets the simple game", async p => {
    assert.equal(await p.ev("v2.settings.autoFight && v2.settings.unlimitedLives"), true);
    assert.equal(await p.ev("v2.game.demo && v2.game.cfg.c_slender"), false, "nor does the title scene show Slenderman");
    await p.ev("v2.preset('normal')"); assert.equal(await p.ev("v2.game.cfg.c_slender"), true);
    await p.ev("v2.preset('kid')"); assert.equal(await p.ev("v2.game.cfg.c_slender"), false);
    await p.click(button("Help")); await p.shot("kid-help"); await p.press("Escape");
    await p.click(button("Build"));
    for (const t of ["Build", "Colors", "Nature", "Traps", "Magic"]) {
        await p.ev(`v2.showTab("${t}")`);
        assert.ok(await p.ev("(() => { const l = document.querySelector('#block-list'); return l.scrollHeight <= l.clientHeight + 1; })()"), `${t} fits without scrolling`);
        await p.shot(`panel-${t}`);
    }
    await p.press("Escape"); await p.click(button("Play"));
    await p.until("v2.game.time > 1");
    await p.shot("kid-play");
    assert.ok(await p.ev("v2.renderer.scale < 3"), "smaller than before");
}, undefined, true);

v2("picking a tile says its name once, and with the recorded words when the browser's own voice hangs", async p => {
    await p.click(button("Build"));
    await p.ev(`window.asked = [], window.plays = 0, v2.settings.sound = true, v2.showTab("Build"),
        speechSynthesis.speak = u => { asked.push(u.text); if (!window.hang) u.onstart?.(); },
        (start => { AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer.duration < 0.9 && this.buffer.duration > 0.1) plays++; return start.apply(this, a); }; })(AudioBufferSourceNode.prototype.start), 0`);
    const at = await p.ev(`(() => { const r = ${slot(2)}.getBoundingClientRect(); return [r.x + 12, r.y + 12]; })()`);
    await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1); await sleep(800); await p.mouse("mouseReleased", at, "left", 0); // a slow click
    await sleep(800);
    assert.deepEqual(await p.ev("[asked, plays]"), [["Cobblestone"], 0], "once, in the browser's voice");
    await p.ev("window.hang = true, 0");
    await p.click(slot(3));
    await p.until("plays === 1", 4000); // "Brick", recorded
    await p.click(slot(4));
    await p.until("plays === 2", 2000);
    assert.deepEqual(await p.ev("asked"), ["Cobblestone", "Brick"], "the voice that hangs is not asked again");
});

v2("settings: the Words page has boxes to tick for the Mixer and the Potion Portal, each on its own", async p => {
    await p.click(button("Build"));
    await p.click("document.querySelector('#btn-settings')");
    await p.click("document.querySelector('.tabs [data-tab=words]')");
    const box = (key, n) => `document.querySelector('#set-${key} [data-value="${n}"]')`;
    const now = () => p.ev("[v2.settings.mixerWords, v2.settings.portalWords].join(' / ')");
    assert.equal(await now(), "3 / 3");
    await p.click(box("mixerWords", 4)); await p.click(box("mixerWords", 2)); await p.click(box("portalWords", 4));
    assert.equal(await now(), "2,3,4 / 3,4");
    await p.click(box("portalWords", 4));
    await p.click(box("portalWords", 3));
    assert.equal(await now(), "2,3,4 / 3", "the last box stays ticked");
    assert.equal(await p.ev(`${box("portalWords", 3)}.getAttribute("aria-checked") + ${box("portalWords", 4)}.getAttribute("aria-checked")`), "truefalse");
    assert.deepEqual(await p.ev("(() => { const s = JSON.parse(localStorage.mega_zombies_v2).settings; return [s.mixerWords, s.portalWords]; })()"), [[2, 3, 4], [3]], "remembered");
    await p.shot("settings-words");
});

v2("settings: every control works, applies at once and is remembered", async p => {
    await p.click(button("Build"));
    await p.click("document.querySelector('#btn-settings')");
    const count = await p.ev("document.querySelectorAll('.tabs button').length");
    for (let i = 0; i < count; i++) {
        await p.click(`document.querySelectorAll('.tabs button')[${i}]`);
        await p.shot(`settings-${i}`);
        // Move every control once and see the setting change.
        const stuck = await p.ev(`(() => { const bad = [];
            for (const b of document.querySelectorAll('.setting .switch')) { const k = b.id.slice(4), was = v2.settings[k]; b.click(); if (v2.settings[k] === was) bad.push(k); b.click(); if (v2.settings[k] !== was) bad.push(k); }
            for (const r of document.querySelectorAll('.setting input')) { const k = r.id.slice(4), was = v2.settings[k]; r.value = r.max; r.dispatchEvent(new Event('input')); if (v2.settings[k] !== Number(r.max)) bad.push(k); r.value = was; r.dispatchEvent(new Event('input')); if (v2.settings[k] !== was) bad.push(k); }
            return bad; })()`);
        assert.deepEqual(stuck, []);
    }
    assert.equal(await p.ev("document.querySelector('[data-preset=normal]').getAttribute('aria-pressed')"), "true");

    await p.click("document.querySelector('.tabs [data-tab=screen]')");
    const before = await p.ev("v2.renderer.scale");
    await p.ev("(() => { const r = document.querySelector('#set-zoom'); r.value = 50; r.dispatchEvent(new Event('input')); })()");
    assert.ok(await p.ev("v2.renderer.scale") < before);
    await p.click("document.querySelector('.tabs [data-tab=blocks]')");
    await p.click("document.querySelector('.pick-row .slot')"); // hide Planks
    await p.click(button("Hard"));
    await p.click(button("Done")); // straight back, no second menu
    assert.equal(await p.ev("v2.paused"), false);
    assert.equal(await p.ev("v2.showTab('Build'), document.querySelectorAll('[data-block=\"1\"]').length"), 0);
    assert.deepEqual(await p.ev("(() => { const s = JSON.parse(localStorage.mega_zombies_v2).settings; return [s.zoom, s.hidden, s.nightsToWin]; })()"), [50, [1], 10]);

    // Big text: the panel still works and dragging still lands on the right cell.
    await p.ev("v2.settings.uiSize = 130, v2.settings.hidden = [], v2.preset('kid'), v2.game.world.cells.fill(0), 0");
    await dragBlock(p, BRICK, 3, 2);
    assert.equal(await p.ev(blockNear(3, 2)), BRICK);
    await p.shot("big-ui");
});

v2("building: the mouse at an edge scrolls the view fast, the hero stays still", async p => {
    await p.click(button("Build"));
    const at = where => p.ev(`(() => { const r = document.querySelector('#view').getBoundingClientRect();
        return ({ right: [r.right - 10, r.top + r.height / 2], up: [r.left + r.width / 2, r.top + 10], middle: [r.left + r.width / 2, r.top + r.height / 2],
            left: [r.left + 8, r.top + r.height / 2], gone: [-40, r.top + r.height / 2], panel: [r.right + 60, r.top + r.height / 2] })["${where}"]; })()`.replace("${where}", where));
    const hero = await p.ev("[v2.game.player.x, v2.game.player.y].join()");
    const camX = () => p.ev("v2.renderer.cam.x"), camY = () => p.ev("v2.renderer.cam.y");
    const x0 = await camX(), y0 = await camY();
    await p.mouse("mouseMoved", await at("right"));
    await sleep(400);
    assert.ok(await camX() > x0 + 16 * 6, "fast to the right");
    await p.mouse("mouseMoved", await at("middle"));
    await sleep(100);
    let x = await camX(); await sleep(300);
    assert.equal(await camX(), x, "in the middle the view stays");
    await p.mouse("mouseMoved", await at("up"));
    await sleep(300);
    assert.ok(await camY() < y0, "up at the top edge");
    // Past the left edge, out of the window, it keeps going.
    await p.mouse("mouseMoved", await at("middle")); await sleep(100);
    x = await camX();
    await p.mouse("mouseMoved", await at("left")); // a real mouse crosses the edge on its way out
    await p.mouse("mouseMoved", await at("gone"));
    await sleep(300);
    assert.ok(await camX() < x - 16 * 4, "keeps scrolling past the edge");
    await p.mouse("mouseMoved", await at("panel"));
    await sleep(100); x = await camX(); await sleep(300);
    assert.equal(await camX(), x, "over the block panel the view stays");
    await p.down("ArrowDown"); await sleep(700); await p.up("ArrowDown");
    assert.ok(await camY() > y0, "arrow keys scroll too");
    assert.equal(await p.ev("[v2.game.player.x, v2.game.player.y].join()"), hero, "the hero never moved");
    await p.shot("edge-scroll");
});

v2("building with creatures: good guys, bad guys, a hero, then a battle", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    assert.deepEqual(await p.ev("[...document.querySelectorAll('#block-tabs button')].map(b => b.title)"), ["Build", "Colors", "Nature", "Traps", "Magic", "Home", "Good guys", "Bad guys", "Animals"]);
    // Picking a creature shouts its name, deep for bad guys.
    await p.ev("window.said = [], speechSynthesis.speak = u => u.onstart?.() || said.push([u.text, Math.round(u.pitch * 10) / 10]), v2.settings.sound = true, 0");
    await p.ev("v2.showTab('bad')"); await p.click(slot("verity"));
    assert.deepEqual(await p.ev("said"), [["Verity!", 0.3]]);
    // Blocks and tools say their names too.
    await p.ev("v2.showTab('Build')"); await p.click(slot(BRICK));
    await p.click(tool("eraser"));
    assert.deepEqual((await p.ev("said")).slice(1).map(s => s[0]), ["Brick", "Eraser"]);
    // The eraser, in the tools row above the buttons, removes what was placed.
    await dragBlock(p, BRICK, 2, 2);
    assert.equal(await p.ev(blockNear(2, 2)), BRICK);
    assert.equal(await p.ev(`${slot("eraser")} === null`), true, "the eraser left the item pages");
    await p.click(tool("eraser"));
    assert.equal(await p.ev("v2.selected"), "eraser");
    const spot = await p.ev(near(2, 2));
    await p.mouse("mouseMoved", spot); await p.mouse("mousePressed", spot, "left", 1); await p.mouse("mouseReleased", spot, "left", 0);
    assert.equal(await p.ev(blockNear(2, 2)), 0, "erased");
    // Animals go only where they live: a piranha on grass is refused, and the game says why.
    await p.ev("v2.showTab('animals')");
    await dragBlock(p, "piranha", 2, 2);
    assert.equal(await p.ev("v2.game.world.units.length"), 0, "no fish on grass");
    assert.match(await p.ev("document.getElementById('banner').textContent"), /water/);
    await dragBlock(p, "cow", 2, 2);
    assert.equal(await p.ev("v2.game.world.units[0]?.id"), "cow");
    await p.ev("v2.game.world.restore(v2.game.world.cells, []), 0");
    await dragBlock(p, "knight", -3, 2);
    await dragBlock(p, "archer", -4, 2);
    await p.shot("panel-good");
    await dragBlock(p, "brute", 4, 2);
    await dragBlock(p, "spider", 5, 3);
    await p.shot("panel-bad");
    assert.deepEqual(await p.ev("v2.game.world.units.map(u => u.id)"), ["knight", "archer", "brute", "spider"]);
    await p.until("v2.game.creatures.length === 3 && v2.game.zombies.length === 1");
    await p.shot("build-creatures");
    await p.mouse("mousePressed", await p.ev(near(4, 2)), "right", 2); await p.mouse("mouseReleased", await p.ev(near(4, 2)), "right", 0);
    assert.equal(await p.ev("v2.game.world.units.length"), 3, "right-click removes a creature");
    await p.press("KeyZ");
    assert.equal(await p.ev("v2.game.world.units.length"), 4, "undo brings it back");
    await p.click("document.getElementById('btn-play')");
    assert.equal(await p.ev("v2.screen"), "play");
    assert.equal(await p.ev("v2.game.battle && v2.game.player.absent"), true, "no hero: you watch");
    assert.deepEqual(await p.ev("[...document.querySelectorAll('#block-tabs button')].map(b => b.title).includes('Good guys')"), false);
    await sleep(1500); await p.shot("battle");
    await p.until("v2.game.cleared || v2.game.state !== 'playing'", 90000);
    if (await p.ev("v2.game.cleared")) { // the good guys won: the game goes on with days and zombies
        await sleep(300);
        assert.equal(await p.ev("v2.game.state === 'playing' && !v2.game.battle && v2.screen === 'play'"), true);
        assert.match(await p.ev("document.getElementById('banner').textContent"), /every bad guy/);
        await p.shot("battle-end");
        await p.press("Escape");
        await p.click(button("Edit"));
    } else {
        await p.until("document.querySelector('#menu.end')");
        assert.match(await p.ev("document.querySelector('#menu h1').textContent"), /guys win/);
        await p.shot("battle-end");
        await p.click(button("Edit this world"));
    }
    assert.equal(await p.ev("v2.game.world.units.length"), 4, "the creatures come back for editing");
    await dragBlock(p, "hero", 0, 3);
    await p.click("document.getElementById('btn-play')");
    assert.equal(await p.ev("v2.game.player.absent"), false, "with a hero you play");
});

test("the plain address opens V2", { skip: !haveChrome && "Google Chrome is not installed" }, () => withPage("/", async p => {
    await p.until("location.pathname === '/v2/' && window.v2?.game");
}));

test("the V1 title screen still works and links to V2", { skip: !haveChrome && "Google Chrome is not installed" }, () => withPage("/index.html", async p => {
    await p.until("document.querySelector('#title-screen.active #link-v2')");
    await p.shot("v1-title");
    await p.click("document.querySelector('#btn-title-construct')");
    await p.until("document.querySelector('#editor-screen.active')");
    await p.click("document.querySelector('#btn-back-title')");
    await p.click("document.querySelector('#link-v2')");
    await p.until("location.pathname === '/v2/' && window.v2?.game");
}));

v2("the black hole pulls a cow in, recycles a dog dropped on it, and gives out a treasure to collect", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), localStorage.removeItem('mega_zombies_v2'), 0");
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, HOLE, 0, 0);
    await dragBlock(p, HOLE, 3, 0); // only one fits: it moves
    assert.equal(await p.ev(`v2.game.world.cells.filter(id => id === ${HOLE}).length`), 1);
    await dragBlock(p, "cow", 0, 2);
    await dragBlock(p, "dog", -8, 4);
    await p.click(button("Play"));
    await settle(p);
    const h = await p.ev("[v2.game.hole().x, v2.game.hole().y]");
    await p.ev("(() => { const c = v2.game.creatures.find(c => c.type === 'cow'); c.x = v2.game.hole().x + 1.6; c.y = v2.game.hole().y + 0.6; })()"); // right at the edge of the halo
    await sleep(500);
    await p.shot("black-hole");
    await p.until("!v2.game.creatures.some(c => c.type === 'cow')", 6000);
    // The dog: click it, carry it, click on the hole.
    await settle(p);
    const dog = await p.ev("(() => { const e = v2.game.creatures.find(c => c.type === 'dog'); return [e.x, e.y - 0.4]; })()");
    await clickClick(p, await p.ev(screenAt(dog[0], dog[1])), await p.ev(screenAt(h[0], h[1])));
    await p.until("!v2.game.creatures.some(c => c.type === 'dog')", 3000);
    await p.until("v2.game.world.cells.some(id => id !== 0 && id !== 80)", 4000); // bones or a block came out
    // A treasure: it flies out, lands, and a click takes it into the collection.
    await p.ev("v2.game.player.x = v2.game.hole().x, v2.game.player.y = v2.game.hole().y + 8, 0"); // the hero stands just past where things land, so the click takes it and it stays on screen
    await p.ev("v2.game.tossTreasure(v2.game.hole(), 'diamond'), 0");
    await p.until("v2.game.pickups.some(k => k.kind === 'diamond')", 3000);
    // Bring the camera over the treasure, so it is in the middle of the screen, clear of the corners' buttons.
    await p.ev("(() => { const k = v2.game.pickups.find(k => k.kind === 'diamond'), pl = v2.game.player; pl.x = k.x; pl.y = Math.min(v2.H - 1, k.y + 3); })(), 0");
    await sleep(300);
    await p.shot("black-hole-treasure");
    await settle(p);
    const gem = await p.ev("(() => { const k = v2.game.pickups.find(k => k.kind === 'diamond'); return [k.x, k.y - 0.5]; })()");
    const at = await p.ev(screenAt(gem[0], gem[1]));
    await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1); await p.mouse("mouseReleased", at, "left", 0);
    await p.until("!v2.game.pickups.some(k => k.kind === 'diamond')", 2000);
    await p.until(`document.querySelector('#hud-treasures [aria-label="Diamond: 1"]') !== null`, 2000);
    assert.equal(await p.ev("v2.game.found.diamond"), 1, "in this game's collection");
    await sleep(300);
    await p.shot("treasure-collected");
});

v2("in a game the small toolbox has the eraser, the hand, the black hole and the potion portal", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, "cow", -6, 0);
    await dragBlock(p, 1, 6, 0); // a block to erase
    await p.click(button("Play"));
    assert.deepEqual(await p.ev("[...document.querySelectorAll('#play-tool-row button')].map(b => [b.id, b.getBoundingClientRect().width])"), [["play-eraser", 26], ["play-hand", 26], ["play-hole", 26], ["play-potion", 26]]);
    assert.equal(await p.ev("document.getElementById('play-hand').getAttribute('aria-pressed')"), "true", "a game starts with the hand");
    const cow = await p.ev("(() => { const e = v2.game.creatures.find(c => c.type === 'cow'); return [e.x, e.y - 0.4]; })()");
    const brick = await p.ev("(() => { const i = v2.game.world.cells.findIndex(id => id === 1); return [i % v2.W + 0.5, Math.floor(i / v2.W) + 0.5]; })()");
    await p.click("document.getElementById('play-eraser')");
    await p.shot("play-tools");
    for (const at of [cow, brick]) { const s = await p.ev(screenAt(at[0], at[1])); await p.mouse("mouseMoved", s); await p.mouse("mousePressed", s, "left", 1); await p.mouse("mouseReleased", s, "left", 0); }
    assert.equal(await p.ev("v2.game.creatures.some(c => c.type === 'cow' && !c.gone)"), false, "the eraser took the cow");
    assert.equal(await p.ev("v2.game.world.cells.includes(1)"), false, "and the block");
    await p.click("document.getElementById('play-hole')");
    const [hx, hy] = await p.ev("[Math.floor(v2.game.player.x) + 4, Math.floor(v2.game.player.y) - 3]");
    const spot = await p.ev(screenAt(hx + 0.5, hy + 0.5));
    await p.mouse("mouseMoved", spot); await p.mouse("mousePressed", spot, "left", 1); await p.mouse("mouseReleased", spot, "left", 0);
    assert.equal(await p.ev(`v2.game.world.get(${hx}, ${hy})`), HOLE);
    await sleep(400);
    await p.shot("play-hole");
    assert.equal(await p.ev("document.getElementById('play-hand').getAttribute('aria-pressed')"), "true", "back to the hand");
});

v2("in a game the hand moves the black hole and the mixer, picked up anywhere on their pictures", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, MIXER, -5, -1);
    await dragBlock(p, HOLE, 5, -1);
    await p.click(button("Play"));
    await settle(p);
    const where = id => p.ev(`(() => { const i = v2.game.world.cells.indexOf(${id}); return i < 0 ? null : [i % v2.W, Math.floor(i / v2.W)]; })()`);
    for (const [id, grabAt] of [[MIXER, ([x, y]) => [x + 0.9, y - 2.2]], [HOLE, ([x, y]) => [x + 1.4, y + 0.6]]]) { // the machine's body, the edge of the disc
        const before = await where(id);
        const [px, py] = await p.ev("[Math.floor(v2.game.player.x), Math.floor(v2.game.player.y)]");
        const to = [px + (id === MIXER ? -3 : 3), py + 3];
        const a = grabAt(before);
        await clickClick(p, await p.ev(screenAt(a[0], a[1])), await p.ev(screenAt(to[0] + 0.5, to[1] + 0.5)));
        await sleep(150);
        assert.deepEqual(await where(id), to, `${id} moved`);
    }
    assert.equal(await p.ev("v2.game.mixer.x"), (await where(MIXER))[0] + 0.5, "the mixer works where it was put");
});

v2("a treasure dragged from the collection into the mixer brings out a legend", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, MIXER, 0, -1);
    await p.click(button("Play"));
    assert.equal(await p.ev("document.querySelectorAll('#hud-treasures .gem').length"), 0, "a game starts with no treasures");
    await p.ev("(() => { const g = v2.game; g.pickups.push({ type: 'treasure', kind: 'diamond', x: g.player.x + 0.2, y: g.player.y, t: Infinity }); })(), 0");
    await p.until(`document.querySelector('#hud-treasures [data-treasure="diamond"]') !== null`, 2000);
    await settle(p);
    const from = await p.ev(`(() => { const r = document.querySelector('#hud-treasures [data-treasure="diamond"]').getBoundingClientRect(); return [r.x + 8, r.y + 8]; })()`);
    const m = await p.ev("[v2.game.mixer.x, v2.game.mixer.y]");
    await dragFromTo(p, from, await p.ev(screenAt(m[0], m[1] - 2)));
    assert.equal(await p.ev("v2.game.mixer.slots[0]?.kind"), "treasure", "in it went");
    assert.equal(await p.ev("document.querySelectorAll('#hud-treasures .gem').length"), 0, "gone from the collection");
    await p.ev("(() => { const g = v2.game; g.feedBlock(17, g.mixer.x, g.mixer.y - 1); g.payCoin(g.mixer.sound); })(), 0");
    await p.until("v2.game.creatures.some(c => c.type === 'legend')", 5000);
    assert.equal(await p.ev("v2.game.creatures.find(c => c.type === 'legend').name"), "Crystal Dragon");
    assert.match(await p.ev("document.getElementById('banner').textContent"), /LEGEND/);
    await sleep(900);
    await p.shot("legend-born");
    // Every legend, for a look.
    await p.ev(`import("/v2/legends.js").then(({ LEGENDS }) => import("/v2/creatures.js").then(({ spawnCreature }) => { const g = v2.game, p = g.player;
        LEGENDS.forEach((L, i) => { const [c] = spawnCreature(g, "legend", { x: p.x - 9 + (i % 6) * 3.6, y: p.y - 3 + Math.floor(i / 6) * 5 }, { team: "good" }); Object.assign(c, { legend: L.id, name: L.name, flies: !!L.flies, mSpeed: 0, hp: 9999 }); }); return 1; }))`);
    await sleep(600);
    await p.shot("legends-all");
});

v2("the hero climbs onto a friendly mixed monster, rides it, fires its weapon with X and hops off with E", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 0);
    await p.click(button("Play"));
    await p.ev(`Promise.all([import("/v2/creatures.js"), import("/v2/engine.js")]).then(([C, E]) => { const g = v2.game, pl = g.player;
        g.spawnT = g.creatureT = g.weatherT = 1e9;
        const [m] = C.spawnCreature(g, "mutant", { x: pl.x + 1.2, y: pl.y }, { team: "good" });
        Object.assign(m, E.mutantStats([{ kind: "creature", type: "cow" }, { kind: "creature", type: "dragon" }], g.rng, {}), { born: 0, size: 1.2, rad: 0.5, hp: 999, maxHp: 999, weapon: { el: "snow", how: "cannon", mod: null }, weaponName: "Snow Cannon" });
        return 1; })`);
    await settle(p);
    await p.until("v2.renderer.rideBox", 3000);
    await p.shot("ride-bubble");
    const at = await p.ev("(() => { const r = v2.renderer, b = r.el.getBoundingClientRect(), x = r.rideBox; return [b.left + (x.x + x.w / 2 - r.ox) * r.scale, b.top + (x.y + x.h / 2 - r.oy) * r.scale]; })()");
    await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1); await p.mouse("mouseReleased", at, "left", 0);
    assert.ok(await p.ev("!!v2.game.player.climb"), "a click on the bubble starts the climb");
    await sleep(250);
    await p.shot("ride-climb");
    await p.until("v2.game.player.riding && !v2.game.player.climb", 3000);
    assert.match(await p.ev("document.getElementById('banner').textContent"), /Snow Cannon/);
    await p.ev("(() => { const g = v2.game, m = g.player.riding; g.spawnZombie('shambler', { x: m.x + 4, y: m.y }).hp = 999; return 1; })()");
    await p.down("KeyX"); await sleep(120);
    await p.until("v2.game.shots.some(s => s.el === 'snow')", 2000);
    await p.shot("ride-fire");
    await p.up("KeyX");
    await p.down("ArrowDown"); await sleep(500); await p.up("ArrowDown");
    assert.ok(await p.ev("v2.game.player.y === v2.game.player.riding.y + 0.02"), "the hero moves with it");
    await p.press("KeyE");
    await p.until("!v2.game.player.riding && v2.game.player.z === 0", 2000);
});

v2("a pinch on the touchpad zooms the map, not the page", async p => {
    await p.click(button("Play"));
    const before = await p.ev("[v2.settings.zoom, v2.renderer.scale]");
    const pinch = dy => p.ev(`(() => { const e = new WheelEvent("wheel", { deltaY: ${dy}, ctrlKey: true, bubbles: true, cancelable: true }); document.getElementById("view").dispatchEvent(e); return e.defaultPrevented; })()`);
    for (let i = 0; i < 6; i++) assert.ok(await pinch(-20), "the page does not zoom");
    const bigger = await p.ev("[v2.settings.zoom, v2.renderer.scale]");
    assert.ok(bigger[0] > before[0] && bigger[1] > before[1], `zoomed in: ${before} -> ${bigger}`);
    for (let i = 0; i < 12; i++) await pinch(25);
    const smaller = await p.ev("[v2.settings.zoom, v2.renderer.scale]");
    assert.ok(smaller[0] < before[0] && smaller[1] < before[1], `zoomed out: ${before} -> ${smaller}`);
    await sleep(600);
    assert.equal(await p.ev("JSON.parse(localStorage.getItem('mega_zombies_v2')).settings.zoom"), smaller[0], "saved");
});

v2("the hand moves creatures; in a game it feeds the Monster Mixer, which wants the right sound coin", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await p.ev("window.said = [], speechSynthesis.speak = u => u.onstart?.() || said.push(u.text), v2.settings.sound = true, 0");
    assert.deepEqual(await p.ev("[...document.querySelectorAll('#tools button')].map(b => b.dataset.tool)"), ["eraser", "hand", String(MIXER), String(HOLE), "82"]);
    assert.ok(await p.ev(`v2.showTab("Magic"), !document.querySelector('#block-list [data-block="${MIXER}"]')`), "the mixer is not on the Magic page");
    // While building, the hand lifts a placed cow and puts it somewhere else.
    await dragBlock(p, "cow", 2, 2);
    await p.click(tool("hand"));
    assert.equal(await p.ev("v2.selected"), "hand");
    await dragFromTo(p, await p.ev(near(2, 2)), await p.ev(near(4, 3)));
    assert.equal(await p.ev("v2.game.world.units.map(u => u.id).join()"), "cow");
    assert.equal(await p.ev(`v2.game.world.unitAt(Math.floor(v2.game.player.x) + 4, Math.floor(v2.game.player.y) + 3)?.id`), "cow");
    await dragBlock(p, "dog", -3, 3);
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, MIXER, 0, -2);
    await p.click(tool("eraser")); // whatever was picked while building, in a game the mouse grabs
    await p.click(button("Play"));
    assert.equal(await p.ev("v2.screen"), "play");
    assert.equal(await p.ev("v2.game.mixer.need"), 2);
    assert.ok(await p.ev("getComputedStyle(document.getElementById('play-tools')).display !== 'none'"), "the hand is on the play screen");
    await p.click("document.getElementById('play-hand')");
    assert.match(await p.ev("document.getElementById('banner').textContent"), /Drag/);
    // Grab each animal and drop it on the machine.
    const m = await p.ev("[v2.game.mixer.x, v2.game.mixer.y]");
    for (const type of ["cow", "dog"]) { // the cow is dragged; the dog is clicked, carried, and clicked into the machine
        const at = await p.ev(`(() => { const e = v2.game.creatures.find(c => c.type === "${type}"); return [e.x, e.y - 0.4]; })()`);
        if (type === "cow") await dragFromTo(p, await p.ev(screenAt(at[0], at[1])), await p.ev(screenAt(m[0], m[1] - 1.5)));
        else await clickClick(p, await p.ev(screenAt(at[0], at[1])), await p.ev(screenAt(m[0], m[1] - 1.5)), async () =>
            assert.ok(await p.ev(`!!v2.game.creatures.find(c => c.type === "dog")?.held`), "one click picks it up; it follows the mouse"));
    }
    assert.equal(await p.ev("v2.game.mixer.slots.length"), 2, "both went in");
    assert.ok((await p.ev("said")).includes("Cow!"), "grabbing shouts the name");
    await p.until("document.querySelectorAll('#coins .coin').length === 5");
    const sound = await p.ev("v2.game.mixer.sound");
    await p.until(`v2.heard.at(-1) === "${sound}"`);
    await p.shot("mixer-coins");
    // The speaker button says it again.
    const n = await p.ev("v2.heard.length");
    await p.mouse("mouseMoved", await p.ev(screenAt("v2.Renderer.speakerAt(v2.game.mixer).x", "v2.Renderer.speakerAt(v2.game.mixer).y")));
    await p.mouse("mousePressed", await p.ev(screenAt("v2.Renderer.speakerAt(v2.game.mixer).x", "v2.Renderer.speakerAt(v2.game.mixer).y")), "left", 1);
    await p.mouse("mouseReleased", await p.ev(screenAt("v2.Renderer.speakerAt(v2.game.mixer).x", "v2.Renderer.speakerAt(v2.game.mixer).y")), "left", 0);
    assert.equal(await p.ev("v2.heard.length"), n + 1);
    // A wrong coin bounces back and is gone; the right one starts the machine.
    const coinAt = k => p.ev(`(() => { const r = document.querySelector('#coins [data-coin="' + ${JSON.stringify(k)} + '"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const wrong = await p.ev(`v2.game.mixer.coins.find(k => k !== "${sound}")`);
    await dragFromTo(p, await coinAt(wrong), await p.ev(screenAt(m[0], m[1] - 1)));
    await p.until(`document.getElementById('banner').textContent.includes("Wrong coin")`);
    assert.equal(await p.ev("document.querySelectorAll('#coins .coin').length"), 0, "no coins while the alarm rings");
    await sleep(500);
    await p.shot("mixer-alarm");
    await p.until("document.querySelectorAll('#coins .coin').length === 5", 4000); // back, shuffled
    assert.ok(await p.ev(`!!document.querySelector('#coins [data-coin="${wrong}"]')`), "the wrong coin came back too");
    await dragFromTo(p, await coinAt(sound), await p.ev(screenAt(m[0], m[1] - 1)));
    await p.until("v2.game.creatures.some(c => c.type === 'mutant')", 5000);
    assert.equal(await p.ev("document.querySelectorAll('#coins .coin').length"), 0);
    const name = await p.ev("v2.game.creatures.find(c => c.type === 'mutant').name");
    assert.match(name, /^(Evil )?((Tiny|Giant|Colossal) )?(The )?[A-Z][a-z]+ Cowdog$/);
    await p.until(`said.includes("${name}!")`);
    await sleep(300);
    await p.shot("mixer-monster");
    // In a game the hand moves anything: a tree too.
    const tree = await p.ev(`(() => { const w = v2.game.world, r = v2.renderer, b = r.el.getBoundingClientRect();
        const seen = (x, y) => { // on the screen, and not under the book's icon or the tools
            const X = b.left + ((x + 0.5) * 16 - r.ox) * r.scale, Y = b.top + ((y + 0.5) * 16 - r.oy) * r.scale;
            const edge = 70, s = document.getElementById('stage').getBoundingClientRect(); // nearer to an edge the mouse scrolls the map, and the places worked out here would move
            if (X < s.left + edge || X > s.right - edge || Y < s.top + edge || Y > s.bottom - edge) return false;
            return r.cellAt(X, Y)?.x === x && document.elementFromPoint(X, Y) === r.el;
        };
        for (let y = 1; y < v2.H - 1; y++) for (let x = 1; x < v2.W - 4; x++) if (seen(x, y) && seen(x + 3, y) && w.get(x, y) === 0 && w.get(x + 3, y) === 0 && !w.unitAt(x, y) && !w.unitAt(x + 3, y) && ![v2.game.player, ...v2.game.zombies, ...v2.game.creatures].some(e => Math.abs(e.x - x - 2) < 6 + (e.size ?? 1) && Math.abs(e.y - y) < 6 + 2 * (e.size ?? 1))) { w.set(x, y, 9); return [x, y]; } })()`);
    await dragFromTo(p, await p.ev(screenAt(tree[0] + 0.5, tree[1] + 0.5)), await p.ev(screenAt(tree[0] + 3.5, tree[1] + 0.5)));
    assert.deepEqual(await p.ev(`[v2.game.world.get(${tree[0]}, ${tree[1]}), v2.game.world.get(${tree[0] + 3}, ${tree[1]})]`), [0, 9], "the tree moved");
    // ...and into the mixer, with two clicks.
    await clickClick(p, await p.ev(screenAt(tree[0] + 3.5, tree[1] + 0.5)), await p.ev(screenAt(m[0], m[1] - 1.5)));
    assert.deepEqual(await p.ev("v2.game.mixer.slots.map(e => [e.kind, e.type])"), [["block", 9]], "a tree in the funnel");
    assert.equal(await p.ev(`v2.game.world.get(${tree[0] + 3}, ${tree[1]})`), 0);
    // Two wrong coins: after the alarm the mixer spits everything out.
    await p.ev("v2.game.feedBlock(3, v2.game.mixer.x, v2.game.mixer.y - 1), 0"); // a brick fills the second funnel
    await p.until("v2.game.mixer.coins.length === 5");
    const wrongOne = () => p.ev("(() => { const m = v2.game.mixer; return v2.game.payCoin(m.coins.find(k => k !== m.sound)); })()");
    assert.equal(await wrongOne(), "wrong");
    await p.until("v2.game.mixer.alarmT <= 0", 4000);
    assert.equal(await wrongOne(), "wrong");
    await p.until(`document.getElementById('banner').textContent.includes("Out they come")`);
    await p.until("v2.game.mixer.slots.length === 0", 4000);
    await sleep(250);
    await p.shot("mixer-spit");
    await p.until("v2.game.world.cells.filter(id => id === 3).length === 1 && v2.game.world.cells.filter(id => id === 9).length === 1", 3000); // the brick and the tree land
    // A line-up of random mixed monsters, tiny to colossal, for the screenshot.
    await p.ev(`(async () => {
        const { mutantStats } = await import("./engine.js"), g = v2.game, base = g.creatures.find(c => c.type === "mutant");
        let r = 5; const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647);
        const parts = [[{ kind: "creature", type: "dragon" }, { kind: "creature", type: "cow" }], [{ kind: "zombie", type: "brute" }, { kind: "creature", type: "slenderman" }, { kind: "creature", type: "dog" }], [{ kind: "creature", type: "sirenhead" }, { kind: "creature", type: "spider" }]];
        for (const [i, size] of [0.4, 0.6, 1.2, 2, 3.5, 9].entries()) {
            let s; do s = mutantStats(parts[i % 3], rng); while (Math.abs(s.size - size) > (size > 6 ? 3 : 0.4));
            g.creatures.push({ ...base, ...s, pal: undefined, id: 900 + i, boxes: undefined, born: 0, x: 8 + i * 8, y: 30, vx: 0, vy: 0, target: null, mSpeed: 0 });
        }
    })()`);
    await sleep(400);
    await p.shot("mixer-monsters-lineup");
    // A gallery of 12 random mixed monsters at one size, to see how different they look.
    await p.ev(`(async () => {
        const { mutantStats } = await import("./engine.js"), { drawCreature } = await import("./art.js");
        const cv = document.createElement("canvas"); cv.width = 1440; cv.height = 900; cv.id = "gallery";
        Object.assign(cv.style, { position: "fixed", inset: 0, zIndex: 99, background: "#2a2018", imageRendering: "pixelated" });
        document.body.append(cv);
        const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
        const kinds = ["cow", "dog", "dragon", "slenderman", "sirenhead", "spider", "falsity", "pig", "eagle", "ghost", "whale", "cat"];
        let r = 17; const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 24; i++) {
            const parts = Array.from({ length: 2 }, () => rng() < 0.2 ? { kind: "block", type: [9, 3, 17, 12, 20][Math.floor(rng() * 5)] } : { kind: "creature", type: kinds[Math.floor(rng() * kinds.length)], team: "good" });
            const s = mutantStats(parts, rng, { evil: i % 2 === 1 }), size = s.look.mood === "tall" ? 1.6 : 2.6;
            s.look.size = size;
            const e = { kind: "creature", type: "mutant", id: 50 + i, ...s, size, dir: "right", walk: 1, vx: 0, vy: 0, z: 0, flash: 0, t: 1, lunge: 0, born: 0, team: i % 2 ? "bad" : "good" };
            const x = 90 + (i % 8) * 180, y = 280 + Math.floor(i / 8) * 300;
            drawCreature(c, x, y, e, 1.3 + i);
            c.fillStyle = "#fff"; c.font = "11px monospace"; c.textAlign = "center"; c.fillText(s.name.slice(0, 24), x, y + 18);
        }
    })()`);
    await sleep(100);
    await p.shot("mixer-monsters-gallery");
    await p.ev("document.getElementById('gallery').remove()");
    // Every horror form draws in every mood, walking and biting, and a sweet one made before still draws.
    const drawn = await p.ev(`(async () => {
        const { mutantStats, FORMS, MOODS } = await import("./engine.js"), { drawMutant } = await import("./mutantArt.js");
        const cv = document.createElement("canvas"); cv.width = cv.height = 260; const cc = cv.getContext("2d");
        let r = 3; const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647), out = [];
        const base = mutantStats([{ kind: "creature", type: "cow" }, { kind: "block", type: 66 }], rng);
        const ink = () => { const d = cc.getImageData(0, 0, 260, 260).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
        for (const form of [...FORMS, null]) for (const mood of form ? ["weird", "creepy", "scary", "cute"] : MOODS) {
            const look = { ...base.look, form, mood, box: form === "mawBody" ? "tv" : base.look.box };
            cc.clearRect(0, 0, 260, 260);
            drawMutant(cc, 130, 240, { type: "mutant", id: 7, ...base, look, size: 2, dir: "right", walk: 2, vx: 1, vy: 0, flash: 0, lunge: 0.1, born: 0 }, 2.2);
            out.push(ink());
        }
        // Every kind with looks of its own: its skins, eyes and mouths.
        for (const mood of MOODS) for (let i = 0; i < 25; i++) {
            let s, n = 0; do s = mutantStats([{ kind: "creature", type: ["dog", "spider", "eagle", "piranha"][i % 4] }, { kind: "creature", type: "pig" }], rng); while (s.look.mood !== mood && n++ < 4000);
            cc.clearRect(0, 0, 260, 260); drawMutant(cc, 130, 240, { type: "mutant", id: 8, ...s, size: 2, dir: "left", walk: 1, vx: 0, vy: 0, flash: 0, lunge: 0, born: 0 }, 1 + i); out.push(ink());
        }
        return out;
    })()`);
    assert.ok(drawn.every(n => n > 500), `every form and mood draws: ${drawn}`);
});

v2("with the 3D view off, the tilt setting leans the flat picture back, and the mouse still points at the right place", async p => {
    await p.ev("v2.settings.view3d = false");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    await p.ev("v2.settings.tilt = 45");
    await p.until("v2.renderer.tilt.pitch === 45 && v2.renderer.tilted");
    assert.match(await p.ev("view.style.transform"), /rotateX\(45/);
    assert.ok(await p.ev("v2.renderer.up > 1.4 && v2.renderer.face > 20"), "the scene gets heights: things stand up and walls rise");
    await p.shot("tilted");
    // A screen point, through worldAt and back through the browser's own transform, lands where it started.
    const worst = await p.ev(`(() => {
        const R = v2.renderer, el = R.el, cs = getComputedStyle(el), [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat);
        const M = new DOMMatrix().translate(ox, oy).multiply(new DOMMatrix(cs.transform)).translate(-ox, -oy), s = document.getElementById("stage").getBoundingClientRect();
        let worst = 0;
        for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.15], [0.1, 0.9], [0.9, 0.85]]) {
            const sx = s.left + s.width * fx, sy = s.top + s.height * fy, w = R.worldAt(sx, sy);
            const q = M.transformPoint(new DOMPoint((w.x * 16 - R.ox) * R.scale, (w.y * 16 - R.oy) * R.scale, 0, 1));
            worst = Math.max(worst, Math.hypot(s.left + parseFloat(el.style.left) + q.x / q.w - sx, s.top + parseFloat(el.style.top) + q.y / q.w - sy));
        }
        return worst;
    })()`);
    assert.ok(worst < 1, `the mouse maps to within a pixel (${worst})`);
    await p.ev("v2.settings.tilt = 0");
    await p.until("!v2.renderer.tilted && view.style.transform === ''");
    await p.until("v2.renderer.up === 1 && v2.renderer.face === 10"); // flat again: heights as before
});

v2("tilted, the world turns into real 3D: cubes for blocks, standing cards for creatures, and the mouse picks the right spot", async p => {
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    await p.ev("v2.settings.tilt = 45");
    await p.until("v2.renderer.in3d && v2.renderer.tilt.pitch === 45");
    await sleep(300);
    assert.equal(await p.ev("getComputedStyle(document.getElementById('view3d')).display"), "block");
    assert.equal(await p.ev("view.style.opacity"), "0", "the flat canvas is hidden but still takes the mouse");
    assert.ok(await p.ev("v2.renderer.v3.cubes.size > 0 && v2.renderer.v3.sprites.size > 0"), "cubes and cards");
    await p.shot("view-3d");
    const picked = await p.ev(`(async () => {
        const THREE = await import("./lib/three.module.js"), v = v2.renderer.v3, pl = v2.game.player;
        const q = new THREE.Vector3(pl.x, 0, pl.y).project(v.camera), r = v.el.getBoundingClientRect();
        const w = v2.renderer.worldAt(r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height);
        return Math.hypot(w.x - pl.x, w.y - pl.y);
    })()`);
    assert.ok(picked < 0.05, `the mouse finds the hero's feet (${picked})`);
    await p.ev("v2.settings.tilt = 0");
    await p.until("!v2.renderer.in3d && view.style.opacity === ''");
    assert.equal(await p.ev("getComputedStyle(document.getElementById('view3d')).display"), "none", "flat again: the normal view");
});

v2("a fresh start is tilted 10° in 3D on every screen, and a two-finger swipe does not change it", async p => {
    assert.equal(await p.ev("v2.settings.tilt"), 10);
    await p.until("v2.renderer.in3d && v2.renderer.tilt.pitch === 10", 8000);
    assert.equal(await p.ev("v2.screen"), "title", "the title screen too");
    const mid = await p.ev("(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()");
    const wheel = dy => p.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: mid[0], y: mid[1], deltaX: 0, deltaY: dy });
    for (const go of ["Play", "Build"]) {
        if (go === "Build") { await p.press("Escape"); await p.until("v2.screen === 'title'"); }
        await p.click(button(go));
        await p.until(`v2.screen === '${go.toLowerCase()}'`);
        for (let i = 0; i < 8; i++) await wheel(go === "Play" ? 50 : -50);
        await sleep(300);
        assert.ok(await p.ev("v2.renderer.tilt.pitch === 10 && v2.renderer.in3d"), `${go}: still 10°`);
    }
    assert.equal(await p.ev("v2.settings.zoom"), 68.66, "the family's settings are the start");
    assert.equal(await p.ev("v2.settings.weather"), false);
}, undefined, false, { fresh: true });

v2("carrying shows a yellow mark where it lands, and a wall block carried onto the same wall builds it up", async p => {
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    const [px, py] = await p.ev(`(() => { const g = v2.game, w = g.world, px = Math.floor(g.player.x), py = Math.floor(g.player.y);
        for (let y = py - 1; y <= py + 6; y++) for (let x = px - 1; x <= px + 7; x++) if (x !== px || y !== py) w.set(x, y, 0);
        for (const e of [...g.creatures, ...g.zombies]) if (Math.abs(e.x - px) < 12 && Math.abs(e.y - py) < 12) e.gone = e.dead = true;
        g.zombies = []; g.spawnT = g.creatureT = 1e9;
        w.set(px + 3, py, ${BRICK}); w.raise(px + 3, py);
        w.set(px + 3, py + 4, ${BRICK});
        return [px, py]; })()`);
    await sleep(200); await settle(p);
    const from = await p.ev(screenAt(px + 3.5, py + 4.5)), to = await p.ev(screenAt(px + 3.5, py + 0.5));
    await p.mouse("mouseMoved", from); await p.mouse("mousePressed", from, "left", 1);
    await p.mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], "left", 1);
    await p.mouse("mouseMoved", to, "left", 1);
    await sleep(100);
    assert.deepEqual(await p.ev("v2.landing"), { kind: "cell", x: px + 3, y: py, level: 2, id: BRICK }, "on top of the 2-high wall");
    await p.mouse("mouseReleased", to, "left", 0);
    assert.equal(await p.ev(`v2.game.world.height(${px + 3}, ${py})`), 3, "the wall is 3 high now");
    assert.equal(await p.ev(`v2.game.world.get(${px + 3}, ${py + 4})`), 0, "the brick left its cell");
    await p.until("v2.landing === null", 1000); // nothing carried: no mark
    // A creature: the mark is on the ground where it will stand.
    await p.ev(`import("./creatures.js").then(m => { window.cow = m.spawnCreature(v2.game, "cow", { x: ${px + 5.5}, y: ${py + 3.5} }, { team: "good" })[0]; })`);
    await p.until("window.cow");
    const at = await p.ev(screenAt(px + 5.5, py + 3.2)), there = await p.ev(screenAt(px + 1.5, py + 3));
    await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1);
    await p.mouse("mouseMoved", [(at[0] + there[0]) / 2, at[1]], "left", 1);
    await p.mouse("mouseMoved", there, "left", 1);
    await sleep(100);
    const mark = await p.ev("v2.landing");
    assert.equal(mark?.kind, "spot");
    await p.shot("landing-mark");
    await p.mouse("mouseReleased", there, "left", 0);
    assert.ok(await p.ev(`Math.hypot(cow.x - ${mark.x}, cow.y - ${mark.y}) < 0.01`), "the cow stands where the mark was");
});

v2("a mixed monster dragged onto the book is kept there, stays in the game, and the book can be read with the arrow keys", async p => {
    await p.ev("window.said = [], speechSynthesis.speak = u => u.onstart?.() || said.push(u.text), v2.settings.sound = true, 0");
    await p.ev("localStorage.removeItem('mega_zombies_v2'), 0");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    await p.ev(`(async () => {
        const { spawnCreature } = await import("./creatures.js"), { mutantStats } = await import("./engine.js"), { makeRng } = await import("./world.js");
        const g = v2.game, px = g.player.x, py = g.player.y;
        g.battle = false; g.creatures = []; g.zombies = []; g.spawnT = g.creatureT = 1e9; // nobody to chase, so they stay where the mouse goes
        const [m] = spawnCreature(g, "mutant", { x: px + 4, y: py + 2 }, { team: "good" });
        Object.assign(m, mutantStats([{ kind: "creature", type: "cow" }, { kind: "creature", type: "dog" }], makeRng(9)), { born: 0, size: 1, rad: 0.45, weaponName: "Snow cannon" });
        const [L] = spawnCreature(g, "legend", { x: px - 4, y: py + 2 }, { team: "good" });
        Object.assign(L, { legend: "ruby-phoenix", name: "Ruby Phoenix" });
        const [cow] = spawnCreature(g, "cow", { x: px, y: py + 3 }, { team: "good" });
        for (const e of [m, L, cow]) e.thinkT = 1e9, e.mSpeed = 0;
        window.mm = m; window.ll = L; window.cc = cow;
    })()`);
    await p.until("window.cc");
    await sleep(200); await settle(p);
    const icon = await p.ev("(() => { const r = document.getElementById('book-btn').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
    const carry = async (who, check) => {
        const w = await p.ev(`[${who}.x, ${who}.y - 0.3, ${who}.x, ${who}.y]`), at = await p.ev(screenAt(w[0], w[1]));
        await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1);
        await p.mouse("mouseMoved", [(at[0] + icon[0]) / 2, (at[1] + icon[1]) / 2], "left", 1);
        await p.mouse("mouseMoved", icon, "left", 1);
        await sleep(80);
        await check?.();
        await p.mouse("mouseReleased", icon, "left", 0);
        return w;
    };
    // A cow: the book does not light up, and nothing is kept.
    await carry("cc", async () => assert.equal(await p.ev("document.getElementById('book-btn').classList.contains('over')"), false));
    assert.equal(await p.ev("v2.book.pages.length"), 0);
    // The mixed monster: the book lights up, opens with the new page, the game waits; the monster goes back down.
    const from = await carry("mm", async () => assert.ok(await p.ev("document.getElementById('book-btn').classList.contains('over')"), "lit up"));
    assert.equal(await p.ev("v2.book.pages.length"), 1);
    assert.ok(await p.ev("v2.book.isOpen && v2.paused"), "open, and the game waits");
    assert.ok(await p.ev(`v2.game.creatures.includes(mm) && !mm.gone && !mm.held && Math.hypot(mm.x - ${from[2]}, mm.y - ${from[3]}) < 0.8`), "still in the game, where it was");
    await p.until("document.querySelector('#book .name').textContent === mm.name", 2000);
    await p.shot("book-new-page");
    await p.until("!v2.book.isOpen && !v2.paused", 5000); // it closes by itself
    await carry("mm"); // the same one again: no second page
    assert.equal(await p.ev("v2.book.pages.length"), 1);
    await p.ev("v2.book.close()");
    await carry("ll");
    assert.equal(await p.ev("v2.book.pages.length"), 2);
    await p.ev("v2.book.close()");
    // Reading: click the icon, turn pages, hear the name, take a page out.
    await p.ev("said.length = 0");
    await p.click("document.getElementById('book-btn')");
    assert.ok(await p.ev("v2.book.isOpen && v2.paused && v2.book.index === 1"));
    await p.send("Input.dispatchKeyEvent", { type: "keyDown", code: "ArrowLeft", key: "ArrowLeft" });
    assert.equal(await p.ev("v2.book.index"), 0);
    assert.equal(await p.ev("document.querySelector('#book .name').textContent"), await p.ev("mm.name"));
    await p.ev("said.length = 0, 0"); // a name still being called out from before does not count
    await p.click("document.querySelector('#book .say')");
    assert.deepEqual(await p.ev("said"), [await p.ev("mm.name")]);
    await p.click("document.querySelector('#book .bin')");
    await p.click("document.querySelector('#book .ask .yes')");
    assert.equal(await p.ev("v2.book.pages.length"), 1);
    assert.equal(await p.ev("document.querySelector('#book .name').textContent"), "Ruby Phoenix");
    await p.send("Input.dispatchKeyEvent", { type: "keyDown", code: "Escape", key: "Escape" });
    assert.ok(await p.ev("!v2.book.isOpen && !v2.paused && v2.screen === 'play'"), "Esc closes the book, not the game");
    assert.equal(await p.ev("JSON.parse(localStorage.getItem('mega_zombies_v2')).book.length"), 1, "kept in the browser");
});

v2("in the builder's 3D view, a placed mixer shows", async p => {
    await p.click(button("Build"));
    await p.until("v2.screen === 'build'");
    await p.ev("v2.settings.tilt = 10");
    await p.until("v2.renderer.in3d && v2.renderer.tilt.pitch === 10", 8000);
    await p.ev(`(() => { const g = v2.game, c = v2.renderer.cam; return g.place(Math.floor(c.x / 16), Math.floor(c.y / 16) + 1, ${MIXER}); })()`);
    await p.until("v2.renderer.v3.sprites.has('mixer')", 3000);
    assert.ok(await p.ev("v2.renderer.v3.sprites.get('mixer').mesh.visible !== false"));
    await p.shot("build-3d-mixer");
});

v2("tilted in 3D, the mixer lights up while a carried animal is near it, letting go over it puts it in, and its speaker can be clicked", async p => {
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "cow", 3, 3);
    await dragBlock(p, "hero", 0, 5);
    await dragBlock(p, MIXER, 0, -2);
    await p.click(tool("eraser"));
    await p.ev("v2.settings.tilt = 10");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play' && v2.renderer.in3d && v2.renderer.tilt.pitch === 10", 8000);
    await p.click("document.getElementById('play-hand')");
    await sleep(300);
    const proj = (x, h, y) => p.ev(`(async () => { const THREE = await import("./lib/three.module.js"), v = v2.renderer.v3;
        const q = new THREE.Vector3(${x}, ${h}, ${y}).project(v.camera), r = v.el.getBoundingClientRect();
        return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; })()`);
    const m = await p.ev("[v2.game.mixer.x, v2.game.mixer.y]"), cow = await p.ev("(() => { const e = v2.game.creatures.find(c => c.type === 'cow'); return [e.x, e.y]; })()");
    const from = await proj(cow[0], 0.4, cow[1]);
    await p.mouse("mousePressed", from, "left", 1);
    const path = async (to, steps = 8) => { for (let k = 1; k <= steps; k++) await p.mouse("mouseMoved", [from[0] + (to[0] - from[0]) * k / steps, from[1] + (to[1] - from[1]) * k / steps], "left", 1); };
    await path(await proj(m[0] + 3, 0.5, m[1] + 1));
    await sleep(150);
    assert.equal(await p.ev("v2.game.mixer.hint"), "near", "close by: the machine shows softly");
    await p.mouse("mouseMoved", await proj(m[0], 1.6, m[1]), "left", 1);
    await sleep(150);
    assert.equal(await p.ev("v2.game.mixer.hint"), "in", "over the machine: bright, let go now");
    await p.shot("mixer-hint-3d");
    await p.mouse("mouseReleased", await proj(m[0], 1.6, m[1]), "left", 0);
    await p.until("v2.game.mixer.slots.length === 1", 2000);
    await p.until("v2.game.mixer.hint === null", 2000); // nothing carried: no light
    // The speaker button, drawn on the standing machine, is hit where it shows.
    await p.ev("(() => { const g = v2.game; g.feedBlock(3, g.mixer.x, g.mixer.y - 1); })(), 0");
    await p.until("v2.game.mixer.sound", 3000);
    await p.ev("v2.settings.tilt = 40"); // a steep angle: the button stands well above the ground behind it
    await p.until("v2.renderer.tilt.pitch === 40", 6000);
    await sleep(200);
    const n = await p.ev("v2.heard.length");
    const spk = await p.ev(`(async () => { const THREE = await import("./lib/three.module.js"), v = v2.renderer.v3, s = v.sprites.get("mixer"), at = v2.Renderer.speakerAt(v2.game.mixer);
        const u = (at.x * 16 * s.res + s.off[0]) / s.cv.width, w = 1 - (at.y * 16 * s.res + s.off[1]) / s.cv.height;
        const q = new THREE.Vector3(u - 0.5, w, 0.5).applyMatrix4(s.mesh.matrixWorld).project(v.camera), r = v.el.getBoundingClientRect();
        return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; })()`);
    await p.mouse("mouseMoved", spk);
    await p.mouse("mousePressed", spk, "left", 1);
    await p.mouse("mouseReleased", spk, "left", 0);
    await p.until(`v2.heard.length === ${n} + 1`, 2000);
});

v2("in a game: the mouse at an edge looks around and walking comes back; the hand lights up what it can grab; riding hides the hero inside", async p => {
    await p.click(button("Play"));
    await p.ev("v2.settings.tilt = 20");
    await p.until("v2.screen === 'play' && v2.renderer.in3d && v2.renderer.tilt.pitch === 20", 8000);
    const r = await p.ev("(() => { const b = document.getElementById('stage').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()");
    const x0 = await p.ev("v2.renderer.cam.x");
    await p.mouse("mouseMoved", [r[0] + r[2] - 5, r[1] + r[3] / 2]);
    await sleep(800);
    assert.ok(await p.ev(`v2.renderer.cam.x > ${x0} + 16 * 4 && !!v2.renderer.free`), "the view moved right, the hero stayed");
    await p.mouse("mouseMoved", [r[0] + r[2] / 2, r[1] + r[3] / 2]);
    await p.down("ArrowLeft"); await sleep(150); await p.up("ArrowLeft");
    await p.until("!v2.renderer.free", 2000);
    // A monster of your own beside the hero: hovering its body lights it up; E gets inside it.
    await p.ev(`(async () => {
        const { spawnCreature } = await import('./creatures.js'), { mutantStats } = await import('./engine.js'), { makeRng } = await import('./world.js'), { makeWeapon, weaponName } = await import('./weapons.js');
        const g = v2.game, px = Math.floor(g.player.x), py = Math.floor(g.player.y);
        for (let y = py - 3; y <= py + 3; y++) for (let x = px - 5; x <= px + 6; x++) if (!v2.BLOCKS[g.world.get(x, y)]?.mixer) g.world.set(x, y, 0);
        g.zombies = []; g.spawnT = g.creatureT = 1e9;
        for (const c of g.creatures) if (Math.hypot(c.x - px, c.y - py) < 8) c.gone = true;
        const [c] = spawnCreature(g, 'mutant', { x: px + 3.5, y: py + 0.5 }, { team: 'good' });
        Object.assign(c, mutantStats([{ kind: 'creature', type: 'cow' }, { kind: 'creature', type: 'dog' }], makeRng(3)), { born: 0, life: 1e9, thinkT: 99, team: 'good', name: 'Testy' });
        c.weapon = makeWeapon(makeRng(4), c.look); c.weaponName = weaponName(c.weapon); c.vx = c.vy = 0;
    })()`);
    await sleep(400);
    const body = await p.ev(`(async () => { const THREE = await import("./lib/three.module.js"), v = v2.renderer.v3, m = v2.game.creatures.find(c => c.name === 'Testy');
        const q = new THREE.Vector3(m.x, 0.8, m.y).project(v.camera), b = v.el.getBoundingClientRect();
        return [b.left + (q.x + 1) / 2 * b.width, b.top + (1 - q.y) / 2 * b.height]; })()`);
    await p.mouse("mouseMoved", body);
    await p.until("v2.renderer.marks.hover?.name === 'Testy' && document.body.classList.contains('can-grab')", 2000);
    await p.ev("(() => { const g = v2.game, m = g.creatures.find(c => c.name === 'Testy'); g.player.x = m.x - m.rad - 0.6; g.player.y = m.y; })(), 0");
    await p.press("KeyE");
    await p.until("v2.game.player.riding?.name === 'Testy' && !v2.game.player.climb", 3000);
    assert.equal(await p.ev("v2.renderer.v3.sprites.has(v2.game.player)"), false, "the hero is not drawn: it is inside");
});

// ── iPhone and iPad ───────────────────────────────────────────────────

/** Start a game with open ground round the hero and no one else about, so a finger finds nothing to pick up. */
async function openGround(p) {
    await p.tap(button("Play"));
    await p.until("v2.screen === 'play'");
    await p.ev(`(() => { const g = v2.game, px = Math.floor(g.player.x), py = Math.floor(g.player.y);
        for (let y = py - 8; y <= py + 8; y++) for (let x = px - 12; x <= px + 12; x++) if (g.world.inside(x, y)) g.world.set(x, y, v2.AIR);
        g.zombies = []; g.creatures = []; g.spawnT = g.creatureT = 1e9; })()`);
    await sleep(300);
}

v2("on an iPhone held sideways: found on its own, a stick walks the hero, buttons fight and ride, a finger drags the view round", async p => {
    assert.equal(await p.ev("document.body.dataset.device"), "phone");
    assert.ok(await p.ev("getComputedStyle(document.getElementById('rotate')).display === 'none'"), "sideways: no word to turn it");
    await openGround(p);
    for (const id of ["stick", "t-sword", "t-bow", "t-menu"]) assert.ok(await p.ev(`document.getElementById('${id}').offsetParent !== null`), `${id} shows`);
    assert.equal(await p.ev("getComputedStyle(document.getElementById('t-ride')).visibility"), "hidden", "nothing to ride: no ride button");
    // The score sits clear of the menu button.
    assert.ok(await p.ev("document.getElementById('hud-score').getBoundingClientRect().right <= document.getElementById('t-menu').getBoundingClientRect().left"));
    // The stick: push it right and the hero walks right; let go and he stops.
    const st = await p.ev(`(() => { const r = document.getElementById('stick').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; })()`);
    const x0 = await p.ev("v2.game.player.x");
    await p.touch("touchStart", [[st[0], st[1]]]);
    await p.touch("touchMove", [[st[0] + st[2] * 0.4, st[1]]]);
    await sleep(600);
    assert.deepEqual(await p.ev("({ ...v2.touch.dir })"), { x: 1, y: 0 });
    assert.ok(await p.ev("v2.game.player.x") > x0 + 0.5, "walked right");
    // A second finger holds the sword while the first still walks.
    const sw = await p.ev(`(() => { const r = document.getElementById('t-sword').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    await p.touch("touchStart", [[st[0] + st[2] * 0.4, st[1]], sw]);
    await sleep(100);
    assert.ok(await p.ev("v2.game.input.sword && v2.game.input.x === 1"), "walking and swinging at once");
    await p.touch("touchEnd");
    await sleep(100);
    assert.deepEqual(await p.ev("({ ...v2.touch.dir, sword: v2.game.input.sword })"), { x: 0, y: 0, sword: false });
    // A finger on empty ground drags the view; the stick brings it back to the hero.
    const [cx, cy] = await p.ev(near(4, -2));
    await p.touch("touchStart", [[cx, cy]]);
    for (let i = 1; i <= 6; i++) await p.touch("touchMove", [[cx - i * 25, cy]]);
    await p.touch("touchEnd");
    assert.ok(await p.ev("v2.renderer.free && v2.renderer.free.x > v2.renderer.cam.x + 40"), "looked to the right");
    assert.ok(!await p.ev("document.body.classList.contains('grabbing')"), "picked nothing up");
    await p.touch("touchStart", [[st[0], st[1]]]); await p.touch("touchMove", [[st[0] - st[2] * 0.4, st[1]]]); await sleep(100); await p.touch("touchEnd");
    assert.equal(await p.ev("v2.renderer.free"), null, "walking brings the camera home");
    // A friendly monster close by: the ride button lights up, and a tap climbs in and out.
    await p.ev(`(async () => { const { spawnCreature } = await import('./creatures.js'), { mutantStats } = await import('./engine.js'), g = v2.game;
        const [m] = spawnCreature(g, 'mutant', { x: g.player.x + 1, y: g.player.y }, { team: 'good' });
        let r = 4; Object.assign(m, mutantStats([{ kind: 'creature', type: 'cow' }, { kind: 'creature', type: 'dog' }], () => ((r = (r * 16807) % 2147483647) / 2147483647)), { born: 0, size: 1, rad: 0.45, weapon: { el: 'snow', how: 'cannon', mod: null }, weaponName: 'Snow Cannon' }); })()`);
    await p.until("getComputedStyle(document.getElementById('t-ride')).visibility === 'visible'");
    await p.tap("document.getElementById('t-ride')");
    await p.until("v2.game.player.riding");
    await p.until("document.getElementById('t-ride').textContent === 'OUT'");
    // The menu button goes back to the title screen.
    await p.tap("document.getElementById('t-menu')");
    await p.until("v2.screen === 'title'");
    await p.shot("touch-phone");
}, { width: 844, height: 390, touch: true, scale: 1 });

v2("on an iPad: found on its own, with big touch controls; two fingers move the map while building", async p => {
    assert.equal(await p.ev("document.body.dataset.device"), "tablet");
    await openGround(p);
    assert.ok(await p.ev("document.getElementById('stick').getBoundingClientRect().width >= 160"), "a big stick");
    await p.tap("document.getElementById('t-menu')");
    await p.until("v2.screen === 'title'");
    await p.tap(button("Build"));
    await p.until("v2.screen === 'build' && v2.renderer.look");
    await settle(p);
    const look0 = await p.ev("v2.renderer.look.x"), [cx, cy] = await p.ev(near(0, 0));
    await p.touch("touchStart", [[cx, cy]]);
    await p.touch("touchStart", [[cx, cy], [cx + 80, cy]]);
    for (let i = 1; i <= 5; i++) await p.touch("touchMove", [[cx - i * 30, cy], [cx + 80 - i * 30, cy]]);
    await p.touch("touchEnd");
    assert.ok(await p.ev("v2.renderer.look.x") > look0 + 40, "the map moved with both fingers");
}, { width: 1180, height: 820, touch: true, scale: 1 });

v2("a computer keeps mouse and keys, and the Device setting can pick a phone by hand", async p => {
    assert.equal(await p.ev("document.body.dataset.device"), "desktop");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    assert.ok(await p.ev("document.getElementById('touch').offsetParent === null"), "no touch controls on a computer");
    await p.ev("v2.settings.device = 'phone', v2.applySettings(), 0");
    assert.ok(await p.ev("document.body.dataset.device === 'phone' && document.getElementById('stick').offsetParent !== null"));
    await p.ev("v2.settings.device = 'auto', v2.applySettings(), 0");
    assert.equal(await p.ev("document.body.dataset.device"), "desktop");
});

v2("an iPhone held upright asks to be turned sideways", async p => {
    assert.ok(await p.ev("getComputedStyle(document.getElementById('rotate')).display !== 'none'"));
}, { width: 390, height: 844, touch: true, scale: 1 });

v2("the full screen button fills the screen and leaves it, or shows the Home Screen way where the browser cannot", async p => {
    const full = "document.getElementById('t-full')", tapFull = () => p.tap(full);
    assert.ok(await p.ev(`${full}.offsetParent !== null`), "on the title");
    // The test browser never grants full screen, so its two calls are played by stand-ins here.
    await p.ev(`(() => { let at = null; const set = e => { at = e; document.dispatchEvent(new Event("fullscreenchange")); };
        Object.defineProperty(document, "fullscreenElement", { get: () => at });
        document.documentElement.requestFullscreen = async function () { if (!navigator.userActivation.isActive) throw new Error("not from a tap"); set(this); };
        document.exitFullscreen = async () => set(null); })()`);
    await tapFull();
    await p.until("document.fullscreenElement === document.documentElement");
    await tapFull();
    await p.until("!document.fullscreenElement");
    // The menu button's tap must not go on to press the full screen button that shows under it.
    await openGround(p);
    await p.tap("document.getElementById('t-menu')");
    await p.until("v2.screen === 'title'");
    await sleep(200);
    assert.ok(!await p.ev("document.fullscreenElement"), "one tap, one button");
    await openGround(p);
    assert.ok(await p.ev(`(() => { const box = id => document.getElementById(id).getBoundingClientRect(); return box("hud-score").right <= box("t-full").left && box("t-full").right <= box("t-menu").left; })()`), "score, full screen, menu: side by side");
    await p.shot("touch-fullscreen-button");
    // As in Safari on an iPhone: no way to fill the screen.
    await p.ev("Object.defineProperty(document, 'fullscreenEnabled', { value: false }), 0");
    await tapFull();
    await p.until("document.getElementById('full-help').classList.contains('on') && v2.paused");
    await p.shot("touch-fullscreen-help");
    await p.tap("document.querySelector('#full-help button')");
    await p.until("!document.getElementById('full-help').classList.contains('on') && !v2.paused");
}, { width: 844, height: 390, touch: true, scale: 1 });

v2("on an iPhone the first tap switches the sound on, and it comes back after a call", async p => {
    // Stand-in for the iPhone's rule: sound starts only while a tap is ending, not when the finger goes down or by itself.
    await p.ev(`(() => {
        window.made = [];
        window.AudioContext = class extends AudioContext {
            constructor() { super(); this.on = "suspended"; made.push(this); }
            get state() { return this.on; }
            resume() { if (!["touchend", "click"].includes(window.event?.type)) return Promise.reject(new Error("not in a tap")); this.on = "running"; return super.resume(); }
        };
    })()`);
    assert.ok(!await p.ev("v2.soundRuns()"), "silent at first");
    await p.tap(button("Play"));
    await p.until("v2.screen === 'play'");
    assert.ok(await p.ev("v2.soundRuns()"), "the tap on Play is enough");
    await p.ev("made[0].on = 'interrupted', 0"); // a phone call
    assert.ok(!await p.ev("v2.soundRuns()"));
    await p.tap("document.getElementById('t-sword')"); // the game's own buttons count too
    assert.ok(await p.ev("v2.soundRuns()"), "back at the next tap");
    assert.equal(await p.ev("made.length"), 1);
}, { width: 844, height: 390, touch: true, scale: 1 });

v2("on an iPhone names are said with the game's own sound, never the phone's voice, and sound that stops comes back by itself", async p => {
    await p.ev(`(() => { window.voice = 0; speechSynthesis.speak = () => voice++;
        window.made = []; window.started = 0;
        const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer?.duration < 1.6 && this.buffer.duration > 0.1 && !this.loop) started++; return start.apply(this, a); };
        window.AudioContext = class extends AudioContext { constructor() { super(); made.push(this); } get currentTime() { return this.frozen ?? super.currentTime; } }; })()`);
    await openGround(p);
    await p.until("v2.soundRuns()");
    // A mixed monster comes out of the mixer: its made-up name, one word after another.
    await p.ev("started = 0, v2.game.emit('mutant', { x: 5, y: 5, name: 'Evil Tiny Slimy Cowdog', team: 'bad' }), 0");
    await p.until("started >= 5", 5000);
    assert.deepEqual(await p.ev("import('./sound.js').then(m => m.sayWords('Giant Starry Crahtubhtub!', { pitch: 0.6 }))"), ["giant", "starry", "cra", "htub", "htub"]);
    assert.equal(await p.ev("voice"), 0, "the phone's own voice stays out of it");
    // The iPhone stops the sound: it is running again a moment later, with no tap.
    await p.ev("made[0].suspend().then(() => 0)");
    await p.until("v2.soundRuns()", 3000);
    // It says it runs, but its clock stands still: switched off and on.
    await p.ev("(() => { const a = made[0], off = a.suspend; window.offs = 0; a.suspend = function () { offs++; a.frozen = undefined; return off.call(a); }; a.frozen = a.currentTime; })()");
    await p.until("offs > 0 && v2.soundRuns()", 5000);
    // And if even that does not help, the next tap makes a new one.
    await p.ev("(() => { const a = made[0]; a.suspend = () => Promise.resolve(); a.frozen = a.currentTime; })()");
    await sleep(3600);
    await p.tap("document.getElementById('t-sword')");
    await p.until("made.length === 2 && v2.soundRuns()", 3000);
    assert.ok(await p.ev("import('./sound.js').then(m => m.playClip('sounds/ab.m4a'))"), "and it plays");
}, { width: 844, height: 390, touch: true, scale: 1 });

/** Put monsters made in the mixer into the book, one of them with a recipe of four different blocks, the last one super legendary. Resolves to that one: its page, name and blocks. */
const fillBook = p => p.ev(`(async () => {
    const { Game } = await import("./engine.js"), { World } = await import("./world.js"), { pageOf } = await import("./bookPages.js"), { isSuper, withRecipes } = await import("./potions.js");
    const make = seed => {
        const w = new World(); w.set(30, 20, ${MIXER});
        const g = new Game(w, { seed }); g.mixer.slots = [{ kind: "creature", type: ["cow", "dragon", "spider"][seed % 3], team: "good" }, { kind: "block", type: 17, team: "good" }];
        return g.spawnMutant();
    };
    const easy = c => { const [{ recipe: r }] = withRecipes([pageOf(c)]); return c.team === "good" && c.size < 2 && r.length === 4 && new Set(r).size === 4 && r.every(k => /^b:/.test(k) && !/:(15|16|17|52)$/.test(k)) && r; }; // no lava, spikes, TNT or portals
    for (let seed = 1; seed < 24; seed++) v2.book.add(make(seed));
    let seed = 24; while (!easy(make(seed))) seed++;
    const c = make(seed);
    v2.book.add(c);
    const at = v2.book.pages.length - 1;
    while (!isSuper(make(seed))) seed++;
    v2.book.add(make(seed));
    v2.book.close();
    return { at, name: c.name, ids: easy(c).map(k => +k.slice(2)) };
})()`);

v2("the book shows a potion recipe; the Potion Portal brews it from things dropped in, and the written spell brings the monster back", async p => {
    await p.ev("localStorage.removeItem('mega_zombies_v2'), 0");
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 5);
    const pick = await fillBook(p);
    // The book is there while building too, with the recipe on the right page.
    await p.until("!v2.paused");
    await p.click("document.getElementById('book-btn')");
    assert.ok(await p.ev("v2.book.isOpen && v2.paused"));
    await p.ev(`v2.book.open(${pick.at}), 0`);
    assert.equal(await p.ev("document.querySelectorAll('#book .recipe .step').length"), 4);
    assert.deepEqual(await p.ev("[...document.querySelectorAll('#book .recipe .step')].map(b => +b.dataset.key.slice(2))"), pick.ids);
    await sleep(400); await p.shot("book-recipe");
    // A super legendary one needs a monster; a click on that one opens its page, which cannot be taken out.
    const top = await p.ev("v2.book.pages.length - 1");
    await p.ev(`v2.book.open(${top}), 0`);
    await sleep(100); await p.shot("book-recipe-super");
    await p.click("document.querySelector('#book .step.monster')");
    assert.ok(await p.ev(`v2.book.index < ${top}`), "its page");
    await sleep(400); // the page has turned
    const n = await p.ev("v2.book.pages.length");
    await p.click("document.querySelector('#book .bin')"); await p.click("document.querySelector('#book .ask .yes')");
    assert.equal(await p.ev("v2.book.pages.length"), n);
    assert.match(await p.ev("document.getElementById('banner').textContent"), /needs it/);
    await p.press("Escape");
    await p.until("!v2.book.isOpen && !v2.paused");
    // Opened again it is on the page it was left on, also after the page is loaded anew.
    const left = await p.ev("v2.book.index");
    assert.ok(left < await p.ev("v2.book.pages.length - 1"));
    await p.click("document.getElementById('book-btn')");
    assert.equal(await p.ev("v2.book.index"), left);
    await p.press("Escape");
    await p.until("!v2.book.isOpen && !v2.paused");
    assert.equal(await p.ev("import('./store.js').then(m => m.Store.bookAt())"), left);
    for (const [i, id] of pick.ids.entries()) await p.ev(`v2.game.world.set(Math.floor(v2.game.player.x) - 6 + ${i * 2}, Math.floor(v2.game.player.y) + 2, ${id}), 0`);
    await p.shot("potion-build");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play'");
    await p.ev("Object.assign(v2.game, { spawnT: 1e9, creatureT: 1e9, weatherT: 1e9, phaseT: 1e9 }), v2.game.player.safe = 1e9, 0");
    // Placed in the game with its tool, then the hand is back.
    await sleep(300); await settle(p);
    await p.click("document.getElementById('play-potion')");
    const spot = await p.ev("[Math.floor(v2.game.player.x) + 1, Math.floor(v2.game.player.y) - 3]"), at = await p.ev(screenAt(spot[0] + 0.5, spot[1] + 0.5));
    await p.mouse("mouseMoved", at); await p.mouse("mousePressed", at, "left", 1); await p.mouse("mouseReleased", at, "left", 0);
    await p.until("v2.game.potion");
    assert.equal(await p.ev("document.body.dataset.playTool"), "hand");
    await sleep(300); await p.shot("potion-empty");
    const where = id => p.ev(`(() => { const i = v2.game.world.cells.indexOf(${id}); return [i % v2.W + 0.5, Math.floor(i / v2.W) + 0.5]; })()`);
    const jar = await p.ev("[v2.game.potion.x, v2.game.potion.y - 1.5]");
    const drop = async id => { const w = await where(id); await dragFromTo(p, await p.ev(screenAt(w[0], w[1])), await p.ev(screenAt(jar[0], jar[1]))); };
    // The wrong thing first: not taken, and back on its place.
    const before = await where(pick.ids[2]);
    await drop(pick.ids[2]);
    await p.until("/recipe|next/.test(document.getElementById('banner').textContent)");
    assert.equal(await p.ev("v2.game.potion.slots.length"), 0);
    assert.deepEqual(await where(pick.ids[2]), before);
    for (const [i, id] of pick.ids.entries()) {
        assert.equal(await p.ev("!!document.querySelector('#spell.on')"), false);
        await drop(id);
        await p.until(`v2.game.potion.slots.length === ${i + 1}`);
        if (i === 1) { await sleep(700); await p.shot("potion-two"); }
    }
    await p.until("document.querySelector('#spell.on')");
    const word = await p.ev("v2.game.potion.word");
    assert.equal(await p.ev("v2.heard.at(-1)"), word, "the word is said");
    await sleep(900); await p.shot("potion-ready");
    const said = await p.ev("v2.heard.length");
    await p.click("document.getElementById('spell-say')");
    assert.equal(await p.ev("v2.heard.length"), said + 1, "the speaker says it again");
    // Letters fly about: the word's own and others. A wrong one does nothing; the right ones in order spell it.
    const fly = () => p.ev("[...document.querySelectorAll('#spell .letter')].map(b => [b.textContent, Math.round(b.getBoundingClientRect().x), Math.round(b.getBoundingClientRect().y)].join())");
    const first = await fly();
    assert.ok(first.length === 7 || first.length === 8, `${first.length} letters`);
    await sleep(600);
    assert.ok((await fly()).filter((l, i) => l !== first[i]).length > 4, "they move");
    const hit = find => p.click(`[...document.querySelectorAll('#spell .letter')].find(b => ${find})`);
    await hit(`!"${word}".includes(b.textContent)`);
    assert.equal(await p.ev("document.querySelectorAll('#spell-slots .full').length"), 0, "a wrong letter does nothing");
    for (const [i, ch] of [...word].entries()) {
        await hit(`b.textContent === "${ch}"`);
        assert.equal(await p.ev("document.getElementById('spell-slots').textContent"), word.slice(0, i + 1));
        if (i === 1) await p.shot("potion-letters");
    }
    await p.until("v2.game.potion.brewT > 0", 2000);
    await p.until("!document.querySelector('#spell.on')");
    await sleep(900); await p.shot("potion-cast");
    await p.until("v2.game.creatures.some(c => c.type === 'mutant')", 4000);
    assert.equal(await p.ev("v2.game.creatures.find(c => c.type === 'mutant').name"), pick.name);
    assert.deepEqual(await p.ev("[v2.game.potion.slots.length, v2.game.potion.word]"), [0, null], "ready for the next recipe");
    await sleep(500); await p.shot("potion-monster");
});

v2("in 3D the Potion Portal stands up, takes what is dropped on its picture, and goes cold after 15 seconds", async p => {
    await p.ev("localStorage.removeItem('mega_zombies_v2'), 0");
    await p.click(button("Build"));
    await p.ev("v2.game.world.restore(new Uint8Array(v2.game.world.cells.length), []), 0");
    await dragBlock(p, "hero", 0, 2);
    await dragBlock(p, 82, 0, -1);
    const pick = await fillBook(p);
    await p.until("!v2.paused");
    await p.ev("v2.settings.tilt = 30, 0");
    await p.until("v2.renderer.in3d && v2.renderer.v3.sprites.has('potion')", 8000);
    await p.shot("potion-build-3d");
    await p.click(button("Play"));
    await p.until("v2.screen === 'play' && v2.game.potion");
    await p.ev("Object.assign(v2.game, { spawnT: 1e9, creatureT: 1e9, weatherT: 1e9, phaseT: 1e9 }), v2.game.player.safe = 1e9, 0");
    await p.ev(`v2.game.world.set(Math.floor(v2.game.potion.x) + 4, Math.floor(v2.game.potion.y) + 2, ${pick.ids[0]}), 0`);
    await sleep(500); await settle(p);
    const on = (x, y, up = 0) => p.ev(`(async () => { const THREE = await import("./lib/three.module.js"), v = v2.renderer.v3, q = new THREE.Vector3(${x}, ${up}, ${y}).project(v.camera), r = v.el.getBoundingClientRect(); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; })()`);
    const m = await p.ev("[v2.game.potion.x, v2.game.potion.y]");
    const from = await on(m[0] + 4, m[1] + 2, 0.5), to = await on(m[0], m[1], 2);
    await p.mouse("mouseMoved", from); await p.mouse("mousePressed", from, "left", 1);
    await p.mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], "left", 1); await p.mouse("mouseMoved", to, "left", 1);
    await sleep(150);
    assert.equal(await p.ev("v2.game.potion.hint"), "in", "it lights up");
    await p.shot("potion-hint-3d");
    await p.mouse("mouseReleased", to, "left", 0);
    await p.until("v2.game.potion.slots.length === 1", 2000);
    await p.ev(`[${pick.ids}].slice(1).forEach(id => v2.game.feedPotionBlock(id, v2.game.potion.x, v2.game.potion.y)), 0`);
    await p.until("document.querySelector('#spell.on')");
    await sleep(700); await p.shot("potion-ready-3d");
    // The player is at the panel: no countdown. It starts once the mouse has left it, and stops when it comes back.
    await p.ev("v2.game.potion.idleT = 0.5, 0"); await sleep(900);
    assert.ok(await p.ev("v2.game.potion.word && v2.game.potion.idleT > 14.5 && !document.querySelector('#spell.waiting')"), "no countdown at the box");
    const say = await p.ev("(() => { const r = document.getElementById('spell-sky').getBoundingClientRect(); return [r.x + 5, r.y + 5]; })()");
    await p.mouse("mouseMoved", say); await p.mouse("mouseMoved", [20, 300]);
    await p.until("document.querySelector('#spell.waiting') && v2.game.potion.idleT < 14.5", 4000);
    await p.mouse("mouseMoved", say);
    await p.until("!document.querySelector('#spell.waiting') && v2.game.potion.idleT > 14.5", 2000);
    await p.mouse("mouseMoved", [20, 300]);
    await p.until("document.querySelector('#spell.waiting')", 2000);
    await p.ev("v2.game.potion.idleT = 0.1, 0");
    await p.until("!v2.game.potion.word && !document.querySelector('#spell.on')", 2000);
    await p.until("document.getElementById('banner').textContent.includes('cold')");
    assert.equal(await p.ev("v2.game.creatures.some(c => c.type === 'mutant')"), false);
});

test("every name the game can say has its recording", async () => {
    const { existsSync } = await import("node:fs"), { ALL_PIECES, PIECES, WORDS } = await import("./words.mjs"), made = await import("../../frontend/v2/words.js"), { wordPath } = await import("../../frontend/v2/voice.js");
    for (const w of WORDS) assert.ok(made.WORDS.has(w), `run node tests/v2/make-words.mjs: "${w}" is new`);
    for (const w of ALL_PIECES) assert.ok(made.PIECES.has(w), `run node tests/v2/make-words.mjs: "${w}" is new`);
    for (const w of [...WORDS, ...PIECES]) assert.ok(existsSync(new URL(`../../frontend/v2/${wordPath(w)}`, import.meta.url)), wordPath(w));
});
