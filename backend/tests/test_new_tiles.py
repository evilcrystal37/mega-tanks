"""
Tests for the special tiles: wormholes, prism, mimic brick, gum blob, tilt plates.
"""

from backend.bullet import Bullet
from backend.game_engine import GameEngine
from backend.map_model import GRID_HEIGHT, GRID_WIDTH, Map
from backend.special_tiles import (
    GUM_STICKY_TICKS,
    MIMIC_ALERT_TICKS,
    MIMIC_MOVE_INTERVAL,
    TILT_TICKS,
)
from backend.tank import make_enemy_tank
from backend.tile_registry import (
    GUM_BLOB,
    MIMIC_BRICK,
    PRISM,
    TILT_PLATE_DOWN,
    TILT_PLATE_IDS,
    TILT_PLATE_LEFT,
    TILT_PLATE_RIGHT,
    TILT_PLATE_UP,
    WORMHOLE_BLUE,
    WORMHOLE_IDS,
    WORMHOLE_ORANGE,
    all_tiles,
    get_tile,
    tile_type_to_dict,
)

NEW_IDS = [
    WORMHOLE_ORANGE, WORMHOLE_BLUE, PRISM, MIMIC_BRICK, GUM_BLOB,
    TILT_PLATE_UP, TILT_PLATE_DOWN, TILT_PLATE_LEFT, TILT_PLATE_RIGHT,
]


def _engine(grid=None):
    g = grid or [[0] * GRID_WIDTH for _ in range(GRID_HEIGHT)]
    if grid is None:
        g[35][40] = 6
    engine = GameEngine(map_obj=Map(name="T", grid=g))
    engine._setup()
    engine.mode.on_start(engine)
    engine._apply_settings()
    engine.running = True
    engine._enemies_spawned = engine.total_enemies  # no random enemy spawns during the test
    return engine


def _put_player(engine, row, col):
    engine.player.row = row
    engine.player.col = col


def _bullet(engine, row, col, direction, owner="x", is_player=True):
    b = Bullet(owner_id=owner, is_player=is_player, row=row, col=col, direction=direction)
    engine.bullets[b.id] = b
    return b


# ---------------------------------------------------------------- registry

def test_new_tile_ids_are_unique_below_100_and_in_editor_palette():
    assert len(set(NEW_IDS)) == len(NEW_IDS)
    for tid in NEW_IDS:
        assert tid < 100
        t = get_tile(tid)
        assert t.id == tid and t.name != "empty"
        d = tile_type_to_dict(t)
        assert d["is_system"] is False and d["editor_placeable"] is True
        assert d["single_cell"] is False
    palette_ids = {t.id for t in all_tiles() if t.editor_placeable and not t.is_system}
    assert set(NEW_IDS) <= palette_ids


def test_new_tile_collision_flags():
    for tid in WORMHOLE_IDS | TILT_PLATE_IDS:
        t = get_tile(tid)
        assert not t.tank_solid and not t.bullet_solid
    prism = get_tile(PRISM)
    assert prism.tank_solid and prism.bullet_solid and not prism.destructible
    gum = get_tile(GUM_BLOB)
    assert gum.tank_solid and gum.bullet_solid and not gum.destructible
    mimic = get_tile(MIMIC_BRICK)
    assert mimic.tank_solid and mimic.bullet_solid and mimic.destructible
    assert mimic.color == get_tile(1).color  # looks like a brick


# ---------------------------------------------------------------- wormhole

def test_wormhole_pairs_follow_reading_order():
    engine = _engine()
    for rc in [(5, 5), (5, 30), (9, 2), (12, 12)]:
        engine.grid[rc[0]][rc[1]] = WORMHOLE_ORANGE
    engine.grid[7][7] = WORMHOLE_BLUE
    st = engine.special_tiles
    assert st.wormhole_partner(5, 5) == (5, 30)
    assert st.wormhole_partner(5, 30) == (5, 5)
    assert st.wormhole_partner(9, 2) == (12, 12)
    assert st.wormhole_partner(7, 7) is None  # lone blue end


