/**
 * genes.js — what each thing that goes into the Monster Mixer passes on.
 *
 * Every creature, zombie and block has the body shapes it leans to and a list
 * of signature features, the most telling first: a cow gives spots, cow horns,
 * a pink muzzle and a tufted tail; a spider eight legs, many eyes and fangs; a
 * fridge a box body with a door. A mixed monster takes its body mostly from its
 * first part and at least two features from every part, so you can always tell
 * what went in. No drawing here (mutantArt.js draws the features).
 *
 * A feature is "slot:value". Slots: pattern (on the body), ears, horns, nose,
 * jaw, eyes, head (on top of the head), back, tail, feet, held (in its hand),
 * aura (round it), belly (on its front), box (what object its body is).
 */
import { BLOCKS } from "./blocks.js";

/** Body shapes. "box" is an object come to life; "golem" a walking pile of blocks. */
export const PLANS = ["blob", "beast", "biped", "crawler", "serpent", "floater", "winged", "stalker", "fish", "shell", "hopper", "centipede", "golem", "box"];

const g = (plans, traits) => ({ plans, traits: traits.split(" ") });

/** Creatures and zombies, by type. */
export const CREATURE_GENES = {
    // Animals
    cow: g({ beast: 6, blob: 1 }, "pattern:spots horns:cow nose:muzzle tail:tuft feet:hooves belly:bell ears:cow"),
    pig: g({ beast: 4, blob: 3 }, "nose:pigSnout tail:curly ears:pig pattern:mud feet:hooves"),
    sheep: g({ blob: 4, beast: 3 }, "pattern:wool ears:sheep feet:hooves horns:ram"),
    horse: g({ beast: 7 }, "head:mane feet:hooves tail:long ears:horse nose:muzzle"),
    dog: g({ beast: 7 }, "ears:dog nose:dogNose tail:wag jaw:tongue feet:paws"),
    cat: g({ beast: 6, blob: 1 }, "ears:cat nose:whiskers tail:fluffy pattern:stripes feet:paws"),
    chicken: g({ winged: 3, hopper: 2, blob: 2 }, "head:comb nose:beak back:featherWings feet:talons tail:feather"),
    bird: g({ winged: 6 }, "nose:beak back:featherWings feet:talons tail:feather pattern:feathers"),
    eagle: g({ winged: 6 }, "nose:hookBeak back:featherWings feet:talons pattern:feathers head:whiteCap"),
    piranha: g({ fish: 7 }, "jaw:fangs back:dorsal tail:fish pattern:scales"),
    orca: g({ fish: 6, serpent: 1 }, "pattern:patches back:dorsal tail:fluke"),
    whale: g({ fish: 5, blob: 2 }, "back:spout tail:fluke pattern:belly"),
    // Friends
    knight: g({ biped: 6, golem: 1 }, "head:helmet held:sword pattern:metal"),
    archer: g({ biped: 6 }, "head:hood held:bow"),
    hero: g({ biped: 6 }, "held:sword head:hair"),
    raptor: g({ beast: 5, biped: 2 }, "pattern:scales feet:claws head:crest tail:long jaw:fangs"),
    strider: g({ stalker: 3, biped: 3, beast: 1 }, "feet:hooves pattern:plates head:crest"),
    // Monsters
    spider: g({ crawler: 8, centipede: 2 }, "eyes:many jaw:mandibles pattern:fuzz tail:abdomen"),
    ghost: g({ floater: 8 }, "pattern:sheet eyes:hollow aura:wisps"),
    slender: g({ stalker: 4, biped: 4 }, "pattern:suit eyes:blind back:tendrils"),
    slenderman: g({ stalker: 4, biped: 4 }, "pattern:suit eyes:blind back:tendrils"),
    herobrine: g({ biped: 7 }, "eyes:glowWhite held:sword head:hair"),
    rake: g({ crawler: 3, beast: 3, hopper: 2, centipede: 1 }, "feet:claws jaw:grin eyes:huge pattern:ribs"),
    bunny: g({ hopper: 6, blob: 2 }, "ears:bunny jaw:bigTeeth tail:puff eyes:huge"),
    verity: g({ blob: 6, floater: 2 }, "jaw:grin eyes:big aura:glow"),
    stalker: g({ biped: 5, stalker: 2 }, "pattern:stone eyes:hollow jaw:grin"),
    boiled: g({ biped: 6 }, "pattern:cracks eyes:huge jaw:open"),
    obsessed: g({ biped: 5, hopper: 1 }, "jaw:grin eyes:many aura:shadow"),
    knocker: g({ biped: 5, golem: 2 }, "held:fists pattern:knuckles eyes:hollow"),
    angel: g({ biped: 5, golem: 2 }, "back:featherWings pattern:stone eyes:hands"),
    script: g({ blob: 3, biped: 2, box: 2 }, "pattern:glitch aura:glitch eyes:pixel"),
    error: g({ blob: 3, box: 2, floater: 2 }, "pattern:glitch aura:glitch eyes:pixel"),
    eyes: g({ floater: 4, blob: 4 }, "eyes:many aura:shadow"),
    jacky: g({ biped: 4, hopper: 3 }, "head:clownHat nose:clownNose jaw:grin belly:ruff"),
    frost: g({ biped: 4, stalker: 2 }, "back:icicles aura:frost pattern:crystals"),
    hound: g({ beast: 7 }, "ears:dog jaw:fangs pattern:ribs eyes:hollow"),
    falsity: g({ floater: 5, blob: 3 }, "jaw:grin aura:glow eyes:big"),
    leviathan: g({ serpent: 6, fish: 2, centipede: 1 }, "back:dorsal pattern:scales jaw:fangs tail:fish"),
    kraken: g({ floater: 6, shell: 1 }, "feet:tentacles pattern:suckers eyes:huge"),
    ignis: g({ biped: 5, golem: 2 }, "aura:fire held:shield head:helmet back:flames"),
    monstrosity: g({ golem: 7, biped: 1 }, "pattern:cracks back:flames aura:fire"),
    tremorzilla: g({ beast: 4, biped: 3 }, "back:plates aura:glow pattern:scales tail:spiked"),
    warden: g({ biped: 5, golem: 2 }, "eyes:blind belly:soulGlow horns:tendrils"),
    wither: g({ floater: 4, biped: 2 }, "head:threeSkulls pattern:ribs aura:shadow"),
    sirenhead: g({ stalker: 5, biped: 2 }, "pattern:bark aura:waves"),
    dragon: g({ winged: 4, beast: 3, serpent: 1 }, "back:dragonWings horns:dragon pattern:scales tail:spiked eyes:glow"),
    // Zombies
    shambler: g({ biped: 7 }, "pattern:rot jaw:open eyes:hollow"),
    runner: g({ biped: 6, beast: 1, centipede: 1 }, "pattern:rot aura:speed jaw:fangs"),
    spitter: g({ biped: 5, blob: 2 }, "pattern:rot jaw:drool aura:drips"),
    brute: g({ biped: 4, golem: 3 }, "pattern:rot held:fists"),
};

