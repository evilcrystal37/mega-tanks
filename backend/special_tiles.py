"""
special_tiles.py — Behaviour of the special 1-cell tiles:

* wormholes (orange / blue pairs, linked in reading order)
* prism (splits a bullet into three)
* mimic brick (looks like a brick, wakes up and chases the player side)
* gum blob (swallows bullets, bursts on the 5th)
* tilt plates (tilt the whole arena for 3 seconds)

The engine ticks at 60 Hz (TICK_INTERVAL = 1/60), so 3 seconds = 180 ticks.
State lives here; GameEngine calls the hooks and exports `export_state()` to clients.
"""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, Optional

from .bullet import Bullet
from .map_model import GRID_HEIGHT, GRID_WIDTH
from .tile_registry import (
    EMPTY,
    GUM_BLOB,
    MIMIC_BRICK,
    TILT_PLATE_DIRS,
    WORMHOLE_IDS,
    get_tile,
)

if TYPE_CHECKING:
    from .game_engine import GameEngine

TANK_HALF = 0.499

DIRS = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

# Prism / gum
SPLIT_GROUP_TICKS = 10      # bullets of one split / burst do not collide with each other
MAX_SPLITS = 2              # a bullet lineage splits at most this many times
GUM_CAPACITY = 5
GUM_EXTRA_OFFSET = 0.7      # start offset of the 5th burst bullet
GUM_STICKY_TICKS = 300      # 5 s
GUM_STICKY_MIN_MULT = 0.35  # tank speed factor right after the burst; fades back to 1.0

# Mimic
MIMIC_WAKE_RANGE = 2.5      # centre distance (max of row/col) that sets off the tell
MIMIC_ALERT_TICKS = 60      # blink for 1 s, then wake
MIMIC_MOVE_INTERVAL = 18

# Tilt (engine runs at 60 ticks per second)
TILT_TICKS = 180            # 3 s
TILT_REST_TICKS = 600       # 10 s of rest after the tilt ends
TILT_PUSH = 0.05            # tiles per tick for tanks and bullets
TILT_CREATURE_INTERVAL = 15  # ticks between one-cell steps for creatures


def _in_bounds(r: int, c: int) -> bool:
    return 0 <= r < GRID_HEIGHT and 0 <= c < GRID_WIDTH


