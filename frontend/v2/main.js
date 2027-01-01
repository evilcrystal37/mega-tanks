/**
 * main.js — the V2 page: screens, block panel, mouse, touch and keyboard, main loop.
 */
import { AIR, B, BLOCKS, GROUPS, PALETTE, isBlock, onePerMap } from "./blocks.js";
import { World, W, H, generateWorld, randomGround } from "./world.js";
import { Game, SPELL_WAIT, WRONG_LIMIT } from "./engine.js";
import { TREASURES, TREASURE } from "./treasures.js";
import { DEFAULTS, applyPreset, cleanValue } from "./settings.js";
import { settingsScreen } from "./settingsScreen.js";
import { WEATHER } from "./weather.js";
import { Renderer, drawMinimap } from "./render.js";
import { T, CREATURE_TOP, MACHINE_W, MACHINE_H } from "./art.js";
import { blockIcon, drawIcon, eraserIcon, handIcon, treasureIcon, unitIcon } from "./art.js";
import { UNITS, UNIT, isUnit, HABITAT_HINT, fitsHabitat } from "./units.js";
import { Store, V1Maps } from "./store.js";
import { listenForTaps, playClip, playEffects, sayWords, setVolume, setWindLevel, soundRuns, unlockSound } from "./sound.js";
import { WordDeck, clipPath } from "./phonics.js";
import { MonsterBook } from "./book.js";
import { spellLetters } from "./potions.js";
import { deviceFor, setupFullscreen, setupTouch } from "./touch.js";

const $ = id => document.getElementById(id);
const view = $("view"), menu = $("menu"), nameInput = $("world-name");
const settings = Store.loadSettings(); // shared with the game and the renderer
const renderer = new Renderer(view, settings);
/** On the home server V2 lives under /v2/, next to Mega Tanks (V1). Online it is alone at the top, with no V1 and no server. */
const hasV1 = location.pathname.startsWith("/v2");
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

const deck = new WordDeck(Store.wordDeck(), d => Store.saveWordDeck(d)); // the mixer's words, dealt evenly from game to game
const spellDeck = new WordDeck(Store.spellDeck(), d => Store.saveSpellDeck(d)); // and the potion portal's

let screen = "title";  // title | build | play
let touch = null;      // the stick and buttons on a phone or tablet (touch.js)
let paused = false;    // a menu is open over the game
let book = null;       // the Monster Book (book.js), made once the page is ready
let game = null;
let source = null;     // { cells, units, name }: the world this play session started from
let selected = PALETTE[0];
const undo = [];
let replaceName = null; // saved world the player agreed to replace

// ── Screens ───────────────────────────────────────────────────────────

function setScreen(name) {
    screen = name;
    edge = [0, 0];
    document.body.dataset.screen = name;
    showTreasures();
    (name === "build" ? $("stage") : document.querySelector(".hud-left")).append($("book-slot")); // the book is there while building too, to look up recipes
    if (name === "play") pickPlayTool(HAND); // every game starts with the hand
    keys.clear();
    stroke = null;
    endDrag();
    endCoin();
    holding = null;
    press = null;
    document.body.classList.remove("grabbing");
    closeMenu();
    book?.close();
    renderer.resize();
    renderer.reset();
    $("banner").classList.remove("show");
    showTab(tab);
}

/** Which zombies, creatures and weather are switched on: the title scene shows no others. */
const chosenKinds = () => Object.fromEntries(Object.entries(settings).filter(([k]) => /^([zcw]_|zombies$|creatures$|weather$)/.test(k)));

function showTitle() {
    keepDraft();
    game = new Game(generateWorld(newSeed()), { seed: newSeed(), demo: true, settings: { ...DEFAULTS, zSpeed: 0.8, ...chosenKinds() } });
    for (let i = 0; i < 1300; i++) game.step(STEP); // start the scene in the middle of a night
    game.fx.length = 0;
    setScreen("title");
    openMenu("title");
}

function startBuild(world, name = "") {
    keepDraft();
    replaceName = null;
    game = new Game(world, { mode: "build", settings });
    nameInput.value = name;
    // Opening another world keeps the unsaved one a single Undo away.
    const draft = Store.loadDraft();
    undo.length = 0;
    if (draft) undo.push(snapshot(draft.world));
    setScreen("build");
    keepDraft();
}

/** Play the world we last worked on; with none yet, a new one that Edit then opens. */
function playCurrent() {
    const d = Store.loadDraft();
    if (d) { startPlay(d.world, d.name); return; }
    const w = generateWorld(newSeed());
    Store.saveDraft("", w);
    startPlay(w);
}

/** Start an empty world. The one before stays a single Undo away. */
function buildNew() { startBuild(new World(undefined, [], randomGround(Math.random))); }

/** Build on the world we last worked on, or a fresh one. */
function resumeBuild() {
    const d = Store.loadDraft();
    startBuild(d?.world ?? generateWorld(newSeed()), d?.name ?? "");
}

function startPlay(world, name = "") {
    keepDraft();
    source = { ...snapshot(world), name };
    game = new Game(new World(world.cells, world.units, world.ground, world.tall), { seed: newSeed(), settings, deck, spellDeck, brews: () => book.brews() });
    setScreen("play");
    if (game.player.absent) game.say("Watch them fight! Arrows move the view.");
    else if (game.battle) game.say("Fight the bad guys!");
    else game.say("Stay alive. Night is coming.");
    if (game.mixer) setTimeout(() => { if (screen === "play") banner("Drag monsters into the Mixer!", "good"); }, 3200);
}

/** A copy of a world's blocks and creatures, for Undo and Play again. */
const snapshot = w => ({ cells: w.cells.slice(), units: w.units.map(u => ({ ...u })), ground: w.ground, tall: w.tall.slice() });
const playBuilt = () => startPlay(game.world, nameInput.value.trim());
const replay = () => startPlay(new World(source.cells, source.units, source.ground, source.tall), source.name);
const editSource = () => startBuild(new World(source.cells, source.units, source.ground, source.tall), source.name);

function keepDraft() { if (game && screen === "build") Store.saveDraft(nameInput.value.trim(), game.world); }

// ── Menus ─────────────────────────────────────────────────────────────

function el(tag, props = {}, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.filter(k => k !== false));
    return e;
}
const ICONS = { Edit: "✎", Play: "▶", "Keep playing": "▶", "Keep going": "▶", "Play again": "↻", "Start again": "↻", Build: "⚒", "Keep building": "⚒", "Edit this world": "⚒", Settings: "⚙", Help: "?", Back: "◀" };
function button(text, onclick, className = "") {
    const b = el("button", { textContent: text, onclick, className, type: "button" });
    if (ICONS[text]) b.dataset.icon = ICONS[text];
    return b;
}

let menuName = null;
let menuSince = 0;
let menuBack = null; // what Back, Done and Esc do in this menu

/** `back` is where Back and Esc lead; by default the menu this one belongs to. */
function openMenu(name, back) {
    menuBack = back ?? (name === "keys" ? () => openMenu("help") : () => openMenu("title"));
    menuName = name;
    menuSince = performance.now();
    paused = screen !== "title";
    keys.clear();
    stroke = null;
    endDrag();
    setWindLevel(0);
    menu.className = `on ${name}`;
    menu.replaceChildren(MENUS[name]());
    menu.querySelector("button")?.focus({ preventScroll: true });
}

function closeMenu() {
    menuName = null;
    paused = !!book?.isOpen;
    menu.className = "";
    menu.replaceChildren();
    if (document.activeElement !== document.body) document.activeElement?.blur();
}

/** Menus only open over the title screen, except Settings from the panel and the end of a game. */
const home = () => "title";

