import { B, BLOCKS } from "./blocks.js";

/**
 * units.js — the creatures that can be placed while building a world.
 * Good guys fight bad guys. "hero" is the player; a world without one is
 * watched instead of played.
 */
export const UNITS = [
    { id: "hero", team: "good", name: "You", desc: "Your hero. Leave him out to just watch the fight." },
    { id: "knight", kind: "creature", type: "knight", team: "good", name: "Knight", desc: "Fights the bad guys with a sword." },
    { id: "archer", kind: "creature", type: "archer", team: "good", name: "Archer", desc: "Shoots arrows at the bad guys." },
    { id: "pet_raptor", kind: "creature", type: "raptor", team: "good", name: "Pet raptor", desc: "A fast friend that bites bad guys." },
    { id: "pet_strider", kind: "creature", type: "strider", team: "good", name: "Big strider", desc: "A tall friend that stomps bad guys." },
    { id: "shambler", kind: "zombie", type: "shambler", team: "bad", name: "Zombie", desc: "Slow and hungry." },
    { id: "runner", kind: "zombie", type: "runner", team: "bad", name: "Runner", desc: "A fast zombie." },
    { id: "spitter", kind: "zombie", type: "spitter", team: "bad", name: "Spitter", desc: "Spits from far away." },
    { id: "brute", kind: "zombie", type: "brute", team: "bad", name: "Brute", desc: "Big, strong and slow." },
    { id: "raptor", kind: "creature", type: "raptor", team: "bad", name: "Raptor", desc: "Fast and bitey." },
    { id: "spider", kind: "creature", type: "spider", team: "bad", name: "Giant spider", desc: "Shoots sticky webs." },
    { id: "ghost", kind: "creature", type: "ghost", team: "bad", name: "Ghost", desc: "Spooky. Hates campfires." },
];
/** The monsters from monsters.js; each one can be placed on either side. */
const MONSTER_LIST = [
    ["herobrine", "Herobrine", "Glowing white eyes. A fast sword fighter."],
    ["rake", "The Rake", "Runs on all fours. Bites and jumps back."],
    ["bunny", "Horror Bunny", "Not a cute bunny. Hops fast."],
    ["verity", "Verity", "A sweet smiling orb. Hit it and it shows its real self."],
    ["stalker", "Stalker", "Moves only when nobody looks at it."],
    ["boiled", "The Boiled One", "Follows, then sprints."],
    ["obsessed", "The Obsessed", "Keeps up with whoever it follows."],
    ["knocker", "The Knocker", "Big fists. Breaks walls fast."],
    ["angel", "Weeping Angel", "A statue that moves when nobody looks."],
    ["script", "The Broken Script", "A glitch. It jumps from place to place."],
    ["error", "Error 422", "Broken pixels. Its touch makes you slow."],
    ["eyes", "Eyes in the Darkness", "Strong at night, weak near light."],
    ["jacky", "Jacky the Clown", "Bounces in, bonks, bounces away."],
    ["frost", "Frozen Stalker", "Turns water to ice. Its hits make you slow."],
    ["hound", "The Pale Hound", "Fast white dogs. They come in pairs."],
    ["slenderman", "Slenderman", "Never walks. Blinks closer, then grabs. Stay near a torch."],
    ["falsity", "Falsity", "A grinning blue orb. Floats through walls to bite."],
];
const LEGEND_LIST = [
    ["leviathan", "Leviathan", "Giant of the sea. Grabs from the water.", true],
    ["kraken", "Kraken", "Giant octopus. Swings its arms from the water.", true],
    ["ignis", "Ignis", "A fire knight with a shield."],
    ["monstrosity", "Netherite Monstrosity", "A lava golem. Slams the ground and throws lava."],
    ["tremorzilla", "Tremorzilla", "A glowing giant dinosaur. Stomps."],
    ["warden", "Warden", "Blind. It finds what moves, and hits very hard."],
    ["sirenhead", "Siren Head", "Very tall. Its siren wail makes everyone near slow."],
    ["wither", "Wither", "Three heads. Flies over walls and shoots skulls."],
    ["dragon", "Ender Dragon", "Flies over walls and breathes purple fire."],
];
for (const team of ["good", "bad"]) {
    const id = key => team === "good" ? `good_${key}` : key;
    for (const [key, name, desc] of MONSTER_LIST) UNITS.push({ id: id(key), kind: "creature", type: key, team, name, desc });
    for (const [key, name, desc, aquatic] of LEGEND_LIST) UNITS.push({ id: id(key), kind: "creature", type: key, team, name, desc, legend: true, aquatic: !!aquatic });
}

/** Ordinary animals: on nobody's side ("wild"). Each one may only be placed where it lives. */
const ANIMAL_LIST = [
    ["piranha", "Piranhas", "Water", "water", "Three hungry fish. They nip anyone who steps into their water."],
    ["orca", "Orca", "Water", "water", "A black and white whale. It jumps out of the water."],
    ["whale", "Blue whale", "Water", "water", "The biggest animal there is. It blows water."],
    ["bird", "Birds", "Sky", "air", "A little flock. They fly off when you come close."],
    ["eagle", "Eagle", "Sky", "air", "Circles high above."],
    ["dog", "Dog", "Farm and pets", "land", "Your friend. It follows you about."],
    ["cat", "Cat", "Farm and pets", "land", "Wanders about. Runs from bad guys."],
    ["cow", "Cow", "Farm and pets", "land", "Moo. Eats grass all day."],
    ["pig", "Pig", "Farm and pets", "land", "Oink. Likes mud."],
    ["sheep", "Sheep", "Farm and pets", "land", "Soft and woolly."],
    ["chicken", "Chickens", "Farm and pets", "land", "Two hens that peck about."],
    ["horse", "Horse", "Farm and pets", "land", "Fast and strong."],
];
for (const [key, name, section, habitat, desc] of ANIMAL_LIST) UNITS.push({ id: key, kind: "creature", type: key, team: "wild", name, desc, section, habitat });

/** What to say when an animal is put where it cannot live. */
export const HABITAT_HINT = { water: "That animal lives in water. Put it in water.", land: "That animal lives on dry land." };

/** Can this unit stand on this cell? Nobody stands inside a block; animals keep to where they live. */
export function fitsHabitat(u, cell) {
    const id = Math.max(0, cell);
    if (BLOCKS[id].solid) return false;
    if (u.habitat === "water") return id === B.WATER;
    if (u.habitat === "land") return id !== B.WATER && id !== B.LAVA;
    return true;
}

export const UNIT = Object.assign(Object.create(null), Object.fromEntries(UNITS.map(u => [u.id, u])));
export const isUnit = id => typeof id === "string" && id in UNIT;
