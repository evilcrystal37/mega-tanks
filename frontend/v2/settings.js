/**
 * settings.js — every setting in one list. The settings screen, the presets,
 * saving and the game rules all read it. A "×" setting multiplies the normal
 * value, so 1 means normal.
 */
import { B, PALETTE } from "./blocks.js";

const times = (key, label, hint, max = 3, min = 0.1) => ({ key, label, hint, type: "range", min, max, step: 0.1, def: 1, unit: "×" });
const number = (key, label, def, min, max, step, unit, hint) => ({ key, label, hint, type: "range", min, max, step, def, unit });
const yes = (key, label, def, hint) => ({ key, label, hint, type: "toggle", def });
const pick = (key, label, def, options, hint) => ({ key, label, hint, type: "choice", def, options });
/** Boxes to tick, any of them but at least one. The value is the list of the ticked ones. */
const ticks = (key, label, def, options, hint) => ({ key, label, hint, type: "ticks", def: Object.freeze(def), options });
/** How many letters a word or sound may have, with examples. */
const LETTERS = [[2, "2 letters", "sh, ee, at"], [3, "3 letters", "cat, dog"], [4, "4 letters", "frog, moon"]];
const head = label => ({ type: "head", label });

export const SECTIONS = [
    { id: "game", title: "Game", items: [
        number("nightsToWin", "Nights to win", 7, 1, 20, 1, ""),
        yes("endless", "Never-ending game", false, "No win screen. Just keep playing."),
        number("dayLen", "Day length", 40, 10, 180, 5, "s"),
        number("nightLen", "Night length", 65, 10, 180, 5, "s"),
        number("firstDay", "Calm time at the start", 25, 5, 180, 5, "s"),
        yes("unlimitedLives", "Unlimited lives", false),
        number("lives", "Lives", 3, 1, 10, 1, "", "Used from the next game on."),
        times("drops", "Hearts and treats dropped", "", 5, 0),
    ] },
    { id: "words", title: "Words", items: [
        ticks("mixerWords", "Monster Mixer", [3], LETTERS, "What it says, to find the coin for. Tick one or more: they are mixed."),
        ticks("portalWords", "Potion Portal", [3], LETTERS, "What it says, to spell with the flying letters. Tick one or more."),
    ] },
    { id: "you", title: "Hero", items: [
        yes("autoFight", "Hero fights on his own", false, "Walk and build. He attacks whatever is close."),
        yes("oneButton", "One button to fight", false, "Space picks the sword or the bow and aims."),
        yes("safe", "Nothing can hurt you", false),
        yes("trapsHurt", "Lava, spikes and TNT hurt you", true),
        number("hearts", "Hearts", 10, 1, 20, 1, ""),
        times("speed", "Walking speed", "", 2.5, 0.5),
        times("swordPower", "Sword power", "", 5),
        times("bowPower", "Bow power", "", 5),
        times("attackSpeed", "Attack speed", "", 3, 0.5),
        times("heal", "Healing speed", "", 10, 0),
    ] },
    { id: "zombies", title: "Zombies", items: [
        yes("zombies", "Zombies", true),
        times("zCount", "How many"),
        number("zMax", "Most at the same time", 60, 1, 100, 1, ""),
        times("zSpeed", "Speed", "", 2.5),
        times("zPower", "How hard they hit you", "", 5, 0),
        times("zHealth", "Health", "", 5),
        times("zBreak", "How fast they break blocks", "", 5, 0),
        yes("zDay", "A few come by day", true),
        yes("zBurn", "Burn in the sun", true),
        head("Kinds"),
        yes("z_shambler", "Shambler", true, "slow"), yes("z_runner", "Runner", true, "fast"),
        yes("z_spitter", "Spitter", true, "spits from far away"), yes("z_brute", "Brute", true, "big and strong"),
    ] },
    { id: "creatures", title: "Creatures", items: [
        yes("creatures", "Wild creatures", true),
        times("cOften", "How often they come"),
        number("cMax", "Most at the same time", 8, 1, 20, 1, ""),
        pick("cHunt", "They attack", "random", [["random", "Anyone"], ["zombies", "Zombies"], ["you", "You"]]),
        times("cSpeed", "Speed", "", 2.5),
        times("cPower", "How hard they hit you", "", 5, 0),
        times("cHealth", "Health", "", 5),
        times("cStay", "How long they stay"),
        head("Kinds"),
        yes("c_raptor", "Raptors", true), yes("c_strider", "Strider", true, "long legs"),
        yes("c_spider", "Giant spider", true), yes("c_slender", "Slenderman", true, "night and fog"), yes("c_ghost", "Ghost", true, "night and fog"),
    ] },
    { id: "weather", title: "Weather", items: [
        yes("weather", "Weather", true),
        times("wOften", "How often it comes"),
        times("wLength", "How long it lasts"),
        times("wPower", "How strong it is", "Wind force, and how much it hurts you."),
        yes("wBreaks", "Weather breaks blocks", true),
        yes("snowSlows", "Snow slows everyone", true),
        head("Kinds"),
        yes("w_wind", "Wind", true), yes("w_snow", "Snow", true), yes("w_storm", "Thunderstorm", true),
        yes("w_tornado", "Tornado", true), yes("w_fog", "Fog", true), yes("w_meteors", "Meteors", true),
    ] },
    { id: "blocks", title: "Blocks", items: [
        times("bStrength", "Block strength", "", 10),
        times("turretPower", "Turret power", "", 5),
        times("turretRange", "Turret reach", "", 2.5, 0.5),
        times("tntPower", "TNT blast size", "", 2.5, 0.5),
        { type: "blocks", label: "Blocks in the panel", hint: "Click a block to hide or show it." },
    ] },
    { id: "screen", title: "Screen", items: [
        pick("device", "Device", "auto", [["auto", "Auto"], ["desktop", "Computer"], ["tablet", "iPad"], ["phone", "iPhone"]], "Auto finds it: a computer gets mouse and keys, an iPad or iPhone a stick and buttons to touch."),
        number("zoom", "Game scale", 80, 40, 200, 5, "%", "Smaller shows more of the world. Keys + and −, or a pinch on the touchpad, do the same."),
        number("uiSize", "Panel and text size", 100, 70, 150, 5, "%"),
        number("nightDark", "Night darkness", 100, 0, 120, 5, "%"),
        head("Camera tilt"),
        number("tilt", "Camera tilt", 10, 0, 60, 5, "°", "How far the camera leans back, on every screen. 0 looks straight down."),
        yes("view3d", "3D view when tilted", true, "Tilted, the world is real 3D. Off: the flat picture just leans back."),
        yes("showMap", "Small map", true),
        yes("showScore", "Score", true),
        yes("banners", "Messages on the screen", true),
        yes("marks", "Marks over creatures", true, "Who they are hunting."),
        yes("bars", "Health bars", true),
        yes("bits", "Flying bits", true),
        yes("shake", "Screen shake", true),
        yes("flashes", "Bright flashes", true),
        yes("sound", "Sound", true),
        number("volume", "Volume", 50, 0, 100, 5, "%"),
    ] },
];

