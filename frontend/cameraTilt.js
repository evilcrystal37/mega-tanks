/**
 * cameraTilt.js — Google-Maps-style camera pitch for the play canvas.
 *
 * A two-finger vertical swipe (trackpad wheel events, or two touches on a
 * touch screen) sets a target pitch. The shown pitch eases toward it.
 *
 * While pitched, the canvas becomes a larger "tilt buffer" that also covers
 * the far, wider part of the view, and CSS `perspective() rotateX()` leans it
 * back around the centre of the frame. The renderer lifts tall tiles inside
 * the canvas (see liftPx) so they read as blocks with front faces.
 */

export const MAX_PITCH_DEG = 45;
/** Camera distance, as a multiple of the frame height. Larger = flatter perspective. */
const PERSPECTIVE_FACTOR = 1.5;
/** Degrees of pitch per pixel of wheel delta. */
const WHEEL_DEG_PER_PX = 0.12;
/** Degrees of pitch per pixel of two-finger touch drag. */
const TOUCH_DEG_PER_PX = 0.25;
/** Easing speed (1/s) of the shown pitch toward the target. */
const EASE_RATE = 10;
/** Below this pitch (deg) with a zero target, the renderer returns to flat mode. */
const FLAT_EPSILON_DEG = 0.05;

/** Wall and tree heights, as a fraction of one cell. */
export const WALL_HEIGHT = 0.45;
export const TREE_HEIGHT = 0.75;

const DEG = Math.PI / 180;

export class CameraTilt {
    constructor() {
        this.pitch = 0;        // shown pitch, degrees
        this.target = 0;       // wanted pitch, degrees
        this._lastT = null;
        this._el = null;
        this._touch = null;
        this._onWheel = (ev) => this._handleWheel(ev);
        this._onTouchStart = (ev) => this._handleTouchStart(ev);
        this._onTouchMove = (ev) => this._handleTouchMove(ev);
        this._onTouchEnd = (ev) => this._handleTouchEnd(ev);
    }

    bind(el) {
        this.unbind();
        this._el = el;
        el.addEventListener("wheel", this._onWheel, { passive: false });
        el.addEventListener("touchstart", this._onTouchStart, { passive: false });
        el.addEventListener("touchmove", this._onTouchMove, { passive: false });
        el.addEventListener("touchend", this._onTouchEnd);
        el.addEventListener("touchcancel", this._onTouchEnd);
    }

    unbind() {
        const el = this._el;
        if (!el) return;
        el.removeEventListener("wheel", this._onWheel);
        el.removeEventListener("touchstart", this._onTouchStart);
        el.removeEventListener("touchmove", this._onTouchMove);
        el.removeEventListener("touchend", this._onTouchEnd);
        el.removeEventListener("touchcancel", this._onTouchEnd);
        this._el = null;
        this._touch = null;
    }

    reset() {
        this.pitch = 0;
        this.target = 0;
        this._lastT = null;
    }

    /** Advance the easing. Call once per frame. Returns the shown pitch (deg). */
    update(now = performance.now()) {
        const dt = this._lastT == null ? 0 : Math.min(0.1, (now - this._lastT) / 1000);
        this._lastT = now;
        const k = 1 - Math.exp(-EASE_RATE * dt);
        this.pitch += (this.target - this.pitch) * k;
        if (Math.abs(this.target - this.pitch) < 0.01) this.pitch = this.target;
        return this.pitch;
    }

    /** True while the renderer should use the tilt buffer. */
    get active() {
        return this.target > 0 || this.pitch > FLAT_EPSILON_DEG;
    }

    /** How far (canvas px) a thing of `height` cells lifts at the shown pitch. */
    liftPx(height, cell) {
        return Math.round(height * cell * Math.tan(this.pitch * DEG));
    }

    cssTransform(frameH) {
        const p = Math.round(frameH * PERSPECTIVE_FACTOR);
        return `perspective(${p}px) rotateX(${this.pitch.toFixed(2)}deg)`;
    }

    /**
     * Size and placement of the tilt buffer for a frame of frameW × frameH,
     * big enough to cover the frame at every pitch up to MAX_PITCH_DEG.
     * The pivot is the frame centre.
     *   width, height — canvas size
     *   left, top     — CSS position of the canvas inside the frame
     *   offX, offY    — where the frame's top-left lies inside the canvas
     *   originX, originY — CSS transform-origin inside the canvas
     */
    static bufferGeometry(frameW, frameH) {
        const p = frameH * PERSPECTIVE_FACTOR;
        const half = frameH / 2;
        let above = half, below = half, widthFactor = 1;
        for (let deg = 0; deg <= MAX_PITCH_DEG + 0.001; deg += 1) {
            const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
            // Plane distance above the pivot whose projection reaches the frame top.
            const up = half * p / (p * c - half * s);
            // Plane distance below the pivot whose projection reaches the frame bottom.
            const down = half * p / (p * c + half * s);
            above = Math.max(above, up);
            below = Math.max(below, down);
            // At the far edge things shrink, so the buffer must be wider there.
            widthFactor = Math.max(widthFactor, (p + up * s) / p);
        }
        const margin = 8;
        const width = Math.ceil(frameW * widthFactor) + margin * 2;
        const aboveI = Math.ceil(above) + margin;
        const height = aboveI + Math.ceil(below) + margin;
        const offX = Math.round((width - frameW) / 2);
        const offY = Math.round(aboveI - half);
        return {
            width, height, offX, offY,
            left: -offX, top: -offY,
            originX: width / 2, originY: aboveI,
        };
    }

    _setTarget(deg) {
        this.target = Math.max(0, Math.min(MAX_PITCH_DEG, deg));
    }

    _handleWheel(ev) {
        if (ev.ctrlKey) return; // pinch-zoom gesture, not a swipe
        ev.preventDefault();
        let dy = ev.deltaY;
        if (ev.deltaMode === 1) dy *= 16;
        else if (ev.deltaMode === 2) dy *= (this._el?.clientHeight ?? 600);
        // macOS natural scrolling: fingers up → deltaY > 0 → tilt further.
        this._setTarget(this.target + dy * WHEEL_DEG_PER_PX);
    }

    _handleTouchStart(ev) {
        if (ev.touches.length !== 2) { this._touch = null; return; }
        ev.preventDefault();
        this._touch = { startY: avgY(ev.touches), startTarget: this.target };
    }

    _handleTouchMove(ev) {
        if (!this._touch || ev.touches.length !== 2) return;
        ev.preventDefault();
        const dy = avgY(ev.touches) - this._touch.startY;
        // Fingers up (dy < 0) → tilt further, like Google Maps.
        this._setTarget(this._touch.startTarget - dy * TOUCH_DEG_PER_PX);
    }

    _handleTouchEnd(ev) {
        if (ev.touches.length < 2) this._touch = null;
    }
}

function avgY(touches) {
    return (touches[0].clientY + touches[1].clientY) / 2;
}
