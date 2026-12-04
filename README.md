# DriftWarp

An endless, procedurally generated space drifter with old-school vector graphics.

There is no map, no coordinates and no home planet. Space is made as you fly and forgotten once it's behind you.
If you turn back to find something you passed, it's gone. Your home is your ship.

**[Play DriftWarp free in your browser](https://msjmaps.github.io/DriftWarp/)**

<p align="center">
  <img src="driftwarp-fight.png" width="49%" alt="A fight in a rock field: a bone wyrm and two raiders close in">
  <img src="driftwarp-leviathan.png" width="49%" alt="A leviathan attacks a raider hideout while its guns fire back">
  <img src="driftwarp-strange-space.png" width="49%" alt="Strange space: a gravity well, glowing shapes and a capital ship">
  <img src="driftwarp-trade.png" width="49%" alt="Docked at a station: selling cargo and rare earths">
</p>

Food, water, fuel and ammunition run out. Find more or die trying. You get three ships, old arcade style.

## Play

Play it in your browser at https://msjmaps.github.io/DriftWarp/, or download it and open `index.html`. That's it: no install, no account. Your saved ship and high scores stay in the browser
you play in.

Two players: plug in a controller (an Xbox one works) and press A on the title screen. Your new ship gets a tail
gunner: the second player aims the rear turret with the left stick, fires with the right trigger, and picks
weapons with LB / RB.

On the title screen, Up / Down pick an option and Left / Right change it, such as how stable space is (from Very
stable to Terrifying). A ship keeps the space and mode it started in: while a saved ship is waiting, the title
shows them and won't change them (abandon ship, N twice, to choose again). When your ship is lost, Enter starts
again straight away, or Esc goes back to the title screen to change them first. Click once for sound
(browsers stay silent until you do) to hear the theme; O turns the music off or on (remembered), on the title
screen or while docked.

| Key | Does |
| --- | --- |
| W or Up arrow | Main engine (the only way to build real speed) |
| S or Down arrow | Nose thrusters: brake or back up |
| Left / Right arrows (or Q / E) | Side thrusters: slide sideways without turning. The key fires the thruster on that side of the ship, so Right pushes you left (swap it in settings.js: `swapSideThrusters`) |
| A / D | Turn |
| Space | Fire |
| 1 - 9 | Switch weapons |
| F | Force field on/off (burns fuel fast) |
| C | Cut your tether ships loose, or hook a loose one back on (fly close first) |
| J | Cargo hold: move supplies into the ship (fuel, rations and water fill their gauges, ammo loads your guns), or press T to dump cargo into space instead, crack water into fuel (C), and choose which weapons are mounted (Up/Down, Enter; X dumps one) (the game waits while it's open) |
| Right-click | Missiles: right-click a ship, station or monster to paint it, right-click again to fire |
| X | Pick the next kind of missile you're carrying |
| T | Tractor beam (if you have one): right-click now locks the beam on, right-click again pulls; T or X goes back to missiles |
| V | Nova Field on / off. Switching it off saves whatever it has left; V again relights that one first |
| I | Names under the ships (their faction) and the monsters on / off (remembered between games) |
| R | Drones: send them all out, or call them home |
| B | Long-range sensors: a marker flashes up the heading to a station |
| G | Autocannon on / off |
| H | Hail the nearest ship that isn't hostile |
| 0 | Warp: an emergency jump to somewhere completely new |
| Shift + K | Self-destruct: a 10-second countdown, then your ship is gone for good. Press K to stop it |
| P or Esc | Pause (saves your ship) |
| K (while paused) | Show every keyboard shortcut |
| M | Switch between keyboard aim and **mouse aim** (remembered) |
| L | Ship's log: read every message of the run (freezes the game) |
| F11 | Full screen (your browser's own key) |

**Mouse aim:** the ship turns toward your mouse pointer at its normal turning speed. W / Up is the main engine,
S / Down brakes, A / D (or the Left / Right arrows) fire the side thrusters (D fires the right-hand one, pushing you
left), and the left mouse button (or Space) fires.

Nose and side thrusters are weaker than the main engine and stop pushing once you're moving about 200 their
way, but they always brake at full strength. Each hit has a 1% chance to knock out a thruster.


- **Amber boxes** are derelict cargo pods. Fly into them to salvage supplies.
- Blowing a rock apart completely sometimes leaves **rare earths**. Ice rocks (blue) leave **water** instead.
  Rations, ammo and fuel come from wrecks, drifting cargo pods, ships, monsters and stations, not from rocks.
  Rocks never repair your hull. The hull slowly patches itself, but only up to half; a full repair takes a
  station.
- **Water into fuel.** In the cargo hold (J), press C to crack water into fuel, two water for every unit of fuel. It comes out of the hold first,
  then out of your drinking water: running dry of fuel or running dry of water, your call. Ice fields matter.
- Something new shows up every few seconds. The screen is never empty for long.
- Anything that drifts off screen is still out there: turn around and chase it. Only things far
  behind you (about two screens away) are forgotten for good.
- **Faint ticks** at the screen edge point to things just out of sight (red ones are hostile ships).
- **Factions.** Every ship belongs to a faction with its own colour, hull style, gun and job: ice miners,
  ore miners, traders, patrols, scavengers or raiders. Most ignore you and get on with their work. Some run
  if you attack them, others fight back. Only raiders come looking for you. Factions have wars with each
  other, so you may stumble into a battle, or get unexpected help. Attack a faction and it remembers;
  destroy its enemies and it warms to you. The pause screen lists the factions you've met.
- Some ships grab loot (pods, canisters, dropped guns) and will race you for it. Amber blips trail a ship
  that's carrying loot. Destroy it and everything it grabbed comes back out, but its faction will remember.
- Destroyed ships may drop supplies and their gun (the violet hexagon).
- **Space stations** turn up every few minutes. Fly slowly up to one of its docking arms (the T-shapes with the
  blinking lights) and its tractor beam draws you in and docks you; fire a thruster to break away. Docked, you
  can sell what's in your hold, buy supplies, repair your hull (H) and thrusters (T), and sell upgrade
  modules for good money (U). Many stations also sell a module or two, at a steep price (U, then B). Keys: F R W A (supplies), 1-4 (rare earths),
  Shift for all of it, B to switch between selling and buying, H to repair, Esc to undock. Prices differ from
  station to station. Hostile stations (raider bases, or factions you've angered) refuse you and launch their
  ships when you come close.
- **Jobs.** Now and then a station has work for you: a kind of monster, or a faction's ships, that need dealing
  with (Y to take it, X to turn it down). They'll tell you what, not where. Do it before space changes around
  you: credits come straight through to your account, and anything bigger comes out to you on one of their
  freighters (hail it). Cross them and the deal's off. Trade ships have work too, if you're short of credits:
  they've got trouble on their tail, and they'll pay you to keep them alive.
- **Long-range sensors (B).** Lost, hurt, out of supplies? Scan, and for a moment a marker at the edge of the
  screen shows the heading to a station. It can be a long way off, and there's no telling whether they'll be
  friendly until you get there.
- **Stations are powerhouses.** Each has a big gun (a lance, a sweeping beam or a plasma pulsar) that shoots down
  rocks drifting at it, helped by its parked guard ships. Anger a station and that gun turns on you: watch for the
  thin warning line and get out of its way. A station has 1,000 hull points. Destroy one and its whole faction
  will hunt you, but it spills a fortune, including its upgrade modules as gold stars.
- **Hail ships (H)** to hear from their captains and trade with them: small stock, steeper prices than a station,
  and only a few hundred credits to buy your goods. Once in a blue moon one offers to fly with you as a wingman
  for 500-1000 credits: it looks after itself first, then goes after whatever is attacking you, follows you
  through warps, and leaves after 5 minutes. (Wingmen aren't saved: closing the game ends the contract.)
- **Strangeness.** The further you roam and the more you fight in one sitting, the stranger space gets: the stars
  change colour, monsters grow more common and tougher, rare earths turn up more, and deeper in you'll meet violet
  crystal fields and gravity wells. Your log will tell you when things shift. Pausing keeps it; quitting doesn't.
- **Strange space changes who's around.** At each new level of strangeness, two factions you knew vanish and two
  new ones appear, with their own wars and attitudes. Your old friends and enemies won't follow you that far.
- **Giants of deep space.** From "weird" strangeness on you may meet capital ships (huge, slow, 2-4 station-style
  guns, an escort) and carriers (which launch fighters). You can outrun them. Bring one down for a fortune.
- **Don't overstay.** Hang around one station too long and word gets out: raiders and monsters start showing up.
- **Space monsters**, all made up on the spot: swarms of tiny mites that flock and nibble, segmented serpents
  (hit the head), drifting jellies that zap (some just graze on rocks), and rare leviathans that go after space
  stations and smash rocks out of their way. Stations and their guards fight back. Help a station kill a monster
  and its faction will be grateful. Monsters leave meat (rations), water, and sometimes rare earths.
- **Unknown lifeforms.** Besides those, the game invents whole new creature species as you go, built from a kit of
  bodies (blobs, eels, spiny shells, mantas; stranger space adds rings, clusters and crystal lattices), add-ons
  (tentacles, spikes, eyes, jaws, fins, glowing cores, armour plates) and behaviours: biting, spitting, charging,
  circling, zapping, splitting when killed, laying eggs, hiding among the rocks, blinking through space, pulling you
  in. The stranger space gets, the stranger they are. Each one is logged with a short description the first time
  you meet it, and its kind can turn up again later in the run.
- **Monsters aren't only after you.** They hunt other ships just as they hunt you, and the ships fight back.
  Some kinds of monster can't stand each other and fight on sight (the same two kinds always do), which can
  leave a meal of supplies for whoever is watching.
- **Not every rock is a rock.** Now and then a big asteroid has something inside. Come close and it starts to
  shake and crack, glowing from within, then bursts open. Shoot it apart first and what comes out is smaller.
- **Shortages.** Every warp jump, and every time space gets stranger, puts you in a new area. Past the first
  couple, each area runs short of one supply (fuel, rations, water or ammo): less of it turns up, and stations
  charge more for it, and pay more for yours. It might be worth keeping some in the hold.
- **Strange shapes.** Once space turns strange, some of the "rocks" in a field are glowing 3D shapes instead
  (more of them the stranger it gets). Crash into one and it hurts like a rock; shoot one and it breaks into
  smaller ones. They carry no supplies, but their smallest pieces can leave rare earths. Some are charged: watch
  for one that seems to breathe rings inward, or one that crackles. Charged ones are more dangerous and more
  often worth it.
- **Hard points.** Your ship mounts one weapon for every 100 tons of its hold, plus the Pulse Blaster, which is
  always fitted. A bigger hold (or a bigger ship) means more guns: every station sells Cargo Expansions (+20% hold
  each, up to three), and some sell a Weapon Mount (upgrades page, M): one more hard point, one per ship.
  Some also sell a Generator (upgrades page, P): your Pulse cells refill twice as fast, or a Repair Droid (R):
  your hull mends itself twice as fast, still only up to half (Nanites take it on to 80%; the two work together).
  A weapon you find goes straight onto a free
  hard point; if there isn't one, it rides in the hold (5 tons), and you choose what's mounted in the cargo
  screen (J). Lose hold size and a weapon comes off into the hold. Stations buy weapons from your hold (Z), or straight off a hard point (I, then the
  weapon's number key, then Y to confirm). The Pulse Blaster stays with the ship.
- **A bigger hold.** Every station will expand your hold (U, then 7), up to three times. A full hold is heavier:
  your ship is a little more sluggish and thirstier on fuel, more so the bigger the hold. A tail gunner's turret
  takes a little of the hold's room.
- **Dumping cargo.** Hold full and something better floating by? Press J to open the cargo hold (the game waits
  while it's open) and dump what you don't want: R rations, W water, 1-4 rare earths and so on, 10 at a time, or
  all of it with Shift. It floats out behind you as canisters; after a few seconds you can scoop it up again.
  Dumping can also get you out of trouble. A monster on your tail might go for rations you dump instead of you
  (about half the time), and leave you alone for a while once it's eaten. And hostile ships you've never fought
  might take what you dump as tribute: each group wants its own amount, and cares for some goods more than
  others. Pay enough and they'll leave you be. Shoot at them first and they won't deal at all.
- **Missiles.** Sometimes found in cargo pods and in what destroyed ships leave behind (raiders and patrols carry
  them most). Paint a target with the right mouse button and fire, and the missile hunts it down; nimble targets
  sometimes dodge. Darts (30 damage) are common, Lancers (100) less so, Hammers (200) rare and Sunbreakers (300)
  very rare. The last two hit everything near the blast, you included if you're close, and whatever they destroy
  is atomized: nothing left behind at all.
- **Nova Field.** Press V and your ship is wrapped in crackling energy for a few seconds (how many, you'll only
  find out). Press V again to switch it off and save the rest for later. Nothing can hurt you, and whatever you
  touch is blown apart, though stations, leviathans and capital
  ships only take damage. Traders sometimes sell them (hail, trade, V); now and then the last piece of a strange
  shape holds one. Stations never have them.
- **Twin Pulse.** Some stations sell it (upgrades page, 9): every Pulse Blaster shot fires twice, for 30% more
  energy. Double the damage while your cells last, but they run dry sooner.
- **Tractor beam.** Some stations sell one (upgrades page, 0). It uses up one of your hard points. Press T and the right mouse button works the beam:
  right-click something to lock on, right-click again to pull, and again to let go. It pulls both ways: cargo
  comes aboard, anything smaller than you comes to you, and anything bigger pulls you to it. It stops you just
  short of a crash. It burns Pulse while it pulls, ships take being grabbed as an attack, and stations block it.
- **Nanites and refineries.** Now and then a station or a trader sells one (N or E on the trade screen). Nanites
  patch your hull all the time, even under fire, up to 80% (the hull alone only gets back to half). A refinery is built for one rare earth
  and turns it into fuel from your hold when you run low. Each takes an upgrade slot and can be lost to a hit.
- **Ships for sale.** Now and then a station has a better ship for sale: a bit bigger, and better than yours at one
  to three things (hull, tanks, hold, speed, turning or fuel economy). Press S twice on the trade screen to trade
  yours in. Your weapons, cargo and credits come along; your upgrade modules and refit don't, so sell them first.
- **Tether ships.** Out in strange space, a trader you hail might sell you a little tether ship. It hooks on behind
  you on a line and swings around with its own momentum (you can tow up to two, one behind the other). Each one fires a
  Pulse Blaster shot when you fire (from your own Pulse cells, so they drain faster) and adds 200 tons to your hold,
  but each makes your engines burn 15% more fuel, and enemy shots and rocks can hit it. Docking with a train in tow
  takes real skill. They're very rare in strange space and a little easier to find from weird space on. Press C to
  cut them loose for a fight, and fly close and press C again to hook one back on. Whatever cargo doesn't fit your
  own hold stays in the loose ones. Any left loose when you warp are left behind.
- **Rare earths:** cerium (Ce), neodymium (Nd), dysprosium (Dy) and terbium (Tb), rarest last. Rocks often
  leave them and traders carry them. They sell for far more than supplies. Credits go down with the ship.
- Each hit you take has a small chance (2%) to destroy one of your upgrades.
- **Upgrade modules** come only from space stations, and they're expensive: earn the credits, then choose.
  Each makes one system 10% better: engines, armor, fuel use, rations use, water use, turning or hold size.
  Up to 16 per ship, in any mix. They go down with the ship.
- **Your Pulse Blaster never runs dry for good.** It runs on PULSE energy, which refills one bar every
  10 seconds. Found weapons carry their own rounds (xN in the weapon rack). Ammo canisters (A) load them,
  extras go to the hold, and an empty weapon reloads from the hold when you fire it. You can also load a gun any
  time: open the cargo hold (J), pick the gun, press L. Stronger guns take more ammo per round.
- **Energy guns** (Lasers, Ion Cannons, Plasma Lances, Photon Rifles, Arc Guns) have no rounds: each shot drains PULSE
  (the rack shows how much, e.g. 3.5P). Fire too freely and you'll be waiting for it to recharge.
- **Pulse Blaster refits**, sold at some stations (upgrades page, key 8): Fan (3 forward), Tail Gun (front and rear),
  Broadside (front and sides) or Star (all four ways). Every shot costs pulse. Press 1 again to switch it on or off.
- **Found guns always beat the Pulse Blaster.** Each has a power level: a little stronger with lots of rounds, or
  much stronger with few. Each has its own shot shape (needles, bolts, blobs, twin dashes, rings, diamonds,
  crosses), its own colour and its own sound. Picking one up tells you its damage and rounds.
- **Every weapon is made up on the spot:** twin guns, fans, slow heavy slugs, mines, and odd traits like
  seeking, splitting, piercing or wobbling shots. The weapon rack (north-west) shows the ammo each shot costs.
- **Drones.** Some stations and trade ships sell them (D on the trade screen); your bay holds a few. Press R to
  send them out and R again to call them home. Exploding drones (Spark, Burster, Havoc: small, medium, big bang)
  wait beside you, then dive at the first foe that comes close. A Gun Drone flies beside you shooting until its
  shots run out. A Guard Drone gets in the way of shots meant for you. They never go for your friends.
- **Mines don't just sit there.** Stray too close and one comes for you. Some reach a lot further than others.
  Yours know friend from foe.
- Bumping a rock gently is safe. Hitting one fast damages your hull. The same goes for every other ship, and
  some pilots are better at dodging than others: fights in an asteroid belt get messy.
- With no fuel, you keep drifting on your last momentum.
- **Every new game gives you a different ship**, with its own shape, name and quirks (nimble, sluggish, thirsty
  engines, big hold...).
- **Cargo hold:** supplies you pick up when a gauge is already full go into the hold (shown under the ship
  systems). When a gauge runs low, the hold tops it up. Later the hold will be what you trade.
- **Force field (F):** stops crashes, shots and mines, but burns fuel three times faster than the main engine.
- The warp costs fuel and needs time to recharge. You might come out tumbling, damaged, or in the middle of
  an asteroid field. Whatever was around you is gone for good.
- **Three ships, then continues.** Lose your ship and you're asked to CONTINUE: say yes and you start again in a
  fresh stretch of space with everything you owned (hull mended, a little in the tanks), flashing and untouchable
  for 15 seconds. Lose the last one and it's GAME OVER, where one more continue costs half your score (each
  time). Whatever you earn after a continue still counts in full. The high-score board shows who continued.
  Your spare ships sit above the ship panel, with your score beside them. The first extra ship comes at 5,000
  points, then each one at double the last: 10,000, 20,000, 40,000, 80,000 and on.
- **Hardcore.** On the title screen, set MODE: HARDCORE (any space). You get one ship: no free ships, no
  continues. Lose it and the run is over. In return every point counts double. Hardcore scores go on the same
  high-score boards as everyone else's, with a small red H beside them. The choice is locked in when the game starts; a saved ship keeps the mode it began with.
- **High scores.** Every run scores points for time adrift, ships and monsters destroyed, stations, rocks,
  wrecks salvaged, jobs, money earned, warp jumps, the strangest space you reached and taking a capital ship.
  The death screen shows the score and what it was made of. Start with a small ship (a small hold, fewer guns)
  and your score is multiplied up, to x1.43 for the smallest; a big starting ship scores a little less. Each starting difficulty (Very stable, Stable,
  Unstable, Terrifying) has its own top-10 board; make it and you type your name, or press Esc and the ship's
  name is enough. Set HIGH SCORES: SHIP NAMES ONLY on the title screen and it never asks. Press H on the title screen
  to see the boards, pick a ship and press Enter to read its whole log. Scores stay in this browser.

## Tuning

Every number that changes how the game feels is in `settings.js`, with a note beside each one.
Edit, save, reload the page.

## Copyright

Copyright © 2026 M. Stephen Joy. All rights reserved.

You're welcome to play DriftWarp for free and to share the link. The code can be seen, because that's how web
games work, but it is not open source: no licence is given to copy, change, re-upload, rename or sell the game,
its code or its name, in whole or in part. If you'd like to do something with it, ask.

Found a bug? Tell me about it (a screenshot helps).

## Status

Built so far: the core game, the warp, weapons, factions, upgrades, stations, trading and monsters. Coming later:
strangeness, difficulty options, docking with ships, a fuel ship, strangeness that builds the longer you play, and talking aliens powered by an optional local AI.