def test_tank_warps_to_partner_and_must_step_off_first():
    engine = _engine()
    engine.grid[5][5] = WORMHOLE_ORANGE
    engine.grid[5][20] = WORMHOLE_ORANGE
    _put_player(engine, 5.5, 5.5)
    engine._tick()
    assert (engine.player.row, engine.player.col) == (5.5, 20.5)
    # Standing on the exit does not bounce it back.
    for _ in range(5):
        engine._tick()
    assert (engine.player.row, engine.player.col) == (5.5, 20.5)
    # Step off, then step back on: it warps again.
    _put_player(engine, 8.5, 20.5)
    engine._tick()
    _put_player(engine, 5.5, 20.5)
    engine._tick()
    assert (engine.player.row, engine.player.col) == (5.5, 5.5)


def test_tank_warp_uses_nearest_free_cell_when_exit_is_blocked():
    engine = _engine()
    engine.grid[5][5] = WORMHOLE_BLUE
    engine.grid[5][20] = WORMHOLE_BLUE
    blocker = make_enemy_tank(5.5, 20.5)
    blocker.sleep_ticks = 10**6
    blocker.airborne_ticks = 10**6  # hovering: sits on the exit without warping itself
    engine.enemies[blocker.id] = blocker
    _put_player(engine, 5.5, 5.5)
    engine._tick()
    assert (engine.player.row, engine.player.col) != (5.5, 5.5)
    assert abs(engine.player.row - 5.5) <= 1.5 and abs(engine.player.col - 20.5) <= 1.5
    assert (engine.player.row, engine.player.col) != (5.5, 20.5)


def test_bullet_leaves_other_wormhole_end_same_direction_and_owner():
    engine = _engine()
    engine.grid[5][5] = WORMHOLE_ORANGE
    engine.grid[5][20] = WORMHOLE_ORANGE
    b = _bullet(engine, 5.5, 4.9, "right", owner="abc", is_player=False)
    engine._tick()
    assert int(b.col) == 20 and int(b.row) == 5
    assert b.direction == "right" and b.owner_id == "abc" and b.is_player is False
    for _ in range(10):
        engine._tick()
    assert b.alive and b.col > 21  # kept flying, did not bounce back into the portal


def test_wormhole_2x2_blocks_link_and_keep_offset():
    engine = _engine()
    for r0, c0 in [(4, 4), (4, 20), (10, 4)]:
        _block(engine, WORMHOLE_ORANGE, r0, c0)  # third orange block has no partner
    st = engine.special_tiles
    assert st.wormhole_partner(4, 5) == (4, 21)
    assert st.wormhole_partner(5, 5) == (5, 21)   # offset (1, 1) maps to offset (1, 1)
    assert st.wormhole_partner(5, 21) == (5, 5)
    assert st.wormhole_partner(10, 4) is None and st.wormhole_partner(11, 5) is None
    _put_player(engine, 4.5, 5.5)  # enters cell (4, 5)
    engine._tick()
    assert (engine.player.row, engine.player.col) == (4.5, 21.5)
    for _ in range(3):
        engine._tick()
    assert (engine.player.row, engine.player.col) == (4.5, 21.5)  # no bounce while on the exit block
    _put_player(engine, 15.5, 30.5)
    engine._tick()
    _put_player(engine, 5.5, 5.5)  # offset (1, 1)
    engine._tick()
    assert (engine.player.row, engine.player.col) == (5.5, 21.5)


def test_wormhole_2x2_pairs_per_colour_and_bullet_uses_block():
    engine = _engine()
    _block(engine, WORMHOLE_ORANGE, 4, 4)
    _block(engine, WORMHOLE_BLUE, 4, 20)   # different colour: not a partner of the orange block
    _block(engine, WORMHOLE_ORANGE, 20, 20)
    st = engine.special_tiles
    assert st.wormhole_partner(4, 4) == (20, 20)
    assert st.wormhole_partner(4, 20) is None
    b = _bullet(engine, 5.5, 3.9, "right", owner="abc")
    engine._tick()
    assert b.direction == "right" and b.owner_id == "abc"
    assert 20 <= int(b.row) <= 21 and 20 <= int(b.col) <= 21
    for _ in range(3):
        engine._tick()
    assert b.alive and b.col > 20  # keeps flying through the exit block, no re-warp


