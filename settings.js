// =====================================================================
//  DRIFTWARP - tuning settings
//
//  Every number that changes how the game feels lives here.
//  Edit a number, save this file, then reload the game page (F5).
//  Lines starting with // are notes for you; the game ignores them.
// =====================================================================

window.SETTINGS = {

  // ---------------- Testing ----------------
  // Switches for trying things out. Set them back to false when you're done.
  testing: {
    tractorBeam: false,   // true: your ship has a free tractor beam in every game (it isn't saved, so false takes it away again)
  },

  // ---------------- Messages ----------------
  messages: {
    banners: true,      // big moments also flash in large text near the top of the screen
    bannerSeconds: 3.5,
    logLength: 400,     // how many messages the ship's log (L) keeps
  },

  // ---------------- Controls ----------------
  // Press M in the game to switch between keyboard aim and mouse aim (your choice is remembered).
  controls: {
    mouseAim: false,       // the starting choice, before you've pressed M
    mouseTurnRate: 1.0,    // how fast the ship swings toward the mouse, compared to turning with A / D
                           // (raise it to make mouse aim snappier and easier, lower it to make it harder)
    swapSideThrusters: true, // true: a key on the right (D, E, Right arrow) fires the thruster on the ship's
                             // right side, which pushes you LEFT (and the left keys push you right).
                             // false: a key on the right slides you right.
  },

  // ---------------- Your ship ----------------
  ship: {
    turnSpeed: 3.6,        // how fast A / D turn the ship (higher = snappier)
    thrust: 220,           // main engine (W or Up arrow): the only way to build real speed
    reverseThrust: 140,    // nose thrusters (S or Down arrow): braking and backing up
    sideThrust: 130,       // side thrusters (Left/Right arrows, or Q/E): sliding sideways
    maneuverMaxSpeed: 200, // nose and side thrusters stop pushing once you're moving this fast their way
                           // (they still brake at full strength)
    maxSpeed: 900,         // top speed
  },

  // ---------------- Supplies ----------------
  // "start" is what a new ship begins with, "max" is how much the ship can hold.
  fuel: {
    start: 100, max: 100,
    burnPerSecond: 1.0,        // fuel used each second the main engine fires (W / Up arrow)
    reverseBurnPerSecond: 1.0, // fuel used each second the nose or side thrusters fire
  },
  food: {
    start: 100, max: 100,
    usePerMinute: 9,           // 100 food lasts about 11 minutes (was 3: pickups kept it near full)
  },
  water: {
    start: 100, max: 100,
    usePerMinute: 12,          // 100 water lasts about 8 minutes (was 4)
  },
  // Your Pulse Blaster runs on PULSE energy, which recharges by itself: you're never left without a gun.
  pulse: {
    max: 100,
    perShot: 1,
    secondsPerBar: 10,   // the gauge has 16 bars; it refills one bar every 10 seconds
  },
  // Found weapons carry their own rounds (the xN in the weapon rack). Ammo canisters (A) load them, extra AMMO goes
  // to the hold, and an empty weapon reloads from the hold when you fire it (or load it any time: J, then L).
  ammo: {
    damagePerAmmo: 20,     // AMMO is priced by damage: one unit buys this much (a trigger pull of a spread gun counts
                           // every shot). A typical Blaster takes about 1 ammo a round, a heavy cannon or mine layer 2-4,
                           // a weak gun less than 1. Loading from the hold (J, then L), canisters and auto-reload all use it.
    minPerRound: 0.25,     // never cheaper than this per round
    roundsPerBar: 5,       // a canister of 1-4 bars holds 5-20 rounds
    maxPerWeapon: 99,      // most rounds one weapon can hold
  },
  hull: {
    start: 100, max: 100,
    starvingDamagePerSecond: 0.5, // hull lost each second with no food
    thirstDamagePerSecond: 1.0,   // hull lost each second with no water
    minCrashSpeed: 50,            // bumping a rock slower than this does no damage
    crashDamagePerSpeed: 0.15,    // damage for each unit of speed above minCrashSpeed
    // The hull slowly patches itself (the user's design), but only so far: a full repair still takes a station.
    selfRepairSpeed: 0.5,         // as fast as the Pulse cells refill, times this (0.5: about 0.31 points a second,
                                  // 0 to half in about 2 minutes 40 seconds)
    selfRepairUpTo: 0.5,          // ...never past this share of the hull
  },

  // ---------------- Your starting gun (the Pulse Blaster) ----------------
  gun: {
    bulletSpeed: 650,
    cooldown: 0.16,     // seconds between shots
    bulletLife: 1.1,    // seconds before a bullet fades out
    damage: 6,          // every gun you find hits harder than this
  },

  // ---------------- Found weapons ----------------
  // Every weapon you find is made up on the spot from these ingredients. Keys 1-9 switch weapons.
  weapons: {
    slots: 9,             // (the most a rack could ever show; hard points decide how many are mounted)
    // Hard points (the user's design, after Traveller): your ship mounts one weapon for every this many tons of its
    // own hold (not tether ships'), plus the Pulse Blaster, which is always fitted. The rest ride in the hold.
    hardpointTons: 100,
    tonsInHold: 5,        // a weapon stowed in the hold takes this much room
    value: { base: 300, perPower: 300 }, // what a found weapon is worth (more for a stronger one)...
    sellShare: 0.25,      // ...and a station pays this share of it for one from your hold (Z on the trade screen)
    patternWeights: { single: 4, twin: 3, spread3: 2, spread5: 1 },  // how it fires
    projectileWeights: { bolt: 5, slug: 2, mine: 1, energy: 2 },     // what it fires (energy guns run on PULSE)
    modChances: { homing: 0.15, split: 0.15, pierce: 0.12, wobble: 0.12 }, // odd traits (up to 2)
  },

  // ---------------- Other ships ----------------
  enemies: {
    hp: [18, 40, 90],         // toughness of small, medium and large ships
    aggroRange: 1000,         // raiders attack when you're this close
    damageScale: 0.25,        // their guns hurt this much compared to the same gun in your hands
    fireRateScale: 0.3,       // and fire this much as often
    aimError: 0.12,           // how sloppy their aim is (0 = perfect)
    maxActive: 6,             // no new ships while this many are around
    weaponDropChance: 0.4,    // chance a destroyed ship leaves its gun for you
    supplyDropChance: 0.7,    // chance it leaves a supply canister
    supplyBarsMin: 2,
    supplyBarsMax: 5,
    ramDamage: 8,             // hull damage when you crash into a ship
    ramSpeed: 120,            // only a crash faster than this counts; slower bumps hurt nobody and anger nobody
    crashDamageScale: 1,      // how hard asteroid crashes hurt other ships, compared to you
    pilotSkill: [0.4, 1.1],   // worst and best pilots at dodging rocks (each ship gets a random skill)
  },

  // ---------------- Factions ----------------
  // Every ship belongs to a faction with its own colour, hull style, gun and job. Factions are
  // remembered for the whole run. The pause screen lists the ones you've met.
  factions: {
    max: 10,                  // most factions in one run
    newFactionChance: 0.3,    // chance a ship encounter brings a faction you haven't met
    warChance: 0.35,          // chance a new faction is at war with each faction already out there
    warRange: 800,            // ships attack their faction's enemies this close
    timidChance: 0.4,         // share of peaceful factions that run away instead of fighting back
    activityWeights: { mineIce: 1, mineRock: 1, trade: 1, patrol: 0.8, scavenge: 0.8 },
    hostileBelow: -30,        // a faction attacks you on sight once your standing drops this low
    repPerHit: 15,            // standing lost the first time you shoot one of their ships
    repPerKill: 20,           // standing lost for each of their ships you destroy
    repForHelping: 10,        // standing gained with a faction when you destroy one of its enemies
    repForRescue: 25,         // standing gained when you destroy a ship that was attacking one of theirs (or their station)
    repMax: 100,              // the most a faction can like you (30+ friendly, 70+ allied)
    swapOnStrangeness: 2,     // at each new level of strangeness, this many factions vanish and this many new ones appear
    lootRange: 600,           // greedy ships go for loot this close
    // Share of each kind of faction's ships that grab loot (pods, canisters, dropped guns).
    // Destroy a ship and everything it grabbed comes back out.
    greed: { hunt: 0.6, mineIce: 0.35, mineRock: 0.35, trade: 0.25, patrol: 0.5, scavenge: 1 },
  },

  // ---------------- Asteroids ----------------
  asteroids: {
    sizes: [48, 26, 13], // big, medium, small. Big ones split into two medium, medium into two small.
    iceChance: 0.25,     // share of rocks in a normal field that are ice (ice gives water)
    fieldMin: 8,         // fewest rocks in an asteroid field
    fieldMax: 18,        // most rocks in an asteroid field
  },

  // When a rock is blown apart completely (its last small piece), it may leave something behind. Plain rock holds
  // only rare earths (see rareEarths). Ice holds water, nothing else (the user's call: rations, ammo and fuel come
  // from wrecks, pods, ships, monsters and stations; fuel can be cracked from water in the hold, see cargo.crack).
  // Amounts come in "bars": each gauge on the ship panel has 16 bars, so 1 bar = 1/16 of a full tank.
  // The hull is NOT repaired by rocks: that will take a space station.
  drops: {
    chance: { ice: 0.15 },  // chance per destroyed piece, by kind of rock (a kind not listed: none)
    barsMin: 1,
    barsMax: 4,
    weights: {              // what kind of supply a canister holds
      ice: { water: 1 },
    },
  },

  // Derelict cargo pods (the amber boxes). Fly into one to salvage it.
  pods: {
    itemsMin: 1, itemsMax: 3,                 // how many kinds of supplies a pod holds
    weights: { food: 0.4, water: 0.25, ammo: 0.2, fuel: 0.15 }, // how likely each kind is
    amounts: { food: [15, 35], water: [15, 30], ammo: [5, 15], fuel: [10, 25] },
  },

  // ---------------- Shortages ----------------
  // Every warp jump, and every time space gets stranger, you're in a new area. From the third area on,
  // each new area is short of one supply (fuel, rations, water or ammo, a different one each time):
  // less of it turns up in rocks, pods and wrecks, and stations charge more for it (and pay more for yours).
  // Rare earths are never short.
  shortages: {
    firstArea: 3,           // areas 1 and 2 are normal
    cuts: [0.2, 0.3, 0.4],  // how much less turns up: area 3, area 4, then area 5 and beyond (0.4 = 40% less)
    priceRise: 1.25,        // prices of the short supply go up by this times the cut (40% short = 50% dearer)
  },

  // ---------------- The empty space between things ----------------
  // The "director" decides when something new appears ahead of you.
  director: {
    minQuietSeconds: 5,    // shortest gap between new encounters
    maxQuietSeconds: 20,   // longest gap. Short gaps are more common than long ones.
    maxEmptySeconds: 15,   // if nothing has been on screen this long, something is sent in right away
                           // (it takes a few more seconds to drift into view)
    maxRocks: 70,          // don't add new encounters while this many rocks are already around
    eventWeights: {        // how likely each kind of encounter is
      field: 0.40,         // an asteroid field
      lone: 0.25,          // one to three lone rocks
      iceField: 0.15,      // a field of mostly ice (water!)
      derelict: 0.20,      // drifting cargo pods from some lost ship
      traffic: 0.20,       // ships of some faction going about their business (mining, trading, patrolling...)
      skirmish: 0.07,      // two factions at war, already fighting
      swarm: 0.06,         // a swarm of tiny monsters
      serpent: 0.05,       // a space serpent
      jelly: 0.05,         // one to three drifting jellies
      leviathan: 0.012,    // rare: an enormous monster, passing through
      creature: 0.12,      // a creature from the parts kit: known species come back, new ones keep appearing
      hatch: 0.04,         // a big rock with a creature inside: it shakes, cracks and bursts open when you come near
      hunters: 0.03,       // raiders who come after YOU (about 1 ship encounter in 10)
    },
  },

  // How much space is remembered around you, measured in screens. 4 means an area 4 screens wide
  // and 4 screens tall, with you in the middle: you can turn around and chase anything inside it.
  // Anything that ends up outside it is forgotten for good. (2 would be 4 times the screen's area.)
  space: {
    rememberScreens: 4,          // how much space around you is kept (screens across); anything further is gone for good
    stationRememberScreens: 12,  // ...but a station is kept this far, so long-range sensors (B) can still find one you passed
  },

  // ---------------- Sensors ----------------
  // Faint ticks at the edge of the screen point to things just out of sight.
  // Set range to 0 to fly blind.
  sensors: {
    range: 2200,
    showSeconds: 2,   // long-range sensors (B): how long the heading marker shows before it fades
  },

  // ---------------- Rare earths ----------------
  // Real rare-earth elements. They go straight into the hold and sell for far more than supplies.
  rareEarths: {
    rockChance: 0.12,                          // chance a destroyed rock leaves some (was 0.04, when rocks held supplies too)
    weights: { Ce: 10, Nd: 5, Dy: 2, Tb: 1 }, // cerium is common, terbium is rare
    crystalChance: 0.6,                        // crystal rocks (strange space only) almost always hold some
    crystalWeights: { Ce: 2, Nd: 4, Dy: 4, Tb: 3 }, // ...and the rare kinds
    amount: [1, 3],                            // units per find
  },

  // ---------------- Strangeness ----------------
  // Space gets stranger the further you roam and the more you fight in one sitting (never just by waiting).
  // Pausing keeps it; quitting or a new ship starts you back in ordinary space.
  strangeness: {
    perDistance: 0.0000035,  // per unit flown (roughly 20 minutes of steady roaming to reach the strangest space)
    perKill: 0.01,           // per ship you destroy
    perMonsterKill: 0.015,   // per monster
    perLeviathan: 0.05,      // per leviathan
    monsterBoost: 2,         // at full strangeness, monsters turn up this much more often (and are tougher)
    rareEarthBoost: 2,       // ...and rare earths this much more often
    crystalsFrom: 0.25,      // crystal fields (violet rocks full of rare earths) start appearing here
    vortexFrom: 0.5,         // gravity wells start appearing here
  },

  // ---------------- Mines ----------------
  // A mine coasts to a stop and waits. Anything it counts as a foe that comes within reach, it rushes at, the
  // way a canister is reeled in to your ship. Three kinds (the word is in the weapon's name), each reaching out
  // a number of times a canister's pull. Yours go only for foes: hostile ships, ships attacking you, and wild
  // monsters (never your wingmen, the monster that's adopted you, or ships that leave you alone).
  mines: {
    baseRange: 130,                                   // a canister's pull (main.js)
    kinds: { Limpet: 2, Hornet: 3, Kraken: 4 },       // reach, times baseRange
    kindWeights: { Limpet: 0.45, Hornet: 0.35, Kraken: 0.2 }, // how often each turns up (ships' guns and finds)
    rushSpeed: 360,     // how fast it closes in, on top of its target's own speed
    armSeconds: 0.4,    // a fresh mine can't go off or rush for this long
    blastRadius: 75,
  },

  // ---------------- Missiles ----------------
  // Right-click a ship, station or monster to paint it, right-click again to fire; X picks which kind.
  // Found in cargo pods and in what destroyed ships leave behind (never sold). The two big ones hit everything
  // near the blast (you too, if you're that close) and atomize whatever they destroy: no wreck, no loot.
  missiles: {
    types: {
      //          damage   speed  turn  blast  blastShare  flash  flashSeconds  life  rarity  pack
      dart:       { name: 'Dart',       damage: 30,  speed: 560, turn: 4.5, blast: 0,   blastShare: 0,   flash: 40,  flashSeconds: 0.5, life: 6, rarity: 60, pack: [3, 6], color: '#ff9a5c' },
      lancer:     { name: 'Lancer',     damage: 100, speed: 460, turn: 3.4, blast: 40,  blastShare: 0.3, flash: 70,  flashSeconds: 0.8, life: 7, rarity: 28, pack: [2, 3], color: '#ffd35c' },
      hammer:     { name: 'Hammer',     damage: 200, speed: 360, turn: 2.6, blast: 110, blastShare: 0.5, flash: 150, flashSeconds: 1.8, life: 8, rarity: 9,  pack: [1, 2], color: '#ff5cf0', atomize: true },
      sunbreaker: { name: 'Sunbreaker', damage: 300, speed: 300, turn: 2.2, blast: 170, blastShare: 0.5, flash: 240, flashSeconds: 2.6, life: 9, rarity: 3,  pack: [1, 2], color: '#ffffff', atomize: true },
    },
    dodge: { nimble: 0.25, big: 0.03 },   // chance a target dodges: small ships and monsters, or big slow things
    selfShare: 0.25,                       // caught in your own big blast: at most this share of its damage (right at the centre)
    podChance: 0.12,                       // chance a cargo pod also holds missiles
    shipDrop: { hunt: 0.25, patrol: 0.2, other: 0.05, capital: 0.8 }, // chance a destroyed ship leaves some
  },

  // ---------------- Nova Field (press V) ----------------
  // Wraps your ship in crackling energy for a few seconds: nothing can hurt you, and whatever you touch is blown
  // apart. Huge things (stations, leviathans, capital ships) only take damage. How long it lasts is never shown.
  // Only traders sell them (hail a trade ship, trade, press V); the last pieces of strange shapes sometimes hold one.
  nova: {
    seconds: [5, 10],          // how long one burns (a secret, picked at random each time)
    radius: 30,                // how far around your ship it reaches
    hugeDamagePerSecond: 60,   // what it does to a station, leviathan or capital ship it's pressed against
    traderChance: 0.3,         // chance a trade ship you hail has some
    traderStock: [1, 2],       // how many they have
    price: [400, 800],         // credits each
    shapeChance: 0.05,         // chance the smallest piece of a strange shape leaves one
    chargedShapeChance: 0.12,  // ...of a charged shape
  },

  // ---------------- Drones ----------------
  // Little craft that ride in your ship until you send them out (R) and come home when you call them (R again).
  // Sold by some stations and trade ships, one kind each (D on the trade screen). See js/drones.js.
  drones: {
    max: 6,                 // most you can own at once (in the bay and out flying)
    stationChance: 0.3,     // chance a station sells some...
    traderChance: 0.25,     // ...or a trade ship
    stock: [1, 3],          // how many they have
    stockWeights: { spark: 3, burst: 2, havoc: 1, gun: 2, guard: 2 },
    speed: 320,             // how fast they fly
    seekRange: 650,         // an exploding drone dives at a foe this close to your ship
    gunRange: 520,          // a Gun Drone shoots at foes this close to it
    gunCooldown: 0.35,      // seconds between its shots
    shotSpeed: 620,
    guardReach: 220,        // a Guard Drone goes for shots this close to your ship
    guardSpeed: 650,
    types: {                // price in credits, before each shop's own price difference
      spark: { name: 'Spark Drone',   short: 'Spark',   kind: 'boom', blast: 55,  damage: 35,  price: 250, color: '#ffd84a', pitch: 'Small bang. Cheap. Finds its own target.' },
      burst: { name: 'Burster Drone', short: 'Burster', kind: 'boom', blast: 85,  damage: 70,  price: 500, color: '#ff9a3d', pitch: 'A proper bang. Mind your paintwork.' },
      havoc: { name: 'Havoc Drone',   short: 'Havoc',   kind: 'boom', blast: 130, damage: 140, price: 900, color: '#ff4466', pitch: 'Ruins somebody\'s whole day.' },
      gun:   { name: 'Gun Drone',     short: 'Gun',     kind: 'gun',  shots: 40, price: 450, color: '#66e0ff', pitch: 'Flies beside you and shoots back. Forty shots, then call it home to recharge.',
               hull: 15,             // enemy fire can shoot it down
               rechargeSeconds: 240 }, // back aboard empty: this long (of play) to recharge; half-used, half as long
      guard: { name: 'Guard Drone',   short: 'Guard',   kind: 'guard', hits: 4,  price: 400, color: '#e8f0ff', pitch: 'Gets in the way of anything shot at you. Takes four before it breaks.' },
    },
  },

  // ---------------- Twin Pulse ----------------
  // Sold at some stations (upgrades page, key 9): every Pulse Blaster shot fires twice, for 30% more energy.
  // Like a refit, it stays with the ship (trade the ship in, or lose it, and it's gone).
  twinPulse: {
    chance: 0.2,     // share of stations that sell it
    price: 1500,     // credits, before each station's own price difference
    delay: 0.07,     // seconds between the two shots
    costMul: 1.3,    // energy per trigger pull, compared with a single shot (1.3 = 30% more for twice the shots;
                     // 1.5 would make it fairer still, 2 would make it just "faster" with no saving at all)
  },

  // ---------------- Weapon Mount ----------------
  // One extra hard point, built into the hull (the user's design). One per ship; it stays with the old ship if you
  // buy a new one, and hits never destroy it. Upgrades page, key M.
  weaponMount: {
    chance: 0.33,         // share of stations that sell one
    price: 1500,          // credits, before each station's own price difference
  },

  // ---------------- Generator ----------------
  // Pulse cells refill faster (the user's design). One per ship; it stays with the old ship if you buy a new one, and
  // hits never destroy it. Upgrades page, key P.
  generator: {
    chance: 0.2,          // share of stations that sell one
    price: 2500,          // credits, before each station's own price difference
    pulseMul: 2,          // Pulse refills this many times as fast
  },

  // ---------------- Repair Droid ----------------
  // The hull's own repair (up to half) goes faster (the user's design). It never goes past half: that's what
  // Nanites are for (up to 80%), and the two work together. One per ship, like the Generator. Upgrades page, key R.
  repairDroid: {
    chance: 0.2,          // share of stations that sell one
    price: 2000,          // credits, before each station's own price difference
    repairMul: 2,         // the hull repairs itself this many times as fast (still only up to half)
  },

  // ---------------- Tractor beam ----------------
  // Bought at stations (upgrades page, key 0). In flight T puts it on the right mouse button: right-click
  // something to lock on, right-click again to pull it in (and again to let go). See js/tractorbeam.js.
  tractorBeam: {
    chance: 0.25,         // share of stations that sell one
    price: 1200,          // credits, before each station's own price difference
    range: 300,           // how far it reaches, in screen pixels (a full-screen 1080p view is 540 from your ship to the
                          // top edge). A faint circle shows it for a moment when you press T. It loses
                          // its grip a little past this.
    reelSpeed: 260,       // top speed it draws a light thing in at (heavier things come slower)
    grip: 8,              // how quickly it takes hold of a light thing (heavier things: less)
    holdGap: 30,          // rocks, ships and monsters stop this far off your hull (loose goods come aboard)
                          // Physics: both ends are pulled; the lighter one moves more. Bigger than you: you go to it.
    pulsePerSecond: 15,   // Pulse it burns while pulling: over twice the Pulse Blaster firing nonstop (about 6.25 a
                          // second). Full cells of 100 last about 7 s of pulling, and they refill about 0.6 a second.
    color: '#7dffd8',
  },

  // ---------------- Nanites and refineries ----------------
  // Two special modules (modules.js). Each is fitted once, takes one upgrade slot, and can be destroyed by a hit like
  // any upgrade. Some stations and traders sell them: press N (nanites) or E (refinery) on the trade screen. To sell
  // yours back at a station, open the upgrades page (U), switch to selling (B) and press the same key.
  modules: {
    sellBack: 0.4,             // a station pays this share of its price when you sell one back
    nanites: {
      stationChance: 0.12,     // share of stations that sell them
      traderChance: 0.06,      // share of traders that do
      price: 3500,             // credits, before each station's own price difference (traders charge more)
      quietSeconds: 0,         // seconds without damage before they work (0: they work even under fire; boosted
                               // 2026-12-01 when the hull began repairing itself to half on its own)
      perSecond: 0.35,         // hull points a second, on top of the hull's own repair (about twice as fast together)...
      upTo: 0.8,               // ...but never past this share of the hull. A full repair still takes a station.
      ceriumPerHull: 0,        // set above 0 and they eat this much cerium from the hold per hull point
    },
    refinery: {
      stationChance: 0.15,
      traderChance: 0.08,
      price: 2500,
      weights: { Ce: 4, Nd: 3, Dy: 2, Tb: 1 }, // each refinery is built for one rare earth: how often each kind turns up
      startBelow: 0.25,        // it starts refining when fuel drops below this share of the tank
      fuelPer: { Ce: 10, Nd: 15, Dy: 20, Tb: 30 }, // fuel made from one unit of each element
      seconds: 1.5,            // seconds to refine one unit
    },
  },

  // ---------------- Tribute ----------------
  // A hostile faction you've never fought can be bought off: dump goods near their ships (J) and they'll go and
  // collect them. Each faction wants a different amount and only really cares for one or two kinds of goods.
  tribute: {
    noticeRange: 700,     // how far their ships go to collect what you dumped
    wants: [150, 600],    // what it takes, in credits at base station prices (e.g. 100 rations = 200)
    otherWorth: 0.25,     // goods they don't care for count this much
    repAfter: 10,         // once paid, their standing with you goes to this much above hostile
  },

  // ---------------- Strange shapes ----------------
  // From strange space on, some of the rocks in a field are glowing 3D shapes instead. Crash into one and it
  // hurts like a rock; shoot one and it breaks into smaller ones. No supplies in them, but the smallest pieces
  // can leave rare earths. Some are charged: they pull you in (gravity) or crackle at you up close (spark).
  // Lists go by how strange space is: [ordinary, odd, strange, weird, impossible].
  shapes: {
    share: [0, 0, 0.2, 0.33, 0.5],      // share of rocks in a field that are shapes instead
    charged: [0, 0, 0.15, 0.25, 0.35],  // share of those shapes that are charged (half pull, half crackle)
    gravityRange: 260,       // how far a big charged shape pulls (smaller pieces reach less far)
    gravityPull: 170,        // how hard it pulls, right up close
    sparkRange: 70,          // how close you must come before one crackles at you
    sparkDamage: 6,          // hull per crackle (less from smaller pieces)
    sparkEvery: [0.9, 1.6],  // seconds between crackles while you're close
    rareChance: 0.25,        // chance each smallest piece leaves rare earths
    chargedRareChance: 0.6,  // ...from a charged shape
  },

  // ---------------- Stability (chosen on the title screen) ----------------
  // How fast space turns strange: the game's difficulty, without calling it that. Each choice scales everything
  // that makes space stranger (distance flown and kills). Left / Right on the title screen picks one, and it's
  // remembered. It applies to each sitting (strangeness starts fresh every time you play anyway).
  // eats: choosing rougher space here makes the crew eat and drink faster, all run long (1.2 = 20% faster).
  // Only the choice counts: space getting stranger as you play adds nothing. Never shown on screen.
  stability: {
    start: 1, // what a brand-new player starts on: 0 very stable, 1 stable, 2 unstable, 3 terrifying
    choices: [
      { name: 'Very stable', rate: 0.25, eats: 1,    line: 'Space keeps its shape. Take your time.' },
      { name: 'Stable',      rate: 0.5,  eats: 1.05, line: 'Space holds together, mostly.' },
      { name: 'Unstable',    rate: 1,    eats: 1.1,  line: 'Space shifts as you go.' },
      { name: 'Terrifying',  rate: 2,    eats: 1.2,  line: 'Nothing out here stays the same for long.' },
    ],
  },

  // ---------------- Camping near stations ----------------
  // Hang around one station too long and word gets out: raiders and monsters start showing up.
  camping: {
    radius: 900,             // how close to a station counts as hanging around
    graceSeconds: 60,        // the first minute is free
    firstGapSeconds: 45,     // then trouble arrives this often...
    minGapSeconds: 15,       // ...getting as frequent as this
    rampSeconds: 300,        // over this many more seconds
  },

  // ---------------- Capital ships and carriers (deep strange space) ----------------
  capitals: {
    from: 0.6,              // strangeness where they start appearing ("weird"); more often at "impossible"
    weight: 0.05,           // how often, at "weird" (it grows from there)
    hull: [900, 1500],      // capital ship toughness
    carrierHull: [600, 1000],
    speed: 70,              // slow: you can outrun them
    guns: [2, 4],           // station-style guns on a capital ship (a carrier has 1)
    gunDamageScale: 0.75,   // their guns hit this hard compared to a station's
    escorts: [2, 4],
    fighterEvery: 10,       // seconds between a carrier's fighter launches while it's fighting
    maxFighters: 5,
  },

  // ---------------- Your own capital ship ----------------
  // Only in Unstable or Terrifying space. Three ways to get one (boarding a crippled capital ship, waking a
  // derelict, or a very rare shipyard deal). It takes two: one flies with keyboard and mouse, the other works
  // the side turrets with an Xbox controller (left stick aims, right trigger or A fires).
  flagship: {
    fromStability: 2,          // 2 = Unstable and Terrifying only
    hull: 600,                 // its hull (a normal ship has 100)
    tanks: 3,                  // fuel, rations and water tanks, times a normal ship's
    hold: 5,                   // cargo hold, times a normal ship's
    crewEats: 3,               // a big crew: rations and water go this many times faster
    turn: 0.32, thrust: 0.45, topSpeed: 0.45, // slow and heavy, compared with a normal ship
    fuelUse: 2.5,              // engines burn this much more fuel
    warpFuel: 3,               // a warp jump costs this many times the fuel
    turretDamage: 12, turretSpeed: 760, turretCooldown: 0.16, // the two side turrets
    turretPulse: 0.4,          // each turret-cannon shot uses this share of a Pulse Blaster shot's energy
    pulseCells: 3,             // pulse cells, times a normal ship's (they refill just as fast, so 3x the energy per second)
    arcOverlap: 0.45,          // how far past the nose and tail each side turret can swing (radians)
    repairPerSecond: 1,        // the crew patches the hull this fast...
    hullPerCerium: 5,          // ...using 1 cerium from the hold for every this many hull points
    boardAt: 0.1,              // boarding: an enemy capital ship at or below this share of its hull...
    boardRange: 60, boardSpeed: 45, // ...with you this close alongside, moving this slowly compared to it
    derelictHull: 0.4,         // a woken derelict starts with this share of its hull
    derelictWeight: 0.015,     // how often a derelict turns up (impossible space only)
    shipyardChance: 0.025,     // 1 station in 40 sells one (Unstable / Terrifying only)
    shipyardPrice: [30000, 50000],
  },

  // ---------------- Two players: a tail gunner ----------------
  // With a controller plugged in, the title screen offers a second player (C, or A on the controller).
  // Your new ship then has a tail turret covering its back half, worked from the controller like a capital
  // ship's turrets (left stick aims, right trigger or A fires, LB / RB pick a weapon). Two aboard eat more.
  twoPlayer: {
    rearArc: 1.75,         // how far the tail turret swings each way from straight back (radians; 1.57 = the back half)
    turretDamage: 9,       // its own cannon (a capital ship's hits harder)
    turretCooldown: 0.18,
    turretPulse: 0.4,      // each shot of its cannon uses this share of a Pulse Blaster shot's energy (0 = free)
    crewEats: 1.5,         // rations and water go this much faster with two aboard
  },

  // ---------------- The autocannon (a station upgrade, offered only to ships that have turrets) ----------------
  // An automated turret fires its own cannon at whatever is closest in its arc: rocks, shapes, monsters,
  // hostile ships. It uses the same pulse energy a gunner would, and never holds back.
  autocannon: {
    chance: 0.35,           // share of stations that sell it
    priceSmall: 2500,       // a small ship's tail gun
    pricePerTurret: 4000,   // a capital ship buys it once for each turret
    range: 450,             // how far it looks for something to shoot
    retargetSeconds: 0.6,   // how often it looks again for whatever's closest
    oopsChance: 0.05,       // each time it picks a new target, the chance it picks a friendly ship by mistake
    oopsSeconds: 1.5,       // how long it keeps shooting the friendly ship
    spread: 0.05,           // its aim wobbles this much each way (radians) when it's in good shape
    takeOverSeconds: 3,     // a gunner who touches the stick or trigger has the turrets this long after letting go
    // It gets knocked about when your hull is hit. It never stops working; it just gets worse.
    wearChance: 0.35,       // each hit to your hull: the chance it takes some damage too
    wearPerHit: [0.08, 0.2],// how much damage (1 = as bad as it gets)
    wornSpread: 0.35,       // fully damaged, its aim wobbles this much more each way (0.35 = about 20 degrees)
    wornOops: 0.25,         // fully damaged, this much more chance of picking a friendly ship (0.05 + 0.25 = 30%)
    repairPrice: 1500,      // a station's price to fully repair a wrecked one (per automated turret)
  },

  // ---------------- Space monsters ----------------
  monsters: {
    max: 26,              // no new monsters while this many are around (each swarm critter counts)
    hpScale: 1,           // how tough monsters are
    damageScale: 1,       // how hard their bites, stings and zaps hurt you
    stationThanks: 15,    // standing gained with a station's faction when you kill a monster near it
    rivalChance: 0.35,    // share of pairs of monster kinds that hate each other and fight on sight
                          // (the same two kinds always do, or always don't). Monsters hunt other ships just like you.
    baitChance: 0.5,      // dump rations (J) near a monster: the chance it goes for the food instead of you
                          // (each monster rolls once for each dump it notices)
    baitRange: 500,       // how far away a monster notices food you dumped
    baitFullSeconds: 8,   // after eating it, how long it leaves you alone
    // Feed the same monster again and again and it may decide you're its food source: it follows you and
    // guards you (it isn't tame; it's protecting its larder). Never mentioned in the rules.
    tame: {
      chancePerMeal: 0.05,   // each meal of your food: this chance per meal so far (5%, 10%, 15%...)...
      maxChance: 0.2,        // ...up to this
      hungerSeconds: 150,    // feed it at least this often or it loses interest
      loseDistance: 1600,    // get this far ahead of it...
      loseSeconds: 5,        // ...for this long, and you've lost it (much further and space forgets it anyway)
      guardRange: 500,       // it goes after other monsters this close to you (all of them)...
      shipWary: [0.1, 0.2, 0.3], // ...and treats each ship that comes close as a threat with one of these chances
      followDistance: 140,   // how far from you it keeps when there's nothing to fight
    },
  },

  // ---------------- Creatures (the monster parts kit) ----------------
  creatures: {
    hatchWakeDistance: 550, // how close you must come before a rock with something inside starts to stir
    hatchShakeSeconds: 3,   // how long it shakes and cracks before it bursts (shoot it apart first: a smaller one comes out)
    reuseChance: 0.5,      // chance a creature encounter brings back a species you've already met this run
    maxBestiary: 30,       // most species remembered per run
    // Appetites (the user's design): some species crave one thing and race you for it when it's floating free.
    // Rolled with the species, so it changes from run to run. Never told: you find out by watching.
    appetiteChance: 0.4,
    appetiteWeights: { water: 2, food: 2, Ce: 1, Nd: 1, Dy: 1, Tb: 1, pod: 2 }, // pod: drifting cargo pods
    appetiteRange: 750,    // how far off it notices it
    appetiteSpeed: 1.2,    // how hard it goes for it (x its speed)
  },

  // ---------------- Space stations ----------------
  // ---------------- Jobs ----------------
  // Now and then a station has a job for you (see js/missions.js). One at a time. It lasts until space changes
  // around you (a warp, space turning stranger, or leaving the game).
  missions: {
    offerChance: 0.25,      // about 1 station in 4 has a job when you dock
    count: [2, 5],          // how many to kill...
    toughHp: 250,           // ...or just one, if the species is this tough or tougher
    shipsChance: 0.35,      // the job is a faction's ships, not monsters
    leviathanFrom: 3,       // a leviathan job only from this strangeness on (3 = weird)
    leviathanChance: 0.2,
    itemChance: 0.5,        // if their shop has something you can't afford, the chance they offer that instead of credits
    pay: { perKill: 150, perHp: 1.5, perShip: 300, leviathan: 3000, levelBonus: 0.25 }, // credits (+25% each step stranger)
    spawnFirst: [20, 40],   // seconds until the first of the targets turns up somewhere out there...
    spawnEvery: [40, 80],   // ...then another lot this often, whenever none are around
    courierDelay: [15, 30], // credits come by transmission at once; an item comes on their freighter, sent this long after
    courierResend: 20,      // ...and if that freighter is lost on the way, another this long after
    // The double cross: when the job's done, they might pay only part of it (with an excuse). Likelier from people
    // who barely tolerate you, rarer from allies: crossChance x 1.6 (just above hostile) down to x 0.4 (allied).
    crossChance: 0.05,
    crossShifty: { hunt: 1.5, scavenge: 1.5 }, // raiders and scavengers: this many times likelier, however much they like you
    crossAgain: 0.5,        // a faction that's crossed you before: this chance, every time after
    crossPays: 0.5,         // what they pay instead (of the credits, or of what the item was worth)
    crossAngry: 0.1,        // ...and the chance they take offence at being caught out, and turn hostile
  },

  // ---------------- Escorts ----------------
  // Try to buy something from a trade ship you can't afford and they may offer you a way to earn it: they've got
  // raiders or monsters on their tail. Keep them alive through the attack, then hail them for your pay.
  escort: {
    offerChance: 0.5,   // a trade ship, the first time you can't afford something from it
    shipsChance: 0.5,   // raiders after them (or else monsters)
    ships: [3, 4],      // how many raiders (one more from weird space on)
    monsters: [3, 6],   // how many monsters...
    toughCount: 2,      // ...or this many, if they're a tough kind (missions.toughHp)
    attackIn: [20, 50], // seconds after you shake on it
    pay: 600,           // at least this (+25% each step stranger), or the price of what you couldn't afford, if more
    hpBoost: { ships: 5, monsters: 2 }, // the ship you're guarding is sturdier than most, or it would never last. Tuned so a
                        // pilot who meets them quickly saves it ~11 times in 12, and a slow one about half the time
  },

  stations: {
    firstSeconds: [50, 90],    // the first station shows up somewhere in this window
    everySeconds: [120, 240],  // then roughly this often
    hostileChance: 0.25,       // share of stations that are raider bases
    radius: 75,
    parkedMin: 1,              // ships parked around a station
    parkedMax: 4,
    alertRange: 800,           // a hostile station launches its ships when you come this close
    dockRange: 45,             // (a capital ship's shuttle: how close to the hull you must be)
    dockSpeed: 60,             // fly no faster than this near a docking arm and its tractor beam takes you in
    tractorRange: 90,          // how close to a docking arm (the T-shapes with the lights) the beam reaches
    tractorPull: 3,            // how hard it reels you in
    repPerHit: 5,              // standing lost each time you shoot a station (once it's turned on you)
    angerPerShot: 0.1,         // a peaceful station: each shot adds this much chance it turns on you (10%, 20%, 30%...)
    accidentShots: 5,          // ...and any shot past this many, it does (no longer an accident)
    sameShotSeconds: 0.2,      // hits this close together count as one shot (a spread, a beam, a blast)
    forgetSeconds: 60,         // stop shooting it this long and it forgets the earlier shots
    siegeChance: 0.05,         // chance a station comes under attack by a leviathan while you're around (1 in 20)
    hull: 1000,                // a station's hull points (yours is 100)
    turretRange: 700,          // how far the station's big gun reaches
    threatRange: 300,          // rocks this close to the hull get shot down
    rockDamage: [40, 20, 8],   // damage to a station when a big, medium or small rock hits it
    shieldDrain: 20,           // fuel your force field burns soaking up one heavy station hit
    // Lose every guard ship and the station is exposed for a while, then its faction sends new ones. They fly in
    // from off screen and park around it, clear of the docking arms.
    reinforce: {
      delay: [60, 120],        // seconds with no guards before the new ones arrive (roughly; they still have to fly in)
      ships: [3, 4],           // how many come to a lone station (a complex gets its usual number, see complexes.parked)
      fromDistance: 1400,      // how far out they start
      guardRange: 1200,        // launched guards still fighting this close to the station count as guards
    },
  },

  // The three kinds of station gun. Each station gets one at random, with its own name and colour.
  // A warning line shows where it's aiming before it fires: that's your moment to get out of the way.
  stationWeapons: {
    lance:  { damage: 60, charge: 0.7, cooldown: 2.4 },                  // one enormous laser shot
    beam:   { dps: 70, duration: 1.0, charge: 0.7, cooldown: 3.2 },      // a sustained beam that sweeps after you
    pulsar: { damage: 20, shots: 4, speed: 480, charge: 0.5, cooldown: 2.6 }, // bursts of huge plasma orbs
    rail:   { damage: 110, charge: 1.1, cooldown: 3.6, range: 1.5 },     // big complexes only: a lance that hits nearly twice
                                                                         // as hard and reaches half as far again
  },

  // ---------------- Station complexes ----------------
  // In stranger space a station can be several modules joined together (2 side by side, 3 in a triangle,
  // 4 around a hub, 5 in a great ring): one name, one dock, one hull shared between them, a gun on every module,
  // more ships parked around it. Every list below goes by size: [1 module, 2, 3, 4, 5].
  complexes: {
    // How likely each size is, by how strange space is: ordinary, odd, strange, weird, impossible.
    weights: [
      { 1: 1 },
      { 1: 1 },
      { 1: 0.85, 2: 0.15 },
      { 1: 0.65, 2: 0.22, 3: 0.13 },
      { 1: 0.5, 2: 0.24, 3: 0.15, 4: 0.08, 5: 0.03 },
    ],
    hull: [1, 2.2, 3.6, 5.5, 9],        // hull points, times a lone station's (stations.hull)
    gunDamage: [1, 1.1, 1.3, 1.55, 1.9], // every gun on it hits this many times harder
    heavyGunsFrom: 3,                    // complexes this big can carry rail drivers...
    heavyGunChance: 0.4,                 // ...this share of their guns
    parked: [[1, 4], [3, 6], [4, 8], [6, 10], [8, 14]], // ships parked around it (more of them bigger ships, too)
    stock: [1, 1.4, 1.8, 2.2, 3],        // upgrade modules for sale, times a lone station's
    spin: [1, 0.45, 0.35, 0.3, 0.2],     // how fast it turns, times a lone station's
    // A 5-module ring always has a capital ship for sale (in Unstable or Terrifying space).
  },

  // ---------------- Hailing ships (H) ----------------
  hail: {
    range: 450,                 // how close a ship must be to hail it
    shipMarkup: 1.3,            // a ship charges this much more than a station would (a small mom-and-pop shop)
    shipPays: 0.8,              // and pays this much of a station's price for your goods
    shipCredits: [100, 500],    // credits a ship has to buy your goods with
    wingmanChance: 0.03,        // chance a neutral ship offers to fly with you (once in a blue moon)
    wingmanChancePerRep: 0.006, // ...plus this much per point of goodwill (50 goodwill = +30%)
    gratefulBonus: 0.4,         // ...plus this much if you just saved that very ship
    wingmanPrice: [500, 1000],  // what it costs
    wingmanMinutes: 5,          // how long it stays when the faction is neutral...
    wingmanBonusMinutes: 15,    // ...plus up to this much more as goodwill rises to the top
    maxWingmen: 3,              // most wingmen at once
    // Each wingman has a hidden code of conduct. If you attack an innocent ship (one that wasn't hostile to you):
    // pirates join in, indifferent ones stay out of it, honorable ones leave. Odds depend on their faction's job.
    morals: {
      patrol:   { pirate: 0.1,  indifferent: 0.3,  honorable: 0.6 },
      trade:    { pirate: 0.15, indifferent: 0.45, honorable: 0.4 },
      mineIce:  { pirate: 0.25, indifferent: 0.45, honorable: 0.3 },
      mineRock: { pirate: 0.25, indifferent: 0.45, honorable: 0.3 },
      scavenge: { pirate: 0.5,  indifferent: 0.35, honorable: 0.15 },
      hunt:     { pirate: 0.7,  indifferent: 0.25, honorable: 0.05 },
    },
    disapproval: { indifferent: 3, honorable: 10 }, // goodwill their faction loses when they see it
  },

  // ---------------- Trading ----------------
  trade: {
    // Credits per unit a station pays you. Rations and water are cheap (they're everywhere: the money is in rare
    // earths, the user's call); rare earths went up 50% on 2026-12-01.
    base: { fuel: 2, food: 0.8, water: 0.6, ammo: 1, Ce: 22, Nd: 45, Dy: 90, Tb: 180 },
    buyMarkup: 1.6,            // buying costs this much more than selling
    priceSpread: [0.6, 1.5],   // each station's prices vary this much, item by item
    // Rare earths don't use priceSpread. At each station each one is WANTED (they pay 30-70% more), or down on it
    // (30-70% less), or normal (within 10% of the base price). Down 30-50%: LOW DEMAND, they still buy it cheaply.
    // Down more than 50%: NOT WANTED, they won't buy it at all (you can still buy theirs, cheaply).
    // How likely each is, by element (2026-12-03, the user's call): stations are swimming in cerium far more often than
    // in terbium, and keener on the rare ones. (Overall about the same as the old flat 25% / 25%.)
    wantedChance:   { Ce: 0.10, Nd: 0.20, Dy: 0.30, Tb: 0.40 },
    unwantedChance: { Ce: 0.45, Nd: 0.30, Dy: 0.20, Tb: 0.10 },
    wantedBoost: [1.3, 1.7],
    unwantedCut: [0.3, 0.7],
    refuseBelow: 0.5,          // a cut bigger than this: they won't buy it at all
    // Rare earth markets at stations (the user's design): a station only has so much to sell, and its price
    // moves as you trade. Every unit you sell drops its price by `step`; every unit you buy raises it.
    earthStock: { Ce: [10, 30], Nd: [5, 20], Dy: [3, 10], Tb: [0, 6] }, // what a station has for sale (normal demand)
    earthStockShort: 0.5,      // ...half that where it's WANTED
    earthStockLow: [25, 40],   // ...this much where it's LOW DEMAND
    earthStockRefused: [40, 50], // ...and this much where it's NOT WANTED (they're swimming in it)
    earthMax: 50,              // a station never holds more than this of one rare earth: "our hold is full"
    refuseFrom: 25,            // NOT WANTED only while they hold at least this much; buy them down below it and
                               // they start buying again (at the LOW DEMAND price)
    step: 0.03,                // price change per unit traded (3%)
    wantedStep: 0.015,         // ...slower where it's WANTED (they really need it)
    normalSpread: [0.9, 1.1],
    repairPerPoint: 4,         // credits per point of hull
    lotSize: 10,               // units per key press (hold Shift for everything)
    upgradeValue: 450,         // credits a station pays for one upgrade module (varies by station)
    upgradeMarkup: 2.2,        // stations charge this much more when they sell you one
    refitChance: 0.5,          // chance a station has a Pulse Blaster refit for sale
    refitPrices: { fan: 700, rear: 600, sides: 900, star: 1300 }, // before each station's own price difference
    upgradeStock: [1, 3],      // how many modules a station has for sale (random kinds). Stations are the only source.
  },

  // ---------------- Ships for sale ----------------
  // Now and then a station has a ship for sale: better than yours at 1 to 3 things, the same at everything else,
  // and a little bigger. Press S twice on the trade screen to buy it. You trade in your old ship, and its
  // upgrade modules and Pulse Blaster refit go with it (sell the modules first!). Weapons, cargo and credits come along.
  shipyard: {
    chance: 0.17,              // about 1 station in 6 has a ship for sale
    howManyBetter: { 1: 0.45, 2: 0.4, 3: 0.15 }, // how many things it's better at, and how likely each is
    perTenPercent: 1000,       // credits for every 10% better (hull 100 -> 120 = 2,000)
    worth: {                   // ...times this, for each kind of improvement
      hull: 1, fuel: 0.8, food: 0.6, water: 0.6, speed: 1, turning: 0.8, economy: 1,
      cargo: 0.25,             // a bigger hold is a big jump (50% to 100% more), so each 10% counts for less
    },
    tradeIn: [300, 500],       // what a station gives you for your old ship
    minPrice: 500,             // never cheaper than this, even after the trade-in
    grow: [1.05, 1.12],        // the new ship is this much bigger than yours (a bigger target, too)
    maxSize: 20,               // ...but never bigger than this (your first ship is 12 to 14)
  },

  // ---------------- Tether ships ----------------
  // Small craft that hook on behind you on a line and swing around with their own momentum. They fire a Pulse
  // Blaster shot with you, add to your hold, and can be cut loose (C) and hooked back on (C again, close by).
  // Only traders sell them (hail one, then trade), and only once space has turned strange.
  tether: {
    fromLevel: 2,          // how strange space must be before traders offer one (0 ordinary, 1 odd, 2 strange...)
    offerChance: 0.05,     // chance a trade ship you hail has one for sale, at that stage (very rare)
    offerChanceLater: 0.12, // ...and from the next stage on (a little easier to find; it doesn't keep growing)
    fuelPerShip: 0.15,     // each one makes your engines burn this much more fuel (2 ships = 30% more)
    pulsePerShot: 1,       // each of their shots uses this many of your ship's Pulse shots (0 = free)
    price: [3000, 5000],   // credits
    max: 2,                // most you can tow, one behind the other (your ship plus 2: any more is too much firepower)
    length: 70,            // the line from your ship to the first one
    linkLength: 50,        // the lines between tether ships in a train
    mass: 0.5,             // compared to your ship: lighter swings wider and tugs you less
    hull: 40,              // each one's hull (stations repair it along with yours)
    hold: 200,             // tons each one adds to your hold
    cooldown: 0.2,         // seconds between its Pulse Blaster shots
    grabRange: 90,         // how close you must be to hook a loose one back on
  },

  // ---------------- Upgrade modules (gold stars) ----------------
  // Rare finds that make your ship better. You lose them all when the ship dies.
  upgrades: {
    max: 16,            // most upgrades one ship can carry
    dropChance: 0,      // upgrades only come from space stations. To let them drop in space again (as gold
                        // stars), set this to e.g. 0.01 = 1 drop in 100.
    loseChance: 0.02,   // chance each hit you take (crash, ram, shot, mine) destroys one of your upgrades
    step: 0.10,         // each upgrade is worth 10%. Gains add up (+10%, +20%...); savings multiply,
                        // so they never reach zero (16 armor upgrades = about 81% less damage).
    weights: { engines: 1, armor: 1, fuel: 1, rations: 1, water: 1, maneuvering: 1, cargo: 1 },
  },

  // ---------------- Thrusters ----------------
  thrusters: {
    breakChance: 0.01,  // chance each hit you take knocks out one thruster (main, nose, left or right)
    repairCost: 40,     // credits per thruster at a station (varies a little by station)
  },

  // ---------------- Cargo hold ----------------
  // Supplies you pick up when a gauge is already full go into the hold (good for trading later).
  cargo: {
    capacity: 200,                                     // tons (each new ship's hold is a bit bigger or smaller)
    tons: { fuel: 1, food: 1, water: 1, ammo: 0.5, Ce: 1, Nd: 1, Dy: 1, Tb: 1 }, // weight of one unit (2 rounds of ammo = 1 ton)
    autoRefillBelow: 0.25,  // when a gauge drops below 25%, refill it from the hold. 0 = never (keep it all to trade)
    crackFuelPerWater: 0.5, // [C] on the cargo screen cracks water into fuel: this much fuel for each unit of water
                            // (0.5: two water make one fuel, the user's call 2026-12-03; it was 1 for 1)
    maxExpansions: 3,       // Cargo Expansion modules: every station sells them, up to this many per ship...
    expansionStep: 0.20,    // ...each +20% hold (+60% with all three: enough for most ships to gain a hard point)
    tailGunHold: 0.05,      // a tail gunner's turret takes this share of the hold (two players on an ordinary ship)
    // A full hold is heavier to push: thrust, top speed and turning drop and the engines burn more fuel, by this
    // much at a completely full hold (less as it empties; nothing when it's empty)...
    loadSlow: 0.08,
    loadSlowPerExpansion: 0.04, // ...plus this much for each Cargo Expansion (full at +60%: 20%)
    // Press J to open the cargo screen and dump cargo into space (the game waits while it's open).
    jettisonGrabDelay: 3,      // seconds before you can scoop up something you dumped
    jettisonFloatSeconds: 90,  // how long dumped canisters drift before they're gone
  },

  // ---------------- Force field (press F) ----------------
  // Stops crashes, shots and mines while it's up. Starving, thirst and warp stress still hurt.
  shield: {
    fuelPerSecond: 3,   // 3 times the main engine: a full tank lasts about 33 seconds
    radius: 22,         // size of the bubble
  },

  // ---------------- Warp drive (press 0) ----------------
  // An emergency jump to somewhere completely new. Everything around you is gone for good.
  // ---------------- High scores ----------------
  // Points for a run (shown on the death screen), and a top-10 board for each starting difficulty (H on the title).
  scores: {
    perMinute: 10,             // each minute adrift
    ships: { bySize: [50, 100, 200], capital: 2000 }, // a ship destroyed: small, medium, large; a capital ship
    monsters: { mite: 10, min: 50, max: 500, perRadius: 6, leviathan: 1000 }, // by size (radius x perRadius)
    perStation: 2500,
    perRock: 2,
    perWreck: 25,              // wrecks and pods salvaged
    perJob: 500,               // jobs done for stations and traders
    creditsPerPoint: 10,       // money earned (all sales, jobs and pay): 1 point per this many credits
    perWarp: 50,
    strangest: [0, 1000, 3000, 6000, 10000], // the strangest space reached: ordinary, odd, strange, weird, impossible
    capital: 5000,             // took a capital ship during the run
    // The ship you started with: a small hold means fewer guns and a harder game, so the score is multiplied by
    // (average hold / your starting hold) ^ shipSizePower, kept between shipSizeMin and shipSizeMax.
    // A 140-ton start: x1.43; average 200: x1; the biggest, 260: x0.77.
    shipSizePower: 1,
    shipSizeMin: 0.7,
    shipSizeMax: 1.5,
    topN: 10,                  // places on each board
    nameLength: 12,
    logLines: 200,             // how much of the ship's log is kept with a score
  },

  // Lives and continues (the user's design, old arcade style): three ships a run. Lose one and you're asked to
  // CONTINUE (yes: a new start in a fresh stretch of space, everything you own kept, a few seconds untouchable).
  // After the last: GAME OVER, and a continue costs half your score (each time). What you earn after still counts.
  lives: {
    start: 3,
    safeSeconds: 15,     // after a continue: the ship flashes and nothing can hurt it, but you fly it as normal
    minSupplies: 0.25,   // a continue tops fuel, rations and water up to at least this share of the tank
    continueCost: 0.5,   // after GAME OVER, a continue costs this share of the score so far
    // Extra ships (the user's call, 2026-12-03): the first at extraFirst points, then each mark is extraFactor times
    // the last: 5,000, 10,000, 20,000, 40,000, 80,000... A good player earns a handful, not a pile.
    // (Was a gap growing by 1,000: 5,000, 7,000, 10,000, 14,000... too generous for someone good at the game.)
    extraFirst: 5000,
    extraFactor: 2,
    // HARDCORE (the user's design, 2026-12-03): picked on the title screen for a new game, locked in for that run.
    // One ship, no free ships, no continues, and every point counts this many times (on top of the small-ship bonus).
    hardcoreMult: 2,
  },

  // Self-destruct (the user's design): SHIFT+K starts a countdown, K stops it. A way out of a run you're done with.
  selfDestruct: {
    seconds: 10,
  },

  warp: {
    fuelCost: 25,              // fuel burned by one jump (you can't warp with less)
    rechargeSeconds: 45,       // wait before the drive can jump again
    spoolSeconds: 0.8,         // the drive hums this long before the jump (you're still in danger)
    arriveInFieldChance: 0.25, // chance you come out in the middle of an asteroid field
    tumbleChance: 0.35,        // chance you come out spinning
    damageChance: 0.2,         // chance the jump damages the hull
    damageMin: 5,
    damageMax: 25,
    // Now and then a jump drops you somewhere wrong. Nothing tells you: you have to notice, and warp out.
    // It never happens unless you'd still have enough fuel left to jump again.
    pocketChance: 0.10,        // chance a jump lands in one of the pockets below (then one is picked at random)
    pockets: {                 // how likely each pocket is, once you've landed in one
      void: 1,                 // nothing at all, ever: just stars
      leviathans: 1,           // only leviathans
      monsters: 1,             // only monsters: no rocks, no ships, nothing else
      rocks: 1,                // only rocks: no life of any kind
      noStations: 1,           // everything looks normal, but there are no stations
      hated: 1,                // everything looks normal, but everyone is hostile to you
    },
  },

  // ---------------- Warnings, saving, look and sound ----------------
  warnings: { lowFraction: 0.2 },  // warn when a supply drops below 20%
  saveEverySeconds: 20,
  graphics: { glow: true },        // soft glow on the lines; set false if the game runs slowly
  sound: {
    volume: 0.4,                   // 0 = silent, 1 = loud
    music: 0.6,                    // the theme (title and death screens), compared with the sound effects (0 = no music)
    musicAfterDeath: 2.5,          // seconds after you die before the theme starts
  },

  // ---------------- Alien voices (old-school computer babble; every faction and monster species sounds its own) ----------------
  voices: {
    volume: 0.7,                   // compared with the sound effects (0 = they never speak)
    maxAtOnce: 3,                  // most voices talking over each other at one time
    chatterSeconds: [3, 8],        // now and then something on screen says something: every this many seconds
    hurtCooldown: 2.5,             // a ship (or monster) you're shooting cries out at most this often
    attackCooldown: 5,             // a ship shooting at you shouts at most this often...
    attackChance: 0.5,             // ...and only this often when it could
  },
};
