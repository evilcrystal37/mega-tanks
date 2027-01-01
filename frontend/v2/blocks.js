/**
 * blocks.js — every block the player can place in V2.
 *
 * solid     entities cannot walk through it
 * hp        damage it takes before it breaks (solid blocks and TNT only)
 * low       arrows fly over it
 * cover     walkable, and hides the player standing in it
 * light     radius in tiles that it lights up at night
 * flammable lightning burns it down
 */
export const AIR = 0;
export const B = {
    PLANKS: 1, COBBLE: 2, BRICK: 3, GLASS: 4, OBSIDIAN: 5, DOOR: 6, FENCE: 7,
    DIRT: 8, TREE: 9, BUSH: 10, WATER: 11, ICE: 12, SAND: 13, CACTUS: 14,
    LAVA: 15, SPIKES: 16, TNT: 17, WEB: 18, SPRING: 19,
    TORCH: 20, CAMPFIRE: 21, TURRET: 22, // 23 was the beacon: old saves turn it into air
    STONE_BRICK: 24, IRON: 25, GOLD: 26, CRATE: 27, BOOKS: 28, LAMP: 29,
    WOOL_RED: 30, WOOL_ORANGE: 31, WOOL_YELLOW: 32, WOOL_GREEN: 33, WOOL_BLUE: 34, WOOL_PURPLE: 35, WOOL_PINK: 36, WOOL_WHITE: 37,
    WOOD_FLOOR: 38, PATH: 39, FLOWERS: 40, MUSHROOM: 41, PUMPKIN: 42, SNOW: 43, HAY: 44, ROCK: 45, BLOSSOM: 46,
    PUSH_UP: 47, PUSH_DOWN: 48, PUSH_LEFT: 49, PUSH_RIGHT: 50, ZAP: 51, PORTAL: 52, SPEED: 53,
    SNOW_TURRET: 54, CANNON: 55, CAKE: 56, NOTE: 57, RAINBOW: 58,
    MIXER: 59, // 60 was the Mega Mixer: old maps get a Mixer there (world.js)
    BED: 61, TABLE: 62, CHAIR: 63, SOFA: 64, WARDROBE: 65, FRIDGE: 66, STOVE: 67, SINK: 68, TOILET: 69, BATHTUB: 70,
    TV: 71, PLANT: 72, TOYBOX: 73, PIANO: 74, FIREPLACE: 75, CLOCK: 76, RUG_RED: 77, RUG_BLUE: 78, TILES: 79,
    BLACK_HOLE: 80, BONES: 81, POTION: 82,
};