# ---------------------------------------------------------------- prism

def test_prism_splits_bullet_into_three_and_survives():
    engine = _engine()
    engine.grid[5][10] = PRISM
    player = engine.player
    player.active_bullets = 1
    b = _bullet(engine, 5.5, 9.8, "right", owner=player.id, is_player=True)
    engine._tick()
    live = [x for x in engine.bullets.values() if x.alive]
    assert len(live) == 3
    assert sorted(x.direction for x in live) == ["down", "right", "up"]
    assert all(x.owner_id == player.id and x.is_player is True for x in live)
    assert b in live and b.direction == "right"
    assert player.active_bullets == 3
    assert engine.grid[5][10] == PRISM
    # The split bullets do not split again on the same prism, and do not destroy each other.
    for _ in range(4):
        engine._tick()
    assert len([x for x in engine.bullets.values() if x.alive]) == 3
    assert engine.grid[5][10] == PRISM


def test_prism_split_for_vertical_travel_goes_left_and_right():
    engine = _engine()
    engine.grid[20][10] = PRISM
    _bullet(engine, 20.9, 10.5, "up", owner="o", is_player=False)
    engine._tick()
    live = [x for x in engine.bullets.values() if x.alive]
    assert sorted(x.direction for x in live) == ["left", "right", "up"]
    assert all(x.is_player is False for x in live)


def test_prism_split_bullets_still_obey_ttl():
    engine = _engine()
    engine.grid[5][10] = PRISM
    b = _bullet(engine, 5.5, 9.8, "right")
    b.ttl = 5
    engine._tick()
    kids = [x for x in engine.bullets.values() if x is not b]
    assert kids and all(k.ttl == b.ttl for k in kids)
    for _ in range(6):
        engine._tick()
    assert not [x for x in engine.bullets.values() if x.alive]


# ---------------------------------------------------------------- mimic brick (2x2 blocks)

def _block(engine, tid, r, c):
    for dr in range(2):
        for dc in range(2):
            engine.grid[r + dr][c + dc] = tid


def _cells(engine, tid):
    return {(r, c) for r in range(GRID_HEIGHT) for c in range(GRID_WIDTH) if engine.grid[r][c] == tid}


def test_mimic_block_blinks_then_wakes_once_when_a_tank_comes_within_two_cells():
    engine = _engine()
    _block(engine, MIMIC_BRICK, 10, 10)
    _put_player(engine, 10.5, 13.5)  # 2 cells from the block's right edge
    engine._tick()
    st = engine.special_tiles
    assert len(st.mimics) == 1  # one mimic for the whole block
    m = next(iter(st.mimics.values()))
    assert m["cells"] == {(10, 10), (10, 11), (11, 10), (11, 11)} and m["alert"] > 0
    rows = engine._build_state()["special"]["mimics"]
    assert len(rows) == 4 and all(row[2] == 0 and row[3] > 0 for row in rows)
    for _ in range(MIMIC_ALERT_TICKS + 2):
        engine._tick()
    assert len(st.mimics) == 1 and m["awake"] is True
    assert _cells(engine, MIMIC_BRICK) == m["cells"]


def test_mimic_far_from_tanks_stays_asleep():
    engine = _engine()
    _block(engine, MIMIC_BRICK, 10, 10)
    _put_player(engine, 10.5, 25.5)
    for _ in range(MIMIC_ALERT_TICKS + 5):
        engine._tick()
    assert all(not m["awake"] for m in engine.special_tiles.mimics.values())


def test_mimic_hit_on_any_cell_wakes_whole_block_then_breaks_whole_block():
    engine = _engine()
    _block(engine, MIMIC_BRICK, 10, 10)
    _put_player(engine, 30.5, 50.5)
    b = _bullet(engine, 11.5, 9.9, "right", owner="o")  # hits the bottom-left cell
    engine._tick()
    st = engine.special_tiles
    assert not b.alive
    assert len(_cells(engine, MIMIC_BRICK)) == 4
    assert len(st.mimics) == 1 and next(iter(st.mimics.values()))["awake"] is True
    engine._apply_bullet_hit_tile(10, 11, "o", True, 1)  # any cell of the awake block
    assert _cells(engine, MIMIC_BRICK) == set()
    assert not st.mimics


