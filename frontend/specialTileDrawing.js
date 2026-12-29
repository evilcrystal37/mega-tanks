/**
 * Canvas drawing for the special 1-cell tiles (wormholes, prism, mimic brick, gum blob,
 * tilt plates). Everything is drawn in code; no image files.
 *
 * Live data comes from state.special (see GameEngine._build_state):
 *   mimics:     [[r, c, awake, alert, blockTop, blockLeft, blockH, blockW], ...] (one row per cell)
 *   gum:        [[r, c, count], ...]   (r, c = top-left cell of the 2x2 gum block)
 *   gum_sticky: [[r, c, ticks], ...]
 *   plate_rest: [[r, c, ticks], ...]   (a 2x2 plate block rests if any of its cells rests)
 *   tilt:       {dir, ticks} | null
 */

export const WORMHOLE_ORANGE = 93;
export const WORMHOLE_BLUE = 94;
export const PRISM = 95;
export const MIMIC_BRICK = 96;
export const GUM_BLOB = 97;
export const TILT_UP = 98;
export const TILT_DOWN = 99;
export const TILT_LEFT = 19;
export const TILT_RIGHT = 22;

const TILT_ANGLE = { [TILT_UP]: 0, [TILT_RIGHT]: Math.PI / 2, [TILT_DOWN]: Math.PI, [TILT_LEFT]: -Math.PI / 2 };
const GUM_STICKY_TICKS = 300;
const GUM_CAPACITY = 5;

export function isSpecialTile(tid) {
    return tid === WORMHOLE_ORANGE || tid === WORMHOLE_BLUE || tid === PRISM ||
        tid === MIMIC_BRICK || tid === GUM_BLOB || tid in TILT_ANGLE;
}

const _indexCache = new WeakMap();

function _index(special) {
    let idx = _indexCache.get(special);
    if (idx) return idx;
    idx = { mimics: new Map(), blocks: new Map(), gum: new Map(), rest: new Map() };
    for (const [r, c, awake, alert, top, left, h, w] of special.mimics ?? []) {
        idx.mimics.set(`${r},${c}`, { awake, alert });
        if (awake) idx.blocks.set(`${top},${left}`, { top, left, h, w });
    }
    for (const [r, c, n] of special.gum ?? []) idx.gum.set(`${r},${c}`, n);
    // Rest is tracked per cell by the engine; the 2x2 plate sprite is dim if any cell of it rests.
    for (const [r, c, t] of special.plate_rest ?? []) idx.rest.set(`${r - (r % 2)},${c - (c % 2)}`, t);
    _indexCache.set(special, idx);
    return idx;
}

/**
 * Draw one special tile. Returns true when handled.
 * `drawBrick(ctx, dx, dy, ds)` draws the normal brick sprite (the mimic looks exactly like it).
 * `special` may be null (map editor): then no live state is shown.
 */
export function drawSpecialTile(ctx, special, tid, dx, dy, ds, gridR, gridC, drawBrick, isEditor) {
    const now = Date.now();
    const key = `${gridR},${gridC}`;
    const idx = special ? _index(special) : null;

    // Wormhole, prism, gum blob and tilt plates are one big sprite per 2x2 block. Each cell of
    // the block draws its own part of that sprite (clipped to the cell), so the block looks like
    // one large tile and viewport edges / draw order never cut it.
    const bR = gridR - (gridR % 2);
    const bC = gridC - (gridC % 2);
    const bx = dx - (gridC - bC) * ds;
    const by = dy - (gridR - bR) * ds;
    const size = ds * 2;

    if (tid === WORMHOLE_ORANGE || tid === WORMHOLE_BLUE) {
        _clipCell(ctx, dx, dy, ds, () => _drawWormhole(ctx, bx, by, size, tid === WORMHOLE_ORANGE ? "#ff8c1a" : "#2a9dff", now));
        return true;
    }
    if (tid === PRISM) {
        _clipCell(ctx, dx, dy, ds, () => _drawPrism(ctx, bx, by, size, now));
        return true;
    }
    if (tid === MIMIC_BRICK) {
        const m = idx ? idx.mimics.get(key) : null;
        drawBrick(ctx, dx, dy, ds);
        if (m && m.awake) {
            // Red tint here; the face is drawn once over the whole block by drawSpecialOverlays.
            ctx.fillStyle = "rgba(160, 0, 0, 0.28)";
            ctx.fillRect(dx, dy, ds, ds);
        } else if (m && m.alert > 0 && Math.floor(now / 500) % 2 === 1) {
            // The tell: on alternate 500 ms periods the brick shows a different colour.
            ctx.fillStyle = "rgba(255, 235, 120, 0.55)";
            ctx.fillRect(dx, dy, ds, ds);
        }
        if (isEditor) {
            // Editor-only marker so a mimic can be told from a brick; never shown in play.
            ctx.fillStyle = "#ff4d4d";
            ctx.beginPath();
            ctx.arc(dx + ds * 0.85, dy + ds * 0.15, Math.max(2, ds * 0.1), 0, Math.PI * 2);
            ctx.fill();
        }
        return true;
    }
    if (tid === GUM_BLOB) {
        // The count is drawn once, centred over the block.
        const count = idx ? (idx.gum.get(`${bR},${bC}`) ?? 0) : 0;
        _clipCell(ctx, dx, dy, ds, () => _drawGum(ctx, bx, by, size, count, now));
        return true;
    }
    if (tid in TILT_ANGLE) {
        const resting = idx ? idx.rest.has(`${bR},${bC}`) : false;
        _clipCell(ctx, dx, dy, ds, () => _drawTiltPlate(ctx, bx, by, size, TILT_ANGLE[tid], resting));
        return true;
    }
    return false;
}

