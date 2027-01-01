# Mega Tanks

A browser-based game inspired by the NES classic **Battle City**. Design your own maps in a built-in editor, save them, then defend your base against waves of enemy tanks — all running in real time with a Python backend and a vanilla JavaScript frontend.

---

## Table of Contents

- [Features](#features)
- [V2: Mega Monsters](#v2-mega-monsters)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running the Server](#running-the-server)
- [Gameplay](#gameplay)
  - [Construction Mode (Map Editor)](#construction-mode-map-editor)
  - [Play Mode](#play-mode)
  - [Enemy Archetypes](#enemy-archetypes)
  - [Terrain & Tiles](#terrain--tiles)
  - [Tank Upgrades](#tank-upgrades)
- [API Reference](#api-reference)
  - [REST Endpoints](#rest-endpoints)
  - [WebSocket Protocol](#websocket-protocol)
- [Testing](#testing)
- [Scripts](#scripts)
- [Configuration](#configuration)
- [Known Issues](#known-issues)

---

## Features

- **Map Editor** — paint a 64×42 tile grid with a full palette of terrain types, save/load maps as JSON, and validate them before play
- **Real-time Game Engine** — server-side game loop running at ~60 Hz, broadcasting state snapshots to the client over WebSocket
- **Diverse Tile Set** — bricks, steel, water, forest, ice, lava, conveyors, mud, ramps, TNT chains, nuclear bombs, indestructible crystals, glass, auto-turrets, and more
- **Enemy AI** — four enemy archetypes with patrol and attack behaviors; AI scaffolding designed to be easily extended
- **Tank Upgrades** — collect stars to increase bullet count, fire rate, and steel-piercing capability
- **Companions & Special Mechanics** — chick companions, sandworms, golden eagle timers, money tiles, rainbow/mushroom pads, box progressions
- **Audio & Sprite Atlas** — retro sound effects and a sprite atlas renderer with NES-style pixel art aesthetics
- **Friendly Mode** — optional setting to disable friendly fire
- **Camera Tilt** — swipe up or down with two fingers (trackpad or touch screen) during a game to lean the camera back, up to 45°, like Google Maps. Walls rise as blocks and trees float above their shadows; swipe back down to return to the flat top view. It changes only the picture, not the game (`frontend/cameraTilt.js`)

---

## V2: Mega Monsters

The repository holds two games. **Mega Monsters** (V2) opens by default: [`/`](http://localhost:8000/) leads to
`/v2/`. **Mega Tanks** (V1) is at `/index.html`, and each title screen links to the other. The same server runs both.
A fresh V2 start uses the family's chosen settings (`START` in `frontend/v2/settings.js`); the presets still offer
Little kid, Easy, Normal and Hard.

In V2 you are a small blocky hero instead of a tank. Build a world, then play it and survive the nights.
The title screen has three big buttons: *Play* plays the world you are working on, *Build* starts a new empty
world, and *Edit* goes on with yours. `Esc` always leads back there. During a game the side panel is hidden,
so the whole screen is the world.

- **Made for small children first**: a new player starts on the *Little kid* preset. The hero fights on his own,
  lives are unlimited, and there are only a few slow zombies. *Easy*, *Normal* and
  *Hard* are one click away in Settings.
- **Ground**: every new world gets a random ground look: grass, snow, desert, black sand, ice, volcanic rock,
  swamp or red Mars dust. It is only a look; real lava, ice and water are blocks.
- **Building**: 77 blocks on six picture pages, including *Home*: furniture to build and decorate a house. Drag a block onto the field, or pick it and press `C` at the mouse.
  Hold `C` or the left mouse button to draw. Right-click or `V` removes.
- **Tools**: a row above the buttons holds the *Eraser*, which removes what it is drawn or dropped on, and the
  *Hand*, which lifts a placed creature or any block and puts it somewhere else. In a game the hand waits in the corner of the
  screen: with it you pick up any creature, animal or zombie (not the hero) and carry it. Picking
  a creature shouts its name, and picking a block or a tool says its name. While building no hero walks about; one appears only where you place it. In a game the world stays as you built it: nothing can be placed or removed.
- **Creatures in your world**: while building, two more pages hold *Good guys* (your hero, knight, archer, pet raptor,
  big strider) and *Bad guys* (zombies, raptor, spider, ghost). Good guys fight bad guys. With a bad guy
  placed the world is a battle: nobody else comes until the bad guys are beaten. Then the game does not stop: it
  goes on as a normal endless game, with days, and zombies at night. If the good guys all fall first, the game is
  lost. Leave the hero out to just watch; the arrow keys then move the view.
- **Animals**: a third page holds ordinary animals: piranhas, an orca and a blue whale (*Water*), birds and an eagle
  (*Sky*), and a dog, cat, cow, pig, sheep, chickens and a horse (*Farm and pets*). Each goes only where it lives:
  water animals in water, farm animals and pets on dry land, birds on any open cell. Pouring water under a farm
  animal, or building a wall on any animal, takes it away. Animals are on nobody's side: nobody hurts them and they
  hurt nobody, except piranhas, which nip anyone who steps into their water. The dog follows the hero, the farm
  animals run from bad guys, the whale blows water and the orca jumps.
- **Monsters and legends**: both pages also hold 17 horror monsters (Herobrine, The Rake, Verity, Falsity, Slenderman,
  Stalker, Weeping Angel, Jacky the Clown and more) and, after a *Legends* line, 9 big legends (Leviathan, Kraken,
  Ignis, Netherite Monstrosity, Tremorzilla, Warden, Siren Head, Wither, Ender Dragon). Both sides look the same: bad ones have red eyes and a
  dark-red shadow, good ones light-blue eyes and a soft blue glow. Each fights its own way: Verity floats as a sweet
  smiling yellow orb and only turns into its tall, evil self once something hits it; Falsity, its blue twin, grins and
  floats through walls; Slenderman never walks but blinks closer and keeps away from torches; Siren Head's wail makes
  everyone near slow; the Stalker and the Angel move only when nobody looks, Eyes in the Darkness is weak near light, the Warden finds what moves. 
  Leviathan and Kraken bring their own pond.
- **Play toolbox**: in a game, four small buttons at the bottom left: the eraser (click or sweep to take away a
  creature or a block, never the hero), the hand (every game starts with it; it also picks up and moves the mixer and the black hole: click anywhere on
  the machine or the hole's disc, then click where it goes), and the black hole and the Potion Portal (click an empty
  spot to put one there or move it).
- **Black Hole**: the *Hole* button in the tools row; one fits on a map. Its glowing halo, about 2½ tiles round,
  is exactly how far it pulls; light bends under it and a tilted disc of fire turns round its core. In a game it
  pulls in any creature or zombie inside the halo, harder the closer it is, and swallows it: the creature hangs on and
  shakes, is lifted off its feet, then whirls in faster and faster, stretched long and glowing hot with ghostly copies
  behind it, and is gone in a flash, a ring of light and sparks as the core swells. In the 3D view the core, its disc
  and what it swallows stand up off the floor. It tears every block in its field
  out of the ground, nearest first (not obsidian or the mixer), and eats hearts, apples and shields lying there.
  The hero is pulled too, but only spun round and thrown back out. Drop a monster or a block on it with the hand
  to recycle it. What goes in comes out flying, always landing outside its field: something alive comes out as bones, which
  crumble away after 3 seconds; an object (a block, a heart) as some other object, never bones. Instead of that, a
  mixed monster gives a treasure about every other time (a normal monster only rarely, an object never): a
  treasure that is on no page (diamond, ruby, emerald, sapphire, purple crystal, gold or silver coin, pearl, crown,
  star gem, rainbow crystal, golden egg). Walk over a treasure or click it to collect it; the collection shows at
  the top left and lasts one game (every game starts with none).
- **Legends**: drag a treasure from the collection into the Monster Mixer along with a monster (or anything), pay
  the right sound coin, and out comes a legend instead of a mix: always a friend, very strong, with a glowing aura.
  Each treasure has its own (a Crystal Dragon from a diamond, a Ruby Phoenix from a ruby, and ten more, listed in
  `frontend/v2/legends.js`). They are on no page, so they are only found by trying. A treasure taken back out of
  the mixer goes back into the collection; one spat out after two wrong coins lands on the ground.
- **Monster Mixer**: a machine with 2 funnels. It is the *Mixer* button in the tools row, next to the Eraser and the
  Hand: click it and then the map, or drag it out. One fits on a map. In a game the mouse is a hand: it grabs any creature by its picture, or picks up any block (trees, stones,
  the mixer itself) and puts it down elsewhere. Drag it, or just click once to pick it up and click again to put it
  down. Drop creatures or blocks (a tree, TNT, a wall...) into the mixer. When it is full, its speaker says a
  real three-letter word three times, slowly and clearly ("cat... cat... cat"; 100 words: CAT, DOG, SUN, FOX, HEN,
  MAP, WEB, ZIP...), and five gold coins appear next to the hand, in big capital letters, all three-letter words.
  The *Words* page of the settings can also let it ask for two-letter sounds (SH, EE,
  AT...), said three times on their own, never with their word. The wrong coins share no letter with
  the right one and never sound alike. Click the speaker to hear it again. A wrong coin sets off a red alarm: the machine shakes and its
  siren spins for 2 seconds, then the coins come back shuffled and it says the sound again. After a second wrong
  coin it spits out everything that went in, creatures flung out of its jaw and blocks landing nearby: start over. Drag the matching coin into the machine: lightning, red
  goo, and out of its toothed chute comes one mixed monster that roars its name ("Grinning Cowman!"). Most are
  friends and glow green; about one in three is evil ("Evil Dread Cowman"), glows red and attacks you.
  You can always tell what went in (`frontend/v2/genes.js`): every creature, zombie and block passes on its
  signature features, the most telling first, and every part shows at least one. A cow gives spots, cow horns, a
  pink muzzle, a tufted tail, hooves and a bell; a spider many legs, many eyes, pincers and a fuzzy abdomen; a
  pumpkin a carved glowing head; a snow block a carrot nose and a top hat; books reading glasses; a spring
  springs for feet; a bed a nightcap and floating "zzz"; a piano keys for teeth. The first part mostly picks the
  body: blob, beast, two legs, many legs, centipede, serpent, floater, wings, fish, snail shell, hopper, a golem
  of blocks, or an object come to life (a fridge, wardrobe, toy chest whose lid bites, toilet, TV, bed, sofa,
  table, piano, bookshelf or TNT, on legs). Tall ones run from about ⅔ to 2½ times normal size.
  A mixed monster is one whole creature (`frontend/v2/mutantArt.js`), not pieces of its parts. It is one of 13
  kinds (`KINDS` in `engine.js`), each with its own colours, skin, eyes, mouth and air round it: cute (pastel, big
  shiny blinking eyes, blushing, hearts), shiny (polished gold, silver, copper or a cut jewel, star eyes, a crown,
  glints), candy (stripes, sprinkles or a lollipop swirl, hearts for eyes), silly (loud colours, sewn-on patches,
  spots or a sliding rainbow, googly eyes, laughing out loud, a party hat), slimy (wet goo with bubbles rising in
  it, eyes on stalks, dripping), starry (the night sky inside it, stars going round), robot (plates and rivets, a
  visor or lamps, a speaking grille, steam and sparks), spooky (fire behind carved eyes and grin, bats), random (a
  bit of everything), weird (pale, big black glossy eyes, a grin from ear to ear), creepy (pale, too many eyes or
  one huge one, a grin too wide, a twitch), scary (dark, glowing slit eyes, fangs, drool, horns, spikes), or tall (tall and thin, long arms, an object for a
  head, swaying). Tall ones are each built differently (`tallBuild` in `engine.js`): a thin body, bare bones, a long
  coat and tie, a hooded robe, a hunch or huge shoulders; straight legs, bird-like bent legs, stilts, three legs, or
  none at all, just trailing rags as it hovers; two arms or four; long or short legs, arms, body and neck; and a tone
  (shadow grey, pale, rust, moss, ink blue, bark, violet or crimson). The head is one of 18: a street lamp, a TV full
  of static, a radio, a bell, a birdcage, hands, an antlered skull, a pumpkin, a clock spinning too fast, a candle,
  a smiling mask, a gramophone horn, a crescent moon, a ghost-lit lantern, a camera, a fishbowl, an umbrella or a
  teapot. Friends are often cute, shiny, candy or silly, evil ones mostly scary, creepy or spooky, and what goes in
  leans it: gold to shiny, water to slimy, a TV or iron to robot, a ghost or a pumpkin to spooky. Each has its own
  build too: chubby or skinny, squat or stretched, with a big or a small head. Weird ones, and now and then a
  scary, creepy, spooky or random one, are built in a horror form
  (`FORMS` in `engine.js`), picked from the body its parts lean to: a body or an object (a house with lit windows
  for eyes and a door full of teeth, a fridge, a TV, a toilet) on long jointed spider legs, sometimes with a face
  on a long neck; a head, often a bare skull with a dropping jaw, on a long snake neck rising from a coil or a
  small body; a gaunt beast on stilt legs, ribs showing, with a long snout full of fangs; a huge face with a
  crest of hair on a crawling body with long thin arms; a body that is one big mouth (a TV's screen is all
  mouth), with thin limbs and tentacles below; a worm rearing up, its front a round mouth with rings of fangs; a
  hulk with a small head and a much bigger mouth on its belly, with eyes where eyes should not be; or a thin
  ribbed figure with legs bent back, arms past its knees and spines or tentacles down its back. Mouths are big:
  red gums, uneven fangs or flat too-human teeth, a tongue, drool; they chew slowly and snap wide when it
  bites. All the others have a plain body: blob, beast,
  two legs, many legs, serpent (some with three heads), floater (ghost or jellyfish) or wings (it flies). What
  went in shapes it: a spider makes many legs likely, a bird wings, a fish fins or tentacles, a tree bark and
  leaves, lava glowing cracks, ice crystals, TNT a fuse; its colours come from its parts, tuned to its mood. Its
  size runs from tiny to colossal at up to ten times normal; colossal ones stride over walls and shake the ground.
  Each is outlined in its mood's colour and shaded, so it stands out on any ground, and the air round it fits:
  static round a weird one, flies buzzing round a creepy one, smoke and embers over a scary one, fog at
  a tall one's feet. Creepy walkers stoop, with arms hanging to the ground and a head tipped over.
  Click a funnel to take a creature back out. The mixer asks for 100 real three-letter words that cover the
  sounds of English (`WORDS_3` in `phonics.js`). It deals them like a pack of cards (`WordDeck`): each comes once
  before any comes again, also from one game to the next, and the other coins are dealt evenly too. The *Words*
  page of the settings has a row of boxes for the Mixer and one for the Potion Portal: 2 letters (50 sounds: digraphs and
  common short word endings), 3 letters, 4 letters (50 words: FROG, SHIP... `WORDS_4`). Tick any of them for each
  machine, at least one; the ticked ones are mixed. At first both have only 3. Presets leave them.
- **Potion Portal**: a glass jar that brings a mixed monster back. It is the *Potion* button in the tools row and in
  the play toolbox; one fits on a map. Every mixed monster in the Monster Book has a potion recipe on its right page: 3
  to 5 things in order, each a block, a creature or a zombie (good or bad ones of a sort are the same). Look it up in
  the book, also while building, and place what it needs. In a game, drop the things into the jar with the hand, in
  that order. Each one changes the colour of the liquid and shows above the jar with a green tick. What does not come
  next in any recipe of the book is not taken and goes back to its place, so nothing can be made by guessing that was
  never in the book. A click on the jar's neck gives the last thing back. After the last one the jar boils, smokes in
  all colours and says a real word, of three letters unless the *Words* settings say otherwise. A panel opens where 7 or 8 letters fly
  slowly about: the word's own, mixed with random others. Click them in the right order (the speaker says the word
  again); a wrong letter only shakes. With the last one out comes the very same monster: name, side, looks, size and
  weapon. There is no hurry at the panel; only when the player leaves it (the mouse goes off it, a click elsewhere, or
  the hero walks) for 15 seconds does the jar throw everything out again.
  About 1 in 20 mixed monsters is *super legendary*: twice as tough, gold stars fly round it, and the last thing its
  potion needs is another mixed monster from the book, which has to be made first. A page that another potion needs
  cannot be taken out; one that is taken out still counts as seen, so its potion keeps working.
  How recipes stay apart (`frontend/v2/potions.js`): a new monster grows from one number that holds its two parts, its
  side and which of their many children it is. The recipe is that number, scrambled so that no two numbers meet, and
  written with the 125 ingredients for digits. Two monsters can so never share a recipe, on any computer. The first
  ingredient alone tells how long a recipe is, so none is ever the start of another. Monsters saved before potions get a
  recipe worked out from their looks, a third of them each length, checked against the rest of the book. The list of ingredients must never change.
- **Monster weapons**: every mixed monster and legend carries a weapon (`frontend/v2/weapons.js`, drawn by
  `weaponArt.js`). A weapon is an element (fire, lava, ice, snow, lightning, water, bubbles, acid, rock, wind,
  sunlight, gold coins, candy, stars, hearts, rainbow, music, bees, ghosts, shadow, bones, webs, bombs, leaves,
  feathers, or a builder: bricks, planks, stone, snow blocks, glass, hay, pumpkins, gold blocks), a way of firing
  it (blaster, cannon, spray, breath, stream, ray, bomb thrown over walls, rain from the sky, burst all round,
  homing swarm, boomerang, or for builders a wall), and sometimes a twist (Mega, Rapid, Twin, Bouncy, Homing,
  Splitting): 2,057 weapons, each named the way a child says it ("Snow Cannon", "Mega Brick Stream", "Bee Swarm").
  What the monster is made of and its mood pick the weapon: an ice monster mostly gets something cold, a cute one
  hearts, candy or bubbles, a scary one fire or lightning. Fire and lava burn, ice and snow slow, bubbles, candy,
  music and webs hold still, lightning jumps to the next bad guys, hearts mend friends nearby, water and wind
  knock back. A monster fires its weapon by itself (more slowly, and an evil one softly at you). Weapons never
  break blocks (TNT still goes off).
- **Riding**: walk up to one of your own mixed monsters or legends: it stops and waits, and a "E RIDE!" bubble
  pops up over it, with a yellow ring round its feet. Press E (or click the bubble, or a gamepad shoulder button):
  the hero leaps at it, shrinks and spins, and dives inside it ("YOU'RE IN!"). The hero is hidden while you steer
  the monster from inside; a bouncing yellow arrow over it shows which one is you. The arrows
  steer it, a little faster than it walks alone; fliers and giants go over walls. X (or F) fires its weapon,
  aimed at the nearest bad guy ahead; breath and streams fire for as long as it is held. A rider's builder
  weapon lays its blocks where the shots stop: a brick stream lays a row of bricks, a plank wall puts up a wall.
  Hits on the rider land on the monster. E hops off to one side. If the monster is lost (erased, killed) the
  rider tumbles off; the black hole spins a ridden monster round and throws it out, never eats it.
- **Solid walls**: nobody walks, floats or is thrown through a block. Bad guys smash any block in their way except obsidian, which nothing breaks (not monsters, bombs or storms); good guys never do. Only the
  Wither, the Ender Dragon and Falsity float over walls, and Slenderman blinks past them.
- **Settings**: every part of the game, zombies, creatures, weather, blocks, and the screen (game scale, panel and
  text size, sound). Changes work at once, also in a running game, and are kept in the browser. A pinch on the
  touchpad (or `+` and `−`) zooms the map while building or playing.
- **Hero**: `WASD` or arrows walk, `Space` or `X` fights, `F` shoots the bow, `Esc` goes to the title screen.
- **Gamepad**: stick walks, A fights, Y shoots the bow, Start goes to the title screen. While building, B places
  and X removes in front of you, and LB/RB change the block.
- **Zombies**: shambler, runner, spitter and brute. They break walls to get to you.
- **Weather**: wind, snowstorm, thunderstorm, tornado, fog and meteor shower. It affects everyone.
- **Wild creatures**: raptor packs, striders, giant spiders, Slenderman and ghosts. Each one is a bad guy
  (red `!`, hunts you) or a good guy (green arrow, hunts zombies) and changes its mind every few seconds.
- **No limits**: place as many good guys, bad guys, legends and animals as you like.
- **New random worlds** (*Random* in the builder, or *Play* before you have built anything) hold every kind of
  block, one mixer near home, your hero, a few good guys nearby and a band of bad guys further out, picked from every sort, monsters and
  legends too, and animals, each where it lives, all over the big map. The game goes on with days and zombies; the map shows bad guys as red dots and good guys as blue ones.
- **Camera tilt and 3D view**: the camera leans back by the *Camera tilt* setting (Settings, Screen; 10° to start,
  0 looks straight down), on the title screen, in the builder and in games. Swiping does not change it. Tilted, the world
  turns into real 3D (`frontend/v2/view3d.js`, a prototype, using three.js saved in `frontend/v2/lib/`): solid blocks
  are cubes with their pictures on every side and shaded faces (tall furniture like the fridge is a taller box), and
  creatures, the hero, trees, cacti, the door and the mixer are solid cut-outs of their pictures (the picture in thin
  layers front to back, like items in block games); the floor is the usual drawing. Tilted further, the camera lowers and looks up to the
  horizon: a blue sky with the sun, drifting clouds, mountains and hills, and the ground going on past the map into
  the haze. Nights darken it like the flat view and bring the moon and stars. The mouse, the hand and coins point into the 3D scene. Settings, Screen: *Camera tilt* (0° to 60°) and *3D view when tilted* (off: the flat picture just leans back,
  `frontend/v2/tilt.js`).
- **High walls**: wall blocks (planks, stone, brick, glass, the coloured blocks, dirt, snow, hay and more) build up
  to 4 high: place the same block again on it, or in a game carry one onto a wall of the same block. The eraser, the
  hand and breaking take one block off the top at a time. Heights are saved with the world.
- **Monster Book**: a book icon sits at the top left in a game (`frontend/v2/book.js`). Drag a mixed monster or a
  legend onto it with the hand (the icon lights up) to keep it: the book opens big, the monster appears on a new page
  with sparkles, its name is written below it and said, and the book closes again. The monster stays in the game.
  Click the icon to read the book: the arrow keys or the ◀ ▶ buttons turn the pages, 🔊 says the name, and the bin
  takes a page out after a big yes/no. On its page each monster moves as if alive, as big as the page allows without
  changing its shape. The game waits while the book is open, and it opens again
  on the page where it was left. Pages are kept in this browser, at most 300.
- **Where it lands**: while the hand carries a creature or a block in a game, a yellow mark shows where it will land
  if let go now: a ring on the ground for a creature, a see-through yellow block (on top of a wall when it builds it
  up) for a block. Over a cell that is taken, a red block shows under the mouse, and the yellow one where it goes back.
  Carried near the mixer, the machine gets a dashed yellow frame; over it (letting go puts it in) the frame is bright
  with a bouncing arrow. Coins and treasures light it up the same way. In 3D the mixer's buttons and funnels are
  clicked where they show on the standing machine, at any angle.
- **Grabbing**: in 3D the hand picks up a creature anywhere on its picture, with a few pixels to spare, not only by its
  feet. Whatever the hand would pick up gets a white ring round its feet, and the mouse shows an open hand.
- **Looking around**: in a game, put the mouse at an edge of the field and the view moves that way, so you can see the
  world without walking there. Walking (arrows, WASD) brings the camera back to the hero.
- **World size**: worlds are 192 × 126 tiles (3 times as wide and tall as before). A world saved when they were
  64 × 42 opens in the middle of new land made round it. New worlds have about nine times as many huts, blocks, bad
  guys and animals, spread over the map; night zombies come in just out of sight round the hero.
- **iPhone and iPad** (`frontend/v2/touch.js`): the game finds the device on its own. A screen whose main
  pointer is a finger is an iPhone when its short side is under 600 points, else an iPad; a computer (one with a
  touch screen too) keeps the mouse and keys, and nothing changes there. Screen → "Device" (Auto, Computer, iPad,
  iPhone) picks one by hand. In a game a touch device gets a stick at the bottom left to walk, a big red sword
  button and a blue bow button at the bottom right, a green RIDE button that shows when a friendly monster is close
  (OUT while riding), and a ☰ button at the top right for the title screen. The hand, eraser and black hole, and
  the coins, sit at the bottom middle between the thumbs. A finger picks up monsters, blocks, coins and treasures
  as before (press and drag, or tap it and then tap where it goes); a finger on empty ground drags the view round,
  and walking brings it back to the hero. Two fingers move the map (while building too), and a pinch zooms. A
  full screen button sits at the top right of the title screen and beside ☰ in a game; where the browser cannot fill
  the screen (Safari on an iPhone), it shows how to add the game to the Home Screen instead. An
  iPhone gets smaller text and controls and a bigger Monster Book, shows the world twice as big as it would for
  its height, and asks to be turned sideways when held upright. Controls stay clear of the notch. To play, open
  `http://<your Mac's address>:8000/` on the iPhone or iPad on the same Wi-Fi (the server listens on the home
  network); in Safari, Share → "Add to Home Screen" makes it open full screen like an app.
- **Big battles stay fast**: everyone who hunts a side shares one map of the shortest way to its nearest member
  (`spread` in `world.js`, `Game.flow`), looks only at who is near (`Game.around`), and a horde of over 150 zombies
  thinks in two halves, by turns. In 3D all moving things share a few big picture sheets drawn in one go
  (`cards3d.js`): zombies in the same pose share one picture, a crowd repaints its pictures in turn, and nothing
  off the screen is drawn. When a block comes or goes only that block is changed, not the whole world.
- **Sound on phones**: an iPhone allows sound only from the end of a tap, and its own reading voice stops the
  game's sound. So on a phone or tablet names are said from recorded words (`voice.js`, `sounds/words/`, made by
  `node tests/v2/make-words.mjs` on a Mac; run it after adding a creature, block, treasure or weapon), a made-up
  name from the pieces it was mashed from, and `sound.js` starts the sound again whenever something stopped it. On a
  computer the browser's voice says the names; when it hangs (0.7 seconds without a sound) the recorded words take over.
- **Online**: `netlify.toml` publishes `frontend/v2` as plain files on Netlify, with no build and no server. Online
  there is no Mega Tanks (V1): its link and its maps are hidden. Worlds, settings and the Monster Book are kept in
  each browser, so every device and every address has its own.
- **Sharp monsters**: mixed monsters are drawn with smooth shapes at the size they are shown (finer cards in 3D, the
  full page in the Monster Book), so they stay sharp up close instead of being a small picture blown up.
- **Bigger reaches farther**: a bigger monster's weapon reaches farther (a Giant about twice as far, a Colossal three
  and a half times), its shots leave from the edge of its body, and they are bigger.
- **Building view**: while building the hero stands still and only the view moves. Put the mouse at an edge of the
  field, or past it out of the window, and the map scrolls fast; the arrow keys scroll too.
- **Worlds**: saved in the browser. V2 can also open your V1 maps; it never changes them.

V2 runs fully in the browser (`frontend/v2/`). `engine.js`, `creatures.js` and `weather.js` hold the rules,
`monsters.js` and `monsterArt.js` hold the monsters, `units.js` lists the creatures you can place, `phonics.js`
lists the mixer's sounds, `render.js` and `art.js` draw, and `main.js` handles the page and input. Every
setting and preset is in `settings.js`.

```bash
node --test tests/v2/engine.test.mjs    # rules (Node 22+)
node --test tests/v2/potions.test.mjs   # potion recipes and the Potion Portal
node --test tests/v2/browser.test.mjs   # plays the game in Google Chrome
node tests/v2/make-sounds.mjs           # remakes the mixer's sound clips (macOS, needs ffmpeg)
```

The sound clips in `frontend/v2/sounds/` are made from real recordings in `tests/v2/recordings/`: a two-letter sound
is cut out of its word (`phonics.js`, field `word`) and the word itself is never played; a three-letter word is its
whole recording (all free recordings from Wikimedia Commons, listed in `tests/v2/recordings/CREDITS.md`). Every clip says it three times, slowed a little so it is clear. They are free recordings from Wikimedia Commons, credited in
`tests/v2/recordings/CREDITS.md` (CC BY-SA 3.0). The sound is cut out of its word at the times in
`tests/v2/recordings/cuts.json`, which `python3 -I tests/v2/find-cuts.py` finds (add `--pictures DIR` to see each cut
on a spectrogram; an entry marked `"hand": true` is kept as fixed by hand). Every clip is set to the same loudness.
A word with no recording falls back to the Mac voice. To remake one sound, run `node tests/v2/make-sounds.mjs sh`.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3, FastAPI, Uvicorn, WebSockets, Pydantic v2 |
| **Frontend** | Vanilla JavaScript (ES modules), HTML5 Canvas 2D, CSS |
| **Fonts** | Google Fonts — "Press Start 2P" |
| **Testing** | Pytest, pytest-asyncio, httpx, Playwright (E2E) |
| **Asset Generation** | Pillow (optional, for regenerating sprites) |

No frontend build step is required — the backend serves the `frontend/` directory as static files.

---

## Project Structure

```
mega-tanks/
├── backend/
│   ├── main.py            # FastAPI app & Uvicorn entry point
│   ├── api.py             # REST API router
│   ├── ws.py              # WebSocket handler (/ws/game)
│   ├── game_engine.py     # Core game loop & physics (GameEngine class)
│   ├── tank.py            # Player and enemy tank entities
│   ├── bullet.py          # Bullet entity
│   ├── tile_registry.py   # All tile type definitions
│   ├── map_model.py       # Map schema & default grid (64×42)
│   ├── map_store.py       # Map persistence (maps/ directory)
│   ├── mode_registry.py   # Game mode definitions (ConstructionPlayMode)
│   ├── ai_interface.py    # AIAgent abstract class & PatrolAgent
│   └── tests/             # Pytest unit tests
│       ├── test_map_model.py
│       ├── test_map_store.py
│       └── test_tile_registry.py
├── frontend/
│   ├── index.html         # App shell
│   ├── app.js             # Screen routing & UI orchestration
│   ├── editor.js          # Map editor logic
│   ├── game.js            # Canvas renderer & game client
│   ├── hud.js             # HUD (score, lives, stars, enemy count)
│   ├── api.js             # REST API client
│   ├── audio.js           # Sound effects
│   ├── spriteAtlas.js     # Sprite sheet rendering
│   ├── style.css          # NES-style UI stylesheet
│   └── assets/            # Images, sprite sheets
├── maps/                  # Saved map JSON files
├── tests/
│   ├── verify_server.py   # Manual integration smoke test
│   └── e2e/               # Playwright end-to-end tests (currently skipped)
├── scripts/
│   └── generate_sprites.py  # Sprite asset generation (requires Pillow)
└── requirements.txt
```

---

## Getting Started

### Prerequisites

- **Python 3.10+**
- A modern browser (Chrome, Firefox, Safari, Edge)

> **Chrome note:** Chrome blocks certain ports as unsafe (including 6666). Use the default port **8000** for local development.

### Installation

Clone the repository and install Python dependencies:

```bash
git clone https://github.com/<your-username>/mega-tanks.git
cd mega-tanks
pip install -r requirements.txt
```

### Running the Server

Start the server from the **project root** (so `backend` is importable as a package):

```bash
python -m backend.main
```

Then open your browser at [http://localhost:8000](http://localhost:8000).

The port can be overridden with the `PORT` environment variable:

```bash
PORT=9000 python -m backend.main
```

#### Click-to-start app (macOS)

Double-click **`Mega Tanks.app`** in the project root (or **`Start Mega Tanks.command`**, which builds
it). The app is a menu bar launcher: it starts the server on port 8000 and shows a
`Mega Tanks: Running` / `Mega Tanks: Stopped` status label. The only menu action is
**Stop and Quit**, which shuts the server down and removes the icon. Server output goes to
`server.log`.

Building requires `swiftc` from the Xcode Command Line Tools (`xcode-select --install`); the bundle is
a build artifact (gitignored), so re-run `Start Mega Tanks.command` after a fresh clone or if the
project directory moves. Double-clicking the app itself is fine once built.

---

## Gameplay

### Construction Mode (Map Editor)

1. From the **Title Screen**, select **Construction**.
2. Choose a tile from the **palette** and paint the 64×42 grid.
3. Use the toolbar to **Generate** a random map, **Clear** the grid, or **Save** with a name.
4. Load any previously saved map from the list, or **Delete** maps you no longer need.
5. Hit **Play** to launch a session on your current map.

A map must pass server-side validation before play begins (base tile placement is required).

### Play Mode

The default game mode (`construction_play`) starts with:

| Setting | Value |
|---|---|
| Enemy count | 20 |
| Player lives | 3 |
| Win condition | Destroy all enemies |
| Lose condition | Base destroyed **or** all lives lost |

The frontend connects to the backend over WebSocket and renders server-authoritative state snapshots on an HTML5 Canvas at ~60 fps.

### Enemy Archetypes

| Type | Description |
|---|---|
| `basic` | Standard speed and health |
| `fast` | High movement speed, low health |
| `power` | High-damage bullets |
| `armor` | Multiple hit points, slow |

### Terrain & Tiles

| Tile | Behavior |
|---|---|
| **Brick** | Destroyed by bullets |
| **Steel** | Blocks bullets (requires upgraded tank to pierce) |
| **Water** | Impassable to tanks; bullets pass through |
| **Forest** | Tanks and bullets pass through; tanks are concealed |
| **Ice** | Tanks slide (reduced friction) |
| **Lava** | Damages tanks on contact |
| **Conveyor** (4 directions) | Pushes tanks in a fixed direction |
| **Mud / Sand** | Reduces tank speed |
| **Ramp** | Launches tanks into an airborne state |
| **TNT / Special TNT** | Explodes on contact; chains to adjacent TNT |
| **Nuclear Bomb** | Like TNT, but with a mushroom cloud and a circular blast 12 cells wide in every direction; chains with TNT and other bombs. Placed by hand only |
| **Green Crystal** | Absolute wall: nothing destroys it (not even a nuclear blast) and nothing passes it, including giant and airborne tanks. It also shields whatever is behind it from explosions. Placed by hand only |
| **Glass** | Multi-stage crack progression before breaking |
| **Wormhole** (orange, blue) | Each 2×2 block is one portal. Place blocks in pairs per colour: the first two blocks of a colour in reading order link to each other, then the next two. A tank that drives onto one block comes out of the other at the same spot inside the block; a bullet leaves the other block in the same direction. A warped tank must step off before it can warp again. A block with no partner does nothing |
| **Prism** | Solid, indestructible. A bullet that hits it splits in three: it keeps going straight and two new bullets leave to its left and right. Same owner and team. Grenades stop at it like at a wall |
| **Mimic Brick** | 2×2 block that looks exactly like a brick. When a tank comes within 2 cells it blinks for 1 second, then the whole block wakes as one mimic that walks toward the player side, hurting on contact. A bullet on any cell wakes it at once and does not break it; once awake, one bullet breaks the whole block |
| **Gum Blob** | 2×2 block, solid. One count per block: it swallows every bullet that hits any of its cells and shows how many it holds. On the 5th the whole block bursts into empty floor and spits the bullets out up, down, left, right, and once more the way the last bullet came. The block and one cell around it are sticky for 5 seconds and slow tanks |
| **Tilt Plate** (4 arrows) | When any tank drives onto it, the whole arena tilts for 3 seconds: tanks, bullets and awake mimics are pushed in the arrow direction. The screen skews and shakes. The plate is dim and rests for 10 seconds |
| **Auto-Turret** | 2×2 placement; fires automatically at enemies |
| **Sandworm** | Snake-like roaming hazard |
| **Rainbow / Mushroom / Chick pads** | Special progression tiles |
| **Money / Golden Frame** | Triggers golden eagle timer mechanic |
| **Base (Eagle)** | Protect this — losing it ends the game |

### Tank Upgrades

Collect **star pickups** to upgrade your tank across three levels:

| Stars | Effect |
|---|---|
| 1 | Increased fire rate |
| 2 | Multiple simultaneous bullets |
| 3 | Bullets pierce steel tiles |

---

## API Reference

### REST Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/tiles` | Returns tile metadata for the editor palette |
| `GET` | `/api/maps` | List all saved maps |
| `POST` | `/api/maps` | Save a new map |
| `GET` | `/api/maps/{name}` | Load a specific map by name |
| `DELETE` | `/api/maps/{name}` | Delete a map |
| `POST` | `/api/maps/{name}/validate` | Validate a map before play |
| `POST` | `/api/game/start` | Start a game session |
| `POST` | `/api/game/stop` | Stop a game session (`?session_id=...`) |

**Start game request body:**

```json
{
  "map_name": "my-map",
  "mode": "construction_play",
  "session_id": "unique-session-id",
  "settings": {
    "friendly_mode": false
  }
}
```

### WebSocket Protocol

Connect to `ws://localhost:8000/ws/game?session_id=<session_id>`.

**Client → Server messages:**

```json
{ "type": "input", "direction": "up" | "down" | "left" | "right", "fire": true }
{ "type": "pause" }
{ "type": "ping" }
```

**Server → Client messages:**

```json
{ "type": "state", "data": { ... } }
{ "type": "pong" }
{ "type": "error", "message": "..." }
```

---

## Testing

### Unit Tests (backend)

```bash
pytest backend/tests/
```

Covers map model validation, map store filesystem operations, and tile registry.

### Integration Smoke Test

Requires a running server (default port 6666 for this script — use `PORT=6666 python -m backend.main`):

```bash
python tests/verify_server.py
```

### End-to-End Tests (Playwright)

E2E tests live in `tests/e2e/` but are currently skipped until `pytest-playwright` is installed:

```bash
pip install pytest-playwright
playwright install chromium
pytest tests/e2e/
```

---

## Scripts

### `scripts/generate_sprites.py`

Regenerates sprite sheet assets. Requires [Pillow](https://pillow.readthedocs.io/):

```bash
pip install Pillow
python scripts/generate_sprites.py
```

This is only needed if you want to modify or regenerate the pixel art assets.

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8000` | Port the server listens on |

CORS is configured to allow all origins (`*`) — suitable for local development. For production, restrict `allow_origins` in `backend/main.py`.

Maps are stored as JSON files in the `maps/` directory at the project root.

---

## Known Issues

- **Port mismatch:** `backend/main.py` defaults to port **8000**, but `tests/verify_server.py` and `tests/e2e/conftest.py` expect port **6666**. Run the server with `PORT=6666` only when running those scripts, or update the scripts to match port 8000.
- **`test_word_logic.py`:** `backend/tests/test_word_logic.py` imports `backend.word_logic`, which does not currently exist in the repository. This test will fail until the module is added.

---

## License

This project is not yet licensed. Add a `LICENSE` file before publishing.