class SpecialTiles:
    def __init__(self, engine: "GameEngine") -> None:
        self.engine = engine
        # wormholes: tanks that just warped and must step off first
        self.warp_block: set[str] = set()
        # mimic: id -> {"cells": set of (r, c), "under": {cell: tile}, "awake", "alert", "move_timer"}
        self.mimics: dict[int, dict] = {}
        self._mimic_seq = 0
        self._last_scan: Optional[int] = None
        # tilt
        self.tilt_ticks: int = 0
        self.tilt_dir: Optional[str] = None
        self.plate_rest: dict[tuple[int, int], int] = {}
        # gum blob: stored bullets and count per 2x2 block (key = block's top-left cell)
        self.gum_counts: dict[tuple[int, int], int] = {}
        self.gum_stored: dict[tuple[int, int], list[tuple[str, bool]]] = {}
        self.gum_last_dir: dict[tuple[int, int], str] = {}
        self.gum_sticky: dict[tuple[int, int], int] = {}

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _movers(self) -> list:
        tanks = list(self.engine._get_all_tanks(alive_only=True))
        tanks += [t.companion for t in list(tanks) if t.companion and t.companion.alive]
        return tanks

    def _owner_tank(self, owner_id: str):
        e = self.engine
        if e.player and e.player.id == owner_id:
            return e.player
        if e.player and e.player.companion and e.player.companion.id == owner_id:
            return e.player.companion
        for en in e.enemies.values():
            if en.id == owner_id:
                return en
            if en.companion and en.companion.id == owner_id:
                return en.companion
        for t in e.turrets.values():
            if t.id == owner_id:
                return t
        return None

    def _bump_active_bullets(self, owner_id: str, n: int) -> None:
        tank = self._owner_tank(owner_id)
        if tank is not None:
            tank.active_bullets += n

    def _sound(self, name: str) -> None:
        self.engine.events.append({"type": "sound", "sound": name})

    # ------------------------------------------------------------------
    # Per-tick hook (called from GameEngine._tick)
    # ------------------------------------------------------------------

    def tick(self) -> None:
        self._tick_wormholes()
        self._tick_tilt()
        self._tick_mimics()
        for cell in list(self.gum_sticky):
            self.gum_sticky[cell] -= 1
            if self.gum_sticky[cell] <= 0:
                del self.gum_sticky[cell]

    # ------------------------------------------------------------------
    # Wormholes
    # ------------------------------------------------------------------

    @staticmethod
    def _block_origin(r: int, c: int) -> tuple[int, int]:
        return (r - r % 2, c - c % 2)

    def _wormhole_block_cells(self, tid: int, origin: tuple[int, int]) -> list[tuple[int, int]]:
        grid = self.engine.grid
        out = []
        for dr in range(2):
            for dc in range(2):
                rr, cc = origin[0] + dr, origin[1] + dc
                if _in_bounds(rr, cc) and grid[rr][cc] == tid:
                    out.append((rr, cc))
        return out

    def wormhole_partner(self, r: int, c: int) -> Optional[tuple[int, int]]:
        """Exit cell for a wormhole cell at (r, c). Each even-aligned 2x2 block of one colour is
        one portal; blocks are paired in reading order of their origin (1st with 2nd, 3rd with
        4th, ...). The exit keeps the offset inside the block; if that cell is not a wormhole
        cell, the nearest wormhole cell of the partner block is used. None = no partner (inert)."""
        grid = self.engine.grid
        tid = grid[r][c]
        if tid not in WORMHOLE_IDS:
            return None
        origins = sorted({
            self._block_origin(rr, cc)
            for rr in range(GRID_HEIGHT) for cc in range(GRID_WIDTH) if grid[rr][cc] == tid
        })
        mine = self._block_origin(r, c)
        other = origins.index(mine) ^ 1
        if other >= len(origins):
            return None
        po = origins[other]
        want = (po[0] + (r - mine[0]), po[1] + (c - mine[1]))
        cells = self._wormhole_block_cells(tid, po)
        if want in cells:
            return want
        return min(cells, key=lambda x: (x[0] - want[0]) ** 2 + (x[1] - want[1]) ** 2)

    def _find_exit_position(self, tank, dest: tuple[int, int], offset: tuple[float, float]):
        dr, dc = dest
        e = self.engine
        # 1. same position inside the cell as the entry
        cand = (dr + offset[0], dc + offset[1])
        if e._can_move_to(cand[0], cand[1], tank):
            return cand
        # 2. centre of the partner cell, then the nearest free cell of the partner block
        block = self._wormhole_block_cells(e.grid[dr][dc], self._block_origin(dr, dc))
        block.sort(key=lambda x: (x[0] - dr) ** 2 + (x[1] - dc) ** 2)
        for rr, cc in block:
            if e._can_move_to(rr + 0.5, cc + 0.5, tank):
                return (rr + 0.5, cc + 0.5)
        # 3. nearest free cell overall
        best = None
        best_d = None
        for rr in range(dr - 4, dr + 5):
            for cc in range(dc - 4, dc + 5):
                if not _in_bounds(rr, cc) or (rr, cc) in block:
                    continue
                d = (rr - dr) ** 2 + (cc - dc) ** 2
                if best_d is not None and d >= best_d:
                    continue
                if e._can_move_to(rr + 0.5, cc + 0.5, tank):
                    best, best_d = (rr + 0.5, cc + 0.5), d
        return best

    def _tick_wormholes(self) -> None:
        grid = self.engine.grid
        for tank in self._movers():
            if tank.airborne_ticks > 0:
                continue
            r, c = int(tank.row), int(tank.col)
            if _in_bounds(r, c) and grid[r][c] in WORMHOLE_IDS:
                if tank.id in self.warp_block:
                    continue  # still standing on the exit: step off first
                dest = self.wormhole_partner(r, c)
                if dest is None:
                    continue
                pos = self._find_exit_position(tank, dest, (tank.row - r, tank.col - c))
                if pos is not None:
                    tank.row, tank.col = pos
                    self.warp_block.add(tank.id)
                    self._sound("powerup-appear")
            else:
                self.warp_block.discard(tank.id)

    # ------------------------------------------------------------------
    # Bullets: wormhole travel, prism split, gum swallow
    # ------------------------------------------------------------------

    def bullet_step(self, b: Bullet) -> None:
        """Called once per bullet per tick after it moved."""
        r, c = int(b.row), int(b.col)
        cell = (r, c)
        if b.split_from is not None and b.split_from != cell:
            b.split_from = None
        if not _in_bounds(r, c):
            return
        if b.warp_ignore is not None:
            if b.warp_ignore == self._block_origin(r, c):
                return  # still inside the exit block
            b.warp_ignore = None
        if self.engine.grid[r][c] not in WORMHOLE_IDS:
            return
        dest = self.wormhole_partner(r, c)
        if dest is None:
            return
        # Same offset inside the cell, same direction; ignore the exit portal until it leaves.
        b.row, b.col = dest[0] + (b.row - r), dest[1] + (b.col - c)
        b.warp_ignore = self._block_origin(*dest)

    def bullet_hits_prism(self, b: Bullet, r: int, c: int) -> bool:
        """True when the bullet lives on (it passed through / split). False means the
        prism treats it like a wall (grenades, or a lineage that already split too often)."""
        if b.is_grenade or b.is_missile:
            return False
        if b.split_from == (r, c):
            return True
        if b.split_count >= MAX_SPLITS:
            return False
        gid = b.group_id or uuid.uuid4().hex[:8]
        b.group_id = gid
        b.group_ticks = SPLIT_GROUP_TICKS
        b.split_from = (r, c)
        b.split_count += 1
        sides = ("left", "right") if b.direction in ("up", "down") else ("up", "down")
        for d in sides:
            nb = Bullet(
                owner_id=b.owner_id,
                is_player=b.is_player,
                row=r + 0.5,
                col=c + 0.5,
                direction=d,
                speed=b.speed,
                power=b.power,
                ttl=b.ttl,
                crush_bricks=b.crush_bricks,
                split_from=(r, c),
                split_count=b.split_count,
                group_id=gid,
                group_ticks=SPLIT_GROUP_TICKS,
            )
            self.engine.bullets[nb.id] = nb
        self._bump_active_bullets(b.owner_id, 2)
        self._sound("hit-steel")
        return True

    @staticmethod
    def gum_block(r: int, c: int) -> tuple[int, int]:
        """Top-left cell of the 2x2 block a gum cell belongs to (editor blocks are even-aligned)."""
        return (r - r % 2, c - c % 2)

    def gum_absorb(self, b: Bullet, r: int, c: int) -> None:
        """Swallow the bullet and free the shooter's slot now (decrement, as
        _on_bullet_gone does; grenade blasts are skipped). Burst bullets count
        against their owner again (+1 each), so the limit stays correct.
        One count per 2x2 block, keyed by the block's top-left cell."""
        cell = self.gum_block(r, c)
        b.alive = False
        owner = self._owner_tank(b.owner_id)
        if owner is not None:
            owner.active_bullets = max(0, owner.active_bullets - 1)
        stored = self.gum_stored.setdefault(cell, [])
        stored.append((b.owner_id, b.is_player))
        self.gum_last_dir[cell] = b.direction
        self.gum_counts[cell] = len(stored)
        self._sound("hit-brick")
        if len(stored) >= GUM_CAPACITY:
            self._gum_burst(cell)

    def _gum_burst(self, cell: tuple[int, int]) -> None:
        r, c = cell
        e = self.engine
        stored = self.gum_stored.pop(cell, [])
        last = self.gum_last_dir.pop(cell, "up")
        self.gum_counts.pop(cell, None)
        dirs = ["up", "down", "left", "right", last]
        gid = uuid.uuid4().hex[:8]
        for i, (owner_id, is_player) in enumerate(stored[:GUM_CAPACITY]):
            # The 5th bullet shares a direction with a cardinal one: start it 0.7 tiles
            # further along so the two never sit within 0.6 tiles (bullet-bullet kill).
            off = GUM_EXTRA_OFFSET if i == 4 else 0.0
            dr, dc = DIRS[dirs[i]]
            nb = Bullet(
                owner_id=owner_id,
                is_player=is_player,
                row=r + 1.0 + dr * off,   # centre of the 2x2 block
                col=c + 1.0 + dc * off,
                direction=dirs[i],
                group_id=gid,
                group_ticks=SPLIT_GROUP_TICKS,
            )
            e.bullets[nb.id] = nb
            self._bump_active_bullets(owner_id, 1)
        for dr in range(2):
            for dc in range(2):
                if _in_bounds(r + dr, c + dc) and e.grid[r + dr][c + dc] == GUM_BLOB:
                    e.grid[r + dr][c + dc] = EMPTY
        # Sticky floor: the block plus a one-cell ring around it (4x4)
        for dr in range(-1, 3):
            for dc in range(-1, 3):
                if _in_bounds(r + dr, c + dc):
                    self.gum_sticky[(r + dr, c + dc)] = GUM_STICKY_TICKS
        e._add_explosion(r + 1.0, c + 1.0)
        self._sound("enemy-explosion")

    def sticky_mult(self, r: int, c: int) -> float:
        t = self.gum_sticky.get((r, c))
        if not t:
            return 1.0
        return 1.0 - (1.0 - GUM_STICKY_MIN_MULT) * (t / GUM_STICKY_TICKS)

    # ------------------------------------------------------------------
    # Tilt plates
    # ------------------------------------------------------------------

    def _tick_tilt(self) -> None:
        e = self.engine
        for cell in list(self.plate_rest):
            self.plate_rest[cell] -= 1
            if self.plate_rest[cell] <= 0:
                del self.plate_rest[cell]

        if self.tilt_ticks > 0:
            self._push_everything(self.tilt_dir)
            self.tilt_ticks -= 1
            if self.tilt_ticks == 0:
                self.tilt_dir = None
                e.events.append({"type": "tilt_end"})
            return

        for tank in self._movers():
            if tank.airborne_ticks > 0:
                continue
            r, c = int(tank.row), int(tank.col)
            if not _in_bounds(r, c):
                continue
            direction = TILT_PLATE_DIRS.get(e.grid[r][c])
            if direction and (r, c) not in self.plate_rest:
                self.plate_rest[(r, c)] = TILT_TICKS + TILT_REST_TICKS
                self.tilt_ticks = TILT_TICKS
                self.tilt_dir = direction
                e.events.append({"type": "tilt", "dir": direction, "ticks": TILT_TICKS})
                self._sound("powerup-appear")
                return

    def _push_everything(self, direction: str) -> None:
        e = self.engine
        dr, dc = DIRS[direction]
        for tank in self._movers():
            if tank.airborne_ticks > 0:
                continue
            nr, nc = tank.row + dr * TILT_PUSH, tank.col + dc * TILT_PUSH
            if e._can_move_to(nr, nc, tank):
                tank.row, tank.col = nr, nc
        for b in e.bullets.values():
            if not b.alive or b.is_missile:
                continue
            nr, nc = b.row + dr * TILT_PUSH, b.col + dc * TILT_PUSH
            r, c = int(nr), int(nc)
            if _in_bounds(r, c) and not get_tile(e.grid[r][c]).bullet_solid:
                b.row, b.col = nr, nc
        if self.tilt_ticks % TILT_CREATURE_INTERVAL == 0:
            for m in [m for m in self.mimics.values() if m["awake"]]:
                self._mimic_step(m, direction)
            ctrl = e.mobile_tile_ctrl
            for ent in list(ctrl.entities):
                if ctrl._can_shift(ent, direction):
                    sr, sc = DIRS[direction]
                    ctrl._apply_shift(ent, {(rr + sr, cc + sc) for (rr, cc) in ent["cells"]})

    # ------------------------------------------------------------------
    # Mimic brick (one mimic per 2x2 block; the whole footprint wakes, moves and breaks together)
    # ------------------------------------------------------------------

    def _new_mimic(self, cells: set) -> dict:
        self._mimic_seq += 1
        return {
            "id": self._mimic_seq,
            "cells": set(cells),
            "under": {cell: EMPTY for cell in cells},
            "awake": False,
            "alert": 0,
            "move_timer": MIMIC_MOVE_INTERVAL,
        }

    def mimic_for_cell(self, r: int, c: int) -> Optional[dict]:
        for m in self.mimics.values():
            if (r, c) in m["cells"]:
                return m
        return None

    def refresh_mimics(self) -> None:
        """Sync mimic entries with the grid: drop destroyed cells, adopt new mimic blocks."""
        grid = self.engine.grid
        for mid in list(self.mimics):
            m = self.mimics[mid]
            for cell in list(m["cells"]):
                if grid[cell[0]][cell[1]] != MIMIC_BRICK:
                    m["cells"].discard(cell)
            if not m["cells"]:
                del self.mimics[mid]
        for r in range(GRID_HEIGHT):
            for c in range(GRID_WIDTH):
                if grid[r][c] == MIMIC_BRICK and self.mimic_for_cell(r, c) is None:
                    self._adopt_block(r, c)
        self._last_scan = self.engine.tick_count

    def _adopt_block(self, r: int, c: int) -> dict:
        br, bc = r - r % 2, c - c % 2
        grid = self.engine.grid
        cells = {
            (br + dr, bc + dc)
            for dr in range(2) for dc in range(2)
            if _in_bounds(br + dr, bc + dc)
            and grid[br + dr][bc + dc] == MIMIC_BRICK
            and self.mimic_for_cell(br + dr, bc + dc) is None
        }
        m = self._new_mimic(cells)
        self.mimics[m["id"]] = m
        return m

    def _mimic_at(self, r: int, c: int) -> Optional[dict]:
        if self.engine.grid[r][c] != MIMIC_BRICK:
            return None
        return self.mimic_for_cell(r, c) or self._adopt_block(r, c)

    def wake_mimic(self, r: int, c: int) -> None:
        m = self._mimic_at(r, c)
        if m is None or m["awake"]:
            return
        m["awake"] = True
        m["alert"] = 0
        m["move_timer"] = MIMIC_MOVE_INTERVAL
        self._sound("powerup-appear")

    def on_mimic_hit(self, r: int, c: int) -> None:
        """Bullet hit on any cell: a sleeping block wakes (and survives); an awake one breaks whole."""
        m = self._mimic_at(r, c)
        if m is None:
            return
        if not m["awake"]:
            self.wake_mimic(r, c)
            return
        grid = self.engine.grid
        for cell in m["cells"]:
            grid[cell[0]][cell[1]] = m["under"].get(cell, EMPTY)
        del self.mimics[m["id"]]
        self._sound("brick-hit")

    def _player_side_targets(self) -> list:
        e = self.engine
        out = []
        if e.player and e.player.alive:
            out.append(e.player)
            if e.player.companion and e.player.companion.alive:
                out.append(e.player.companion)
        out.extend(t for t in e.turrets.values() if t.alive)
        return out

    @staticmethod
    def _mimic_centre(m: dict) -> tuple[float, float]:
        n = len(m["cells"])
        return (sum(c[0] for c in m["cells"]) / n + 0.5, sum(c[1] for c in m["cells"]) / n + 0.5)

    def _tick_mimics(self) -> None:
        e = self.engine
        if self._last_scan is None or e.tick_count - self._last_scan >= 10:
            self.refresh_mimics()
        movers = None
        for mid in list(self.mimics):
            m = self.mimics.get(mid)
            if m is None:
                continue
            for cell in list(m["cells"]):
                if e.grid[cell[0]][cell[1]] != MIMIC_BRICK:
                    m["cells"].discard(cell)
            if not m["cells"]:
                del self.mimics[mid]
                continue
            if not m["awake"]:
                if m["alert"] > 0:
                    m["alert"] -= 1
                    if m["alert"] == 0:
                        self.wake_mimic(*next(iter(m["cells"])))
                    continue
                if movers is None:
                    movers = self._movers()
                for t in movers:
                    if any(max(abs(t.row - (r + 0.5)), abs(t.col - (c + 0.5))) <= MIMIC_WAKE_RANGE
                           for r, c in m["cells"]):
                        m["alert"] = MIMIC_ALERT_TICKS
                        break
                continue
            m["move_timer"] -= 1
            if m["move_timer"] > 0:
                continue
            m["move_timer"] = MIMIC_MOVE_INTERVAL
            self._mimic_chase(m)

    def _mimic_can_enter(self, m: dict, r: int, c: int) -> bool:
        if not _in_bounds(r, c):
            return False
        for other in self.mimics.values():
            if other is not m and (r, c) in other["cells"]:
                return False
        t = get_tile(self.engine.grid[r][c])
        if t.is_base or (t.tank_solid and not t.walkable):
            return False
        return not self.engine.mobile_tile_ctrl._tank_occupies_cell(r, c, TANK_HALF)

    def _mimic_step(self, m: dict, direction: str) -> bool:
        """Shift the whole footprint one cell (all entering cells must be free)."""
        dr, dc = DIRS[direction]
        old = m["cells"]
        new = {(r + dr, c + dc) for r, c in old}
        entering = new - old
        if not all(self._mimic_can_enter(m, r, c) for r, c in entering):
            return False
        grid = self.engine.grid
        for r, c in old - new:
            grid[r][c] = m["under"].pop((r, c), EMPTY)
        for r, c in entering:
            m["under"][(r, c)] = grid[r][c]
            grid[r][c] = MIMIC_BRICK
        m["cells"] = new
        return True

    def _mimic_chase(self, m: dict) -> None:
        targets = self._player_side_targets()
        if not targets:
            return
        cr, cc = self._mimic_centre(m)
        tgt = min(targets, key=lambda t: (t.row - cr) ** 2 + (t.col - cc) ** 2)
        dr, dc = tgt.row - cr, tgt.col - cc
        vert = ["down" if dr > 0 else "up"]
        horiz = ["right" if dc > 0 else "left"]
        order = vert + horiz if abs(dr) >= abs(dc) else horiz + vert
        for d in order:
            if self._mimic_step(m, d):
                return

    def mimic_touching(self, tank) -> bool:
        """An awake mimic next to the tank (edge contact, not diagonal) hurts it."""
        for m in self.mimics.values():
            if not m["awake"]:
                continue
            for r, c in m["cells"]:
                ar, ac = abs(tank.row - (r + 0.5)), abs(tank.col - (c + 0.5))
                if max(ar, ac) <= 1.05 and min(ar, ac) < 0.95:
                    return True
        return False

    # ------------------------------------------------------------------
    # Client state
    # ------------------------------------------------------------------

    def export_state(self) -> dict:
        return {
            "tilt": {"dir": self.tilt_dir, "ticks": self.tilt_ticks} if self.tilt_ticks > 0 else None,
            "plate_rest": [[r, c, t] for (r, c), t in self.plate_rest.items()],
            # one row per mimic cell: [r, c, awake, alert, block_top, block_left, block_h, block_w]
            "mimics": [
                [r, c, 1 if m["awake"] else 0, m["alert"],
                 min(x[0] for x in m["cells"]), min(x[1] for x in m["cells"]),
                 max(x[0] for x in m["cells"]) - min(x[0] for x in m["cells"]) + 1,
                 max(x[1] for x in m["cells"]) - min(x[1] for x in m["cells"]) + 1]
                for m in self.mimics.values()
                if m["awake"] or m["alert"] > 0
                for (r, c) in sorted(m["cells"])
            ],
            "gum": [[r, c, n] for (r, c), n in self.gum_counts.items()],
            "gum_sticky": [[r, c, t] for (r, c), t in self.gum_sticky.items()],
        }