const defs = [
    { id: AIR, name: "Air", group: null, desc: "" },
    { id: B.PLANKS, name: "Planks", group: "Build", solid: true, hp: 30, flammable: true, color: "#b98a4e", desc: "Quick wooden wall. Zombies chew through it." },
    { id: B.COBBLE, name: "Cobblestone", group: "Build", solid: true, hp: 80, color: "#8b8d8f", desc: "Solid wall that holds for a while." },
    { id: B.BRICK, name: "Brick", group: "Build", solid: true, hp: 60, color: "#b0523a", desc: "Sturdy classic wall." },
    { id: B.GLASS, name: "Glass", group: "Build", solid: true, hp: 10, color: "#a9dce0", desc: "See-through and fragile." },
    { id: B.OBSIDIAN, name: "Obsidian", group: "Build", solid: true, hp: 400, unbreakable: true, color: "#3a2c55", desc: "Nothing can break it: no monster, no bomb, no tornado." },
    { id: B.DOOR, name: "Door", group: "Build", solid: true, hp: 40, flammable: true, color: "#8a5a2c", desc: "Opens for you. Zombies have to break it." },
    { id: B.FENCE, name: "Fence", group: "Build", solid: true, low: true, hp: 25, flammable: true, color: "#9c7440", desc: "Stops feet. Your arrows fly over it." },

    { id: B.STONE_BRICK, name: "Stone brick", group: "Build", solid: true, hp: 120, color: "#7c8288", desc: "Castle wall. Very strong." },
    { id: B.IRON, name: "Iron", group: "Build", solid: true, hp: 220, color: "#d3d8dc", desc: "Shiny and very hard to break." },
    { id: B.GOLD, name: "Gold", group: "Build", solid: true, hp: 90, color: "#f2c53a", desc: "Treasure! Pretty and strong." },
    { id: B.CRATE, name: "Crate", group: "Build", solid: true, hp: 30, flammable: true, color: "#a9763b", desc: "A wooden box." },
    { id: B.BOOKS, name: "Bookshelf", group: "Build", solid: true, hp: 30, flammable: true, color: "#93602f", desc: "For a cosy house." },
    { id: B.LAMP, name: "Lamp", group: "Build", solid: true, hp: 30, light: 5, color: "#ffe08a", desc: "A wall that glows at night." },
    { id: B.WOOD_FLOOR, name: "Wood floor", group: "Build", color: "#c79a5c", desc: "A floor to walk on." },
    { id: B.PATH, name: "Stone path", group: "Build", color: "#a7a39a", desc: "A road to walk on." },

    { id: B.WOOL_RED, name: "Red", group: "Colors", solid: true, hp: 25, flammable: true, color: "#d8433b", desc: "Soft red block." },
    { id: B.WOOL_ORANGE, name: "Orange", group: "Colors", solid: true, hp: 25, flammable: true, color: "#ee8a2c", desc: "Soft orange block." },
    { id: B.WOOL_YELLOW, name: "Yellow", group: "Colors", solid: true, hp: 25, flammable: true, color: "#f6d33c", desc: "Soft yellow block." },
    { id: B.WOOL_GREEN, name: "Green", group: "Colors", solid: true, hp: 25, flammable: true, color: "#52b548", desc: "Soft green block." },
    { id: B.WOOL_BLUE, name: "Blue", group: "Colors", solid: true, hp: 25, flammable: true, color: "#3f78d8", desc: "Soft blue block." },
    { id: B.WOOL_PURPLE, name: "Purple", group: "Colors", solid: true, hp: 25, flammable: true, color: "#8e4fc4", desc: "Soft purple block." },
    { id: B.WOOL_PINK, name: "Pink", group: "Colors", solid: true, hp: 25, flammable: true, color: "#f08ab4", desc: "Soft pink block." },
    { id: B.WOOL_WHITE, name: "White", group: "Colors", solid: true, hp: 25, flammable: true, color: "#eeeae0", desc: "Soft white block." },
    { id: B.RAINBOW, name: "Rainbow floor", group: "Colors", color: "#e86fd0", desc: "A rainbow to walk on." },

    { id: B.DIRT, name: "Dirt", group: "Nature", solid: true, hp: 20, color: "#80583a", desc: "Cheap filler. Easy to dig." },
    { id: B.TREE, name: "Tree", group: "Nature", solid: true, hp: 45, flammable: true, color: "#2f6b34", desc: "Natural wall. Lightning burns it." },
    { id: B.BUSH, name: "Bush", group: "Nature", cover: true, color: "#4d8f3c", desc: "Stand inside to hide from zombies." },
    { id: B.WATER, name: "Water", group: "Nature", color: "#3273b8", desc: "Slows everyone. Snow freezes it." },
    { id: B.ICE, name: "Ice", group: "Nature", color: "#9fd8ee", desc: "Slippery. Good luck stopping." },
    { id: B.SAND, name: "Sand", group: "Nature", color: "#dcc684", desc: "Slow to walk on." },
    { id: B.CACTUS, name: "Cactus", group: "Nature", solid: true, hp: 25, color: "#3f8a45", desc: "Hurts anything that bumps into it." },

    { id: B.BLOSSOM, name: "Blossom tree", group: "Nature", solid: true, hp: 45, flammable: true, color: "#f0a3c4", desc: "A pink tree." },
    { id: B.FLOWERS, name: "Flowers", group: "Nature", color: "#f27fa5", desc: "Pretty. You can walk on them." },
    { id: B.MUSHROOM, name: "Mushrooms", group: "Nature", color: "#d9443c", desc: "Small red mushrooms." },
    { id: B.PUMPKIN, name: "Pumpkin", group: "Nature", solid: true, hp: 25, light: 3.5, color: "#ee8423", desc: "Its face glows at night." },
    { id: B.SNOW, name: "Snow block", group: "Nature", solid: true, hp: 20, color: "#e8f2f8", desc: "Build an igloo." },
    { id: B.HAY, name: "Hay", group: "Nature", solid: true, hp: 20, flammable: true, color: "#dcb544", desc: "For a farm." },
    { id: B.ROCK, name: "Rock", group: "Nature", solid: true, hp: 100, color: "#8c8f93", desc: "A big heavy stone." },

    { id: B.LAVA, name: "Lava", group: "Traps", light: 2.4, color: "#ee6a1f", desc: "Burns anyone who steps in. You too." },
    { id: B.SPIKES, name: "Spikes", group: "Traps", color: "#b6bcc2", desc: "Stab everything that walks over them." },
    { id: B.TNT, name: "TNT", group: "Traps", solid: true, hp: 1, color: "#d23b30", desc: "Hit it or shoot it, then run." },
    { id: B.WEB, name: "Cobweb", group: "Traps", color: "#d9dde0", desc: "Nearly stops whoever gets stuck." },
    { id: B.SPRING, name: "Spring", group: "Traps", color: "#62c08a", desc: "Throws walkers high over walls." },

    { id: B.ZAP, name: "Zap plate", group: "Traps", color: "#5ad2f0", desc: "Zaps zombies and creatures. Never you." },
    { id: B.PUSH_UP, name: "Push up", group: "Traps", color: "#6b7f99", desc: "Moving floor. Carries everyone up." },
    { id: B.PUSH_DOWN, name: "Push down", group: "Traps", color: "#6b7f99", desc: "Moving floor. Carries everyone down." },
    { id: B.PUSH_LEFT, name: "Push left", group: "Traps", color: "#6b7f99", desc: "Moving floor. Carries everyone left." },
    { id: B.PUSH_RIGHT, name: "Push right", group: "Traps", color: "#6b7f99", desc: "Moving floor. Carries everyone right." },

    { id: B.PORTAL, name: "Portal", group: "Magic", light: 2.5, color: "#a15cf0", desc: "Place two. Step in one, come out of the other." },
    { id: B.SPEED, name: "Speed floor", group: "Magic", color: "#ffd23d", desc: "Everyone on it runs fast." },
    { id: B.CAKE, name: "Cake", group: "Magic", color: "#f7c6d8", desc: "Walk over it to eat it and heal." },
    { id: B.NOTE, name: "Music floor", group: "Magic", color: "#c78be0", desc: "Plays a note when you step on it." },
    { id: B.TORCH, name: "Torch", group: "Magic", light: 5, color: "#ffc247", desc: "Light. Keeps Slenderman away." },
    { id: B.CAMPFIRE, name: "Campfire", group: "Magic", light: 5.5, color: "#ff8a3c", desc: "Heals you nearby. Burns ghosts." },
    { id: B.TURRET, name: "Bow turret", group: "Magic", solid: true, hp: 60, color: "#6f7d8c", desc: "Shoots zombies and creatures on its own." },
    { id: B.SNOW_TURRET, name: "Snow turret", group: "Magic", solid: true, hp: 60, color: "#bfe3f5", desc: "Throws snowballs that slow zombies down." },
    { id: B.CANNON, name: "Cannon", group: "Magic", solid: true, hp: 80, color: "#4a4f57", desc: "Slow, but hits a whole group." },
    // The Black Hole has no page either: it sits in the tools row. Nothing breaks it.
    { id: B.BLACK_HOLE, name: "Black hole", onePerMap: true, light: 2, color: "#2a0f3d", desc: "Sucks in anyone who comes too close and spits out bones. Drag monsters in to recycle them!" },
    // The Mixer has no page: it sits in the tools row, next to the eraser and the hand.
    { id: B.MIXER, name: "Monster Mixer", solid: true, hp: 300, light: 2, mixer: 2, color: "#6a4f8c", desc: "Put it on the map, then drop 2 monsters in. Find the sound coin!" },
    // The Potion Portal sits there too. A mixed monster's recipe from the Monster Book brings it back (potions.js).
    { id: B.POTION, name: "Potion Portal", onePerMap: true, solid: true, hp: 300, light: 2, color: "#7fd8e8", desc: "Put it on the map. Drop in a recipe from your Monster Book, in order, then cast the spell!" },
    // Home: furniture to build and decorate a house. Low pieces let arrows fly over.
    { id: B.BED, name: "Bed", group: "Home", solid: true, low: true, hp: 40, flammable: true, color: "#d8433b", desc: "A cosy bed with a red blanket." },
    { id: B.TABLE, name: "Table", group: "Home", solid: true, low: true, hp: 30, flammable: true, color: "#b98a4e", desc: "A wooden table for dinner." },
    { id: B.CHAIR, name: "Chair", group: "Home", solid: true, low: true, hp: 20, flammable: true, color: "#8a5a2c", desc: "Put it by the table." },
    { id: B.SOFA, name: "Sofa", group: "Home", solid: true, low: true, hp: 40, flammable: true, color: "#3f78d8", desc: "A soft blue sofa." },
    { id: B.WARDROBE, name: "Wardrobe", group: "Home", solid: true, hp: 60, flammable: true, color: "#8a5a2c", desc: "A tall cupboard for clothes." },
    { id: B.FRIDGE, name: "Fridge", group: "Home", solid: true, hp: 90, color: "#e8eef2", desc: "Keeps the food cold." },
    { id: B.STOVE, name: "Stove", group: "Home", solid: true, low: true, hp: 90, light: 1.5, color: "#3b3f45", desc: "Cook on it. One burner glows." },
    { id: B.SINK, name: "Sink", group: "Home", solid: true, low: true, hp: 60, color: "#d3d8dc", desc: "Wash your hands!" },
    { id: B.TOILET, name: "Toilet", group: "Home", solid: true, low: true, hp: 40, color: "#f4f1ea", desc: "Every house needs one." },
    { id: B.BATHTUB, name: "Bathtub", group: "Home", solid: true, low: true, hp: 70, color: "#f4f1ea", desc: "Bath time, with bubbles." },
    { id: B.TV, name: "TV", group: "Home", solid: true, low: true, hp: 30, light: 1.5, color: "#1c1c20", desc: "Cartoons are on." },
    { id: B.PLANT, name: "Plant", group: "Home", solid: true, low: true, hp: 15, color: "#4d8f3c", desc: "A green plant in a pot." },
    { id: B.TOYBOX, name: "Toy box", group: "Home", solid: true, low: true, hp: 30, flammable: true, color: "#e2574c", desc: "Full of toys." },
    { id: B.PIANO, name: "Piano", group: "Home", solid: true, low: true, hp: 60, flammable: true, color: "#1c1c20", desc: "Plink plonk." },
    { id: B.FIREPLACE, name: "Fireplace", group: "Home", solid: true, hp: 150, light: 5, color: "#8b8d8f", desc: "A warm fire. Lights up the night." },
    { id: B.CLOCK, name: "Clock", group: "Home", solid: true, hp: 40, flammable: true, color: "#6b4421", desc: "A tall clock. Tick tock." },
    { id: B.RUG_RED, name: "Red rug", group: "Home", color: "#b3302a", desc: "A soft rug to walk on." },
    { id: B.RUG_BLUE, name: "Blue rug", group: "Home", color: "#2f5cae", desc: "A soft rug to walk on." },
    { id: B.BONES, name: "Bones", group: "Nature", color: "#e9e4d0", desc: "What the black hole leaves. Spooky!" },
    { id: B.TILES, name: "Kitchen floor", group: "Home", color: "#e9e4d0", desc: "Black and white tiles." },
];

