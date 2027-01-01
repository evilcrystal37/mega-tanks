/** Potion recipes and the Potion Portal. Run from the project root: node --test tests/v2/potions.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { AIR, B, BLOCKS, PALETTE } from "../../frontend/v2/blocks.js";
import { World, W, H, makeRng } from "../../frontend/v2/world.js";
import { Game, SPELL_WAIT, mutantStats } from "../../frontend/v2/engine.js";
import { DEFAULTS } from "../../frontend/v2/settings.js";
import { soundPool } from "../../frontend/v2/phonics.js";
import { UNITS } from "../../frontend/v2/units.js";
import { spawnCreature } from "../../frontend/v2/creatures.js";
import { addPage, cleanPages, neededBy, pageOf } from "../../frontend/v2/bookPages.js";
import { INGREDIENTS, clash, ingredientInfo, ingredientKey, isSuper, makeDna, matchRecipe, monsterKey, spellLetters, withRecipes } from "../../frontend/v2/potions.js";

const DT = 1 / 60, COW = { kind: "creature", type: "cow" }, TNT = { kind: "block", type: B.TNT };
const run = (g, s) => { for (let i = 0; i < Math.round(s / DT); i++) { g.player.hp = 20; g.step(DT); } };
const core = p => isSuper(p) ? p.recipe.slice(0, -1) : p.recipe;
const fake = (i, dna = null) => ({ type: "mutant", name: `M${i}`, team: "good", size: 1, look: { seed: i, plan: "blob" }, dna });
const anyPart = rng => { const { kind, type } = ingredientInfo(INGREDIENTS[Math.floor(rng() * INGREDIENTS.length)]); return { kind, type }; };
const children = (n, rng) => Array.from({ length: n }, (_, i) => fake(i, makeDna([anyPart(rng), anyPart(rng)], rng() < 0.35, rng)));

/** An empty world with a portal at (30, 20), and a book of these pages. */
function kitchen(pages = [], seed = 7) {
    const world = new World();
    world.set(30, 20, B.POTION);
    const box = { pages }, g = new Game(world, { seed, settings: { ...DEFAULTS }, brews: () => box.pages });
    g.player.x = 20.5; g.player.y = 20.5;
    g.spawnT = g.creatureT = g.weatherT = g.phaseT = 1e9;
    return { g, box, p: g.potion };
}
/** Mix a monster in a real mixer, and its page. */
function mixed(seed, a = COW, b = TNT) {
    const world = new World();
    world.set(30, 20, B.MIXER);
    const g = new Game(world, { seed, settings: { ...DEFAULTS } });
    g.mixer.slots = [a, b].map(p => ({ ...p, team: "good" }));
    const c = g.spawnMutant();
    return { c, page: pageOf(c, 1) };
}
const add = (g, key) => {
    const { x, y } = g.potion;
    if (key.startsWith("b:")) return g.feedPotionBlock(Number(key.slice(2)), x, y - 1, { x: 5, y: 5 });
    const d = ingredientInfo(key);
    const e = d.kind === "zombie" ? g.spawnZombie(d.type, { x: 10, y: 10 }) : spawnCreature(g, d.type, { x: 10, y: 10 }, { team: d.team })[0];
    g.grab(e);
    return g.feedPotion(e, x, y - 1);
};

test("everything on the panel but the hero and the tools is an ingredient, and nothing else", () => {
    const all = new Set([...PALETTE.map(id => `b:${id}`), ...UNITS.filter(u => u.kind).map(u => `${u.kind === "zombie" ? "z" : "c"}:${u.type}`)]);
    assert.deepEqual([...INGREDIENTS].sort(), [...all].sort());
    for (const k of INGREDIENTS) assert.ok(ingredientInfo(k).name, k);
    for (const e of [{ kind: "block", type: B.MIXER }, { kind: "block", type: B.POTION }, { kind: "creature", type: "legend" }, { kind: "creature", type: "hero" }, { kind: "treasure", type: "ruby" }]) assert.equal(ingredientKey(e), null);
});