/** Run `fn` with drawing clipped to one grid cell. */
function _clipCell(ctx, dx, dy, ds, fn) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, ds, ds);
    ctx.clip();
    fn();
    ctx.restore();
}

function _drawWormhole(ctx, dx, dy, ds, color, now) {
    const cx = dx + ds / 2;
    const cy = dy + ds / 2;
    ctx.fillStyle = "#0b0b18";
    ctx.fillRect(dx, dy, ds, ds);
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, ds, ds);
    ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ds * 0.5);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.35, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(dx, dy, ds, ds);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, ds * 0.08);
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
        const rad = ds * (0.14 + i * 0.11);
        const a0 = now / 300 * (i % 2 ? -1 : 1) + i * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, a0, a0 + Math.PI * 1.3);
        ctx.stroke();
    }
    ctx.restore();
}

function _drawPrism(ctx, dx, dy, ds, now) {
    ctx.fillStyle = "#16202e";
    ctx.fillRect(dx, dy, ds, ds);
    const cx = dx + ds / 2;
    const cy = dy + ds / 2;
    const h = ds * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.lineTo(cx + h, cy);
    ctx.lineTo(cx, cy + h);
    ctx.lineTo(cx - h, cy);
    ctx.closePath();
    const g = ctx.createLinearGradient(dx, dy, dx + ds, dy + ds);
    g.addColorStop(0, "#e6fbff");
    g.addColorStop(0.5, "#7fd3f0");
    g.addColorStop(1, "#b79cff");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1, ds * 0.05);
    ctx.stroke();
    // inner facets
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h);
    ctx.moveTo(cx - h, cy); ctx.lineTo(cx + h, cy);
    ctx.stroke();
    // twinkle
    const tw = Math.max(0, Math.sin(now / 400));
    if (tw > 0.05) {
        ctx.fillStyle = `rgba(255,255,255,${tw * 0.8})`;
        ctx.beginPath();
        ctx.arc(cx - h * 0.3, cy - h * 0.3, ds * 0.06 * (1 + tw), 0, Math.PI * 2);
        ctx.fill();
    }
}

function _drawMimicEyes(ctx, dx, dy, ds, now) {
    const jitter = Math.sin(now / 60) * ds * 0.02;
    ctx.fillStyle = "#fff";
    ctx.fillRect(dx + ds * 0.2 + jitter, dy + ds * 0.3, ds * 0.22, ds * 0.18);
    ctx.fillRect(dx + ds * 0.58 + jitter, dy + ds * 0.3, ds * 0.22, ds * 0.18);
    ctx.fillStyle = "#d00";
    ctx.fillRect(dx + ds * 0.28 + jitter, dy + ds * 0.34, ds * 0.08, ds * 0.1);
    ctx.fillRect(dx + ds * 0.66 + jitter, dy + ds * 0.34, ds * 0.08, ds * 0.1);
    // jagged teeth
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(dx + ds * 0.2, dy + ds * 0.62);
    for (let i = 0; i < 4; i++) {
        ctx.lineTo(dx + ds * (0.2 + i * 0.15 + 0.075), dy + ds * 0.8);
        ctx.lineTo(dx + ds * (0.2 + (i + 1) * 0.15), dy + ds * 0.62);
    }
    ctx.closePath();
    ctx.fill();
}

