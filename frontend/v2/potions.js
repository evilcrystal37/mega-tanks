/**
 * potions.js — the potion recipes that bring a mixed monster back.
 *
 * A recipe is 3 to 5 ingredients in a fixed order. Each ingredient is a key:
 * "b:9" (a block), "c:cow" (a creature), "z:brute" (a zombie) or "m:..." (a
 * mixed monster from the book, see monsterKey). Good and bad ones of a sort
 * are the same ingredient.
 *
 * Two rules hold for all recipes, on every computer, with no list to ask:
 *
 * 1. None is the start of another (never both ABC and ABCD). The first
 *    ingredient belongs to one KIND of recipe, and the kind fixes the length.
 * 2. No two monsters made in the Mixer share one. Such a monster has a number
 *    (its `dna`) that says which two parts went in, whether it is evil, and
 *    which of their many children it is. The whole monster grows from that
 *    number, and the recipe is the same number, scrambled and written with
 *    ingredients for digits. So a recipe can be read back to one monster only.
 *
 * Monsters from before potions, or made of something that is no ingredient,
 * have no dna. Theirs comes from a hash of the monster, in kinds of their own;
 * should two in one book ever get the same one, the later tries again.
 *
 * A page keeps its recipe, so it never changes. The list of ingredients must
 * not change either: a new block may not be added, or the numbers would be
 * written differently.
 */
import { B, BLOCKS } from "./blocks.js";
import { SOUNDS } from "./phonics.js";
import { UNITS } from "./units.js";
import { makeRng } from "./world.js";

const words = text => text.trim().split(/\s+/);
const LISTED = [
    ...words(`1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46
        47 48 49 50 51 52 53 54 55 56 57 58 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 81`).map(id => `b:${id}`),
    ...words("shambler runner spitter brute").map(type => `z:${type}`),
    ...words(`knight archer raptor strider spider ghost herobrine rake bunny verity stalker boiled obsessed knocker angel script error eyes jacky
        frost hound slenderman falsity leviathan kraken ignis monstrosity tremorzilla warden sirenhead wither dragon piranha orca whale bird
        eagle dog cat cow pig sheep chicken horse`).map(type => `c:${type}`),
];
/** Every ingredient, shuffled once and for all, so that each kind of recipe starts with a mix of things. */
export const INGREDIENTS = (() => {
    const list = [...LISTED], rand = makeRng(20270101);
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return Object.freeze(list);
})();
const N = INGREDIENTS.length, INDEX = new Map(INGREDIENTS.map((k, i) => [k, i]));

/**
 * The kinds of recipe. `starts`: how many ingredients can be its first one.
 * `size`: how many it has. `odds`: how often a new monster gets this kind.
 * `monster`: its last ingredient is another mixed monster from the book; only
 * super legendary monsters have those. Odds 0: for monsters without dna.
 */
const KINDS = {};
{
    let from = 0;
    for (const [id, starts, size, odds, monster] of [["three", 38, 3, 0.25], ["four", 33, 4, 0.36], ["five", 34, 5, 0.34], ["super", 8, 5, 0.05, true], ["oldThree", 3, 3, 0], ["oldFour", 3, 4, 0], ["oldFive", 2, 5, 0], ["oldSuper", 4, 5, 0, true]]) {
        const digits = monster ? size - 1 : size; // the monster at the end says nothing about whose recipe it is
        KINDS[id] = { id, from, starts, digits, odds, monster: !!monster, high: starts * N ** (digits - 3), low: N * N };
        from += starts;
    }
    if (from !== N) throw new Error(`${from} first ingredients for ${N}`);
}
/** One in so many monsters without dna is super legendary. */
const OLD_SUPER = 20;