test("no recipe is the same as another or the start of one: every monster of the shortest kind, and 60,000 others", () => {
    const rng = makeRng(1), seen = new Map();
    const check = p => {
        const r = core(p), id = `${p.dna.kind}:${p.dna.n}`;
        for (let n = 1; n <= r.length; n++) {
            const at = r.slice(0, n).join(), was = seen.get(at);
            assert.ok(!was || (was.end ? was.id === id : n < r.length), `${at} is taken`);
            if (!was) seen.set(at, { end: n === r.length, id });
        }
    };
    const recipeOf = dna => withRecipes([{ ...fake(0), dna }])[0];
    for (let n = 0; n < 38 * 125 * 125; n += 1) check(recipeOf({ kind: "three", n })); // all there are
    for (let i = 0; i < 60000; i++) {
        check(recipeOf(makeDna([anyPart(rng), anyPart(rng)], rng() < 0.5, rng)));
    }
});

test("recipes have 3 to 5 ingredients; about 1 in 20 needs another mixed monster, and only super legendary ones do", () => {
    const pages = withRecipes(children(3000, makeRng(3)));
    const many = {};
    pages.forEach((p, i) => {
        many[p.recipe.length] = (many[p.recipe.length] ?? 0) + 1;
        const m = p.recipe.filter(k => k.startsWith("m:"));
        if (!isSuper(p)) { assert.equal(m.length, 0); return; }
        many.super = (many.super ?? 0) + 1;
        if (!m.length) return; // none was known yet
        const need = pages.findIndex(q => monsterKey(q) === m[0]);
        assert.ok(need >= 0 && need < i, "a monster that was in the book before it, so no two need each other");
        assert.ok(!isSuper(pages[need]), "which can be brewed with plain things");
    });
    assert.deepEqual(Object.keys(many).sort(), ["3", "4", "5", "super"]);
    assert.ok(many.super > 100 && many.super < 200, `${many.super} of 3000`);
    assert.ok(many[3] > 500 && many[4] > 800 && many[5] > 800);
});

test("a recipe is the same on every computer, and stays the same as the book grows", () => {
    const pages = children(40, makeRng(5));
    const mine = withRecipes(pages), yours = withRecipes([...pages].reverse()).reverse();
    mine.forEach((p, i) => assert.deepEqual(core(p), core(yours[i])));
    const more = withRecipes([...mine, fake(999, makeDna([COW, TNT], false, makeRng(77)))]);
    assert.deepEqual(more.slice(0, 40), mine);
});

test("monsters from before potions get a recipe too, all different, and broken ones are made again", () => {
    const old = Array.from({ length: 300 }, (_, i) => fake(i)), pages = withRecipes(old);
    for (const n of [3, 4, 5]) assert.ok(pages.filter(p => p.recipe.length === n).length > 70, `many of ${n}`);
    // The first version gave them all five ingredients: those are made again, the right ones stay.
    const five = pages.findIndex(p => p.recipe.length === 3);
    assert.equal(cleanPages([{ ...pages[five], recipe: [...pages[five].recipe, "b:1", "b:2"] }])[0].recipe, null);
    assert.deepEqual(cleanPages(pages), pages);
    const fresh = withRecipes(children(300, makeRng(8)));
    assert.deepEqual(cleanPages(fresh), fresh);
    for (let i = 0; i < 300; i++) for (let j = i + 1; j < 300; j++) assert.ok(!clash(pages[i].recipe, pages[j].recipe) && !clash(pages[j].recipe, pages[i].recipe));
    assert.equal(cleanPages([{ ...pages[0], recipe: ["b:9", "junk", "b:3"] }])[0].recipe, null);
    assert.deepEqual(cleanPages(JSON.parse(JSON.stringify(pages)))[7].recipe, pages[7].recipe, "kept when saved");
});

test("a page another potion needs is known", () => {
    const pages = withRecipes(children(400, makeRng(3))), i = pages.findIndex(p => p.recipe.at(-1).startsWith("m:"));
    assert.equal(neededBy(pages, pages.findIndex(p => monsterKey(p) === pages[i].recipe.at(-1))) !== null, true);
    assert.equal(neededBy(pages, i), null);
});

