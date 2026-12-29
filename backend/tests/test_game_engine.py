"""
Integration-style tests for the GameEngine.

These tests intentionally exercise behavior through the engine lifecycle
and tick flow, rather than unit-testing internal helper methods in isolation.
"""

from backend.bullet import Bullet
from backend.game_engine import GameEngine
from backend.map_model import GRID_HEIGHT, GRID_WIDTH, Map
from backend.tank import make_enemy_tank


def _empty_grid(base_row=20, base_col=20):
    grid = [[0] * GRID_WIDTH for _ in range(GRID_HEIGHT)]
    grid[base_row][base_col] = 6
    return grid


def _make_engine(grid=None, settings=None):
    m = Map(name="TEST", grid=grid or _empty_grid())
    engine = GameEngine(map_obj=m, settings=settings)
    engine._setup()
    engine.mode.on_start(engine)
    engine._apply_settings()
    engine.running = True
    return engine


def test_player_spawns_relative_to_base():
    engine = _make_engine(_empty_grid(base_row=30, base_col=40))
    assert engine.player is not None
    assert engine.player.row == 30.5
    assert engine.player.col == 36.5


def test_move_tank_blocked_by_solid_tile():
    grid = _empty_grid()
    engine = _make_engine(grid)
    player = engine.player
    assert player is not None
    player.row = 10.5
    player.col = 10.5

    # Place a brick directly above player movement path.
    engine.grid[10][10] = 1
    moved = engine._move_tank(player, "up")
    assert moved is False


def test_player_bullet_destroys_brick():
    grid = _empty_grid()
    engine = _make_engine(grid)
    player = engine.player
    assert player is not None
    player.row = 10.5
    player.col = 10.5
    player.direction = "up"
    player.fire_cooldown = 0

    # Spawn brick where bullet will pass through after one tick.
    engine.grid[9][10] = 1

    engine._try_fire(player)
    assert len(engine.bullets) == 1
    engine._tick_bullets()
    assert engine.grid[9][10] == 0


def test_enemy_spawner_respects_max_active_enemies():
    engine = _make_engine()
    engine._max_active_enemies = 1
    engine._spawn_interval = 0
    engine._spawn_cooldown = 0
    engine.total_enemies = 3
    engine.enemies_remaining = 3

    engine._tick_spawner()
    assert len([e for e in engine.enemies.values() if e.alive]) == 1

    # Cannot spawn another while max-active cap is reached.
    engine._tick_spawner()
    assert len([e for e in engine.enemies.values() if e.alive]) == 1


def test_bullet_hit_enemy_increments_score_and_decrements_remaining():
    engine = _make_engine()
    enemy = make_enemy_tank(10.5, 10.5, "basic")
    engine.enemies[enemy.id] = enemy
    engine.enemies_remaining = 5
    engine.score = 0

    # Player bullet overlapping enemy.
    bullet = Bullet(owner_id="p1", is_player=True, row=10.5, col=10.5, direction="up", speed=0.0)
    engine.bullets[bullet.id] = bullet
    engine._tick_bullets()

    assert enemy.alive is False
    assert engine.enemies_remaining == 4
    assert engine.score > 0


def test_pause_stops_tick_advancement():
    engine = _make_engine()
    tick_before = engine.tick_count
    engine.paused = True
    engine._tick()
    assert engine.tick_count == tick_before


def test_end_conditions_victory_and_defeat():
    # Victory
    victory_engine = _make_engine()
    victory_engine.enemies_remaining = 0
    victory_engine.enemies = {}
    victory_engine._check_end_conditions()
    assert victory_engine.result == "victory"
    assert victory_engine.running is False

    # Defeat
    defeat_engine = _make_engine()
    assert defeat_engine.player is not None
    defeat_engine.player.alive = False
    defeat_engine.player_lives = 0
    defeat_engine._check_end_conditions()
    assert defeat_engine.result == "defeat"


def test_mushroom_tile_pickup_adds_buff_ticks():
    grid = _empty_grid()
    engine = _make_engine(grid)
    player = engine.player
    assert player is not None
    player.row = 11.5
    player.col = 11.5
    engine.grid[11][11] = 24  # mushroom pad
    player.mushroom_ticks = 0

    engine._tick()
    assert player.mushroom_ticks > 0