const MENUS = {
    title: () => el("div", { className: "title-sheet" },
        el("h1", {}, "MEGA", el("br"), "MONSTERS"),
        button("Play", playCurrent, "go"),
        button("Build", buildNew),
        button("Edit", resumeBuild),
        el("div", { className: "title-row" }, button("Worlds", () => openMenu("worlds")), button("Settings", () => openMenu("settings")), button("Help", () => openMenu("help"))),
        ...(hasV1 ? [el("a", { href: "/index.html", textContent: "Mega Tanks (first version)" })] : [])),

    end: () => {
        const won = game.state === "won", best = Store.submitScore(game.score), fight = game.battle;
        return el("div", { className: "sheet" },
            el("h1", { textContent: fight ? (won ? "Good guys win!" : "Bad guys win!") : won ? `You survived ${game.night} nights!` : "Game over" }),
            el("p", { textContent: fight ? (won ? "Every bad guy is gone." : "Every good guy is gone.") : won ? "The zombies give up. You can stop here, or see how long you last." : game.reason }),
            settings.showScore && el("p", { className: "score-line", textContent: `Score ${game.score}. ${best ? "New best!" : `Best ${Store.best}.`}` }),
            el("p", { className: "dim", textContent: `Night ${game.night}. ${game.kills} kills.` }),
            ...(won && !fight ? [button("Keep going", () => { game.continueEndless(); closeMenu(); }, "go")] : []),
            button("Play again", replay, won ? "" : "go"),
            button("Edit this world", editSource),
            button("Title screen", showTitle));
    },

    settings: () => settingsScreen(settings, settingsChanged, menuBack),

    worlds: () => {
        const mine = el("ul", { className: "world-list" }), old = el("ul", { className: "world-list" });
        const open = async (load, name, go, note) => {
            try { go(await load(name), name); } catch (e) { note.textContent = `Could not open ${name}. ${e.message}`; }
        };
        const msg = el("p", { className: "dim" });
        const line = (name, load, extra = []) => el("li", {}, el("span", { textContent: name }),
            button("Play", () => open(load, name, startPlay, msg)), button("Edit", () => open(load, name, startBuild, msg)), ...extra);
        const fill = () => {
            const names = Store.worldNames();
            mine.replaceChildren(...names.map(n => {
                const del = button("Delete", () => {
                    if (del.textContent === "Delete") { del.textContent = "Sure?"; return; }
                    Store.deleteWorld(n); fill();
                });
                return line(n, Store.loadWorld, [del]);
            }));
            if (!names.length) mine.append(el("li", { className: "dim", textContent: "None yet. Build one and press Save." }));
        };
        fill();
        old.append(el("li", { className: "dim", textContent: "Loading" }));
        if (hasV1) V1Maps.names().then(names => {
            old.replaceChildren(...names.map(n => line(n, V1Maps.load)));
            if (!names.length) old.append(el("li", { className: "dim", textContent: "No maps saved in Mega Tanks." }));
        }).catch(() => old.replaceChildren(el("li", { className: "dim", textContent: "The game server did not answer, so these cannot be listed." })));
        return el("div", { className: "sheet wide" }, el("h1", { textContent: "Worlds" }),
            el("h2", { textContent: "Your worlds" }), mine,
            ...(hasV1 ? [el("h2", { textContent: "Your Mega Tanks maps" }), old] : []), msg,
            button("Back", () => openMenu(home())));
    },

    help: () => {
        const row = (keys, text) => el("div", {}, el("p", {}, ...keys.map(k => el("kbd", { textContent: k }))), el("span", { textContent: text }));
        return el("div", { className: "sheet wide" }, el("h1", { textContent: "Help" }),
            el("div", { className: "easy-help" },
                ...(document.body.classList.contains("touch") ? [
                    row(["Stick"], "Walk"),
                    row(["Finger"], "Pick up monsters, drag the ground to look round"),
                    row(["Two fingers"], "Move the map. Pinch to zoom"),
                    row(["⚔", "➶"], settings.autoFight ? "Fight. Your hero also fights on his own!" : "Sword and bow"),
                    row(["☰"], "Back to the title screen"),
                ] : [
                row(["◀", "▲", "▼", "▶"], "Walk"),
                row(["Mouse"], "Build: drag a block from the panel"),
                row(["Esc"], "Back to the title screen"),
                row(["Space"], settings.autoFight ? "Fight. Your hero also fights on his own!" : "Fight")])),
            button("Back", () => openMenu(home()), "go"),
            button("All keys and tips", () => openMenu("keys")));
    },

    keys: () => {
        const list = (title, rows) => el("div", {}, el("h2", { textContent: title }),
            el("dl", {}, ...rows.flatMap(([a, b]) => [el("dt", { textContent: a }), el("dd", { textContent: b })])));
        return el("div", { className: "sheet wide" }, el("div", { className: "settings-top" }, el("h1", { textContent: "Keys and tips" }), button("Back", menuBack, "go")),
            el("p", { textContent: `Survive ${settings.nightsToWin} nights.${settings.unlimitedLives ? "" : ` You have ${settings.lives} lives.`}` }),
            el("div", { className: "help-cols" },
                list("Building", [["Drag", "from the panel onto the field"], ["C", "place at the mouse, hold to draw"], ["Left mouse", "draw blocks on the field"], ["Right mouse, V", "remove blocks"], ["Q, E, wheel", "previous or next block"], ["Z", "undo"], ["Mouse at an edge", "move the map"]]),
                list("Playing", [["WASD, arrows", "walk (the camera comes back to you)"], ["Mouse at an edge", "look around the world"], ["Space, X", settings.oneButton ? "fight" : "swing the sword"], ["F", "shoot the bow"], ["Esc", "title screen"], ["+, −, pinch", "zoom"], ["M", "sound on or off"]]),
                list("Gamepad", [["Stick, D-pad", "walk"], ["A", settings.oneButton ? "fight" : "sword"], ["Y, right trigger", "bow"], ["B, X", "place or remove (building)"], ["LB, RB", "previous or next block"], ["Start", "title screen"]]),
                list("Wild creatures", [["Red !", "it is hunting you"], ["Green arrow", "it is hunting zombies"], ["Slenderman", "stay near a torch"], ["Sandworm", "run when the ground shakes"], ["Ghost", "lead it to a campfire"]]),
                list("Weather", [["Wind", "a wall gives shelter"], ["Snow", "slows you and freezes water"], ["Tornado", "only obsidian is safe"], ["Storm, meteors", "leave the marked circles"], ["Fog", "you see less, and more creatures come out"]])));
    },
};

// ── Block panel ───────────────────────────────────────────────────────

const slots = new Map(); // block or creature id -> button on the open page
const TABS = [...GROUPS.map(g => ({ id: g, title: g, icon: PALETTE.find(i => BLOCKS[i].group === g) })),
    { id: "good", title: "Good guys", icon: "hero" }, { id: "bad", title: "Bad guys", icon: "shambler" }, { id: "animals", title: "Animals", icon: "cow" }];
TABS.find(t => t.id === "Nature").icon = B.TREE;
let tab = "Build";

/**
 * Tools sit in their own row above the buttons and are picked like a block.
 * The eraser removes whatever it is drawn or dropped on. The hand moves a
 * placed creature while building, and while playing picks up creatures and
 * zombies, to drop them into the Monster Mixer. The Mixer button picks the
 * Mixer block itself, to put one on the map, the Black Hole button the black
 * hole, and the Potion button the Potion Portal. One of each fits on a map.
 */
const ERASER = "eraser", HAND = "hand";
const TOOL_ROW = [ERASER, HAND, B.MIXER, B.BLACK_HOLE, B.POTION];
const SHORT = { [B.MIXER]: "Mixer", [B.BLACK_HOLE]: "Hole", [B.POTION]: "Potion" };
const TOOLS = {
    [ERASER]: { name: "Eraser", desc: "Removes blocks and creatures. Draw with it or drag it.", icon: eraserIcon },
    [HAND]: { name: "Hand", desc: "Moves creatures. In a game, just drag them, into the Mixer too!", icon: handIcon },
};
const isTool = id => Object.hasOwn(TOOLS, id);
let lastItem = PALETTE[0]; // the last block or creature picked, for when a tool is put down

/** A picture for a block, a creature or a tool. */
const icon = id => isTool(id) ? TOOLS[id].icon() : isUnit(id) ? unitIcon(id, UNIT[id].kind, UNIT[id].type, UNIT[id].team) : blockIcon(id);
const info = id => isTool(id) ? TOOLS[id] : isUnit(id) ? UNIT[id] : BLOCKS[id];

/** What a page of the panel holds. Creatures are placed only while building. */
function pageBlocks(id = tab) {
    const team = { good: "good", bad: "bad", animals: "wild" }[id];
    return team ? (screen === "build" ? UNITS.filter(u => u.team === team).map(u => u.id) : [])
        : PALETTE.filter(i => !settings.hidden.includes(i) && BLOCKS[i].group === id);
}

/** The tool buttons: a row in the panel, and the hand on the play screen. */
function makeTools() {
    $("tools").replaceChildren(...TOOL_ROW.map(id => {
        const name = SHORT[id] ?? TOOLS[id].name;
        const b = el("button", { type: "button", className: "tool", title: info(id).name, onclick: ev => { if (!isBlock(id) || !ev.detail) pick(id); } }, icon(id), el("span", { textContent: name })); // a block was picked on the press already
        b.dataset.tool = id;
        b.setAttribute("aria-label", info(id).name);
        if (isBlock(id)) b.addEventListener("pointerdown", ev => { if (ev.button === 0) { ev.preventDefault(); pick(id); startDrag(ev, id); } }); // drag it out like a block
        return b;
    }));
    for (const [key, id, say] of [["play-eraser", ERASER, "Click what should go away!"], ["play-hand", HAND, "Drag a monster with the mouse!"], ["play-hole", B.BLACK_HOLE, "Click where the black hole goes!"], ["play-potion", B.POTION, "Click where the potion portal goes!"]]) {
        const b = $(key);
        b.replaceChildren(icon(id));
        b.dataset.tool = id;
        b.onclick = () => { pickPlayTool(id); banner(say); shout(id); b.blur(); };
    }
}

/** The tool the mouse is in a game: the hand (the start of every game), the eraser, the black hole or the potion portal. */
let playTool = HAND;
function pickPlayTool(id) {
    playTool = id;
    for (const b of $("play-tool-row").children) b.setAttribute("aria-pressed", String(b.dataset.tool === String(id)));
    document.body.dataset.playTool = id === HAND ? "hand" : id === ERASER ? "eraser" : "place";
}
/** The eraser in a game: whatever is under the mouse goes. */
function playErase(ev) {
    const w = renderer.worldAt(ev.clientX, ev.clientY);
    if (!w) return false;
    if (game.grabAt(w.x, w.y, drawnHeight)) return game.eraseAt(w.x, w.y, drawnHeight);
    const cell = cellUnder(ev); // a click on the hole's disc or the machine takes it
    return !!cell && game.eraseAt(cell.x + 0.5, cell.y + 0.5, drawnHeight);
}

/**
 * Say something out loud with the browser's voice. Now and then that voice hangs or drops the words without a
 * sound, often until the browser is started again. When it has not begun after VOICE_WAIT, the recorded words say
 * it instead, and everything after it.
 */