def test_awake_mimic_block_moves_as_a_group_and_hurts_the_player():
    engine = _engine()
    _block(engine, MIMIC_BRICK, 10, 10)
    _put_player(engine, 10.5, 14.5)
    engine.player.hp = 3
    engine.special_tiles.refresh_mimics()
    engine.special_tiles.wake_mimic(10, 10)
    for _ in range(MIMIC_MOVE_INTERVAL + 1):
        engine._tick()
    assert _cells(engine, MIMIC_BRICK) == {(10, 11), (10, 12), (11, 11), (11, 12)}
    assert engine.grid[10][10] == 0 and engine.grid[11][10] == 0
    for _ in range(MIMIC_MOVE_INTERVAL + 1):
        engine._tick()
    assert _cells(engine, MIMIC_BRICK) == {(10, 12), (10, 13), (11, 12), (11, 13)}  # touching the col 14 tank
    assert engine.player.hp < 3


# ---------------------------------------------------------------- tilt plate

def test_tilt_plate_pushes_tanks_and_bullets_then_rests():
    engine = _engine()
    engine.grid[5][5] = TILT_PLATE_RIGHT
    _put_player(engine, 5.5, 5.5)
    enemy = make_enemy_tank(20.5, 30.5)
    enemy.sleep_ticks = 10**6
    engine.enemies[enemy.id] = enemy
    b = _bullet(engine, 25.5, 40.5, "up", owner="o")
    engine._tick()
    st = engine.special_tiles
    assert st.tilt_dir == "right" and st.tilt_ticks > 0
    assert any(ev.get("type") == "tilt" and ev["dir"] == "right" for ev in engine.events)
    start_col_enemy, start_col_bullet = enemy.col, b.col
    for _ in range(20):
        engine._tick()
    assert engine.player.col > 5.5 + 0.5
    assert enemy.col > start_col_enemy + 0.5
    assert b.col > start_col_bullet + 0.5 and b.direction == "up"
    assert engine._build_state()["special"]["tilt"]["dir"] == "right"
    for _ in range(TILT_TICKS):
        engine._tick()
    assert st.tilt_ticks == 0 and st.tilt_dir is None
    assert (5, 5) in st.plate_rest  # resting
    # Stepping on the resting plate does nothing.
    _put_player(engine, 5.5, 5.5)
    engine._tick()
    assert st.tilt_ticks == 0


def test_tilt_does_not_push_a_tank_into_a_wall():
    engine = _engine()
    engine.grid[5][5] = TILT_PLATE_RIGHT
    engine.grid[5][6] = 2  # steel
    _put_player(engine, 5.5, 5.5)
    for _ in range(30):
        engine._tick()
    assert engine.player.col < 6.0


def test_tilt_pushes_awake_mimic_block_one_cell_per_step():
    engine = _engine()
    _block(engine, MIMIC_BRICK, 10, 10)
    st = engine.special_tiles
    st.refresh_mimics()
    st.wake_mimic(10, 10)
    st.tilt_ticks = 15
    st._push_everything("down")
    assert _cells(engine, MIMIC_BRICK) == {(11, 10), (11, 11), (12, 10), (12, 11)}
    assert engine.grid[10][10] == 0


# ---------------------------------------------------------------- gum blob (2x2 blocks)

def _hit_gum(engine, r, c, direction="right", owner="x", is_player=True):
    """Fire one bullet that enters gum cell (r, c) from the matching side."""
    if direction == "right":
        b = _bullet(engine, r + 0.5, c - 0.1, "right", owner, is_player)
    elif direction == "down":
        b = _bullet(engine, r - 0.1, c + 0.5, "down", owner, is_player)
    elif direction == "left":
        b = _bullet(engine, r + 0.5, c + 1.1, "left", owner, is_player)
    else:
        b = _bullet(engine, r + 1.1, c + 0.5, "up", owner, is_player)
    engine._tick()
    return b