const ITEMS = SECTIONS.flatMap(s => s.items).filter(i => i.key);
const BY_KEY = new Map(ITEMS.map(i => [i.key, i]));

/** The normal game. */
export const DEFAULTS = Object.freeze({ ...Object.fromEntries(ITEMS.map(i => [i.key, i.def])), hidden: Object.freeze([]) });

/**
 * What a fresh game starts with, before anyone changed a setting: the settings
 * chosen for the family's games (long days, short nights, unlimited lives, the
 * hero fighting on his own, no weather, a gentle tilt). "Normal" in the
 * presets is still DEFAULTS.
 */
export const START = Object.freeze({
    nightsToWin: 20, endless: true, dayLen: 180, nightLen: 10, firstDay: 180, unlimitedLives: true, lives: 3, drops: 1, mixerWords: Object.freeze([3]), portalWords: Object.freeze([3]),
    autoFight: true, oneButton: false, safe: false, trapsHurt: true, hearts: 10, speed: 1, swordPower: 1, bowPower: 1, attackSpeed: 1, heal: 1,
    zombies: true, zCount: 1, zMax: 60, zSpeed: 1, zPower: 1, zHealth: 1, zBreak: 1, zDay: true, zBurn: true,
    z_shambler: true, z_runner: true, z_spitter: true, z_brute: true,
    creatures: true, cOften: 1, cMax: 14, cHunt: "zombies", cSpeed: 1, cPower: 1, cHealth: 1, cStay: 1,
    c_raptor: true, c_strider: true, c_spider: true, c_slender: true, c_ghost: true,
    weather: false, wOften: 1, wLength: 1, wPower: 1, wBreaks: true, snowSlows: true,
    w_wind: true, w_snow: true, w_storm: true, w_tornado: true, w_fog: true, w_meteors: true,
    bStrength: 3.8, turretPower: 3.2, turretRange: 1.7, tntPower: 2.5,
    device: "auto", zoom: 68.66, uiSize: 95, nightDark: 30, tilt: 10, view3d: true,
    showMap: false, showScore: true, banners: true, marks: true, bars: true, bits: true, shake: true, flashes: true, sound: true, volume: 50,
});

