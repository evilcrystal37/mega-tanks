/**
 * weather.js — random weather. It touches everyone: player, zombies and
 * creatures alike.
 */
import { AIR, B, BLOCKS } from "./blocks.js";
import { W, H } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const WEATHER = {
    wind: { name: "Strong wind", dur: 16, text: "Strong wind. Hide behind a wall." },
    snow: { name: "Snowstorm", dur: 24, text: "Snow is falling. Water will freeze." },
    storm: { name: "Thunderstorm", dur: 20, text: "Thunderstorm. Watch the ground for lightning." },
    tornado: { name: "Tornado", dur: 18, text: "Tornado! It tears walls apart." },
    fog: { name: "Fog", dur: 20, text: "Thick fog rolls in." },
    meteors: { name: "Meteor shower", dur: 12, text: "Meteors! Keep moving." },
};

export function pickWeatherType(g) {
    const on = Object.keys(WEATHER).filter(t => g.cfg[`w_${t}`]), fresh = on.filter(t => t !== g.lastWeather);
    return g.choose(fresh.length ? fresh : on);
}

export function startWeather(g, type) {
    const dur = WEATHER[type].dur * g.cfg.wLength, w = { type, t: dur, dur, next: 1 };
    if (type === "wind") {
        const a = g.rng() * Math.PI * 2;
        Object.assign(w, { dx: Math.cos(a), dy: Math.sin(a), force: 0 });
    }
    if (type === "tornado") {
        const s = g.edgeSpot(8) ?? { x: 2, y: 2 };
        Object.assign(w, { x: s.x, y: s.y, to: null });
    }
    g.weather = w;
    g.lastWeather = type;
    g.say(WEATHER[type].text, "weather");
    g.emit("weather", { type });
    return w;
}

export function stepWeather(g, dt) {
    const w = g.weather;
    g.snow = clamp(g.snow + (w?.type === "snow" ? dt / 8 : -dt / 14), 0, 1);
    if (!w) return;
    w.t -= dt;
    w.next -= dt;
    if (w.t <= 0) {
        g.weather = null;
        g.weatherT = g.demo ? 5 : g.rand(12, 24) / g.cfg.wOften;
        g.emit("weatherEnd", { type: w.type });
        return;
    }
    if (w.type === "wind") {
        const ramp = Math.min(1, (w.dur - w.t) / 2, w.t / 2);
        w.force = ramp * g.cfg.wPower * (1.5 + 0.9 * Math.sin(g.time * 1.7) + 0.4 * Math.sin(g.time * 4.1));
    } else if (w.type === "storm") {
        if (w.next <= 0) { w.next = g.rand(1, 2.2); aimStrike(g, { type: "lightning", r: 1, warn: 0.9 }, 0.45); }
    } else if (w.type === "meteors") {
        if (w.next <= 0 && w.t > 1.5) { w.next = g.rand(0.5, 1.1); aimStrike(g, { type: "meteor", r: 1.7, warn: 1.4 }, 0.35); }
    } else if (w.type === "tornado") stepTornado(g, w, dt);
}

/** Strike near somebody with the given chance, otherwise anywhere nearby. */
function aimStrike(g, s, chance) {
    const all = g.bodies();
    const mid = g.player.dead ? { x: W / 2, y: H / 2 } : g.player;
    const at = all.length && g.rng() < chance ? g.choose(all) : { x: mid.x + g.rand(-11, 11), y: mid.y + g.rand(-8, 8) };
    g.strike({ ...s, x: clamp(at.x + g.rand(-0.7, 0.7), 0.5, W - 0.5), y: clamp(at.y + g.rand(-0.7, 0.7), 0.5, H - 0.5) });
}

/** Velocity the wind adds to something at e. A wall upwind gives shelter. */
export function windPush(g, e) {
    const w = g.weather;
    if (w?.type === "wind" && !e.buried) {
        const up = BLOCKS[Math.max(0, g.world.get(Math.floor(e.x - w.dx * 0.95), Math.floor(e.y - w.dy * 0.95)))];
        if (!up.solid || e.z > 0.35) return { x: w.dx * w.force, y: w.dy * w.force };
    } else if (w?.type === "tornado" && !e.buried) {
        const dx = w.x - e.x, dy = w.y - e.y, d = Math.hypot(dx, dy);
        if (d < 4.5 && d > 0.05) {
            const k = g.cfg.wPower, pull = k * 3.4 * (1 - d / 4.5), spin = k * 2.6 * (1 - d / 4.5);
            return { x: (dx * pull - dy * spin) / d, y: (dy * pull + dx * spin) / d };
        }
    }
    return { x: 0, y: 0 };
}

function stepTornado(g, w, dt) {
    if (!w.to || Math.hypot(w.to.x - w.x, w.to.y - w.y) < 1) {
        const mid = g.player.dead ? { x: W / 2, y: H / 2 } : g.player;
        w.to = { x: clamp(mid.x + g.rand(-12, 12), 1, W - 1), y: clamp(mid.y + g.rand(-9, 9), 1, H - 1) };
    }
    const d = Math.hypot(w.to.x - w.x, w.to.y - w.y) || 1;
    w.x += (w.to.x - w.x) / d * 2.4 * dt;
    w.y += (w.to.y - w.y) / d * 2.4 * dt;

    for (const e of g.bodies()) {
        if (e.type === "strider" || e.type === "ghost" || e.z > 0.2) continue;
        if (Math.hypot(e.x - w.x, e.y - w.y) > 1) continue;
        const a = g.rng() * Math.PI * 2;
        g.launch(e, Math.cos(a) * 8, Math.sin(a) * 8, 10);
        g.hurt(e, 2);
        g.emit("fling", { x: e.x, y: e.y });
    }

    if (w.next > 0) return;
    w.next = 0.12;
    if (!g.cfg.wBreaks) return;
    const a = g.rng() * Math.PI * 2, r = g.rng() * 1.7;
    const cx = Math.floor(w.x + Math.cos(a) * r), cy = Math.floor(w.y + Math.sin(a) * r);
    const id = g.world.get(cx, cy);
    if (id <= AIR || id === B.OBSIDIAN || id === B.WATER || id === B.LAVA || id === B.ICE || id === B.SAND) return;
    if (id === B.TNT) { g.damageBlock(cx, cy, 1); return; }
    if ((BLOCKS[id].hp ?? 0) > 60 && g.rng() < 0.6) return;
    g.breakBlock(cx, cy);
    g.emit("rip", { x: cx + 0.5, y: cy + 0.5, id });
}
