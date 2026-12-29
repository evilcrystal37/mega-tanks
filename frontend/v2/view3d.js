/**
 * view3d.js — the world in real 3D, shown while the camera is tilted (a
 * two-finger swipe up in a game). Prototype.
 *
 * - The ground is the normal 2D drawing of the floor (grass, paths, water,
 *   floor blocks, the black hole, shots and sparks), used as a texture.
 * - Solid blocks are real cubes: their top and front pictures on the faces,
 *   lit from above, so each side is shaded differently.
 * - Creatures, the hero, trees, furniture and the mixer are upright cards with
 *   their usual pictures on them (as in Don't Starve), casting their shadows
 *   on the ground.
 * - The mouse points into the scene with a ray, so the hand, coins and
 *   grabbing work as on the flat view.
 * Uses three.js (lib/three.module.js, MIT licence), so it works offline.
 */
import * as THREE from "./lib/three.module.js";
import { W, H } from "./world.js";
import { AIR, B, BLOCKS, isMixer } from "./blocks.js";
import { T, RISE, IMG, CREATURE_TOP, MACHINE_W, MACHINE_H } from "./art.js";

const DEG = Math.PI / 180;
/** Camera height over the ground, as an angle: at the start of a tilt, and at the full tilt. */
const ELEV_START = 62, ELEV_END = 22; // ELEV_END at a 45° tilt; more tilt goes lower, down to ELEV_LOW
const ELEV_LOW = 14;
/** Fully tilted, the camera looks this many degrees above the hero, so the horizon and the sky come into view. */
const LOOK_UP = 10;
const FOV = 34, FOV_TILTED = 40;
/** The colour where the sky meets the ground; far ground fades into it. */
const HORIZON = "#cfe2e8";
const isTree = id => id === B.TREE || id === B.BLOSSOM;
/** Solid blocks drawn as cards, not cubes: they are not box-shaped. */
const NOT_CUBE = new Set([B.DOOR, B.FENCE, B.CACTUS, B.ROCK]);
const STANDING = new Set([B.TORCH, B.CAMPFIRE]);