def test_base_tile_hit_by_enemy_bullet_triggers_defeat():
    grid = _empty_grid(base_row=25, base_col=25)
    engine = _make_engine(grid)
    base = engine._base_pos
    assert base is not None
    r, c = base

    bullet = Bullet(owner_id="enemy", is_player=False, row=float(r), col=float(c), direction="up", speed=0.0)
    engine.bullets[bullet.id] = bullet
    engine._tick_bullets()
    assert engine.result == "defeat"


# ---------------------------------------------------------------------------
# Nuclear bomb tile (id 91)
# ---------------------------------------------------------------------------

NUKE = 91
NUKE_RADIUS = 12


def _place_nuke(engine, row, col):
    """Place one 2×2 nuclear bomb with its top-left cell at (row, col); both must be even."""
    for r in (row, row + 1):
        for c in (col, col + 1):
            engine.grid[r][c] = NUKE


def _nuke_engine():
    # Base and player far away from the blast used in these tests.
    return _make_engine(_empty_grid(base_row=40, base_col=10))


def _shoot_tile(engine, row, col):
    """Fire a real player bullet into the tile at (row, col) from the cell below it."""
    player = engine.player
    player.row = row + 1.5
    player.col = col + 0.5
    player.direction = "up"
    player.fire_cooldown = 0
    engine._try_fire(player)
    engine._tick_bullets()


def test_nuke_tile_is_registered_like_tnt_with_big_radius():
    from backend.tile_registry import NUCLEAR_BOMB, get_tile, tile_type_to_dict

    assert NUCLEAR_BOMB == NUKE
    nuke = get_tile(NUKE)
    tnt = get_tile(14)
    special_tnt = get_tile(36)
    assert nuke.name == "nuclear_bomb"
    assert nuke.is_explosive is True
    assert nuke.non_repeating is True
    assert (nuke.tank_solid, nuke.bullet_solid, nuke.destructible) == (
        tnt.tank_solid, tnt.bullet_solid, tnt.destructible,
    )
    assert nuke.explosion_radius == NUKE_RADIUS
    assert nuke.explosion_radius > special_tnt.explosion_radius > tnt.explosion_radius

    d = tile_type_to_dict(nuke)
    assert d["is_system"] is False          # shown in the map editor palette
    assert d["settings_toggle_key"] == "tile_nuke"
    assert d["random_gen"] is None          # never placed by the random map generator


def test_bullet_detonates_nuke_with_one_circular_blast():
    engine = _nuke_engine()
    engine.player_lives = 3
    _place_nuke(engine, 10, 30)             # block centre is (11.0, 31.0)
    engine.grid[22][30] = 1                 # brick 11.5 cells from the centre: inside
    engine.grid[23][30] = 1                 # brick 12.5 cells from the centre: outside
    engine.grid[11][19] = 1                 # brick 11.5 cells to the left: inside
    engine.grid[20][40] = 1                 # brick on the square's diagonal (13.4 cells): outside
    engine.grid[5][31] = 2                  # steel inside the blast: TNT rules, it survives

    _shoot_tile(engine, 11, 30)

    # The whole 2×2 bomb is gone and made exactly one mushroom cloud.
    assert [engine.grid[r][c] for r in (10, 11) for c in (30, 31)] == [0, 0, 0, 0]
    nukes = [e for e in engine.explosions if e["kind"] == "nuke"]
    assert len(nukes) == 1
    assert (nukes[0]["row"], nukes[0]["col"]) == (11.0, 31.0)
    assert nukes[0]["radius"] == NUKE_RADIUS
    assert nukes[0]["ticks"] == 150
    assert {"type": "sound", "sound": "nuke-explosion"} in engine.events
    assert engine._pending_tnt == []        # the bomb's own cells are not re-queued

    assert engine.grid[22][30] == 0
    assert engine.grid[11][19] == 0
    assert engine.grid[23][30] == 1
    assert engine.grid[20][40] == 1
    assert engine.grid[5][31] == 2
    assert engine.result is None            # the far-away base is untouched


