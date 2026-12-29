/**
 * Treasures: rare things that only the black hole gives out, never found on
 * the panel. One lies sparkling where it lands until the hero walks over it or
 * the hand clicks it; then it goes into the collection, which is kept between
 * games (store.js).
 */
export const TREASURES = [
    { type: "diamond", name: "Diamond", colors: ["#e8fbff", "#9fe8ff", "#4cc3f0", "#2a7fb8"] },
    { type: "ruby", name: "Ruby", colors: ["#ffd0d6", "#ff5a6e", "#d81e3c", "#7a0a1e"] },
    { type: "emerald", name: "Emerald", colors: ["#d6ffe0", "#5fe38a", "#1fa04e", "#0b5a2a"] },
    { type: "sapphire", name: "Sapphire", colors: ["#d6e0ff", "#6a8cff", "#2b4fd8", "#132a7a"] },
    { type: "amethyst", name: "Purple crystal", colors: ["#f0dcff", "#c58cff", "#8a3fd1", "#4a1a7a"] },
    { type: "gold", name: "Gold coin", colors: ["#fff3b0", "#ffd23d", "#c98a14", "#6b4a0a"] },
    { type: "silver", name: "Silver coin", colors: ["#ffffff", "#dfe6ea", "#a9b4ba", "#5d676d"] },
    { type: "pearl", name: "Pearl", colors: ["#ffffff", "#f6efe6", "#e0d2c4", "#a8978a"] },
    { type: "crown", name: "Crown", colors: ["#fff3b0", "#ffd23d", "#c98a14", "#d81e3c"] },
    { type: "star", name: "Star gem", colors: ["#fffbe0", "#ffe866", "#ffb300", "#a86a00"] },
    { type: "rainbow", name: "Rainbow crystal", colors: ["#ff5a6e", "#ffd23d", "#5fe38a", "#6a8cff"] },
    { type: "egg", name: "Golden egg", colors: ["#fff8d0", "#ffe27a", "#e0a82a", "#8a5a10"] },
];
export const TREASURE = Object.fromEntries(TREASURES.map(t => [t.type, t]));