test("the right ingredients and the right spell bring back the very same monster, and the portal starts over", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const { c, page } = mixed(seed), { g, p } = kitchen(withRecipes([page]), seed), recipe = withRecipes([page])[0].recipe;
        for (const [i, k] of recipe.entries()) {
            assert.equal(p.word, null, "not yet");
            assert.equal(add(g, k), "in", k);
            assert.equal(p.slots.length, i + 1);
        }
        assert.match(p.word, /^[a-z]{3,4}$/, "it says a word of three or four letters");
        assert.ok(!g.castSpell("zzz") && !g.castSpell("") && p.word, "a wrong word does nothing");
        assert.ok(g.castSpell(p.word));
        g.creatures = g.creatures.filter(e => !e.gone);
        run(g, 2);
        const back = g.creatures.find(e => e.type === "mutant");
        assert.ok(back, "out it comes");
        for (const k of ["name", "team", "size", "look", "maxHp", "dmg", "mSpeed", "flies", "weapon", "weaponName", "dna", "rare", "giant"]) assert.deepEqual(back[k], c[k], `seed ${seed}: ${k}`);
        assert.equal(monsterKey(back), monsterKey(c));
        assert.ok(!addPage([page], pageOf(back)).added, "the book knows it already");
        assert.deepEqual([p.slots, p.keys, p.page, p.word], [[], [], null, null]);
    }
});

test("only recipes from the book work: what does not come next is not taken", () => {
    const [page] = withRecipes([mixed(2).page]), { g, box, p } = kitchen([]);
    assert.equal(add(g, page.recipe[0]), "no", "the monster was never seen");
    assert.ok(g.fx.some(f => f.t === "potion-no" && !f.known));
    box.pages = [page];
    const wrong = INGREDIENTS.find(k => !page.recipe.includes(k));
    assert.equal(add(g, wrong), "no");
    assert.equal(add(g, page.recipe[1]), page.recipe[1] === page.recipe[0] ? "in" : "no", "out of order");
    assert.equal(p.slots.length, 0);
    assert.equal(add(g, page.recipe[0]), "in");
    assert.equal(add(g, wrong), "no");
    assert.equal(p.slots.length, 1, "the ones before stay");
    g.unstir();
    assert.equal(p.slots.length, 0, "a click takes the last one back out");
    assert.equal(g.feedPotionBlock(B.MIXER, p.x, p.y, { x: 1, y: 1 }), false);
});

test("a rejected creature is put down again, and a rejected block stays with the hand", () => {
    const { g } = kitchen([]), [cow] = spawnCreature(g, "cow", { x: 25, y: 20 }, { team: "good" });
    g.grab(cow); g.holdAt(cow, g.potion.x, g.potion.y);
    assert.equal(g.drop(cow, cow.x, cow.y), "potion");
    assert.ok(!cow.held && !cow.gone && g.creatures.includes(cow));
    assert.deepEqual([cow.x, cow.y], [25, 20], "back where it was");
});

test("when nobody writes for 15 seconds it throws everything out; writing keeps it waiting", () => {
    const pages = withRecipes(Array.from({ length: 30 }, (_, i) => mixed(i + 1).page)), page = pages.find(p => p.recipe.every(k => k.startsWith("b:"))) ?? pages[0];
    const { g, p } = kitchen(pages);
    page.recipe.forEach(k => assert.equal(add(g, k), "in"));
    run(g, SPELL_WAIT - 1); assert.ok(p.word);
    g.keepWarm();
    run(g, SPELL_WAIT - 1); assert.ok(p.word, "someone was writing");
    run(g, 1.1);
    assert.equal(p.word, null);
    assert.equal(p.slots.length, 0);
    assert.ok(g.fx.some(f => f.t === "potion-cold"));
    run(g, 1);
    assert.equal(g.creatures.filter(e => e.type === "mutant").length, 0);
    for (const k of page.recipe.filter(k => k.startsWith("b:"))) assert.ok(g.world.cells.includes(Number(k.slice(2))), `${k} lies on the ground again`);
});