/** Blocks, by name (first match wins). */
const BLOCK_GENES = [
    [/^Tree|Plant|Bush/i, g({ golem: 3, biped: 3, beast: 1 }, "pattern:bark back:leaves feet:roots")],
    [/Blossom/i, g({ golem: 2, biped: 3, blob: 1 }, "pattern:bark back:blossom feet:roots")],
    [/Flowers/i, g({ blob: 3, biped: 2, hopper: 1 }, "head:flower aura:sparkle pattern:petals")],
    [/Mushroom/i, g({ blob: 4, biped: 2, shell: 2 }, "head:mushroomCap pattern:polka feet:roots")],
    [/Pumpkin/i, g({ biped: 4, golem: 2, shell: 2 }, "head:pumpkin pattern:ridges back:leaves")],
    [/Cactus/i, g({ golem: 3, biped: 3 }, "back:spikes pattern:stripes head:flower")],
    [/Lava|Campfire|Fireplace/i, g({ golem: 4, blob: 2 }, "pattern:cracks back:flames aura:fire")],
    [/Torch/i, g({ biped: 3, stalker: 2 }, "head:flame aura:fire")],
    [/Ice|Snow turret/i, g({ golem: 3, blob: 2 }, "pattern:crystals back:icicles aura:frost")],
    [/Snow block/i, g({ blob: 4, golem: 2 }, "nose:carrot head:snowHat pattern:snow")],
    [/Water|Sink|Bathtub/i, g({ blob: 3, fish: 3, floater: 1 }, "aura:bubbles pattern:waves back:dorsal")],
    [/TNT/i, g({ box: 4, golem: 2 }, "box:tnt back:fuse aura:sparks")],
    [/Gold/i, g({ golem: 4, blob: 1 }, "head:crown pattern:shine aura:sparkle")],
    [/Glass/i, g({ golem: 3, blob: 2 }, "pattern:glass back:crystals")],
    [/Obsidian/i, g({ golem: 5 }, "pattern:obsidian aura:shadow")],
    [/Iron|Cannon|turret/i, g({ golem: 4, box: 1 }, "pattern:metal back:cannon")],
    [/Brick|Cobble|Stone|Rock/i, g({ golem: 6, shell: 2 }, "pattern:bricks")],
    [/Sand|Dirt/i, g({ golem: 3, blob: 3 }, "pattern:sand aura:dust")],
    [/Cobweb/i, g({ crawler: 4, centipede: 2, floater: 2 }, "pattern:web eyes:many")],
    [/Spring/i, g({ hopper: 6 }, "feet:springs aura:boing")],
    [/Spikes/i, g({ golem: 3, beast: 2 }, "back:spikes horns:spike")],
    [/Cake/i, g({ blob: 4, box: 2 }, "pattern:frosting back:candles head:cherry")],
    [/Music|Piano/i, g({ box: 4, beast: 2 }, "box:piano jaw:keys aura:notes")],
    [/Rainbow/i, g({ blob: 3, serpent: 2 }, "pattern:rainbow aura:sparkle")],
    [/Bookshelf/i, g({ box: 4, biped: 2 }, "eyes:glasses box:bookshelf pattern:pages")],
    [/Lamp/i, g({ biped: 3, stalker: 2 }, "head:lampshade aura:glow tail:plug")],
    [/^TV/i, g({ box: 4, biped: 3 }, "box:tv eyes:screen tail:plug head:antenna")],
    [/Fridge/i, g({ box: 6 }, "box:fridge belly:door aura:frost tail:plug")],
    [/Stove/i, g({ box: 6 }, "box:stove back:flames")],
    [/Toilet/i, g({ box: 6 }, "box:toilet jaw:lid aura:bubbles")],
    [/Wardrobe|Door/i, g({ box: 6 }, "box:wardrobe eyes:keyhole")],
    [/Toy box|Crate|Hay/i, g({ box: 5, golem: 1 }, "box:chest jaw:lid pattern:planks")],
    [/Bed/i, g({ box: 4, blob: 2 }, "box:bed aura:zzz head:nightcap")],
    [/Sofa|Chair/i, g({ box: 4, beast: 2 }, "box:sofa feet:chairLegs")],
    [/Table/i, g({ box: 3, beast: 3 }, "box:table feet:chairLegs")],
    [/Clock/i, g({ box: 3, biped: 3 }, "belly:clock aura:tick")],
    [/Planks|Fence|floor|Wood/i, g({ golem: 4, box: 2 }, "pattern:planks back:nails")],
    [/Portal|Black hole/i, g({ floater: 4, blob: 3 }, "pattern:swirl aura:swirl")],
    [/Bones/i, g({ biped: 4, crawler: 2 }, "pattern:ribs head:skull")],
    [/Push|Speed/i, g({ beast: 3, hopper: 3 }, "pattern:arrows aura:speed")],
    [/Zap/i, g({ blob: 3, floater: 2 }, "aura:zap pattern:zigzag")],
    [/rug/i, g({ serpent: 3, floater: 3 }, "pattern:tassels")],
    [/Red|Orange|Yellow|Green|Blue|Purple|Pink|White/i, g({ golem: 3, blob: 3 }, "pattern:paint")],
];
const PLAIN = g({ blob: 2, beast: 2, biped: 2 }, "pattern:spots");

