/**
 * tilt.js — a Google-Maps-style camera tilt for the game view.
 *
 * A two-finger swipe up on the touchpad (or two fingers dragged up on a touch
 * screen) leans the camera back, up to MAX degrees; swiping down brings it back
 * to the normal view. The canvas is made larger than the screen, so the far,
 * wider part of the world is drawn too, and CSS `perspective() rotateX()` leans
 * it back around the middle of the screen. Only the picture changes.
 */
export const MAX = 45; // the normal most tilt; the "Most tilt" setting changes it (10..60)
/** Camera distance, as a multiple of the screen height. Larger = flatter. */
const DEPTH = 1.5;
const EASE = 10; // how fast the shown tilt follows the wanted one, per second
const DEG = Math.PI / 180;

export class Tilt {
    constructor() { this.pitch = 0; this.target = 0; this.max = MAX; }

    /** Change the wanted tilt by some degrees. */
    by(deg) { this.target = Math.max(0, Math.min(this.max, this.target + deg)); }
    reset() { this.pitch = this.target = 0; }

    /** Ease toward the wanted tilt. */
    update(dt) {
        this.pitch += (this.target - this.pitch) * (1 - Math.exp(-EASE * Math.min(0.1, dt)));
        if (Math.abs(this.target - this.pitch) < 0.01) this.pitch = this.target;
    }

    /** True while the view needs the larger, leaned-back canvas. */
    get on() { return this.target > 0 || this.pitch > 0.05; }

    css(frameH) { return `perspective(${Math.round(frameH * DEPTH)}px) rotateX(${this.pitch.toFixed(2)}deg)`; }

    /**
     * How far past the screen (CSS pixels) the canvas must reach, from the
     * middle of the screen, to cover it at every tilt up to MAX: above, below,
     * and the width at the far edge, as a multiple of the screen width.
     */
    static reach(frameH, max = MAX) {
        const p = frameH * DEPTH, half = frameH / 2;
        let above = half, below = half, wide = 1;
        for (let d = 0; d <= max; d++) {
            const c = Math.cos(d * DEG), s = Math.sin(d * DEG), up = half * p / (p * c - half * s);
            above = Math.max(above, up);
            below = Math.max(below, half * p / (p * c + half * s));
            wide = Math.max(wide, (p + up * s) / p);
        }
        return { above, below, wide };
    }

    /**
     * Where a point on the screen lands on the leaned-back canvas. (dx, dy) is
     * the point from the middle of the screen, in CSS pixels; the answer is
     * from the same middle, on the canvas before it is leaned back.
     */
    unproject(dx, dy, frameH) {
        if (this.pitch <= 0) return { x: dx, y: dy };
        const p = frameH * DEPTH, c = Math.cos(this.pitch * DEG), s = Math.sin(this.pitch * DEG);
        const v = dy * p / (p * c + dy * s);
        return { x: dx * (p - v * s) / p, y: v };
    }
}