/** Presets set the rules, how dark nights are, and whether the score shows. The rest of Screen stays, and so do the Words: how far a child reads is not how hard the game is. */
const RULE_KEYS = SECTIONS.filter(s => s.id !== "screen" && s.id !== "words").flatMap(s => s.items).filter(i => i.key).map(i => i.key).concat("nightDark", "showScore");

export const PRESETS = {
    kid: { name: "Little kid", set: {
        nightsToWin: 3, dayLen: 40, nightLen: 40, firstDay: 30, unlimitedLives: true, drops: 2,
        autoFight: true, oneButton: true, trapsHurt: false, heal: 4, swordPower: 1.5, bowPower: 1.5,
        zCount: 0.4, zMax: 10, zSpeed: 0.7, zPower: 0.3, zHealth: 0.6, zBreak: 0.4, zDay: false, z_spitter: false, z_brute: false, c_slender: false,
        cOften: 0.7, cMax: 3, cSpeed: 0.8, cPower: 0.3, cHealth: 0.6, wOften: 0.8, wPower: 0.4, wBreaks: false, nightDark: 60, showScore: false,
    } },
    easy: { name: "Easy", set: {
        nightsToWin: 5, nightLen: 50, firstDay: 30, lives: 5, drops: 1.5, oneButton: true, heal: 2,
        zCount: 0.6, zSpeed: 0.85, zPower: 0.6, zHealth: 0.8, zBreak: 0.6, cOften: 0.8, cPower: 0.6, wPower: 0.6, nightDark: 80,
    } },
    normal: { name: "Normal", set: {} },
    hard: { name: "Hard", set: {
        nightsToWin: 10, nightLen: 80, dayLen: 30, firstDay: 15, drops: 0.6, heal: 0.5,
        zCount: 1.5, zMax: 90, zSpeed: 1.15, zPower: 1.5, zHealth: 1.3, zBreak: 1.5, cOften: 1.5, cPower: 1.4, wOften: 1.3, wPower: 1.3,
    } },
};

const presetValue = (name, key) => PRESETS[name].set[key] ?? DEFAULTS[key];

/** Change `s` in place, so a running game follows at once. */
export function applyPreset(s, name) {
    for (const k of RULE_KEYS) s[k] = presetValue(name, k);
    return s;
}

/** Name of the preset that matches these settings, or null. */
export const matchPreset = s => Object.keys(PRESETS).find(n => RULE_KEYS.every(k => s[k] === presetValue(n, k))) ?? null;

/** One value made safe: right type, inside its limits. */
export function cleanValue(key, v) {
    const i = BY_KEY.get(key);
    if (i.type === "toggle") return typeof v === "boolean" ? v : i.def;
    if (i.type === "ticks") { const on = Array.isArray(v) ? i.options.map(([o]) => o).filter(o => v.includes(o)) : []; return on.length ? on : [...i.def]; }
    if (i.type === "choice") return i.options.some(([o]) => o === v) ? v : i.def;
    if (typeof v !== "number" || !Number.isFinite(v)) return i.def;
    return Math.round(Math.max(i.min, Math.min(i.max, v)) * 100) / 100;
}

/** Full settings from saved data that may be old, partial or damaged. */
export function cleanSettings(raw) {
    const s = { ...DEFAULTS, ...START, hidden: [] };
    if (raw && typeof raw === "object") for (const k of BY_KEY.keys()) if (k in raw) s[k] = cleanValue(k, raw[k]);
    // Saved before the Words page: the Mixer had a switch for two-letter sounds and one for four-letter words.
    if (raw && typeof raw === "object" && !("mixerWords" in raw)) s.mixerWords = [...(raw.twoLetterSounds === true ? [2] : []), 3, ...(raw.fourLetterWords === true ? [4] : [])];
    const ids = (v, def) => Array.isArray(v) ? [...new Set(v)].filter(i => PALETTE.includes(i)) : [...def];
    s.hidden = ids(raw?.hidden, []);
    if (s.hidden.length >= PALETTE.length) s.hidden = []; // something must be left to build with
    return s;
}