def test_gum_block_counts_hits_on_any_cell_and_bursts_once_on_the_fifth():
    engine = _engine()
    _block(engine, GUM_BLOB, 6, 10)
    player = engine.player
    _put_player(engine, 30.5, 50.5)
    st = engine.special_tiles
    # hit four different cells of the one block, then a fifth
    hits = [(6, 10, "right", player.id, True), (7, 10, "right", player.id, True),
            (6, 11, "left", player.id, True), (7, 11, "left", player.id, True)]
    for i, (r, c, d, owner, isp) in enumerate(hits):
        b = _hit_gum(engine, r, c, d, owner, isp)
        assert not b.alive
        assert st.gum_counts == {(6, 10): i + 1}  # one count for the whole block
        assert len(_cells(engine, GUM_BLOB)) == 4
        assert not [x for x in engine.bullets.values() if x.alive]
    assert engine._build_state()["special"]["gum"] == [[6, 10, 4]]
    _hit_gum(engine, 6, 10, "down", "foe", False)  # last hit travels down
    assert _cells(engine, GUM_BLOB) == set()  # all four cells cleared
    assert not st.gum_counts
    live = [x for x in engine.bullets.values() if x.alive]
    assert len(live) == 5
    assert sorted(x.direction for x in live) == ["down", "down", "left", "right", "up"]
    assert sorted((x.owner_id, x.is_player) for x in live) == sorted(
        [(player.id, True)] * 4 + [("foe", False)])
    # all released from the block centre area (5 only, no second burst)
    assert all(abs(x.row - 7.0) <= 1.0 and abs(x.col - 11.0) <= 1.0 for x in live)


def test_gum_burst_sticky_floor_covers_block_plus_ring_slows_and_decays():
    engine = _engine()
    _block(engine, GUM_BLOB, 6, 10)
    _put_player(engine, 30.5, 50.5)
    st = engine.special_tiles
    for _ in range(5):
        _hit_gum(engine, 6, 10, "right")
    assert set(st.gum_sticky) == {(r, c) for r in range(5, 9) for c in range(9, 13)}
    assert st.sticky_mult(6, 10) < 1.0
    p = engine.player
    p.row, p.col = 5.5, 10.5
    before = p.row
    engine._move_tank(p, "down")
    slowed = p.row - before
    p.row, p.col = 20.5, 10.5
    engine._move_tank(p, "down")
    assert slowed < (p.row - 20.5)
    mult_now = st.sticky_mult(6, 10)
    for _ in range(GUM_STICKY_TICKS // 2):
        engine._tick()
    assert st.sticky_mult(6, 10) > mult_now
    for _ in range(GUM_STICKY_TICKS):
        engine._tick()
    assert not st.gum_sticky


def test_explosions_do_not_break_gum_block():
    engine = _engine()
    _block(engine, GUM_BLOB, 6, 10)
    engine.grid[6][12] = 14  # TNT
    engine._detonate_tile(6, 12, radius=2)
    assert len(_cells(engine, GUM_BLOB)) == 4


def test_gum_swallow_frees_slot_and_burst_does_not_double_count():
    engine = _engine()
    _block(engine, GUM_BLOB, 20, 30)
    _put_player(engine, 35.5, 5.5)
    player = engine.player
    for i in range(4):
        player.active_bullets = 1
        _hit_gum(engine, 20, 30, "right", player.id)
        assert player.active_bullets == 0 and player.can_fire()
    player.active_bullets = 1
    _hit_gum(engine, 20, 30, "right", player.id)  # 5th swallow: burst
    assert _cells(engine, GUM_BLOB) == set()
    # Burst bullets count against the owner again: 5 live bullets, 5 slots.
    assert player.active_bullets == 5
    for _ in range(300):
        engine._tick()
    assert not [b for b in engine.bullets.values() if b.alive]
    assert player.active_bullets == 0


def test_gum_burst_keeps_all_five_bullets_when_last_hit_came_from_the_top():
    engine = _engine()
    _block(engine, GUM_BLOB, 20, 30)
    _put_player(engine, 35.5, 5.5)
    for _ in range(5):
        _hit_gum(engine, 20, 30, "down")
    live = [b for b in engine.bullets.values() if b.alive]
    assert sorted(b.direction for b in live) == ["down", "down", "left", "right", "up"]
    for _ in range(40):
        engine._tick()
    assert len([b for b in engine.bullets.values() if b.alive]) == 5