function crop(img, sy, sh) {
    const cv = document.createElement("canvas");
    cv.width = img.width; cv.height = sh;
    cv.getContext("2d").drawImage(img, 0, sy, img.width, sh, 0, 0, img.width, sh);
    return pixelTexture(cv);
}
function pixelTexture(cv) {
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
/**
 * A thick card: the picture repeated in thin layers from back to front, one
 * tile deep before scaling, so a picture becomes a solid cut-out of itself
 * (like items in block games). The back layers are darker, so the top and
 * sides read as shaded. Stands on its bottom edge.
 */
const thickCards = new Map();
function thickCard(layers) {
    if (!thickCards.has(layers)) {
        const pos = [], uv = [], col = [], idx = [];
        for (let k = 0; k < layers; k++) {
            const z = layers === 1 ? 0 : -0.5 + k / (layers - 1), shade = k === layers - 1 ? 1 : 0.72 + 0.1 * k / layers, n = k * 4;
            pos.push(-0.5, 0, z, 0.5, 0, z, -0.5, 1, z, 0.5, 1, z);
            uv.push(0, 0, 1, 0, 0, 1, 1, 1);
            for (let v = 0; v < 4; v++) col.push(shade, shade, shade);
            idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        geo.setIndex(idx);
        thickCards.set(layers, geo);
    }
    return thickCards.get(layers);
}
/** How many layers a card `depth` tiles deep gets: about one per map pixel, so no gaps show. */
const layersFor = depth => Math.max(2, Math.min(16, Math.ceil(depth * T)));
const cardMaterial = map => ({ map, vertexColors: true, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
/** How deep things are, in tiles. */
const DEPTH = { tree: 0.7, bush: 0.6, torch: 0.15, campfire: 0.5, door: 0.25, fence: 0.15, cactus: 0.4, rock: 0.75, block: 0.6, creature: 0.35, mixer: 0.9 };
const DEPTH_OF = { [B.DOOR]: DEPTH.door, [B.FENCE]: DEPTH.fence, [B.CACTUS]: DEPTH.cactus, [B.ROCK]: DEPTH.rock, [B.TORCH]: DEPTH.torch, [B.CAMPFIRE]: DEPTH.campfire, [B.BUSH]: DEPTH.bush };

export class View3D {
    constructor(stage, before) {
        this.el = document.createElement("canvas");
        this.el.id = "view3d";
        Object.assign(this.el.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", display: "none", imageRendering: "pixelated" });
        before.after(this.el);
        this.gl = new THREE.WebGLRenderer({ canvas: this.el, antialias: false });
        this.gl.useLegacyLights = true; // light values that add up simply: ambient + sun = 1 on a top face
        this.gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
        this.scene = new THREE.Scene();
        this.haze = new THREE.Color(HORIZON);
        this.scene.background = this.haze.clone();
        this.scene.fog = new THREE.Fog(this.haze.clone(), 30, 90);
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);
        this.ambient = new THREE.AmbientLight(0xffffff, 0.58);
        this.sun = new THREE.DirectionalLight(0xffffff, 0.55);
        this.sun.position.set(0.45, 1, 0.75);
        this.scene.add(this.ambient, this.sun);

        // The ground: the 2D floor drawing of the whole map, as one texture.
        this.groundCv = document.createElement("canvas");
        this.groundCv.width = W * T; this.groundCv.height = H * T;
        this.groundCtx = this.groundCv.getContext("2d");
        this.groundCtx.imageSmoothingEnabled = false;
        this.groundTex = pixelTexture(this.groundCv);
        this.basics = []; // unlit materials, tinted at night
        const groundMat = this.basic({ map: this.groundTex });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), groundMat);
        ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2);
        // Past the map's edge the same grass goes on, fading into the haze. The size is an odd number of
        // maps across, so the repeated grass lines up with the map.
        this.outside = new THREE.Mesh(new THREE.PlaneGeometry(W * 15, H * 15), this.basic({ color: "#ffffff" }));
        this.outside.rotation.x = -Math.PI / 2; this.outside.position.set(W / 2, -0.02, H / 2);
        this.scene.add(ground, this.outside);
        this.sky();
        this.makeMarks();

        this.cubes = new Map();   // block id -> InstancedMesh
        this.cubeCells = new Map(); // InstancedMesh -> cell index of each instance
        this.cubeMats = new Map(); // block id -> its six materials
        this.cards = [];          // standing blocks: meshes, remade when the world changes
        this.imgTex = new Map();  // a block's picture -> its texture
        this.sprites = new Map(); // a creature (or other moving thing) -> its card
        this.version = -1;
        this.ray = new THREE.Raycaster();
    }

    basic(opts) { const m = new THREE.MeshBasicMaterial(opts); this.basics.push(m); return m; }

    // ── Marks on the map ──────────────────────────────────────────────

    /** A square for cells and a ring for creatures: where a carried thing lands, and the builder's place marker. */
    makeMarks() {
        const pic = draw => { const cv = document.createElement("canvas"); cv.width = cv.height = 32; draw(cv.getContext("2d")); return pixelTexture(cv); };
        const square = pic(c => { c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(0, 0, 32, 32); c.fillStyle = "#fff"; c.fillRect(0, 0, 32, 3); c.fillRect(0, 29, 32, 3); c.fillRect(0, 0, 3, 32); c.fillRect(29, 0, 3, 32); });
        const ring = pic(c => { c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(16, 16, 14, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.stroke(); });
        const flat = map => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }));
            m.renderOrder = 5; m.visible = false; this.scene.add(m);
            return m;
        };
        this.markSpot = flat(ring);
        // A block's place: a see-through block with bright edges, easy to see from any side.
        // Each side of the see-through block has a thick bright frame (lines in WebGL are always 1 pixel),
        // and the tile it stands on lights up under it.
        const framed = pic(c => { c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(0, 0, 32, 32); c.fillStyle = "#fff"; c.fillRect(0, 0, 32, 4); c.fillRect(0, 28, 32, 4); c.fillRect(0, 0, 4, 32); c.fillRect(28, 0, 4, 32); });
        const tile = pic(c => { c.fillStyle = "rgba(255,255,255,.6)"; c.fillRect(0, 0, 32, 32); c.fillStyle = "#fff"; c.fillRect(0, 0, 32, 5); c.fillRect(0, 27, 32, 5); c.fillRect(0, 0, 5, 32); c.fillRect(27, 0, 5, 32); });
        const ghostBox = () => {
            const geo = new THREE.BoxGeometry(1.04, 1, 1.04).translate(0, 0.5, 0);
            const box = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: framed, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
            box.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ transparent: true, fog: false, depthTest: false })));
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tile, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }));
            floor.position.y = 0.02;
            box.add(floor);
            box.renderOrder = 6; box.children[0].renderOrder = 7; floor.renderOrder = 5; box.visible = false;
            this.scene.add(box);
            return box;
        };
        this.markCell = ghostBox(); this.markGhost = ghostBox();
    }

    /** Show the marks the 2D renderer was given for this frame. */
    /** Show a see-through block at cell (x, y), standing on `level`, for block `id`, in `color`. */
    placeBox(box, x, y, level, id, color, pulse) {
        const img = IMG[id], tall = img && img.width === T && !isTree(id) ? Math.max(1, (img.height - T) / RISE) : 1;
        box.position.set(x + 0.5, level + 0.01, y + 0.5);
        box.scale.set(1, tall, 1);
        box.material.color.set(color); box.material.opacity = 0.75 * pulse;
        box.children[0].material.color.set(color); box.children[0].material.opacity = pulse;
        box.children[1].material.color.set(color); box.children[1].material.opacity = pulse;
        box.children[1].scale.y = 1 / tall; // the tile stays flat on a tall block's foot
    }

    updateMarks(r, g, t) {
        const { ghost, landing } = r.marks ?? {}, pulse = 0.85 + Math.sin(t * 6) * 0.15, yellow = new THREE.Color("#ffd23d");
        this.markCell.visible = landing?.kind === "cell";
        this.markSpot.visible = landing?.kind === "spot";
        if (landing?.kind === "cell") this.placeBox(this.markCell, landing.x, landing.y, landing.level, landing.id, yellow, pulse);
        if (landing?.kind === "spot") {
            this.markSpot.position.set(landing.x, 0.03, landing.y);
            this.markSpot.scale.set(landing.r * 2.6, 1, landing.r * 2.6);
            this.markSpot.material.color.copy(yellow); this.markSpot.material.opacity = pulse;
        }
        this.markGhost.visible = !!ghost;
        if (ghost) { // while building: on top of what is there, white if it can go, red if not, orange for the eraser
            const bad = !ghost.erase && g.placeProblem(ghost.x, ghost.y, ghost.id), same = g.world.get(ghost.x, ghost.y) === ghost.id;
            const level = ghost.erase ? Math.max(0, g.world.height(ghost.x, ghost.y) - 1) + (g.world.height(ghost.x, ghost.y) > 0 ? 1 : 0) : same || g.world.get(ghost.x, ghost.y) > AIR ? g.world.height(ghost.x, ghost.y) : 0;
            this.placeBox(this.markGhost, ghost.x, ghost.y, ghost.erase ? Math.max(0, level - 1) : level, ghost.erase ? g.world.get(ghost.x, ghost.y) : ghost.id,
                ghost.erase ? "#ffb13d" : bad && bad !== "same" ? "#ff5a45" : ghost.moving ? "#ffd23d" : "#ffffff", pulse);
        }
    }

    // ── The sky ───────────────────────────────────────────────────────

    /** The sky dome, mountains and hills on the horizon, clouds, the sun, the moon and stars. They move with the camera. */
    sky() {
        const canvas = (w, h, draw) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); return cv; };
        const behind = { fog: false, depthWrite: false };
        this.skyGroup = new THREE.Group();
        this.skyGroup.renderOrder = -10;

        // The dome: deep blue overhead, pale at the horizon. The canvas's middle row is the horizon.
        const dome = canvas(4, 512, (c, w, h) => {
            const gr = c.createLinearGradient(0, 0, 0, h);
            gr.addColorStop(0, "#2f6fc4"); gr.addColorStop(0.3, "#4f8fd8"); gr.addColorStop(0.43, "#8dbde6");
            gr.addColorStop(0.5, HORIZON); gr.addColorStop(1, HORIZON);
            c.fillStyle = gr; c.fillRect(0, 0, w, h);
        });
        const domeTex = new THREE.CanvasTexture(dome); domeTex.colorSpace = THREE.SRGBColorSpace;
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), this.basic({ map: domeTex, side: THREE.BackSide, ...behind }));
        sphere.renderOrder = -10;

        // Stars, shown at night.
        const pts = [];
        let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        for (let i = 0; i < 260; i++) {
            const a = rnd() * Math.PI * 2, up = Math.asin(0.05 + rnd() * 0.95);
            pts.push(Math.cos(up) * Math.cos(a) * 330, Math.sin(up) * 330, Math.cos(up) * Math.sin(a) * 330);
        }
        const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
        this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, ...behind }));
        this.stars.renderOrder = -9;

        // Mountains far away and green hills nearer: rings of pictures standing on the horizon. Their
        // shapes go round the circle a whole number of times, so the ring has no seam.
        const ridge = (cv, layers) => {
            const c = cv.getContext("2d"), w = cv.width, h = cv.height;
            for (const L of layers) {
                c.fillStyle = L.color;
                for (let x = 0; x < w; x += 4) {
                    const u = x / w * Math.PI * 2;
                    let y = 0;
                    L.waves.forEach(([n, a, ph]) => { y += Math.sin(u * n + ph) * a; });
                    const top = Math.round((h * L.base - y * h) / 4) * 4; // in steps of 4 pixels, like the game's art
                    c.fillRect(x, top, 4, h - top);
                    if (L.snow && top < h * L.snow) { c.fillStyle = "#eef3f6"; c.fillRect(x, top, 4, 8); c.fillStyle = L.color; }
                }
            }
            const fade = c.createLinearGradient(0, h * 0.55, 0, h); // the foot fades into the haze, like the ground
            fade.addColorStop(0, "rgba(207,226,232,0)"); fade.addColorStop(1, HORIZON);
            c.fillStyle = fade; c.fillRect(0, 0, w, h);
        };
        const ring = (radius, height, cv) => {
            const tex = pixelTexture(cv); tex.wrapS = THREE.RepeatWrapping;
            const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 64, 1, true).translate(0, height / 2 - 1, 0),
                this.basic({ map: tex, transparent: true, side: THREE.BackSide, ...behind }));
            m.renderOrder = -8;
            return m;
        };
        const far = canvas(2048, 128, () => {}); ridge(far, [
            { color: "#8fa4bd", base: 0.55, snow: 0.3, waves: [[5, 0.16, 0.3], [11, 0.1, 1.7], [23, 0.06, 0.2], [41, 0.03, 2.2]] },
            { color: "#7e96ae", base: 0.42, waves: [[7, 0.1, 2.1], [17, 0.06, 0.6], [37, 0.03, 1.1]] },
        ]);
        const near = canvas(2048, 64, () => {}); ridge(near, [
            { color: "#6f9a63", base: 0.45, waves: [[9, 0.12, 1.2], [19, 0.07, 0.4], [47, 0.03, 2.6]] },
            { color: "#5c8752", base: 0.3, waves: [[13, 0.1, 0.9], [29, 0.05, 1.9]] },
        ]);
        this.mountains = ring(300, 34, far);
        this.hills = ring(150, 8, near); this.hills.renderOrder = -7;

        // Sun and moon.
        const disc = (inner, outer, r) => canvas(64, 64, c => {
            const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
            gr.addColorStop(0, inner); gr.addColorStop(r, inner); gr.addColorStop(r + 0.05, outer); gr.addColorStop(1, "rgba(255,255,255,0)");
            c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
        });
        const glow = cv => { const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, ...behind })); };
        this.sun = glow(disc("#fff8d8", "rgba(255,240,180,.35)", 0.32)); this.sun.scale.set(46, 46, 1);
        this.moon = glow(disc("#f1f1ff", "rgba(200,210,255,.25)", 0.26)); this.moon.scale.set(36, 36, 1);
        for (const s of [this.sun, this.moon]) s.renderOrder = -9;

        // Blocky clouds, drifting slowly.
        this.clouds = [];
        for (let i = 0; i < 14; i++) {
            const cv = canvas(64, 24, c => {
                const puff = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
                const n = 3 + Math.floor(rnd() * 3);
                for (let k = 0; k < n; k++) {
                    const x = 4 + Math.floor(rnd() * 32 / 4) * 4, w = 16 + Math.floor(rnd() * 4) * 4, y = 4 + Math.floor(rnd() * 2) * 4;
                    puff(x, y + 4, w, 20 - y - 4, "#dfe8f0"); puff(x, y, w, 8, "#ffffff");
                }
            });
            const tex = pixelTexture(cv);
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.92, ...behind }));
            const size = 30 + rnd() * 30;
            sp.scale.set(size, size * 24 / 64, 1);
            sp.userData = { a: rnd() * Math.PI * 2, r: 150 + rnd() * 110, y: 45 + rnd() * 45, speed: (0.6 + rnd()) * 0.004 };
            sp.renderOrder = -9;
            this.clouds.push(sp);
        }
        this.skyGroup.add(sphere, this.stars, this.mountains, this.hills, this.sun, this.moon, ...this.clouds);
        this.scene.add(this.skyGroup);
    }

    /** Keep the sky around the camera; drift the clouds; night brings the moon and stars. */
    updateSky(g, dt, dark) {
        const c = this.camera.position;
        this.skyGroup.position.set(c.x, 0, c.z);
        for (const s of this.clouds) {
            const u = s.userData; u.a += u.speed * dt;
            s.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r);
            s.material.color.setScalar(1 - dark * 0.78);
            s.material.opacity = 0.92 * (1 - dark * 0.5);
        }
        // Sun and moon low in the north (ahead of the camera), a little to the side.
        this.sun.position.set(-90, 50, -270); this.moon.position.set(100, 46, -270);
        this.sun.material.opacity = Math.max(0, 1 - dark * 2.5); this.moon.material.opacity = Math.min(1, dark * 1.6);
        this.stars.material.opacity = Math.max(0, Math.min(1, (dark - 0.15) * 2));
        // The grass past the map's edge: the world's own ground, snowy when it snows.
        const base = g.snow > 0.5 && this.r.ground?.snow ? this.r.ground.snow : this.r.ground?.grass;
        if (base && base !== this.outsideFrom) {
            this.outsideFrom = base;
            const tex = new THREE.CanvasTexture(base);
            tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(15, 15);
            this.outside.material.map?.dispose();
            this.outside.material.map = tex; this.outside.material.needsUpdate = true;
        }
    }

    show(on) { this.el.style.display = on ? "block" : "none"; }

    /** How high the camera looks down from, in degrees, for a tilt of 0..max. */
    static elevation(pitch) { return Math.max(ELEV_LOW, ELEV_START + (ELEV_END - ELEV_START) * pitch / 45); }
    /** How many degrees above the hero the camera looks, for a tilt: only near the full tilt, so the sky comes in last. */
    static lookUp(pitch) { const k = Math.max(0, Math.min(1, (pitch / 45 - 0.2) / 0.8)); return LOOK_UP * k * k * (3 - 2 * k); }
    /** How much taller cards are than their picture, so they keep their flat-view size on screen. */
    static stretch(elev) { return Math.max(1, Math.tan(elev * DEG)); }

    // ── The world's blocks ────────────────────────────────────────────

    cubeMaterials(id) {
        if (!this.cubeMats.has(id)) {
            const img = IMG[id], top = crop(img, 0, T), front = crop(img, T, img.height - T);
            const lit = map => new THREE.MeshLambertMaterial({ map });
            const side = lit(front), up = lit(top);
            this.cubeMats.set(id, [side, side, up, up, side, side]); // +x, −x, top, bottom, front, back
        }
        return this.cubeMats.get(id);
    }

    imageTexture(img) {
        if (!this.imgTex.has(img)) this.imgTex.set(img, pixelTexture(img));
        return this.imgTex.get(img);
    }

    /** A thick card with a fixed picture, standing with its bottom middle at (x, y) in tiles, `depth` tiles deep. */
    staticCard(img, x, y, depth = DEPTH.block) {
        if (!this.cardMats) this.cardMats = new Map();
        if (!this.cardMats.has(img)) this.cardMats.set(img, this.basic(cardMaterial(this.imageTexture(img))));
        const mesh = new THREE.Mesh(thickCard(layersFor(depth)), this.cardMats.get(img));
        mesh.userData.size = [img.width / T, img.height / T, depth];
        mesh.position.set(x, 0, y - depth / 2); // its front stays where the flat picture was
        this.scene.add(mesh);
        this.cards.push(mesh);
    }

    /** Remake the cubes and the standing blocks after the world changed. */
    rebuild(world) {
        for (const m of this.cubes.values()) { this.scene.remove(m); m.dispose(); }
        this.cubes.clear(); this.cubeCells.clear();
        for (const m of this.cards) this.scene.remove(m); // their materials are kept, one for each picture
        this.cards = [];
        const cells = new Map();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const id = world.get(x, y);
            if (id <= AIR) continue;
            const d = BLOCKS[id];
            if (isMixer(id)) continue; // drawn with its own card, as it moves and lights up
            if (isTree(id)) { this.staticCard(IMG[id], x + 0.5, y + 1 - 0.05 + DEPTH.tree / 2, DEPTH.tree); continue; } // the trunk in the middle of its cell
            if (STANDING.has(id)) { this.staticCard(IMG[id], x + 0.5, y + 0.9, DEPTH_OF[id]); continue; }
            if (id === B.BUSH) { this.staticCard(IMG[B.BUSH], x + 0.5, y + 0.85 + DEPTH.bush / 2, DEPTH.bush); continue; }
            if (!d.solid) continue;
            const img = IMG[id];
            if (NOT_CUBE.has(id) || !img || img.width !== T) { this.staticCard(img, x + 0.5, y + 0.95, DEPTH_OF[id] ?? DEPTH.block); continue; }
            if (!cells.has(id)) cells.set(id, []);
            for (let k = 0; k < world.height(x, y); k++) cells.get(id).push([y * W + x, k]); // a wall built up: a cube for each block
        }
        // A box per block: one tile for walls; taller pictures (fridge, wardrobe) make taller boxes.
        const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m4 = new THREE.Matrix4();
        for (const [id, list] of cells) {
            const tall = (IMG[id].height - T) / RISE;
            const mesh = new THREE.InstancedMesh(box, this.cubeMaterials(id), list.length);
            list.forEach(([i, level], k) => mesh.setMatrixAt(k, m4.makeScale(1, tall, 1).setPosition(i % W + 0.5, level, Math.floor(i / W) + 0.5)));
            mesh.instanceMatrix.needsUpdate = true;
            this.scene.add(mesh);
            this.cubes.set(id, mesh);
            this.cubeCells.set(mesh, list.map(([i]) => i));
        }
        this.version = world.version;
    }

    // ── Moving things: cards redrawn every frame ──────────────────────

    /** The card for `key`, with a canvas at least w × h. */
    sprite(key, w, h, depth = DEPTH.creature) {
        let s = this.sprites.get(key);
        if (!s || s.cv.width < w || s.cv.height < h || s.depth !== depth) {
            if (s) { this.scene.remove(s.mesh); s.tex.dispose(); s.mesh.material.dispose(); this.basics.splice(this.basics.indexOf(s.mesh.material), 1); }
            const cv = document.createElement("canvas");
            cv.width = Math.ceil(w / 32) * 32; cv.height = Math.ceil(h / 32) * 32;
            const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
            const tex = pixelTexture(cv);
            const mesh = new THREE.Mesh(thickCard(layersFor(depth)), this.basic(cardMaterial(tex)));
            this.scene.add(mesh);
            s = { cv, ctx, tex, mesh, depth };
            this.sprites.set(key, s);
        }
        s.used = true;
        return s;
    }

    /**
     * Draw one moving thing on its card. `draw` is the 2D renderer's own
     * drawing (in map pixels); the card stands at its feet (fx, fy, in map
     * pixels) and is `h` pixels tall.
     */
    card(r, key, fx, fy, h, w, draw, depth = DEPTH.creature) {
        const pad = 3, s = this.sprite(key, w, h + pad, depth), { cv, ctx } = s;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(1, 0, 0, 1, Math.round(cv.width / 2 - fx), Math.round(cv.height - pad - fy));
        const keep = r.c; r.c = ctx;
        try { draw(); } finally { r.c = keep; ctx.globalAlpha = 1; }
        s.tex.needsUpdate = true;
        s.mesh.userData.size = [cv.width / T, cv.height / T, depth];
        s.mesh.userData.sink = pad / T;
        s.mesh.position.set(fx / T, 0, fy / T + 0.02 - depth / 2); // its front at its feet
    }

    // ── A frame ───────────────────────────────────────────────────────

    /** Draw the frame. `r` is the 2D Renderer, whose drawing code paints the ground and the cards. */
    draw(r, g, dt, t, pitch) {
        const stage = this.el.parentElement.getBoundingClientRect();
        const w = Math.max(1, Math.round(stage.width)), h = Math.max(1, Math.round(stage.height));
        if (this.el.width !== Math.round(w * this.gl.getPixelRatio()) || this.el.height !== Math.round(h * this.gl.getPixelRatio())) this.gl.setSize(w, h, false);
        if (g.world.version !== this.version || this.world !== g.world) { this.world = g.world; this.rebuild(g.world); }

        // Camera: looking down at the hero from the south, lower as the tilt grows.
        const elev = View3D.elevation(pitch), lift = View3D.stretch(elev);
        this.elev = elev;
        const tx = r.cam.x / T, tz = (r.cam.y + 8) / T;
        const span = r.fh / T; // tiles from top to bottom on the flat view
        const dist = span * 0.5 / Math.tan(FOV / 2 * DEG) * 1.05;
        this.r = r;
        this.camera.aspect = w / h;
        this.camera.fov = FOV + (FOV_TILTED - FOV) * Math.min(1, pitch / 45);
        this.camera.position.set(tx, Math.sin(elev * DEG) * dist, tz + Math.cos(elev * DEG) * dist);
        // Look at the hero, then raise the view a little: the hero moves down the screen and the horizon shows.
        const look = (elev - View3D.lookUp(pitch)) * DEG;
        this.camera.lookAt(tx, this.camera.position.y - Math.tan(look) * Math.cos(elev * DEG) * dist, tz);
        this.camera.updateProjectionMatrix();
        // The haze thickens toward the hills, so the grass reaches them and the map's far side stays clear.
        this.scene.fog.near = dist * 1.1; this.scene.fog.far = 150;

        // The ground, then everything standing (whose shadows land on the ground), then sparks and shots.
        r.paintGround(g, dt, t, this.groundCtx, () => this.standing(r, g, t));
        this.groundTex.needsUpdate = true;

        // Standing blocks and cards: upright, a little taller so they keep their flat-view size.
        for (const m of this.cards) { const [sw, sh, sd] = m.userData.size; m.scale.set(sw, sh * lift, sd); }
        for (const [key, s] of this.sprites) {
            if (!s.used) { this.scene.remove(s.mesh); s.tex.dispose(); s.mesh.material.dispose(); this.basics.splice(this.basics.indexOf(s.mesh.material), 1); this.sprites.delete(key); continue; }
            s.used = false;
            const [sw, sh, sd] = s.mesh.userData.size;
            s.mesh.scale.set(sw, sh * lift, sd);
            s.mesh.position.y = -s.mesh.userData.sink * lift;
        }

        // Night: darker and bluer; the haze darkens with it.
        // Worked out in screen colour (sRGB), like the flat view's night veil, so it is just as dark.
        const dark = r.darkness(g), S = THREE.SRGBColorSpace;
        const tint = new THREE.Color().setRGB(1 - dark * 0.86, 1 - dark * 0.84, 1 - dark * 0.62, S);
        for (const m of this.basics) m.color.copy(tint);
        const lin = (1 - dark * 0.8) ** 2.2;
        this.ambient.intensity = 0.58 * lin; this.sun.intensity = 0.55 * lin;
        // The sky is tinted like everything else, so the far ground still fades into the horizon's colour.
        const sky = this.haze.clone().multiply(tint);
        this.scene.background.copy(sky); this.scene.fog.color.copy(sky);
        this.updateSky(g, dt, dark);
        this.updateMarks(r, g, t);
        this.gl.render(this.scene, this.camera);
    }

    /** Every moving thing, on its own card. */
    standing(r, g, t) {
        const p = g.player, card = (e, key, top, draw) => {
            const h = Math.ceil(top * 1.25 + Math.max(0, e.z ?? 0) * T + 26);
            const w = Math.max(56, Math.ceil(h * 1.15));
            this.card(r, key, e.x * T, e.y * T, Math.min(900, h), Math.min(900, w), draw);
        };
        if (p.riding && p.climb) card(p.riding, "climber", 60, () => r.climber(g, p, t));
        else if (!p.dead && g.mode !== "build" && !p.riding) card(p, p, 30, () => r.hero(g, p));
        for (const z of g.zombies) card(z, z, z.type === "brute" ? 37 : 28, () => r.zombie(z));
        for (const e of g.creatures) {
            if (e.buried) continue; // drawn on the ground
            const top = e.type === "mutant" || e.type === "legend" ? (e.top ?? 40) : CREATURE_TOP[e.type] ?? 28;
            card(e, e, top, () => r.creature(g, e, t));
        }
        for (const k of g.pickups) card(k, k, 16, () => r.pickup(k, t));
        const m = g.mixer;
        if (m) this.card(r, "mixer", m.x * T, (m.y + 0.5) * T, MACHINE_H + 22, MACHINE_W + 30, () => r.mixer(g, g.world.get(Math.floor(m.x), Math.floor(m.y)), t), DEPTH.mixer);
    }

    /** The point on the map under a mouse position, in tiles (a block's cell if a cube is under it), or null. */
    pick(clientX, clientY) {
        const rc = this.el.getBoundingClientRect();
        if (clientX < rc.left || clientY < rc.top || clientX >= rc.right || clientY >= rc.bottom) return null;
        const ndc = new THREE.Vector2((clientX - rc.left) / rc.width * 2 - 1, -((clientY - rc.top) / rc.height) * 2 + 1);
        this.ray.setFromCamera(ndc, this.camera);
        const hit = this.ray.intersectObjects([...this.cubes.values()], false)[0];
        if (hit && hit.instanceId != null) { const i = this.cubeCells.get(hit.object)[hit.instanceId]; return { x: i % W + 0.5, y: Math.floor(i / W) + 0.5 }; }
        const o = this.ray.ray.origin, d = this.ray.ray.direction;
        if (d.y >= -1e-6) return null;
        const k = -o.y / d.y;
        return { x: o.x + d.x * k, y: o.z + d.z * k };
    }

    /** How much further from its feet the mouse finds a creature's head, compared with the flat view. */
    get reach() { return View3D.stretch(this.elev ?? ELEV_START) / Math.tan((this.elev ?? ELEV_START) * DEG); }
}