/** The genes of one part. */
export function genesOf(p) {
    if (p.kind === "block") {
        const name = BLOCKS[p.type]?.name ?? "";
        return BLOCK_GENES.find(([re]) => re.test(name))?.[1] ?? PLAIN;
    }
    return CREATURE_GENES[p.type] ?? PLAIN;
}

/**
 * Pick the body and the features for a mix. The first part leads the body;
 * every part gives at least two of its features (more for the first), the
 * most telling first, never two in the same slot. `rng` adds some chance:
 * now and then a lesser feature is taken over the first.
 */
export function mixGenes(parts, rng) {
    const genes = parts.map(genesOf);
    const w = {};
    genes.forEach((gn, i) => { for (const [k, v] of Object.entries(gn.plans)) w[k] = (w[k] ?? 0) + v * (i === 0 ? 2 : 1); });
    let roll = rng() * Object.values(w).reduce((a, b) => a + b, 0);
    const plan = Object.keys(w).find(k => (roll -= w[k]) < 0) ?? "blob";
    const traits = {}, from = {};
    const take = (i, n) => {
        const list = [...genes[i].traits];
        if (list.length > 2 && rng() < 0.3) [list[1], list[2]] = [list[2], list[1]]; // a little chance in which features win
        let got = 0;
        for (const t of list) {
            if (got >= n) break;
            const [slot, value] = t.split(":");
            if (traits[slot] || clash(slot, value, plan)) continue;
            traits[slot] = value; from[slot] = i; got++;
        }
    };
    const order = parts.map((_, i) => i);
    for (const i of order) take(i, i === 0 ? 3 : 2);
    for (const i of order) take(i, 1); // one more each, if there is room
    // A part that got nothing (its features all clashed) takes a slot from one that shows plenty.
    const shown = i => Object.values(from).filter(j => j === i).length;
    for (const i of order) {
        if (shown(i)) continue;
        for (const t of genes[i].traits) {
            const [slot, value] = t.split(":");
            if (clash(slot, value, plan) || (traits[slot] && shown(from[slot]) < 2) || traits[slot] === value) continue;
            traits[slot] = value; from[slot] = i;
            break;
        }
    }
    return { plan, traits, from };
}

/** Features that make no sense on a body: wings on a fish, feet on a serpent. */
function clash(slot, value, plan) {
    if (slot === "feet" && ["serpent", "fish", "floater", "blob"].includes(plan) && value !== "tentacles") return true;
    if (slot === "feet" && value === "tentacles" && !["floater", "blob", "shell"].includes(plan)) return true;
    if (slot === "held" && !["biped", "golem", "stalker"].includes(plan)) return true;
    if (slot === "box" && plan !== "box") return true;
    if (slot === "tail" && ["floater"].includes(plan)) return true;
    return false;
}