const VOICE_WAIT = 700;
let speaking = null, voiceStuck = false;
function speak(text, pitch = 1, delay = 0) {
    if (!settings.sound) return;
    if (navigator.maxTouchPoints > 0) { sayWords(text, { pitch, delay }); return; } // a phone's or tablet's own voice would stop the game's sound (voice.js)
    if (!window.speechSynthesis || voiceStuck) { sayWords(text, { pitch, delay }); return; }
    const say = new SpeechSynthesisUtterance(text);
    say.volume = settings.volume / 100;
    say.rate = 0.95;
    say.pitch = pitch;
    speaking = say; // kept: some browsers go silent when the words are forgotten half way
    const go = () => {
        if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); // only then: on an iPhone a needless cancel swallows the next words
        let begun = false;
        say.onstart = () => { begun = true; };
        speechSynthesis.speak(say);
        setTimeout(() => {
            if (begun || speaking !== say || document.hidden) return; // it talks, or something newer is to be said
            voiceStuck = true;
            speechSynthesis.cancel();
            sayWords(text, { pitch });
        }, VOICE_WAIT);
    };
    if (delay) setTimeout(go, delay * 1000); else go();
}

/** Picking a creature shouts its name: pick Verity and it yells "Verity!". */
let lastShout = { id: null, t: 0 };
function shout(id) {
    const now = performance.now();
    if (lastShout.id === id && now - lastShout.t < 600) return; // one pick fires two events
    lastShout = { id, t: now };
    if (!isUnit(id)) { speak(info(id).name); return; } // a block or a tool: its name, in a friendly voice
    const name = id === "hero" ? "Hero" : UNIT[id].name.replace(/^The /, "");
    speak(`${name}!`, { bad: 0.3, wild: 1 }[UNIT[id].team] ?? 1.5); // bad guys growl, good guys cheer
}

/** The placed-creature id that a creature or zombie in the game came from, if any. */
const unitOf = e => UNITS.find(u => u.type === e.type && (u.kind === "zombie") === (e.kind === "zombie") && (u.team === e.team || u.team === "wild" || e.kind === "zombie"))?.id;

/** The player chose this. */
function pick(id) { select(id); shout(id); }

function showTab(id) {
    if (!pageBlocks(id).length) id = TABS.find(t => pageBlocks(t.id).length).id;
    tab = id;
    const list = $("block-list");
    if (!pageBlocks().includes(selected) && (isUnit(selected) || settings.hidden.includes(selected))) selected = pageBlocks()[0];
    $("block-tabs").replaceChildren(...TABS.filter(t => pageBlocks(t.id).length).map(t => {
        const b = el("button", { type: "button", title: t.title, onclick: () => { showTab(t.id); } }, icon(t.icon));
        b.setAttribute("role", "tab");
        b.setAttribute("aria-label", b.title);
        b.setAttribute("aria-selected", String(t.id === id));
        b.dataset.tab = t.id;
        return b;
    }));
    slots.clear();
    let section = null; // a heading before each part of the page: Legends, Water, Sky...
    list.replaceChildren(...pageBlocks().flatMap(id => {
        const b = el("button", { className: "slot", type: "button", title: info(id).name }, icon(id));
        b.setAttribute("aria-label", info(id).name);
        b.dataset.block = id;
        b.addEventListener("pointerdown", ev => { if (ev.button === 0) { ev.preventDefault(); pick(id); startDrag(ev, id); } });
        b.addEventListener("click", ev => { if (!ev.detail) pick(id); b.blur(); }); // a mouse or a finger picked it on the press; a second time would cut its name off
        slots.set(id, b);
        const here = isUnit(id) ? (UNIT[id].legend ? "Legends" : UNIT[id].section) : null;
        if (!here || here === section) return [b];
        section = here;
        return [el("p", { className: "slot-divider", textContent: here }), b];
    }));
    list.scrollTop = 0;
    select(selected);
}