/** A 53-bit hash of a text (cyrb53). */
function hash(text, seed = 0) {
    let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) { const ch = text.charCodeAt(i); a = Math.imul(a ^ ch, 2654435761); b = Math.imul(b ^ ch, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return 4294967296 * (2097151 & b) + (a >>> 0);
}

/**
 * Number `n` (0 up to the kind's high × low) as ingredients. Each number gives
 * its own ones: every round adds to one half something worked out from the
 * other half, and that can always be taken away again.
 */
function write(kind, n) {
    let high = Math.floor(n / kind.low), low = n % kind.low;
    for (let round = 0; round < 4; round++) {
        high = (high + hash(`${kind.id}${round}h${low}`) % kind.high) % kind.high;
        low = (low + hash(`${kind.id}${round}l${high}`) % kind.low) % kind.low;
    }
    const out = [INGREDIENTS[low % N], INGREDIENTS[Math.floor(low / N)]];
    for (let i = 3; i < kind.digits; i++) { out.push(INGREDIENTS[high % N]); high = Math.floor(high / N); }
    out.push(INGREDIENTS[kind.from + high]);
    return out.reverse();
}

/** What a thing is as an ingredient, or null for what never is one (a legend, a treasure, the machines). */
export function ingredientKey(e) {
    if (e.type === "mutant") return e.look ? monsterKey(e) : null;
    const key = e.kind === "block" ? `b:${e.type}` : e.kind === "zombie" ? `z:${e.type}` : `c:${e.type === "slender" ? "slenderman" : e.type}`;
    return INDEX.has(key) ? key : null;
}
/** What to draw and say for a plain ingredient: { kind, type, team, name }. */
export function ingredientInfo(key) {
    const [kind, type] = key.split(":");
    if (kind === "b") return { kind: "block", type: Number(type), team: "good", name: BLOCKS[type].name };
    const u = UNITS.find(u => u.type === type && u.kind === (kind === "z" ? "zombie" : "creature"));
    return { kind: u.kind, type, team: u.team, name: u.name };
}

/** Which mixed monster this is: the same for the monster, its page in the book, and its copy from a potion. */
export const monsterKey = m => `m:${m.name}~${m.look.seed}~${m.size}`;

const partKey = p => `${p.kind === "block" ? "b" : p.kind === "zombie" ? "z" : "c"}:${p.type}`;
/** The number of a new monster made of two parts: { kind, n }, or null when a part is no ingredient. */
export function makeDna(parts, evil, rng) {
    const at = parts.map(p => INDEX.get(partKey(p)));
    if (at.length !== 2 || at.includes(undefined)) return null;
    let r = rng(), kind = KINDS.five;
    for (const k of Object.values(KINDS)) if (k.odds && (r -= k.odds) < 0) { kind = k; break; }
    const brood = Math.floor(kind.high * kind.low / (2 * N * N)); // how many children these two can have, of this kind
    return { kind: kind.id, n: ((Math.floor(rng() * brood) * 2 + Number(evil)) * N + at[0]) * N + at[1] };
}
/** The random numbers a monster grows from. */
export const dnaRng = dna => makeRng(hash(`${dna.kind}:${dna.n}`) % 2 ** 32);
const goodDna = d => !!d && Object.hasOwn(KINDS, d.kind) && Number.isSafeInteger(d.n) && d.n >= 0 && d.n < KINDS[d.kind].high * KINDS[d.kind].low;

/** Is this mixed monster a super legendary one? About 1 in 20 is. */
export const isSuper = m => goodDna(m.dna) ? KINDS[m.dna.kind].monster : hash(monsterKey(m)) % OLD_SUPER === 0;

/** The kind of recipe a monster without dna gets: a third of them each length. */
const oldKind = m => KINDS[isSuper(m) ? "oldSuper" : ["oldThree", "oldFour", "oldFive"][hash(monsterKey(m), 5) % 3]];

/** Is one of these recipes the start of the other, or the same? */
export const clash = (a, b) => a.slice(0, b.length).every((k, i) => k === b[i]);

/**
 * The recipe for a mixed monster's page. `known` are all pages that have one
 * already. A super legendary one needs a monster from `earlier`, the pages that
 * are older than it (never another super legendary one); if there is none,
 * something plain.
 */
function recipeFor(page, known, earlier) {
    const key = monsterKey(page), sure = goodDna(page.dna), plain = earlier.filter(p => p.type === "mutant" && !isSuper(p)).map(monsterKey);
    for (let turn = 0; ; turn++) {
        const kind = sure && !turn ? KINDS[page.dna.kind] : oldKind(page);
        const recipe = write(kind, sure && !turn ? page.dna.n : hash(key, turn) % (kind.high * kind.low));
        if (kind.monster) recipe.push(plain.length ? plain[hash(key, 77) % plain.length] : INGREDIENTS[hash(key, 77) % N]);
        // The ones before the monster must already be different, so the monster at the end is never what tells two apart.
        const core = kind.monster ? recipe.slice(0, -1) : recipe;
        if (!known.some(p => clash(p.recipe, core))) return recipe;
    }
}

/** Can this page's saved recipe be used? It must be of the kind its monster gets: at first all the old monsters had five ingredients, and those are made again. */
export function goodRecipe(page) {
    const r = page.recipe;
    if (!Array.isArray(r) || !r.every(k => INDEX.has(k) || (typeof k === "string" && k.startsWith("m:")))) return false;
    const at = INDEX.get(r[0]), fits = k => at >= k.from && at < k.from + k.starts && r.length === k.digits + Number(k.monster);
    return fits(oldKind(page)) || (goodDna(page.dna) && fits(KINDS[page.dna.kind]));
}

/** Give every mixed monster's page a recipe, oldest first. `retired` are pages taken out of the book: their recipes stay theirs.
 * Returns the same list if all had one. */
export function withRecipes(pages, retired = []) {
    if (!pages.some(p => p.type === "mutant" && !p.recipe)) return pages;
    const known = [...retired, ...pages].filter(p => p.recipe);
    return pages.map((p, i) => {
        if (p.type !== "mutant" || p.recipe) return p;
        const made = { ...p, recipe: recipeFor(p, known, pages.slice(0, i)) }; // from older pages only, so no two monsters ever need each other
        known.push(made);
        return made;
    });
}

/** The ingredients so far: the page they make, "part" when a recipe goes on from here, or null when none does. */
export function matchRecipe(keys, pages) {
    const fit = pages.filter(p => p.recipe && p.recipe.length >= keys.length && keys.every((k, i) => k === p.recipe[i]));
    return fit.find(p => p.recipe.length === keys.length) ?? (fit.length ? "part" : null);
}

/** Letters that would make another way to write the same sound: they are never mixed in with that word's. */
const SOUNDS_LIKE = { bee: "a", sun: "o", toe: "w", ball: "w", rain: "e", her: "iu", bird: "eu", fur: "ei", six: "c", oa: "we", aw: "ru", or: "ea", ie: "yg", qu: "ckw", wh: "u" };
/**
 * The letters that fly about for a spell: the word's own and random others, 7 or
 * 8 in all, shuffled. The others are all different and none is in the word; no
 * K with a C or the other way round.
 */
export function spellLetters(word, rng) {
    const like = SOUNDS.find(s => s.letters === word)?.like; // "ai" sounds like "ay": no Y flies with it
    const not = word + (SOUNDS_LIKE[word] ?? "") + (like ? like + SOUNDS.filter(s => s.like === like).map(s => s.letters).join("") : "") + (/[ck]/.test(word) ? "ck" : ""), pool = [..."abcdefghijklmnoprstuvwyz"].filter(ch => !not.includes(ch)), out = [...word];
    for (const total = rng() < 0.5 ? 7 : 8; out.length < total;) out.push(...pool.splice(Math.floor(rng() * pool.length), 1));
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
}