function _drawGum(ctx, dx, dy, ds, count, now) {
    // ds = side of the whole 2x2 block in pixels
    ctx.fillStyle = "#3a1830";
    ctx.fillRect(dx, dy, ds, ds);
    const cx = dx + ds / 2;
    const cy = dy + ds / 2;
    const wob = Math.sin(now / 250 + count) * ds * 0.015;
    const rad = ds * (0.34 + 0.12 * (count / GUM_CAPACITY)) + wob;
    const g = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, "#ffc2e0");
    g.addColorStop(1, "#ff6fb5");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c93a86";
    ctx.lineWidth = Math.max(1, ds * 0.05);
    ctx.stroke();
    if (count > 0) {
        ctx.fillStyle = "#4a0a2c";
        ctx.font = `bold ${Math.max(10, ds * 0.5)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(count), cx, cy + ds * 0.03);
    }
}

function _drawTiltPlate(ctx, dx, dy, ds, angle, resting) {
    ctx.save();
    ctx.fillStyle = resting ? "#2a2635" : "#4b3a73";
    ctx.fillRect(dx + ds * 0.06, dy + ds * 0.06, ds * 0.88, ds * 0.88);
    ctx.strokeStyle = resting ? "#55506a" : "#b48cff";
    ctx.lineWidth = Math.max(1, ds * 0.06);
    ctx.strokeRect(dx + ds * 0.06, dy + ds * 0.06, ds * 0.88, ds * 0.88);
    ctx.translate(dx + ds / 2, dy + ds / 2);
    ctx.rotate(angle);
    ctx.fillStyle = resting ? "#6b6780" : "#ffe27a";
    ctx.beginPath();
    ctx.moveTo(0, -ds * 0.32);
    ctx.lineTo(ds * 0.26, ds * 0.02);
    ctx.lineTo(ds * 0.09, ds * 0.02);
    ctx.lineTo(ds * 0.09, ds * 0.3);
    ctx.lineTo(-ds * 0.09, ds * 0.3);
    ctx.lineTo(-ds * 0.09, ds * 0.02);
    ctx.lineTo(-ds * 0.26, ds * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

/** Sticky pink floor left by a gum burst (call after the tile layer). */
export function drawSpecialOverlays(ctx, special, cell) {
    if (!special) return;
    const now = Date.now();
    for (const blk of _index(special).blocks.values()) {
        _drawMimicEyes(ctx, blk.left * cell, blk.top * cell, Math.max(blk.w, blk.h) * cell, now);
    }
    for (const [r, c, t] of special.gum_sticky ?? []) {
        const a = 0.12 + 0.38 * (t / GUM_STICKY_TICKS);
        ctx.fillStyle = `rgba(255, 105, 180, ${a.toFixed(3)})`;
        ctx.fillRect(c * cell, r * cell, cell, cell);
    }
}

/**
 * Wrap the world transform with a tilt effect while state.special.tilt is set.
 * Call right after ctx.save() and before drawing; the matching ctx.restore() undoes it,
 * so the effect stops cleanly when the server stops sending `tilt`.
 */
export function applyTiltTransform(ctx, special, width, height) {
    const tilt = special && special.tilt;
    if (!tilt) return;
    // Ease in over the first 20 ticks, ease out over the last 20.
    const k = Math.min(1, (180 - tilt.ticks) / 20, tilt.ticks / 20);
    const amp = Math.max(0, k);
    const now = Date.now();
    const cx = width / 2;
    const cy = height / 2;
    ctx.translate(cx, cy);
    if (tilt.dir === "left") ctx.rotate(-0.04 * amp);
    else if (tilt.dir === "right") ctx.rotate(0.04 * amp);
    else if (tilt.dir === "up") ctx.transform(1, 0, -0.06 * amp, 1, 0, 0);
    else if (tilt.dir === "down") ctx.transform(1, 0, 0.06 * amp, 1, 0, 0);
    ctx.translate(-cx + Math.sin(now / 35) * 2 * amp, -cy + Math.cos(now / 41) * 2 * amp);
}