def test_nuke_blast_kills_enemy_inside_and_spares_enemy_outside():
    engine = _nuke_engine()
    _place_nuke(engine, 10, 30)
    inside = make_enemy_tank(11.5, 38.5, "basic")
    outside = make_enemy_tank(11.5, 50.5, "basic")
    engine.enemies[inside.id] = inside
    engine.enemies[outside.id] = outside
    engine.enemies_remaining = 5

    _shoot_tile(engine, 11, 30)

    assert inside.alive is False
    assert outside.alive is True
    assert engine.enemies_remaining == 4


def test_nuke_chain_reaction_detonates_each_bomb_once():
    engine = _nuke_engine()
    _place_nuke(engine, 10, 30)
    _place_nuke(engine, 10, 38)             # second bomb inside the first blast
    engine.grid[16][30] = 14                # plain TNT inside the first blast
    engine.grid[10][50] = 1                 # brick only the second bomb can reach

    _shoot_tile(engine, 11, 30)

    # The second bomb is cleared at once and queued as a single delayed detonation.
    assert [engine.grid[r][c] for r in (10, 11) for c in (38, 39)] == [0, 0, 0, 0]
    assert sorted(engine._pending_tnt) == [(10, 38, 10, NUKE_RADIUS, True), (16, 30, 10, 2, False)]
    assert engine.grid[10][50] == 1

    for _ in range(12):
        engine._tick_tnt()

    assert engine._pending_tnt == []
    nukes = [e for e in engine.explosions if e["kind"] == "nuke"]
    assert sorted((e["row"], e["col"]) for e in nukes) == [(11.0, 31.0), (11.0, 39.0)]
    assert engine.grid[10][50] == 0


def test_tnt_blast_sets_off_nearby_nuke():
    engine = _nuke_engine()
    engine.grid[10][30] = 14                # plain TNT, blast reaches 2 cells
    _place_nuke(engine, 10, 32)

    _shoot_tile(engine, 10, 30)
    assert engine._pending_tnt == [(10, 32, 10, NUKE_RADIUS, True)]

    for _ in range(12):
        engine._tick_tnt()
    nukes = [e for e in engine.explosions if e["kind"] == "nuke"]
    assert [(e["row"], e["col"]) for e in nukes] == [(11.0, 33.0)]


def test_nuke_explosion_lasts_150_ticks():
    engine = _nuke_engine()
    _place_nuke(engine, 10, 30)
    _shoot_tile(engine, 11, 30)

    for _ in range(149):
        engine._tick_explosions()
    assert any(e["kind"] == "nuke" for e in engine.explosions)
    engine._tick_explosions()
    assert not any(e["kind"] == "nuke" for e in engine.explosions)


# ---------------------------------------------------------------------------
# Green crystal tile (id 92)
# ---------------------------------------------------------------------------

CRYSTAL = 92


def _place_crystal(engine, row, col):
    """Place one 2×2 green crystal with its top-left cell at (row, col); both must be even."""
    for r in (row, row + 1):
        for c in (col, col + 1):
            engine.grid[r][c] = CRYSTAL


def _crystal_cells(engine, row, col):
    return [engine.grid[r][c] for r in (row, row + 1) for c in (col, col + 1)]


def test_crystal_tile_is_registered_as_an_absolute_wall():
    from backend.tile_registry import GREEN_CRYSTAL, all_tiles, get_tile, tile_type_to_dict

    assert GREEN_CRYSTAL == CRYSTAL
    crystal = get_tile(CRYSTAL)
    assert crystal.name == "green_crystal"
    assert crystal.tank_solid is True and crystal.bullet_solid is True
    assert crystal.walkable is False
    assert crystal.destructible is False
    assert crystal.jaw_proof is True
    assert crystal.indestructible is True
    assert crystal.non_repeating is True

    d = tile_type_to_dict(crystal)
    assert d["indestructible"] is True
    assert d["is_system"] is False          # shown in the map editor palette
    assert d["settings_toggle_key"] == "tile_crystal"
    # No other built-in tile is indestructible.
    assert [t.id for t in all_tiles() if t.indestructible] == [CRYSTAL]


