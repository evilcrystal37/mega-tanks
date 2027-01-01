/**
 * bookPages.js — the Monster Book's pages as plain data, with no drawing, so
 * they can be saved in the browser and tested.
 *
 * Only monsters made in the Mixer and legends go in the book, and only when
 * the player drags one onto the book. A page keeps just what is needed to
 * draw the monster again: its look (with the random seed it was made from),
 * its parts, its size and its name. A mixed monster's page also has the recipe
 * of the potion that brings it back (potions.js).
 */
import { goodRecipe, monsterKey } from "./potions.js";

export const MAX_PAGES = 300;

/** Can this creature go in the book? Mixed monsters and legends only. */
export const canSave = e => !!e && ((e.type === "mutant" && !!e.look?.plan) || (e.type === "legend" && !!e.legend));

const copy = v => (v == null ? null : JSON.parse(JSON.stringify(v)));

/** A page for this creature. */
export function pageOf(e, now = Date.now()) {
    return {
        type: e.type,
        name: String(e.name ?? "Monster"),
        team: e.team === "bad" ? "bad" : "good",
        look: e.type === "mutant" ? copy(e.look) : null,
        parts: e.type === "mutant" ? copy(e.parts ?? []) : null,
        size: Number(e.size) || 1,
        dna: e.type === "mutant" ? copy(e.dna) : null,
        legend: e.type === "legend" ? e.legend : null,
        weapon: e.weaponName ? String(e.weaponName) : null,
        savedAt: now,
    };
}

/** Is this the same monster as on that page? */
export function samePage(a, b) {
    if (!a || !b || a.type !== b.type || a.name !== b.name) return false;
    return a.type === "legend" ? a.legend === b.legend : a.look?.seed === b.look?.seed && a.size === b.size;
}

/**
 * Add a page. Returns the new list, where the page is, and whether it was new
 * (the same monster saved again just shows its page).
 */
export function addPage(pages, page) {
    const at = pages.findIndex(p => samePage(p, page));
    if (at >= 0) return { pages, index: at, added: false };
    if (pages.length >= MAX_PAGES) return { pages, index: pages.length - 1, added: false, full: true };
    const next = [...pages, page];
    return { pages: next, index: next.length - 1, added: true };
}

/** Pages read back from storage: anything broken is dropped. */
export function cleanPages(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(p => p && typeof p === "object" && typeof p.name === "string"
        && ((p.type === "mutant" && p.look && typeof p.look === "object" && p.look.plan) || (p.type === "legend" && typeof p.legend === "string")))
        .map(p => p.type === "mutant" && !goodRecipe(p.recipe) ? { ...p, recipe: null } : p)
        .slice(0, MAX_PAGES);
}

/** The name of the first other monster whose potion needs the one on page `index`, or null. */
export function neededBy(pages, index) {
    const p = pages[index];
    if (p?.type !== "mutant") return null;
    const key = monsterKey(p);
    return pages.find(q => q !== p && q.recipe?.includes(key))?.name ?? null;
}