test("a super legendary one takes the monster from the book as its last ingredient", () => {
    const pages = [mixed(1).page];
    for (let s = 2; pages.length < 200; s++) pages.push(mixed(s).page);
    const book = withRecipes(pages), page = book.find(p => p.recipe.at(-1).startsWith("m:"));
    assert.ok(page);
    const { g, p } = kitchen(book);
    page.recipe.slice(0, -1).forEach(k => assert.equal(add(g, k), "in"));
    const bring = q => { const e = g.revive(q, p); g.grab(e); return [e, g.feedPotion(e, p.x, p.y - 1)]; };
    const need = book.find(q => monsterKey(q) === page.recipe.at(-1));
    assert.equal(bring(book.find(q => q !== need && !isSuper(q)))[1], "no", "another monster will not do");
    const [e, got] = bring(need);
    assert.equal(got, "in");
    assert.ok(e.gone && p.word);
    assert.equal(p.page, page);
});

test("one portal fits on a map; the hand carries it with what is inside; broken, it gives everything back", () => {
    const pages = withRecipes(Array.from({ length: 30 }, (_, i) => mixed(i + 1).page)), page = pages.find(p => p.recipe[0].startsWith("b:"));
    const { g, p } = kitchen(pages);
    add(g, page.recipe[0]);
    g.liftBlock(30, 20); run(g, 0.1);
    assert.ok(g.putBlock(33, 22, B.POTION));
    assert.equal(g.potion, p); assert.deepEqual([p.x, p.y, p.slots.length], [33.5, 22.5, 1]);
    assert.ok(g.moveTool(35, 22, B.POTION));
    assert.equal(g.world.cells.filter(id => id === B.POTION).length, 1);
    assert.equal(g.potion.slots.length, 1);
    g.world.set(35, 22, AIR); run(g, 0.1);
    assert.equal(g.potion, null);
    assert.ok(g.world.cells.includes(Number(page.recipe[0].slice(2))));
    const b = new Game(new World(), { mode: "build", settings: { ...DEFAULTS } });
    b.place(5, 5, B.POTION); b.place(9, 9, B.POTION);
    assert.equal(b.world.cells.filter(id => id === B.POTION).length, 1);
    assert.ok(!BLOCKS[B.POTION].group, "a tool, on no page");
});

test("the mixer and the portal side by side: the nearer one gets what is dropped", () => {
    const [page] = withRecipes([mixed(2).page]), { g, p } = kitchen([page]);
    g.putBlock(32, 20, B.MIXER);
    const between = x => [g.canBrew(x, p.y), g.canFeed(x, p.y)];
    assert.equal(between(p.x + 0.3)[0], true);
    assert.deepEqual(between(p.x + 1.7), [false, true]);
});

test("the portal asks only for what is ticked for it", () => {
    const [page] = withRecipes([mixed(2).page]);
    for (const portalWords of [[2], [3], [4], [2, 4], [2, 3, 4]]) {
        const { g, p } = kitchen([page]), said = new Set();
        g.cfg.portalWords = portalWords; g.cfg.mixerWords = [3];
        for (let i = 0; i < 40; i++) { p.word = null; p.slots = []; p.keys = []; page.recipe.forEach(k => add(g, k)); said.add(p.word.length); }
        assert.deepEqual([...said].sort(), portalWords);
    }
});

test("7 or 8 letters fly for a spell: the word's own, and others that are not in it", () => {
    const rng = makeRng(4), sizes = new Set();
    for (const word of soundPool([2, 3, 4])) for (let i = 0; i < 20; i++) {
        const left = spellLetters(word, rng);
        sizes.add(left.length);
        for (const ch of word) { const at = left.indexOf(ch); assert.ok(at >= 0, word); left.splice(at, 1); }
        assert.ok(left.every(ch => /^[a-z]$/.test(ch) && !word.includes(ch)) && new Set(left).size === left.length, `${word}: ${left}`);
    }
    assert.deepEqual([...sizes].sort(), [7, 8]);
    assert.equal(matchRecipe(["b:1"], [{ recipe: ["b:1", "b:2", "b:3"] }]), "part");
    assert.ok(mutantStats([COW, TNT], makeRng(1)).look.plan);
});
