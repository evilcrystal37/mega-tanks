/**
 * legends.js — the legendary monsters. A treasure from the black hole put in
 * the Monster Mixer with a monster brings one of these out instead of a mix.
 * Each treasure has its own legend. They are on no page and never come any
 * other way, so the player only finds them by trying.
 *
 * `body` picks the picture (legendArt.js); `ink` is [main, dark, light, glow].
 */

export const LEGENDS = [
    { id: "crystal-dragon", weapon: { el: "ice", how: "breath", mod: "mega" }, treasure: "diamond", name: "Crystal Dragon", body: "dragon", ink: ["#bdefff", "#4f9fc7", "#ffffff", "#9fe8ff"], hp: 900, dmg: 34, speed: 3, flies: true },
    { id: "ruby-phoenix", weapon: { el: "fire", how: "nova", mod: "mega" }, treasure: "ruby", name: "Ruby Phoenix", body: "bird", ink: ["#ff4a4a", "#a3121e", "#ffd27a", "#ff8a3c"], hp: 600, dmg: 28, speed: 3.6, flies: true, flame: true },
    { id: "emerald-hydra", weapon: { el: "acid", how: "spray", mod: "homing" }, treasure: "emerald", name: "Emerald Hydra", body: "serpent", heads: 3, ink: ["#3fd07a", "#16703c", "#b8ffcf", "#5cff9a"], hp: 1100, dmg: 30, speed: 2.4 },
    { id: "sapphire-kraken", weapon: { el: "water", how: "stream", mod: "twin" }, treasure: "sapphire", name: "Sapphire Kraken", body: "kraken", ink: ["#3d6dff", "#1a2f8f", "#9fc0ff", "#5c8cff"], hp: 1000, dmg: 32, speed: 2.2 },
    { id: "amethyst-golem", weapon: { el: "rock", how: "cannon", mod: "split" }, treasure: "amethyst", name: "Amethyst Golem", body: "golem", shards: true, ink: ["#a35cf0", "#5a2595", "#e3c4ff", "#c58cff"], hp: 1400, dmg: 36, speed: 2 },
    { id: "golden-lion-king", weapon: { el: "gold", how: "boomerang", mod: "twin" }, treasure: "gold", name: "Golden Lion King", body: "beast", mane: true, crown: true, ink: ["#ffcc33", "#a86f0f", "#fff0a8", "#ffd23d"], hp: 900, dmg: 34, speed: 3.4 },
    { id: "silver-wolf-knight", weapon: { el: "lightning", how: "ray", mod: "mega" }, treasure: "silver", name: "Silver Wolf Knight", body: "beast", helmet: true, ink: ["#d5dbe3", "#6c7684", "#ffffff", "#c7e0ff"], hp: 850, dmg: 30, speed: 3.8 },
    { id: "pearl-unicorn", weapon: { el: "rainbow", how: "ray", mod: "twin" }, treasure: "pearl", name: "Pearl Unicorn", body: "beast", horn: true, ink: ["#fff6f0", "#d8b8c8", "#ffffff", "#ffd6f2"], hp: 700, dmg: 26, speed: 4, flies: true },
    { id: "crowned-giant", weapon: { el: "brick", how: "wall", mod: "mega" }, treasure: "crown", name: "Crowned Giant", body: "golem", crown: true, ink: ["#c98a4a", "#6b3f1c", "#f2c28a", "#ffd23d"], hp: 1600, dmg: 40, speed: 1.9 },
    { id: "star-titan", weapon: { el: "star", how: "rain", mod: "mega" }, treasure: "star", name: "Star Titan", body: "golem", stars: true, ink: ["#2a2f6b", "#12153a", "#fff3a8", "#fff3a8"], hp: 1500, dmg: 38, speed: 2.1 },
    { id: "rainbow-serpent", weapon: { el: "rainbow", how: "breath", mod: "mega" }, treasure: "rainbow", name: "Rainbow Serpent", body: "serpent", heads: 1, rainbow: true, ink: ["#ff5ca8", "#7a2a8f", "#ffffff", "#9fe8ff"], hp: 900, dmg: 30, speed: 3.2, flies: true },
    { id: "golden-griffin", weapon: { el: "feather", how: "swarm", mod: "mega" }, treasure: "egg", name: "Golden Griffin", body: "bird", griffin: true, ink: ["#f2b632", "#8a5a10", "#fff0b0", "#ffd23d"], hp: 800, dmg: 30, speed: 3.6, flies: true },
];

export const LEGEND = Object.fromEntries(LEGENDS.map(l => [l.id, l]));
/** The legend a treasure brings out. */
export const legendFor = treasure => LEGENDS.find(l => l.treasure === treasure) ?? LEGENDS[0];