export const BLOCKS = [];
for (const d of defs) BLOCKS[d.id] = Object.freeze(d);

export const GROUPS = ["Build", "Colors", "Nature", "Traps", "Magic", "Home"];
export const PALETTE = defs.filter(d => d.group).map(d => d.id);
/** Only one mixer may be on a map, only one black hole and only one potion portal. */
export const isMixer = id => !!BLOCKS[id]?.mixer;
export const onePerMap = id => !!(BLOCKS[id]?.mixer || BLOCKS[id]?.onePerMap);
/**
 * Wall blocks can be built up, one on top of another, up to STACK_MAX high:
 * place the same block again on it. Shown tall in the 3D view and on the map.
 */
export const STACK_MAX = 4;
const STACKABLE = new Set([B.PLANKS, B.COBBLE, B.BRICK, B.GLASS, B.OBSIDIAN, B.STONE_BRICK, B.IRON, B.GOLD, B.CRATE, B.BOOKS, B.LAMP,
    B.WOOL_RED, B.WOOL_ORANGE, B.WOOL_YELLOW, B.WOOL_GREEN, B.WOOL_BLUE, B.WOOL_PURPLE, B.WOOL_PINK, B.WOOL_WHITE, B.DIRT, B.SNOW, B.HAY]);
export const canStack = id => STACKABLE.has(id);
export const isBlock = id => Number.isInteger(id) && id >= 0 && BLOCKS[id] !== undefined;
