/**
 * store.js — V2 data kept in this browser: worlds, best score, settings, the Monster Book.
 * V2 only ever reads V1 maps; it never writes to them.
 */
import { cleanSettings } from "./settings.js";
import { deserialize, serialize, worldFromV1 } from "./world.js";

const KEY = "mega_zombies_v2";
let best = null;

function read() {
    try {
        const d = JSON.parse(localStorage.getItem(KEY) ?? "{}");
        return d && typeof d === "object" ? d : {};
    } catch { return {}; }
}

function write(change) {
    try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change })); return true; } catch { return false; }
}

export const Store = {
    loadSettings() { const d = read(); return cleanSettings(d.settings ?? (d.muted ? { sound: false } : null)); },
    saveSettings(s) { return write({ settings: s }); },

    get best() { return best ??= Number(read().best) || 0; }, // asked for several times a second: not read from storage each time
    /** Returns true when this is a new best score. */
    submitScore(score) { if (score <= Store.best) return false; best = score; write({ best: score }); return true; },


    /** Which words the mixer dealt already (phonics.js WordDeck). */
    wordDeck() { return read().deck ?? null; },
    saveWordDeck(deck) { return write({ deck }); },

    /** The Monster Book's pages (see bookPages.js). */
    book() { const b = read().book; return Array.isArray(b) ? b : []; },
    saveBook(pages) { return write({ book: pages }); },
    /** The page the book was left on, or null. */
    bookAt() { const n = read().bookAt; return Number.isInteger(n) ? n : null; },
    saveBookAt(index) { return write({ bookAt: index }); },
    /** Pages taken out of the book: those monsters were seen, so their potions still work. */
    retired() { const b = read().retired; return Array.isArray(b) ? b : []; },
    saveRetired(pages) { return write({ retired: pages }); },
    /** Which words the potion portal dealt already. */
    spellDeck() { return read().spells ?? null; },
    saveSpellDeck(deck) { return write({ spells: deck }); },

    worldNames() { return Object.keys(read().worlds ?? {}).sort(); },
    saveWorld(name, world) { return write({ worlds: { ...read().worlds, [name]: serialize(world) } }); },
    loadWorld(name) { return deserialize(read().worlds?.[name]); },
    deleteWorld(name) { const worlds = { ...read().worlds }; delete worlds[name]; write({ worlds }); },

    /** The world on the building screen, kept between visits. */
    saveDraft(name, world) { write({ draft: { name, data: serialize(world) } }); },
    loadDraft() {
        const d = read().draft;
        if (!d) return null;
        try { return { name: String(d.name ?? ""), world: deserialize(d.data) }; } catch { return null; }
    },
};

async function getJson(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`The server answered ${r.status}.`);
    return r.json();
}

export const V1Maps = {
    async names() { return (await getJson("/api/maps")).maps.map(m => typeof m === "string" ? m : m.name).filter(n => n !== "custom_tiles"); },
    async load(name) {
        const [map, tiles] = await Promise.all([
            getJson(`/api/maps/${encodeURIComponent(name)}`),
            getJson("/api/tiles").then(d => Array.isArray(d) ? d : d.tiles ?? []).catch(() => []),
        ]);
        return worldFromV1(map.grid, tiles);
    },
};