function select(id) {
    selected = id;
    if (!isTool(id)) lastItem = id;
    for (const [k, b] of slots) b.setAttribute("aria-pressed", String(k === id));
    for (const b of document.querySelectorAll("#tools button[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === String(id)));
    document.body.dataset.tool = isTool(id) ? id : "";
    slots.get(id)?.scrollIntoView({ block: "nearest" });
    $("info-name").textContent = info(id).name;
    $("info-desc").textContent = info(id).desc;
}


/** Next or previous block on the open page. */
function cycle(by) {
    const list = pageBlocks(), i = list.indexOf(selected);
    pick(i < 0 ? list[0] : list[(i + by + list.length) % list.length]);
}

// ── Settings ──────────────────────────────────────────────────────────

/** Size the panel so that its buttons always fit, and leave out the map when it is tight. */
function fitPanel() {
    const size = Math.min(settings.uiSize / 100, Math.max(0.62, innerHeight / 540));
    document.documentElement.style.setProperty("--panel-ui", size);
    $("minimap").style.display = settings.showMap && innerHeight / size >= 730 ? "" : "none";
}

/** The game and the renderer read `settings` directly; the rest is set here. */
function applySettings() {
    if (game?.demo) Object.assign(game.cfg, chosenKinds());
    const device = deviceFor(settings.device);
    document.body.dataset.device = device;
    document.body.classList.toggle("touch", device !== "desktop");
    document.documentElement.style.setProperty("--ui", settings.uiSize / 100 * (device === "phone" ? 0.72 : 1));
    fitPanel();
    document.querySelector(".hud-right").style.display = settings.showScore ? "" : "none";
    if (!settings.banners) $("banner").classList.remove("show");
    setVolume(settings.sound ? settings.volume / 100 : 0);
    showTab(tab);
    renderer.resize();
}
function settingsChanged() { Store.saveSettings(settings); applySettings(); }

function changeZoom(by) { settings.zoom = cleanValue("zoom", settings.zoom + by); settingsChanged(); }

// ── Placing blocks ────────────────────────────────────────────────────

let mouse = null;   // { x, y } client position, or null when off the field
let drag = null;    // a block being dragged from the panel
let hover = null;   // in a game: the creature the hand would pick up
let stroke = null;  // { erase, last } while a mouse button draws on the field

const active = () => screen !== "title" && !paused && game.state === "playing";
/** Only the builder changes the world: in a game it stays as built. */
const building = () => screen === "build" && active();

/** The cell that C and the gamepad act on: under the mouse, or in the middle of the view. */
function targetCell() {
    if (mouse) return renderer.cellAt(mouse.x, mouse.y);
    const r = $("stage").getBoundingClientRect(); // the screen, not the canvas: that is larger while tilted
    return renderer.cellAt(r.left + r.width / 2, r.top + r.height / 2);
}

function remember() {
    if (screen !== "build") return;
    undo.push(snapshot(game.world));
    if (undo.length > 60) undo.shift();
}

function act(cell, erase) {
    if (!cell || !building() || (selected === HAND && !erase)) return false;
    if (selected === ERASER) erase = true;
    const done = erase ? game.remove(cell.x, cell.y) : game.place(cell.x, cell.y, selected);
    if (!done && !erase && game.placeProblem(cell.x, cell.y, selected) === "habitat") banner(HABITAT_HINT[UNIT[selected].habitat]);
    return done;
}

/** Draw from the last cell to this one, so fast mouse moves leave no gaps. */
function strokeTo(cell) {
    if (!stroke || !cell) return;
    // Each cell once per stroke: drawn over a wall of the same block, it gets one block higher, not more.
    stroke.done ??= new Set();
    const from = stroke.last ?? cell, n = Math.max(Math.abs(cell.x - from.x), Math.abs(cell.y - from.y), 1);
    for (let i = 0; i <= n; i++) {
        const c = { x: Math.round(from.x + (cell.x - from.x) * i / n), y: Math.round(from.y + (cell.y - from.y) * i / n) }, key = c.y * 1000 + c.x;
        if (stroke.done.has(key)) continue;
        if (act(c, stroke.erase)) stroke.done.add(key);
    }
    stroke.last = cell;
}

function startDrag(ev, id) {
    if (!building()) return;
    drag = { id };
    $("drag-icon").replaceChildren(icon(id));
    moveDrag(ev);
}
function moveDrag(ev) {
    const icon = $("drag-icon"), over = renderer.cellAt(ev.clientX, ev.clientY);
    icon.classList.toggle("on", !!drag?.always || !over); // over the field the block itself is shown while building
    icon.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
}
function endDrag() { drag = null; $("drag-icon").classList.remove("on"); }

// ── The hand ──────────────────────────────────────────────────────────

/** The hand picks up any block, while building and in a game. Dropping it is in pointerup. */
/**
 * The cell of the black hole, the mixer or the potion portal if (clientX, clientY) is anywhere on
 * its picture, which is bigger than its one cell: the hole's disc, the whole
 * machine. Otherwise the cell under the mouse.
 */
function cellUnder(ev) {
    const cell = renderer.cellAt(ev.clientX, ev.clientY), w = renderer.worldAt(ev.clientX, ev.clientY);
    if (!cell || !w || game.world.get(cell.x, cell.y) > AIR) return cell;
    const h = game.hole();
    if (h && Math.hypot(w.x - h.x, (w.y - h.y) / 0.8) < 1.6) return { x: Math.floor(h.x), y: Math.floor(h.y) };
    for (const m of [game.mixer, game.potion]) if (m && game.world.get(Math.floor(m.x), Math.floor(m.y)) > AIR) {
        const a = Renderer.machineAt(m);
        if (w.x * T >= a.x && w.x * T <= a.x + MACHINE_W && w.y * T >= a.y && w.y * T <= a.y + MACHINE_H) return { x: Math.floor(m.x), y: Math.floor(m.y) };
    }
    return cell;
}

function liftBlock(ev) {
    const cell = screen === "play" ? cellUnder(ev) : renderer.cellAt(ev.clientX, ev.clientY), id = cell ? game.world.get(cell.x, cell.y) : AIR;
    if (id <= AIR) return false;
    if (screen === "build") remember();
    game.liftBlock(cell.x, cell.y);
    drag = { id, from: cell, block: true, always: screen === "play" }; // in a game no place marker shows, so the icon does
    $("drag-icon").replaceChildren(icon(id));
    moveDrag(ev);
    shout(id); // "Tree!"
    return true;
}
/** Put a carried block down: into the mixer if it is let go on it, or on the map, or back where it came from. */
function putBlockDown(cell, ev) {
    const { id, from } = drag, w = ev && screen === "play" && renderer.worldAt(ev.clientX, ev.clientY);
    if (w) {
        const mw = renderer.mixerAt(ev.clientX, ev.clientY), pw = renderer.potionAt(ev.clientX, ev.clientY), was = { x: from.x + 0.5, y: from.y + 0.5 };
        if (game.recycleBlock(id, w.x, w.y, was)) return;
        const brewed = game.feedPotionBlock(id, pw.x, pw.y, was);
        if (brewed === "in" || (!brewed && game.feedBlock(id, mw.x, mw.y, was))) return;
        if (brewed === "no") cell = null; // not in the recipe: back where it was
    }
    if (!(cell && game.putBlock(cell.x, cell.y, id))) game.putBlock(from.x, from.y, id);
}

/** How tall a creature or zombie is drawn, in tiles: the hand catches it anywhere on its picture. */
const drawnHeight = e => (renderer.up ?? 1) * ( // taller on the map while the camera is tilted: they are stood up
e.type === "mutant" || e.type === "legend" ? e.top ?? 40 : e.kind === "zombie" ? (e.type === "brute" ? 37 : 28) : e.type === "verity" && e.orb !== false ? 30 : CREATURE_TOP[e.type] ?? 28) / T;

/** While building: lift a placed creature off its cell, or else the block there. Dropping it is in pointerup. */
function liftUnit(ev) {
    const cell = renderer.cellAt(ev.clientX, ev.clientY), u = cell && game.world.unitAt(cell.x, cell.y);
    if (!u) { liftBlock(ev); return; }
    remember();
    game.world.removeUnit(cell.x, cell.y);
    drag = { id: u.id, from: cell };
    $("drag-icon").replaceChildren(icon(u.id));
    moveDrag(ev);
    shout(u.id);
}

/** Put a lifted creature down, or back where it was if it cannot go there. */
function putUnit(cell) {
    const { id, from } = drag;
    if (cell && game.place(cell.x, cell.y, id)) return;
    if (cell && game.placeProblem(cell.x, cell.y, id) === "habitat") banner(HABITAT_HINT[UNIT[id].habitat]);
    game.place(from.x, from.y, id);
}

let landing = null; // where the carried thing would land: see landingHint
let holding = null; // the creature or zombie the hand carries while playing

/**
 * In a game, where the thing being carried would land if it were let go now:
 * a yellow mark on the map. Nothing while it would go into the mixer.
 * { kind: "spot", x, y, r } for a creature (in tiles), { kind: "cell", x, y, level } for a block.
 */
/**
 * Is what is being carried going into the mixer if let go now? "in" lights the machine up bright,
 * "near" (within a few tiles, and there is room) shows it softly, so the child can find it.
 */
function mixerHint() {
    const m = game?.mixer;
    if (screen !== "play" || !m || !active()) return null;
    const w = mouse && renderer.mixerAt(mouse.x, mouse.y);
    const near = p => closeTo(m, p);
    const room = !m.sound && !(m.mixT > 0) && !(m.alarmT > 0) && m.slots.length < m.need;
    let at = null;
    if (holding && holding.type !== "mutant" && holding.type !== "legend") at = holding;
    else if (gem || (drag?.block && !onePerMap(drag.id))) at = w;
    else if (coin) return w && m.sound && Math.abs(w.x - m.x) < 1.9 && w.y > Renderer.machineAt(m).y / T - 0.5 && w.y < m.y + 1 ? "in" : near(w) ? "near" : null;
    if (!at) return null;
    if (game.canFeed(at.x, at.y)) return "in";
    return room && near(at) ? "near" : null;
}

/** The same for the potion portal, which also takes mixed monsters. It does not tell whether the thing fits the recipe. */
function potionHint() {
    const p = game?.potion;
    if (screen !== "play" || !p || !active() || p.word || p.brewT > 0) return null;
    const at = holding && holding.type !== "legend" ? holding : drag?.block && !onePerMap(drag.id) && mouse ? renderer.potionAt(mouse.x, mouse.y) : null;
    return !at ? null : game.canBrew(at.x, at.y) ? "in" : closeTo(p, at) ? "near" : null;
}
/** Is a point (in tiles) within a few tiles of a machine? */
const closeTo = (m, p) => !!p && Math.abs(p.x - m.x) < 4.5 && p.y > m.y - 7 && p.y < m.y + 3.5;

function landingHint() {
    if (screen !== "play" || !active()) return null;
    if (holding && mouse && book.canSave(holding) && book.over(mouse.x, mouse.y)) return null; // over the book: it goes in there
    if (holding) {
        const e = holding, d = UNIT[e.type];
        if (e.type !== "mutant" && e.type !== "legend" && game.canFeed(e.x, e.y)) return null;
        if (e.type !== "legend" && game.canBrew(e.x, e.y)) return null;
        const bad = d?.habitat && !fitsHabitat(d, game.world.get(Math.floor(e.x), Math.floor(e.y)));
        const spot = (bad ? null : game.freeSpot(e.x, e.y, e, 3)) ?? e.held; // as game.drop decides
        return spot && { kind: "spot", x: spot.x, y: spot.y, r: Math.max(0.45, (e.rad ?? 0.3) + 0.2) };
    }
    if (drag?.block && drag.from && mouse) {
        const w = renderer.mixerAt(mouse.x, mouse.y);
        if (w && !onePerMap(drag.id) && game.canFeed(w.x, w.y)) return null;
        const pw = renderer.potionAt(mouse.x, mouse.y);
        if (pw && !onePerMap(drag.id) && game.canBrew(pw.x, pw.y)) return null;
        const cell = renderer.cellAt(mouse.x, mouse.y);
        let at = cell, level = cell ? game.landLevel(cell.x, cell.y, drag.id) : -1, blocked = null;
        if (level < 0) { // taken: a red mark where the mouse is, and the yellow one where it goes back to
            if (cell) blocked = { x: cell.x, y: cell.y, level: game.world.get(cell.x, cell.y) > AIR ? game.world.height(cell.x, cell.y) : 0 };
            at = drag.from; level = Math.max(0, game.landLevel(at.x, at.y, drag.id));
        }
        return { kind: "cell", x: at.x, y: at.y, level, id: drag.id, ...(blocked && { blocked }) };
    }
    return null;
}

/** The hand lifts the creature under the mouse. Below it, its feet. */
/** Climb on your monster, or hop off it. */
function toggleRide() {
    if (!game || game.mode !== "play") return false;
    if (game.player.riding) return game.dismount();
    if (game.mount()) return true;
    return false;
}

/** A click on the "Ride!" bubble over a monster. */
function rideClick(ev) {
    const b = renderer.rideBox, w = b && renderer.cardAt(ev.clientX, ev.clientY, "ride");
    if (!w) return false;
    const x = w.x * T, y = w.y * T;
    if (x < b.x - 4 || x > b.x + b.w + 4 || y < b.y - 4 || y > b.y + b.h + 8) return false;
    return toggleRide();
}

/** What riding says: the monster's name, then how to use its weapon. */
function hearRide(fx) {
    for (const f of fx) {
        if (f.t === "climb") speak(`${f.name.replace(/^The /, "")}!`, 1.3);
        else if (f.t === "mounted") { banner(`You are inside the ${f.name}! Steer it, press X: ${f.weapon}!`, "good"); speak(`${f.weapon}!`, 1.2, 0.2); }
        else if (f.t === "rider-fall") banner("Oops! You fell off!", "bad");
    }
}

/** The creature or zombie the hand would pick up at a mouse position: by its picture in 3D, else round its feet and body. */
function grabbable(x, y) {
    const e = renderer.in3d && renderer.v3?.pickThing(x, y, e => (game.zombies.includes(e) || game.creatures.includes(e)) && game.canGrab(e));
    if (e) return e;
    const w = renderer.worldAt(x, y);
    return w && game.grabAt(w.x, w.y, drawnHeight);
}

function grabCreature(ev) {
    const w = renderer.worldAt(ev.clientX, ev.clientY);
    if (w && game.collectAt(w.x, w.y)) return; // a click on a treasure takes it
    const e = grabbable(ev.clientX, ev.clientY);
    if (!e) { liftBlock(ev); return; } // no creature there: a tree, a wall, anything
    if (!game.grab(e)) return;
    holding = e;
    document.body.classList.add("grabbing");
    const id = unitOf(e);
    if (id) shout(id); else if (e.name) speak(`${e.name}!`, 0.4);
}
function carry(ev) {
    const w = renderer.worldAt(ev.clientX, ev.clientY);
    if (w) game.holdAt(holding, w.x, w.y + 1.2);
}
function letGo() {
    const e = holding;
    holding = null;
    book?.hover(false);
    document.body.classList.remove("grabbing");
    if (game.drop(e, e.x, e.y) === "habitat") banner(HABITAT_HINT[UNIT[e.type].habitat]);
}

// ── The Monster Mixer ─────────────────────────────────────────────────

const heard = []; // the sounds the mixer said, for tests

/** The mixer says its two-letter sound. */
function sayMixerSound(delay = 0) {
    const m = game.mixer;
    if (!m?.sound) return;
    heard.push(m.sound);
    playClip(clipPath(m.sound), delay);
}

/** A click on the mixer: the speaker says the sound again; a funnel gives its creature back. */
function mixerClick(ev) {
    const m = game.mixer, w = m && screen === "play" && renderer.mixerAt(ev.clientX, ev.clientY);
    if (!w || m.mixT > 0) return false;
    const s = Renderer.speakerAt(m);
    if (m.sound && Math.hypot(w.x - s.x, w.y - s.y) < 0.7) { sayMixerSound(); return true; }
    const top = Renderer.machineAt(m).y / T; // the funnels are the top 20 pixels of the machine
    if (m.slots.length && Math.abs(w.x - m.x) < 1.4 && w.y > top && w.y < top + 1.3) { game.unfeed(m.slots.length - 1); return true; }
    return false;
}

let coin = null; // { letters } while a coin is dragged
let coinKey = "";

/** The coins the mixer asks for, in the play tool strip. */
const coinClass = letters => `coin${{ 3: " three", 4: " four" }[letters.length] ?? ""}`;
function updateCoins() {
    const m = game?.mixer, list = screen === "play" && m && !(m.mixT > 0) && !(m.alarmT > 0) ? m.coins : []; // hidden while the alarm rings, back shuffled after
    const key = list.join();
    if (key === coinKey) return;
    coinKey = key;
    $("coins").replaceChildren(...list.map(k => {
        const b = el("button", { type: "button", className: coinClass(k), textContent: k });
        b.dataset.coin = k;
        b.setAttribute("aria-label", `Coin ${k}`);
        b.addEventListener("pointerdown", ev => { if (ev.button === 0) { ev.preventDefault(); unlockSound(); startCoin(ev, k); } });
        return b;
    }));
    $("play-tools").classList.toggle("paying", list.length > 0);
}

function startCoin(ev, letters) {
    coin = { letters };
    const icon = $("drag-icon");
    icon.replaceChildren(el("span", { className: coinClass(letters), textContent: letters }));
    icon.classList.add("on");
    moveCoin(ev);
}
function moveCoin(ev) { $("drag-icon").style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`; }
/** A coin let go over the mixer pays it. Anywhere else, it goes back. */
function dropCoin(ev) {
    const m = game.mixer, w = renderer.mixerAt(ev.clientX, ev.clientY), { letters } = coin;
    endCoin();
    if (m && w && Math.abs(w.x - m.x) < 1.9 && w.y > Renderer.machineAt(m).y / T - 0.5 && w.y < m.y + 1) game.payCoin(letters);
}
function endCoin() { if (coin) { coin = null; $("drag-icon").classList.remove("on"); } }

/**
 * The collection at the top left: one picture for each kind found in this
 * game, with how many. Every game starts with none. Drag one onto the mixer
 * and a legend comes out.
 */
function showTreasures(fresh = null) {
    const have = (screen === "play" && game?.found) || {};
    $("hud-treasures").replaceChildren(...TREASURES.filter(t => have[t.type] > 0).map(t => {
        const pic = el("canvas", { width: 16, height: 16 });
        pic.getContext("2d").drawImage(treasureIcon(t.type), 0, 0);
        const g = el("button", { type: "button", className: "gem" + (t.type === fresh ? " new" : ""), title: `${t.name}: drag it into the mixer!` }, pic, el("span", { textContent: `×${have[t.type]}` }));
        g.dataset.treasure = t.type;
        g.setAttribute("aria-label", `${t.name}: ${have[t.type]}`);
        g.addEventListener("pointerdown", ev => { if (ev.button === 0) { ev.preventDefault(); ev.stopPropagation(); startGem(ev, t.type); } });
        return g;
    }));
}

let gem = null; // { type } while a treasure is dragged from the collection
function startGem(ev, type) {
    gem = { type };
    const pic = el("canvas", { width: 16, height: 16 });
    pic.getContext("2d").drawImage(treasureIcon(type), 0, 0);
    pic.style.cssText = "width:40px;height:40px;image-rendering:pixelated";
    const icon = $("drag-icon");
    icon.replaceChildren(pic);
    icon.classList.add("on");
    moveCoin(ev);
}
/** A treasure let go over the mixer goes in. Anywhere else, it stays in the collection. */
function dropGem(ev) {
    const w = renderer.mixerAt(ev.clientX, ev.clientY), { type } = gem;
    gem = null;
    $("drag-icon").classList.remove("on");
    if (w && game.feedTreasure(type, w.x, w.y)) showTreasures();
    else if (game.mixer && w) banner("Drop it into the mixer's funnel!");
}

// ── The Potion Portal ─────────────────────────────────────────────────

/** The portal says the word of its spell. */
function saySpell(delay = 0) {
    const word = game.potion?.word;
    if (!word) return;
    heard.push(word);
    game.keepWarm();
    playClip(clipPath(word), delay);
}

/** A click on the jar: it says its word again. Before that, a click on its neck or the pictures over it gives the last ingredient back. */
function potionClick(ev) {
    const m = game.potion, w = m && screen === "play" && renderer.potionAt(ev.clientX, ev.clientY);
    if (!w || !m.slots.length) return false;
    const a = Renderer.machineAt(m);
    if (w.x * T < a.x || w.x * T > a.x + MACHINE_W || w.y * T < a.y - 14 || w.y * T > a.y + MACHINE_H) return false;
    if (m.word) { saySpell(); atSpell = true; return true; }
    return w.y * T < a.y + 26 && !(m.brewT > 0) && !!game.unstir();
}

const spellBox = $("spell"), spellSky = $("spell-sky");
let flying = null; // the spell's letters: { word, n: how many are right so far, tiles: [{ el, letter, x, y, vx, vy }] }
let atSpell = true; // is the player busy with the spell? Only when not, the time runs

/** New letters for the word, spread over the sky, each drifting its own way. */
function makeLetters(word) {
    const letters = spellLetters(word, Math.random), cols = Math.ceil(letters.length / 2);
    const tiles = letters.map((letter, i) => {
        const way = Math.random() * Math.PI * 2, b = el("button", { type: "button", className: "letter", textContent: letter, ariaLabel: `Letter ${letter}` });
        const t = { el: b, letter, x: (i % cols + 0.5) / cols, y: i < cols ? 0.27 : 0.73, vx: Math.cos(way), vy: Math.sin(way), fresh: true };
        b.style.setProperty("--hue", Math.round(i * 360 / letters.length));
        b.addEventListener("pointerdown", ev => { if (ev.button === 0) { ev.preventDefault(); unlockSound(); pickLetter(t); } }); // on the press: it flies, and may be gone when the finger lifts
        b.addEventListener("click", ev => { if (!ev.detail) pickLetter(t); }); // Enter or Space on it
        return t;
    });
    flying = { word, n: 0, tiles, doneT: 0 };
    atSpell = true;
    spellSky.replaceChildren(...tiles.map(t => t.el));
    $("spell-slots").replaceChildren(...[...word].map(() => el("span")));
}

/** A click on a letter: the next one of the word goes into its place; any other only shakes its head. */
function pickLetter(t) {
    if (!flying || t.gone || flying.n >= flying.word.length) return;
    if (t.letter !== flying.word[flying.n]) { t.el.animate?.([{ rotate: "0deg" }, { rotate: "-14deg" }, { rotate: "14deg" }, { rotate: "0deg" }], { duration: 260 }); return; }
    t.gone = true;
    t.el.remove();
    const slot = $("spell-slots").children[flying.n++];
    slot.textContent = t.letter;
    slot.className = "full";
    playEffects([{ t: "coin" }]);
    if (flying.n === flying.word.length) flying.doneT = 0.45; // a moment to see the whole word
}

const LETTER_SPEED = 26; // pixels a second
/** The letters drift slowly, turn back at the edges, and make room for each other. */
function flyLetters(dt) {
    const w = spellSky.clientWidth, h = spellSky.clientHeight, tiles = flying.tiles.filter(t => !t.gone), r = (tiles[0]?.el.offsetWidth ?? 56) / 2;
    const speed = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : LETTER_SPEED;
    for (const t of tiles) {
        if (t.fresh) { t.fresh = false; t.x *= w; t.y *= h; }
        for (const o of tiles) {
            const dx = t.x - o.x, dy = t.y - o.y, d = Math.hypot(dx, dy) || 1;
            if (o === t || d > r * 2.15) continue;
            t.vx += dx / d * dt * 5; t.vy += dy / d * dt * 5;
            if (d < r * 2.05) { const k = (r * 2.05 - d) / 2 / d; t.x += dx * k; t.y += dy * k; o.x -= dx * k; o.y -= dy * k; } // never on top of each other
        }
        const n = Math.hypot(t.vx, t.vy) || 1;
        t.vx /= n; t.vy /= n;
        t.x += t.vx * speed * dt; t.y += t.vy * speed * dt;
        if (t.x < r || t.x > w - r) { t.vx = Math.abs(t.vx) * (t.x < r ? 1 : -1); t.x = Math.max(r, Math.min(w - r, t.x)); }
        if (t.y < r || t.y > h - r) { t.vy = Math.abs(t.vy) * (t.y < r ? 1 : -1); t.y = Math.max(r, Math.min(h - r, t.y)); }
        t.el.style.transform = `translate(${t.x - r}px, ${t.y - r}px)`;
    }
}

/** The panel with the flying letters: there while the portal waits for its word. */
function updateSpell(dt) {
    const word = (screen === "play" && active() && game.potion?.word) || null;
    if (word && flying?.word !== word) makeLetters(word);
    if (!!word !== spellBox.classList.contains("on")) {
        spellBox.classList.toggle("on", !!word);
        if (word) spellBox.classList.toggle("low", game.potion.y * T - MACHINE_H < renderer.cam.y); // the jar is high on the screen: the panel goes below it
    }
    if (!word) return;
    flyLetters(dt);
    if (flying.doneT > 0 && (flying.doneT -= dt) <= 0) { game.castSpell(flying.word); return; }
    // No hurry while the player is at the spell: the time runs only after the mouse left the panel, a click elsewhere, or walking off.
    if (game.input.x || game.input.y) atSpell = false;
    if (atSpell || flying.doneT > 0) game.keepWarm();
    spellBox.classList.toggle("waiting", !atSpell);
    $("spell-bar").style.transform = `scaleX(${Math.max(0, game.potion.idleT / SPELL_WAIT)})`;
}
spellBox.addEventListener("pointerenter", () => { atSpell = true; });
spellBox.addEventListener("pointerleave", ev => { if (ev.pointerType !== "touch") atSpell = false; }); // a finger leaves with every tap
window.addEventListener("pointerdown", ev => { atSpell = spellBox.contains(ev.target); }, true);
$("spell-say").onclick = () => { unlockSound(); saySpell(); };

/** What the portal did this frame, heard and told. */
function hearPotion(fx) {
    for (const f of fx) {
        if (f.t === "potion-add") { $("banner").classList.remove("show"); bannerT = 0; } // it fits: an old "not that one" goes
        else if (f.t === "potion-ready") { makeLetters(f.word); saySpell(0.7); }
        else if (f.t === "potion-no") banner(!f.known ? "Keep a mixed monster in your Monster Book first!" : f.first ? "No recipe starts with that. Look in your Monster Book!" : "That does not come next. Look in your Monster Book!", "bad");
        else if (f.t === "potion-cold") banner("The potion went cold! Start again.", "bad");
    }
}

let holeSaid = false; // one "Gulp!" banner at a time
/** What the mixer and the black hole did this frame, heard. */
function hearMixer(fx) {
    for (const f of fx) {
        if (f.t === "mixer-sound") { sayMixerSound(0.35); if (f.again) banner("Listen again and find the right coin!"); }
        else if (f.t === "swallow" && f.kind !== "block" && !holeSaid) { holeSaid = true; banner("Gulp! The black hole ate it!", "odd"); setTimeout(() => { holeSaid = false; }, 4000); }
        else if (f.t === "treasure-back") showTreasures(f.type);
        else if (f.t === "treasure") {
            showTreasures(f.type);
            const name = TREASURE[f.type]?.name ?? "treasure";
            banner(`You found a ${name}!`, "good");
            speak(`A ${name}!`, 1.4);
        }
        else if (f.t === "coin-wrong") banner(f.wrong < WRONG_LIMIT ? "Wrong coin! Try again." : "Wrong again! Out they come!", "bad");
        else if (f.t === "mutant") {
            speak(`${f.name}!`, f.team === "bad" ? 0.1 : 0.6, 0.5); // a roar, after the bang
            if (f.brewed) { banner(f.team === "bad" ? `The potion worked! Watch out, ${f.name} is back!` : `The potion worked! ${f.name} is back!`, f.team === "bad" ? "bad" : "good"); continue; }
            if (f.legend) { banner(`A LEGEND! The ${f.name} is your friend! Press E by it to ride!`, "good"); continue; }
            banner(f.team === "bad" ? `Oh no! ${f.name} is evil!` : `${f.name} is your friend! Walk up and press E to ride it!`, f.team === "bad" ? "bad" : "good");
        }
    }
}

window.addEventListener("pointermove", ev => {
    if (fingerMove(ev)) return;
    if (ev.pointerType !== "touch") trackEdge(ev);
    const over = renderer.cellAt(ev.clientX, ev.clientY) && (drag || stroke || ev.target === view);
    mouse = over ? { x: ev.clientX, y: ev.clientY } : null;
    if (drag) moveDrag(ev);
    if (coin || gem) moveCoin(ev);
    if (holding) { carry(ev); book.hover(book.canSave(holding) && book.over(ev.clientX, ev.clientY)); }
    if (stroke && mouse) strokeTo(renderer.cellAt(mouse.x, mouse.y));
    if (erasing && screen === "play" && ev.target === view) playErase(ev);
});
/**
 * Picking up is easy for small hands: press and drag, or just click once to
 * pick something up, move the mouse, and click again to put it down.
 */
let press = null; // where the last press started; sticky while a click keeps something carried
const carrying = () => !!(drag?.from || holding || coin || gem);

/** Let go of whatever the hand or the mouse carries, at the mouse. */
function release(ev) {
    press = null;
    if (drag) {
        const cell = renderer.cellAt(ev.clientX, ev.clientY);
        if (drag.from) { if (drag.block) putBlockDown(cell, ev); else putUnit(cell); keepDraft(); } else if (cell) { remember(); act(cell, false); keepDraft(); }
        endDrag();
    }
    if (coin) dropCoin(ev);
    if (gem) dropGem(ev);
    if (holding && book.canSave(holding) && book.over(ev.clientX, ev.clientY)) keepInBook();
    if (holding) letGo();
}

/** The held monster is let go on the book: it is kept there, and goes back down where it was picked up. */
function keepInBook() {
    const e = holding;
    holding = null;
    document.body.classList.remove("grabbing");
    game.drop(e, e.held.x, e.held.y);
    book.add(e);
}

// A click while carrying puts it down, before anything else sees the click.
window.addEventListener("pointerdown", ev => {
    if (ev.target.closest?.("#touch, #t-full, #full-help")) return; // the stick and the buttons keep their own fingers
    if (!press?.sticky || ev.button !== 0) { press = { x: ev.clientX, y: ev.clientY }; return; }
    ev.preventDefault();
    ev.stopPropagation();
    release(ev);
    press = { done: true }; // this click's pointerup has nothing left to do
}, true);

let erasing = false; // the eraser held down in a game
window.addEventListener("pointerup", ev => {
    if (fingerUp(ev)) return;
    erasing = false;
    if (press?.done) { press = null; return; }
    if (carrying() && press && !press.sticky && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < 12) { press.sticky = true; return; } // a click: keep carrying
    if (drag || coin || gem || holding) release(ev);
    press = null;
    if (stroke) { stroke = null; keepDraft(); }
});
window.addEventListener("pointercancel", () => { press = null; if (drag?.from) { if (drag.block) putBlockDown(null); else putUnit(null); } endDrag(); endCoin(); if (holding) letGo(); stroke = null; });
document.addEventListener("pointerleave", () => { mouse = null; });

view.addEventListener("pointerdown", ev => {
    unlockSound();
    if (ev.pointerType === "touch" && secondFinger(ev)) return;
    if (document.activeElement !== document.body) document.activeElement.blur();
    if (ev.button === 0 && screen === "play" && active()) {
        if (playTool === ERASER) { playErase(ev); erasing = true; return; } // held down, it sweeps
        if (playTool === B.BLACK_HOLE || playTool === B.POTION) {
            const cell = renderer.cellAt(ev.clientX, ev.clientY);
            if (cell && game.moveTool(cell.x, cell.y, playTool)) pickPlayTool(HAND); // put down: back to the hand
            else banner("Find an empty spot for it!");
            return;
        }
        if (rideClick(ev) || mixerClick(ev) || potionClick(ev)) return;
        grabCreature(ev);
        if (ev.pointerType === "touch" && !holding && !drag) fingerLook(ev); // nothing picked up: the finger drags the view round
        return;
    }
    if (ev.button === 0 && selected === HAND && !ev.ctrlKey) { if (building()) liftUnit(ev); return; }
    if (!building() || (ev.button !== 0 && ev.button !== 2)) return;
    mouse = { x: ev.clientX, y: ev.clientY };
    remember();
    stroke = { erase: ev.button === 2 || ev.ctrlKey, last: null }; // Ctrl+click is a Mac right-click
    strokeTo(renderer.cellAt(ev.clientX, ev.clientY));
});
view.addEventListener("contextmenu", ev => ev.preventDefault());

// ── Fingers on the field ──────────────────────────────────────────────
// On a phone or a tablet one finger on empty ground in a game drags the view
// round (walking brings it back to the hero), and two fingers drag the map
// while building or in a game; a pinch zooms (the gesture events above).

let look = null;               // { id, x, y }: a finger dragging the view
const fingers = new Map();     // fingers down on the field: id -> { x, y }
const tilesPer = px => px / (renderer.scale * T);
function moveView(dx, dy) {
    if (screen === "build") renderer.pan(tilesPer(-dx), tilesPer(-dy));
    else if (screen === "play") renderer.lookAround(tilesPer(-dx), tilesPer(-dy));
}
function fingerLook(ev) { look = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; }
/** A second finger on the field: stop drawing (undo the stroke so far) and drag the map with both. */
function secondFinger(ev) {
    fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (fingers.size < 2) return false;
    if (stroke) { stroke = null; undoLast(); }
    if (drag?.from || holding) return true; // carrying something: keep it, just ignore the extra finger
    look = { two: true };
    return true;
}
/** Follow a finger that drags the view. True when the move was used up. */
function fingerMove(ev) {
    if (ev.pointerType !== "touch") return false;
    const f = fingers.get(ev.pointerId);
    if (look?.two && f) { // two fingers: move by half of each one's travel, so their middle follows
        moveView((ev.clientX - f.x) / 2, (ev.clientY - f.y) / 2);
        fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        return true;
    }
    if (f) fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (look?.id === ev.pointerId) { moveView(ev.clientX - look.x, ev.clientY - look.y); look.x = ev.clientX; look.y = ev.clientY; return true; }
    return false;
}
/** A finger lifted. True when it was only dragging the view. */
function fingerUp(ev) {
    if (ev.pointerType !== "touch") return false;
    fingers.delete(ev.pointerId);
    if (!carrying()) mouse = null; // no finger, no hover
    if (look?.two) { if (!fingers.size) look = null; press = null; return true; }
    if (look?.id === ev.pointerId) { look = null; press = null; return true; }
    return false;
}
window.addEventListener("pointercancel", ev => { fingers.delete(ev.pointerId); if (!fingers.size) look = null; });
/**
 * Pinch on a touchpad zooms the map. Browsers send a pinch as a wheel event
 * with ctrlKey set (Safari also sends gesture events). The page itself never
 * zooms; the new scale is saved once the fingers stop.
 */
let pinchSave = 0;
function pinchZoom(factor) {
    const zoom = cleanValue("zoom", settings.zoom * factor);
    if (zoom === settings.zoom) return;
    settings.zoom = zoom;
    renderer.resize(); // only the map changes: light enough for every pinch event
    clearTimeout(pinchSave);
    pinchSave = setTimeout(() => Store.saveSettings(settings), 400);
}
window.addEventListener("wheel", ev => {
    if (!ev.ctrlKey) return;
    ev.preventDefault();
    if (screen === "build" || screen === "play") pinchZoom(Math.exp(-ev.deltaY * 0.01));
}, { passive: false });
let gestureScale = 1;
window.addEventListener("gesturestart", ev => { ev.preventDefault(); gestureScale = 1; });
window.addEventListener("gesturechange", ev => {
    ev.preventDefault();
    if (screen === "build" || screen === "play") pinchZoom(ev.scale / gestureScale);
    gestureScale = ev.scale;
});

// The camera tilt is only a setting (Screen, "Camera tilt"): a two-finger swipe does not change it.
let wheel = 0;
view.addEventListener("wheel", ev => {
    ev.preventDefault();
    if (ev.ctrlKey || !building()) return; // a pinch zooms instead
    wheel += ev.deltaY;
    if (Math.abs(wheel) >= 40) { cycle(Math.sign(wheel)); wheel = 0; }
}, { passive: false });

// ── Keyboard ──────────────────────────────────────────────────────────

const keys = new Set();
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const HELD = new Set([...Object.keys(MOVE), "Space", "KeyX", "KeyF", "KeyC", "KeyV"]);

window.addEventListener("keydown", ev => {
    unlockSound();
    if (ev.target instanceof HTMLInputElement && ev.target.type !== "range") {
        if (ev.code === "Enter" || ev.code === "Escape") ev.target.blur();
        return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (menuName) { menuKey(ev); return; }
    if (book?.isOpen) { if (book.key(ev.code)) ev.preventDefault(); return; }
    if (HELD.has(ev.code)) {
        ev.preventDefault();
        if (ev.repeat || !active()) return;
        keys.add(ev.code);
        if ((ev.code === "KeyC" || ev.code === "KeyV") && building()) { remember(); useKeyTool(); }
        return;
    }
    if (ev.code === "KeyQ") { if (building()) cycle(-1); }
    else if (ev.code === "KeyE") { if (building()) cycle(1); else if (active() && screen === "play") toggleRide(); }
    else if (ev.code === "KeyZ") undoLast();
    else if (ev.code === "KeyM") toggleSound();
    else if (ev.code === "Equal" || ev.code === "NumpadAdd") changeZoom(10);
    else if (ev.code === "Minus" || ev.code === "NumpadSubtract") changeZoom(-10);
    else if (ev.code === "Escape") showTitle();
    else return;
    ev.preventDefault();
});
window.addEventListener("keyup", ev => {
    if (menuName === "end" && ev.code === "Space") ev.preventDefault();
    if (keys.delete(ev.code) && (ev.code === "KeyC" || ev.code === "KeyV")) { lastTool = null; keepDraft(); }
});
window.addEventListener("blur", () => { keys.clear(); lastTool = null; });
// A hidden tab stops the game until it is shown again.
document.addEventListener("visibilitychange", () => { if (screen === "play" && !menuName) paused = document.hidden; });

function menuKey(ev) {
    const list = [...menu.querySelectorAll("button, a, input")], i = list.indexOf(document.activeElement);
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.code];
    // The player may still be swinging the sword when the game ends.
    if (menuName === "end" && ev.code === "Space") { ev.preventDefault(); return; }
    const slider = document.activeElement;
    if (slider?.type === "range" && (ev.code === "ArrowLeft" || ev.code === "ArrowRight")) { // gamepad
        slider[by > 0 ? "stepUp" : "stepDown"]();
        slider.dispatchEvent(new Event("input"));
        ev.preventDefault();
        return;
    }
    if (by) { ev.preventDefault(); list[(i + by + list.length) % list.length]?.focus(); } else if (ev.code === "Escape" || ev.code === "KeyP") {
        ev.preventDefault();
        if (menuName !== "title" && menuName !== "end") menuBack();
    } else if (ev.code === "KeyM") toggleSound();
}

let lastTool = null;
/** C places and V removes, once for each new cell while the key is held. */
function useKeyTool() {
    if (!building()) return;
    const erase = held("KeyV");
    if (!erase && !held("KeyC")) return;
    const cell = targetCell();
    if (!cell) return;
    const id = `${cell.x},${cell.y},${erase ? "x" : selected}`;
    // While the key is held, a blocked cell is tried again until it is free.
    if (id !== lastTool && act(cell, erase)) lastTool = id;
}

// While building the hero stands still and the view moves instead: the mouse
// near an edge of the field (or gone past it, out of the window) or the arrow
// keys scroll the map. Over the block panel it stays put.
const EDGE = 48, PAN_SPEED = 30, LOOK_SPEED = 20; // tiles a second
let edge = [0, 0];
function trackEdge(ev) {
    const r = $("stage").getBoundingClientRect(), x = ev.clientX, y = ev.clientY;
    let inView = x >= r.left && x < r.right && y >= r.top && y < r.bottom;
    let away = x < 0 || y < 0 || x >= innerWidth || y >= innerHeight;
    // In a game: only over the field itself (not the hearts, the book or the toolbox), and never from outside the window.
    if (screen === "play") { away = false; inView = inView && (ev.target === view || !!holding || !!drag || !!coin || !!gem) && !(holding && book.over(x, y)); }
    const by = (at, lo, hi) => at < lo + EDGE ? -1 : at >= hi - EDGE ? 1 : 0;
    edge = inView || away ? [by(x, r.left, r.right), by(y, r.top, r.bottom)] : [0, 0];
}

function readInput(dt) {
    let x = 0, y = 0;
    for (const k in MOVE) if (held(k)) { x += MOVE[k][0]; y += MOVE[k][1]; }
    if (touch && screen === "play") { x += touch.dir.x; y += touch.dir.y; }
    if (screen === "build") {
        if (building()) { x += edge[0]; y += edge[1]; const n = Math.hypot(x, y) || 1; renderer.pan(x / n * PAN_SPEED * dt, y / n * PAN_SPEED * dt); }
        x = y = 0;
    } else if (screen === "play" && active()) {
        // The mouse at an edge looks around the world; walking brings the camera back to the hero.
        if (x || y) renderer.lookHome();
        else if (edge[0] || edge[1]) { const n = Math.hypot(edge[0], edge[1]); renderer.lookAround(edge[0] / n * LOOK_SPEED * dt, edge[1] / n * LOOK_SPEED * dt); }
    }
    game.input = { x: Math.sign(x), y: Math.sign(y), sword: held("Space") || held("KeyX"), bow: held("KeyF") };
}

// ── Gamepad ───────────────────────────────────────────────────────────

/** Buttons of a standard gamepad. In the game each one acts as a key. */
const PAD_KEYS = { 0: "Space", 1: "KeyC", 2: "KeyV", 3: "KeyF", 7: "KeyF", 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight" };
const PAD_PRESS = { 4: () => building() ? cycle(-1) : screen === "play" && toggleRide(), 5: () => building() ? cycle(1) : screen === "play" && toggleRide(), 9: () => showTitle() };
let padDown = new Set();       // buttons down in the last frame
const padKeys = new Set();     // keys the gamepad holds right now
const padIgnore = new Set();   // pressed in a menu: no effect until released

const held = code => keys.has(code) || padKeys.has(code) || !!touch?.keys.has(code);

function readPad() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected && p.mapping === "standard");
    const down = new Set();
    if (pad) {
        pad.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) down.add(i); });
        const [x = 0, y = 0] = pad.axes;
        if (x < -0.4) down.add(14); else if (x > 0.4) down.add(15);
        if (y < -0.4) down.add(12); else if (y > 0.4) down.add(13);
    }
    const before = padDown;
    padDown = down;
    for (const b of padIgnore) if (!down.has(b)) padIgnore.delete(b);
    const pressed = [...down].filter(b => !before.has(b));
    const tool = padKeys.has("KeyC") || padKeys.has("KeyV");
    padKeys.clear();

    if (pressed.length) unlockSound();
    if (menuName) {
        down.forEach(b => padIgnore.add(b));
        for (const b of pressed) if (menuName) padMenu(b);
    } else if (active()) {
        for (const b of down) if (PAD_KEYS[b] && !padIgnore.has(b)) padKeys.add(PAD_KEYS[b]);
        if (building() && (pressed.includes(1) || pressed.includes(2))) { mouse = null; lastTool = null; remember(); }
        for (const b of pressed) PAD_PRESS[b]?.();
        if (menuName) { padKeys.clear(); down.forEach(b => padIgnore.add(b)); }
    }
    if (tool && !padKeys.has("KeyC") && !padKeys.has("KeyV")) { lastTool = null; keepDraft(); }
}

function padMenu(b) {
    const key = code => menuKey({ code, preventDefault() {} });
    if (PAD_KEYS[b]?.startsWith("Arrow")) key(PAD_KEYS[b]);
    else if (b === 1 || b === 9) key("Escape");
    // The sword button must not press "Play again" the moment the game ends.
    else if (b === 0 && !(menuName === "end" && performance.now() - menuSince < 1200)) document.activeElement?.closest?.("#menu") && document.activeElement.click();
}

// ── Building tools ────────────────────────────────────────────────────

function undoLast() {
    if (screen !== "build") return;
    const same = s => s.cells.every((c, i) => c === game.world.cells[i]) && JSON.stringify(s.units) === JSON.stringify(game.world.units);
    let s = undo.pop();
    while (s && same(s)) s = undo.pop(); // skip steps that changed nothing
    if (!s) { banner("Nothing to undo."); return; }
    game.world.restore(s.cells, s.units, s.ground, s.tall);
    keepDraft();
}

function replaceWorld(world) { remember(); game.world.restore(world.cells, world.units, world.ground, world.tall); keepDraft(); }

function bindTools() {
    $("btn-save").onclick = () => {
        const name = nameInput.value.trim();
        if (!name) { banner("Give your world a name first."); nameInput.focus(); return; }
        if (Store.worldNames().includes(name) && replaceName !== name) {
            replaceName = name;
            banner(`${name} already exists. Press Save again to replace it.`);
            return;
        }
        replaceName = name;
        banner(Store.saveWorld(name, game.world) ? `Saved ${name}.` : "Could not save. Browser storage is full.", "good");
        keepDraft();
    };
    $("btn-undo").onclick = undoLast;
    $("btn-new").onclick = () => { replaceWorld(generateWorld(newSeed())); banner("A random world. Undo brings the old one back."); };
    $("btn-empty").onclick = () => { replaceWorld(new World(undefined, [], randomGround(Math.random))); banner("All blocks removed. Undo brings them back."); };
    $("btn-play").onclick = playBuilt;
    $("btn-menu").onclick = showTitle;
    $("btn-settings").onclick = () => openMenu("settings", closeMenu);
    nameInput.onchange = keepDraft;
    // Keep Space and C for the game instead of pressing the last button again.
    $("panel").addEventListener("click", ev => ev.target.closest("button")?.blur());
}

function toggleSound() { settings.sound = !settings.sound; settingsChanged(); if (screen !== "title") banner(settings.sound ? "Sound on" : "Sound off"); }

// ── HUD ───────────────────────────────────────────────────────────────

let bannerT = 0;
function banner(text, tone = "info") {
    const b = $("banner");
    b.textContent = text;
    b.dataset.tone = tone;
    b.classList.add("show");
    bannerT = 3;
}

const shown = {};
function put(id, text) { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } }

function updateHud() {
    const p = game.player, hp = Math.ceil(p.hp);
    if (shown.hp !== `${hp}/${p.maxHp}`) {
        shown.hp = `${hp}/${p.maxHp}`;
        const box = $("hearts"), c = box.getContext("2d"), n = Math.ceil(p.maxHp / 2);
        box.width = Math.min(n, 10) * 19 + 2;
        box.height = n > 10 ? 36 : 18;
        for (let i = 0; i < n; i++) {
            const x = i % 10 * 19 + 2, y = i > 9 ? 20 : 2, left = hp - i * 2;
            drawIcon(c, "heart", x, y, 2, "#3b2723");
            if (left > 0) { c.save(); c.beginPath(); c.rect(x, 0, left > 1 ? 16 : 8, 40); c.clip(); drawIcon(c, "heart", x, y, 2); c.restore(); }
        }
        $("hearts").setAttribute("aria-label", `Health ${hp} of ${p.maxHp}`);
    }
    put("hud-lives", settings.unlimitedLives || p.absent ? "" : `Lives ${game.lives}`);
    put("hud-buffs", [p.power > 0 && `Power ${Math.ceil(p.power)}`, p.shield > 0 && `Shield ${Math.ceil(p.shield)}`, p.hidden && "Hidden"].filter(Boolean).join("  "));
    put("hud-phase", game.isNight ? `Night ${game.night}${game.endless || settings.endless ? "" : ` of ${settings.nightsToWin}`}` : "Day");
    $("hud").classList.toggle("night", game.isNight);
    $("hearts").style.display = p.absent ? "none" : "";
    $("phase-bar").style.transform = `scaleX(${Math.max(0, game.phaseT / game.phaseLen)})`;
    put("hud-weather", game.weather ? WEATHER[game.weather.type].name : "");
    put("hud-score", String(game.score));
    put("hud-best", Store.best ? `Best ${Store.best}` : "");
}

// ── Main loop ─────────────────────────────────────────────────────────

const STEP = 1 / 60;
let cursor = null;
let lastT = 0, pile = 0, slow = 0;

function frame(now) {
    requestAnimationFrame(frame);
    readPad();
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;

    if (!paused) {
        if (screen !== "title") { readInput(dt); useKeyTool(); if (stroke && mouse) strokeTo(renderer.cellAt(mouse.x, mouse.y)); }
        pile += dt;
        const began = performance.now();
        while (pile >= STEP) {
            game.step(STEP); pile -= STEP;
            if (performance.now() - began > 24) { pile = 0; break; } // too much going on to keep up: a little slow motion, not a frozen screen
        }
        if (settings.banners) for (const f of game.fx) if (f.t === "banner") banner(f.text, f.tone);
        renderer.effects(game.fx);
        if (screen !== "title") playEffects(game.fx);
        if (screen === "play") { hearMixer(game.fx); hearPotion(game.fx); hearRide(game.fx); }
        game.fx.length = 0;
        if ((game.state === "lost" || game.state === "won") && !menuName) openMenu("end");
    }
    if (bannerT > 0 && (bannerT -= dt) <= 0) $("banner").classList.remove("show");

    let ghost = null; // the place marker, also kept in `cursor` for tests
    if (building() && (selected !== HAND || drag || stroke)) {
        const cell = targetCell();
        if (cell && game.world.inside(cell.x, cell.y)) ghost = { ...cell, id: drag?.id ?? selected, erase: selected === ERASER || stroke?.erase || held("KeyV"), moving: !!drag };
    }
    updateCoins();
    cursor = ghost;
    landing = landingHint();
    // The hand over something it can pick up: that one lights up, and the mouse shows an open hand.
    hover = screen === "play" && active() && !holding && !drag && !coin && !gem && playTool === HAND && mouse ? grabbable(mouse.x, mouse.y) : null;
    document.body.classList.toggle("can-grab", !!hover);
    if (game?.mixer) game.mixer.hint = mixerHint();
    if (game?.potion) game.potion.hint = potionHint();
    updateSpell(dt);
    touch.show({ playing: screen === "play" && active() && !paused, canRide: screen === "play" && !!game?.rideTarget?.(), riding: !!game?.player?.riding });
    try { renderer.draw(game, paused ? 0 : dt, { ghost, landing, hover, drift: screen === "title" }); }
    catch (err) { console.error(err); renderer.c.reset?.(); } // one bad frame is dropped; the next starts clean instead of the screen staying blank

    slow -= dt;
    if (slow <= 0) {
        slow = 0.15;
        if (screen === "play") {
            updateHud();
            const w = game.weather;
            setWindLevel(paused || !w ? 0 : { wind: 1, tornado: 0.9, snow: 0.4, storm: 0.35 }[w.type] ?? 0);
        } else setWindLevel(0);
        if (screen !== "title") drawMinimap($("minimap"), game);
    }
}

new ResizeObserver(() => renderer.resize()).observe($("stage"));
window.addEventListener("resize", fitPanel);
window.addEventListener("pagehide", keepDraft);
bindTools();
makeTools();
book = new MonsterBook({
    stage: $("stage"), slot: $("book-slot"), store: Store,
    speak: text => speak(text, 1.1), banner,
    ding: () => playEffects([{ t: "book" }]),
    onOpen: open => { if (open) { paused = true; keys.clear(); if (holding) letGo(); } else if (!menuName && screen !== "title") paused = false; },
});
listenForTaps();
touch = setupTouch($("stage"), { ride: () => { if (active() && screen === "play") toggleRide(); }, menu: showTitle, unlock: unlockSound });
setupFullscreen($("stage"), { unlock: unlockSound, onHelp: open => { if (screen === "play" && !menuName) paused = open; } });
applySettings();
showTitle();
requestAnimationFrame(t => { lastT = t; frame(t); });

// For tests and for tinkering in the browser console.
window.v2 = { W, H, book, soundRuns, get touch() { return touch; }, applySettings, get game() { return game; }, get landing() { return landing; }, get screen() { return screen; }, get paused() { return paused; }, get selected() { return selected; }, get cursor() { return cursor; }, UNIT, settings, preset(name) { applyPreset(settings, name); settingsChanged(); }, showTab, renderer, BLOCKS, AIR, openMenu, heard, Renderer };