def test_bullets_cannot_break_or_pass_crystal():
    engine = _nuke_engine()
    _place_crystal(engine, 10, 30)

    _shoot_tile(engine, 11, 30)
    for _ in range(30):
        engine._tick_bullets()
    assert _crystal_cells(engine, 10, 30) == [CRYSTAL] * 4
    assert not any(b.alive for b in engine.bullets.values())   # stopped at the crystal

    # Strongest bullet variant: full power with the brick-crushing flag.
    engine._apply_bullet_hit_tile(11, 30, engine.player.id, True, 3, crush_bricks=True)
    assert _crystal_cells(engine, 10, 30) == [CRYSTAL] * 4


def test_tanks_cannot_enter_crush_or_fly_over_crystal():
    engine = _nuke_engine()
    _place_crystal(engine, 20, 22)
    engine.grid[20][30] = 2                 # steel, for comparison
    player = engine.player
    player.row, player.col = 20.5, 20.5

    assert engine._can_move_to(20.5, 20.5, player) is True
    assert engine._can_move_to(20.5, 22.5, player) is False

    # Airborne tanks fly over steel but not over crystal.
    player.airborne_ticks = 10
    assert engine._can_move_to(20.5, 30.5, player) is True
    assert engine._can_move_to(20.5, 22.5, player) is False
    assert engine._is_cell_passable_for_pathfinding(20.5, 22.5, player) is False
    player.airborne_ticks = 0

    # A forced clear (landing, respawn) removes steel but never crystal.
    player.row, player.col = 20.5, 30.5
    engine._clear_area_for_tank(player, force=True)
    assert engine.grid[20][30] == 0
    player.row, player.col = 20.5, 22.5
    engine._clear_area_for_tank(player, force=True)
    assert _crystal_cells(engine, 20, 22) == [CRYSTAL] * 4

    # A giant (mushroom) tank crushes steel but can neither enter nor crush crystal.
    engine.grid[20][30] = 2
    player.mushroom_ticks = 600
    assert engine._can_move_to(20.5, 30.5, player) is True
    assert engine._can_move_to(20.5, 22.5, player) is False
    engine._clear_area_for_tank(player, force=True)
    assert _crystal_cells(engine, 20, 22) == [CRYSTAL] * 4


def test_tnt_cannot_break_crystal():
    engine = _nuke_engine()
    engine.grid[10][30] = 14
    _place_crystal(engine, 10, 32)
    _shoot_tile(engine, 10, 30)
    assert _crystal_cells(engine, 10, 32) == [CRYSTAL] * 4


def test_crystal_survives_nuke_and_shields_what_is_behind_it():
    engine = _nuke_engine()
    _place_nuke(engine, 10, 30)             # blast centre (11.0, 31.0), radius 12
    for row in (6, 8, 10, 12, 14):          # crystal wall right of the bomb, right next to it too
        _place_crystal(engine, row, 36)
    _place_crystal(engine, 10, 32)          # a crystal touching the bomb itself

    engine.grid[11][40] = 1                 # brick behind the wall, 9.5 cells away
    engine.grid[11][21] = 1                 # brick in the open at the same distance
    shielded = make_enemy_tank(11.5, 39.5, "basic")
    exposed = make_enemy_tank(11.5, 22.5, "basic")
    engine.enemies[shielded.id] = shielded
    engine.enemies[exposed.id] = exposed
    engine.grid[12][41] = 14                # TNT behind the wall must not chain

    _shoot_tile(engine, 11, 30)

    for row in (6, 8, 10, 12, 14):
        assert _crystal_cells(engine, row, 36) == [CRYSTAL] * 4
    assert _crystal_cells(engine, 10, 32) == [CRYSTAL] * 4
    assert engine.grid[11][40] == 1         # shielded brick survives
    assert engine.grid[11][21] == 0         # exposed brick is gone
    assert shielded.alive is True
    assert exposed.alive is False
    assert engine.grid[12][41] == 14
    assert engine._pending_tnt == []


def test_blast_reaches_around_the_end_of_a_crystal_wall():
    engine = _nuke_engine()
    _place_nuke(engine, 10, 30)
    _place_crystal(engine, 10, 36)          # one crystal only: rows 10-11
    engine.grid[11][40] = 1                 # directly behind it: shielded
    engine.grid[2][38] = 1                  # up and to the right, clear line of sight

    _shoot_tile(engine, 11, 30)

    assert engine.grid[11][40] == 1
    assert engine.grid[2][38] == 0
