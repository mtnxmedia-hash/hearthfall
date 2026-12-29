// Hearthfall: game loop, player, units, building, story flow and interface.
import * as THREE from 'three';
import { ART, loadArt, nearU, winterU, SOLID, LEAF, geo as artGeo } from './art.js';
import * as W from './world.js';
import { MAT, GLOW, model, tinted, recolour, NATION, person, machine, deer, beast, ERA, armSkin, viewHand, toolGeo } from './models.js';
import { makeLook } from './look.js';
import { openRoom, joinRoom, steady, tidy, newCode } from './net.js';
import { sfx, startAudio, setVolume, musicTick, audio } from './audio.js';
import { Paths, cross } from './path.js';
import * as AB from './abroad.js';
import { DYES, MARKS, HEADS, NAMES, REFIT, shipModel, pull, windNow, windWords, trim, ride, mendLook } from './ships.js';
import { endless, yearName, moodOf } from './endless.js';
import { versus, redden } from './versus.js';
import { CAST, CHAPTERS, INTRO, STEPS, epilogue } from './story.js';
import * as DAWN from './dawn.js';
import { beasts } from './beasts.js';
const { clamp, lerp, smooth, heightAt, riverX, roadX, SITES } = W; NATION.list = AB.LANDS;
const $ = s => document.querySelector(s), rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- Rules ----------
Object.assign(CAST, DAWN.CAST);
const RES = ['food', 'wood', 'stone', 'gold', 'iron', 'hide'], AGES = ['Ember Age', 'Timber Age', 'Iron Age', 'Crown Age', 'Powder Age'], TOP = AGES.length - 1;
const AGE_COST = [null, { wood: 80, food: 60 }, { food: 120, wood: 100, stone: 80 }, { food: 200, stone: 150, gold: 120 }, { food: 400, stone: 300, gold: 250, iron: 120 }];
const B = {
  hall: { name: 'Hall', hp: 1100, w: 10, d: 6.6, h: 8 },
  house: { name: 'House', text: 'Room for 4 more people', cost: { wood: 30 }, hp: 260, w: 5, d: 4.3, h: 6, time: 16, age: 0 },
  store: { name: 'Storehouse', text: 'Workers drop off here', cost: { wood: 40 }, hp: 240, w: 5.6, d: 4.6, h: 5, time: 16, age: 0 },
  farm: { name: 'Farm', text: 'Endless food for 3 workers', cost: { wood: 50 }, hp: 120, w: 8, d: 8, h: 1.6, time: 16, age: 0, flat: 1 },
  wall: { name: 'Palisade', text: 'Raiders must cut through it', cost: { wood: 8 }, hp: 260, w: 4.2, d: 0.6, h: 3.2, time: 5, age: 0 },
  gate: { name: 'Gate', text: 'Press E to open or shut it', cost: { wood: 25 }, hp: 360, w: 4.4, d: 0.8, h: 4.6, time: 8, age: 1, gate: 1 },
  fishery: { name: 'Fishing hut', text: 'Endless fish for 4 workers. Goes on the river', cost: { wood: 45 }, hp: 200, w: 3.8, d: 2.8, h: 5, time: 16, age: 0, water: 1, off: -1.4, pier: [1, 6.6] },
  dock: { name: 'Dock', text: 'Builds ships and opens the wider world. Goes on the river', cost: { wood: 120, stone: 20 }, hp: 420, w: 5, d: 3.6, h: 6, time: 28, age: 1, water: 1, off: -3, pier: [1.7, 9.6] },
  barracks: { name: 'Barracks', text: 'Trains soldiers', cost: { wood: 80, stone: 20 }, hp: 520, w: 8, d: 5.2, h: 6, time: 28, age: 1 },
  smithy: { name: 'Smithy', text: 'Better blades and armour', cost: { wood: 60, stone: 60 }, hp: 420, w: 5.6, d: 4.8, h: 5.5, time: 26, age: 2 },
  tower: { name: 'Watchtower', text: 'Shoots raiders on sight', cost: { wood: 40, stone: 60 }, hp: 520, w: 3.2, d: 3.2, h: 10, time: 26, age: 2 },
  keep: { name: 'Keep', text: 'Room for 10, and it shoots', cost: { wood: 150, stone: 200, gold: 100 }, hp: 1600, w: 9.5, d: 9.5, h: 15, time: 55, age: 3 },
  capital: { name: 'Stronghold', hp: 1500, w: 9.5, d: 9.5, h: 15, foe: 1, shape: 'keep' },
  warbanner: { name: 'War banner', hp: 260, w: 3.4, d: 3.4, h: 7, foe: 1 }, ashtower: { name: 'Ash tower', hp: 320, w: 3.4, d: 3.4, h: 8, foe: 1 }, ashgate: { name: 'Citadel gate', hp: 1050, w: 8.6, d: 1.6, h: 7, foe: 1 },
  foundry: { name: 'Foundry', text: 'Casts cannon, trains musketeers and gives you a musket', cost: { wood: 80, stone: 160, iron: 60 }, hp: 800, w: 7.4, d: 5.2, h: 9, time: 34, age: 4 },
  tent: { name: 'Shelter', text: 'Room for 3 more people, and a warm place to stand', cost: { wood: 20, hide: 5 }, hp: 120, w: 4.2, d: 3.8, h: 3.4, time: 10, age: 0, early: 1 },
  rack: { name: 'Drying rack', text: 'Turns hides into furs. Gatherers can drop off here', cost: { wood: 15, hide: 10 }, hp: 110, w: 4, d: 2.4, h: 2.4, time: 8, age: 0, early: 1 },
  menhir: { name: 'Standing stone', text: 'Something that stays. Hunters near home take heart', cost: { stone: 60, wood: 20 }, hp: 700, w: 3, d: 3, h: 4, time: 26, age: 0, early: 1 },
  totem: { name: 'Totem', text: 'Carries the mask of every tribe you have met', cost: { wood: 40, hide: 10 }, hp: 300, w: 1.6, d: 1.6, h: 5, time: 14, age: 0, early: 1 },
};
const BUILDABLE = ['house', 'store', 'farm', 'fishery', 'wall', 'gate', 'barracks', 'dock', 'smithy', 'tower', 'keep', 'foundry'];
// What each building becomes when it is upgraded
const LV = {
  wall: [null, { name: 'Palisade', hp: 260, hz: 0.3 }, { name: 'Stone wall', hp: 800, hz: 0.42, cost: { stone: 8 }, age: 2, time: 5 }, { name: 'Ironbound wall', hp: 1900, hz: 0.5, cost: { stone: 6, iron: 5 }, age: 3, time: 6 }, { name: 'Bastion wall', hp: 4400, hz: 0.78, cost: { stone: 12, iron: 4, gold: 2 }, age: 4, time: 8 }],
  gate: [null, { name: 'Gate', hp: 360, hz: 0.4 }, { name: 'Stone gatehouse', hp: 1100, hz: 0.65, cost: { stone: 30, wood: 10 }, age: 2, time: 10 }, { name: 'Iron gate', hp: 2600, hz: 0.65, cost: { stone: 25, iron: 20 }, age: 3, time: 12 }, { name: 'Bastion gate', hp: 6000, hz: 0.78, cost: { stone: 50, iron: 30, gold: 15 }, age: 4, time: 16 }],
  tower: [null, { name: 'Watchtower', hp: 520, dmg: 15, every: 1.5, far: 30, top: 7.3 }, { name: 'Great tower', hp: 1100, dmg: 22, every: 1.2, far: 36, top: 8.8, cost: { stone: 90, wood: 40 }, age: 2, time: 20 }, { name: 'Iron tower', hp: 2100, dmg: 34, every: 1, far: 42, top: 10.6, cost: { stone: 100, iron: 60 }, age: 3, time: 26 }, { name: 'Cannon tower', hp: 4600, dmg: 85, every: 3.4, far: 54, top: 8.4, gun: 1, gain: 'Fires cannon that burst among raiders', cost: { stone: 160, iron: 80, gold: 60 }, age: 4, time: 32 }],
  keep: [null, { name: 'Keep', hp: 1600, dmg: 15, every: 0.8, far: 30, top: 10 }, { name: 'Castle', hp: 3200, dmg: 22, every: 0.55, far: 38, top: 14.5, cost: { stone: 260, wood: 100, gold: 120 }, age: 3, time: 40 }, { name: 'Iron citadel', hp: 6000, dmg: 32, every: 0.4, far: 44, top: 17, cost: { stone: 320, iron: 180, gold: 200 }, age: 3, time: 55 }, { name: 'Star fort', hp: 13000, dmg: 95, every: 1.7, far: 60, top: 7.6, gun: 1, gain: 'Cannon on every point of the star', cost: { stone: 480, iron: 240, gold: 280 }, age: 4, time: 70 }],
  capital: [null, { name: 'Stronghold', hp: 1500, room: 6, dmg: 14, every: 1.1, far: 28, top: 10 }, { name: 'High stronghold', hp: 3000, room: 12, dmg: 22, every: 0.7, far: 36, top: 14.5, gain: 'Room for 6 more, and it shoots harder', cost: { stone: 200, wood: 100, gold: 100 }, age: 2, time: 34 }, { name: 'Iron stronghold', hp: 5600, room: 18, dmg: 32, every: 0.45, far: 42, top: 17, gain: 'Room for 6 more, and nothing matches it', cost: { stone: 280, iron: 140, gold: 160 }, age: 3, time: 46 }, { name: 'Star stronghold', hp: 12000, room: 26, dmg: 90, every: 1.9, far: 58, top: 7.6, gun: 1, gain: 'Room for 8 more, and it fires cannon', cost: { stone: 420, iron: 200, gold: 240 }, age: 4, time: 60 }],
  // gain: what the player gets, in words. The numbers are used by the rule each building belongs to
  hall: [null, { name: 'Hall', hp: 1100, room: 6, fast: 1 }, { name: 'Great hall', hp: 1900, room: 10, fast: 0.75, gain: 'Room for 4 more, villagers train faster', cost: { wood: 120, stone: 40 }, age: 1, time: 24 }, { name: 'High hall', hp: 3200, room: 16, fast: 0.5, gain: 'Room for 6 more, villagers train twice as fast', cost: { wood: 160, stone: 160, gold: 60 }, age: 2, time: 36 }],
  house: [null, { name: 'House', hp: 260, room: 4 }, { name: 'Tiled house', hp: 480, room: 6, gain: 'Room for 6 people, up from 4', cost: { wood: 30, stone: 15 }, age: 1, time: 12 }, { name: 'Stone house', hp: 900, room: 8, gain: 'Room for 8 people', cost: { wood: 30, stone: 50 }, age: 2, time: 18 }],
  store: [null, { name: 'Storehouse', hp: 240, more: 1 }, { name: 'Tiled storehouse', hp: 460, more: 1.2, gain: 'Every load dropped here counts a fifth more', cost: { wood: 50, stone: 20 }, age: 1, time: 14 }, { name: 'Stone storehouse', hp: 900, more: 1.4, gain: 'Loads count two fifths more', cost: { wood: 50, stone: 80 }, age: 2, time: 20 }],
  farm: [null, { name: 'Farm', hp: 120, seats: 3, more: 1 }, { name: 'Farm with a mill', hp: 260, seats: 4, more: 1.2, gain: 'Work for 4, and a fifth more food', cost: { wood: 70, stone: 20 }, age: 1, time: 16 }, { name: 'Watered farm', hp: 480, seats: 5, more: 1.4, gain: 'Work for 5, and two fifths more food', cost: { wood: 80, stone: 90 }, age: 2, time: 24 }],
  fishery: [null, { name: 'Fishing hut', hp: 200, seats: 4, more: 1 }, { name: 'Fishing house', hp: 420, seats: 4, more: 1.35, gain: 'A third more fish', cost: { wood: 60, stone: 15 }, age: 1, time: 14 }, { name: 'Fishing hall', hp: 800, seats: 4, more: 1.7, gain: 'Two thirds more fish', cost: { wood: 80, stone: 70 }, age: 2, time: 22 }],
  barracks: [null, { name: 'Barracks', hp: 520, fast: 1 }, { name: 'War barracks', hp: 1100, fast: 0.72, gain: 'Soldiers train a quarter faster', cost: { wood: 80, stone: 90 }, age: 2, time: 24 }, { name: 'Citadel barracks', hp: 2100, fast: 0.5, gain: 'Soldiers train twice as fast', cost: { stone: 180, iron: 50, gold: 60 }, age: 3, time: 34 }],
  smithy: [null, { name: 'Smithy', hp: 420, off: 1 }, { name: 'Great smithy', hp: 850, off: 0.8, gain: 'Forging costs a fifth less', cost: { wood: 60, stone: 90 }, age: 2, time: 22 }, { name: 'Master forge', hp: 1600, off: 0.6, gain: 'Forging costs two fifths less', cost: { stone: 140, iron: 70, gold: 60 }, age: 3, time: 32 }],
  dock: [null, { name: 'Dock', hp: 420, fast: 1 }, { name: 'Harbour', hp: 850, fast: 0.75, gain: 'Tougher ships, and they can reach the east', cost: { wood: 120, stone: 100, gold: 40 }, age: 2, time: 28 }, { name: 'Great harbour', hp: 1700, fast: 0.5, gain: 'The best ships, and they can reach the whole world', cost: { wood: 160, stone: 200, iron: 80, gold: 100 }, age: 3, time: 40 }],
  foundry: [null, { name: 'Foundry', hp: 800, fast: 1, load: 3 }, { name: 'Great foundry', hp: 1500, fast: 0.72, load: 2.5, gain: 'Guns and men a quarter faster, and you reload faster', cost: { stone: 180, iron: 80, gold: 60 }, age: 4, time: 30 }, { name: 'Royal foundry', hp: 2800, fast: 0.5, load: 2, gain: 'Twice as fast, and the quickest reload', cost: { stone: 280, iron: 160, gold: 140 }, age: 4, time: 42 }],
  tent: [null, { name: 'Shelter', hp: 120, room: 3 }, { name: 'Hide tent', hp: 220, room: 5, gain: 'Room for 5 people, up from 3', cost: { wood: 25, hide: 20 }, age: 0, early: 2, time: 10 }, { name: 'Mammoth bone hut', hp: 420, room: 7, gain: 'Room for 7 people', cost: { wood: 30, stone: 15, hide: 30 }, age: 0, early: 3, time: 16 }],
  rack: [null, { name: 'Drying rack', hp: 110, more: 1 }, { name: 'Smoking racks', hp: 200, more: 1.15, gain: 'Warmer furs, and loads count a little more', cost: { wood: 40, stone: 10, hide: 15 }, age: 0, early: 2, time: 12 }, { name: 'Tanning shed', hp: 360, more: 1.3, gain: 'The warmest furs, and loads count a third more', cost: { wood: 60, stone: 30, hide: 30 }, age: 0, early: 3, time: 18 }],
  menhir: [null, { name: 'Standing stone', hp: 700, heart: 0.05 }, { name: 'Three stones', hp: 1100, heart: 0.1, gain: 'Everyone hits a tenth harder', cost: { stone: 110, wood: 40 }, age: 0, early: 3, time: 30 }, { name: 'Stone circle', hp: 1800, heart: 0.15, gain: 'Everyone hits a seventh harder', cost: { stone: 200, wood: 70 }, age: 0, early: 3, time: 44 }],
  totem: [null, { name: 'Totem', hp: 300, herbs: 1 }, { name: 'Tall totem', hp: 500, herbs: 2, gain: 'People near home heal faster', cost: { wood: 60, hide: 20 }, age: 0, early: 2, time: 16 }, { name: 'Great totem', hp: 800, herbs: 3, gain: 'People near home heal faster still', cost: { wood: 90, stone: 30, hide: 30 }, age: 0, early: 3, time: 22 }],
};
const EARLYB = ['tent', 'rack', 'totem', 'menhir', 'farm', 'wall', 'gate'];
/** The first level of a building only needs its own age. In the stone ages the age is counted differently. */
const buildList = () => G.dawn ? EARLYB : BUILDABLE, canRaise = k => G.dawn ? (DAWN.NEEDS[k] || 9) <= G.dawn.n : B[k].age <= G.age, needOf = k => G.dawn ? DAWN.AGES[(DAWN.NEEDS[k] || 1) - 1] : AGES[B[k].age];
const canGrow = v => G.dawn ? (v.early || 9) <= G.dawn.n : v.age <= G.age, growNeed = v => G.dawn ? v.early ? DAWN.AGES[v.early - 1] : 'Copper Age' : AGES[v.age], ageName = () => G.dawn ? DAWN.AGES[G.dawn.n - 1] : AGES[G.age];
const lvOf = b => LV[b.kind]?.[b.lvl || 1], nameOf = b => b.kind === 'hall' && G.dawn ? ['The cave', 'The camp', 'The longhouse'][G.dawn.n - 1] : lvOf(b)?.name || B[b.kind].name;
const U = {
  villager: { name: 'Villager', hp: 45, dmg: 4, range: 1.7, speed: 2.8, cd: 1.3, wind: 0.3, cost: { food: 40 }, time: 8 },
  spear: { name: 'Spearman', hp: 95, dmg: 15, range: 2.5, speed: 3.7, cd: 1.15, wind: 0.3, cost: { food: 30, wood: 15 }, time: 8, age: 1, troop: 1 },
  archer: { name: 'Archer', hp: 58, dmg: 12, range: 21, speed: 3.6, cd: 1.8, wind: 0.5, cost: { food: 25, wood: 30 }, time: 9, age: 1, troop: 1, shoot: 1 },
  knight: { name: 'Knight', hp: 190, dmg: 27, range: 2.2, speed: 4, cd: 1.2, wind: 0.35, cost: { food: 60, gold: 40 }, time: 12, age: 3, troop: 1 },
  raider: { name: 'Ash raider', hp: 58, dmg: 9, range: 2, speed: 3.2, cd: 1.35, wind: 0.42, foe: 1 }, ashbow: { name: 'Ash bowman', hp: 42, dmg: 7, range: 17, speed: 3, cd: 2.2, wind: 0.6, foe: 1, shoot: 1 },
  shield: { name: 'Ash shieldbearer', hp: 90, dmg: 10, range: 2, speed: 2.8, cd: 1.6, wind: 0.45, foe: 1, tip: 'Guard up. Get behind, or land your third strike' }, berserker: { name: 'Ash berserker', hp: 50, dmg: 8, range: 1.9, speed: 4.9, cd: 0.7, wind: 0.24, foe: 1, tip: 'Fast and frail. Parry, or meet with spears' },
  firebrand: { name: 'Ash firebrand', hp: 44, dmg: 12, range: 15, speed: 3, cd: 4, wind: 0.8, foe: 1, shoot: 1, throw: 1, blast: { r: 2.4, bm: 1.5, fire: 1, spd: 13 }, tip: 'Throws fire. Kill first' }, captain: { name: 'Ash captain', hp: 170, dmg: 18, range: 2.7, speed: 3.2, cd: 1.6, wind: 0.5, foe: 1, scale: 1.08, tip: 'Drives the others on. If the captain falls, they run' },
  ashram: { name: 'Ash ram', hp: 300, dmg: 42, range: 3, speed: 2, cd: 3, wind: 0.9, foe: 1, machine: 1, tip: 'Breaks walls. Arrows barely mark it, so use a blade' }, ashmangonel: { name: 'Ash mangonel', hp: 220, dmg: 42, range: 40, speed: 1.9, cd: 6.5, wind: 1, foe: 1, machine: 1, shoot: 1, blast: { r: 3.2, bm: 1.3, spd: 17 }, tip: 'Outranges your towers. Ride out and cut it down' },
  ram: { name: 'Ram', hp: 340, dmg: 70, range: 3, speed: 2.9, cd: 2.8, wind: 0.8, cost: { wood: 80, gold: 20 }, time: 14, age: 2, troop: 1, machine: 1, info: 'Breaks gates and towers' }, mangonel: { name: 'Mangonel', hp: 220, dmg: 45, range: 42, speed: 2.7, cd: 5, wind: 0.9, cost: { wood: 100, stone: 40, gold: 40 }, time: 18, age: 2, troop: 1, machine: 1, shoot: 1, blast: { r: 3.2, bm: 2, spd: 17 }, info: 'Hurls stone over walls' },
  brute: { name: 'Ash brute', hp: 210, dmg: 26, range: 2.6, speed: 2.4, cd: 2.4, wind: 0.85, foe: 1, scale: 1.28 }, aldric: { name: 'Aldric', hp: 900, dmg: 24, range: 3.1, speed: 3.7, cd: 1.6, wind: 0.65, foe: 1, scale: 1.1 },
  natfoot: { name: 'Footman', hp: 72, dmg: 11, range: 2.4, speed: 3.4, cd: 1.3, wind: 0.4, foe: 1 }, natbow: { name: 'Bowman', hp: 48, dmg: 8, range: 19, speed: 3.2, cd: 2.1, wind: 0.6, foe: 1, shoot: 1 }, nataxe: { name: 'Household guard', hp: 120, dmg: 16, range: 2.2, speed: 3.5, cd: 1.35, wind: 0.42, foe: 1 },
  ruler: { name: 'Ruler', hp: 400, dmg: 24, range: 2.9, speed: 3.6, cd: 1.5, wind: 0.6, foe: 1, scale: 1.06, tip: 'Beat the ruler and the country is yours to deal with' },
  friend: { name: 'Your friend', hp: 100, cd: 1, wind: 0.3 }, friendbow: { name: 'Your friend', hp: 100, cd: 1, wind: 0.5, shoot: 1 },
  maren: { name: 'Maren', hp: 1e9, speed: 2 }, osric: { name: 'Osric', hp: 1e9, dmg: 18, range: 2.2, speed: 3.4, cd: 1.2, wind: 0.3 }, tamsin: { name: 'Tamsin', hp: 1e9, speed: 2 }, refugee: { name: 'Ysolde', hp: 1e9, speed: 2 },
  soul: { name: 'Traveller', hp: 150, speed: 3.5 }, kid: { name: 'Child', hp: 150, speed: 3.4, scale: 0.7 }, envoy: { name: 'Envoy', hp: 1e9, speed: 2.6 },
  warlord: { name: 'Warlord', hp: 420, dmg: 22, range: 2.9, speed: 3.5, cd: 1.5, wind: 0.6, foe: 1, scale: 1.08, tip: 'Beat the leader and the others give up' },
  musket: { name: 'Musketeer', hp: 80, dmg: 46, range: 30, speed: 3.5, cd: 4.4, wind: 0.7, cost: { food: 40, iron: 12, gold: 12 }, time: 11, age: 4, troop: 1, shoot: 1, gun: 1, info: 'Hits hard from far off, slow to load. Keep spears in front' },
  cannon: { name: 'Cannon', hp: 260, dmg: 95, range: 58, speed: 2.5, cd: 7, wind: 1, cost: { wood: 60, iron: 80, gold: 60 }, time: 20, age: 4, troop: 1, machine: 1, shoot: 1, blast: { r: 2.8, bm: 3, spd: 40, gun: 1 }, info: 'Breaks walls from out of bowshot' },
  natgun: { name: 'Musketman', hp: 60, dmg: 19, range: 25, speed: 3.2, cd: 5.2, wind: 0.95, foe: 1, shoot: 1, gun: 1, tip: 'Deadly once, then slow to load. Close in while they reload' }, ashgun: { name: 'Ash musketman', hp: 54, dmg: 18, range: 24, speed: 3.1, cd: 5.4, wind: 0.95, foe: 1, shoot: 1, gun: 1, tip: 'Deadly once, then slow to load. Close in while they reload' },
  natcannon: { name: 'Enemy cannon', hp: 230, dmg: 70, range: 46, speed: 1.9, cd: 8.5, wind: 1.2, foe: 1, machine: 1, shoot: 1, blast: { r: 2.8, bm: 2.4, spd: 38, gun: 1 }, tip: 'It will batter your walls. Ride out and break it' },
  friendgun: { name: 'Your friend', hp: 100, cd: 1, wind: 0.3, shoot: 1, gun: 1 },
  hunter: { name: 'Hunter', hp: 80, dmg: 13, range: 2.5, speed: 3.9, cd: 1.15, wind: 0.3, cost: { food: 25, wood: 10 }, time: 7, age: 0, troop: 1, early: 2, info: 'Fights beside you, and hunts what you hunt' },
  packwolf: { name: 'Your wolf', hp: 70, dmg: 11, range: 1.9, speed: 5.2, cd: 0.95, wind: 0.25, troop: 1, beast: 1 },
  wolf: { name: 'Wolf', hp: 40, dmg: 7, range: 1.9, speed: 4.6, cd: 1.3, wind: 0.35, foe: 1, beast: 1, tip: 'Quick, and it circles. Keep the fire at your back' },
  bear: { name: 'Cave bear', hp: 300, dmg: 21, range: 2.9, speed: 3.7, cd: 1.9, wind: 0.6, foe: 1, beast: 1, r: 0.8, tip: 'Step back when it rears, then go in' },
  mammoth: { name: 'Mammoth', hp: 760, dmg: 34, range: 4.2, speed: 3, cd: 2.8, wind: 0.85, foe: 1, beast: 1, r: 1.7, tip: 'Leave it alone and it leaves you alone' },
  kin: { name: 'Tribe hunter', hp: 60, dmg: 9, range: 2.4, speed: 3.4, cd: 1.35, wind: 0.42, foe: 1 },
  lion: { name: 'Mountain lion', hp: 85, dmg: 13, range: 2.1, speed: 5.5, cd: 1.5, wind: 0.32, foe: 1, beast: 1, tip: 'Fast, and it likes people who are alone' },
  zombie: { name: 'The walking dead', hp: 75, dmg: 9, range: 1.7, speed: 1.55, cd: 1.5, wind: 0.5, foe: 1, tip: 'Slow, and hard to put down. Aim for the head. The sun ends them' },
  una: { name: 'Una', hp: 1e9, speed: 2 }, oska: { name: 'Oska', hp: 1e9, speed: 2 }, neve: { name: 'Neve', hp: 1e9, speed: 2 },
};
const bowman = u => U[u.kind].shoot && !U[u.kind].machine;
const COUNTER = { spear: { berserker: 1.6, brute: 1.5, nataxe: 1.2 }, musket: { brute: 1.3, shield: 1.4, nataxe: 1.3 }, knight: { natgun: 1.5, ashgun: 1.5, natcannon: 1.5, natbow: 1.5, ashbow: 1.5, firebrand: 1.5, ashmangonel: 1.5 }, archer: { berserker: 1.4 } };
const FORMS = { line: { name: 'line', text: 'Line: spears in front, bows behind' }, wall: { name: 'shield wall', text: 'Shield wall: slow, but half the harm from the front' }, wedge: { name: 'wedge', text: 'Wedge: hits a quarter harder' }, loose: { name: 'loose order', text: 'Loose order: spread out against arrows and stone' } };
const JOBS = { wood: 'Cut wood', food: 'Gather food', stone: 'Quarry stone', gold: 'Mine gold', iron: 'Mine iron', build: 'Build and repair' };
const JOB_NODE = { wood: 'tree', stone: 'stone', gold: 'gold', iron: 'iron' };

// ---------- How hard the enemy fights ----------
const HARD = [{ n: 'Gentle', hp: 0.8, dmg: 0.7, more: 0, wit: 0 }, { n: 'Fair', hp: 1, dmg: 1, more: 0, wit: 0.3 }, { n: 'Hard', hp: 1.3, dmg: 1.6, more: 0.4, wit: 0.8 }, { n: 'Brutal', hp: 1.6, dmg: 2.1, more: 0.7, wit: 1 }];
const foes = () => { if (VS.on) return { hp: 1, dmg: 1, more: 0, wit: 0 }; const h = HARD[G.hard] || HARD[2], two = net.on ? 1 : 0; return { hp: h.hp * (1 + 0.15 * two), dmg: h.dmg, more: G.hard ? h.more + 0.3 * two : 0, wit: h.wit }; };

// ---------- Scene ----------
await loadArt(k => { $('#load').textContent = `Loading the valley… ${Math.round(k * 100)}%`; });
if (ART.touch) nearU.value = 26;
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.06, 1800); cam.rotation.order = 'YXZ'; scene.add(cam);
scene.fog = new THREE.FogExp2(0xb4d2e6, 0.0058);
const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x555544, 1); scene.add(sun, sun.target, hemi);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
const lamp = c => { const l = new THREE.PointLight(c, 0, 34, 1.7); scene.add(l); return l; };
const hearthLight = lamp(0xff8a3a), pyreLight = lamp(0xff5a2a), torch = lamp(0xffb070);
const sky = W.buildSky(scene), terrain = W.buildTerrain(scene), water = W.buildWater(scene), seaTop = W.buildSea(scene, water), grass = W.buildGrass(scene), nodes = new W.Nodes(scene);

// ---------- State ----------
const G = window.hf = { hard: 2, bands: [],
  mode: 'title', res: {}, age: 0, step: 0, flags: {}, up: {}, hand: {}, units: [], builds: [], obst: [], shots: [], fires: [], deer: [], t: 0, day: 0.735, dayTo: null, ords: null, sel: 0, fill: [], posts: [], piers: [], bars: [], auto: { town: true, walls: true }, vet: { spear: 0, archer: 0, knight: 0, musket: 0, cannon: 0 }, me: 0, burns: [], seen: {}, raids: [], nodes, dawn: null,
  player: { x: 6, z: 15, y: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, max: 100, st: 100, team: 0, isPlayer: true, slot: 1, cd: 0, swing: 0, draw: 0, hurtT: 9, bob: 0, block: false }, talked: false, hawk: null, place: null,
  sitesPos: { shrine: { x: 122, z: -34 }, outpost: { x: -108, z: -72 }, gate: { x: 0, z: -120 }, pyre: { x: 0, z: -146 } },
};
const P = G.player, keys = {};
// Playing together: the host's game runs the world. The guest's game shows it and sends back what the guest does.
const net = { on: false, host: false, guest: false, out: [], ids: 0, full: true, link: null, frozen: false };
const COMPANY = [null, 'First company', 'Second company', 'Third company', 'Fourth company'], newOrds = () => [null, 1, 2, 3, 4].map(k => k && { o: 'follow', at: null, lead: 0, form: 'line' });
G.ords = newOrds(); const homeOrd = { o: 'guard', at: null, lead: 0, form: 'line' }, stays = u => !!G.trip && !u.trip && !AB.away(u.x), ordOf = u => VS.on && u.team ? VS.ords[u.grp || 1] : stays(u) ? homeOrd : G.ords[u.grp || 1], upOf = t => VS.up(t) || G.up, vetOf = u => VS.vet(u.team) || G.vet, base0 = q => VS.on ? VS.base(q) : G.trip && q !== homeOrd ? G.trip.base : G.hall, chosen = (n = G.sel) => n ? [n] : [1, 2, 3, 4];
for (const [k, f] of [['order', 'o'], ['form', 'form'], ['orderAt', 'at'], ['lead', 'lead']]) Object.defineProperty(G, k, { get: () => G.ords[G.sel || 1][f], set: v => { for (const n of chosen()) G.ords[n][f] = v; } });
const A = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, hp: 100, max: 100, st: 100, team: 0, isPlayer: true, slot: 1, swing: 0, draw: 0, block: false, blockAt: 0, hurtT: 9, combo: 0, tool: 0, play: false, here: false };
const up = h => h.hp > 0 && (h !== P || !G.down), heroes = () => net.host && net.on && A.here ? [P, A] : [P], lead = q => q.lead && net.host && net.on && A.here ? A : P;
const send = (...m) => { if (net.on) net.link.send(m); }, r2 = v => Math.round(v * 100) / 100;
const emit = (...e) => { if (net.on && net.host && net.out.length < 260) net.out.push(e); };
const say = t => { if (net.guest) return; note(t); emit('n', t); }, tell = (h, t) => { if (h === P) note(t); else emit('n', t); };
const snd = (n, at = 0, add = 0) => { if (net.guest) return; const o = typeof at === 'object'; sfx(n, o ? dist(at, P) + add : at); emit('s', n, o ? r2(at.x) : at, o ? r2(at.z) : null, add); };
const mark = h => { if (h === P) hitmark(); else emit('h'); }, dirOf = h => new THREE.Vector3(-Math.sin(h.yaw) * Math.cos(h.pitch), Math.sin(h.pitch), -Math.cos(h.yaw) * Math.cos(h.pitch));
const ground = (x, z) => { if (AB.away(x)) return Math.max(heightAt(x, z), deckAt(x, z)); const d = G.dawn ? 99 : Math.hypot(x - 122, z + 34); return Math.max(heightAt(x, z), d < 7 ? heightAt(122, -34) + (d < 5.8 ? 0.8 : 0.45) : -9, pierAt(x, z)); };
const pierAt = (x, z) => { for (const b of G.piers) { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c, [w, l] = B[b.kind].pier; if (Math.abs(lx) < w && lz > -0.4 && lz < l) return b.y + 0.8; } return -9; };

// ---------- Particles ----------
class Sparks {
  constructor(n, add) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.v = Array.from({ length: n }, () => ({ l: 0 }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 aC;attribute float aS;varying vec4 c;uniform float h;void main(){c=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(aS*h/max(.3,-m.z),400.);}',
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.1,d));}' })); this.m.frustumCulled = false; scene.add(this.m);
  }
  add(x, y, z, o) { const k = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], k * 3); this.v[k] = { vx: 0, vy: 0, vz: 0, g: 0, l: 1, m: o.l || 1, s: 0.2, e: 1, r: 1, gr: 1, b: 1, a: 1, ...o }; }
  tick(dt) { for (let k = 0; k < this.n; k++) { const v = this.v[k]; if (v.l <= 0) { this.c[k * 4 + 3] = 0; continue; } v.l -= dt; v.vy -= v.g * dt; this.p[k * 3] += v.vx * dt; this.p[k * 3 + 1] += v.vy * dt; this.p[k * 3 + 2] += v.vz * dt; const t = 1 - v.l / v.m; this.s[k] = lerp(v.s, v.s * v.e, t); this.c.set([v.r, v.gr, v.b, v.a * Math.min(1, t * 8) * (1 - t)], k * 4); } for (const a in this.m.geometry.attributes) this.m.geometry.attributes[a].needsUpdate = true; }
}
const flames = new Sparks(420, true), dust = new Sparks(520, false);
const puff = (x, y, z, n, r, g, b, sp = 2, s = 0.14, grav = 6) => { if (net.on && net.host) emit('p', r2(x), r2(y), r2(z), n, r, g, b, sp, s, grav); if (!gore && r > 0.4 && g < 0.06 && b < 0.06) { n = Math.min(n, 5); r = 0.5; g = 0.45; b = 0.38; } for (let i = 0; i < n; i++) dust.add(x, y, z, { vx: rand(-sp, sp), vy: rand(0.2, sp * 1.2), vz: rand(-sp, sp), g: grav, l: rand(0.3, 0.8), s, r, gr: g, b, a: 0.95 }); };
// ---------- Blood. Each player has their own switch, under Pause ----------
let gore = true; try { gore = localStorage.getItem('hearthfall.gore') !== '0'; } catch { }
const pools = [], heads = [], POOLS = 46, poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat = [0, 1, 2].map(k => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = W.rng(71 + k); g.fillStyle = '#4a0505'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = 34 + Math.sin(a * 3 + k) * 6 + Math.sin(a * 7 + k * 2) * 4; g.lineTo(64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } g.fill(); for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = 36 + R() * 25; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0.8 + R() * 2.8, 0, 7); g.fill(); }
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: x, transparent: true, depthWrite: false, roughness: 0.28, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
});
function pool(x, z, s) {
  if (!gore || (AB.away(x) && heightAt(x, z) < 0)) return; const q = pools.length < POOLS ? { m: new THREE.Mesh(poolGeo, null) } : pools.shift(); if (!q.m.parent) scene.add(q.m); q.m.material = poolMat[(Math.random() * 3) | 0]; q.m.receiveShadow = true; const y = ground(x, z), n = new THREE.Vector3(heightAt(x - 0.5, z) - heightAt(x + 0.5, z), 1, heightAt(x, z - 0.5) - heightAt(x, z + 0.5)).normalize();
  q.m.position.set(x, y + 0.05, z); q.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(6.283))); q.s = s; q.t = 0; q.m.visible = true; pools.push(q);
}
/** The part of a dressed body that hangs on the head joint, cut out once for each look. */
const headCache = new Map();
function headOf(m) {
  let sk = null; m.hi.traverse?.(o => { if (o.isSkinnedMesh && !sk && o.skeleton.bones.includes(m.head)) sk = o; }); if (!sk) return null; const g = sk.geometry; if (headCache.has(g)) return headCache.get(g); const bi = sk.skeleton.bones.indexOf(m.head), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, n = ix ? ix.count : si.count, at = k => ix ? ix.getX(k) : k, on = v => { let w = 0; for (let c = 0; c < 4; c++) if (si.getComponent(v, c) === bi) w += sw.getComponent(v, c); return w > 0.5; };
  const keep = []; for (let k = 0; k < n; k += 3) { const a = at(k), b = at(k + 1), c = at(k + 2); if (on(a) && on(b) && on(c)) keep.push(a, b, c); } if (!keep.length) { headCache.set(g, null); return null; }
  const out = new THREE.BufferGeometry(); for (const name in g.attributes) { if (name.startsWith('skin')) continue; const q = g.attributes[name], arr = new q.array.constructor(keep.length * q.itemSize); keep.forEach((v, i) => { for (let c = 0; c < q.itemSize; c++) arr[i * q.itemSize + c] = q.array[v * q.itemSize + c]; }); out.setAttribute(name, new THREE.BufferAttribute(arr, q.itemSize, q.normalized)); }
  out.applyMatrix4(sk.bindMatrix).applyMatrix4(sk.skeleton.boneInverses[bi]); out.computeBoundingSphere(); const r = { g: out, mat: sk.material, mid: out.boundingSphere.center.y }; headCache.set(g, r); return r;
}
/** A head comes off: the joint shrinks away on the body, and a real head falls. */
function behead(u) {
  const m = u.m; if (!gore || !m.head || !m.hi || u.cutDone) return; u.cutDone = 1; const H = headOf(m); if (!H) return; m.hi.visible = true; m.lo.visible = false; m.root.updateWorldMatrix(true, true); const mesh = new THREE.Mesh(H.g, H.mat), h = new THREE.Group(); mesh.position.y = -H.mid; mesh.castShadow = true; h.add(mesh); m.head.getWorldQuaternion(h.quaternion); m.head.getWorldScale(h.scale); h.position.copy(m.head.localToWorld(new THREE.Vector3(0, H.mid, 0))); h.name = 'head-off'; m.head.scale.setScalar(0.001); scene.add(h);
  heads.push({ h, t: 0, vx: rand(1.1, 1.8) * (Math.random() < 0.5 ? -1 : 1), vy: 2.6, vz: rand(-0.5, 0.5), r: rand(5, 9) }); for (let i = 0; i < 34; i++) dust.add(h.position.x, h.position.y - 0.12, h.position.z, { vx: rand(-0.9, 0.9), vy: rand(1.4, 3.8), vz: rand(-0.9, 0.9), g: 8, l: rand(0.5, 1), s: rand(0.05, 0.12), r: 0.42, gr: 0.02, b: 0.02, a: 1 });
}
function goreTick(dt) {
  for (const u of G.units) if (u.dead && !u.mach && !u.bled) { u.bled = 1; if (u.dead < 1 && !u.aboard) pool(u.x, u.z - (u.cut ? 1.35 : 0.95), u.cut ? 2.4 : rand(1.5, 2.2)); if (u.cut) behead(u); }
  for (let i = pools.length; i--;) { const q = pools[i]; q.t += dt; const k = q.s * (0.25 + 0.75 * smooth(0, 3.5, q.t)) * (1 - smooth(70, 80, q.t)); q.m.scale.setScalar(Math.max(0.01, k)); if (q.t > 80 || !gore) { scene.remove(q.m); pools.splice(i, 1); } }
  for (let i = heads.length; i--;) { const q = heads[i], h = q.h; q.t += dt; q.vy -= 9.8 * dt; h.position.x += q.vx * dt; h.position.y += q.vy * dt; h.position.z += q.vz * dt; const y = ground(h.position.x, h.position.z) + 0.13; if (h.position.y < y) { h.position.y = y; if (q.vy < -1.5) pool(h.position.x, h.position.z, 0.6); q.vy *= -0.25; q.vx *= 0.6; q.vz *= 0.6; q.r *= 0.55; } h.rotateX(q.r * dt); if (q.t > 25) { scene.remove(h); heads.splice(i, 1); } }
}
function firesTick(dt) {
  for (const f of G.fires) { const d = Math.hypot(f.x - cam.position.x, f.z - cam.position.z); if (d > 110) continue; f.a = (f.a || 0) + dt * (d < 45 ? 26 : 12); while (f.a > 1) { f.a--; const s = f.s;
    if (f.smoke) { if (Math.random() < 0.12) dust.add(f.x, f.y, f.z, { vx: rand(0.2, 0.6), vy: rand(0.7, 1.2), vz: rand(-0.2, 0.2), l: rand(3, 5), s: 0.5, e: 4, r: 0.55, gr: 0.55, b: 0.57, a: 0.3 }); continue; }
    flames.add(f.x + rand(-0.3, 0.3) * s, f.y + rand(0, 0.2) * s, f.z + rand(-0.3, 0.3) * s, { vx: rand(-0.2, 0.2), vy: rand(1, 2.2) * Math.sqrt(s), vz: rand(-0.2, 0.2), l: rand(0.35, 0.8), s: 0.75 * s, e: 0.25, r: 1, gr: rand(0.3, 0.55), b: 0.08, a: 0.5 });
    if (Math.random() < 0.08) flames.add(f.x, f.y + s, f.z, { vx: rand(-0.6, 0.8), vy: rand(1.5, 3), vz: rand(-0.6, 0.6), l: rand(1, 2), s: 0.06, r: 1, gr: 0.6, b: 0.2 });
    if (Math.random() < 0.05) dust.add(f.x, f.y + 1.5 * s, f.z, { vx: rand(0.2, 0.6), vy: rand(1, 1.8), l: rand(2, 4), s: 0.6 * s, e: 4, r: 0.2, gr: 0.19, b: 0.2, a: 0.28 }); } }
}

// ---------- Fixed places ----------
const fixed = new THREE.Group(); scene.add(fixed); const solid = [];
function prop(name, x, z, rot = 0, box) { const m = model(name); m.position.set(x, heightAt(x, z) - 0.05, z); m.rotation.y = rot; fixed.add(m); if (box) solid.push({ x, z, rot, hx: box[0], hz: box[1] }); return m; }
prop('hearth', 0, 9, 0, [1.1, 1.1]).userData.hearth = 1; prop('shrine', 122, -34, 0, [1.3, 0.8]); prop('pyre', 0, -160, 0, [6, 8]);
for (const [x, z, r] of [[-116, -78, 0.8], [-101, -80, -0.6], [-117, -65, 1.9], [-13, -140, 1.2], [14, -141, -1.2], [-17, -152, 1.5], [17, -153, -1.5], [11, -132, -0.6]]) prop('tent', x, z, r, [1.6, 1.6]);
prop('fire', -106, -65); prop('fire', -8, -133); prop('fire', 8, -147);
const WALLS = []; for (let i = 1; i < 38; i++) { const a = i / 38 * Math.PI * 2, m = prop('ashwall', Math.sin(a) * 30, -150 + Math.cos(a) * 30, a, [2.6, 0.5]); WALLS.push({ m, s: solid[solid.length - 1], hp: 150 }); }
const baseFires = [{ x: 0, z: 9, s: 1.3 }, { x: -106, z: -65, s: 1 }, { x: -8, z: -133, s: 1 }, { x: 8, z: -147, s: 1 }, { x: -3.8, z: -159.5, s: 1, up: 2.4 }, { x: 3.8, z: -159.5, s: 1, up: 2.4 }, { x: 0, z: -169, s: 3.4, up: 14.6 }].map(f => ({ ...f, y: heightAt(f.x, f.z) + 0.25 + (f.up || 0) }));
hearthLight.position.set(0, heightAt(0, 9) + 1.7, 9); pyreLight.position.set(0, heightAt(0, -150) + 5, -150);

// ---------- Buildings ----------
const canPay = c => RES.every(r => (c[r] || 0) <= (G.res[r] || 0)), pay = c => RES.forEach(r => { if (c[r]) G.res[r] -= c[r]; });
const costText = c => RES.filter(r => c[r]).map(r => `${c[r]} ${r}`).join(', ');
const done = b => b.prog >= 1;
G.count = k => G.builds.filter(b => b.kind === k && done(b) && (!b.team || B[k].foe)).length; G.first = k => G.builds.find(b => b.kind === k && done(b) && (!b.team || B[k].foe)); G.sites = () => G.builds.filter(b => !done(b) && !b.team);
const best = (k, f) => LV[k][G.builds.reduce((m, b) => b.kind === k && !b.team && done(b) ? Math.max(m, b.lvl) : m, 1)][f];
const popCap = () => G.builds.reduce((n, b) => n + (b.team || !done(b) ? 0 : b.kind === 'house' || b.kind === 'tent' || b.kind === 'hall' || b.kind === 'capital' ? lvOf(b).room : b.kind === 'keep' ? 10 : 0), 0), pop = () => G.units.filter(u => (u.kind === 'villager' || U[u.kind].troop) && !u.ally && !u.dead).length + G.builds.reduce((n, b) => n + b.queue.length, 0);
const wally = b => b.kind === 'wall' || b.kind === 'gate';
/** The two ends of a wall or gate. */
const ends = b => { const c = Math.cos(b.rot), n = Math.sin(b.rot); return [-1, 1].map(k => ({ b, x: b.x + c * b.hx * k, z: b.z - n * b.hx * k })); };
const costOf = (kind, len) => kind === 'wall' && len ? { wood: Math.max(2, Math.round(8 * len / 4.2)) } : B[kind].cost;
function addBuilding(kind, x, z, rot = 0, prog = 1, hp, lvl = 1, len = 0, open = 0, team) {
  const d = B[kind], v = LV[kind]?.[lvl], b = { kind, x, z, rot, prog, lvl, len: len || d.w, open: !!open, sw: open ? 1 : 0, hp: hp ?? v?.hp ?? d.hp, max: v?.hp ?? d.hp, team: team ?? (d.foe ? 1 : 0), queue: [], id: ++net.ids, isBuild: true, cd: 0, hx: (len || d.w) / 2, hz: v?.hz ?? d.d / 2 };
  const e = wally(b) ? ends(b).map(q => heightAt(q.x, q.z)) : null;
  b.y = e ? (e[0] + e[1]) / 2 : d.water ? 0.25 : kind === 'hall' ? heightAt(x, z) - 0.05 : [[-1, -1], [1, 1], [-1, 1], [1, -1]].reduce((s, [i, j]) => Math.min(s, heightAt(x + i * d.w * 0.35, z + j * d.d * 0.35)), 99) - 0.02; if (e) b.tilt = (e[1] - e[0]) / b.len;
  if (prog < 1) { b.scaf = model('scaffold'); b.scaf.position.set(x, b.y, z); b.scaf.rotation.y = rot; b.scaf.scale.set(b.len + 0.6, d.h * 0.42, d.d + 0.6); scene.add(b.scaf); }
  const o = d.off || 0; b.obst = { x: x + Math.sin(rot) * o, z: z + Math.cos(rot) * o, rot, hx: b.hx, hz: b.hz, b, off: d.flat, gate: d.gate }; G.obst.push(b.obst); G.builds.push(b); if (d.pier) G.piers.push(b); dress(b); setProg(b, prog); if (kind === 'hall') G.hall = b; G.dirty = true; return b;
}
const RIVAL = 0xc02a22;
/** Gives a building the shape that belongs to its grade. */
function dress(b) {
  if (b.grp) scene.remove(b.grp); const L = b.lvl || 1;
  if (b.kind === 'wall') b.grp = wallShape(b.len, L); else if (b.kind === 'gate') { const g = b.grp = new THREE.Group(); g.add(model('gate' + L)); b.leaves = [-1, 1].map(k => { const m = model('leaf' + L); m.position.x = k * 1.585; m.scale.x = -k * 1.02; m.position.z = k * 0.015; g.add(m); return m; }); swing(b); }
  else if (b.kind === 'hall') { b.grp = new THREE.Group(); b.grp.add(G.dawn ? model('cave' + G.dawn.n) : model('hall', G.age)); if (L > 1 && !G.dawn) b.grp.add(model('hallx' + L)); } else if (b.kind === 'totem') { const g = b.grp = new THREE.Group(), k = 0.85 + L * 0.2, m = model('totem'); m.scale.setScalar(k); g.add(m); DAWN.TRIBES.forEach((t, i) => { if (['friend', 'beaten'].includes(G.dawn?.tribes[i])) { const q = model('mask' + t.mask); q.position.set(0, (1.7 + i * 1.15) * k, 0.24 * k); q.scale.setScalar(k * 1.5); g.add(q); } }); } else { const k = { menhir: 'stones' }[b.kind] || B[b.kind].shape || b.kind; b.grp = model(L > 1 ? k + L : k); } if (b.team && G.trip && AB.away(b.x)) foreign(b.grp); else if (b.team && VS.on) recolour(b.grp, RIVAL); scene.add(b.grp); seat(b);
}
/** Another country's buildings fly its own colour, and desert towns are built of warmer stone. */
const foreign = g => { const l = AB.landOf(G.trip.land); return recolour(g, l.col, l.biome === 'desert' ? 1 : 0); };
function wallShape(len, L) { const n = clamp(Math.round(len / 1.05), 1, 6), m = model(`wall${L}_${n}`), g = new THREE.Group(); m.scale.x = (len + 0.04) / (n * 1.05); g.add(m); return g; }
const swing = b => b.leaves?.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * 1.72 * smooth(0, 1, b.sw); });
const ax = new THREE.Vector3(), ay = new THREE.Vector3(0, 1, 0), az = new THREE.Vector3();
/** Walls lean with the ground so both ends stay on it. */
function lay(g, x, y, z, rot, tilt) { const c = Math.cos(rot), n = Math.sin(rot); g.matrixAutoUpdate = false; g.matrix.makeBasis(ax.set(c, tilt, -n), ay, az.set(n, 0, c)).setPosition(x, y, z); g.matrixWorldNeedsUpdate = true; }
function seat(b) { const y = b.y - (B[b.kind].h + (wally(b) ? 1 : 0)) * (1 - b.prog) * 0.96; if (b.kind === 'wall') lay(b.grp, b.x, y, b.z, b.rot, b.tilt); else { b.grp.position.set(b.x, y, b.z); b.grp.rotation.y = b.rot; } }
function setProg(b, p) {
  const was = b.prog; b.prog = Math.min(1, p); seat(b); if ((was < 0.15) !== (b.prog < 0.15) || (was < 1 && b.prog >= 1)) G.dirty = true;
  if (b.prog >= 1) { if (b.scaf) { scene.remove(b.scaf); b.scaf = null; } if (['house', 'hall', 'smithy', 'barracks', 'foundry'].includes(b.kind) && !b.smoke) { const [ox, oz, oy] = { house: [1.5, -0.8, 5.9], hall: [3, -1.3, 7.5], smithy: [-1.4, -0.5, 5.5], barracks: [0, 0, 6], foundry: [-2.2, -2.1, 9.6] }[b.kind], c = Math.cos(b.rot), s = Math.sin(b.rot); b.smoke = { x: b.x + ox * c + oz * s, z: b.z - ox * s + oz * c, y: b.y + oy, s: 1, smoke: 1 }; G.fires.push(b.smoke); }
    if (was < 1) { snd('done'); if (!wally(b) || !b.steward) say(`${B[b.kind].name} finished`); b.hp = b.max; } }
}
function setLvl(b, n) { b.lvl = n; const v = LV[b.kind][n], k = b.hp / b.max; b.max = v.hp; b.hp = v.hp * k; if (v.hz) b.hz = b.obst.hz = v.hz; dress(b); G.dirty = true; }
function removeBuilding(b, fx) { scene.remove(b.grp); if (b.scaf) scene.remove(b.scaf); G.obst = G.obst.filter(o => o.b !== b); G.builds = G.builds.filter(o => o !== b); G.piers = G.piers.filter(o => o !== b); G.fires = G.fires.filter(f => f !== b.smoke); G.dirty = true; if (fx) { snd('crash', b); for (let i = 0; i < 40; i++) puff(b.x + rand(-b.hx, b.hx), b.y + rand(3), b.z + rand(-b.hz, b.hz), 1, 0.4, 0.33, 0.27, 3, 0.7); } }
/** Closes every small gap: a post where walls meet, and a short piece of wall where they do not quite. */
function mend() {
  for (const m of [...G.fill.map(f => f.m), ...G.posts]) scene.remove(m); G.fill = []; G.posts = []; G.obst = G.obst.filter(o => !o.fill); const W0 = G.builds.filter(b => wally(b) && done(b)), E = W0.flatMap(ends), made = new Set(), spots = [];
  for (const e of E) {
    let best = null, bd = 3, met = false; for (const q of E) if (q.b !== e.b && q.b.team === e.b.team) { const d = dist(e, q); if (d < 0.3) met = true; else if (d < bd) { bd = d; best = q; } }
    if (!met && e.b.kind) for (const b of G.builds) { if (b === e.b || b.team !== e.b.team || !done(b) || B[b.kind].flat) continue; const o = b.obst, c = Math.cos(o.rot), n = Math.sin(o.rot), dx = e.x - o.x, dz = e.z - o.z, lx = clamp(dx * c - dz * n, -o.hx, o.hx), lz = wally(b) ? 0 : clamp(dx * n + dz * c, -o.hz + 0.15, o.hz - 0.15), q = { x: o.x + lx * c + lz * n, z: o.z - lx * n + lz * c, b }, d = dist(e, q); if (d < (wally(b) ? 0.35 : 0.2)) { met = true; break; } if (d < Math.min(bd - 0.2, wally(b) ? 2.8 : 3.6)) { bd = d; best = q; } }
    let s = spots.find(q => dist(q, e) < 0.55); if (!s) spots.push(s = { x: e.x, z: e.z, lvl: 1, gate: false }); s.lvl = Math.max(s.lvl, e.b.lvl); s.gate ||= e.b.kind === 'gate';
    if (met || !best) continue; const x = (e.x + best.x) / 2, z = (e.z + best.z) / 2, key = Math.round(x * 4) + ',' + Math.round(z * 4); if (made.has(key)) continue; made.add(key);
    const L = e.b.lvl, m = wallShape(bd, L), rot = Math.atan2(-(best.z - e.z), best.x - e.x), h0 = heightAt(e.x, e.z), h1 = heightAt(best.x, best.z); lay(m, x, (h0 + h1) / 2, z, rot, (h1 - h0) / bd); if (G.trip && AB.away(x)) foreign(m); scene.add(m); const f = { x, z, rot, hx: bd / 2 + 0.12, hz: LV.wall[L].hz, b: e.b, fill: 1, m }; G.fill.push(f); G.obst.push(f);
  }
  for (const q of spots) if (!q.gate) { const m = model('post' + q.lvl); m.position.set(q.x, heightAt(q.x, q.z), q.z); if (G.trip && AB.away(q.x)) foreign(m); scene.add(m); G.posts.push(m); }
}
// Where people may walk. Rebuilt when a wall, gate or building changes
const navHome = new Paths(-290, -290, 580, 580), navFar = new Paths(AB.FX - 80, -166, 160, 196), navAt = x => AB.away(x) ? navFar : navHome; let calls = 0;
function survey() {
  G.dirty = false; mend(); const R = []; for (const o of solid) if (!o.dead) R.push({ ...o, k: 1 });
  G.bars = []; for (const o of G.obst) { if (o.off || o.b.prog < 0.15) continue; if (!o.gate || o.fill) R.push({ ...o, k: o.fill || wally(o.b) ? 2 : 1 }); else { for (const q of posts(o)) R.push({ ...q, k: 2 }); if (!o.b.open) R.push({ ...o, hx: 1.6, k: 10 + o.b.team }); } if (o.fill || wally(o.b)) { const c = Math.cos(o.rot), n = Math.sin(o.rot), h = o.hx + 0.1; G.bars.push({ o, x: o.x, z: o.z, a: [o.x - c * h, o.z + n * h], b: [o.x + c * h, o.z - n * h] }); } }
  navHome.build(R.filter(q => !AB.away(q.x))); if (G.trip) navFar.build(R.filter(q => AB.away(q.x)));
}
/** Puts anyone back who was shoved through a wall. */
function barred(p, ox, oz, team, hero) { const d = Math.hypot(p.x - ox, p.z - oz); if (d < 1e-4 || d > 4) return; for (const w of G.bars) { if (Math.abs(w.x - p.x) > 5 || Math.abs(w.z - p.z) > 5) continue; if (w.o.gate && !w.o.fill && (hero ? w.o.b.sw > 0.5 : (w.o.b.team === team && !gateHeld(w.o.b)) || w.o.b.open)) continue; if (cross(ox, oz, p.x, p.z, w.a[0], w.a[1], w.b[0], w.b[1])) { p.x = ox; p.z = oz; return true; } } }
/** Pushed back by a wall beside the doorway: step round, one square at a time. */
function unjam(u, dt) { u.jam = (u.jam || 0) + dt; const n = u.nav; if (u.jam < 0.2 || !n || calls > 5) return; calls++; u.jam = 0; const w = navAt(u.x).find(u.x, u.z, n.x, n.z, u.team, 1); if (w) u.nav = { ...n, pts: w, i: 0, raw: 1, t: G.t + 6 }; }
/** Gates stay as you left them. A shut gate opens only for your own people walking through it, then shuts again. */
const gateHeld = b => G.t < (b.held || 0), gateShown = b => b.want ?? b.sw > 0.5;
function passing(b, u) { // on the way through, not just walking by
  if (u.team !== b.team || u.dead || Math.abs(u.x - b.x) > 3.2 || Math.abs(u.z - b.z) > 3.2) return false; if (edge({ ...b.obst, hx: 1.55, hz: 0.35 }, u.x, u.z) < 0.05) return true; if (!u.going) return false; if (u.nav) { const side = (x, z) => Math.sign((x - b.x) * Math.sin(b.rot) + (z - b.z) * Math.cos(b.rot)); if (side(u.x, u.z) === side(u.nav.x, u.nav.z)) return false; } // headed somewhere on this side
  const c = Math.cos(b.rot) * 1.6, n = Math.sin(b.rot) * 1.6, f = u.face ?? u.yaw; return cross(u.x, u.z, u.x + Math.sin(f) * 1.7, u.z + Math.cos(f) * 1.7, b.x - c, b.z + n, b.x + c, b.z - n);
}
function gatesTick(dt) {
  for (const b of G.builds) { if (b.kind !== 'gate' || !done(b)) continue; for (const u of G.units) if (u.team === b.team && Math.abs(u.x - b.x) < 4.5 && Math.abs(u.z - b.z) < 4.5) u.door = G.t; const held = gateHeld(b), want = net.guest && b.far !== undefined ? b.far : b.open || (!held && G.units.some(u => passing(b, u)));
    if (want !== b.want) { b.want = want; sfx('gate', dist(b, P)); } if (b.sw !== (want ? 1 : 0)) { b.sw = clamp(b.sw + (want ? dt * 3.4 : -dt * 2.2), 0, 1); swing(b); if (b.sw === 0) sfx('thud', dist(b, P)); }
    if (!want && b.sw < 0.6) { const o = { ...b.obst, hx: 1.75 }; for (const p of held ? [...G.units.filter(u => !u.dead), P] : [P]) if (Math.abs(p.x - b.x) < 3 && Math.abs(p.z - b.z) < 3) clearWay(o, p); } }
}
/** Steps someone out of closing doors, to the side they are already on. */
function clearWay(o, p) { const c = Math.cos(o.rot), n = Math.sin(o.rot), dx = p.x - o.x, dz = p.z - o.z, lx = dx * c - dz * n; let lz = dx * n + dz * c; const r = o.hz + 0.4; if (Math.abs(lx) > o.hx || Math.abs(lz) >= r) return; lz = (lz < 0 ? -1 : 1) * r; p.x = o.x + lx * c + lz * n; p.z = o.z - lx * n + lz * c; if (p.bx !== undefined) { p.bx = p.x; p.bz = p.z; } }
/** Distance from a point to a building's walls. */
function edge(o, x, z) { const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = x - o.x, dz = z - o.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.hypot(Math.max(0, Math.abs(lx) - o.hx), Math.max(0, Math.abs(lz) - o.hz)); }
function pushOut(o, p, r) {
  const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) + Math.abs(dz) > o.hx + o.hz + r + 3) return false;
  let lx = dx * c - dz * s, lz = dx * s + dz * c; const px = o.hx + r - Math.abs(lx), pz = o.hz + r - Math.abs(lz); if (px <= 0 || pz <= 0) return false;
  if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz; p.x = o.x + lx * c + lz * s; p.z = o.z - lx * s + lz * c; return true;
}
function collide(p, r) {
  let hit = null;
  for (const o of solid) if (!o.dead && pushOut(o, p, r)) hit ||= o;
  for (const o of G.obst) { if (o.off || o.b.prog < 0.15 || (p.ghost && wally(o.b))) continue; if (o.gate && !o.fill && (p.isPlayer ? o.b.sw > 0.55 : (o.b.team === (p.team || 0) && !gateHeld(o.b)) || o.b.open)) { for (const q of posts(o)) if (pushOut(q, p, r)) hit = q; continue; } if (pushOut(o, p, r)) hit = o; }
  if (p.mach) { for (const n of nodes.near(p.x, p.z)) if (n.type === 'tree' && Math.hypot(p.x - n.x, p.z - n.z) < 1.2) { nodes.remove(n, true, Math.sin(p.yaw), Math.cos(p.yaw)); snd('fell', p); } } else for (const n of nodes.near(p.x, p.z)) { const d = Math.hypot(p.x - n.x, p.z - n.z), m = n.r + r * 0.8; if (d < m && d > 0.001) { p.x = n.x + (p.x - n.x) / d * m; p.z = n.z + (p.z - n.z) / d * m; hit ||= n; } }
  if (AB.away(p.x)) { p.x = clamp(p.x, AB.FX - 165, AB.FX + 165); p.z = clamp(p.z, -168, AB.coast(p.x) + 5); } else { p.x = clamp(p.x, -W.BOUND, W.BOUND); p.z = clamp(p.z, -W.BOUND, W.BOUND); } return hit;
}
function posts(o) { const c = Math.cos(o.rot), s = Math.sin(o.rot); return [-1.93, 1.93].map(k => ({ x: o.x + k * c, z: o.z - k * s, rot: o.rot, hx: 0.36, hz: o.hz })); }

// ---------- Units ----------
function addUnit(kind, x, z, o = {}) {
  const d = U[kind], v = o.v ?? (rand(1000) | 0), m = d.machine ? machine(kind) : d.beast ? beast(kind) : person(kind, v), u = { id: ++net.ids, mach: !!d.machine, kind, x, z, v, yaw: rand(6), hp: d.hp, max: d.hp, team: d.foe ? 1 : 0, m, cd: rand(d.cd || 1), swing: 0, ph: rand(6), mv: 0, think: rand(0.4), carry: 0, job: null, ...o };
  if (d.foe && !net.guest) { const k = foes().hp; u.max = Math.round(u.max * k); u.hp = Math.round(u.hp * k); }
  if (d.scale) m.root.scale.setScalar(d.scale); if (VS.on && u.team) redden(m.root); u.y = ground(x, z); m.root.position.set(x, u.y, z); m.root.rotation.y = u.yaw; scene.add(m.root); G.units.push(u); if (kind === 'maren' || kind === 'una') G.maren = u; if (kind === 'aldric') G.aldric = u; return u;
}
const alive = u => u && !u.dead && u.hp > 0;
G.troops = k => G.units.filter(u => alive(u) && !u.team && (k ? u.kind === k : U[u.kind].troop && !u.mach)).length; G.workers = () => G.units.filter(u => u.kind === 'villager' && u.job && alive(u)).length;
const front = (t, from) => Math.cos(t.yaw - Math.atan2(from.x - t.x, from.z - t.z)); // 1 = attacker straight ahead
/** What a player sees and hears when struck. Sent to the friend when it was them. */
function feel(h, k) {
  if (h !== P) return emit('f', k); const spark = (n, ...c) => puff(P.x - Math.sin(P.yaw), P.y + 1.4, P.z - Math.cos(P.yaw), n, ...c, 0.05);
  if (k === 'parry') { P.st = Math.min(100, P.st + 12); sfx('clang'); hitmark(); note('Parried'); spark(16, 1, 0.9, 0.5, 4); }
  else if (k === 'block') { P.st -= 14; sfx('clang'); spark(8, 1, 0.8, 0.4, 3); } else { sfx('hurt'); $('#pain').style.opacity = 0.85; setTimeout(() => $('#pain').style.opacity = 0, 140); }
}
function hurtHero(h, dmg, from, o) {
  if (!(VS.on || (h === P ? G.mode === 'play' : h.play)) || h.hp <= 0) return; const f = from ? Math.cos(h.yaw - Math.atan2(-(from.x - h.x), -(from.z - h.z))) : 0;
  if (h.block && from && !o.arrow && !o.blast && G.t - h.blockAt < (h === P ? 0.26 : 0.38) && f > 0.3) { from.wind = 0; from.cd = from.kind === 'aldric' ? 1.3 : 1.9; from.open = from.kind === 'aldric' ? 0.9 : 1.5; from.jolt = 0.25; if (from.isPlayer) VS.reel(from); feel(h, 'parry'); return; }
  if (from?.isPlayer && o.lead) dmg = Math.min(dmg, 60); dmg *= 1 - 0.15 * (upOf(h.team).mail || 0); if (h.block && f > 0.3 && h.st > 5) { dmg *= from?.kind === 'aldric' || from?.kind === 'brute' ? 0.4 : 0.15; feel(h, 'block'); } else feel(h, 'hurt');
  h.hp -= dmg; h.hurtT = 0; if (h.hp <= 0) { if (VS.on) VS.down(h, from); else if (h === P) fall(); else { h.hp = 0; emit('fall'); note('Your friend has fallen'); } }
}
function hurt(t, dmg, from, sound = 'hit', o = {}) {
  if (net.guest || (VS.on && VS.still())) return; if (G.dawn) { dmg *= stone1.softer(from, t); if (!t.isBuild && !t.isPlayer && t.team) { dmg *= 1 + best('menhir', 'heart') * (G.count('menhir') ? 1 : 0) + (G.dawn.way === 'hunt' ? 0.1 : 0); if (U[t.kind].beast) t.mad = 14; } } if (t.isPlayer) return hurtHero(t, dmg, from, o);
  if (t.hp <= 0 || t.safe || (t.kind === 'warlord' && t.calm)) return; if (t.kind === 'aldric' && !from?.isPlayer) dmg *= 0.25; if (t.kind === 'warlord' && !from?.isPlayer) dmg *= 0.45; if (!t.isBuild && (t.team === 0 || VS.on)) dmg *= 1 - 0.15 * (upOf(t.team).mail || 0);
  if (from?.kind === 'zombie' && !t.isBuild) wilds.bitten(t);
  if (!t.isBuild && from) {
    const f = front(t, from), tr = (!t.team || VS.on) && U[t.kind].troop && !t.mach;
    if (t.mach) { if (o.arrow) dmg *= 0.25; sound = 'chop'; }
    else if (t.kind === 'shield' && f > 0.3 && !(t.open > 0) && !o.blast) { if (o.heavy) { t.open = 1.6; t.jolt = 0.25; sfx('clang'); } else { dmg *= o.lead ? 0.65 : 0.2; sound = 'clang'; } }
    else if (t.kind !== 'aldric' && f < -0.3 && !o.arrow && !o.blast) dmg *= 1.4;
    if (t.open > 0 && from.isPlayer) dmg *= 1.4; dmg *= COUNTER[from.kind]?.[t.kind] || 1;
    if (tr) { const q = ordOf(t); if (q.form === 'wall' && q.o !== 'charge' && f > 0.2 && !bowman(t)) { dmg *= o.lead ? 0.75 : 0.5; if (!o.blast) sound = 'clang'; } if (q.form === 'wedge') dmg *= 1.1; if (q.form === 'loose' && o.arrow) dmg *= 0.6; }
  }
  t.hp -= dmg; snd(t.isBuild ? 'chop' : sound, t);
  if (t.isBuild) { puff(from ? lerp(t.x, from.x, 0.6) : t.x, t.y + 1.4, from ? lerp(t.z, from.z, 0.6) : t.z, 7, 0.45, 0.35, 0.25, 2.4, 0.13); t.alarm = 4; if (t.hp <= 0) razed(t); return; }
  if (t.mach) puff(t.x, t.y + 1.3, t.z, 8, 0.45, 0.33, 0.22, 2.4, 0.11); else puff(t.x, t.y + 1.2, t.z, o.heavy || t.hp <= 0 ? 20 : 11, 0.44, 0.03, 0.03, 2.2, 0.085); if (from && !t.job && !t.mach) t.target = from; t.jolt = 0.18;
  if (t.kind === 'ruler' && t.hp <= t.max * 0.15) { yieldLand(); return; } if (t.kind === 'warlord' && t.hp <= t.max * 0.12 && saga.beaten(t)) { t.hp = Math.max(1, t.max * 0.12); G.burns = []; return; }
  if (t.kind === 'aldric' && t.hp <= t.max * 0.12) { t.hp = t.max * 0.12; t.calm = true; t.target = null; G.flags.yield = true; G.burns = []; for (const u of G.units) if (u.team && u !== t) kill(u); return; }
  if (t.hp <= 0) { if (from && U[from.kind]?.troop) { from.kills = (from.kills || 0) + 1; if (from.kills % 3 === 0 && from.kills < 16) { from.max = Math.round(from.max * 1.05); from.hp = Math.min(from.max, from.hp + 20); say(`A ${U[from.kind].name.toLowerCase()} is now a veteran`); } } kill(t); }
}
function kill(u) { if (wilds.fallen(u)) return; u.hp = 0; u.dead = 0.001; saga.kill(u); if (U[u.kind].beast && u.team) stone1.slain(u); snd(u.mach ? 'crash' : 'die', u);
  if (u.mach) { for (let i = 0; i < 26; i++) puff(u.x + rand(-1, 1), u.y + rand(2.4), u.z + rand(-1.4, 1.4), 1, 0.42, 0.32, 0.24, 3, 0.4); u.dead = 7.6; }
  if (VS.on) return; if (u.kind === 'captain') { let n = 0; for (const e of G.units) if (e.team && e !== u && !e.mach && e.kind !== 'aldric' && alive(e) && dist(e, u) < 20) { e.flee = rand(4, 7); e.target = null; e.wind = 0; n++; } if (n) { say('The captain is down. They’re running'); snd('horn', 20); } } if (u.node) { u.node.claims--; u.node = null; } if (!u.team) say(`${saga.nameOf(u) || U[u.kind].name} lost`); if (u.quest) G.raidDone++; if (!G.dawn) { if (u.team && !u.quest) G.gift({ gold: 4 }, true); if (u.quest) G.gift({ gold: 6 }, true); } }
function razed(b) {
  if (VS.on) return VS.razed(b);
  if (b.kind === 'hall') { gameOver(); return; } removeBuilding(b, true); if (b.kind === 'capital') { say('Their stronghold falls'); return yieldLand(); }
  if (b.kind === 'warbanner') G.flags.banner = true; else if (b.kind === 'ashgate') openGate(); else say(`${nameOf(b)} destroyed`);
}
function openGate() { G.flags.gate = true; const g = G.builds.find(b => b.kind === 'ashgate'); if (g) removeBuilding(g, true); if (!G.openGate) { G.openGate = prop('ashgateOpen', 0, -120); } }
function shoot(from, tx, ty, tz, team, dmg, y0, spd = 30) {
  const dx = tx - from.x, dz = tz - from.z, d = Math.hypot(dx, dz) || 1, t = d / spd, e = d * 0.025; arrow(from.x, y0, from.z, dx / t + rand(-e, e), (ty - y0) / t + 0.5 * 12 * t, dz / t + rand(-e, e), team, dmg, from); snd('bow', from);
}
const ballGeo = new THREE.IcosahedronGeometry(1, 1), rockMat = new THREE.MeshStandardMaterial({ color: 0x77736c, flatShading: true }), ironMat = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5, metalness: 0.6 }), leadGeo = new THREE.BoxGeometry(0.02, 0.02, 0.9), leadMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.55 }), potMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, emissive: 0xff6a1a, emissiveIntensity: 1.6 });
/** Smoke and a flash at the end of a barrel. The host's smoke is sent to the friend. */
function muzzle(x, y, z, dx, dz, big) { const n = Math.hypot(dx, dz) || 1, k = big ? 3 : 1; dx /= n; dz /= n; for (let i = 0; i < (big ? 7 : 4); i++) puff(x + dx * i * 0.22 * (big ? 1.6 : 1), y, z + dz * i * 0.22 * (big ? 1.6 : 1), k + 1, 0.72, 0.71, 0.68, big ? 1.5 : 0.7, big ? 0.55 : 0.36, -0.6); puff(x, y, z, big ? 10 : 6, 1, 0.75, 0.3, big ? 3 : 2, 0.035, 1); }
const LEAD = 95;
function fire(from, tx, ty, tz, team, dmg, y0, off = 0.03) { // one lead ball, nearly flat, that needs a steady hand far off
  const dx = tx - from.x, dz = tz - from.z, d = Math.hypot(dx, dz) || 1, t = d / LEAD, e = LEAD * off; const x = from.x + dx / d * 1.1, z = from.z + dz / d * 1.1;
  arrow(x, y0, z, dx / t + rand(-e, e), (ty - y0) / t + 6 * t + rand(-e, e) * 0.4, dz / t + rand(-e, e), team, dmg, from, 1); muzzle(x, y0, z, dx, dz); snd('musket', from);
}
function lob(u, t, dmg) { // stones and fire pots: an arc that bursts where it lands
  const q = u.spd ? { ...U[u.kind].blast, spd: u.spd } : U[u.kind].blast, far = q.gun && t.going ? dist(u, t) / q.spd * t.going : 0, turn = t.face ?? t.yaw, tx = t.x + rand(-1.1, 1.1) + (far && Math.sin(turn) * far), tz = t.z + rand(-1.1, 1.1) + (far && Math.cos(turn) * far), y0 = u.y + (q.gun ? 1.15 : u.mach ? 3.4 : 1.9), d = Math.hypot(tx - u.x, tz - u.z), T = Math.max(0.5, d / q.spd), m = new THREE.Mesh(ballGeo, q.fire ? potMat : q.gun ? ironMat : rockMat);
  m.scale.setScalar(q.fire ? 0.14 : q.gun ? 0.16 : 0.34); m.position.set(u.x, y0, u.z); scene.add(m); G.shots.push({ m, v: new THREE.Vector3((tx - u.x) / T, ((t.isBuild ? t.y + 1.6 : t.y + 0.3) - y0) / T + 6 * T, (tz - u.z) / T), team: u.team, dmg, from: u.src || u, t: 0, blast: q }); { const v = G.shots[G.shots.length - 1].v; emit('l', r2(u.x), r2(y0), r2(u.z), r2(v.x), r2(v.y), r2(v.z), u.team, u.kind); } if (q.gun) muzzle(u.x + (tx - u.x) / d * 1.9, y0, u.z + (tz - u.z) / d * 1.9, tx - u.x, tz - u.z, 1); snd(q.gun ? 'cannon' : u.mach ? 'chop' : 'swing', u);
}
function burst(s) {
  const p = s.m.position, q = s.blast, x = p.x, z = p.z; s.end = 1; snd(q.fire ? 'hit' : 'crash', { x, z }); for (let i = 0; i < (q.fire ? 10 : 26); i++) puff(x + rand(-1, 1), p.y + 0.3, z + rand(-1, 1), 1, 0.4, 0.35, 0.29, 5, 0.35);
  if (G.trip) { if (p.y < 0.6) { snd('splash', { x, z }); for (let i = 0; i < 3; i++) puff(x + rand(-0.6, 0.6), 0.2, z + rand(-0.6, 0.6), 9, 0.85, 0.93, 0.98, 6, 0.4); } for (const b of [...G.trip.boats]) if (b.team !== s.team && !b.sink && inHull(b, x, z, 1.6)) { hurtBoat(b, s.dmg, s.from); if (!G.trip) return; } }
  if (q.fire) G.burns.push({ x, z, y: ground(x, z) + 0.1, t: 6, team: s.team, n: 0 });
  for (const u of [...G.units]) if (u.team !== s.team && alive(u) && !u.calm && U[u.kind].hp < 1e8) { const d = Math.hypot(u.x - x, u.z - z); if (d < q.r) { hurt(u, s.dmg * (1 - d / q.r * 0.6), s.from, 'hit', { blast: 1 }); u.jolt = 0.25; } }
  if (s.team || VS.on) for (const h of heroes()) if (h.team !== s.team) { const d = Math.hypot(h.x - x, h.z - z); if (d < q.r) hurt(h, s.dmg * 0.7 * (1 - d / q.r * 0.6), s.from, 'hit', { blast: 1 }); }
  for (const b of [...G.builds]) if (b.team !== s.team && edge(b.obst, x, z) < q.r * 0.6) hurt(b, s.dmg * q.bm, s.from);
  if (!s.team && !net.guest) for (const w of WALLS) if (!w.s.dead && edge(w.s, x, z) < q.r * 0.6) { w.hp -= s.dmg * q.bm; if (w.hp <= 0) breach(w); }
}
function breach(w) { w.s.dead = true; w.m.visible = false; w.m.userData.hidden = false; snd('crash', w.s); say('The citadel wall is breached'); for (let i = 0; i < 40; i++) puff(w.s.x + rand(-2, 2), w.m.position.y + rand(4), w.s.z + rand(-2, 2), 1, 0.3, 0.26, 0.23, 4, 0.6); }
function burnsTick(dt) { for (const f of G.burns) { f.t -= dt; f.n -= dt; for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) flames.add(f.x + rand(-1.5, 1.5), f.y, f.z + rand(-1.5, 1.5), { vy: rand(1, 2.2), l: rand(0.4, 0.8), s: 0.8, e: 0.3, r: 1, gr: rand(0.3, 0.5), b: 0.08, a: 0.5 }); if (f.n <= 0) { f.n = 0.5; for (const u of [...G.units]) if (u.team !== f.team && alive(u) && U[u.kind].hp < 1e8 && dist(u, f) < 2) hurt(u, u.mach ? 8 : 3, null); if (f.team || VS.on) for (const h of heroes()) if (h.team !== f.team && dist(h, f) < 1.9 && h.y < f.y + 0.8) hurt(h, 3.5, null); for (const b of [...G.builds]) if (b.team !== f.team && edge(b.obst, f.x, f.z) < 1.2) hurt(b, 5, null); } } G.burns = G.burns.filter(f => f.t > 0); }
const arrowGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5).rotateX(Math.PI / 2), arrowMat = new THREE.MeshStandardMaterial({ color: 0xb08a5a });
const spearShot = () => { const g = new THREE.Group(), m = new THREE.Mesh(toolGeo('flintspear'), toolGeo('flintspear').attributes.aLay ? SOLID : MAT); m.rotation.y = Math.PI; g.add(m); return g; };
function arrow(x, y, z, vx, vy, vz, team, dmg, from, lead = 0) { const sp = lead === 2 || (G.dawn && !team && from?.isPlayer && G.dawn.n < 2); if (sp) lead = 0; if (from !== A) emit('a', r2(x), r2(y), r2(z), r2(vx), r2(vy), r2(vz), team, sp ? 2 : lead); const m = sp ? spearShot() : new THREE.Mesh(lead ? leadGeo : arrowGeo, lead ? leadMat : arrowMat); m.position.set(x, y, z); scene.add(m); G.shots.push({ m, v: new THREE.Vector3(vx, vy, vz), team, dmg, from, t: 0, lead }); }
function shotsTick(dt) {
  for (const s of G.shots) { s.t += dt; if (s.stuck) { if (s.t > 6) s.end = 1; continue; }
    for (let k = 0, K = s.lead ? 10 : s.blast?.gun ? 5 : 3; k < K && !s.stuck && !s.end; k++) { const h = dt / K, p = s.m.position; s.v.y -= 12 * h; p.addScaledVector(s.v, h); if (s.blast) { const o = s.t < 0.35 ? null : G.obst.find(o => o.b.team !== s.team && !o.off && p.y < o.b.y + B[o.b.kind].h * 0.8 && edge(o, p.x, p.z) < 0.3), w = !s.team && WALLS.some(w => !w.s.dead && p.y < w.m.position.y + 4.4 && edge(w.s, p.x, p.z) < 0.3); if (o || w || p.y < (AB.away(p.x) ? Math.max(ground(p.x, p.z), 0) : ground(p.x, p.z))) burst(s); continue; } s.m.lookAt(p.x + s.v.x, p.y + s.v.y, p.z + s.v.z);
      if (p.y < ground(p.x, p.z)) { if (s.lead) { puff(p.x, p.y + 0.1, p.z, 3, 0.4, 0.33, 0.25, 1.2, 0.1); s.end = 1; break; } s.stuck = 1; s.t = seaAt() ? 5 : 0; break; } if (p.y < -1) { s.end = 1; break; }
      const who = (s.team === 1 || VS.on) && heroes().find(h => h.team !== s.team && h.hp > 0 && Math.hypot(p.x - h.x, p.z - h.z) < 0.5 && p.y > h.y && p.y < h.y + 1.9); if (who) { hurt(who, s.dmg, s.from, 'hit', { arrow: 1, lead: s.lead }); if (VS.on && s.from?.isPlayer) mark(s.from); s.end = 1; break; }
      for (const u of G.units) if (u.team !== s.team && alive(u) && !u.calm && U[u.kind].hp < 1e8 && Math.hypot(p.x - u.x, p.z - u.z) < 0.6 + (U[u.kind].r || 0) * 0.8 && p.y > u.y && p.y < u.y + 2.1 + (U[u.kind].r || 0)) { hurt(u, s.dmg * (p.y > u.y + 1.5 && !u.mach ? 1.6 : 1), s.from, 'hit', { arrow: 1, lead: s.lead }); if (s.from?.isPlayer) mark(s.from); s.end = 1; break; }
      if (s.from?.isPlayer) for (const d of G.deer) if (!d.dead && Math.hypot(p.x - d.x, p.z - d.z) < 0.8 && p.y < d.y + 1.9) { hitDeer(d, s.from); s.end = 1; break; }
      if (!s.end) for (const o of G.obst) if (o.b.team !== s.team && !o.off && p.y < o.b.y + B[o.b.kind].h * 0.7 && edge(o, p.x, p.z) < 0.05) { hurt(o.b, s.dmg * 0.4, s.from); s.end = 1; break; } } }
  G.shots = G.shots.filter(s => { if (s.end) scene.remove(s.m); return !s.end; });
}
/** A small map of the trees and rocks close by, for getting out of a thicket. The big map only knows walls and buildings. */
const navNear = new Paths(0, 0, 44, 44);
function thicket(u, x, z) {
  const big = navAt(u.x), m = navNear; m.x0 = Math.floor(u.x) - 22; m.z0 = Math.floor(u.z) - 22; const R = []; for (const n of nodes.list) if (n.amount > 0 && Math.abs(n.x - u.x) < 23 && Math.abs(n.z - u.z) < 23) R.push({ x: n.x, z: n.z, rot: 0, hx: n.r, hz: n.r, k: 1 }); m.build(R, 0.3);
  for (let j = 0; j < 44; j++) for (let i = 0; i < 44; i++) { const px = m.x0 + i + 0.5, pz = m.z0 + j + 0.5; if (big.has(px, pz)) { const c = big.cell[big.at(px, pz)]; if (c) m.cell[j * 44 + i] = c; } }
  const d = Math.hypot(x - u.x, z - u.z), k = Math.min(1, 17 / d), w = m.find(u.x, u.z, u.x + (x - u.x) * k, u.z + (z - u.z) * k, u.team, 1); return w && w.length > 1 && w.len < 60 ? w : null;
}
function go(u, x, z, dt, stop = 0.4, mult = 1) {
  const nav = navAt(u.x);
  let dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz); if (d <= stop) return true;
  if (d > 1.5 && nav.has(u.x, u.z) && nav.has(x, z)) { // look for a way round, and keep to it
    if (u.nav?.near && u.nav.i >= u.nav.pts.length) u.nav = null; let n = u.nav; if (!n || n.ver !== nav.ver || G.t > n.t || Math.hypot(n.x - x, n.z - z) > 2.5) { if (!n || calls < 3) { n = u.nav = { x, z, ver: nav.ver, t: G.t + rand(0.7, 1.4), pts: null, i: 0 }; if (nav.clear(u.x, u.z, x, z, u.team, stop + 3)) u.ghost = false; else if (!nav.joined(u.x, u.z, x, z, u.team)) u.ghost = !u.team && !AB.away(u.x) && !VS.on; else { calls++; n.t = G.t + rand(2, 3.5); const w = nav.find(u.x, u.z, x, z, u.team); u.ghost = false; if (w && !(u.team && w.len > d * 2.6 + 45)) n.pts = w; } } }
    if (n.pts) { while (n.i < n.pts.length && Math.hypot(n.pts[n.i][0] - u.x, n.pts[n.i][1] - u.z) < (n.raw ? 0.3 : 0.45)) n.i++; if (n.i < n.pts.length - 1 || (n.i < n.pts.length && Math.hypot(n.pts[n.i][0] - x, n.pts[n.i][1] - z) > 3)) { x = n.pts[n.i][0]; z = n.pts[n.i][1]; dx = x - u.x; dz = z - u.z; d = Math.hypot(dx, dz); } }
  } else u.ghost = false;
  let a = Math.atan2(dx, dz); if (u.avoid > 0) { u.avoid -= dt; a += u.side * 1.25; }
  const sp = U[u.kind].speed * mult * (u.y < -0.15 ? 0.55 : 1), ox = u.x, oz = u.z; u.x += Math.sin(a) * sp * dt; u.z += Math.cos(a) * sp * dt; u.face = a; u.mv = sp;
  const hit = collide(u, 0.34); if (hit) { u.hit = hit; if (Math.hypot(u.x - ox, u.z - oz) < sp * dt * 0.55) { u.stuck = (u.stuck || 0) + dt; const n = u.nav; if (u.stuck > 0.15 && hit.type && n && !n.near && calls < 3) { calls++; const w = thicket(u, x, z); if (w) { u.nav = { ...n, pts: w, i: 0, raw: 1, near: 1, t: G.t + 9 }; u.stuck = 0; u.avoid = 0; return false; } } if (u.stuck > 0.25 && n?.pts && (!n.raw || u.stuck > 1) && calls < 3) { calls++; const w = nav.find(u.x, u.z, n.x, n.z, u.team, 1); if (w) { u.nav = { ...n, pts: w, i: 0, raw: 1, t: G.t + 5 }; u.stuck = 0; u.avoid = 0; } } /* caught on a corner: go one step at a time */ if (u.stuck > 0.25 && !(u.avoid > 0)) { u.side = u.stuck > 3 ? -(u.side || 1) : (Math.sin(a) * (hit.z - u.z) - Math.cos(a) * (hit.x - u.x) > 0 ? 1 : -1); u.avoid = 0.9 + rand(0.5); if (u.stuck > 3) u.stuck = 0; } } } else { u.stuck = 0; u.hit = null; } return false;
}
const nearestFoe = (u, r) => { let b = null, bd = r; for (const e of G.units) if (e.team !== u.team && alive(e) && !e.calm && !e.safe && U[e.kind].hp < 1e8) { const d = dist(u, e); if (d < bd) { bd = d; b = e; } } if (u.team === 1 || VS.on) for (const h of heroes()) if (h.team !== u.team && up(h)) { const d = dist(u, h) * 0.85; if (d < bd) { bd = d; b = h; } } return b; };
G.nearFoe = () => nearestFoe({ ...P, team: 0 }, 400);
function fight(u, t, dt) { // returns true when busy with the target
  const d = U[u.kind], gap = t.isBuild ? edge(t.obst, u.x, u.z) + (u.mach ? 0 : 0.6) : dist(u, t) - (t.mach ? 0.7 : U[t.kind]?.r || 0);
  if (gap > d.range * 0.92) { if (u.wind) { u.wind -= dt; if (u.wind <= 0) u.wind = 0; return true; } let gx = t.x, gz = t.z; if (u.team && t.isPlayer && !u.mach && !d.shoot && gap < 11 && foes().wit > 0.5) { const s = [0, 1, -1][u.id % 3] * Math.min(3.4, gap * 0.55), n = Math.max(0.1, Math.hypot(t.x - u.x, t.z - u.z)); gx += -(t.z - u.z) / n * s; gz += (t.x - u.x) / n * s; } // spread out and come from the sides
    go(u, gx, gz, dt, 0.2, u.team && u.kind !== 'brute' ? 1.12 : 1.1); return true; }
  if (u.team && d.shoot && !u.mach && !u.post && t.isPlayer && gap < 6 && !u.wind && foes().wit > 0.5) { const n = Math.max(0.1, dist(u, t)); go(u, u.x + (u.x - t.x) / n * 4, u.z + (u.z - t.z) / n * 4, dt, 0.3, 0.8); if (u.cd > 0) return true; } // bowmen back away
  u.face = Math.atan2(t.x - u.x, t.z - u.z);
  if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) { u.wind = 0; u.swing = 1; u.cd = d.cd * rand(0.85, 1.15) / (u.team && !u.mach ? 1 + 0.25 * foes().wit : 1); const dmg = d.dmg * (u.team && !VS.on ? (t.isBuild ? 1 : foes().dmg) * (u.kind !== 'captain' && G.units.some(c => c.kind === 'captain' && alive(c) && dist(c, u) < 18) ? 1.25 : 1) : (1 + 0.2 * (upOf(u.team).steel || 0)) * might(u, t) * (d.troop && ordOf(u).form === 'wedge' && !u.mach ? 1.25 : 1)); if ((!u.team || VS.on) && vetOf(u)[u.kind] >= 2) u.cd *= u.kind === 'musket' ? (vetOf(u).musket >= 4 ? 0.6 : 0.78) : u.kind === 'cannon' && vetOf(u).cannon >= 4 ? 0.75 : 1; if (d.blast) lob(u, t, dmg); else if (d.gun) fire(u, t.x, t.y + (t.isBuild ? 1.5 : 1.15), t.z, u.team, dmg, u.y + 1.45, u.team && !VS.on ? 0.034 : 0.024); else if (d.shoot) { for (let i = u.kind === 'archer' && vetOf(u).archer >= 4 ? 2 : 1; i--;) shoot(u, t.x, t.isBuild ? t.y + 1.5 : (t.y + 1.2), t.z, u.team, dmg, u.y + 1.5 + i * 0.15); } else { snd('swing', u); if (gap < d.range + 0.35) hurt(t, t.isBuild && u.kind === 'brute' ? dmg * 2 : dmg, u, Math.random() < 0.4 ? 'clang' : 'hit'); } } }
  else if (u.cd <= 0) { u.wind = d.wind * (u.team && !d.shoot ? 1 + Math.random() * 0.7 * foes().wit : 1); if (u.team) u.cd = 0; } return true;
}
const JOBT = { wood: 'axe', stone: 'pick', gold: 'pick', iron: 'pick', build: 'hammer' };
/** Home and the far shore keep to themselves: nobody walks to a building across the sea. */
const here = (u, b) => AB.away(u.x) === AB.away(b.x), heart = u => AB.away(u.x) ? { x: AB.TOWN.x, z: AB.TOWN.z - 9 } : G.hall, abroad = () => G.trip?.phase === 'own', calmTrip = () => abroad() || G.trip?.phase === 'guest';
function villager(u, dt) {
  wilds.fear(u, dt); if (u.think <= 0) { u.think = 0.5; if (!(u.afraid > 6.9)) u.scare = nearestFoe(u, 10) || (u.afraid > 0 && alive(u.scare) ? u.scare : null); }
  if (alive(u.scare)) { const h = heart(u); go(u, h.x + Math.sin(u.v) * 3, h.z + 6 + Math.cos(u.v) * 2, dt, 1.5, u.sick > 0 ? 0.8 : 1.35); return; }
  if (u.sick > 0) { const h = heart(u); if (go(u, h.x + Math.sin(u.v * 2.4) * 4, h.z + 9 + Math.cos(u.v * 2.4) * 3.4, dt, 0.8, 0.45)) u.face = Math.atan2(h.x - u.x, h.z + 9 - u.z); return; }
  const site = !u.job || u.job === 'build' ? G.builds.filter(b => !b.team && here(u, b) && (!done(b) || b.hp < b.max * 0.98)).sort((a, b) => dist(u, a) - dist(u, b))[0] : null;
  if (site) { if (edge(site.obst, u.x, u.z) > 1.1) go(u, site.x, site.z, dt, 0.5); else { u.face = Math.atan2(site.x - u.x, site.z - u.z); work(u, dt, 'hammer', 'build'); if (done(site)) site.hp = Math.min(site.max, site.hp + dt * 9); else setProg(site, site.prog + dt / B[site.kind].time); } return; }
  if (!u.job || u.job === 'build') { u.wt = (u.wt || 0) - dt; if (u.wt <= 0) { u.wt = rand(4, 10); const a = rand(6.28), r = rand(3.5, 8); u.wx = Math.cos(a) * r; u.wz = 10 + Math.sin(a) * r; } AB.away(u.x) ? go(u, AB.TOWN.x + u.wx, AB.TOWN.z + u.wz - 8, dt, 0.6, 0.45) : go(u, u.wx, Math.max(u.wz, 5), dt, 0.6, 0.45); return; }
  if (u.carry >= 10) { let b = null, bd = 1e9; for (const s of G.builds) if (here(u, s) && (s.kind === 'hall' || s.kind === 'capital' || s.kind === 'store' || s.kind === 'rack' || (s.kind === 'fishery' && u.job === 'food')) && done(s) && !s.team) { const d = edge(s.obst, u.x, u.z); if (d < bd) { bd = d; b = s; } } if (bd < 1.3) { G.res[u.job] += Math.round(u.carry * (b.kind === 'store' || b.kind === 'rack' ? lvOf(b).more : 1)); u.carry = 0; } else go(u, b.x, b.z, dt, 0.5); return; }
  if (u.job === 'food') { // farms first, then wild berries
    if (!u.farm || !G.builds.includes(u.farm)) { u.farm = null; const f = G.builds.filter(b => (b.kind === 'farm' || b.kind === 'fishery') && here(u, b) && done(b) && !b.team && G.units.filter(o => o.farm === b && alive(o)).length < lvOf(b).seats).sort((a, b) => dist(u, a) - dist(u, b))[0]; if (f) { u.farm = f; if (u.node) { u.node.claims--; u.node = null; } } }
    if (u.farm?.kind === 'fishery') { const b = u.farm, i = G.units.filter(o => o.farm === b && alive(o)).indexOf(u), lx = i % 2 ? 0.6 : -0.6, lz = 3 + i * 0.95, c = Math.cos(b.rot), n = Math.sin(b.rot), at = k => [b.x + lx * c + k * n, b.z - lx * n + k * c], on = pierAt(u.x, u.z) > -5, [x, z] = on ? at(lz) : at(0.4); if (go(u, x, z, dt, on ? 0.35 : 0.9) && on) { u.face = b.rot + (i % 2 ? 1.4 : -1.4); work(u, dt, null, 'pick'); u.carry += dt * 0.95 * (1 + G.age * 0.15) * lvOf(b).more; if (Math.random() < dt * 0.5) { const f = u.face; puff(u.x + Math.sin(f) * 2.4, 0.05, u.z + Math.cos(f) * 2.4, 5, 0.8, 0.9, 0.95, 1.2, 0.08); } } else if (!on && Math.hypot(x - u.x, z - u.z) < 1.2) { u.x += (at(1.6)[0] - u.x) * Math.min(1, dt * 3); u.z += (at(1.6)[1] - u.z) * Math.min(1, dt * 3); u.mv = 2; } return; }
    if (u.farm) { const a = u.v * 2.4, x = u.farm.x + Math.cos(a) * 2.6, z = u.farm.z + Math.sin(a) * 2.6; if (go(u, x, z, dt, 0.5)) { work(u, dt, null, 'pick'); u.carry += dt * 1.4 * (1 + G.age * 0.15) * lvOf(u.farm).more * (G.dawn ? stone1.winter() ? 0 : 0.6 * (G.dawn.way === 'grow' ? 1.25 : 1) : 1); } return; }
  }
  if (AB.away(u.x)) { u.job = null; u.carry = 0; return; } // no known ore or timber rights over here: they build and farm
  if (!u.node || u.node.amount <= 0 || W.GAIN[u.node.type] !== u.job) { if (u.node) u.node.claims--; u.node = nodes.nearest(JOB_NODE[u.job] || 'bush', u.x, u.z); if (u.node) u.node.claims = (u.node.claims || 0) + 1; else { if (!(G.t < (scoutT.said || 0))) { scoutT.said = G.t + 45; say(`No known ${u.job} left. Go out and search for more`); } u.job = null; return; } }
  const n = u.node; if (go(u, n.x, n.z, dt, n.r + 0.95)) { u.face = Math.atan2(n.x - u.x, n.z - u.z); work(u, dt, JOBT[u.job], u.job === 'wood' ? 'chop' : u.job === 'food' ? 'pick' : 'mine'); u.gt = (u.gt || 0) + dt * 1.6 * (1 + G.age * 0.15); if (u.gt > 1) { u.gt = 0; u.carry += nodes.take(n, 1, n.x - u.x, n.z - u.z); } }
}
function work(u, dt, tool, tune) { u.tool = tool; u.wk = (u.wk || 0) + dt * 5; if (Math.floor(u.wk / 6.28) !== u.wl) { u.wl = Math.floor(u.wk / 6.28); snd(tune, u, 14); } u.working = 0.15; }
/** Drill at the barracks, plus what a soldier has learned by surviving. */
function might(u, t) { const n = vetOf(u)[u.kind] || 0; let k = (1 + 0.12 * n) * (1 + 0.06 * Math.min(5, Math.floor((u.kills || 0) / 3))); if (u.kind === 'spear' && n >= 2 && ['berserker', 'brute', 'captain'].includes(t.kind)) k *= 1.3; if (n >= 2 && t.isBuild) k *= u.kind === 'archer' ? 1.6 : u.kind === 'cannon' ? 1.5 : 1; if (u.kind === 'knight' && n >= 2 && G.t - (u.lunge || 0) > 6) { u.lunge = G.t; k *= 2; } return k; }
const maxHp = k => Math.round(U[k].hp * (1 + 0.15 * (G.vet[k] || 0)));
function slots() { const T = G.units.filter(u => U[u.kind].troop && !u.dead && !stays(u)); for (const n of [1, 2, 3, 4]) { slotsOf(T.filter(u => !u.team && (u.grp || 1) === n), G.ords[n].form); if (VS.on) slotsOf(T.filter(u => u.team && (u.grp || 1) === n), VS.ords[n].form); } if (G.trip) slotsOf(G.units.filter(u => U[u.kind].troop && !u.dead && stays(u)), 'line'); }
function slotsOf(t, f) { // give every soldier a place: melee in front, bows behind, machines last
  if (!t.length) return; const M = t.filter(u => !u.mach && !bowman(u)).sort((a, b) => (a.kind === 'knight') - (b.kind === 'knight')), A = t.filter(u => bowman(u)), S = t.filter(u => u.mach), sp = f === 'wall' ? 0.95 : f === 'loose' ? 3.6 : 1.6; let deep = 0;
  if (f === 'wedge') { let r = 0, c = 0; for (const u of M) { u.sx = (c - r / 2) * 1.7; u.sz = r * 1.5; deep = u.sz + 1.6; if (++c > r) { r++; c = 0; } } }
  const rows = (list, w) => { list.forEach((u, i) => { const r = Math.floor(i / w), n = Math.min(w, list.length - r * w); u.sx = (i % w - (n - 1) / 2) * sp + (f === 'loose' && r % 2 ? 1.6 : 0); u.sz = deep + r * Math.max(1.3, sp); }); if (list.length) deep += Math.ceil(list.length / w) * Math.max(1.3, sp); };
  if (f !== 'wedge') rows(M, f === 'wall' ? 8 : 6); rows(A, 6); S.forEach((u, i) => { u.sx = (i - (S.length - 1) / 2) * 3.6; u.sz = deep + 3; });
}
/** Where a company stands. Companies following the same person walk side by side. */
function postOf(q, n) {
  const C = base0(q); if (q === homeOrd) n = 1;
  if (q.o === 'guard') { const a = [0, 0, Math.PI / 2, -Math.PI / 2, Math.PI][n]; return { x: C.x + Math.sin(a) * 19, z: C.z + Math.cos(a) * 19, yaw: a + Math.PI }; }
  if (q.o === 'patrol') { const a = G.t * 0.055 + n * Math.PI / 2, r = 37; return { x: C.x + Math.cos(a) * r, z: C.z + Math.sin(a) * r, yaw: -a + Math.PI }; }
  if (q.o === 'raid') { if (!(G.t < q.seek)) { q.seek = G.t + 1; const tm = q.rival ? 1 : 0, t = G.units.filter(u => u.team === tm && (u.grp || 1) === n && U[u.kind].troop && !u.dead && !stays(u))[0], m = t && [...G.units.filter(u => u.team !== tm && alive(u) && !u.calm), ...G.builds.filter(b => b.team !== tm && !b.calm)].sort((a, b) => dist(a, t) - dist(b, t))[0]; q.prey = m ? { x: m.x, z: m.z, yaw: t ? Math.atan2(-(m.x - t.x), -(m.z - t.z)) : 0 } : null; if (t && !m) { q.o = 'guard'; if (!VS.on) say(`${COMPANY[n]}: no enemy left in the valley. Going home`); return postOf(q, n); } } return q.prey || q.at || P; }
  return null;
}
function slotAt(u) { const q = ordOf(u), n = u.grp || 1, own = postOf(q, n), f = !own && (q.o === 'follow' || q.o === 'charge' || !q.at), o = own || (f ? lead(q) : q.at), a = o.yaw, side = f ? [0, 0, 11, -11, 0][n] : 0, z = u.sz + (f ? (n === 4 ? 11 : 3) : 0), x = u.sx + side; return { x: o.x + Math.cos(a) * x + Math.sin(a) * z, z: o.z - Math.sin(a) * x + Math.cos(a) * z, face: a + Math.PI }; }
function troop(u, dt) {
  const at = slotAt(u), q = ordOf(u), L = lead(q), home = q.o === 'guard' || q.o === 'patrol', hunt = q.o === 'charge' || q.o === 'raid';
  if (u.mach) {
    if (u.think <= 0) { u.think = 0.6; const near = r => G.builds.filter(b => b.team !== u.team && !b.calm && edge(b.obst, u.x, u.z) < r).sort((a, b) => edge(a.obst, u.x, u.z) - edge(b.obst, u.x, u.z))[0]; const r = U[u.kind].range; if (u.kind === 'ram') u.target = q.o === 'hold' ? near(5) : near(hunt ? 70 : 32); else u.target = near(r * 0.9) || G.units.filter(e => e.team !== u.team && alive(e) && !e.calm && dist(e, u) < r * 0.9 && dist(e, u) > 7).sort((a, b) => dist(a, u) - dist(b, u))[0]; }
    if (u.target && u.target.hp > 0 && (!u.target.isBuild || G.builds.includes(u.target)) && (q.o !== 'follow' || dist(u, L) < 45)) return fight(u, u.target, dt); if (go(u, at.x, at.z, dt, 1, 1.2)) u.face = at.face; return;
  }
  if (u.think <= 0) { u.think = 0.35; const r = hunt ? 70 : home ? 34 : q.o === 'hold' ? 15 : 18; if (!alive(u.target) || dist(u, u.target) > r + 6 || !G.units.includes(u.target)) u.target = null; const f = nearestFoe(u, r); if (f && (!u.target || dist(u, f) < dist(u, u.target) - 2)) u.target = f; if (!u.target) u.target = G.builds.find(b => b.team !== u.team && !b.safe && edge(b.obst, u.x, u.z) < (hunt ? 60 : 12)) || null; }
  if ((AB.away(u.x) || VS.on) && u.target && !u.target.isBuild) { if (u.hit?.b && u.hit.b.team !== u.team && u.stuck > 0.1 && !bowman(u)) u.brk = u.hit.b; if (u.brk) { if (G.builds.includes(u.brk) && edge(u.brk.obst, u.x, u.z) < 6) return fight(u, u.brk, dt); u.brk = null; } }
  if (u.target && u.target.hp > 0 && (!home || dist(u.target, base0(q)) < 62) && (q.o !== 'follow' || dist(u, L) < 30) && (hunt || home || !(q.form === 'wall' || q.o === 'hold') || (bowman(u) ? dist(u, u.target) < U[u.kind].range - 1 : Math.hypot(u.target.x - at.x, u.target.z - at.z) < (q.form === 'wall' ? 3.4 : 6)))) return fight(u, u.target, dt);
  const d = Math.hypot(at.x - u.x, at.z - u.z), pace = q.o === 'patrol' && d < 9 ? 0.75 : d > 7 ? 1.75 : 1.15; if (go(u, at.x, at.z, dt, q.form === 'wall' ? 0.35 : 0.6, pace * (q.form === 'wall' && d < 12 ? 0.8 : 1))) u.face = at.face;
}
function foe(u, dt) {
  if (u.calm) return; if (u.slip) { u.slip.t -= dt; u.x += u.slip.x * dt; u.z += u.slip.z * dt; collide(u, 0.4); if (u.slip.t <= 0) u.slip = null; return; } u.open = Math.max(0, (u.open || 0) - dt); if (u.flee > 0) { u.flee -= dt; go(u, u.x + Math.sin(u.v) * 6, u.z - 20, dt, 0.5, 1.2); return; } if (u.open > 0) return;
  if (u.mach && u.home) { if (u.think <= 0) { u.think = 0.8; const near = [...G.units.filter(e => !e.team && alive(e) && U[e.kind].hp < 1e8), ...heroes()].filter(e => { const d = dist(e, u); return d > 9 && d < 44; }).sort((a, b) => dist(a, u) - dist(b, u)); u.target = near[(Math.random() * Math.min(5, near.length)) | 0] || null; } if (u.target && !(u.target.isPlayer && !up(u.target))) { u.face = Math.atan2(u.target.x - u.x, u.target.z - u.z); if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) { u.wind = 0; u.swing = 1; u.cd = 8; lob(u, u.target, 26); } } else if (u.cd <= 0) u.wind = U[u.kind].wind; } return; }
  if (u.mach) { if (u.hit?.b && !u.hit.b.team) u.brk = u.hit.b; if (!u.brk || !G.builds.includes(u.brk)) { u.brk = null; if ((u.kind === 'ashmangonel' || u.kind === 'natcannon') && u.think <= 0) { u.think = 1; u.near = G.builds.filter(b => !b.team).sort((a, b) => dist(a, u) - dist(b, u))[0]; } } return void fight(u, u.brk || (G.builds.includes(u.near) && u.near) || G.hall, dt); }
  if (u.think <= 0) { u.think = 0.4; const r = u.post ? 27 : u.home ? 19 : 14; const f = nearestFoe(u, r); if (f) u.target = f; else if (u.target && (u.target.isPlayer ? dist(u, u.target) > 26 || !up(u.target) : !alive(u.target) || dist(u, u.target) > 26)) u.target = null; if (u.home && dist(u, u.home) > 40) u.target = null; }
  if (u.post && u.target) { const d = dist(u, u.target); if (d > 9) { if (d < 27) { u.face = Math.atan2(u.target.x - u.x, u.target.z - u.z); if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) { u.wind = 0; u.swing = 1; u.cd = 2.4; shoot(u, u.target.x, u.target.y + 1.2, u.target.z, 1, 5 * foes().dmg, u.y + 5, 32); } } else if (u.cd <= 0) u.wind = 0.6; } return; } }
  if (u.target) { if (u.hit?.b && u.hit.b.team === 0 && u.stuck > 0.1 && !U[u.kind].shoot) return fight(u, u.hit.b, dt); return fight(u, u.target, dt); }
  if (u.home) { if (go(u, u.home.x, u.home.z, dt, 1.2, 0.7) && u.kind !== 'aldric') { u.wt = (u.wt || 0) - dt; if (u.wt < 0) { u.wt = rand(3, 8); u.face = rand(6); } } return; }
  if (u.hit?.b && u.hit.b.team === 0) { u.brk = u.hit.b; } if (u.brk && G.builds.includes(u.brk)) return fight(u, u.brk, dt); u.brk = null; fight(u, G.hall, dt);
}
/** Elbows, knees, head and cloak on the detailed people, following whatever the limbs are doing. */
function joints(u, m, ar, d) {
  const ed = Math.hypot(u.x - cam.position.x, u.z - cam.position.z), e = ed > (m.hi.visible ? 1.12 : 1) * hiR; if (!e) hiN++; m.hi.visible = !e; m.lo.visible = e; const a = u.amp || 0, c = Math.cos(u.ph), aim = d.shoot && !d.throw && (u.wind > 0 || u.swing > 0), busy = u.wind > 0 || u.swing > 0 || u.working > 0;
  m.kneL.rotation.x = 0.06 + a * (0.12 + Math.max(0, -c) * 0.95); m.kneR.rotation.x = 0.06 + a * (0.12 + Math.max(0, c) * 0.95); m.elbR.rotation.x = busy ? -0.25 - clamp(-ar / 2.7, 0, 1) * 0.75 : -0.22 - a * 0.45; m.elbL.rotation.x = u.working > 0 && !u.tool ? -0.7 : -0.2 - a * 0.45;
  if (!aim) m.armR.rotation.z = 0; m.armL.rotation.y = 0; if (aim) { m.elbL.rotation.x = 0; m.armL.rotation.x = -1.55; m.elbR.rotation.x = u.wind > 0 ? -0.9 : -0.3; m.armR.rotation.z = u.wind > 0 ? -0.35 : 0; }
  if (d.gun) { const g = m.wep || m.tool; if (aim) { m.armR.rotation.z = 0.1; m.elbR.rotation.x = -1.9; m.armL.rotation.set(-1.18, -0.42, 0); m.elbL.rotation.x = -0.42; g.rotation.x = -(ar + m.elbR.rotation.x) - 0.04 - u.swing * 0.12; } else g.rotation.x = -0.95; } else if (m.tool && !m.wep && m.tool.rotation.x < 0) m.tool.rotation.x = 0.12;
  if (m.shield === 1) { m.armL.rotation.y = -0.55; if (busy) { m.armL.rotation.x = -0.5; m.elbL.rotation.x = -0.75; } } if (m.shield === 2) { m.armL.rotation.set(-0.12, u.open > 0 ? 0.1 : -1.4, 0); m.elbL.rotation.x = 0; }
  if ((u.kind === 'aldric' || u.kind === 'ruler' || u.kind === 'warlord') && u.calm) { m.legL.rotation.x = -1.5; m.kneL.rotation.x = 1.5; m.legR.rotation.x = 0.05; m.kneR.rotation.x = 1.5; } m.cape.rotation.x = 0.04 + a * 0.32 + Math.sin(G.t * 1.7 + u.v) * 0.025; m.head.rotation.y = a || busy ? 0 : Math.sin(G.t * 0.45 + u.v * 2) * 0.28; m.head.rotation.x = Math.sin(G.t * 0.8 + u.v) * 0.03;
}
let propN = 0;
/** Camps, ruins and palisades lost in the haze are not drawn. A few are checked each frame. */
function hideFar() { const L = fixed.children; for (let i = 0; i < 12 && L.length; i++) { const o = L[propN = (propN + 1) % L.length]; if (o.userData.gone) continue; if (o.userData.hidden === undefined) o.userData.hidden = false; const far = Math.hypot(o.position.x - cam.position.x, o.position.z - cam.position.z) > 215; if (far !== o.userData.hidden && (far ? o.visible : true)) { o.userData.hidden = far; o.visible = !far; } } }
let hiR = ART.touch ? 9 : 15, hiN = 0;
/** Crowds: when many people stand close, only the nearest keep every buckle. */
function crowd() { const top = ART.touch ? 9 : quality < 1 ? 9 : 15, most = quality < 1 ? 8 : 14; hiR = clamp(hiR + (hiN > most ? -0.5 : 0.12), 5, top); hiN = 0; }
function animate(u, dt) {
  const m = u.m, r = m.root;
  if (m.quad) {
    if (u.dead) { u.dead += dt; r.rotation.z = Math.min(1.5, u.dead * 3.4); r.position.y = u.y + 0.1 - Math.max(0, u.dead - 5) * 0.5; return; }
    let q = (u.face ?? u.yaw) - u.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); const big = U[u.kind].r || 0; u.yaw += q * Math.min(1, dt * (big > 1 ? 3 : 8)); u.y = lerp(u.y, ground(u.x, u.z), Math.min(1, dt * 12)); u.ph += dt * (u.mv || 0) * (big > 1 ? 1.1 : big ? 1.9 : 2.6); u.amp = lerp(u.amp || 0, u.mv ? 1 : 0, Math.min(1, dt * 8));
    const s = Math.sin(u.ph) * 0.62 * u.amp, w = u.wind > 0 ? 1 - u.wind / U[u.kind].wind : 0; u.swing = Math.max(0, u.swing - dt * 3); m.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? s : -s; }); if (w || u.swing) for (const i of [0, 1]) m.legs[i].rotation.x = -w * 0.9 + u.swing * 0.5;
    m.body.rotation.x = -w * (big ? 0.2 : 0.12) + u.swing * 0.16; m.body.position.set(0, Math.abs(Math.cos(u.ph)) * 0.04 * u.amp * (1 + big), u.swing * 0.25 * (1 + big)); r.position.set(u.x, u.y, u.z); r.rotation.y = u.yaw; u.jolt = Math.max(0, (u.jolt || 0) - dt); u.going = u.mv; u.mv = 0; return;
  }
  if (u.mach) { if (u.dead) { u.dead += dt; r.visible = false; return; } let q = (u.face ?? u.yaw) - u.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); u.yaw += q * Math.min(1, dt * 2.5); u.y = lerp(u.y, ground(u.x, u.z), Math.min(1, dt * 8)); r.position.set(u.x, u.y, u.z); r.rotation.y = u.yaw; for (const w of m.wheels) w.rotation.x += (u.mv || 0) * dt * 1.9; const k = u.wind > 0 ? 1 - u.wind / U[u.kind].wind : 0; u.swing = Math.max(0, u.swing - dt * (m.ram ? 3 : 0.8)); if (m.ram) m.arm.position.z = 0.1 - k * 0.9 + u.swing * 0.8; else if (m.gun) { m.arm.rotation.x = -0.07; m.arm.position.z = 0.1 - u.swing * u.swing * 0.45; } else m.arm.rotation.x = u.swing > 0 ? lerp(-1.25, 0.25, Math.min(1, u.swing * 1.6)) : -1.25 - k * 0.12; u.going = u.mv; u.mv = 0; return; }
  if (u.dead) { u.dead += dt; r.rotation.x = -Math.min(1.5, u.dead * 4); r.position.y = u.y + 0.12 - Math.max(0, u.dead - 5) * 0.4; return; }
  let da = (u.face ?? u.yaw) - u.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); u.yaw += da * Math.min(1, dt * 10); u.y = lerp(u.y, ground(u.x, u.z), Math.min(1, dt * 14)); u.ph += dt * (u.mv ? u.mv * 2.7 : 0); u.amp = lerp(u.amp || 0, u.mv ? 1 : 0, Math.min(1, dt * 9));
  const s = Math.sin(u.ph) * 0.62 * u.amp, br = Math.sin(G.t * 1.8 + u.v) * 0.03; r.position.set(u.x, u.y + Math.abs(Math.cos(u.ph)) * 0.05 * u.amp, u.z); r.rotation.y = u.yaw; u.jolt = Math.max(0, (u.jolt || 0) - dt); r.rotation.x = -u.jolt * 1.4;
  m.legL.rotation.x = s; m.legR.rotation.x = -s; m.armL.rotation.x = -s * 0.8 + br; let ar = s * 0.8 - br - (m.wep && (m.wepR || m.wep.parent === m.armR) ? 0.25 : 0);
  const d = U[u.kind]; if (d.shoot && !d.throw && (u.wind > 0 || u.swing > 0)) { m.armL.rotation.x = -1.5; ar = -1.5; m.armR.rotation.z = u.wind > 0 ? -0.5 : 0; if (d.gun) { ar = m.rig ? -0.55 : -0.95; m.armL.rotation.x = -1.3; m.armR.rotation.z = 0; } } else if (u.wind > 0) ar = lerp(-2.7, -0.3, clamp(u.wind / d.wind, 0, 1)); else if (u.swing > 0) ar = lerp(-0.5, -2.7, Math.pow(u.swing, 2));
  if (u.kind === 'shield') { m.armL.rotation.x = u.open > 0 ? -0.3 : -1.45; } if (u.open > 0) r.rotation.x = -0.18;
  if ((u.kind === 'aldric' || u.kind === 'ruler' || u.kind === 'warlord') && u.calm) { ar = 0.2; r.position.y -= 0.42; m.legL.rotation.x = -1.4; m.legR.rotation.x = 0.7; }
  u.swing = Math.max(0, u.swing - dt * 4); u.working = (u.working || 0) - dt; if (u.working > 0) { ar = -1.35 + Math.sin(u.wk) * 0.85; if (!u.tool) { ar = -0.9 + Math.sin(u.wk) * 0.25; m.armL.rotation.x = -0.9 - Math.sin(u.wk) * 0.25; } m.body.rotation.x = 0.1; } else m.body.rotation.x = 0;
  if (m.rig) joints(u, m, ar, d); m.armR.rotation.x = ar; if (u.kind === 'zombie') { m.armR.rotation.x = -1.3 + Math.sin(u.ph + u.v) * 0.12 - u.swing * 0.5; m.armL.rotation.x = -1.15 - Math.sin(u.ph * 0.8 + u.v) * 0.14 - u.swing * 0.4; m.body.rotation.x = 0.16; m.body.rotation.z = Math.sin(u.ph * 0.5 + u.v) * 0.09; } else if (u.sick > 0) { m.body.rotation.x = 0.3 + Math.max(0, Math.sin(G.t * 1.1 + u.v)) ** 12 * 0.25; if (Math.random() < 0.05) puff(u.x, u.y + 1.6, u.z, 1, 0.45, 0.6, 0.2, 0.3, 0.12, -0.4); } if (u.kind === 'villager') { m.tool.visible = u.working > 0 && !!u.tool; if (u.tool && u.tool !== u.toolWas) { m.tool.geometry = toolGeo(G.dawn ? 'flintaxe' : u.tool); u.toolWas = u.tool; } } u.going = u.mv; u.mv = 0;
}
function npc(u, dt) { if (u.follow) return saga.follow(u, dt); if (u.kind === 'osric') { const f = nearestFoe(u, 16); if (f) return fight(u, f, dt); u.cd -= 0; go(u, 5.5, 12, dt, 0.8); if (!u.mv) u.face = 2.6; return; } if (dist(u, P) < 6) u.face = Math.atan2(P.x - u.x, P.z - u.z); if (u.at) go(u, u.at.x, u.at.z, dt, 0.6); }
function unitsTick(dt) {
  calls = 0; for (const u of G.units) { u.bx = u.x; u.bz = u.z; } slots(); for (const u of G.units) { if (!u.dead) { u.think -= dt; u.cd -= dt; if (u.aboard) rider(u, dt); else if (u.team && !VS.on) U[u.kind].beast ? stone1.beast(u, dt) : foe(u, dt); else if (u.kind === 'villager') villager(u, dt); else if (U[u.kind].troop) troop(u, dt); else npc(u, dt); } }
  for (let a = 0; a < G.units.length; a++) { const p = G.units[a]; if (p.dead || p.aboard) continue; for (let b = a + 1; b < G.units.length; b++) { const q = G.units[b]; if (q.dead || q.aboard || (p.door === G.t && q.door === G.t && p.team === q.team && (p.going || q.going))) continue; const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz; if (d2 < 0.72 && d2 > 1e-5) { const d = Math.sqrt(d2), k = (0.85 - d) / d * 0.22; q.x += dx * k; q.z += dz * k; p.x -= dx * k; p.z -= dz * k; } } const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.01) { const k = (0.75 - d) / d; if (p.team) { P.x += dx * k * 0.6; P.z += dz * k * 0.6; } p.x -= dx * k * 0.6; p.z -= dz * k * 0.6; } if (net.host && net.on && A.here) { const ex = A.x - p.x, ez = A.z - p.z, e = Math.hypot(ex, ez); if (e < 0.75 && e > 0.01) { const k = (0.75 - e) / e * 0.6; p.x -= ex * k; p.z -= ez * k; } } }
  for (const u of G.units) { if (!u.dead && !u.ghost && !u.aboard) { if (barred(u, u.bx, u.bz, u.team)) unjam(u, dt); else u.jam = 0; } animate(u, dt); }
  G.units = G.units.filter(u => { if (u.dead > 8) { scene.remove(u.m.root); return false; } return true; });
}
function buildsTick(dt) {
  for (const b of G.builds) { b.alarm = Math.max(0, (b.alarm || 0) - dt); if (!done(b)) continue;
    if (b.queue.length) { const q = b.queue[0]; q.t -= dt / (lvOf(b)?.fast || 1); if (q.t <= 0) { b.queue.shift(); const a = b.rot, x = b.x + Math.sin(a) * (b.hz + 2) + rand(-1, 1), z = b.z + Math.cos(a) * (b.hz + 2); const u = addUnit(q.kind, x, z, U[q.kind].troop ? { hp: maxHp(q.kind), max: maxHp(q.kind), grp: q.g || 1 } : {}); if (q.kind === 'villager') u.job = b.rally || null; say(`${U[q.kind].name} ready`); snd('coin'); } }
    if (b.kind === 'ashtower' && !b.calm) { b.cd -= dt; if (b.cd <= 0) { b.cd = 0.5; const f = nearestFoe({ x: b.x, z: b.z, team: 1 }, 30); if (f) { b.cd = 1.9; shoot(b, f.x, f.y + 1.1, f.z, 1, 6, b.y + 7, 32); } } }
    const v = lvOf(b); if (v?.dmg && !b.calm) { b.cd -= dt; if (b.cd <= 0) { b.cd = 0.4; const f = nearestFoe({ x: b.x, z: b.z, team: b.team }, v.far); if (f) { b.cd = v.every; if (v.gun) lob({ kind: 'cannon', mach: true, x: b.x, y: b.y + v.top - 1.15, z: b.z, team: b.team, src: b }, f, v.dmg * (b.team && !VS.on ? 0.5 : 1)); else shoot(b, f.x, f.y + 1.1, f.z, b.team, v.dmg, b.y + v.top, 36); } } } if (b.work) { b.work.t -= dt; if (Math.random() < dt * 3) puff(b.x + rand(-b.hx, b.hx), b.y + rand(0.5, 3), b.z + rand(-b.hz, b.hz), 2, 0.6, 0.55, 0.48, 1, 0.35, 1); if (b.work.t <= 0) { b.work = null; setLvl(b, b.lvl + 1); b.hp = b.max; snd('done', b); if (!wally(b)) say(`${nameOf(b)} finished`); } } }
}

// ---------- Over the sea: ships, landings and other lands ----------
const SHIPS = {
  ship: { name: 'Longship', text: 'Carries 8 soldiers', cost: { wood: 120, gold: 20 }, hp: 420, hold: 8, L: 15, W: 5, helm: -4.6, speed: 8.6, dmg: 46, age: 1, time: 25 },
  warship: { name: 'Warship', text: 'Carries 14, twice as tough', cost: { wood: 200, gold: 70, iron: 20 }, hp: 820, hold: 14, L: 18, W: 5.6, helm: -5.6, speed: 7.6, dmg: 62, age: 2, time: 40 },
};
const DECK = 1.35, seaAt = () => G.trip?.phase === 'sea', flagship = () => G.trip?.boats.find(b => b.flag), dockLvl = () => G.builds.reduce((m, b) => b.kind === 'dock' && done(b) && !b.team ? Math.max(m, b.lvl) : m, 0);
const inHull = (b, x, z, pad = 0) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c, q = SHIPS[b.kind], t = clamp(Math.abs(lz) / (q.L / 2), 0, 1); return Math.abs(lz) < q.L / 2 + pad && Math.abs(lx) < q.W / 2 * (1 - (lz > 0 ? t ** 3 * 0.8 : t ** 3 * 0.3)) + pad; };
const deckAt = (x, z) => { if (G.trip) for (const b of G.trip.boats) if (!b.sink && inHull(b, x, z)) return deckY(b, x, z); return -99; };
const deckY = (b, x, z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return b.y + DECK + (dx * c - dz * s) * Math.sin(b.rz || 0) - (dx * s + dz * c) * Math.sin(b.rx || 0); };
const onBoat = (b, lx, lz) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c }; };

// The far shore: ground, trees and map picture, made when you set sail and cleared when you come home
let shore = null;
function enterLand(id) {
  leaveLand(); const l = AB.landOf(id), hi = AB.shape(l); W.setLand(hi); const g = new THREE.Group(), { S, N } = AB.GRID, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, n = p.count, col = new Float32Array(n * 3), w4 = new Float32Array(n * 4), sn = new Float32Array(n), T = AB.TOWN, tint = { green: [1, 1, 1], dry: [1.45, 1.2, 0.8], desert: [2.1, 1.72, 1.2], snow: [1, 1, 1.02] }[l.biome];
  for (let i = 0; i < n; i++) {
    const x = p.getX(i) + AB.FX, z = p.getZ(i), y = hi(x, z), d = AB.coast(x) - z, u = Math.abs(x - AB.FX), town = Math.hypot(u, z - T.z), s = W.slopeAt(x, z), f = W.fbm(x * 0.022 + 5, z * 0.022 + 80, 3); p.setY(i, y);
    const sand = smooth(20, 7, d), road = smooth(4.6, 1.6, u + (W.noise(x * 0.5, z * 0.5) - 0.5) * 2) * (z > T.z - 8 ? 1 : 0), path = Math.max(sand, road, smooth(T.r * 0.95, T.r * 0.5, town) * 0.9, l.biome === 'desert' ? 0.95 : 0);
    w4.set([path, (l.biome === 'green' || l.biome === 'snow' ? smooth(0.44, 0.6, f) * 0.9 : 0) * (1 - path), 0, smooth(0.6, 1, s)], i * 4); sn[i] = l.biome === 'snow' ? smooth(1.2, 2.6, y) * (1 - road * 0.8) * 0.9 : smooth(34, 46, y) * 0.9; const k = (0.92 + W.noise(x * 0.9, z * 0.9) * 0.16) * (1 + sand * 0.45); col.set(ART.ok ? tint.map(q => q * k) : (path > 0.5 ? [0.7, 0.6, 0.42] : l.biome === 'snow' ? [0.85, 0.88, 0.92] : [0.4 * tint[0], 0.52, 0.24]).map(q => q * k), i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (ART.ok) { geo.setAttribute('aW', new THREE.BufferAttribute(w4, 4)); geo.setAttribute('aSnow', new THREE.BufferAttribute(sn, 1)); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, terrain.material); m.receiveShadow = true; m.position.x = AB.FX; g.add(m);
  const r = W.rng(AB.landIx(id) * 91 + 7), spots = {}, kinds = { green: ['oak0', 'oak1', 'birch0', 'pine1'], snow: ['pine0', 'pine1', 'birch1'], dry: ['oak1', 'birch0'], desert: ['dead0', 'dead1'] }[l.biome], most = { green: 190, snow: 190, dry: 80, desert: 26 }[l.biome]; let c = 0;
  for (let i = 0; i < 3000 && c < most; i++) { const x = AB.FX + (r() - 0.5) * 330, z = 10 - r() * 185, d = AB.coast(x) - z; if (d < 24 || Math.abs(x - AB.FX) < 9 || Math.hypot(x - T.x, z - T.z) < T.r + 9 || W.slopeAt(x, z) > 0.7) continue; const k = kinds[(r() * kinds.length) | 0] + (Math.abs(x - AB.FX) < 55 ? '' : '~'); (spots[k] ||= []).push([x, z, 0.85 + r() * 0.6, r() * 6.28]); solid.push({ x, z, rot: 0, hx: 0.36, hz: 0.36, land: 1 }); c++; }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up3 = new THREE.Vector3(0, 1, 0), tone = new THREE.Color();
  for (const k in spots) { const name = k.replace('~', ''), art = nodes.art?.[name]?.[k === name ? 0 : 1], parts = art ? [[art.wood, SOLID], [art.leaf, LEAF]] : [[nodes.geos[name], MAT]]; for (const [ge, ma] of parts) if (ge) { const o = new THREE.InstancedMesh(ge, ma, spots[k].length); spots[k].forEach(([x, z, s, a], i) => { M.compose(new THREE.Vector3(x, hi(x, z) - 0.08, z), q.setFromAxisAngle(up3, a), new THREE.Vector3(s, s, s)); o.setMatrixAt(i, M); const v = 0.85 + (i % 5) * 0.07; o.setColorAt(i, tone.setRGB(v, v, v * 0.95)); }); o.castShadow = k === name; o.receiveShadow = true; o.computeBoundingSphere(); g.add(o); } }
  const cv = document.createElement('canvas'); cv.width = cv.height = 460; { const c2 = cv.getContext('2d'), im = c2.createImageData(230, 230), cc = { green: [108, 140, 70], dry: [168, 150, 88], desert: [206, 178, 120], snow: [214, 222, 230] }[l.biome]; for (let y = 0; y < 230; y++) for (let x = 0; x < 230; x++) { const h = hi(AB.FX - 230 + x * 2, y * 2 - 230), sh = clamp(1 + (hi(AB.FX - 232 + x * 2, y * 2 - 232) - h) * -0.12, 0.6, 1.4), e = h < -1.2 ? [44, 92, 130] : h < 0 ? [84, 136, 160] : h < 1.5 ? [214, 196, 146] : cc; im.data.set([...e.map(v => v * (h < 0 ? 1 : sh)), 255], (y * 230 + x) * 4); } const t = document.createElement('canvas'); t.width = t.height = 230; t.getContext('2d').putImageData(im, 0, 0); c2.drawImage(t, 0, 0, 460, 460); }
  scene.add(g); shore = { id, g, map: cv }; water.visible = false; seaTop.visible = true; water.material.uniforms.uSea.value = 1; water.material.uniforms.uPh.value = W.sea.ph = AB.phase(); G.dirty = true;
}
function leaveLand() { if (!shore) return; scene.remove(shore.g); shore.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); shore.g.children[0].geometry.dispose(); for (let i = solid.length; i--;) if (solid[i].land) solid.splice(i, 1); shore = null; W.setLand(null); water.visible = true; seaTop.visible = false; water.material.uniforms.uSea.value = 0; G.dirty = true; }

// Boats
/** Your own ships wear your colours. Everyone else's take after their country. */
function boatShape(kind, col, own) {
  const k = G.world.look; if (own) return shipModel(kind, { col: DYES[k.sail][1], paint: DYES[k.paint][1], mark: k.mark, head: HEADS[k.head][0], shields: k.shields, refit: G.world.refit });
  return shipModel(kind, { col, paint: col === 0xd8d8d8 ? 0xa8332a : 0xe6dcc4, mark: 1 + (col >> 4) % 5, head: ['dragon', 'lion', 'swan', ''][(col >> 9) % 4], shields: (col >> 3) % 2, refit: {} });
}
const ownBoat = b => !b.team && !b.pal, refitOf = (b, k) => ownBoat(b) ? G.world.refit[k] || 0 : 0;
function addBoat(kind, x, z, yaw, o = {}) { const q = SHIPS[kind], f = o.team ? 1 : (1 + 0.35 * (Math.max(1, dockLvl()) - 1)) * (o.pal ? 1 : 1 + 0.2 * (G.world.refit.hull || 0)), b = { id: ++net.ids, kind, x, z, y: 0, yaw, v: 0, th: 0, hp: q.hp * f, max: q.hp * f, team: 0, col: 0x2c4f86, cd: rand(1, 4), ph: rand(6), ...o }; b.m = boatShape(kind, b.col, ownBoat(b)); scene.add(b.m); G.trip.boats.push(b); return b; }
function dropBoat(b) { scene.remove(b.m); G.trip.boats = G.trip.boats.filter(o => o !== b); }
/** Rocking, wake and sinking. Runs on both players' screens. */
function boatLook(b, dt) {
  const wd = G.trip?.wind; ride(b, wd, G.t, dt); trim(b.m, b, wd, G.t + b.ph, dt); b.y = b.y0 - (b.sink ? b.sink * b.sink * 0.42 : 0); b.m.position.set(b.x, b.y, b.z); b.m.rotation.set(b.rx - Math.min(0.5, (b.sink || 0) * 0.09), b.yaw, b.rz + Math.min(0.7, (b.sink || 0) * 0.12)); const v = Math.abs(b.v);
  if (v > 3 && b.slam > 0.16 && G.t > (b.splash || 0)) { b.splash = G.t + 1.1; for (let i = 0; i < 14; i++) { const k = i % 2 ? 1 : -1, w = onBoat(b, k * rand(0.3, 1.3), SHIPS[b.kind].L * 0.46), o = onBoat(b, k * 5, SHIPS[b.kind].L * 0.46); dust.add(w.x, b.y + 0.7, w.z, { vx: (o.x - w.x) * rand(0.3, 0.8), vy: rand(1.6, 3.8), vz: (o.z - w.z) * rand(0.3, 0.8), g: 7, l: rand(0.6, 1.2), s: 0.35, e: 2.4, r: 0.93, gr: 0.97, b: 1, a: 0.55 }); } }
  if (v > 2 && !b.sink && Math.random() < dt * v * 3) for (const k of [-1, 1]) { const w = onBoat(b, k * SHIPS[b.kind].W * 0.36, SHIPS[b.kind].L * 0.34); dust.add(w.x, 0.15, w.z, { vx: rand(-0.8, 0.8), vy: rand(0.5, 1.6), vz: rand(-0.8, 0.8), g: 3, l: rand(0.5, 1.1), s: 0.4, e: 2.6, r: 0.92, gr: 0.96, b: 1, a: 0.45 }); }
  if (b.hp < b.max * 0.45 && Math.random() < dt * 8) { const w = onBoat(b, rand(-1, 1), rand(-3, 3)); dust.add(w.x, 1.8, w.z, { vx: 0.6, vy: rand(1, 2.4), l: rand(1.5, 3), s: 0.7, e: 4, r: 0.16, gr: 0.15, b: 0.15, a: 0.4 }); if (Math.random() < 0.5) flames.add(w.x, 1.6, w.z, { vy: rand(1, 2.4), l: rand(0.4, 0.8), s: 0.8, e: 0.3, r: 1, gr: 0.45, b: 0.08, a: 0.5 }); }
}
function hurtBoat(b, dmg, from) {
  if (net.guest || b.sink || b.hp <= 0) return; b.hp -= dmg * (b.team ? 1 : Math.sqrt(foes().dmg)); snd('chop', b); puff(b.x + rand(-2, 2), 1.6, b.z + rand(-2, 2), 8, 0.45, 0.33, 0.22, 3, 0.2); if (from?.isPlayer) mark(from.who || from); if (b.hp > 0) return; b.hp = 0; b.sink = 0.01; b.th = 0; snd('crash', b); for (let i = 0; i < 30; i++) puff(b.x + rand(-3, 3), rand(0.5, 3), b.z + rand(-6, 6), 1, 0.7, 0.8, 0.88, 4, 0.5);
  const crew = G.units.filter(u => u.aboard === b.id && !u.dead); if (b.team) { say('Enemy ship going down'); G.trip.sunk++; for (const u of crew) kill(u); return; }
  const next = b.flag ? G.trip.boats.find(o => !o.team && !o.sink && !o.pal && o !== b) || G.trip.boats.find(o => !o.team && !o.sink) : flagship(); if (!next) return lostAtSea(); crew.forEach(u => { u.aboard = next.id; }); if (b.flag) { b.flag = false; next.flag = true; next.th = 0; say('Your ship is lost. You swim to the next one'); } else say('One of your ships is lost');
}
/** Steers a ship toward a heading, keeping clear of the shallows. */
function steer(b, want, th, dt) { const a = onBoat(b, 0, SHIPS[b.kind].L / 2 + 16); if (heightAt(a.x, a.z) > -2.2) want = b.x > AB.FX ? -0.5 : 0.5; if (Math.abs(b.x - AB.FX) > 200) want = b.x > AB.FX ? -Math.PI / 2 : Math.PI / 2; let d = want - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); b.yaw += clamp(d, -1, 1) * dt * 0.62; b.th = lerp(b.th, th, Math.min(1, dt)); }
const SLOTS = [[-26, -14], [26, -14], [0, -34], [-52, -30], [52, -30], [-26, -50], [26, -50], [0, -70], [-52, -66], [52, -66], [-78, -46], [78, -46], [-78, -82], [78, -82], [0, -106]];
/** Where a ship belongs in the fleet. Every ship has a place of its own and keeps it. */
function berth(b, f, live) {
  const T = G.trip, at = i => { const y = f.yaw; f.yaw = T.yaw; const w = onBoat(f, ...SLOTS[i]); f.yaw = y; w.z = Math.min(w.z, AB.SEA_END - 3); return w; }, taken = live.filter(o => o !== b && !o.team && !o.flag && o.slot !== undefined).map(o => o.slot), n = live.filter(o => !o.team && !o.flag).length;
  if (b.slot === undefined || (b.slot >= n + 1 && SLOTS.some((_, i) => i < n && !taken.includes(i)))) { let bd = 1e9; b.slot = SLOTS.length - 1; for (let i = 0; i < Math.min(n, SLOTS.length); i++) if (!taken.includes(i)) { const d = dist(at(i), b); if (d < bd) { bd = d; b.slot = i; } } } return at(b.slot);
}
/** Bends a course around friendly ships and eases off when one is close ahead. */
function giveWay(b, want, th, live) {
  let ax = Math.sin(want), az = Math.cos(want), slow = 1; const vx = Math.sin(b.yaw), vz = Math.cos(b.yaw);
  for (const o of live) { if (o === b || o.team !== b.team) continue; const R = o.flag ? 32 : 26, dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 0.1; if (d > 60) continue; const px = dx + (vx * b.v - Math.sin(o.yaw) * o.v) * 2.5, pz = dz + (vz * b.v - Math.cos(o.yaw) * o.v) * 2.5, e = Math.hypot(px, pz) || 0.1, near = Math.min(d, e); if (near >= R) continue;
    const w = (1 - near / R) * (o.flag ? 5 : 3.6) * Math.max(1, 17 / Math.max(4, near)) ** 2, k = e < d ? [px / e, pz / e] : [dx / d, dz / d]; ax += k[0] * w; az += k[1] * w; const ahead = -(dx * vx + dz * vz) / d; if (ahead > 0.35 && e <= d + 1) slow = Math.min(slow, clamp((near - 14) / 14, -0.35, 1)); }
  return [Math.atan2(ax, az), th > 0 ? th * slow : th];
}
function boatsTick(dt) {
  const T = G.trip; if (!T) return; const live2 = T.boats.filter(b => !b.sink), f = flagship(); if (f) { T.yaw ??= f.yaw; const d = f.yaw - T.yaw; T.yaw += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.22 * dt, 0.22 * dt); } for (const b of live2) b.prey = 0;
  if (T.ask && G.t > T.ask && G.mode === 'play') { T.ask = 0; return T.words(); }
  if (T.phase !== 'sea') { for (const b of T.boats) { b.v = 0; if (b.sink) b.sink += dt; boatLook(b, dt); } return; }
  T.wind0 ||= { a0: Math.PI + rand(-1.5, 1.5), s0: rand(0.75, 1.25), p: rand(6) }; T.wind = windNow(T.wind0, G.t);
  for (const b of T.boats) {
    const q = SHIPS[b.kind]; if (b.sink) { b.sink += dt; b.v *= 1 - dt; boatLook(b, dt); continue; } const foes = live2.filter(o => o.team !== b.team && !o.sink).sort((a, c) => dist(a, b) + a.prey * 38 - dist(c, b) - c.prey * 38), t = foes[0], d = t ? dist(t, b) : 1e9; if (t && !b.flag && d < 130) t.prey++;
    if (!b.flag) {
      if (t && d < (b.team ? 130 : 75)) { const to = Math.atan2(t.x - b.x, t.z - b.z); b.side ||= Math.random() < 0.5 ? 1 : -1; steer(b, ...giveWay(b, d > 40 ? to : to + b.side * (d < 20 ? 2 : 1.45), d > 40 ? 0.95 : 0.6, live2), dt); }
      else if (b.team) steer(b, ...giveWay(b, Math.atan2(b.hx - b.x, b.hz - b.z), Math.hypot(b.hx - b.x, b.hz - b.z) > 12 ? 0.4 : 0, live2), dt);
      else if (f) { const w = berth(b, f, live2), dx = w.x - b.x, dz = w.z - b.z, e = Math.hypot(dx, dz), past = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw) < 0 && e < 34, go2 = Math.abs(f.v) / q.speed; steer(b, ...giveWay(b, e > 7 && !past ? Math.atan2(dx, dz) : f.yaw, past ? go2 * 0.45 : clamp((e - 4) / 34, 0, 0.6) + go2 * 0.85, live2), dt); }
      b.cd -= dt; if (t && d < 72 && b.cd <= 0) { b.cd = (b.team ? 6 : 4.6) / (1 + 0.15 * refitOf(b, 'sling')) * rand(0.8, 1.25); const T2 = d / 34, w = d * (b.team ? 0.085 : 0.06); stone(b, t.x + Math.sin(t.yaw) * t.v * T2 + rand(-w, w), t.z + Math.cos(t.yaw) * t.v * T2 + rand(-w, w)); }
      if (b.team && !G.units.some(u => u.aboard === b.id && alive(u))) { b.team = 0; b.took = 1; b.slot = undefined; scene.remove(b.m); b.col = 0x2c4f86; b.m = boatShape(b.kind, b.col, 1); scene.add(b.m); T.sunk++; say('Her crew is gone. The ship is yours'); snd('horn', 10); }
    }
    b.v = lerp(b.v, b.th * q.speed * (b.th > 0 ? pull(b.yaw, T.wind) : 0.6) * (1 + 0.08 * refitOf(b, 'sail')), Math.min(1, dt * 0.5)); const bow = onBoat(b, 0, Math.sign(b.v || 1) * q.L / 2); if (heightAt(bow.x, bow.z) > -1.05 && Math.cos(b.yaw) * b.v < 0) { b.v = 0; b.th = Math.min(b.th, 0); if (b.flag) { goAshore(); return; } }
    b.x = clamp(b.x + Math.sin(b.yaw) * b.v * dt, AB.FX - 215, AB.FX + 215); b.z += Math.cos(b.yaw) * b.v * dt; if (!b.flag) b.z = Math.min(b.z, AB.SEA_END);
  }
  for (let i = 0; i < live2.length; i++) for (let j = i + 1; j < live2.length; j++) { // friends drift apart before their hulls can meet, and the flagship never gives ground
    const a = live2[i], b = live2[j]; if (a.team !== b.team) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= 15 || d < 0.01) continue; const k = Math.min(5, (15 - d) * 0.8) * dt / d, ka = a.flag ? 0 : b.flag ? 1 : 0.5;
    for (const [o, m] of [[a, -k * ka], [b, k * (1 - ka)]]) { const x = o.x + dx * m, z = o.z + dz * m; if (m && heightAt(x, z) < -1.6) { o.x = x; o.z = z; } }
  }
  for (let i = 0; i < live2.length; i++) for (let j = i + 1; j < live2.length; j++) { // hulls touch: push apart, and a ram hurts
    const a = live2[i], b = live2[j]; if (dist(a, b) > 19) continue; for (const p of [-0.33, 0, 0.36]) for (const r of [-0.33, 0, 0.36]) { const A1 = onBoat(a, 0, p * SHIPS[a.kind].L), B1 = onBoat(b, 0, r * SHIPS[b.kind].L), d = dist(A1, B1), m = (SHIPS[a.kind].W + SHIPS[b.kind].W) / 2; if (d >= m || d < 0.01) continue; const k = (m - d) / d, mate = a.team === b.team, ka = mate && a.flag ? 0 : mate && b.flag ? 1 : 0.5, sx = (B1.x - A1.x) * k, sz = (B1.z - A1.z) * k; a.x -= sx * ka; a.z -= sz * ka; b.x += sx * (1 - ka); b.z += sz * (1 - ka); if (mate) { T.bumps = (T.bumps || 0) + 1; if (!a.flag) a.v *= 1 - dt * 2; if (!b.flag) b.v *= 1 - dt * 2; }
      if (a.team !== b.team && G.t > (a.ramT || 0) && G.t > (b.ramT || 0)) { const sp = Math.abs(a.v) + Math.abs(b.v); if (sp > 4) { a.ramT = b.ramT = G.t + 3; const ra = p > 0.3 && a.v > 2.5, rb = r > 0.3 && b.v > 2.5; snd('crash', a); hurtBoat(b, sp * (ra ? 15 * (1 + 0.6 * refitOf(a, 'ram')) : 5), a.flag ? P : null); if (G.trip) hurtBoat(a, sp * (rb ? 15 * (1 + 0.6 * refitOf(b, 'ram')) : 5) / (ra ? 1 + 0.4 * refitOf(a, 'ram') : 1)); a.v *= 0.3; b.v *= 0.3; } } if (!G.trip) return; }
  }
  for (const b of T.boats) boatLook(b, dt); T.boats.filter(b => b.sink > 6).forEach(dropBoat); if (f && f.z > AB.SEA_END + 8) goHome('You turn for home');
}
const stone = (b, x, z, spd = 34) => lob({ kind: 'mangonel', mach: true, x: b.x, y: b.y + 0.6, z: b.z, team: b.team, spd, isPlayer: b.isPlayer, who: b.who }, { x, z, y: 0 }, SHIPS[b.kind].dmg * (b.team ? 0.5 + 0.05 * G.world.lands[G.trip.land].pow : (1 + 0.25 * (Math.max(1, dockLvl()) - 1)) * (1 + 0.15 * refitOf(b, 'sling'))));
/** People on deck keep their place, and shoot when an enemy ship is near. */
function rider(u, dt) {
  const b = G.trip?.boats.find(o => o.id === u.aboard); if (!b) { u.aboard = null; return; } const w = onBoat(b, (u.seat % 2 ? 1 : -1) * (SHIPS[b.kind].W * 0.34 - Math.max(0, 1 - Math.floor(u.seat / 2)) * 0.45), SHIPS[b.kind].L * 0.27 - Math.floor(u.seat / 2) * 1.35); u.x = w.x; u.z = w.z; u.face = b.yaw; if (b.sink) return;
  if (u.think <= 0) { u.think = 0.6; u.prey = G.trip.boats.filter(o => o.team !== b.team && !o.sink && dist(o, b) < 44).sort((p, q) => dist(p, b) - dist(q, b))[0]; } const t = u.prey; if (!t || t.sink || t.team === b.team || !U[u.kind].shoot || u.mach) return;
  u.face = Math.atan2(t.x - u.x, t.z - u.z); if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) { u.wind = 0; u.swing = 1; u.cd = U[u.kind].cd * rand(1, 1.6); const a = onBoat(t, rand(-1.6, 1.6), rand(-4.5, 4.5)); shoot(u, a.x, 2.2, a.z, u.team, U[u.kind].dmg * (u.team ? 0.8 : (1 + 0.2 * (G.up.steel || 0)) * might(u, t)), u.y + 1.5, 34); } } else if (u.cd <= 0) u.wind = U[u.kind].wind;
}
/** The one who called the voyage has the helm. The friend stands at the bow. */
function helm(dt, mx, mz) {
  const b = flagship(); if (!b) return; if (!net.guest) { const was = b.yaw; b.th = clamp(b.th - mz * dt * 0.8, -0.3, 1); b.yaw -= mx * dt * (0.2 + 0.45 * Math.min(1, Math.abs(b.v) / 5)); P.yaw += b.yaw - was; } else { if (P.byaw !== undefined) { const d = b.yaw - P.byaw; if (Math.abs(d) < 0.3) P.yaw += d; } P.byaw = b.yaw; }
  const q = SHIPS[b.kind], w = net.guest ? onBoat(b, -1.05, q.helm) : onBoat(b, 1.15, q.helm); P.x = w.x; P.z = w.z; P.y = deckY(b, w.x, w.z); P.vx = P.vz = P.vy = 0; P.v = 0; P.st = Math.min(100, P.st + dt * 17);
}

// A voyage from start to finish
const homeSpot = () => { const d = G.builds.find(b => b.kind === 'dock' && !b.team && done(b)); if (!d) return { x: 4, z: 14 }; return { x: d.x - Math.sin(d.rot) * 7, z: d.z - Math.cos(d.rot) * 7 }; };
const safeSpot = () => G.trip?.phase === 'sea' && flagship() ? flagship() : G.trip ? G.trip.base : { x: 4, z: 14 };
let onlyCrew = null;
const boarding = () => { const list = [...G.units.filter(u => (!onlyCrew || onlyCrew.has(u.id)) && U[u.kind].troop && alive(u) && !u.team && (!G.sel || (u.grp || 1) === G.sel))].sort((a, b) => a.mach - b.mach || b.max - a.max), w = G.world.fleet; let room = 0; for (const k in w) room += w[k] * SHIPS[k].hold; const go = []; for (const u of list) { const n = u.mach ? 3 : 1; if (room >= n) { room -= n; go.push(u); } } return go; };
const busy = () => stepBusy || steps()[G.step].raid || G.units.some(u => u.team && !u.home && !u.dead) || G.raids.length > 0 || G.bands.length > 0;
function whyNot(id) { const l = AB.landOf(id), w = G.world, reg = AB.REGIONS.find(r => r[0] === l.r); if (!dockLvl()) return 'Build a dock on the river first'; if (dockLvl() < reg[2]) return `Too far. Needs a level ${reg[2]} dock`; if (!w.fleet.ship && !w.fleet.warship) return 'Build a ship at the dock first'; if (busy()) return 'Not while the valley is under attack'; return ''; }
function setSail(id) {
  const w = G.world, l = AB.landOf(id), s = w.lands[id]; save(true); const crew = boarding(), broke = s.st !== 'free'; s.rel = Math.max(-100, s.rel - (broke ? 90 : 45)); s.st = 'free'; delete s.town; for (const p of l.pals) if (w.lands[p]) shift(p, -12); for (const p of l.foes) if (w.lands[p]) shift(p, 10); if (broke) for (const k in w.lands) if (w.lands[k].st === 'ally') shift(k, -15);
  G.hawk = null; closeMenu(); cancelPlace(); enterLand(id); G.trip = { land: id, phase: 'sea', boats: [], base: { x: AB.FX, z: AB.coast(AB.FX) - 9, yaw: 0 }, sunk: 0, total: 0, t: 0 }; const list = [...Array(w.fleet.warship).fill('warship'), ...Array(w.fleet.ship).fill('ship')], mineB = list.map((k, i) => addBoat(k, AB.FX + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 28, 296 + Math.ceil(i / 2) * 5, Math.PI, { flag: !i }));
  const seats = mineB.map(() => 0); for (const u of crew) { const n = u.mach ? 3 : 1, i = mineB.findIndex((b, k) => seats[k] + n <= SHIPS[b.kind].hold); if (i < 0) break; u.aboard = mineB[i].id; u.seat = seats[i]; seats[i] += n; u.target = null; u.trip = 1; if (u.mach) u.m.root.visible = false; } for (const n of new Set(crew.map(u => u.grp || 1))) G.ords[n].o = 'follow';
  let k = 0; for (const a of AB.LANDS) if (a.id !== id && w.lands[a.id].st === 'ally' && w.lands[a.id].rel >= 25 && !a.pals.includes(id) && k < 2) { const b = addBoat('ship', AB.FX + (k ? 1 : -1) * (Math.ceil(list.length / 2) * 28 + 30), 322, Math.PI, { col: a.col, pal: a.id }); for (let i = 0; i < 6; i++) addUnit(i % 2 ? 'archer' : 'spear', b.x, b.z, { aboard: b.id, seat: i, ally: 1, trip: 1, grp: 1 }); say(`A ${a.adj} ship joins you`); k++; }
  const g = AB.garrison(l, s), ix = AB.landIx(id), nat = o => ({ v: ix * 2 + (Math.random() < 0.5 ? 0 : 1), ...o }); for (let i = 0; i < g.ships; i++) { const x = AB.FX + (i - (g.ships - 1) / 2) * 42 + rand(-9, 9), z = 95 + (i % 2) * 46 + rand(-8, 8), b = addBoat(s.pow > 3 && i % 2 === 0 ? 'warship' : 'ship', x, z, 0, { team: 1, col: l.col, hx: x, hz: z }); b.hp = b.max *= 0.62 + s.pow * 0.055; for (let j = 0; j < 3 + Math.floor(s.pow / 3); j++) addUnit(j % 3 === 2 ? 'natfoot' : armed('natbow', j >> 1), x, z, nat({ aboard: b.id, seat: j * 2 })); } G.trip.total = g.ships;
  for (const [kind, x, z, rot, lvl, len] of AB.townPlan(l, s)) addBuilding(kind, x, z, rot, 1, undefined, lvl, len, 0, 1); const T = AB.TOWN, put = (kind, n, r) => { for (let i = 0; i < n; i++) { const a = rand(-1.9, 1.9), q = { x: T.x + Math.sin(a) * rand(6, r), z: T.z + Math.cos(a) * rand(4, r) }; collide(q, 0.5); addUnit(armed(kind, i), q.x, q.z, nat({ home: { ...q }, garrison: 'land' })); } }; put('natfoot', g.natfoot, 24); put('natbow', g.natbow, 26); put('nataxe', g.nataxe, 18); for (let i = 0; i < 3; i++) { const q = { x: T.x - 4 + i * 4, z: AB.coast(AB.FX) - 34 }; addUnit(i === 1 ? 'natbow' : 'natfoot', q.x, q.z, nat({ home: q, garrison: 'land' })); }
  const hp = 260 + s.pow * 75; G.trip.lord = addUnit('ruler', T.x, T.z - 6, nat({ home: { x: T.x, z: T.z - 6 }, garrison: 'land', face: 0, hp, max: hp })); P.yaw = 0; P.pitch = 0; P.byaw = undefined; helm(0, 0, 0); if (net.on) { const b = flagship(); A.x = b.x; A.z = b.z - 3; } survey(); snd('horn', 8); w.log.push(`You sailed against ${l.n}`); say(crew.length ? `${crew.length} soldiers aboard. ${l.n} lies ahead` : `You sail alone. ${l.n} lies ahead`);
}
function goAshore(peace) {
  const T = G.trip, f = flagship(); T.phase = 'shore'; const x = clamp(f.x, AB.FX - 90, AB.FX + 90); T.base = { x, z: AB.coast(x) - 9, yaw: 0 }; for (const b of [...T.boats]) if (b.team) { for (const u of G.units) if (u.aboard === b.id) scene.remove(u.m.root); G.units = G.units.filter(u => u.aboard !== b.id); dropBoat(b); }
  let i = 0; for (const u of G.units) if (u.aboard) { u.aboard = null; u.x = T.base.x + ((i % 7) - 3) * 1.5; u.z = T.base.z + 1.5 + Math.floor(i / 7) * 1.4; u.y = ground(u.x, u.z); u.m.root.visible = true; u.nav = null; i++; } Object.assign(P, { x: T.base.x, z: T.base.z, yaw: Math.atan2(-(AB.TOWN.x - T.base.x), -(AB.TOWN.z - T.base.z)), pitch: 0, vx: 0, vz: 0, vy: 0 }); P.y = ground(P.x, P.z); if (net.on) { A.x = P.x + 1.4; A.z = P.z + 1.4; } if (peace) return; snd('horn', 5); say(`You are ashore in ${AB.landOf(T.land).n}. Break into the town and beat their ruler`);
}
/** Everyone comes back to the dock with whatever ships are left. */
function goHome(msg) {
  const T = G.trip; if (!T) return; stow(); const w = G.world; w.fleet = { ship: 0, warship: 0 }; for (const b of T.boats) if (!b.team && !b.sink && !b.pal) w.fleet[b.kind]++; for (const b of [...T.boats]) dropBoat(b); for (const b of [...G.builds]) if (AB.away(b.x)) removeBuilding(b); for (const s of G.shots) if (AB.away(s.m.position.x)) s.end = 1; G.burns = [];
  G.trip = null; P.byaw = undefined; leaveLand(); const h = homeSpot(); let i = 0; G.units = G.units.filter(u => { if (!AB.away(u.x) && !u.trip) return true; if (u.team || u.ally || u.dead || !u.trip) { scene.remove(u.m.root); return false; } u.x = h.x + ((i % 6) - 2.5) * 1.3; u.z = h.z + 2 + Math.floor(i / 6) * 1.3; i++; Object.assign(u, { aboard: null, trip: 0, target: null, nav: null, y: ground(u.x, u.z), hp: Math.max(u.hp, u.max * 0.6) }); u.m.root.visible = true; return true; });
  Object.assign(P, { x: h.x, z: h.z, vx: 0, vz: 0, vy: 0, hp: Math.max(P.hp, 60) }); P.y = ground(P.x, P.z); if (net.on) { A.x = h.x + 1.4; A.z = h.z + 1.4; } survey(); if (msg) say(msg); saveT = 0; save(true);
}
function lostAtSea() { const T = G.trip; let i = 0; for (const u of G.units) if (u.trip && !u.team && !u.ally && i++ % 2) { scene.remove(u.m.root); u.gone = 1; } G.units = G.units.filter(u => !u.gone); const l = AB.landOf(T.land); goHome(); G.world.log.push(`Your fleet was lost off ${l.n}`); card(`<h2>Lost at sea</h2><p>The last ship goes down off ${l.n}. Fishermen pull you out of the water, with half your soldiers.</p>`, () => { save(true); }); }
function yieldLand() {
  const T = G.trip; if (!T || T.phase === 'won') return; T.phase = 'won'; const l = AB.landOf(T.land), s = G.world.lands[l.id], name = AB.ruler(l, s, G.world.seed), t = T.lord; if (t) { t.hp = Math.max(1, t.max * 0.15); t.calm = true; t.target = null; } for (const u of G.units) if (u.team && AB.away(u.x) && u !== t && alive(u)) { u.hp = 0; u.dead = 0.001; } for (const b of G.builds) if (b.team && AB.away(b.x)) b.calm = true; G.world.won++; snd('age'); CAST.lord = [name, `of ${l.n}`]; CAST.lord.v = AB.landIx(l.id) * 2; T.ask = G.t + 1.6; T.words = () => talk([['lord', `Enough. ${l.n} is beaten, and I would rather say it than be buried under it.`], ['lord', 'So. What do you want from us?'], { choice: [
    { text: `I rule ${l.n} now, and your vaults are mine`, get: 'Most loot. Keep 8 soldiers', flag: ['world', 'seize'], then: [['lord', 'The keys, then. All of them. Keep plenty of soldiers here. My people will count every coin you carry out.']] },
    { text: `${l.n} is mine to rule. Your people keep what they have`, get: 'Fair loot. Keep 5 soldiers', flag: ['world', 'ruled'], then: [['lord', 'Then rule it. You’ll find it was easier to take than to keep.']] },
    { text: 'I rule here, and you stay on as my governor', get: 'Little loot. Keep only 3', flag: ['world', 'govern'], then: [['lord', 'My chair, your crown. They will be calmer for seeing my face. I’ll keep a small share, for the trouble.']] },
    { text: 'I rule here, and your soldiers now serve me', get: `Gain ${4 + Math.round(s.pow)} soldiers`, flag: ['world', 'levy'], then: [['lord', 'They fought well for me. Feed them, and they may do it for you.']] },
    { text: 'Keep your crown, and pay me tribute', get: 'Gold every minute', flag: ['world', 'vassal'], then: [['lord', 'Gold every season, then. My father would have died first. He did, as it happens.']] },
    { text: 'Get up. I came for an ally', get: 'A loyal friend', flag: ['world', 'ally'], then: [['lord', 'You broke my gate to ask me that? …Give me your hand.']] },
    { text: 'Empty the vaults. Keep the ruins', get: 'Most loot, and a grudge', flag: ['world', 'sack'], then: [['lord', 'Take it. And then spend the rest of your life looking over your shoulder.']] },
    { text: 'You die here, in front of your people', get: 'Most loot. The world will fear you', flag: ['world', 'execute'], then: [['lord', '…Then look at me while you do it. They will remember which of us stood still.']] }] }], () => { const s = G.world.lands[l.id]; if (s.st !== 'ruled') linger(); else if (s.how === 'execute' && T.lord) T.doom = 0.001; else claim(); });
}
/** The execution. You stand over the ruler, raise the sword, and it is done. */
function doomTick(dt) {
  const T = G.trip; if (!T?.doom || net.guest) return; const L = T.lord, was = T.doom; if (!L) { T.doom = 0; return claim(); } if (G.mode !== 'play') return; T.doom += dt; const t = T.doom;
  if (!L.dead) { const dx = Math.sin(L.yaw), dz = Math.cos(L.yaw); P.x = L.x + dx * 1.75; P.z = L.z + dz * 1.75; P.y = ground(P.x, P.z); P.vx = P.vz = 0; P.yaw = Math.atan2(-(L.x - P.x), -(L.z - P.z)); P.pitch = lerp(P.pitch, -0.36, Math.min(1, dt * 5)); P.slot = 2; P.cd = 0.5; P.draw = 0; }
  if (was < 0.9 && t >= 0.9) note(`${CAST.lord[0]} kneels`); if (was < 2.1 && t >= 2.1) { P.combo = 0; P.swing = 1; P.struck = true; snd('swing', P); }
  if (was < 2.32 && t >= 2.32) { L.cut = 1; L.calm = false; puff(L.x, L.y + 1.1, L.z, 40, 0.44, 0.03, 0.03, 2.6, 0.1); snd('hit', L); L.hp = 0; L.dead = 0.001; snd('die', L); if (net.on) emit('n', `${CAST.lord[0]} is dead`); }
  if (t > 5.4) { T.doom = 0; T.lord = null; claim(); }
}
/** Nobody is sent home after a victory. You leave when you walk to your ship. */
function linger() {
  const T = G.trip; if (!T) return; noLord(); T.phase = 'guest'; T.ask = 0; for (const u of G.units) u.target = u.brk = null; saveT = 0; save(true); say('The fighting is over. Press M when you want to sail home');
}
function noLord() { const T = G.trip; if (T.lord) { scene.remove(T.lord.m.root); G.units = G.units.filter(u => u !== T.lord); T.lord = null; } }
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], many = (n, a, b) => n && `${NUM[n] || n} ${n === 1 ? a : b}`;
/** The town you just took becomes yours to live in. */
function claim() {
  const T = G.trip, s = G.world.lands[T.land]; noLord(); T.phase = 'own'; T.ask = 0; delete s.town;
  for (const b of G.builds) if (AB.away(b.x)) { b.team = 0; b.calm = false; b.queue = []; dress(b); } if (!G.builds.some(b => b.kind === 'capital' && AB.away(b.x))) addBuilding('capital', AB.TOWN.x, AB.TOWN.z - 14, 0, 0.3, undefined, 1, 0, 0, 0); if (s.how === 'levy') for (let i = 0, n = 4 + Math.round(s.pow); i < n; i++) addUnit(i % 3 === 2 ? 'archer' : 'spear', AB.TOWN.x + (i % 4 - 1.5) * 1.7, AB.TOWN.z + 2 + Math.floor(i / 4) * 1.7, { max: maxHp(i % 3 === 2 ? 'archer' : 'spear'), hp: maxHp(i % 3 === 2 ? 'archer' : 'spear') }); for (const u of G.units) u.target = u.brk = null; G.dirty = true; stow(); snd('age'); saveT = 0; save(true); const num = k => G.builds.filter(b => AB.away(b.x) && b.kind === k).length, got = ['the stronghold', many(num('house'), 'house', 'houses'), many(num('barracks'), 'barracks', 'barracks'), many(num('smithy'), 'smithy', 'smithies'), many(num('tower'), 'watchtower', 'watchtowers')].filter(Boolean); card(`<h2>${AB.landOf(T.land).n} is yours</h2><p>Your colours go up over the town, and everything still standing is yours: ${got.join(', ')}, and the walls. Press E at any of them to use it, train there or upgrade it.</p><p>Build more with B, just as you do at home. Train villagers at the stronghold and they will settle, raise what you plan, and work the farms. ${s.how === 'seize' ? 'You emptied the vaults, so leave' : 'Leave'} at least ${NUM[AB.guardFor(s)]} soldiers when you go, or the town may rise.</p><p>When you want to go, press M and pick where. Everything you build stays, and you can sail back whenever you like.</p>`, () => { });
}
/** Writes down the town and everyone who lives there. Those who came by ship leave by ship. */
function stow() { if (!abroad()) return; const s = G.world.lands[G.trip.land], n = v => Math.round(v * 1000) / 1000; s.town = { b: G.builds.filter(b => AB.away(b.x) && !b.team).map(b => [b.kind, n(b.x), n(b.z), n(b.rot), n(b.prog), Math.round(b.hp), b.lvl + (b.work ? 1 : 0), b.kind === 'wall' ? n(b.len) : 0, b.open ? 1 : 0]), f: G.units.filter(u => AB.away(u.x) && !u.trip && !u.team && !u.ally && !u.dead && !u.sg).map(u => [u.kind, n(u.x), n(u.z), u.v, u.job || null, Math.round(u.hp), u.grp || 0]) }; }
/** Sails in peace to a country you rule, straight to the beach. */
function visit(id) {
  const w = G.world, l = AB.landOf(id), s = w.lands[id]; save(true); const crew = boarding(), town = s.town; G.hawk = null; closeMenu(); cancelPlace(); enterLand(id); G.trip = { land: id, phase: 'sea', boats: [], base: { x: AB.FX, z: AB.coast(AB.FX) - 9, yaw: 0 }, sunk: 0, total: 0, t: 0 };
  const boats = [...Array(w.fleet.warship).fill('warship'), ...Array(w.fleet.ship).fill('ship')].map((k, i) => { const x = AB.FX + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 20; return addBoat(k, x, AB.coast(x) + 9, Math.PI, { flag: !i }); }), seats = boats.map(() => 0);
  for (const u of crew) { const n = u.mach ? 3 : 1, i = boats.findIndex((b, k) => seats[k] + n <= SHIPS[b.kind].hold); if (i < 0) break; u.aboard = boats[i].id; u.seat = seats[i]; seats[i] += n; u.target = null; u.trip = 1; } for (const n of new Set(crew.map(u => u.grp || 1))) G.ords[n].o = 'follow';
  if (town) { for (const r of town.b) if (own(B, r[0]) && !B[r[0]].water && r[0] !== 'hall') addBuilding(r[0], r[1], r[2], r[3], r[4], r[5], LV[r[0]] ? Math.min(r[6], LV[r[0]].length - 1) : 1, r[7], r[8], 0); for (const r of town.f) if (own(U, r[0]) && (r[0] === 'villager' || U[r[0]].troop) && !U[r[0]].foe) { const m = U[r[0]].troop ? maxHp(r[0]) : U[r[0]].hp; addUnit(r[0], r[1], r[2], { v: r[3], job: own(JOBS, r[4] || '') ? r[4] : null, max: m, hp: Math.min(m, r[5]), ...(r[6] ? { grp: r[6] } : {}) }); } }
  else for (const [kind, x, z, rot, lvl, len] of AB.townPlan(l, s)) addBuilding(kind, x, z, rot, 1, undefined, lvl, len, 0, 0); if (!G.builds.some(b => b.kind === 'capital' && AB.away(b.x))) addBuilding('capital', AB.TOWN.x, AB.TOWN.z - 14, 0, 0.3, undefined, 1, 0, 0, 0);
  goAshore(1); G.trip.phase = 'own'; survey(); snd('horn', 8); say(`You land in ${l.n}. It is yours`); if (net.on) net.full = true;
}

// The world goes on without you: feuds, treaties, tribute and revenge
const shift = (id, d) => { const s = G.world.lands[id]; if (s) s.rel = clamp(s.rel + d, -100, 100); }, news = t => { G.world.log.push(t); G.world.log = G.world.log.slice(-12); say(t); };
const cost2 = (r, n) => { const k = Math.min(n, Math.floor(G.res[r])); G.res[r] -= k; return k === n; };
function worldChoice(v) {
  const [k, a, b] = v.split(':'), w = G.world, T = G.trip, la = AB.landOf(a), lb = AB.landOf(b);
  if (T && ['seize', 'ruled', 'govern', 'levy', 'vassal', 'ally', 'sack', 'execute'].includes(k)) {
    const l = AB.landOf(T.land), s = w.lands[l.id], loot = m => G.gift({ gold: Math.round(60 * s.pow * m), food: Math.round(50 * s.pow * m), stone: Math.round(30 * s.pow * m), iron: Math.round(20 * s.pow * m) }); if (k === 'sack') { loot(2.2); s.st = 'free'; s.rel = -100; s.gen++; s.pow = Math.max(1, s.pow * 0.7); for (const q in w.lands) if (q !== l.id) shift(q, -8); } else { const mine = k !== 'ally' && k !== 'vassal'; loot({ seize: 2.2, execute: 2.2, ally: 0.4, govern: 0.4, levy: 0.4 }[k] || 1); s.st = mine ? 'ruled' : k; s.rel = { ally: 70, vassal: 5, seize: -50, execute: -80, govern: 10 }[k] ?? -15; if (mine) s.how = k; else delete s.how; if (k === 'seize') for (const q in w.lands) if (q !== l.id) shift(q, -4); if (k === 'execute') { s.gen++; for (const q in w.lands) if (q !== l.id) { shift(q, -12); w.lands[q].pow = Math.max(1, w.lands[q].pow * 0.93); } } } news({ vassal: `${l.n} pays you tribute`, ruled: `${l.n} is yours to rule`, seize: `${l.n} is yours, and so is everything in its vaults`, govern: `${l.n} is yours, with a governor to keep it calm`, levy: `${l.n} is yours, and its soldiers serve you`, execute: `You sentenced the ruler of ${l.n} to death. Other countries fear you, and hate you for it`, ally: `${l.n} is your ally`, sack: `You sacked ${l.n}. The world heard` }[k]); return;
  }
  if (k === 'back') { const paid = cost2('gold', 80); shift(a, paid ? 32 : 12); shift(b, -28); w.lands[b].pow = Math.max(1, w.lands[b].pow - 0.3); news(paid ? `Your gold marches with ${la.n} against ${lb.n}` : `You promised ${la.n} more than you had`); }
  if (k === 'word') { shift(a, 22); shift(b, -30); news(`You side with ${la.n} against ${lb.n}`); } if (k === 'out') { shift(a, -8); shift(b, -4); news(`${la.n} and ${lb.n} fight without you`); }
  if (k === 'keep') { shift(a, 20); w.lands[b].st = 'free'; w.lands[b].rel = -45; news(`${lb.n} tears up your treaty`); }
  if (k === 'pact') { w.lands[a].st = 'ally'; shift(a, 25); for (const f of la.foes) shift(f, -14); news(`${la.n} is your ally`); } if (k === 'nopact') { shift(a, -15); news(`${la.n} takes your refusal badly`); }
  if (k === 'feed') { const ok = cost2('food', 120); if (ok) shift(a, 20); else { w.lands[a].st = 'free'; w.lands[a].rel = -30; } news(ok ? `${la.n} is quiet again` : `${la.n} throws out your governor`); } if (k === 'crush') { if (Math.random() < 0.5) { shift(a, -25); news(`The rising in ${la.n} is put down`); } else { Object.assign(w.lands[a], { st: 'free', rel: -80, gen: w.lands[a].gen + 1 }); news(`${la.n} is free, and has a new ruler`); } } if (k === 'free') { Object.assign(w.lands[a], { st: 'ally', rel: 50, gen: w.lands[a].gen + 1 }); news(`You set ${la.n} free. They won’t forget it`); }
}
function worldEvent() {
  const w = G.world, S2 = id => w.lands[id], pickOne = a => a[(Math.random() * a.length) | 0], near = AB.LANDS.filter(l => l.r === 'north' || l.r === 'europe' || dockLvl() > (l.r === 'far' ? 2 : 1)), who = l => { CAST.envoy = [`${l.adj} envoy`, `from ${AB.ruler(l, S2(l.id), w.seed)}`]; CAST.envoy.v = AB.landIx(l.id) * 2; }, ask = (l, a, choice) => { who(l); snd('horn', 30); talk([...a.map(t => ['envoy', t]), { choice }], () => { }); }, o = (text, v, reply) => ({ text, flag: ['world', v], then: reply ? [['envoy', reply]] : [] });
  const angry = near.filter(l => S2(l.id).st === 'free' && S2(l.id).rel < -35), restless = near.filter(l => (S2(l.id).st === 'ruled' && (S2(l.id).town?.f || []).filter(u => u[0] !== 'villager').length < AB.guardFor(S2(l.id))) || (S2(l.id).st === 'vassal' && S2(l.id).rel < -10)), torn = near.filter(l => S2(l.id).st === 'ally').flatMap(l => l.foes.filter(f => S2(f)?.st === 'ally').map(f => [l, AB.landOf(f)])), kind = near.filter(l => S2(l.id).st === 'free' && S2(l.id).rel >= 30), pairs = near.flatMap(l => l.foes.map(f => [l, AB.landOf(f)])).filter(([a, b]) => near.includes(b) && S2(a.id).st !== 'ruled' && S2(b.id).st !== 'ruled'), r = Math.random();
  if (torn.length && r < 0.4) { const [a, b] = pickOne(torn); return ask(a, [`You call ${b.n} a friend. You call us a friend. We have fought them for ${AB.why(a.id, b.id)}.`, 'My ruler asks which of us you meant.'], [o(`${a.n}. Always`, `keep:${a.id}:${b.id}`, 'I’ll carry that home gladly.'), o(`${b.n}, if I must choose`, `keep:${b.id}:${a.id}`, 'Then we have nothing more to say.')]); }
  if (angry.length && r < 0.6) { const l = pickOne(angry), s = S2(l.id), n = Math.round((3 + s.pow) * (1 + foes().more)); snd('horn'); shutGates(); spawn({ natfoot: n, natbow: Math.ceil(n / (G.age > 3 ? 6 : 3)), ...(G.age > 3 ? { natgun: Math.ceil(n / 5) } : {}), ...(s.pow > 2.5 ? { nataxe: Math.round(s.pow / 2) } : {}) }, rand(-20, 20), -74, 5, () => ({ v: AB.landIx(l.id) * 2 })); s.rel = Math.min(-5, s.rel + 25); news(`${AB.ruler(l, s, w.seed)} has landed ${l.adj} soldiers in your valley`); return; }
  if (restless.length && r < 0.7) { const l = pickOne(restless); return ask(l, [`There are fires in the streets. ${l.n} remembers having its own crown.`], [o('Open the granaries: 120 food', `feed:${l.id}`), o('Put the rising down', `crush:${l.id}`), o('Let them go free', `free:${l.id}`, 'You would do that? …I don’t know how to carry news like this.')]); }
  if (kind.length && r < 0.85) { const l = pickOne(kind); return ask(l, [`${AB.ruler(l, S2(l.id), w.seed)} has watched you, and likes what there is to see.`, `Stand with us as an ally. Our ships beside yours. ${l.foes[0] ? `${AB.landOf(l.foes[0]).n} will hate it, which my ruler counts as a gift.` : ''}`], [o('We stand together', `pact:${l.id}`, 'Then it’s done. We’ll drink to it.'), o('Not today', `nopact:${l.id}`, 'I’ll find a softer way to say that.')]); }
  if (pairs.length) { const [a, b] = pickOne(pairs); return ask(a, [`We are at war with ${b.n}. The cause is ${AB.why(a.id, b.id)}.`, `My ruler asks for help, and will remember who gave it.`], [o('Take 80 gold and win it', `back:${a.id}:${b.id}`, 'You have a friend for this.'), o(`I stand with ${b.n}`, `word:${b.id}:${a.id}`, 'Then I hope your walls are as good as they look.'), o('It isn’t my war', `out:${a.id}:${b.id}`, 'It never is, until it is.')]); }
}
let taxT = 60, moorKey = '', moored = [];
function worldTick(dt) {
  const w = G.world; w.t += dt; for (const y of w.yard) y.t -= dt; for (const y of w.yard.filter(y => y.t <= 0)) { w.fleet[y.k]++; say(`${SHIPS[y.k].name} ready at the dock`); snd('done'); } w.yard = w.yard.filter(y => y.t > 0);
  taxT -= dt; if (taxT <= 0) { taxT = 60; let gold = 0, food = 0, wood = 0, stone = 0; for (const l of AB.LANDS) { const s = w.lands[l.id]; if (s.st === 'vassal') gold += Math.round(6 * s.pow); if (s.st === 'ruled') { const y = AB.yieldOf(s); gold += y.gold; food += y.food; wood += y.wood; stone += y.stone; } else if (s.town) delete s.town; if (s.st === 'free') { s.pow = Math.min(l.str * 1.5 + 1, s.pow + 0.015); s.rel += s.rel > 0 ? -0.4 : 0.6; } } if (gold) { G.gift({ gold, food, wood, stone }, true); say(`Tribute arrives: ${Object.entries({ gold, food, wood, stone }).filter(q => q[1]).map(([k, n]) => `+${n} ${k}`).join(', ')}`); } }
  if (G.dawn || G.trip || G.mode !== 'play' || busy() || saga.fighting() || steps()[G.step].ch < 1 || menu || G.place || G.down) return; w.next -= dt; if (w.next <= 0) { w.next = rand(130, 220); worldEvent(); }
}
/** Your ships lie at anchor in the river when they are home. */
function moor() { const d = G.builds.find(b => b.kind === 'dock' && !b.team && done(b)), f = G.world.fleet, list = d && !G.trip ? [...Array(f.warship).fill('warship'), ...Array(f.ship).fill('ship')].slice(0, 4) : [], key = list.join() + (d ? d.id : '') + JSON.stringify([G.world.look, G.world.refit]); if (key !== moorKey) { moorKey = key; for (const b of moored) scene.remove(b.m); moored = list.map((k, i) => { const z = d.z + (i % 2 ? -1 : 1) * (15 + Math.floor(i / 2) * 21), m = boatShape(k, 0, 1); scene.add(m); const x = riverX(z); m.position.set(x, 0.12, z); m.rotation.y = Math.atan2(riverX(z + 1) - riverX(z - 1), 2); return { m, i }; }); } for (const b of moored) { b.m.position.y = 0.12 + Math.sin(G.t * 0.8 + b.i) * 0.05; b.m.rotation.z = Math.sin(G.t * 0.6 + b.i * 2) * 0.012; trim(b.m, { yaw: b.m.rotation.y, v: 0, th: shown > G.t ? 0.5 : 0 }, { a: b.m.rotation.y + 0.5, s: 0.7 }, G.t + b.i, 0.05); } }
let shown = 0; // sails drop for a while when you change them, so you can see the new look

// Menus for the dock and the map
/** The shipyard: how your fleet looks and what it is fitted with. The ships moored by the dock change as you choose. */
const yardMenu = () => openMenu({ title: 'The shipyard', yard: 1, sub: () => G.world.fleet.ship + G.world.fleet.warship ? `Your flagship is the ${NAMES[G.world.look.name]}. She shows each change as you make it.` : 'Choose now, and every ship you build will wear it.', rows: () => { const k = G.world.look, R = G.world.refit, row = (t, f, s, n) => ({ t, s, f: () => { run('look', f, (k[f] + 1) % n); return true; } }); return [
  row('Sail colour', 'sail', DYES[k.sail][0], DYES.length), row('Mark on the sail', 'mark', MARKS[k.mark], MARKS.length), row('Painted hull', 'paint', DYES[k.paint][0], DYES.length), row('Figurehead', 'head', HEADS[k.head][1], HEADS.length), row('Shields on the rail', 'shields', k.shields ? 'Hung along both sides' : 'Stowed', 2),
  ...Object.entries(REFIT).map(([id, q]) => { const n = R[id], c = q.cost(n + 1); return { t: `${q.t}: level ${n} of 3`, s: n >= 3 ? 'The best there is' : `Next: ${q.gain}`, c: n >= 3 ? '' : costText(c), off: n >= 3, no: n < 3 && !canPay(c), f: () => { run('refit', id); return true; } }; }),
  row('Name of the flagship', 'name', NAMES[k.name], NAMES.length)]; } });
/** Older towns have their wall right on top of the river. Maren can move it back. */
const crowded = () => G.ring?.length > 0 && G.builds.filter(o => wally(o) && !o.team && !AB.away(o.x) && Math.abs(o.x - riverX(o.z)) < 19).length > 1;
const riverRow = b => crowded() ? [{ t: 'Move the town wall back', s: 'Gives the river front room. Free, and it keeps its strength', f: () => { run('wallback', b.id); return true; } }] : [];
const dockMenu = b => openMenu({ title: nameOf(b), sub: () => { const f = G.world.fleet; return `${f.ship} ${f.ship === 1 ? 'longship' : 'longships'}, ${f.warship} ${f.warship === 1 ? 'warship' : 'warships'}. Room for ${f.ship * 8 + f.warship * 14} soldiers.`; }, rows: () => [...Object.keys(SHIPS).map(k => { const q = SHIPS[k], y = G.world.yard.filter(y => y.k === k); return { t: `Build a ${q.name.toLowerCase()}`, s: q.age > G.age ? `Needs the ${AGES[q.age]}` : y.length ? `${y.length} on the slipway, ${Math.ceil(Math.min(...y.map(o => o.t)))} seconds` : q.text, c: costText(q.cost), off: q.age > G.age, no: !canPay(q.cost), f: () => { run('ship', k); return true; } }; }), ...riverRow(b), { t: 'Paint and fit your ships', s: 'Sails, marks, figureheads, rams and engines', f: () => { yardMenu(); return true; } }, { t: 'Open the world map', s: 'Choose where to sail. M opens it anywhere', f: () => { worldMenu(); return true; } }, ...better(b), raze(b)] });
/** Why B does nothing here. */
const noBuild = () => ({ sea: 'You can’t build at sea', guest: `You don’t rule ${AB.landOf(G.trip.land).n}, so you can’t build here. Press M to sail home` })[G.trip.phase] || 'Beat their ruler and take the town first. Then you can build here';
/** Places that are yours, one press away from the map. */
const ruledRows = () => AB.LANDS.filter(l => G.world.lands[l.id].st === 'ruled' && l.id !== G.trip?.land).map(l => { const n = G.trip ? '' : whyNot(l.id), f = G.world.lands[l.id].town?.f?.length; return { t: `Sail to ${l.n}`, s: n || `Yours. ${f ? `${f} of your people live there` : 'Nobody lives there yet'}`, off: !!n, f: () => { run(G.trip ? 'voyage' : 'visit', l.id, G.sel); } }; });
/** From abroad: home, or straight on to another place you rule. */
const travelMenu = () => openMenu({ title: 'Where to?', wide: 1, sub: () => `You are in ${AB.landOf(G.trip.land).n}. Everything you built here stays. Soldiers who came by ship leave with you, and the rest stay on guard.`, art: () => AB.chart(G.world, G.trip.land), rows: () => [{ t: 'Sail home', s: 'Back to the valley', f: () => { run('voyage', 'home'); } }, ...ruledRows()] });
const worldMenu = () => openMenu({ title: 'The world', wide: 1, sub: () => G.world.log.length ? `Latest: ${escText(G.world.log[G.world.log.length - 1])}.` : 'Real countries, old quarrels, and one road to all of them: the sea.', art: () => AB.chart(G.world), rows: () => [...ruledRows(), ...AB.REGIONS.map(([id, t, lv]) => { const ls = AB.LANDS.filter(l => l.r === id), own2 = ls.filter(l => G.world.lands[l.id].st !== 'free').length; return { t, s: dockLvl() < lv ? `Needs a level ${lv} dock` : ls.map(l => l.n).join(', '), c: own2 ? `${own2} of ${ls.length} yours` : '', f: () => { regionMenu(id); return true; } }; })] });
const regionMenu = id => openMenu({ title: AB.REGIONS.find(r => r[0] === id)[1], wide: 1, sub: 'Gold ring: pays you. Green: ally. Blue: yours. Red: hates you.', art: i => AB.chart(G.world, AB.LANDS.filter(l => l.r === id)[i]?.id, id), rows: () => [...AB.LANDS.filter(l => l.r === id).map(l => { const s = G.world.lands[l.id]; return { t: l.n, s: `${s.st === 'free' ? AB.mood(s.rel) : AB.STAND[s.st]}. Strength ${Math.round(s.pow)} of 10`, f: () => { landMenu(l.id); return true; } }; }), { t: 'Back to the world', f: () => { worldMenu(); return true; } }] });
const landMenu = id => { const l = AB.landOf(id); openMenu({ title: l.n, wide: 1, sub: () => { const s = G.world.lands[id], g = AB.garrison(l, s), names = a => a.map(q => AB.landOf(q).n).join(', '); return `${AB.ruler(l, s, G.world.seed)}. ${l.note}.<br>${s.st === 'free' ? AB.mood(s.rel) : AB.STAND[s.st]}. About ${g.natfoot + g.natbow + g.nataxe + 4} soldiers and ${g.ships} ships.<br>Quarrels with ${names(l.foes)}.${l.pals.length ? ` Friends with ${names(l.pals)}.` : ''}`; }, art: () => AB.chart(G.world, id, l.r), rows: () => { const s = G.world.lands[id], n = whyNot(id), men = boarding().length; return [
  ...(s.st === 'ruled' ? [{ t: 'Sail there and build', s: n || `Yours. Sends home ${Object.entries(AB.yieldOf(s)).filter(q => q[1]).map(([k, v]) => `${v} ${k}`).join(', ')} a minute${s.town?.f?.length ? `. ${s.town.f.length} settlers` : ''}`, off: !!n, f: () => { run('visit', id, G.sel); } }] : [{ t: s.st === 'free' ? 'Sail to war' : 'Break faith and attack', s: n || (men ? `${G.sel ? COMPANY[G.sel] : 'Your army'}: ${men} soldiers fit aboard` : 'No soldiers to take. You would go alone'), off: !!n, f: () => { run('sail', id, G.sel); } }]),
  ...(s.st === 'vassal' ? [{ t: 'Rule it yourself', s: 'They already kneel to you. Then you can sail there and build', f: () => { run('annex', id); return true; } }] : []),
  { t: 'Send gifts', s: 'They like you better for it', c: '60 gold', off: s.st === 'ruled', no: G.res.gold < 60, f: () => { run('present', id); return true; } },
  s.st === 'free' ? { t: 'Offer an alliance', s: s.rel < 40 ? 'They must be friendlier first' : 'Their ship sails with you', off: s.rel < 40, f: () => { run('pact', id); return true; } } : { t: s.st === 'ally' ? 'End the alliance' : 'Set them free', s: s.st === 'ally' ? 'They will take it badly' : 'They become your friends', f: () => { run('unbind', id); return true; } },
  { t: 'Back to the map', f: () => { regionMenu(l.r); return true; } }]; } }); };
/** What you are doing right now, for the corner of the screen and the marker. */
function goal() {
  if (VS.on) return VS.goal(); const T = G.trip; if (!T) return saga.active ? saga.goal() : steps()[G.step]; const l = AB.landOf(T.land), f = flagship(), left = T.boats.filter(b => b.team && !b.sink).length, wh = b => ({ x: b.x, z: b.z, y: ground(b.x, b.z) }), hull = f ? `Hull ${Math.ceil(f.hp / f.max * 100)}%, sails ${Math.round(Math.max(0, f.th) * 100)}%. ` : '';
  if (T.phase === 'sea') return { title: `The sea off ${l.n}`, hint: `${hull}${f && T.wind ? windWords(f.yaw, T.wind) + '. ' : ''}W and S set the sails, A and D steer. Click to hurl stones, 3 for your bow. Run up the beach to land, or sail back south to go home.`, obj: [{ label: 'Reach the shore', get: () => [0, 1] }, ...(T.total ? [{ label: 'Clear their ships', get: () => [T.sunk, T.total] }] : [])], at: () => { const e = left && f && T.boats.filter(b => b.team && !b.sink).sort((a, b) => dist(a, f) - dist(b, f))[0]; return e && dist(e, f) < 90 ? { ...wh(e), y: 9 } : { x: AB.FX, z: AB.coast(AB.FX), y: 6 }; } };
  const toShip = () => { const b = T.boats.filter(b => !b.team && !b.sink).sort((a, b) => dist(a, P) - dist(b, P))[0]; return b ? { ...wh(b), y: 6 } : { ...T.base, y: 6 }; };
  if (T.phase === 'guest') return { title: `${l.n} is beaten`, hint: 'Look around for as long as you like. Press M to sail home, or walk back to your ship and press E.', obj: [], at: toShip };
  if (T.phase === 'own') { const n = G.units.filter(u => AB.away(u.x) && u.kind === 'villager' && !u.dead).length; return { title: `${l.n}, your land`, hint: `B builds here. ${n ? `${n} settlers work and build.` : 'Train villagers at the stronghold to build for you.'} Leave ${NUM[AB.guardFor(G.world.lands[T.land])]} soldiers and nobody will rise against you. M sails you home or to your other lands.`, obj: [], at: toShip }; }
  const gate = G.builds.find(b => b.team && b.kind === 'gate' && AB.away(b.x)), open = !G.builds.some(b => b.team && b.kind === 'gate' && AB.away(b.x)); return { title: `The ${l.adj} shore`, hint: 'Strike the gate or the walls to break through, or bring a ram. Go back to your ship and press E to sail home.', obj: [{ label: 'Break into the town', get: () => [open || AB.townIn(P) ? 1 : 0, 1] }, { label: `Beat the ${l.title}`, get: () => [T.phase === 'won' ? 1 : 0, 1] }], at: () => T.phase === 'won' ? null : gate && !AB.townIn(P) ? wh(gate) : T.lord && alive(T.lord) ? T.lord : { x: AB.TOWN.x, z: AB.TOWN.z } };
}
/** Takes the shore and every boat away, without a word. Used when a game ends or another is loaded. */
function endTrip() { if (G.trip) for (const b of [...G.trip.boats]) dropBoat(b); G.trip = null; leaveLand(); P.byaw = undefined; }
// What the friend needs to see of the voyage
let sentWorld = '';
const worldRow = full => { const w = { ...G.world, hard: G.hard, t: 0, next: 150, yard: G.world.yard.map(y => ({ k: y.k, t: Math.ceil(y.t / 5) * 5 })), lands: Object.fromEntries(Object.entries(G.world.lands).map(([k, s]) => [k, { ...s, rel: Math.round(s.rel), pow: Math.round(s.pow * 10) / 10, ...(s.town ? { town: { b: s.town.b.map(r => [r[0], AB.FX, 0, 0, r[4], 1, r[6], 0, 0]), f: s.town.f.map(r => [r[0], AB.FX, 0, 0, null, 1, 0]) } } : {}) }])) }, t = JSON.stringify(w); if (!full && t === sentWorld) return {}; sentWorld = t; return { world: w }; };
const tripRow = () => G.trip && { l: AB.landIx(G.trip.land), p: G.trip.phase, b: [G.trip.base.x, G.trip.base.z].map(r2), n: [G.trip.sunk, G.trip.total], w: G.trip.wind ? [r2(G.trip.wind.a), r2(G.trip.wind.s)] : 0, s: G.trip.boats.map(b => [b.id, b.kind === 'warship' ? 1 : 0, b.x, b.z, b.yaw, b.v, b.hp, b.max, b.team, b.col, b.flag ? 1 : 0, b.sink || 0, b.th, b.pal ? 1 : 0].map(r2)) };
function applyTrip(t, full, world) {
  const l = t && AB.LANDS[t.l]; if (world && t) G.world = AB.mendWorld(world); if (!l || !Array.isArray(t.s) || !Array.isArray(t.b) || !t.b.every(Number.isFinite)) { if (G.trip) { endTrip(); const h = homeSpot(); Object.assign(P, { x: h.x + 1.4, z: h.z + 1.4, vy: 0 }); P.y = ground(P.x, P.z); } return; }
  const T = G.trip, phase = ['sea', 'shore', 'won', 'own', 'guest'].includes(t.p) ? t.p : 'sea'; if (!T || T.land !== l.id) { endTrip(); enterLand(l.id); G.hawk = null; closeMenu(); cancelPlace(); G.trip = { land: l.id, phase, boats: [], base: { x: t.b[0], z: t.b[1], yaw: 0 }, sunk: 0, total: 0 }; if (!full && phase === 'sea') { P.yaw = 0; P.pitch = 0; } }
  const N = G.trip, was = T ? N.phase : phase; N.phase = phase; N.base = { x: t.b[0], z: t.b[1], yaw: 0 }; N.wind = Array.isArray(t.w) && t.w.every(Number.isFinite) ? { a: t.w[0], s: clamp(t.w[1], 0.3, 2) } : null; N.sunk = num(t.n?.[0]); N.total = num(t.n?.[1]); const seen = new Set();
  for (const q of t.s) { if (!Array.isArray(q) || !q.every(Number.isFinite)) continue; const [id, k, x, z, yaw, v, hp, max, team, col, flag, sink, th, pal] = q; seen.add(id); let b = N.boats.find(o => o.id === id); if (b && b.col !== col) { dropBoat(b); b = null; } if (!b) { b = addBoat(k ? 'warship' : 'ship', x, z, yaw, { team, col }); b.id = id; } Object.assign(b, { tx: x, tz: z, tyaw: yaw, v, hp, max, team, flag: !!flag, th, pal: pal ? 1 : 0 }); if (sink && !b.sink) b.sink = sink; if (Math.hypot(b.x - x, b.z - z) > 14) { b.x = x; b.z = z; b.yaw = yaw; } }
  for (const b of [...N.boats]) if (!seen.has(b.id)) dropBoat(b);
  if (was === 'sea' && phase === 'shore' && !full) { Object.assign(P, { x: N.base.x + 1.4, z: N.base.z + 1.4, vx: 0, vz: 0, vy: 0 }); P.y = ground(P.x, P.z); P.yaw = Math.atan2(-(AB.TOWN.x - P.x), -(AB.TOWN.z - P.z)); }
}

// ---------- Finds: resources never run out, but new ones have to be looked for ----------
const REACH = { bush: [55, 125], stone: [62, 125], gold: [72, 150], iron: [72, 150] }, ORE = ['stone', 'gold', 'iron']; let findT = 0, lookT = 0, scoutT = {};
const inSight = (x, z, r) => !G.trip && G.mode !== 'title' && heroes().some(h => Math.hypot(h.x - x, h.z - z) < r);
/** One new find, on open ground, away from the town and out of sight. */
function newFind(type) {
  const free = nodes.list.filter(q => q.spare && q.type === type && q.amount <= 0 && !G.units.some(u => u.node === q)), out = nodes.list.reduce((k, q) => k + (q.rich && q.type === type && q.amount > 0 ? 1 : 0), 0) < nodes.rich[type], n = (out && free.find(q => q.rich)) || free.find(q => !q.rich); if (!n) return null; const [a, b] = n.rich ? [165, 268] : REACH[type];
  for (let i = 0; i < 80; i++) { const t = rand(6.283), d = Math.sqrt(rand(a * a, b * b)), x = G.hall.x + Math.sin(t) * d, z = G.hall.z + Math.cos(t) * d; if (!W.open(x, z, 2) || W.slopeAt(x, z) > 0.55 || inSight(x, z, 45) || G.obst.some(o => edge(o, x, z) < 5)) continue; let clear = true; for (const q of nodes.near(x, z)) if (Math.hypot(q.x - x, q.z - z) < q.r + 2.6) { clear = false; break; } if (!clear) continue; nodes.place(n, x, z, n.rich ? nodes.full(n) : undefined, ORE.includes(type)); return n; } return null;
}
/** A new story scatters its own resources. Only the ones beside the camp stay put. */
function scatter() { for (const n of nodes.list) if (!n.spare && !n.start && n.type !== 'tree') nodes.remove(n, false); for (const t in REACH) for (let i = nodes.count(t); i < nodes.goal[t] + nodes.rich[t]; i++) newFind(t); }
const compass = (x, z) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(Math.atan2(x, -z) / (Math.PI / 4) + 8) % 8];
const known = t => nodes.list.some(n => n.type === t && n.amount > 0 && !n.hidden);
function findsTick(dt) {
  lookT -= dt; if (lookT <= 0) { lookT = 0.4; for (const n of nodes.list) if (n.hidden && n.amount > 0 && inSight(n.x, n.z, 24)) { n.hidden = false; snd('done'); say(n.rich ? `You found a rich seam of ${n.type}. Build a storehouse near it to save the walk` : `You found ${n.type}. Your people can work it now`); } }
  findT -= dt; if (findT > 0) return; findT = 4; for (const t in REACH) if (!(G.dawn && (t === 'gold' || t === 'iron')) && nodes.count(t) < nodes.goal[t] + nodes.rich[t]) newFind(t);
  if (nodes.count('tree') < nodes.goal.tree) for (let i = 0, k = 0; i < 60 && k < 2; i++) { const n = nodes.list[(Math.random() * nodes.list.length) | 0]; if (n.type !== 'tree' || n.amount > 0 || dist(n, G.hall) < 58 || inSight(n.x, n.z, 45) || G.obst.some(o => edge(o, n.x, n.z) < 3)) continue; nodes.restore(n); k++; }
  if (G.auto.town && G.step >= 5) for (const t of ORE) { if (known(t) || (G.dawn && t !== 'stone') || (t === 'iron' && G.age < 2)) { scoutT[t] = 0; continue; } scoutT[t] = (scoutT[t] || 0) + 4; if (scoutT[t] < 180) continue; scoutT[t] = 0; const n = nodes.list.filter(q => q.type === t && q.amount > 0).sort((a, b) => dist(a, G.hall) - dist(b, G.hall))[0]; if (n) { n.hidden = false; say(`${G.dawn ? 'The children' : 'Maren’s scouts'} found ${t} to the ${compass(n.x - G.hall.x, n.z - G.hall.z)}`); } }
}

// ---------- Places beyond the old valley ----------
const LOOT = { mere: { gold: 160, food: 120 }, watch: { iron: 150, stone: 120 }, stones: { gold: 240 }, cut: { gold: 140, food: 160, wood: 120 }, pike: { iron: 180, gold: 120 }, wolf: { gold: 200, stone: 160 } }, chests = {};
for (const s of W.PLACES) {
  const at = (n, dx, dz, rot, box) => prop(n, s.x + dx, s.z + dz, rot, box);
  if (s.kind === 'camp') { for (const a of [0.4, 1.7, 2.9, 4.4]) at('tent', Math.sin(a) * 8, Math.cos(a) * 8, a + Math.PI, [1.5, 1.5]); at('fire', 0, 0, 0, [0.6, 0.6]); baseFires.push({ x: s.x, z: s.z, s: 1, y: heightAt(s.x, s.z) + 0.25 }); for (let i = 0; i < 9; i++) { const a = 0.9 + i * 0.55; at('ashwall', Math.sin(a) * 15, Math.cos(a) * 15, a, [2.6, 0.5]); } }
  else if (s.id === 'stones') { for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, m = new THREE.Mesh(ART.ok ? artGeo('nf_stone') : new THREE.DodecahedronGeometry(1.1), ART.ok ? SOLID : new THREE.MeshStandardMaterial({ color: 0x8b8a86 })), h = 1.7 + (i * 7 % 5) * 0.28, x = s.x + Math.sin(a) * 8.5, z = s.z + Math.cos(a) * 8.5, down = i === 4; m.scale.set(0.62, h, 0.42); m.position.set(x, heightAt(x, z) - 0.2, z); m.rotation.set(down ? 1.35 : (i % 3 - 1) * 0.07, a, (i % 4 - 1.5) * 0.05); m.castShadow = m.receiveShadow = true; fixed.add(m); solid.push({ x, z, rot: a, hx: 0.9, hz: 0.7 }); } }
  else { if (s.id === 'mere') { const m = at('shrine', -8, 2, 1.2, [1.3, 0.8]); m.scale.setScalar(1.25); m.position.y -= 0.7; m.rotation.z = 0.06; } else { const m = at('ashtower', 5, -3, 0.5, [1.9, 1.9]); m.rotation.z = 0.12; m.position.y -= 1.5; } for (const [dx, dz, r, sink] of [[-6, -6, 0.2, 1.1], [-1, 8, 0, 1.6], [7, 6, 0.4, 1.9], [3, 9, 1.4, 1.2]]) { const q = at('ashwall', dx, dz, r, [2, 0.5]); q.position.y -= sink * 0.6; q.rotation.z = 0.08 * (dx % 3); } }
  const c = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x5b3d22, roughness: 0.8 }), brass = new THREE.MeshStandardMaterial({ color: 0xb98a35, metalness: 0.7, roughness: 0.4 }), part = (w, h, d, y, m, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(0, y, z); q.castShadow = true; return q; };
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.3); lid.add(part(1.04, 0.2, 0.66, 0.1, wood, 0.3), part(0.1, 0.22, 0.69, 0.1, brass, 0.3)); c.add(part(1, 0.5, 0.62, 0.25, wood), part(0.1, 0.52, 0.65, 0.25, brass), lid); s.cx = s.x - 2.6; s.cz = s.z - 2.4; c.position.set(s.cx, heightAt(s.cx, s.cz), s.cz); c.rotation.y = 0.5; fixed.add(c); chests[s.id] = lid;
}
const chestNear = h => !G.dawn && W.PLACES.find(s => !G.world.places?.[s.id] && Math.hypot(h.x - s.cx, h.z - s.cz) < 2.6);
let placeT = 0;
/** Camps fill with fighters when somebody comes near, and are named the first time. */
function placesTick(dt) {
  for (const s of W.PLACES) chests[s.id].rotation.x = lerp(chests[s.id].rotation.x, G.world.places?.[s.id] ? -1.9 : 0, Math.min(1, dt * 4));
  if (net.guest || G.dawn || G.trip || !live() || (placeT -= dt) > 0) return; placeT = 0.7;
  for (const s of W.PLACES) { const d = Math.min(...heroes().map(h => Math.hypot(h.x - s.x, h.z - s.z))); if (d > 75) { if (d > 130) for (const u of G.units) if (u.place === s.id && !u.dead) { u.hp = 0; u.dead = 7.9; } continue; }
    if (d < 34 && !G.seen['at' + s.id]) { G.seen['at' + s.id] = 1; say(G.world.places?.[s.id] ? s.n : s.kind === 'camp' ? `${s.n}. Clear it out and take what they stole` : `${s.n}. Somebody left a chest here`); }
    if (G.world.places?.[s.id] || G.units.some(u => u.place === s.id) || (s.held && G.t - s.held < 240)) continue; s.held = G.t; const f = foes(), k = Math.round((s.kind === 'camp' ? 5 + G.age * 2 : 2 + G.age) * (1 + f.more)), L = Array.from({ length: k }, (_, i) => i === 0 && s.kind === 'camp' && G.age > 0 ? 'captain' : ['raider', 'ashbow', 'raider', G.age > 1 ? 'shield' : 'raider', G.age > 1 ? 'berserker' : 'raider'][i % 5]);
    for (const kind of L) { const a = rand(6.283), p = { x: s.x + Math.sin(a) * rand(3, 11), z: s.z + Math.cos(a) * rand(3, 11) }; collide(p, 0.5); addUnit(kind, p.x, p.z, { home: { ...p }, place: s.id }); } }
}

// Deer
function herd() { for (const d of G.deer) scene.remove(d.m.root); G.deer = []; const spots = [[42, 34], [-46, 40], [-30, 62], [38, -58], [-58, 8], [-50, -48]]; for (const [x, z] of spots) for (let i = 0; i < 2; i++) { const m = deer(); scene.add(m.root); G.deer.push({ m, x: x + rand(-4, 4), z: z + rand(-4, 4), y: 0, yaw: rand(6), t: rand(5), ph: 0, sp: 0 }); } }
function hitDeer(d, me = P) { if (net.guest) return; d.dead = 0.01; mark(me); snd('hit', me); const hd = G.dawn ? G.dawn.way === 'trade' ? 13 : 10 : 0; G.gift({ food: G.dawn ? 40 : 60, ...(hd ? { hide: hd } : {}) }); G.hand.food += 60; if (hd) G.hand.hide = (G.hand.hide || 0) + hd; }
function deerTick(dt) { for (const d of G.deer) { const r = d.m.root; if (d.dead) { d.dead += dt; r.rotation.z = Math.min(1.5, d.dead * 4); if (d.dead > 5) { r.visible = false; if (d.dead > 120) { d.dead = 0; r.visible = true; r.rotation.z = 0; } } continue; } const h = heroes().reduce((a, b) => dist(d, b) < dist(d, a) ? b : a), near = dist(d, h); if (near < 11 && !(h === P && G.hawk)) { d.yaw = Math.atan2(d.x - h.x, d.z - h.z) + Math.sin(G.t * 2) * 0.3; d.sp = 6.4; d.t = 1.5; } else { d.t -= dt; if (d.t < 0) { d.t = rand(3, 8); d.sp = Math.random() < 0.5 ? 0 : 1; d.yaw += rand(-1.5, 1.5); } } d.x += Math.sin(d.yaw) * d.sp * dt; d.z += Math.cos(d.yaw) * d.sp * dt; if (d.sp && collide(d, 0.5) || Math.abs(d.x - riverX(d.z)) < 12 || Math.hypot(d.x, d.z) < 26) d.yaw += dt * 5; d.y = heightAt(d.x, d.z); d.ph += d.sp * dt * 2.4; r.position.set(d.x, d.y, d.z); r.rotation.y = d.yaw; d.m.legs.forEach((l, i) => l.rotation.x = Math.sin(d.ph + (i % 3 ? 3.1 : 0)) * (d.sp ? 0.6 : 0)); } }

// ---------- Player ----------
const held = {}; for (const t of ['axe', 'pick', 'hammer', 'sword', 'bow', 'musket', 'fist', 'flintaxe', 'club', 'flintspear']) { held[t] = viewHand(t === 'fist' ? null : t); held[t].visible = false; held[t].scale.setScalar(t === 'bow' ? 0.9 : t === 'musket' ? 0.86 : 0.74); held[t].traverse(o => { o.castShadow = false; }); cam.add(held[t]); }
const off = viewHand(null); cam.add(off); let toolNow = 'axe';
const fwd = () => new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
function aim(max = 260) { const o = cam.position, d = fwd(); for (let t = 1; t < max; t += t < 30 ? 0.35 : 1.2) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < Math.max(heightAt(x, z), 0)) return { x, z, t }; } return { x: o.x + d.x * 12, z: o.z + d.z * 12, t: 12 }; }
function lookScore(x, y, z, r) { const v = new THREE.Vector3(x - cam.position.x, y - cam.position.y, z - cam.position.z), d = v.length(); return { d, a: Math.acos(clamp(v.normalize().dot(fwd()), -1, 1)) - Math.atan2(r, d) }; }
function focusNode(me = P) { let b = null, bs = 9; for (const n of nodes.near(me.x, me.z)) { const d = dist(n, me) - n.r; if (d > 2.3) continue; const yaw = Math.atan2(-(n.x - me.x), -(n.z - me.z)) - me.yaw, a = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))); if (a < 0.75 && a + d * 0.2 < bs) { bs = a + d * 0.2; b = n; } } return b; }
function focusBuild(range = 3, me = P) { let b = null, bd = range; const f = dirOf(me); for (const o of G.obst) { const d = edge(o, me.x, me.z); if (d < bd && (edge(o, me.x + f.x * 1.5, me.z + f.z * 1.5) < d || d < 0.4)) { bd = d; b = o.b; } } return b; }
function focusUnit(range = 4.2) { let b = null, bs = 0.32; for (const u of G.units) if (!u.team && !u.dead) { const s = lookScore(u.x, u.y + 1.2, u.z, 0.45); if (s.d < range && s.a < bs) { bs = s.a; b = u; } } return b; }
/** Someone too hurt to go on fighting. One press ends it. */
const canEnd = (u, h) => u.team && alive(u) && !u.calm && !u.mach && !u.aboard && !U[u.kind].beast && !['aldric', 'ruler', 'warlord'].includes(u.kind) && u.hp <= u.max * 0.28 && dist(u, h) < 2.9;
function toEnd() { if (P.slot !== 2 || seaAt() || VS.on) return null; let b = null, bs = 0.55; for (const u of G.units) if (canEnd(u, P)) { const s = lookScore(u.x, u.y + 1.1, u.z, 0.5); if (s.a < bs) { bs = s.a; b = u; } } return b; }
/** An enemy reads the blow coming: some block it, quick ones slip aside. */
function reads(u, me, heavy) {
  const w = foes().wit; if (!w || u.mach || u.open > 0 || u.kind === 'shield' || G.t < (u.reads || 0) || front(u, me) < 0.2) return null; if (Math.random() > w * (u.wind > 0 ? 0.12 : 0.42)) return null; u.reads = G.t + rand(1.6, 2.8);
  if (['berserker', 'ashbow', 'natbow', 'natgun', 'ashgun', 'firebrand'].includes(u.kind)) { const s = Math.random() < 0.5 ? 1 : -1, n = Math.max(0.1, dist(u, me)); u.slip = { x: -(u.z - me.z) / n * s * 7 + (u.x - me.x) / n * 3, z: (u.x - me.x) / n * s * 7 + (u.z - me.z) / n * 3, t: 0.26 }; return 'dodge'; }
  if (heavy) { u.open = 1.1; u.jolt = 0.25; return 'break'; } return 'block';
}
function strike(me = P) {
  const tool = me.slot === 1, reach = tool ? 2.4 : 3.1, base = (tool ? 9 : 24) * (1 + 0.2 * (upOf(me.team).steel || 0)); let hit = VS.strike(me, reach, base, tool);
  for (const u of G.units) if (u.team !== me.team && alive(u) && !u.calm && dist(u, me) - (U[u.kind].r || 0) < reach) { const a = Math.atan2(-(u.x - me.x), -(u.z - me.z)) - me.yaw; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < (tool ? 0.5 : 0.85)) { const rd = reads(u, me, !tool && me.combo === 2); if (rd === 'dodge') { snd('swing', u); hit = true; continue; }
    hurt(u, base * (me.combo === 2 ? 1.5 : 1) * (rd === 'block' ? 0.2 : 1), me, rd || Math.random() < 0.3 ? 'clang' : 'hit', { heavy: !tool && me.combo === 2 }); if (rd === 'block') { u.cd = Math.min(u.cd, 0.25); u.jolt = 0; hit = true; if (tool) break; continue; }
    u.reel = G.t - (u.reelT || -9) < 1.6 ? (u.reel || 0) + 1 : 1; u.reelT = G.t; if (u.reel > [99, 3, 1, 1][G.hard]) { hit = true; if (tool) break; continue; } // hit after hit stops holding them still
    if (!['aldric', 'brute', 'captain'].includes(u.kind) && !u.mach && (u.kind !== 'shield' || u.open > 0)) { u.wind = 0; u.cd = Math.max(u.cd, 0.45); } hit = true; if (tool) break; } }
  if (!hit) for (const d of G.deer) if (!d.dead && dist(d, me) < reach + 0.3) { hitDeer(d, me); return; }
  if (hit) return mark(me); const b = focusBuild(2.4, me);
  if (b && b.team !== me.team) { hurt(b, base * 1.2, me); return mark(me); }
  if (!tool || VS.on) return; if (b && (!done(b) || b.hp < b.max)) { snd('build', me); puff(me.x + dirOf(me).x * 1.6, me.y + 1.3, me.z + dirOf(me).z * 1.6, 5, 0.7, 0.55, 0.35, 1.5, 0.07); if (done(b)) b.hp = Math.min(b.max, b.hp + 25); else setProg(b, b.prog + 1.7 / B[b.kind].time); return; }
  const n = focusNode(me); if (!n) return; const k = W.GAIN[n.type], got = nodes.take(n, G.dawn ? G.dawn.axe ? 4 : 2 : { tree: 5, bush: 5, stone: 5, gold: 4, iron: 4 }[n.type], n.x - me.x, n.z - me.z); G.res[k] += got; G.hand[k] += got; tell(me, `+${got} ${k}`); snd({ tree: 'chop', bush: 'pick', stone: 'mine', gold: 'mine', iron: 'mine' }[n.type], me); if (n.type === 'tree' && n.amount <= 0) setTimeout(() => snd('fell', me), 900);
  const f = dirOf(me), c = { tree: [0.72, 0.55, 0.34], bush: [0.3, 0.5, 0.25], stone: [0.6, 0.6, 0.58], gold: [0.95, 0.75, 0.25], iron: [0.55, 0.35, 0.28] }[n.type]; puff(me.x + f.x * 1.3, me.y + 1.35 + f.y, me.z + f.z * 1.3, 9, ...c, 2, 0.07);
}
function hitmark() { $('#cross').classList.add('hit'); setTimeout(() => $('#cross').classList.remove('hit'), 130); }
function playerTick(dt) {
  if (P.hp <= 0) return; P.hurtT += dt; if (P.hurtT > 6 && !net.guest) P.hp = Math.min(P.max, P.hp + dt * 5); P.max = 100 + 15 * (G.up.mail || 0);
  const tx = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0), ty = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0); P.yaw += tx * dt * 1.9; P.pitch = clamp(P.pitch + ty * dt * 1.4, -1.5, 1.5);
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + stick.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), wx = mx * c + mz * s, wz = -mx * s + mz * c;
  if (seaAt()) helm(dt, mx, mz);
  else if (G.hawk) { const h = G.hawk, sp = 34 * (keys.ShiftLeft ? 2 : 1), hx = AB.away(P.x) ? AB.FX : 0; h.x = clamp(h.x + wx * sp * dt, hx - (hx ? 170 : 270), hx + (hx ? 170 : 270)); h.z = clamp(h.z + wz * sp * dt, hx ? -170 : -270, hx ? 170 : 270); h.t = Math.min(1, h.t + dt * 2.2); }
  else {
    const wet = P.y < -0.12, run = (keys.ShiftLeft || keys.ShiftRight || stick.run) && l > 0.1 && P.st > 1 && !P.block && !P.draw; P.st = clamp(P.st + (run ? -13 : P.block ? 3 : 17) * dt, 0, 100); const sp = (run ? 7.6 : 4.6) * (wet ? 0.55 : 1) * (P.block || P.draw ? 0.5 : 1);
    P.vx = lerp(P.vx || 0, wx * sp, Math.min(1, dt * 11)); P.vz = lerp(P.vz || 0, wz * sp, Math.min(1, dt * 11)); const px = P.x, pz = P.z; P.x += P.vx * dt; P.z += P.vz * dt; collide(P, 0.38); barred(P, px, pz, P.team, true);
    const g = ground(P.x, P.z); P.vy -= 19 * dt; P.y += P.vy * dt; const air = P.y > g + 0.06; if (P.y <= g || (P.vy <= 0 && P.y < g + 0.35 && !P.jumped)) { P.y = lerp(P.y, g, P.y < g ? 1 : 0.6); P.vy = 0; P.jumped = false; if (keys.Space) { P.vy = 6.6; P.jumped = true; } }
    const v = Math.hypot(P.vx, P.vz); if (!air || !P.jumped) { P.bob += v * dt * 1.75; if (Math.floor(P.bob / Math.PI) !== P.bl && v > 1) { P.bl = Math.floor(P.bob / Math.PI); sfx(wet ? 'splash' : 'step'); if (wet) puff(P.x, 0.05, P.z, 5, 0.8, 0.9, 0.95, 1.4, 0.1); } } P.v = v;
  }
  // Hands
  P.cd -= dt; P.swing = Math.max(0, P.swing - dt * (P.slot === 1 ? 2.3 : 2.6)); const want = mouse.l && !menu && !G.place && !G.hawk; const guard = P.block; P.block = mouse.r && P.slot === 2 && !G.hawk && !G.place; if (P.block && !guard) P.blockAt = G.t;
  if (P.slot === 1) { const b = focusBuild(2.4), n = focusNode(); toolNow = b && (!done(b) || b.hp < b.max) && !b.team ? 'hammer' : n && (n.type === 'stone' || n.type === 'gold' || n.type === 'iron') ? 'pick' : 'axe'; } else toolNow = P.slot === 2 ? 'sword' : P.slot === 4 ? 'musket' : 'bow'; if (G.dawn) toolNow = P.slot === 1 ? G.dawn.axe ? 'flintaxe' : 'fist' : P.slot === 2 ? 'club' : G.dawn.n < 2 ? 'flintspear' : 'bow'; if (P.slot === 4 && !hasGun()) P.slot = 2; const loading = P.gunT > 0; P.gunT = Math.max(0, (P.gunT || 0) - dt); if (loading && !P.gunT && P.slot === 4) sfx('ui');
  if (P.slot === 4) { P.draw = lerp(P.draw, mouse.r && !menu && !G.place && !P.gunT ? 1 : 0, Math.min(1, dt * 9)); if (want && !P.gunT && P.cd <= 0) { const f = fwd(), e = P.draw > 0.6 ? 0.002 : 0.014, go = [cam.position.x + f.x * 0.9, cam.position.y - 0.05 + f.y * 0.9, cam.position.z + f.z * 0.9, (f.x + rand(-e, e)) * LEAD, (f.y + rand(-e, e)) * LEAD + 0.6, (f.z + rand(-e, e)) * LEAD]; if (net.guest) send('shot', ...go.map(r2)); arrow(...go, 0, gunHit(), P, 1); muzzle(go[0] + f.x * 0.6, go[1] - 0.12 + f.y * 0.6, go[2] + f.z * 0.6, f.x, f.z); sfx('musket'); emit('s', 'musket', r2(P.x), r2(P.z), 0); P.gunT = gunLoad(); P.cd = 0.4; P.kick = 1; } }
  else if (P.slot === 3) { if (want && P.cd <= 0) P.draw = Math.min(1, P.draw + dt * 1.25); else if (P.draw > 0) { if (P.draw > 0.2 && !menu) { const f = fwd(), v = 17 + 30 * P.draw; const sp = toolNow === 'flintspear' ? 1 : 0, go = [cam.position.x + f.x * 0.6, cam.position.y - 0.08 + f.y * 0.6, cam.position.z + f.z * 0.6, f.x * v, f.y * v + 0.7, f.z * v]; if (net.guest) send('arrow', ...go.map(r2), r2(P.draw)); arrow(...go, 0, (8 + 30 * P.draw) * (1 + 0.2 * (upOf(0).steel || 0)) * (sp ? 1.5 : 1), P); sfx(sp ? 'swing' : 'bow'); emit('s', 'bow', r2(P.x), r2(P.z), 0); P.cd = sp ? 0.9 : 0.35; P.kick = 1; } P.draw = 0; } }
  else if (seaAt()) { P.draw = 0; if (want && P.cd <= 0) { const a = seaAim(); P.cd = 2.6; P.kick = 1; run('stone', a.x, a.z); } }
  else { P.draw = 0; if (want && P.cd <= 0 && !P.block) { P.combo = P.cd > -0.5 ? ((P.combo || 0) + 1) % 3 : 0; P.cd = P.slot === 1 ? 0.52 : 0.46; P.swing = 1; P.struck = false; sfx('swing'); } if (P.swing > 0 && P.swing < 0.62 && !P.struck) { P.struck = true; if (net.guest) send('strike', pose()); else strike(); } }
  if (G.torn !== undefined) G.torn -= dt;
}
/** A foundry gives you, and your friend, a musket. */
const hasGun = (t = 0) => VS.on ? VS.gun(t) : G.age > 3 && G.count('foundry') > 0, gunLoad = () => VS.on ? 3 : best('foundry', 'load'), gunHit = (t = 0) => 105 * (1 + 0.12 * (upOf(t).steel || 0));
let pushed = 0;
function camera(dt) {
  if (G.mode === 'title' || (G.mode === 'card' && G.intro)) { const a = G.t * 0.035 + 0.5; cam.position.set(Math.sin(a) * 27, 11 + Math.sin(G.t * 0.1) * 1.5, 9 + Math.cos(a) * 27); cam.lookAt(-3, 5.5, 4); for (const k in held) held[k].visible = false; off.visible = false; return; }
  const bob = Math.sin(P.bob * 2) * 0.028 * Math.min(1, (P.v || 0) / 5), ex = P.x, ey = P.y + 1.66 + bob, ez = P.z;
  if (G.hawk) { const h = G.hawk, t = smooth(0, 1, h.t); cam.position.set(lerp(ex, h.x + Math.sin(P.yaw) * 24, t), lerp(ey, Math.max(heightAt(h.x, h.z), 2) + 34, t), lerp(ez, h.z + Math.cos(P.yaw) * 24, t)); cam.rotation.set(lerp(P.pitch, -0.95 + P.pitch * 0.35, t), P.yaw, 0); }
  else { cam.position.set(ex + Math.cos(P.yaw) * Math.sin(P.bob) * 0.02, ey, ez - Math.sin(P.yaw) * Math.sin(P.bob) * 0.02); cam.rotation.set(P.pitch, P.yaw, 0); }
  cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 0.3);
  if (menu?.yard && moored[0]) { shown = G.t + 2; const m = moored[0].m.position; if (menu.eye === undefined) { let best = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; let w = 0; for (let r = 4; r <= 18; r += 2) w = Math.max(w, heightAt(m.x + Math.sin(a) * r, m.z + Math.cos(a) * r) - (2 + r * 0.25)); w += 0.6 * Math.abs(Math.cos(a - moored[0].m.rotation.y - 0.6)) * 0.5; if (w < best) { best = w; menu.eye = a; } } }
    const a = menu.eye + Math.sin(G.t * 0.35) * 0.22; cam.position.set(m.x + Math.sin(a) * 17, 6.6, m.z + Math.cos(a) * 17); cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 2); cam.lookAt(m.x, 4.6, m.z); cam.rotateY(-0.24); }
  if (G.camHold) { const h = G.camHold; cam.position.set(h.x, h.y, h.z); cam.lookAt(h.tx, h.ty, h.tz); } // used by the picture tests
  const fov = 70 - P.draw * (P.slot === 4 ? 28 : 14) + (keys.ShiftLeft && (P.v || 0) > 6 ? 5 : 0); if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 8)); cam.updateProjectionMatrix(); }
  const show = G.mode !== 'talk' && !G.hawk && !G.place && P.hp > 0 && !(seaAt() && P.slot < 3); for (const k in held) held[k].visible = show && k === toolNow; off.visible = show && P.slot > 2; const h = held[toolNow], sx = Math.sin(P.bob) * 0.012, sy = Math.abs(Math.cos(P.bob)) * 0.014 + Math.sin(G.t * 1.5) * 0.003; P.kick = Math.max(0, (P.kick || 0) - dt * 5);
  if (toolNow === 'bow') { h.position.set(-0.06 + sx, -0.2 - sy, -0.62); h.rotation.set(0, 0.1, -0.3); off.position.set(0.05 + P.draw * 0.02 + sx, -0.19 - sy, -0.42 + P.draw * 0.2 + P.kick * 0.1); off.rotation.set(0.1, 0.5, 0); }
  else if (toolNow === 'flintspear') { off.visible = false; h.position.set(0.27 + sx, -0.17 + P.draw * 0.07 - sy, -0.5 + P.draw * 0.16 - P.kick * 0.3); h.rotation.order = 'ZXY'; h.rotation.set(-0.8 + P.draw * 0.05 + P.kick * 0.25, 0.04, -2.6); h.children[1].visible = !(P.cd > 0.05); }
  else if (toolNow === 'musket') { const L = gunLoad(), q = P.gunT > 0 ? 1 - P.gunT / L : 1, low = P.gunT > 0 ? smooth(0, 0.16, q) * (1 - smooth(0.86, 1, q)) : 0, ram = low * Math.max(0, Math.sin(q * 22)), a = P.draw, k = P.kick; h.children[0].visible = a < 0.35; // lower it, ram the shot home, bring it back up
    h.position.set(lerp(0.17, 0.004, a) + sx - low * 0.05, lerp(-0.2, -0.128, a) - sy * (1 - a) - low * 0.16, lerp(-0.3, -0.24, a) + k * 0.1); h.rotation.set(k * 0.09 + low * 0.75, 0.05 * (1 - a) + low * 0.3, low * 0.35); off.position.set(lerp(0.1, -0.02, a) + sx - low * 0.12, lerp(-0.25, -0.18, a) - sy * (1 - a) + low * 0.05 - ram * 0.16, lerp(-0.86, -0.8, a) + k * 0.1 + low * 0.2 + ram * 0.05); off.rotation.set(0.1 + low * 0.6, 0.5, 1.2); }
  else {
    const p = 1 - P.swing, on = P.swing > 0, w = on ? (p < 0.38 ? p / 0.38 : 1 - (p - 0.38) / 0.62) : 0, back = on && p < 0.2 ? Math.sin(p / 0.2 * Math.PI) : 0;
    if (P.slot === 2) { const dir = P.combo === 1 ? -1 : 1; if (P.block) { h.position.set(0.1, -0.12, -0.42); h.rotation.set(0.15, 0.3, 1.25); } else { h.position.set(0.3 - w * 0.34 * dir * (dir > 0 ? 1 : 0.5) + sx, -0.27 + w * 0.12 - sy, -0.5 - w * 0.12); h.rotation.set(0.05 - w * 0.85 + back * 0.4, 0.12 + w * 0.95 * dir, w * 0.8 * dir); } }
    else { h.position.set(0.28 - w * 0.12 + sx, -0.28 + back * 0.12 + w * 0.05 - sy, -0.5 - w * 0.1); h.rotation.set(0.15 - w * 1.15 + back * 0.7, 0.12 + w * 0.25, w * 0.15); }
  }
}
function fall() { P.hp = 0; G.down = 3.2; G.hawk = null; closeMenu(); cancelPlace(); card(`<h2>You fall</h2><p>Hands drag you back toward the firelight. The hearth pays for it: a fifth of your stores are gone.</p>`, () => { if (net.guest) send('do', 'rise'); else RES.forEach(r => G.res[r] = Math.floor((G.res[r] || 0) * 0.8)); P.hp = P.max; const at = safeSpot(); P.x = at.x; P.z = at.z; P.y = ground(at.x, at.z); P.hurtT = 0; G.down = 0; }, false, true); }
function gameOver() { card('<h2>The hearth goes out</h2><p>The hall is burning, and there is no one left to carry the coal. Return to your last save and try again.</p>', () => restart(true)); }

// ---------- Maren runs the town: work, homes, walls and repairs without being told ----------
const NEED = { food: 0.4, wood: 0.3, stone: 0.14, gold: 0.1, iron: 0.12 };
function spotFor(kind) {
  const d = B[kind], H = G.hall, wide = Math.max(d.w, d.d) / 2 + 2.2;
  if (d.water) { let b = null; for (let z = -46; z <= 52; z += 4) for (const k of [-1]) { const w = snapWater({ x: riverX(H.z + z) + k * 20, z: H.z + z }), c = checkSpot(kind, w.x, w.z, w.rot), s = dist(w, H) + G.builds.reduce((m, o) => m + (B[o.kind].water && dist(o, w) < 13 ? 40 : 0), 0); if (!c.why && (!b || s < b.s)) b = { ...w, s }; } return b; }
  for (let i = 0; i < 90; i++) { const a = rand(6.283), r = 13 + i * 0.27 + rand(3), x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; if ((Math.abs(x - H.x) < 5 && z > H.z) || Math.abs(x - roadX(z)) < 4.5 && z < 0) continue; const rot = Math.round(Math.atan2(H.x - x, H.z - z) / (Math.PI / 4)) * Math.PI / 4; if (checkSpot(kind, x, z, rot).why) continue; const near = G.obst.some(o => (wally(o.b) ? edge(o, x, z) < wide + 1.4 : edge(o, x, z) < wide)) || G.ring?.some(q => Math.hypot(q[1] - x, q[2] - z) < wide + 2.6); if (!near) return { x, z, rot }; } return null;
}
/** A closed ring of walls with a gate on each side, bent around ore and buildings. */
function planRing() {
  const H = G.hall, N = 64, gate = { 0: 1, 16: 1, 32: 1, 48: 1 }, ang = [], R = []; let prev = 46;
  const bad = (x, z, g) => (heightAt(x, z) < 0.8 ? 60 : 0) + Math.max(0, 21 - Math.abs(x - riverX(z))) * 9 + (W.slopeAt(x, z) > (g ? 0.35 : 0.85) ? 25 : 0) + (nodes.list.some(n => n.type !== 'tree' && n.amount > 0 && Math.hypot(n.x - x, n.z - z) < n.r + 1.9) ? 80 : 0) + (G.builds.some(b => !B[b.kind].foe && !wally(b) && edge(b.obst, x, z) < 1.6) ? 80 : 0);
  for (let i = 0; i < N; i++) { const a = Math.PI + i / N * Math.PI * 2; let b = null, bs = 1e9; for (let r = 32; r <= 56; r += 0.5) { const x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r, s = bad(x, z, gate[i] || gate[(i + 63) % 64]) + Math.abs(r - 46) * 0.35 + Math.abs(r - prev) * 2.2; if (s < bs) { bs = s; b = r; } } R.push(b); prev = b; ang.push(a); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) { const m = (R[(i + 63) % N] + R[(i + 1) % N]) / 2, r = (R[i] + m) / 2, x = H.x + Math.sin(ang[i]) * r, z = H.z + Math.cos(ang[i]) * r; if (bad(x, z) < 20) R[i] = r; }
  const V = ang.map((a, i) => ({ x: H.x + Math.sin(a) * R[i], z: H.z + Math.cos(a) * R[i] })), out = [];
  for (let i = 0; i < N; i++) { const p = V[i], q = V[(i + 1) % N], d = dist(p, q); if (gate[i]) { const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, u = { x: (q.x - p.x) / d, z: (q.z - p.z) / d }; p.x = m.x - u.x * 2.2; p.z = m.z - u.z * 2.2; q.x = m.x + u.x * 2.2; q.z = m.z + u.z * 2.2; } }
  for (let i = 0; i < N; i++) { const p = V[i], q = V[(i + 1) % N], d = dist(p, q), n = d > 6 ? 2 : 1; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; out.push([gate[i] ? 'gate' : 'wall', lerp(p.x, q.x, f), lerp(p.z, q.z, f), Math.atan2(-(q.z - p.z), q.x - p.x), gate[i] ? 0 : d / n].map(v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)); } } return out;
}
let stewT = 2;
function steward(dt) {
  if (G.dawn || !G.auto.town || !G.hall || G.step < 5 || abroad()) return; stewT -= dt; if (stewT > 0) return; stewT = 2;
  const V = G.units.filter(u => u.kind === 'villager' && !u.dead && !u.team), A = G.age, R = G.res, n = V.length, want = 12 + A * 6, keep = A < TOP && n >= 7 + A * 3 ? AGE_COST[A + 1] : {}, spare = (c, k = 1) => RES.every(r => !c[r] || R[r] - (keep[r] || 0) * k >= c[r]);
  // hands: builders when something needs building, then whatever is shortest
  const sites = G.builds.filter(b => !b.team && (!done(b) || b.hp < b.max * 0.95)), free = V.filter(u => !u.own), builders = free.filter(u => !u.job || u.job === 'build'), crew = Math.min(sites.length, Math.max(1, Math.floor(n / 4)));
  const lack = j => { if (ORE.includes(j) && !known(j) || (j === 'stone' || j === 'gold') && A < 1 && n < 9 || j === 'iron' && A < 2) return -9; return NEED[j] * n / (0.5 + R[j] / 220) - jobN(j) - (R[j] > 1500 ? 4 : 0); }, worst = () => Object.keys(NEED).sort((a, b) => lack(b) - lack(a))[0];
  if (builders.length > crew) for (const u of builders.slice(crew)) setJob(u, worst()); else if (builders.length < crew) { const u = free.filter(u => u.job && u.job !== 'build' && u.carry < 2).sort((a, b) => dist(a, sites[0]) - dist(b, sites[0]))[0]; if (u) setJob(u, null); }
  else { const j = worst(), o = Object.keys(NEED).sort((a, b) => lack(a) - lack(b))[0]; if (lack(j) - lack(o) > 2.5) { const u = free.find(u => u.job === o && u.carry < 1); if (u) setJob(u, j); } }
  if (n < want && !G.hall.queue.length && pop() < room() && spare(U.villager.cost, 0.4)) CMD.train(P, G.hall.id, 'villager');
  // homes and workshops, one at a time
  if (G.sites().length >= 3) return; const have = k => G.builds.filter(b => b.kind === k && !b.team).length, put = k => { if (!spare(B[k].cost, k === 'house' || k === 'farm' ? 0.4 : 1)) return false; const s = spotFor(k); if (s) CMD.build(P, k, s.x, s.z, s.rot); return !!s; };
  if (!G.sites().some(b => !wally(b))) {
    if (room() - pop() <= 2 && room() < 70 && put('house')) return; const eaters = jobN('food'), seats = G.builds.reduce((m, b) => m + (!b.team && LV[b.kind]?.[b.lvl].seats || 0), 0); if (eaters >= seats && n > 6 && (have('fishery') < 1 + (A > 1) && put('fishery') || have('farm') < 6 && put('farm'))) return;
    for (const [k, c, a] of [['store', 1, 0], ['barracks', 1, 1], ['smithy', 1, 2], ['store', 2, 2], ['dock', 1, 2], ['tower', 2, 2], ['keep', 1, 3], ['tower', 4, 3], ['foundry', 1, 4]]) if (A >= a && have(k) < c && n > 7 + a * 2) { if (put(k)) return; break; }
  }
  if (A < 1 || n < 9) return; const ring = G.auto.walls;
  if (ring && !G.ring) G.ring = G.builds.filter(b => wally(b) && !b.team).length > 4 ? [] : planRing(); // leave the player's own walls alone
  if (ring) for (const [k, x, z, rot, len] of G.ring) { if (G.builds.some(b => wally(b) && Math.hypot(b.x - x, b.z - z) < 1.3)) continue; if (!spare(costOf(k, len))) break; const c = checkSpot(k, x, z, rot, len); if (c.why) continue; CMD.build(P, k, x, z, rot, len); const b = G.builds[G.builds.length - 1]; b.steward = 1; return; }
  const old = G.builds.filter(b => !b.team && (ring || !wally(b)) && LV[b.kind]?.[b.lvl + 1] && done(b) && !b.work && LV[b.kind][b.lvl + 1].age <= A).sort((a, b) => a.lvl - b.lvl || wally(b) - wally(a))[0]; if (old && G.builds.filter(b => b.work).length < 2) { const c = upCost(old); if (spare(Object.fromEntries(Object.entries(c).map(([r, v]) => [r, v + 40])))) improve(old); }
}

// ---------- Raids, garrisons, story helpers ----------
/** Where a stone from the deck will fall: the water, or the ship you are looking at. */
function seaAim() { const o = cam.position, d = fwd(), f = flagship(); let x, z; for (let t = 4; t < 95; t += 0.8) { x = o.x + d.x * t; z = o.z + d.z * t; const y = o.y + d.y * t; if (y < Math.max(0, heightAt(x, z))) return { x, z }; for (const b of G.trip.boats) if (b !== f && !b.sink && y < b.y + 4 && inHull(b, x, z)) return { x: b.x + Math.sin(b.yaw) * b.v * t / 34, z: b.z + Math.cos(b.yaw) * b.v * t / 34 }; } return { x, z }; }
G.setDay = t => { G.dayTo = t; }; G.nearNode = t => nodes.nearest(t, P.x, P.z) || G.hall;
G.gift = (o, quiet) => { for (const k in o) G.res[k] = (G.res[k] || 0) + o[k]; if (!quiet) say(Object.keys(o).map(k => `+${o[k]} ${k}`).join(', ')); };
function spawn(comp, x, z, spread, o = () => ({})) { for (const k in comp) for (let i = 0; i < comp[k]; i++) { const q = { x: x + rand(-spread, spread), z: z + rand(-spread, spread) }; collide(q, 0.4); addUnit(k, q.x, q.z, o(q)); if (!i && U[k].tip && !G.seen[k]) { G.seen[k] = 1; say(`${U[k].name}. ${U[k].tip}`); } } }
// Battles bring mixed forces. Swaps keep the head count the story talks about
const MIX = { 'Eight torches': [{ shield: 1, berserker: 1 }], 'The red banner': [{ shield: 1, captain: 1, firebrand: 1 }], 'The long night': [{ shield: 2, berserker: 1 }, { captain: 1, firebrand: 1, berserker: 2 }, { ashram: 1, ashmangonel: 1 }], 'The road north': [{ captain: 1, shield: 2, firebrand: 1 }] };
function mix(c, i = 0) { const m = MIX[steps()[G.step].title], o = { ...c }; if (!m) return o; for (const k in m[i]) { const n = Math.min(m[i][k], (o.raider || 0) - 1); if (n > 0) { o.raider -= n; o[k] = (o[k] || 0) + n; } } return i ? { ...o, ...m[2] } : o; }
const steps = () => G.dawn ? DAWN.STEPS : STEPS;
G.raidDone = 0; G.raidTotal = 0; const size = c => Object.values(c).reduce((a, b) => a + b, 0);
G.raid = (c, quest = true) => { if (quest) c = mix(c); snd('horn'); shutGates(); if (quest) G.raidTotal += size(c); const x = rand(-22, 22); spawn(c, x, -74, 5, () => ({ quest })); say('Raiders from the north'); flank(size(c)); };
/** Extra fighters on the harder settings. They never count toward the story's own tally. */
/** Once you have powder, so do they. */
function armed(k, i) { return G.age > 3 && k === 'natbow' && i % 2 ? 'natgun' : k; }
function flank(n) { const f = foes(), k = Math.min(10, Math.round((n * f.more) + (f.more ? G.troops() / 9 : 0))); if (k < 1) return; G.bands.push({ t: rand(9, 16), n: k }); }
function bandsTick(dt) { for (const b of G.bands) if ((b.t -= dt) <= 0) { b.on = 1; const s = steps()[G.step].ch, bow = Math.floor(b.n / 4), ax = s >= 2 ? Math.floor(b.n / 4) : 0, sh = s >= 2 ? Math.floor(b.n / 5) : 0; snd('horn'); spawn({ raider: b.n - bow - ax - sh, ashbow: bow, berserker: ax, shield: sh }, -62, -34, 5, () => ({ side: 1 })); say('More of them, coming round from the west'); } G.bands = G.bands.filter(b => !b.on); }
function shutGates() { let n = 0; for (const b of G.builds) if (b.kind === 'gate' && b.open && !b.team) { b.open = false; b.held = G.t + 4; n++; G.dirty = true; } if (n) say(n > 1 ? 'The gates are shut' : 'The gate is shut'); }
G.raidLater = (t, c) => { c = mix(c, 1); G.raidTotal += size(c); G.raids.push({ t, c }); }; G.raidCount = () => [G.raidDone, G.raidTotal];
G.guard = (site, c) => { const s = SITES[site]; const z = site === 'citadel' ? s.z + 14 : s.z; if (site === 'outpost' && !G.flags.banner && !G.builds.some(b => b.kind === 'warbanner')) addBuilding('warbanner', s.x, s.z, 0.8); if (G.units.some(u => u.garrison === site)) return; if (site === 'citadel' && !G.builds.some(b => b.kind === 'ashtower')) for (const x of [-9.5, 9.5]) addBuilding('ashtower', x, -126); if (site === 'citadel') { if (!G.units.some(u => u.mach)) say('The barracks can build a ram or a mangonel for the gate'); addUnit('ashmangonel', 0, -141, { home: { x: 0, z: -141 }, garrison: site, face: 0 }); c = { ...c }; for (let i = 0; i < c.ashbow; i++) { const x = [-15, -5, 5, 15][i % 4], q = { x, z: -150 + Math.sqrt(900 - x * x) - 2.2 }; addUnit('ashbow', q.x, q.z, { home: q, post: 1, garrison: site, face: 0 }); } c.ashbow = 0; } spawn(mix(c), s.x + (site === 'outpost' ? 4 : 0), z + (site === 'shrine' ? 9 : 0), site === 'citadel' ? 9 : 5, q => ({ home: { ...q }, garrison: site })); };
G.boss = () => { for (const b of G.builds) if (b.kind === 'ashtower') b.calm = true; if (!alive(G.aldric)) { addUnit('aldric', 0, -146, { home: { x: 0, z: -146 }, face: 0 }); } G.flags.yield = false; };
const has = k => G.units.some(u => u.kind === k); G.addOsric = () => { if (!has('osric')) addUnit('osric', 5.5, 12); }; G.addRefugees = () => { if (has('refugee')) return; addUnit('refugee', -4.5, 13, { face: 1.5 }); };
function onFlag(k, v) {
  if (G.dawn && stone1.flag(k, v)) return; if (k === 'world') return worldChoice(v); if (k === 'saga') return saga.flag(v);
  G.flags[k] = v; if (k === 'refugees') { const y = G.units.find(u => u.kind === 'refugee'); if (v === 'in') { G.res.food = Math.max(0, G.res.food - 50); G.bonusPop = 4; for (let i = 0; i < 4; i++) addUnit('villager', -5 + i, 14, { v: 5 + i * 3 }); } else G.res.food = Math.max(0, G.res.food - 20); if (y) { scene.remove(y.m.root); G.units = G.units.filter(u => u !== y); } }
  if (k === 'tamsin' && v === 'held' && !has('tamsin')) addUnit('tamsin', -5, 6.5);
  if (k === 'ending' && G.aldric) { if (v === 'justice') { G.aldric.calm = false; kill(G.aldric); } else { scene.remove(G.aldric.m.root); G.units = G.units.filter(u => u !== G.aldric); G.aldric = null; } }
}
let stepBusy = false;
/** Progress on a goal: either player can reach a place. */
const reach = o => { const a = o.get(G); if (VS.on || !net.on || !A.here) return a; const b = o.get(Object.assign(Object.create(G), { player: A })); return b[0] > a[0] ? b : a; };
function startStep(i, resume) {
  G.step = i; const s = steps()[i], first = i === 0 || steps()[i - 1].ch !== s.ch; G.talked = false; G.raidDone = G.raidTotal = 0; G.raids = []; stepBusy = true; save();
  const run = () => { s.start?.(G); stepBusy = false; if (s.final) { if (!G.dawn) finale(); else if (!G.dawn.end) { G.dawn.end = 1; save(); card('<h2>The first village</h2><p>Twelve people, one winter, and a stone that will outlast every one of them. You did not go back to the cave.</p>', () => { }); } } }; const talkIt = () => s.begin && !resume ? talk(s.begin, run) : run();
  if (first && !resume) { const c = (G.dawn ? DAWN.CHAPTERS : CHAPTERS)[s.ch]; snd('age'); card(`<h2>${c.title}</h2><p>${c.text}</p>`, talkIt); } else talkIt();
}
function stepTick() { if (stepBusy || G.mode !== 'play') return; const s = steps()[G.step]; if (s.final || !s.obj.every(o => { const [a, b] = reach(o); return a >= b; })) return; stepBusy = true; snd('done'); const next = () => startStep(G.step + 1); s.end ? talk(s.end, next) : (say(`${s.title}: done`), next()); }
function finale() { if (G.flags.done) return; const e = epilogue(G.flags); let i = 0; const nx = () => { if (i < e.length) card(`<p style="font-size:26px">${e[i++]}</p>`, nx); else { G.flags.done = true; P.x = 4; P.z = 15; P.y = ground(4, 15); G.setDay(0.3); save(); card('<h2>Hearthfall</h2><p>The story ends here. The valley is still yours to build.</p>', () => { }); } }; nx(); }

// ---------- The endless story ----------
const okGround = (x, z) => Math.abs(x) < 180 && Math.abs(z) < 180 && heightAt(x, z) > 0.4 && W.slopeAt(x, z) < 0.5 && !G.obst.some(o => edge(o, x, z) < 4);
const redress = () => { for (const b of G.builds) if (b.kind === 'totem') { dress(b); setProg(b, b.prog); } };
const stone1 = DAWN.dawn(G, {
  rand, dist, alive, heroes, U, collide, say, snd, tell, fight, go, setJob, known, redress, nearest: nearestFoe, more: () => foes().more, jobs: j => jobN(j), save: () => save(true), menace: () => { const k = wilds.tonight(); if (k) wilds.come(k); }, meat: k => wilds.meat[k], talk: l => talk(l, () => { }), gift: o => G.gift(o), pay: c => canPay(c) && (pay(c), true),
  add: (k, x, z, o) => addUnit(k, x, z, o), drop: u => { scene.remove(u.m.root); G.units = G.units.filter(q => q !== u); }, leave: u => { if (u.node) u.node.claims--; scene.remove(u.m.root); G.units = G.units.filter(q => q !== u); say('Somebody has gone to look for food, and has not come back'); },
  freeze: (h, d) => { h.hp -= d; h.hurtT = 0; if (h.hp <= 0) { if (h === P) fall(); else { h.hp = 0; emit('fall'); note('Your friend has fallen'); } } },
});
const wilds = beasts(G, { kill, tell, herbs: () => best('totem', 'herbs') * (G.count('totem') ? 1 : 0), pay: c => canPay(c) && (pay(c), true), cough: u => snd('hurt', u), rand, dist, alive, heroes, U, collide, say, snd, height: heightAt, river: riverX, more: () => foes().more, shut: () => shutGates(), add: (k, x, z, o) => addUnit(k, x, z, o), dust: u => { for (let i = 0; i < 14; i++) puff(u.x + rand(-0.4, 0.4), u.y + rand(1.8), u.z + rand(-0.4, 0.4), 1, 0.35, 0.33, 0.28, 1.4, 0.4); } });
const saga = endless({
  world: () => G.world, dock: dockLvl, res: r => G.res[r], cost: o => { for (const r in o) cost2(r, o[r]); }, gift: o => { if (Object.keys(o).length) G.gift(o); }, flag: k => G.flags[k], shift, say, card: (h, t) => card(h, t), talk, save: () => save(true), go, compass,
  join: (k, n) => { for (let i = 0; i < n; i++) if (G.units.filter(u => !u.team).length < 90) addUnit(k, -11 + rand(-2, 2), 22 + rand(-2, 2), U[k].troop ? { hp: maxHp(k), max: maxHp(k), grp: 1 } : {}); say(`${n} ${n > 1 ? { spear: 'spearmen', archer: 'archers', knight: 'knights', villager: 'villagers' }[k] : U[k].name.toLowerCase()} ${n > 1 ? 'join' : 'joins'} you`); },
  spot(a, b) { for (let i = 0; i < 400; i++) { const t = rand(6.283), d = rand(a, b), x = Math.sin(t) * d, z = Math.cos(t) * d; if (okGround(x, z) && W.open(x, z, i < 200 ? 6 : 1)) return { x, z }; } return { x: -70, z: 40 }; },
  near(p, a, b) { for (let i = 0; i < 200; i++) { const t = rand(6.283), d = rand(a, b), x = p.x + Math.sin(t) * d, z = p.z + Math.cos(t) * d; if (okGround(x, z)) return { x, z }; } return { x: p.x, z: p.z }; },
  edge() { for (let i = 0; i < 40; i++) { const [x, z, n] = [[rand(-22, 22), -74, 'north'], [-76, rand(-20, 40), 'west'], [rand(-40, 20), 78, 'south']][(Math.random() * 3) | 0]; if (okGround(x, z)) return { x, z, n }; } return { x: rand(-22, 22), z: -74, n: 'north' }; },
  units: () => G.units, find: k => G.units.find(u => u.kind === k && !u.dead), add: (k, x, z, o) => addUnit(k, x, z, o), drop: u => { scene.remove(u.m.root); G.units = G.units.filter(q => q !== u); },
  tough: () => foes().hp, powder: () => G.age > 3, more: () => 1 + foes().more, enemy: (k, x, z, s, guard, o) => { const p = { x: x + rand(-s, s), z: z + rand(-s, s) }; collide(p, 0.4); return addUnit(k, p.x, p.z, { ...o, ...(guard ? { home: { ...p } } : {}) }); },
  threat: () => busy() ? G.units.filter(u => u.team && !u.dead && !u.home && !u.calm && !u.saga).sort((a, b) => dist(a, P) - dist(b, P))[0] || null : null,
  sound: k => snd(k, k === 'horn' ? 10 : 0), over: () => !net.guest && !G.dawn && !!steps()[G.step].final && !!G.flags.done && !stepBusy, playing: () => G.mode === 'play', abroad: () => !!G.trip, calm: () => !menu && !G.place && !G.hawk && !G.down && !busy(), setDay: t => G.setDay(t), hero: () => P, heroes,
  shutGates, openGates: () => { for (const b of G.builds) if (b.kind === 'gate' && !b.team) { b.open = true; b.held = 0; } G.dirty = true; }, troops: () => G.troops(), towers: () => G.builds.filter(b => !b.team && (b.kind === 'tower' || b.kind === 'keep')).length, builders: () => G.units.filter(u => u.kind === 'villager' && u.job === 'build' && alive(u)).length,
  count: (k, l) => G.builds.filter(b => b.kind === k && !b.team && done(b) && b.lvl >= l).length,
  wish(r) { const o = []; for (const k of ['house', 'store', 'farm', 'fishery', 'barracks', 'smithy', 'tower', 'dock', 'keep', 'foundry']) { const have = l => G.builds.filter(b => b.kind === k && !b.team && b.lvl >= l).length; if (!have(1)) { if (B[k].age <= G.age) o.push({ kind: k, lvl: 1, n: 1, name: B[k].name, gold: 60, how: `Press B and build a ${B[k].name.toLowerCase()}.` }); continue; } for (const l of [2, 3, 4]) if (LV[k][l] && LV[k][l].age <= G.age && have(l) < have(l - 1)) { o.push({ kind: k, lvl: l, n: have(l) + 1, name: LV[k][l].name, gold: 40 + l * 40, how: `Face a ${LV[k][l - 1].name.toLowerCase()} and press U to upgrade it.` }); break; } } return o.length ? o[(r * o.length) | 0] : null; },
});
/** Tents and fires for wherever the story is happening. Both players see them. */
let propKey = '', propList = [];
function sagaProps() { const l = saga.props(), k = JSON.stringify(l); if (k === propKey) return; propKey = k; for (const p of propList) { scene.remove(p.m); G.fires = G.fires.filter(f => f !== p.f); } propList = l.map(([n, x, z, r]) => { const m = model(n), y = heightAt(x, z), f = n === 'fire' ? { x, y: y + 0.35, z, s: 0.55 } : null; m.position.set(x, y - 0.04, z); m.rotation.y = r || 0; scene.add(m); if (f) G.fires.push(f); return { m, f }; }); }
let sentSaga = ''; const sagaRow = full => { const r = saga.row(), t = JSON.stringify(r); if (!full && t === sentSaga) return {}; sentSaga = t; return { sg: r }; };
const bookMenu = () => openMenu({ title: 'Your chronicle', wide: 1, book: 1, sub: () => { const b = saga.book(); return `Chapter ${b.n + 1}, ${yearName(b.year)}.${b.dead ? ` ${b.dead} remembered in the ground.` : ''}${b.mem.length ? '<br>' + b.mem.map(m => `• ${escText(m.t)}`).join('<br>') : '<br>Nothing is written here yet.'}`; }, rows: () => { const b = saga.book(); return [...b.folk.map(f => ({ t: escText(f.n), s: `${escText(f.r[0]?.toUpperCase() + f.r.slice(1))}. ${moodOf(f.g)}`, c: { here: 'Lives here', foe: 'Enemy', away: 'Far away' }[f.k] || '', off: false, f: () => true })), ...(b.busy ? [{ t: 'Let this chapter go', s: 'It ends badly, and people remember that too', f: () => run('letgo') }] : [])]; } });

// ---------- Interface ----------
const IC = { food: '<path d="M12 21C5 17 5 9 12 6c7 3 7 11 0 15Z" fill="#d6574a"/><path d="M12 6c0-3 2-4 4-4" stroke="#8fae58" stroke-width="2.4" fill="none"/>', wood: '<rect x="2" y="8" width="16" height="8" rx="4" fill="#9a6b3f"/><circle cx="18" cy="12" r="4" fill="#d9b380"/><circle cx="18" cy="12" r="1.6" fill="#9a6b3f"/>', stone: '<path d="M3 18 6 8l7-3 7 5 1 8Z" fill="#a3a7ab"/><path d="m6 8 6 4 8-2M12 12v6" stroke="#73777b" stroke-width="1.6" fill="none"/>', iron: '<path d="m3 17 4-7h12l3 7Z" fill="#8b7f7a"/><path d="M7 10h12l1 3H6Z" fill="#c9b6ab"/>', gold: '<path d="m4 17 3-8h10l3 8Z" fill="#e6b73a"/><path d="M7 9h10l1 3H6Z" fill="#f7dc83"/>', hide: '<path d="M5 4c2 2 4 1 7 1s5 1 7-1c1 3-1 5-1 8s2 6 1 8c-3-1-4 1-7 1s-4-2-7-1c-1-2 1-5 1-8S4 7 5 4Z" fill="#b98a5a"/><path d="M9 9v6M15 9v6" stroke="#8a6238" stroke-width="1.6"/>', pop: '<circle cx="12" cy="7" r="4" fill="#f3ecdd"/><path d="M4 21c0-6 3-9 8-9s8 3 8 9Z" fill="#7f9ad0"/>' };
const icon = k => `<svg viewBox="0 0 24 24" aria-label="${k}">${IC[k]}</svg>`, set = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
let notes = []; function note(t) { notes.push({ t, u: performance.now() + 3800 }); notes = notes.slice(-4); logDraw(); } const float = note;
function logDraw() { const n = performance.now(); notes = notes.filter(x => x.u > n); set($('#log'), notes.map(x => `<p>${x.t}</p>`).join('')); }
let menu = null;
function openMenu(m) { menu = m; m.sel ||= 0; drawMenu(); $('#menu').hidden = false; sfx('ui'); }
function closeMenu() { menu = null; $('#menu').hidden = true; }
function drawMenu() { if (!menu) return; const rows = menu.rows(); menu.list = rows; $('#menu').classList.toggle('wide', !!menu.wide); set($('#menu'), `<h2>${menu.title}</h2>${menu.art ? menu.art(menu.sel) : ''}<p>${typeof menu.sub === 'function' ? menu.sub() : menu.sub}</p>` + rows.map((r, i) => `<button class="row${i === menu.sel ? ' go' : ''}" data-i="${i}" ${r.off ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${r.t}${r.s ? `<small>${r.s}</small>` : ''}</span><em class="${r.no ? 'no' : ''}">${r.c || ''}</em></button>`).join('') + `<button class="row" data-i="x"><kbd>E</kbd><span>Back</span></button>`); }
function pick(i) { const r = menu?.list[i]; if (!r) return; if (r.off) { sfx('no'); if (r.s) note(r.s); return; } if (r.no) { sfx('no'); note(`Not enough: needs ${r.c}`); return; } sfx('coin'); const keep = r.f(); if (!keep) closeMenu(); else drawMenu(); }
$('#menu').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i === 'x') closeMenu(); else pick(+b.dataset.i); if (G.mode === 'play') lock(); });
const buildMenu = () => openMenu({ title: 'Build', sub: 'Pick a number, then click to place it. R turns it.', rows: () => buildList().filter(k => (G.dawn || B[k].age <= G.age + 1) && !(abroad() && B[k].water)).map(k => ({ t: B[k].name, s: !canRaise(k) ? `Needs the ${needOf(k)}` : B[k].text, c: costText(B[k].cost), off: !canRaise(k), no: !canPay(B[k].cost), f: () => startPlace(k) })) });
function setJob(u, j) { if (u.node) { u.node.claims--; u.node = null; } u.farm = null; if (u.job !== j) u.carry = 0; u.job = j; u.tool = null; }
const jobN = j => G.units.filter(u => u.kind === 'villager' && u.job === j && !u.dead).length;
const jobList = () => Object.keys(JOBS).filter(j => !G.dawn || (j !== 'gold' && j !== 'iron')), leads = () => G.dawn ? 'Una' : 'Maren';
const ordersMenu = () => openMenu({ title: 'Work orders', sub: () => `${jobN(null)} villagers are free. Each press sends one more.`, rows: () => [{ t: `${leads()} runs ${G.dawn ? 'the kin' : 'the town'}: ${G.auto.town ? 'on' : 'off'}`, s: G.auto.town ? 'Villagers find work, build and repair on their own' : 'Villagers wait for your orders', f: () => { run('auto', 'town'); return true; } }, { t: `Raise and improve walls: ${G.auto.walls ? 'on' : 'off'}`, s: 'A full ring round the town, then stone, iron and brick', off: !G.auto.town || !!G.dawn, f: () => { run('auto', 'walls'); return true; } }, ...jobList().map(j => ({ t: JOBS[j], s: `${jobN(j)} at work`, f: () => { run('more', j); return true; } })), { t: 'Call everyone off', s: 'Villagers return to the fire and build', f: () => { run('off'); return true; } }] });
const villagerMenu = u => u.sick > 0 ? run('care', u.id) : openMenu({ title: 'Villager', sub: () => u.job ? `Now: ${JOBS[u.job].toLowerCase()}` : 'Waiting for work', rows: () => jobList().map(j => ({ t: JOBS[j], f: () => { run('job', u.id, j); note(JOBS[j]); } })).concat({ t: `Let ${leads()} decide`, f: () => { run('job', u.id, null); } }) });
const train = (b, k) => ({ t: `${U[k].machine ? 'Build' : 'Train'} ${U[k].name.toLowerCase()}`, s: U[k].age > G.age ? `Needs the ${AGES[U[k].age]}` : pop() >= room() ? 'No room. Build a house' : b.queue.filter(q => q.kind === k).length ? `${b.queue.filter(q => q.kind === k).length} under way` : U[k].info || `${U[k].hp} health`, c: costText(U[k].cost), off: U[k].age > G.age || pop() >= room(), no: !canPay(U[k].cost), f: () => { run('train', b.id, k, G.sel || 1); return true; } });
const raze = b => ({ t: 'Take it down', s: 'Returns half the cost', f: () => run('raze', b.id) });
function buildingMenu(b) {
  const hp = () => `Strength ${Math.ceil(b.hp)} of ${b.max}`; if (!done(b)) return openMenu({ title: B[b.kind].name, sub: 'Under construction', rows: () => [raze(b)] });
  if (b.kind === 'hall' && G.dawn) { const n = G.dawn.n + 1, c = DAWN.COST[n]; return openMenu({ title: nameOf(b), sub: hp, rows: () => [{ ...train(b, 'villager'), t: 'Welcome one more to the kin' }, ...(G.dawn.n > 1 ? [{ ...train(b, 'hunter'), t: 'Give somebody a spear' }] : []), ...(c ? [{ t: `Lead the kin into the ${DAWN.AGES[n - 1]}`, s: dawnReady() ? ['', '', 'Hunters, tribes, a totem', 'Fields, huts, standing stones'][n] : 'The kin are not ready yet. Follow the story a little further', c: costText(c), off: !dawnReady(), no: !canPay(c), f: () => run('advance') }] : [{ t: 'The Copper Age', s: 'Still to come. This world will carry on into it', off: true, f() { } }]), { t: 'Work orders', s: 'Send people to work', f: () => { ordersMenu(); return true; } }] }); }
  if (b.kind === 'hall') return openMenu({ title: 'The hall', sub: hp, rows: () => [train(b, 'villager'), ...(G.age < TOP ? [{ t: `Advance to the ${AGES[G.age + 1]}`, s: ['', 'Barracks, gates, soldiers', 'Smithy, watchtowers', 'Knights, the keep', 'Muskets, cannon, bastion walls'][G.age + 1], c: costText(AGE_COST[G.age + 1]), no: !canPay(AGE_COST[G.age + 1]), f: () => run('advance') }] : []), ...better(b), { t: 'Work orders', s: 'Send villagers to work', f: () => { ordersMenu(); return true; } }] });
  if (b.kind === 'barracks') return openMenu({ title: 'Barracks', sub: hp, rows: () => [train(b, 'spear'), train(b, 'archer'), train(b, 'knight'), train(b, 'ram'), train(b, 'mangonel'), { t: 'Drill yard', s: 'Make your soldiers stronger', f: () => { drillMenu(); return true; } }, { t: 'Companies', s: 'Split your army and give each part a task', f: () => { troopMenu(); return true; } }, ...better(b), raze(b)] });
  if (b.kind === 'capital') { const men = v => G.units.filter(u => AB.away(u.x) && !u.team && !u.ally && !u.dead && U[u.kind].troop && !!u.trip === v).length; return openMenu({ title: `The stronghold of ${AB.landOf(G.trip.land).n}`, sub: hp, rows: () => [train(b, 'villager'), { t: 'Leave my soldiers here', s: `${men(true)} would stay to guard the town`, off: !men(true), f: () => { run('garrison', 1); return true; } }, { t: 'Take the garrison home with me', s: `${men(false)} would sail with you`, off: !men(false), f: () => { run('garrison', 0); return true; } }, ...better(b)] }); }
  if (b.kind === 'dock') return dockMenu(b); if (b.kind === 'fishery') return openMenu({ title: nameOf(b), sub: hp, rows: () => [...better(b), ...riverRow(b), raze(b)] });
  if (b.kind === 'smithy') return openMenu({ title: 'Smithy', sub: hp, rows: () => FORGE.map(([k, t, s, c]) => { const n = G.up[k], cc = forgeCost(c, n); return { t: `${t} (${n} of 5)`, s: n >= 5 ? 'Finest there is' : s, c: n >= 5 ? '' : costText(cc), off: n >= 5, no: n < 5 && !canPay(cc), f: () => { run('up', k); return true; } }; }).concat(better(b), raze(b)) });
  if (b.kind === 'foundry') return openMenu({ title: nameOf(b), sub: () => `${hp()}. Press 4 for your musket`, rows: () => [train(b, 'musket'), train(b, 'cannon'), { t: 'Drill yard', s: 'Make your soldiers stronger', f: () => { drillMenu(); return true; } }, ...better(b), raze(b)] });
  openMenu({ title: nameOf(b), sub: hp, rows: () => [...better(b), raze(b)] });
}
/** Rows for improving one building, and for doing every wall and gate at once. */
function better(b) {
  if (!LV[b.kind]) return []; const next = LV[b.kind][b.lvl + 1], c = next && upCost(b), rows = [];
  if (next) rows.push({ t: b.work ? `Becoming: ${next.name}` : `Upgrade to ${next.name.toLowerCase()}`, s: b.work ? `${Math.ceil(b.work.t)} seconds left` : !canGrow(next) ? `Needs the ${growNeed(next)}` : `${next.gain ? next.gain + '. ' : ''}Strength ${b.max} becomes ${next.hp}`, c: b.work ? '' : costText(c), off: !!b.work || !canGrow(next), no: !canPay(c), f: () => { run('better', b.id); return true; } }); else rows.push({ t: `${nameOf(b)}`, s: 'The strongest there is', off: true, f() { } });
  if (wally(b) && next) { const all = G.builds.filter(o => wally(o) && !o.team && done(o) && !o.work && o.lvl === b.lvl), sum = {}; for (const o of all) for (const [r, v] of Object.entries(upCost(o))) sum[r] = (sum[r] || 0) + v; if (all.length > 1) rows.push({ t: `Upgrade all ${all.length} like it`, s: !canGrow(next) ? `Needs the ${growNeed(next)}` : 'Does as many as you can pay for', c: costText(sum), off: !canGrow(next), no: !canPay(c), f: () => { run('betterAll', b.id); return true; } }); }
  return rows;
}
const upCost = b => { const c = LV[b.kind][b.lvl + 1].cost, k = b.kind === 'wall' ? b.len / 4.2 : 1; return Object.fromEntries(Object.entries(c).map(([r, v]) => [r, Math.max(1, Math.round(v * k))])); };
const improve = b => { pay(upCost(b)); b.work = { t: LV[b.kind][b.lvl + 1].time }; };
// Drill: four things each kind of soldier learns
const DRILL = { spear: ['', 'Better footwork', 'Braced spears: strong against berserkers, brutes and captains', 'Harder shields', 'Old hands', 'Masters of the spear'], archer: ['', 'Steadier aim', 'Fire arrows: hard on towers and gates', 'Heavier bows', 'Two arrows at once', 'Masters of the bow'], knight: ['', 'Better armour', 'Lunge: a first blow that hits twice as hard', 'Heavier swords', 'Oath-sworn', 'Masters of the sword'], musket: ['', 'Steadier aim', 'Quick hands: load a quarter faster', 'Heavier shot', 'Load faster still', 'Masters of the musket'], cannon: ['', 'Better gunners', 'Iron shot: half as hard again on walls and towers', 'Stronger carriages', 'Load a quarter faster', 'Masters of the gun'] };
const drillCost = n => ({ food: 40 * (n + 1), gold: 20 * (n + 1), ...(n >= 2 ? { iron: 12 * (n - 1) } : {}) });
const drillMenu = () => openMenu({ title: 'Drill yard', sub: 'Each level gives 15% more health and 12% more strength.', rows: () => Object.keys(DRILL).map(k => { const n = G.vet[k], c = drillCost(n); return { t: `${U[k].name}: level ${n} of 5`, s: n >= 5 ? DRILL[k][5] : U[k].age > G.age ? `Needs the ${AGES[U[k].age]}` : `Next: ${DRILL[k][n + 1]}`, c: n >= 5 ? '' : costText(c), off: n >= 5 || U[k].age > G.age, no: n < 5 && !canPay(c), f: () => { run('drill', k); return true; } }; }) });
// Companies
const inCo = n => G.units.filter(u => U[u.kind].troop && !u.dead && (u.grp || 1) === n), coName = n => n ? COMPANY[n] : 'All soldiers';
const troopMenu = () => openMenu({ title: 'Companies', sub: 'Pick who you command, then what they do. Look at a soldier and press E to move them.', sel: G.sel, rows: () => [0, 1, 2, 3, 4].map(n => { const k = n ? inCo(n).length : G.troops() + G.units.filter(u => u.mach && !u.team && !u.dead).length; return { t: coName(n), s: k ? `${k} strong, ${n ? ORD[G.ords[n].o] : 'all four companies'}` : 'Empty', c: G.sel === n ? 'You command' : '', f: () => { G.sel = n; taskMenu(n); return true; } }; }).concat([[2, 'Split into two companies'], [3, 'Split into three'], [1, 'Bring everyone into the first company']].map(([n, t]) => ({ t, f: () => { run('split', n); return true; } }))) });
const taskMenu = n => openMenu({ title: coName(n), sub: () => `${(n ? inCo(n) : [1, 2, 3, 4].flatMap(inCo)).length} soldiers. ${FORMS[G.ords[n || 1].form].text}`, rows: () => [['follow', 'Follow me'], ['hold', 'Hold this ground'], ['charge', 'Charge'], ['guard', 'Guard the town', 'Stay by the hall and meet anyone who comes'], ['patrol', 'Patrol the walls', 'Walk the ring and chase off raiders'], ['raid', 'Hunt the enemy', 'March on the nearest enemy by themselves']].map(([o, t, s]) => ({ t, s, c: G.ords[n || 1].o === o ? 'Now' : '', f: () => run('order', o, undefined, undefined, n) })).concat({ t: 'Change formation', f: () => { run('form', n); return true; } }, { t: 'Back to companies', f: () => { troopMenu(); return true; } }) });
const soldierMenu = u => openMenu({ title: U[u.kind].name, sub: () => `${Math.ceil(u.hp)} of ${u.max} health${u.kills ? `, ${u.kills} kills` : ''}`, rows: () => [1, 2, 3, 4].map(n => ({ t: COMPANY[n], s: `${inCo(n).length} strong`, c: (u.grp || 1) === n ? 'Here' : '', f: () => { run('move', u.id, n); } })) });
/** Each age opens when its story is done. */
const dawnReady = () => G.step >= (G.dawn?.n > 1 ? 13 : 6);
function newHall() { dress(G.hall); setProg(G.hall, 1); for (let i = 0; i < 90; i++) flames.add(rand(-6, 6), G.hall.y + rand(7), rand(-4, 4), { vy: rand(1, 4), l: rand(1, 2.5), s: 0.2, r: 1, gr: 0.75, b: 0.35 }); }
function advance() { pay(AGE_COST[G.age + 1]); G.age++; newHall(); G.hall.hp = G.hall.max; snd('age'); say(`You have entered the ${AGES[G.age]}`); }

// Everything a player can order done. The guest asks; the host checks and does it
const forgeCost = (c, n) => { const k = best('smithy', 'off'); return Object.fromEntries(Object.entries({ ...Object.fromEntries(Object.entries(c).map(([r, v]) => [r, v * (n + 1)])), ...(n >= 3 ? { iron: 30 * (n - 2) } : {}) }).map(([r, v]) => [r, Math.round(v * k)])); };
const FORGE = [['steel', 'Sharper steel', 'All your side hits 20% harder', { gold: 30, wood: 30 }], ['mail', 'Better mail', 'All your side takes 15% less', { gold: 40, stone: 30 }]];
const TRAINS = { hall: ['villager', 'hunter'], capital: ['villager'], barracks: ['spear', 'archer', 'knight', 'ram', 'mangonel'], foundry: ['musket', 'cannon'] }, room = () => popCap() + (G.flags.refugees === 'in' ? 4 : 0), own = (o, k) => Object.hasOwn(o, k);
const mine = id => G.builds.find(b => b.id === id && !b.team);
const CMD = {
  job(h, id, j) { const u = G.units.find(q => q.id === id); if (u?.kind === 'villager' && (j === null || own(JOBS, j))) { setJob(u, j); u.own = !!j; } },
  more(h, j) { if (!own(JOBS, j)) return; const v = G.units.filter(u => u.kind === 'villager' && !u.dead); let u = v.find(x => !x.job); if (!u) { const o = Object.keys(JOBS).filter(k => k !== j).sort((a, b) => jobN(b) - jobN(a))[0]; u = v.find(x => x.job === o); } if (u) { setJob(u, j); u.own = true; } },
  off() { G.units.filter(u => u.kind === 'villager').forEach(u => { setJob(u, null); u.own = false; }); },
  auto(h, k) { if (own(G.auto, k)) { G.auto[k] = !G.auto[k]; say(k === 'town' ? (G.auto.town ? `${leads()} sees to the work now` : 'The town waits for your orders') : G.auto.walls ? 'The walls will go up piece by piece' : 'No more walls for now'); } },
  gate(h, id) { const b = mine(id); if (b?.kind !== 'gate' || !done(b)) return; const shut = gateShown(b); b.open = !shut; b.held = shut ? G.t + 6 : 0; G.dirty = true; tell(h, shut ? 'Gate shut' : 'Gate open. Anyone can walk in'); },
  better(h, id) { const b = mine(id), n = b && LV[b.kind]?.[b.lvl + 1]; if (!n || !done(b) || b.work || !canGrow(n) || !canPay(upCost(b))) return; improve(b); snd('build', b); },
  betterAll(h, id) { const b = mine(id); if (!b || !wally(b) || !LV[b.kind][b.lvl + 1] || !canGrow(LV[b.kind][b.lvl + 1])) return; let n = 0; const lvl = b.lvl; for (const o of G.builds.filter(o => wally(o) && !o.team && done(o) && !o.work && o.lvl === lvl).sort((a, c) => dist(a, h) - dist(c, h))) if (canPay(upCost(o))) { improve(o); n++; } tell(h, `${n} pieces under way`); },
  drill(h, k) { if (!own(DRILL, k) || G.vet[k] >= 5 || U[k].age > G.age || !G.count('barracks')) return; const c = drillCost(G.vet[k]); if (!canPay(c)) return; pay(c); const was = maxHp(k); G.vet[k]++; for (const u of G.units) if (u.kind === k && !u.dead) { const f = maxHp(k) / was; u.max = Math.round(u.max * f); u.hp *= f; } snd('clang'); say(`${U[k].name}: ${DRILL[k][G.vet[k]]}`); },
  split(h, n) { n = clamp(n | 0, 1, 4); const by = {}; for (const u of G.units) if (U[u.kind].troop && !u.dead) { by[u.kind] = by[u.kind] || 0; u.grp = by[u.kind]++ % n + 1; } tell(h, n > 1 ? `Your army is split ${['', '', 'in two', 'in three', 'in four'][n]}` : 'One company again'); },
  move(h, id, n) { const u = G.units.find(q => q.id === id); if (u && U[u.kind].troop && COMPANY[n]) { u.grp = n; u.target = null; tell(h, `Moved to the ${COMPANY[n].toLowerCase()}`); } },
  train(h, id, k, g = 1) { const b = mine(id); if (!b || !done(b) || !TRAINS[b.kind]?.includes(k) || U[k].age > G.age || (U[k].early && !(G.dawn?.n >= U[k].early)) || pop() >= room() || !canPay(U[k].cost)) return; pay(U[k].cost); b.queue.push({ kind: k, t: U[k].time, g: U[k].troop ? clamp(g | 0, 1, 4) : 0 }); },
  raze(h, id) { const b = mine(id); if (!b || b.kind === 'hall') return; const c = costOf(b.kind, b.len); for (const r in c) G.res[r] += Math.floor(c[r] / 2); removeBuilding(b, true); },
  up(h, k) { const q = FORGE.find(f => f[0] === k); if (!q || G.up[k] >= 5 || !G.count('smithy')) return; const c = forgeCost(q[3], G.up[k]); if (!canPay(c)) return; pay(c); G.up[k]++; snd('clang'); },
  advance() { if (G.dawn) { const n = G.dawn.n + 1; if (!DAWN.COST[n] || !canPay(DAWN.COST[n]) || !dawnReady()) return; pay(DAWN.COST[n]); G.dawn.n = n; newHall(); G.hall.hp = G.hall.max; snd('age'); say(`You have entered the ${ageName()}`); return; } if (G.age < TOP && canPay(AGE_COST[G.age + 1])) advance(); },
  build(h, kind, x, z, rot, len = 0) { if (!buildList().includes(kind) || ![x, z, rot, len].every(Number.isFinite) || len > 6.4 || !canRaise(kind)) return; if (kind !== 'wall') len = 0; const c = checkSpot(kind, x, z, rot, len); if (c.why) return tell(h, c.why); pay(costOf(kind, len)); for (const n of c.clear) { G.res.wood += n.amount; nodes.remove(n, true); } addBuilding(kind, x, z, rot, 0.02, undefined, 1, len); snd('build', h); },
  order(h, o, x, z, sel = 0) {
    sel = clamp(sel | 0, 0, 4); if (!own(ORD, o) || (o === 'go' && ![x, z].every(Number.isFinite))) return; const list = chosen(sel).filter(n => sel || inCo(n).length), all = G.units.filter(u => U[u.kind].troop && !u.dead && (!sel || (u.grp || 1) === sel)), hawk = h === P ? G.hawk : h.hawk;
    (list.length ? list : [1]).forEach((n, i, l) => {
      const q = G.ords[n], t = inCo(n), w = (i - (l.length - 1) / 2) * 11, c = Math.cos(h.yaw), s = Math.sin(h.yaw), mid = t.reduce((m, u) => ({ x: m.x + u.x / t.length, z: m.z + u.z / t.length }), { x: 0, z: 0 }); q.o = o; q.lead = h === P ? 0 : 1; q.seek = 0; q.prey = null;
      if (o === 'go') q.at = { x: x + c * w, z: z - s * w, yaw: h.yaw }; if (o === 'hold') q.at = hawk ? { ...mid, yaw: h.yaw } : { x: h.x - s * 5 + c * w, z: h.z - c * 5 - s * w, yaw: h.yaw }; t.forEach(u => { u.target = null; u.think = 0; });
    }); snd('horn', 25); const who = sel ? COMPANY[sel] : 'Troops';
    tell(h, all.length ? `${who} ${ORD[o]}` : sel ? `The ${COMPANY[sel].toLowerCase()} is empty` : 'You have no soldiers yet'); if (net.on && all.length) tell(h === P ? A : P, `Your friend has the troops ${o === 'follow' ? 'following them' : ORD[o]}`); if (o === 'go') puff(x, heightAt(x, z) + 0.3, z, 24, 0.6, 0.8, 1, 2, 0.3);
  },
  form(h, sel = 0) { sel = clamp(sel | 0, 0, 4); const k = Object.keys(FORMS), f = k[(k.indexOf(G.ords[sel || 1].form) + 1) % k.length]; for (const n of chosen(sel)) G.ords[n].form = f; say(FORMS[f].text); },
  ship(h, k) { const w = G.world, n = w.fleet.ship + w.fleet.warship + w.yard.length; if (!own(SHIPS, k) || !dockLvl() || SHIPS[k].age > G.age || !canPay(SHIPS[k].cost)) return; if (n >= 8) return tell(h, 'The river holds no more than 8 ships'); pay(SHIPS[k].cost); w.yard.push({ k, t: SHIPS[k].time * best('dock', 'fast') }); snd('build', h); },
  sail(h, id, sel = 0) { if (!AB.landOf(id) || G.trip || G.mode !== 'play') return; const no = whyNot(id); if (no) return tell(h, no); const was = G.sel; G.sel = clamp(sel | 0, 0, 4); setSail(id); G.sel = was; },
  visit(h, id, sel = 0) { if (!AB.landOf(id) || G.trip || G.mode !== 'play' || G.world.lands[id].st !== 'ruled') return; const no = whyNot(id); if (no) return tell(h, no); const was = G.sel; G.sel = clamp(sel | 0, 0, 4); visit(id); G.sel = was; },
  garrison(h, stay) { if (!abroad()) return; const w = G.world.fleet; let room = 0, n = 0; for (const b of G.trip.boats) if (!b.team && !b.sink) room += SHIPS[b.kind].hold; for (const u of G.units) if (AB.away(u.x) && !u.team && !u.ally && !u.dead && U[u.kind].troop) { const k = u.mach ? 3 : 1; if (stay) { u.trip = 0; n++; } else if (room >= k) { room -= k; u.trip = 1; n++; } } for (const q of [1, 2, 3, 4]) if (stay) G.ords[q].o = 'guard'; else G.ords[q].o = 'follow'; tell(h, stay ? `${n} soldiers stay to guard ${AB.landOf(G.trip.land).n}` : `${n} soldiers will sail home with you`); },
  look(h, k, v) { if (!own(G.world.look, k)) return; const was = JSON.stringify(G.world.look); G.world.look = mendLook({ ...G.world.look, [k]: v }); if (JSON.stringify(G.world.look) !== was) shown = G.t + 25; },
  refit(h, k) { const R = G.world.refit; if (!own(REFIT, k) || !own(R, k) || R[k] >= 3 || G.trip) return; const c = REFIT[k].cost(R[k] + 1); if (!canPay(c)) return; pay(c); R[k]++; shown = G.t + 25; snd('build', h); tell(h, `${REFIT[k].t} improved to level ${R[k]}`); },
  stone(h, x, z) { const f = flagship(); if (!seaAt() || !f || ![x, z].every(Number.isFinite) || G.t < (h.stoneT || 0) || Math.hypot(x - f.x, z - f.z) > 110) return; h.stoneT = G.t + 2.4 / (1 + 0.15 * refitOf(f, 'sling')); stone({ ...f, isPlayer: true, who: h }, x, z); },
  depart(h) { if (G.trip && G.trip.phase !== 'sea' && G.mode === 'play' && nearShip(h)) goHome('You sail home'); },
  /** Leaves a calm shore from anywhere on it: home, or on to another country you rule. */
  voyage(h, to) {
    if (!calmTrip() || G.mode !== 'play' || to === G.trip.land || (to !== 'home' && G.world.lands[to]?.st !== 'ruled')) return; const ids = new Set(G.units.filter(u => u.trip && !u.team && !u.ally).map(u => u.id));
    if (to === 'home') return goHome('You sail home'); goHome(); const no = whyNot(to); if (no) return tell(h, no); onlyCrew = ids; visit(to); onlyCrew = null;
  },
  annex(h, id) { const l = AB.landOf(id), s = l && G.world.lands[id]; if (!s || s.st !== 'vassal' || G.trip) return; s.st = 'ruled'; s.how = 'ruled'; delete s.town; shift(id, -20); news(`${l.n} is yours to rule`); snd('age'); save(true); },
  present(h, id) { const l = AB.landOf(id), s = l && G.world.lands[id]; if (!s || s.st === 'ruled' || !canPay({ gold: 60 })) return; pay({ gold: 60 }); shift(id, s.rel < -20 ? 10 : 16); for (const f of l.foes) shift(f, -4); tell(h, `${l.n} thanks you. ${AB.mood(s.rel)}`); },
  pact(h, id) { const l = AB.landOf(id), s = l && G.world.lands[id]; if (s?.st === 'free' && s.rel >= 40) worldChoice(`pact:${id}`); },
  unbind(h, id) { const l = AB.landOf(id), s = l && G.world.lands[id]; if (!s || s.st === 'free' || G.trip) return; const ally = s.st === 'ally'; s.st = 'free'; delete s.town; shift(id, ally ? -45 : 45); news(ally ? `You end the alliance with ${l.n}` : `You set ${l.n} free`); },
  talked(h) { if (/^Speak with (Maren|Una)$/.test(steps()[G.step].obj[0]?.label) && dist(h, G.maren) < 6) G.talked = true; },
  kindle(h) { if (!G.dawn || G.dawn.lit || Math.hypot(h.x, h.z - 9) > 5) return; if (!canPay({ wood: 20 })) return tell(h, 'You need 20 wood to feed it'); pay({ wood: 20 }); G.dawn.lit = 1; dawnFires(); snd('age', h); for (let i = 0; i < 40; i++) puff(rand(-0.4, 0.4), heightAt(0, 9) + 0.4, 9 + rand(-0.4, 0.4), 1, 1, 0.6, 0.2, 1.5, 0.08, -2); say('Fire'); },
  care(h, id) { wilds.care(h, G.units.find(q => q.id === id)); },
  tame(h, id) { const u = G.units.find(q => q.id === id); if (G.dawn && u && stone1.canTame(u, { x: h.x, z: h.z })) stone1.tame(u, h); },
  chief(h, id) { const u = G.units.find(q => q.id === id); if (G.dawn && u && ['oska', 'neve'].includes(u.kind) && dist(u, h) < 8 && G.mode === 'play') stone1.chief(u); },
  meet(h, id) { const u = G.units.find(q => q.id === id); if (u && dist(h, u) < 7 && saga.wants(u)) saga.meet(u); },
  letgo() { if (G.mode === 'play' && !G.trip) saga.letGo(); },
  finish(h, id) { const u = G.units.find(q => q.id === id); if (!u || !canEnd(u, { x: h.x, z: h.z })) return; u.open = 1; u.wind = 0; u.cut = Math.random() < 0.55 ? 1 : 0; puff(u.x, u.y + 1.4, u.z, 26, 0.44, 0.03, 0.03, 2.8, 0.09); snd('hit', u); mark(h); kill(u); h.st = Math.min(100, (h.st || 0) + 30); h.hp = Math.min(h.max || 100, h.hp + 6); },
  wallback(h, id) {
    const b = mine(id); if (!b || !crowded()) return; if (G.units.some(u => u.team && !u.home && !u.dead)) return tell(h, 'Not while the enemy is here');
    const old = G.ring, on = (o, q) => Math.hypot(o.x - q[1], o.z - q[2]) < 1.4, mineOf = G.builds.filter(o => wally(o) && !o.team && old.some(q => on(o, q))), lvl = Math.min(3, ...mineOf.map(o => o.lvl)), share = mineOf.length / old.length; for (const o of mineOf) removeBuilding(o);
    G.ring = planRing(); G.ring.forEach(([k, x, z, rot, len], i) => { if (i / G.ring.length < share && !G.builds.some(o => wally(o) && Math.hypot(o.x - x, o.z - z) < 1.3)) { for (const n of nodes.near(x, z)) if (n.type === 'tree' && Math.hypot(n.x - x, n.z - z) < 3) nodes.remove(n, false); addBuilding(k, x, z, rot, 1, undefined, lvl, len || undefined).steward = 1; } }); G.dirty = true; survey(); for (const u of [...G.units, ...heroes()]) collide(u, 0.4); snd('done', h); say('The wall stands back from the river now');
  },
  chest(h) { const s = chestNear(h); if (!s) return; if (G.units.some(u => u.place === s.id && alive(u))) return tell(h, 'Deal with its keepers first'); (G.world.places ||= {})[s.id] = 1; const k = 1 + G.age * 0.4, got = Object.fromEntries(Object.entries(LOOT[s.id]).map(([r, v]) => [r, Math.round(v * k)])); G.gift(got); snd('done', h); say(`${s.n}: ${Object.entries(got).map(([r, v]) => `${v} ${r}`).join(', ')}`); if (!G.trip) save(true); },
  journal(h) { if (steps()[G.step].title !== 'The old shrine' || Math.hypot(h.x - 122, h.z + 34) > 6) return; if (nearestFoe({ ...h, team: 0 }, 15)) return tell(h, 'Deal with the raiders first'); G.flags.journal = true; },
  rise(h) { if (h === P || h.hp > 0) return; RES.forEach(r => G.res[r] = Math.floor((G.res[r] || 0) * 0.8)); h.hp = h.max; h.hurtT = 0; const at = safeSpot(); h.x = at.x; h.z = at.z; },
};
const run = (n, ...a) => { if (net.guest) send('do', n, ...a); else if (VS.on) VS.order(P, n, ...a); else CMD[n](P, ...a); };

// Placement
const okMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.45, depthWrite: false }), badMat = new THREE.MeshBasicMaterial({ color: 0xff5a48, transparent: true, opacity: 0.45, depthWrite: false });
function startPlace(kind) { cancelPlace(); const m = kind === 'wall' ? wallShape(4.2, 1) : kind === 'gate' ? model('gate1') : model(kind === 'menhir' ? 'stones' : kind); if (kind === 'gate') for (const k of [-1, 1]) { const l = model('leaf1'); l.position.x = k * 1.585; l.scale.x = -k; m.add(l); } scene.add(m); G.place = { kind, m, rot: Math.round(P.yaw / (Math.PI / 4)) * Math.PI / 4 }; }
function cancelPlace() { if (G.place) { scene.remove(G.place.m); G.place = null; } }
/** Slides a new wall or gate so it starts where the last one ends, and stretches it to close a ring. */
function snapWall(kind, a) {
  const L0 = B[kind].w, E = G.builds.filter(b => wally(b) && !b.team).flatMap(ends), near = (x, z, r, no) => E.filter(e => e !== no && Math.hypot(e.x - x, e.z - z) < r).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
  const free = e => !E.some(q => q.b !== e.b && dist(q, e) < 0.3), e = E.filter(q => dist(q, a) < 4.6).sort((p, q) => dist(p, a) + (free(p) ? 0 : 3) - dist(q, a) - (free(q) ? 0 : 3))[0]; if (!e) return null;
  let dx = a.x - e.x, dz = a.z - e.z, d = Math.hypot(dx, dz); if (d < 0.4) { const c = Math.cos(e.b.rot), s = Math.sin(e.b.rot), k = Math.sign((e.x - e.b.x) * c - (e.z - e.b.z) * s); dx = c * k; dz = -s * k; d = 1; } let L = L0, fx = e.x + dx / d * L, fz = e.z + dz / d * L; const f = kind === 'wall' && near(fx, fz, 2.3, e);
  if (f && f.b !== e.b && dist(f, e) > 1 && dist(f, e) < 6.3) { fx = f.x; fz = f.z; L = dist(f, e); } return { x: (e.x + fx) / 2, z: (e.z + fz) / 2, rot: Math.atan2(-(fz - e.z), fx - e.x), len: kind === 'wall' ? L : 0 };
}
/** Fishing huts and docks sit on the bank and face the river. */
function snapWater(a) { const z = clamp(a.z, -270, 270), k = Math.sign(a.x - riverX(z)) || -1; let x = riverX(z) + k * 4; for (let i = 0; i < 40 && heightAt(x, z) < 0.55; i++) x += k * 0.35; return { x: x + k * 0.3, z, rot: -k * Math.PI / 2 }; }
function checkSpot(kind, x, z, rot, len = 0) {
  const d = B[kind], a = { x, z }, wl = kind === 'wall' || kind === 'gate', off = d.off || 0, p = { kind, rot, why: '' }, o = { x: a.x + Math.sin(rot) * off, z: a.z + Math.cos(rot) * off, rot: p.rot, hx: (len || d.w) / 2, hz: d.d / 2 };
  const r = Math.max(o.hx, o.hz); if (d.water) { const w = snapWater(a); if (Math.hypot(w.x - x, w.z - z) > 0.6 || heightAt(x + Math.sin(rot) * 6, z + Math.cos(rot) * 6) > -0.3) p.why = 'Must stand on the river bank'; } else { if (W.slopeAt(a.x, a.z) > (wl ? 0.95 : 0.42)) p.why = 'Too steep'; if (heightAt(a.x, a.z) < (wl ? 0.15 : 0.7)) p.why = 'Too wet'; } const far2 = AB.away(x); if (d.water && far2) p.why = 'Only the river at home is deep and calm enough'; if (dist(a, far2 ? AB.TOWN : G.hall) > 75) p.why = far2 ? 'Too far from the town' : 'Too far from the hall'; if (far2 && solid.some(q => q.land && Math.hypot(q.x - x, q.z - z) < r + 1 && edge(o, q.x, q.z) < 0.5)) p.why = 'A tree is in the way'; if (edge({ x: 0, z: 9, rot: 0, hx: 3, hz: 3 }, a.x, a.z) < Math.min(o.hx, o.hz)) p.why = 'Too close to the fire';
  const pts = []; for (let i = -1; i <= 1; i += 0.5) for (let j = -1; j <= 1; j += 0.5) { const c = Math.cos(p.rot), s = Math.sin(p.rot), lx = i * o.hx, lz = j * o.hz; pts.push([a.x + lx * c + lz * s, a.z - lx * s + lz * c]); }
  const pad = p.kind === 'wall' || p.kind === 'gate' ? -0.35 : 0.5; const me = ends({ x, z, rot, hx: o.hx - 0.35 }); for (const b of G.obst) { if (b.fill || dist(b, a) > r + 12) continue; if (wl && wally(b.b)) { const q = ends({ x: b.x, z: b.z, rot: b.rot, hx: b.hx - 0.35 }); if (cross(me[0].x, me[0].z, me[1].x, me[1].z, q[0].x, q[0].z, q[1].x, q[1].z) || dist(b, a) < 1.2) p.why = 'Something is in the way'; continue; } const shrunk = pad < 0 ? { ...b, hx: b.hx + pad, hz: Math.max(0.05, b.hz + pad) } : { ...b, hx: b.hx + pad, hz: b.hz + pad }; if (pts.some(q => edge(shrunk, q[0], q[1]) <= 0) || edge(o, b.x, b.z) <= 0) p.why = 'Something is in the way'; }
  p.clear = []; for (const n of nodes.list) if (n.amount > 0 && Math.abs(n.x - a.x) < 12 && Math.abs(n.z - a.z) < 12 && edge(o, n.x, n.z) < n.r + 0.2) { if (n.type === 'tree') p.clear.push(n); else p.why = 'Something is in the way'; }
  p.cost = costOf(kind, len); if (!canPay(p.cost)) p.why = `Needs ${costText(p.cost)}`; return p;
}
function placeTick() {
  const p = G.place; if (!p) return; const d = B[p.kind]; let a = aim(); if (!G.hawk) { const D = clamp(Math.hypot(a.x - P.x, a.z - P.z), d.d / 2 + 2.2, 22); a = { x: P.x - Math.sin(P.yaw) * D, z: P.z - Math.cos(P.yaw) * D }; }
  let rot = p.rot, len = 0; const q = d.water ? snapWater(a) : p.kind === 'wall' || p.kind === 'gate' ? snapWall(p.kind, a) : null; if (q) { a = q; rot = q.rot; len = q.len || 0; } p.x = a.x; p.z = a.z; p.r = rot; p.len = len; const c = checkSpot(p.kind, a.x, a.z, rot, len); p.why = c.why;
  if (p.kind === 'wall') { const e = ends({ x: a.x, z: a.z, rot, hx: (len || 4.2) / 2 }).map(k => heightAt(k.x, k.z)); lay(p.m, a.x, (e[0] + e[1]) / 2, a.z, rot, (e[1] - e[0]) / (len || 4.2)); p.m.matrix.scale(ax.set((len || 4.2) / 4.2, 1, 1)); } else { p.m.position.set(a.x, d.water ? 0.25 : heightAt(a.x, a.z), a.z); p.m.rotation.y = rot; } p.m.traverse(q => { if (q.isMesh) { q.material = p.why ? badMat : okMat; q.castShadow = false; } });
}
function placeNow() { const p = G.place; if (p.why) { sfx('no'); note(p.why); return; } run('build', p.kind, p.x, p.z, p.r, p.len); const again = (p.kind === 'wall') && canPay(B.wall.cost); if (again) { p.x = -999; } else cancelPlace(); }

// Interaction
const nearShip = h => G.trip && G.trip.boats.find(b => !b.team && !b.sink && inHull(b, h.x, h.z, 7));
function focus() {
  if (VS.on) { const b = focusBuild(2.6); return b?.kind === 'gate' && !b.team ? { b } : null; }
  if (seaAt()) return null; if (G.trip && !G.hawk && nearShip(P)) return { ship: 1 };
  if (G.hawk) { const a = aim(); let u = null, bd = 3; for (const x of G.units) if (!x.team && !x.dead && dist(x, a) < bd) { bd = dist(x, a); u = x; } if (u) return { u }; const o = G.obst.find(q => !q.b.team && edge(q, a.x, a.z) < 0.6); return o ? { b: o.b } : null; }
  if (G.dawn && !G.hawk) { if (!G.dawn.lit && Math.hypot(P.x, P.z - 9) < 3.4) return { spark: 1 }; const w = G.units.find(u => stone1.canTame(u, P) && lookScore(u.x, u.y + 0.7, u.z, 0.6).a < 0.6); if (w) return { tame: w }; }
  const s = steps()[G.step]; if (s.title === 'The old shrine' && Math.hypot(P.x - 122, P.z + 34) < 4.5) return { shrine: 1 }; const fin = !G.hawk && toEnd(); if (fin) return { fin }; if (!G.trip && !G.hawk && chestNear(P)) return { chest: 1 }; const u = focusUnit(); if (u) return { u }; const b = focusBuild(2.6); if (b && !b.team) return { b }; return null;
}
function interact() {
  if (menu) return closeMenu(); const f = focus(); if (!f) return; if (f.spark) return run('kindle'); if (f.tame) return run('tame', f.tame.id); if (f.shrine) return run('journal'); if (f.chest) return run('chest'); if (f.fin) { P.swing = 1; P.struck = true; P.cd = 0.7; P.combo = 2; sfx('swing'); return run('finish', f.fin.id); } if (f.ship) return run('depart');
  if (f.b) return f.b.kind === 'gate' && done(f.b) && !G.hawk ? run('gate', f.b.id) : buildingMenu(f.b); const u = f.u, s = steps()[G.step]; if (u.kind === 'villager') return villagerMenu(u);
  if (saga.wants(u)) return run('meet', u.id); if (u.kind === 'soul' || u.kind === 'kid' || u.kind === 'envoy') { const c = saga.chat(u); if (c) talk(c, () => { }, true); return; }
  if (u.kind === 'oska' || u.kind === 'neve') return run('chief', u.id);
  if (u.kind === 'una') return s.obj[0]?.label === 'Speak with Una' ? run('talked') : talk([['una', s.hint]], () => { }, true);
  if (u.kind === 'maren') { if (s.obj[0]?.label === 'Speak with Maren') return run('talked'); return talk([['maren', s.final ? 'Your father built walls. You built a fire people could find. Go on, there’s always more to do.' : s.hint]], () => { }, true); }
  if (u.kind === 'osric') return talk([['osric', G.troops() < 3 ? 'More spears. Then we’ll talk about glory.' : 'They’re good people. Bring them back.']], () => { }, true); if (u.kind === 'tamsin') return talk([['tamsin', 'He sings, you know. When he thinks nobody’s near. Something about nine gates.']], () => { }, true); if (u.kind === 'refugee') return; if (U[u.kind].troop) soldierMenu(u);
}
const ORD = { follow: 'following you', hold: 'holding ground', charge: 'charging', go: 'moving to your mark', guard: 'guarding the town', patrol: 'patrolling the walls', raid: 'hunting the enemy' };
const order = (o, at) => run('order', o, at?.x, at?.z, G.sel), led = () => !net.on || !!G.lead === net.guest, reform = () => { sfx('ui'); run('form', G.sel); };

// Talk and cards
const faces = {}, FACED = { lord: 'ruler', envoy: 'envoy', soul: 'soul' }; let conv = null;
function talk(lines, then, solo) { G.mode = 'talk'; closeMenu(); cancelPlace(); conv = { q: [...lines], then, solo, ready: false }; $('#talk').hidden = false; document.body.classList.add('talking'); advanceTalk(true); }
function advanceTalk(force) {
  const c = conv; if (!c) return; if (c.choice) return; if (!force && c.n < c.txt.length) { c.n = c.txt.length; $('#say').textContent = c.txt; return; }
  if (c.remote) return send('next', c.i);
  const l = c.q.shift(); $('#choices').innerHTML = ''; if (!l) { conv = null; $('#talk').hidden = true; document.body.classList.remove('talking'); G.mode = 'play'; if (!locked()) lock(); if (!c.solo) share(null); c.then(); return; }
  if (l.choice) { c.choice = l.choice; $('#next').textContent = l.choice.length > 2 ? `Choose with 1 to ${l.choice.length}` : 'Choose with 1 or 2'; $('#choices').innerHTML = l.choice.map((o, i) => `<button class="row" data-i="${i}"><kbd>${i + 1}</kbd><span>${o.text}</span>${o.get ? `<em>${o.get}</em>` : ''}</button>`).join(''); document.exitPointerLock?.(); if (!c.solo) share({ choice: l.choice.map(o => o.text) }); return; }
  if (l[2]) { CAST[l[0]] = [l[2].n, l[2].r]; CAST[l[0]].v = l[2].v; } const guestFace = own(FACED, l[0]); if (!c.solo) share({ who: l[0], text: l[1], ...(guestFace ? { nm: CAST[l[0]], v: CAST[l[0]].v } : {}) }); if (guestFace) visitor(l[0]); const [n, r] = CAST[l[0]]; $('#talk h3').textContent = n; $('#talk h3+small').textContent = r; $('#talk img').src = faces[l[0]]; c.txt = l[1]; c.n = 0; $('#say').textContent = ''; $('#next').textContent = touch ? 'Tap to continue' : 'Click or press E to continue'; sfx('ui');
}
function choose(i) { if (conv?.remote) return; const o = conv?.choice?.[i]; if (!o) return; conv.choice = null; onFlag(...o.flag); conv.q.unshift(...o.then); lock(); advanceTalk(true); }
let cardThen = null, cardAt = 0, cardSolo = false, cardRemote = 0;
function card(html, then, clear, solo) { G.mode = 'card'; cardSolo = !!solo; cardRemote = 0; $('#pause').hidden = true; if (!solo) share({ card: html, clear: !!clear, intro: !!G.intro }); cardThen = then; cardAt = performance.now(); const c = $('#card'); c.hidden = false; c.className = clear ? 'clear' : ''; c.innerHTML = html + `<small>${touch ? 'Tap' : 'Click or press E'} to continue</small>`; $('#hud').hidden = true; closeMenu(); }
function closeCard() { if (performance.now() - cardAt < 350) return; if (cardRemote) return send('next', cardRemote); const t = cardThen; cardThen = null; $('#card').hidden = true; $('#hud').hidden = false; G.mode = 'play'; lock(); if (!cardSolo) share(null); t?.(); }

// HUD
const mapC = $('#map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = W.SIZE;
{ const g = base.getContext('2d'), MS = W.SIZE, MH = MS / 2, im = g.createImageData(MS, MS), col = terrain.geometry.attributes.color, w = W.SEG + 1; for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) { const i = (y >> 1) * w + (x >> 1), h = heightAt(x - MH, y - MH), sh = clamp(1 + (heightAt(x - MH - 1, y - MH - 1) - h) * -0.22, 0.6, 1.4), k = (y * MS + x) * 4; const c = h < 0 ? [70, 120, 150] : [0, 1, 2].map(q => Math.pow(col.array[i * 3 + q], 0.45) * 255 * sh); im.data.set([...c, 255], k); } g.putImageData(im, 0, 0); g.fillStyle = '#2f5a2ccc'; for (const n of nodes.list) if (n.type === 'tree') { g.beginPath(); g.arc(n.x + MH, n.z + MH, 1.6, 0, 7); g.fill(); } }
function drawMap() {
  const c = mapC, c0 = G.hawk || P, R = 74, S = 148 / R; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#26312a'; c.fillRect(0, 0, 296, 296); const abroad = AB.away(c0.x); if (abroad) { c.fillStyle = 'rgb(44,92,130)'; c.fillRect(0, 0, 296, 296); } c.drawImage(abroad && shore ? shore.map : base, c0.x - (abroad ? AB.FX : 0) + (abroad ? 230 : W.SIZE / 2) - R, c0.z + (abroad ? 230 : W.SIZE / 2) - R, R * 2, R * 2, 0, 0, 296, 296); const to = p => [148 + (p.x - c0.x) * S, 148 + (p.z - c0.z) * S];
  const dot = (p, r, f, edgeIt) => { let [x, y] = to(p); const d = Math.hypot(x - 148, y - 148); if (d > 136) { if (!edgeIt) return; x = 148 + (x - 148) / d * 134; y = 148 + (y - 148) / d * 134; } c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (const b of G.builds) { const [x, y] = to(b); c.save(); c.translate(x, y); c.rotate(-b.rot); c.fillStyle = b.team ? '#8a1f16' : done(b) ? '#f3ecdd' : '#f3ecdd88'; if (b.kind === 'gate') c.fillStyle = b.open ? '#7fe08a' : '#ffd35a'; c.fillRect(-b.hx * S, -Math.max(0.8, b.hz) * S, b.hx * 2 * S, Math.max(1.6, b.hz * 2) * S); c.restore(); }
  if (!abroad) for (const n of nodes.list) if (n.amount > 0 && !n.hidden && ORE.includes(n.type)) dot(n, 4, { stone: '#d5d8da', gold: '#ffd23f', iron: '#c9704a' }[n.type]);
  if (G.trip) for (const b of G.trip.boats) if (!b.sink) { const [x, y] = to(b), q = SHIPS[b.kind]; c.save(); c.translate(x, y); c.rotate(-b.yaw); c.fillStyle = b.team ? '#ff4b38' : b.pal ? '#7fe08a' : '#ffffff'; c.beginPath(); c.ellipse(0, 0, q.W * S * 0.5, q.L * S * 0.5, 0, 0, 7); c.fill(); c.restore(); }
  if (seaAt() && G.trip.wind) { c.save(); c.translate(148, 148); c.rotate(-G.trip.wind.a); c.strokeStyle = '#bfe3ff'; c.lineWidth = 5; c.lineCap = 'round'; for (const k of [-34, 0, 34]) { c.beginPath(); c.moveTo(k, 74); c.lineTo(k, 108); c.moveTo(k - 8, 98); c.lineTo(k, 108); c.lineTo(k + 8, 98); c.stroke(); } c.restore(); }
  for (const u of G.units) if (!u.dead && !seaAt()) dot(u, u.team ? 5 : 4, u.team ? u.calm ? '#e8c87a' : '#ff4b38' : u.sick > 0 ? '#9ad13f' : U[u.kind].troop ? '#7fb2ff' : '#ffffff'); const q = goal().at?.(G); if (q && G.mode === 'play') { dot(q, 9, '#b8392c', true); dot(q, 5, '#f3ecdd', true); }
  if (net.on && A.here && (!VS.on || dist(A, P) < 30)) dot(A, 7, '#ffd35a', true); if (!G.hawk) { c.translate(148, 148); c.rotate(-P.yaw); c.fillStyle = '#fff'; c.strokeStyle = '#101c33'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); }
}
function hud() {
  $('#res').hidden = VS.on; set($('#res'), `<div id="age">${ageName()}</div>` + RES.filter(r => r === 'hide' ? G.dawn || G.res.hide > 0 : G.dawn ? r !== 'gold' && r !== 'iron' : r !== 'iron' || G.age > 1 || G.res.iron > 0).map(r => `<div>${icon(r)}${Math.floor(G.res[r])}</div>`).join('') + `<div>${icon('pop')}${pop()}<small>of ${room()}</small></div>`);
  const s = goal(); set($('#quest'), `<h3>${s.title}</h3><ul>` + s.obj.map(o => { const [a, b] = reach(o); return `<li class="${a >= b ? 'ok' : ''}">${o.label}${b > 1 ? `<b>${Math.min(a, b)} of ${b}</b>` : ''}</li>`; }).join('') + `</ul><p>${s.hint}</p>`);
  $('#warm').hidden = !G.dawn; if (G.dawn) $('#warm i').style.width = `${G.dawn.cold[net.guest ? 1 : 0]}%`; $('#hp i').style.width = `${P.hp / P.max * 100}%`; $('#st i').style.width = `${P.st}%`; const t = G.sel ? inCo(G.sel).length : G.troops(); set($('#troops'), t || G.sel ? `${G.sel ? COMPANY[G.sel] + ': ' : ''}${t} ${t === 1 ? 'soldier' : 'soldiers'} ${G.order === 'follow' && !led() ? 'following your friend' : ORD[G.order]}, ${FORMS[G.form].name}` : '');
  set($('#belt'), [['1', G.dawn && !G.dawn.axe ? 'Hands' : G.dawn ? 'Hand axe' : 'Tools', 1], ['2', G.dawn ? 'Club' : 'Sword', 2], ['3', G.dawn?.n < 2 ? 'Spear' : 'Bow', 3], ...(hasGun() ? [['4', P.gunT > 0 ? 'Loading' : 'Musket', 4]] : [])].map(([k, n, i]) => `<span data-s="${i}" class="${P.slot === i ? 'on' : ''}"><kbd>${k}</kbd>${n}</span>`).join('') + (touch || VS.on ? '' : [['B', 'Build', menu?.title === 'Build'], ['G', 'Work', menu?.title === 'Work orders'], ['T', 'Troops', menu?.title === 'Companies'], ['V', 'Hawk', G.hawk], ...(dockLvl() ? [['M', 'World', !!menu?.wide && !menu.book]] : []), ...(saga.active ? [['J', 'Story', !!menu?.book]] : [])].map(([k, n, on]) => `<span class="x${on ? ' on' : ''}"><kbd>${k}</kbd>${n}</span>`).join('')));
  let pr = '', en = null; if (!G.place && !menu && !G.hawk) { let bs = 0.12; for (const u of G.units) if (u.team && alive(u) && !u.calm) { const s = lookScore(u.x, u.y + 1.2, u.z, u.mach ? 1.2 : 0.5); if (s.d < 26 && s.a < bs) { bs = s.a; en = u; } } }
  if (!menu && !G.place && !G.hawk && toEnd()) pr = '<kbd>E</kbd> Finish them'; else if (en) pr = `${escText(saga.nameOf(en) || U[en.kind].name)}: ${Math.ceil(en.hp / en.max * 100)}%${en.open > 0 ? '. Off balance, strike now' : U[en.kind].tip ? `<br><small>${U[en.kind].tip}</small>` : ''}`; else if (G.place) pr = G.place.why || `Click to place the ${B[G.place.kind].name.toLowerCase()}. ${G.place.kind === 'wall' || G.place.kind === 'gate' ? 'It joins the end of the nearest wall' : 'R turns it'}, right click cancels.`; else if (!menu) { const f = focus(); if (f?.spark) pr = '<kbd>E</kbd> Light the fire (20 wood)'; else if (f?.tame) pr = '<kbd>E</kbd> Share your meat (20 food)'; else if (f?.shrine) pr = '<kbd>E</kbd> Read the journal'; else if (f?.chest) pr = '<kbd>E</kbd> Open the chest'; else if (f?.fin) pr = '<kbd>E</kbd> Finish them'; else if (f?.ship) pr = '<kbd>E</kbd> Sail home'; else if (seaAt()) { const e = G.trip.boats.filter(b => b.team && !b.sink).map(b => ({ b, s: lookScore(b.x, 2, b.z, 7) })).filter(q => q.s.a < 0.05 && q.s.d < 130).sort((a, b) => a.s.d - b.s.d)[0]; if (e) pr = `Enemy ${SHIPS[e.b.kind].name.toLowerCase()}: hull ${Math.ceil(e.b.hp / e.b.max * 100)}%, ${Math.round(e.s.d)} m`; } else if (f?.u) { const u = f.u; pr = u.kind === 'villager' ? u.sick > 0 ? '<kbd>E</kbd> Sick. Care for them (15 food)' : `<kbd>E</kbd> Villager: ${u.job ? JOBS[u.job].toLowerCase() : 'no work yet'}` : U[u.kind].troop ? `<kbd>E</kbd> ${U[u.kind].name}, ${COMPANY[u.grp || 1].toLowerCase()}` : `<kbd>E</kbd> Speak with ${escText(saga.nameOf(u) || U[u.kind].name)}`; } else if (f?.b) pr = done(f.b) ? (f.b.kind === 'gate' && !G.hawk ? `<kbd>E</kbd> ${gateShown(f.b) ? 'Shut' : 'Open'} the gate &nbsp; <kbd>U</kbd> Upgrade` : `<kbd>E</kbd> ${nameOf(f.b)}`) : `${B[f.b.kind].name}: ${Math.floor(f.b.prog * 100)}% built. Strike it with your tools`; else if (!G.hawk) { const n = P.slot === 1 && focusNode(); if (n) pr = `${{ tree: 'Tree', bush: 'Berry bush', stone: 'Stone', gold: 'Gold vein', iron: 'Iron ore' }[n.type]}: ${n.amount} ${W.GAIN[n.type]} left`; const b = focusBuild(4); if (b?.team) pr = `${B[b.kind].name}: ${Math.ceil(b.hp / b.max * 100)}%`; } else pr = 'Hawk view. WASD to fly, C to send troops, V to land'; } set($('#prompt'), pr);
  const lord = G.trip?.phase === 'shore' && G.units.find(u => u.kind === 'ruler' && alive(u) && !u.calm && dist(u, P) < 34), bo = lord || (G.aldric && alive(G.aldric) && steps()[G.step].title === 'The Ash King' && G.aldric); const wl = !bo && saga.boss(); $('#boss').hidden = !bo && !wl; if (wl) { $('#boss i').style.width = `${wl.hp / wl.max * 100}%`; set($('#bossName'), escText(saga.nameOf(wl))); } if (bo) { $('#boss i').style.width = `${bo.hp / bo.max * 100}%`; set($('#bossName'), lord ? escText(AB.ruler(AB.landOf(G.trip.land), G.world.lands[G.trip.land], G.world.seed)) : 'Aldric, the Ash King'); } if (menu) drawMenu(); logDraw(); drawMap();
}
const mv = new THREE.Vector3();
function marker() { const m = $('#mark'), q = G.mode === 'play' && goal().at?.(G); if (!q) { m.hidden = true; return; } const d = dist(q, P); mv.set(q.x, (q.y ?? heightAt(q.x, q.z)) + (q.isBuild ? 5 : 2.6), q.z).project(cam); let x = mv.x, y = mv.y; const behind = mv.z > 1; if (behind) { x = -x; y = -0.8; } const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.72, 1); if (behind && k <= 1) x = Math.sign(x || 1) * 0.88; else { x /= k; y /= k; } m.hidden = d < 3; m.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(-y * 0.5 + 0.5) * innerHeight}px)`; m.textContent = `${Math.round(d)} m`; }

// ---------- Input ----------
const mouse = { l: false, r: false }, stick = { x: 0, y: 0, run: false }; let sens = 1, freeLook = false, touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
const locked = () => document.pointerLockElement === canvas;
function lock() { if (touch || freeLook || locked()) return; try { const p = canvas.requestPointerLock(); p?.catch?.(() => { }); } catch { freeLook = true; } }
let lockFails = 0; document.addEventListener('pointerlockerror', () => { if (++lockFails > 1) { freeLook = true; if (G.mode === 'play') note('Mouse capture is off here. Move the mouse or use arrow keys to look'); } });
document.addEventListener('pointerlockchange', () => { if (locked()) { lockFails = 0; freeLook = false; if (G.mode === 'pause') resume(); } else if (G.mode === 'play' && !touch) pause(); });
function look(dx, dy) { if (G.mode !== 'play') return; const k = 0.0022 * sens * (P.draw > 0.3 ? 0.65 : 1); P.yaw -= clamp(dx, -200, 200) * k; P.pitch = clamp(P.pitch - clamp(dy, -200, 200) * k, -1.5, 1.5); }
document.addEventListener('mousemove', e => { if (locked() || (freeLook && !touch)) look(e.movementX, e.movementY); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
function primary(down) { if (down) { if (G.place) { if (G.place.x !== undefined) placeNow(); return; } if (menu) { pick(menu.sel); return; } } mouse.l = down; }
document.addEventListener('mousedown', e => { if (touch || G.mode !== 'play' || e.target.closest?.('.panel')) return; if (!locked() && !freeLook) { lock(); return; } if (e.button === 0) primary(true); if (e.button === 2) { if (G.place) cancelPlace(); else if (menu) closeMenu(); else mouse.r = true; } });
document.addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
document.addEventListener('wheel', e => { if (G.mode !== 'play') return; const s = Math.sign(e.deltaY); if (performance.now() - pushed < 90) return; pushed = performance.now(); if (menu) { menu.sel = (menu.sel + s + menu.list.length) % menu.list.length; drawMenu(); } else if (G.place) G.place.rot += s * Math.PI / 12; else { const n = hasGun() ? 4 : 3; P.slot = (P.slot - 1 + s + n) % n + 1; P.draw = 0; } }, { passive: true });
$('#talk').addEventListener('click', e => { const b = e.target.closest('button'); e.stopPropagation(); if (b) choose(+b.dataset.i); else advanceTalk(); }); $('#card').addEventListener('click', e => { e.stopPropagation(); closeCard(); });
document.addEventListener('click', e => { if (G.mode === 'talk' && !e.target.closest('#talk')) advanceTalk(); else if (G.mode === 'card' && locked()) closeCard(); });
function act(code) {
  if (G.mode === 'card') { if (['KeyE', 'Space', 'Enter'].includes(code)) closeCard(); return; } if (G.mode === 'talk') { if (/^Digit[1-9]$/.test(code) && conv?.choice) choose(+code[5] - 1); else if (['KeyE', 'Space', 'Enter'].includes(code)) advanceTalk(); return; }
  if (G.mode === 'pause') { if (code === 'KeyP') { lock(); resume(); } return; } if (G.mode !== 'play' || (VS.on && !VS.key(code))) return;
  if (/^Digit[1-9]$/.test(code)) { const n = +code[5]; if (menu) pick(n - 1); else if (n < (hasGun() ? 5 : 4)) { cancelPlace(); P.slot = n; P.draw = 0; sfx('ui'); } return; }
  if (code === 'KeyE') interact(); if (code === 'KeyB') { if (menu?.title === 'Build') closeMenu(); else if (G.trip && !abroad()) note(noBuild()); else { cancelPlace(); buildMenu(); } } if (code === 'KeyU') { const f = focus(); if (menu) closeMenu(); else if (f?.b) buildingMenu(f.b); } if (code === 'KeyT') menu ? closeMenu() : troopMenu(); if (code === 'KeyG') menu?.title === 'Work orders' ? closeMenu() : ordersMenu(); if (code === 'KeyR' && G.place) G.place.rot += Math.PI / 4;
  if (code === 'KeyF') reform(); if (code === 'KeyQ') order(G.order === 'follow' && !led() ? 'follow' : { follow: 'hold', hold: 'charge', charge: 'follow', go: 'follow', guard: 'follow', patrol: 'follow', raid: 'follow' }[G.order]); if (code === 'KeyC') order('go', aim()); if (code === 'KeyM') { if (menu?.wide) closeMenu(); else if (calmTrip()) { cancelPlace(); travelMenu(); } else if (dockLvl() && !G.trip) { cancelPlace(); worldMenu(); } else note(!G.trip ? 'Build a dock on the river to reach the world' : G.trip.phase === 'sea' ? 'Sail back south to go home' : 'Not in the middle of a fight. Go back to your ship and press E to leave'); } if (code === 'KeyV' && !seaAt()) { G.hawk = G.hawk ? null : { x: P.x, z: P.z, t: 0 }; closeMenu(); } if (code === 'KeyJ') { if (menu?.book) closeMenu(); else if (saga.active) { cancelPlace(); bookMenu(); } else note('Your chronicle opens when the first story ends'); } if (code === 'KeyP') pause(); if (code === 'Escape') { if (menu) closeMenu(); else if (G.place) cancelPlace(); else pause(); }
}
document.addEventListener('keydown', e => { if (e.target.matches?.('input')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && G.mode !== 'title' && G.mode !== 'pause') e.preventDefault(); if (e.metaKey || e.ctrlKey) return; keys[e.code] = true; if (!e.repeat && !((e.code === 'Enter' || e.code === 'Space') && e.target.tagName === 'BUTTON')) act(e.code); });
document.addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; $('#reload').hidden = $('#invite').hidden = net.guest; $('#quit').textContent = net.guest ? 'Leave game' : 'Title screen'; mouse.l = mouse.r = false; showHard(), $('#pause').hidden = false; save(true); document.exitPointerLock?.(); } function resume() { $('#pause').hidden = true; if (G.mode === 'pause') G.mode = 'play'; }
$('#saveNow').onclick = () => { const ok = save(true); $('#saveNow').textContent = net.guest ? 'Your friend’s game saves' : ok ? 'Saved' : G.trip ? 'Not while abroad' : 'Not during a fight'; setTimeout(() => $('#saveNow').textContent = 'Save now', 1800); }; $('#resume').onclick = () => { lock(); resume(); }; $('#reload').onclick = () => { $('#pause').hidden = true; restart(true); lock(); }; $('#quit').onclick = () => { if (net.guest) return leave(); $('#pause').hidden = true; G.mode = 'title'; $('#hud').hidden = true; $('#touch').hidden = true; $('#title').hidden = false; titleButtons(); };
function showHard() { $('#hard').innerHTML = HARD.map((h, i) => `<button data-h="${i}" aria-pressed="${G.hard === i}" ${net.guest ? 'disabled' : ''}>${h.n}</button>`).join(''); $('#hardNote').textContent = net.guest ? 'Your friend’s game sets this.' : ['Weaker enemies, room to learn.', 'Even fights.', 'They block, dodge, surround you and come in greater numbers.', 'For two good players. They hit very hard.'][G.hard] + ' New enemies follow it at once.'; }
$('#hard').onclick = e => { const b = e.target.closest('button'); if (!b || net.guest) return; e.stopPropagation(); G.hard = +b.dataset.h; showHard(); }; showHard();
{ const b = $('#gore'); b.checked = gore; b.onchange = () => { gore = b.checked; try { localStorage.setItem('hearthfall.gore', gore ? '1' : '0'); } catch { } }; }
$('#vol').oninput = e => setVolume(+e.target.value); $('#sens').oninput = e => sens = +e.target.value; $('#qual').oninput = e => { auto = false; setQuality(+e.target.value); try { localStorage.setItem('hearthfall.quality', quality); localStorage.setItem('hearthfall.qualityset', '1'); } catch { } };
$('#keys').innerHTML = [['W A S D', 'Move'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Speak, use, open gates'], ['1 2 3', 'Tools, sword, bow'], ['Right mouse', 'Block, or parry just in time'], ['B', 'Build'], ['G', 'Work orders, town on its own'], ['T', 'Companies and their tasks'], ['U', 'Upgrade the building you face'], ['Q', 'Follow, hold, charge'], ['F', 'Change formation'], ['C', 'Send troops where you look'], ['V', 'Hawk view'], ['M', 'World map, with a dock'], ['J', 'Your chronicle'], ['P', 'Pause']].map(([k, t]) => `<div><kbd>${k}</kbd>${t}</div>`).join('');
function setupTouch() {
  document.body.classList.add('touch'); $('#touch').hidden = false; if ($('#touch').children.length > 1) return; const mk = (t, r, b, down, up) => { const e = document.createElement('button'); e.textContent = t; e.style.right = r + 'px'; e.style.bottom = b + 'px'; e.addEventListener('pointerdown', v => { v.preventDefault(); v.stopPropagation(); down(); }); if (up) for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, up); $('#touch').append(e); };
  mk('Use', 24, 176, () => act('KeyE')); mk('Strike', 24, 104, () => primary(true), () => mouse.l = false); mk('Jump', 96, 104, () => { keys.Space = true; setTimeout(() => keys.Space = false, 120); }); mk('Build', 96, 176, () => act('KeyB')); mk('Work', 168, 104, () => act('KeyG')); mk('Hawk', 168, 176, () => act('KeyV')); mk('Orders', 24, 248, () => act('KeyQ')); mk('Block', 96, 248, () => { if (G.place) cancelPlace(); else mouse.r = true; }, () => mouse.r = false); mk('Form', 24, 320, () => act('KeyF')); mk('Troops', 96, 320, () => act('KeyT')); mk('More', 168, 320, () => act('KeyU')); mk('World', 24, 392, () => act('KeyM')); mk('Pause', 168, 248, () => act('KeyP'));
  let sid = null, lid = null, lx, ly; const kn = $('#stick i'); canvas.addEventListener('pointerdown', e => { if (e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.4 && sid === null) { sid = e.pointerId; mvs(e); } else { lid = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  function mvs(e) { const b = $('#stick').getBoundingClientRect(); let x = (e.clientX - b.x - 56) / 48, y = (e.clientY - b.y - 56) / 48; const l = Math.hypot(x, y); stick.run = l > 1.35; if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; kn.style.transform = `translate(${x * 34}px,${y * 34}px)`; }
  canvas.addEventListener('pointermove', e => { if (e.pointerId === sid) mvs(e); else if (e.pointerId === lid) { look((e.clientX - lx) * 2.4, (e.clientY - ly) * 2.4); lx = e.clientX; ly = e.clientY; } }); const end = e => { if (e.pointerId === sid) { sid = null; stick.x = stick.y = 0; stick.run = false; kn.style.transform = ''; } if (e.pointerId === lid) lid = null; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  $('#belt').addEventListener('click', e => { const s = e.target.closest('[data-s]'); if (s) act('Digit' + s.dataset.s); });
}

// ---------- Save, load, start ----------
const KEY = 'hearthfall.save.1', PREV = 'hearthfall.save.previous', MATE = 'hearthfall.save.friend', CAVE = 'hearthfall.save.cave', CAVEWAS = 'hearthfall.save.cave.previous'; let SLOT = KEY, memSave = null, sentAt = -99;
const store = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, fetchSave = k => { let t = null; try { t = localStorage.getItem(k); } catch { } if (k === SLOT) t ||= memSave; try { const d = t && JSON.parse(t); return d && goodSave(d) ? d : null; } catch { return null; } };
const goodSave = d => d && typeof d === 'object' && d.res && Array.isArray(d.units) && Array.isArray(d.builds) && Array.isArray(d.nodes) && Array.isArray(d.p) && d.builds.some(b => b[0] === 'hall') && d.builds.every(b => own(B, b[0])) && d.units.every(u => own(U, u[0])) && Number.isInteger(d.step) && d.step >= 0 && d.step < (d.dawn ? DAWN.STEPS : STEPS).length;
/** Writes the story down. Returns false when it is a bad moment, such as the middle of a raid. */
function save(soft) {
  if (net.guest || VS.on || (G.trip && !calmTrip())) return false; stow(); const hs = G.trip && homeSpot(), fit = u => G.trip && AB.away(u.x) ? [hs.x + (u.id % 5) - 2, hs.z + 2 + (u.id % 3)] : [u.x, u.z];
  if (saga.talking || (saga.run && saga.run.done)) return false; if (soft && (stepBusy || steps()[G.step].raid || G.units.some(u => u.team && !u.home && !u.dead) || G.down)) return false; if (P.hp <= 0) return false;
  const d = { v: 2, versus: VS.pack(), ...(G.dawn ? { dawn: DAWN.plain(G.dawn) } : {}), hard: G.hard, when: Date.now(), t: Math.round(G.t), res: G.res, age: G.age, step: G.step, flags: G.flags, up: G.up, vet: G.vet, auto: G.auto, ring: G.ring || null, bonus: G.bonusPop || 0, world: G.world, saga: saga.data(), ords: G.ords.map(q => q && { o: q.o === 'charge' ? 'follow' : q.o, at: G.trip ? null : q.at, lead: 0, form: q.form }), hand: G.hand, day: G.dayTo ?? G.day, p: [...(hs ? [hs.x, hs.z] : [P.x, P.z]), P.yaw], units: G.units.filter(u => !u.team && !u.dead && !u.sg && !u.ally && (!G.trip || u.trip || !AB.away(u.x))).map(u => [u.kind, +fit(u)[0].toFixed(1), +fit(u)[1].toFixed(1), u.v, u.job, Math.round(u.hp), u.grp || 0, u.own ? 1 : 0, u.kills || 0, u.max, Math.ceil(u.sick || 0)]), graves: G.graves || [], builds: G.builds.filter(b => !b.team && !AB.away(b.x)).map(b => [b.kind, +b.x.toFixed(3), +b.z.toFixed(3), +b.rot.toFixed(4), +b.prog.toFixed(3), Math.round(b.hp), b.lvl + (b.work ? 1 : 0), b.kind === 'wall' ? +b.len.toFixed(3) : 0, b.open ? 1 : 0, b.steward || 0]), nodes: nodes.list.filter(n => !n.spare && n.amount !== nodes.full(n)).map(n => [n.id, n.amount]), finds: nodes.list.filter(n => n.spare && n.amount > 0).map(n => [n.type, +n.x.toFixed(2), +n.z.toFixed(2), n.amount, n.hidden ? 1 : 0]) };
  memSave = JSON.stringify(d); const ok = store(SLOT, memSave); if (net.on && G.t - sentAt > 20) { sentAt = G.t; send('keep', JSON.stringify({ ...d, versus: undefined })); } return ok;
}
const readSave = (k = SLOT) => fetchSave(k), slotFor = k => { if (SLOT !== k) { SLOT = k; memSave = null; } };
function saveNow() { if (net.guest) return note('Your friend’s game keeps the save. You get a copy as you play'); note(save(true) ? 'Progress saved' : G.trip && !calmTrip() ? 'The game saved when you set sail. It saves again when you are home' : steps()[G.step].raid || G.units.some(u => u.team && !u.home && !u.dead) ? 'You can’t save during a fight. Your last save is safe' : 'Could not save just now'); }
const tellSave = d => { const s = (d.dawn ? DAWN.STEPS : STEPS)[d.step], w = d.when ? new Date(d.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Older save'; return `${s.final && !d.dawn ? d.saga?.on ? `Chapter ${(d.saga.n | 0) + 1}, ${yearName(d.saga.year | 0 || 1)}` : 'Story finished' : s.title}. ${d.dawn ? DAWN.AGES[(d.dawn.n | 0) - 1] || DAWN.AGES[0] : AGES[d.age]}, ${d.units.length} people. ${w}`; };
const escText = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Every save on this computer, with ways to carry one somewhere else. */
function savesPanel(msg = '', bad) {
  const L = [[KEY, 'Your story'], [CAVE, 'Your cavemen'], [CAVEWAS, 'Cavemen you had before'], [MATE, 'Story you share with your friend'], [PREV, 'Story you had before']].map(([k, n]) => [k, n, fetchSave(k)]).filter(r => r[2]), el = $('#saves');
  el.innerHTML = `<h2>Saved stories</h2><p>The game saves by itself as you play. Saves live in this browser, so keep a file if you want to move one.</p>` + (L.map(([k, n, d]) => `<section><h3>${n}</h3><p>${escText(tellSave(d))}</p><div class="b"><button class="go" data-play="${k}">Play</button><button data-file="${k}">Save to a file</button></div></section>`).join('') || '<section><p>Nothing saved yet.</p></section>') + `<section><h3>Bring one in</h3><p>Pick a Hearthfall save file from this computer.</p><div class="b"><button data-open="1">Open a save file</button><input type="file" accept=".json,.hearthfall" hidden></div></section><p role="status" class="${bad ? 'bad' : ''}">${escText(msg)}</p><button data-shut="1">Close</button>`; el.hidden = false;
}
$('#saves').addEventListener('click', e => {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const q = b.dataset; if (q.shut) return void ($('#saves').hidden = true); if (q.open) return $('#saves input').click();
  if (q.file) { const a = document.createElement('a'), d = fetchSave(q.file); if (!d) return; a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = `hearthfall-${new Date(d.when || Date.now()).toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return savesPanel('Saved to your downloads.'); }
  if (q.play) playSave(fetchSave(q.play), q.play);
});
$('#saves').addEventListener('change', async e => { const f = e.target.files?.[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!goodSave(d)) throw 0; playSave(d, 'file'); } catch { savesPanel('That file is not a Hearthfall save.', true); } });
/** Starts from a save. The story it replaces moves to "before", so nothing is lost. */
function playSave(d, from) { if (!d || net.guest) return; const to = d.dawn ? CAVE : KEY; slotFor(to); if (from !== to) { const was = readSave(); if (was) store(d.dawn ? CAVEWAS : PREV, JSON.stringify(was)); memSave = JSON.stringify(d); store(to, memSave); } $('#saves').hidden = true; startAudio(); restart(true); lock(); }
const dawnSet = new THREE.Group(); scene.add(dawnSet); dawnSet.visible = false; const oldSolid = [], campSolid = [];
/** Turns the valley back ten thousand years, or forward again. Only what stands in it changes, never the ground. */
function setEra(d) {
  const was = !!G.dawn, now = !!d; G.dawn = d ? DAWN.mend(d) : null; ERA.dawn = now; if (now) stone1.bind();
  if (was !== now) {
    for (const o of fixed.children) if (o.userData.hearth !== 1) { o.userData.gone = now; o.visible = !now; o.userData.hidden = false; } if (now) { if (!dawnSet.children.length) buildCamps(); oldSolid.push(...solid.splice(1)); solid.push(...campSolid); } else { solid.splice(1); solid.push(...oldSolid.splice(0)); }
    if (ART.ok) for (const k in held) { const n = k === 'bow' ? 'v_off' : 'v_hand'; held[k].children[0].geometry = armSkin(n, now); } if (ART.ok) off.children[0].geometry = armSkin('v_hand', now); dawnSet.visible = now; G.dirty = true;
  }
}
function buildCamps() {
  const put = (n, x, z, rot, box, k = 1) => { const m = model(n); m.position.set(x, heightAt(x, z) - 0.05, z); m.rotation.y = rot; m.scale.setScalar(k); dawnSet.add(m); if (box) campSolid.push({ x, z, rot, hx: box, hz: box }); };
  for (const [i, c] of DAWN.TRIBES.entries()) { for (const a of [0.5, 1.9, 3.2, 4.6]) put(i ? 'tent2' : a > 3 ? 'tent3' : 'tent2', c.x + Math.sin(a) * 9.5, c.z + Math.cos(a) * 9.5, a + Math.PI, 1.6, i ? 0.92 : 1); put('fire', c.x, c.z, 0, 0.6); put(i ? 'rack2' : 'rack', c.x + 5, c.z - 1, 0.8, 1.2); put('mask' + c.mask, c.x - 3, c.z + 4, 0.3, 0, 2.4); dawnSet.children[dawnSet.children.length - 1].position.y += 1.9; put('totem', c.x - 3, c.z + 3.7, 0.3, 0.3, 0.85); }
  put('den', DAWN.DEN.x, DAWN.DEN.z - 2, 2.2, 1.9);
}
function dawnFires() { G.fires = G.dawn ? [...(G.dawn.lit ? [baseFires[0]] : []), ...DAWN.TRIBES.map(c => ({ x: c.x, z: c.z, s: 1, y: heightAt(c.x, c.z) + 0.25 }))] : [...baseFires]; }
function freshCave() {
  clear(); setEra(DAWN.fresh()); showHard(); VS.load(null); G.world = AB.newWorld(); Object.assign(G, { res: { food: 20, wood: 0, stone: 0, gold: 0, iron: 0, hide: 0 }, age: 0, step: 0, flags: {}, up: { steel: 0, mail: 0 }, hand: { food: 0, wood: 0, stone: 0, gold: 0, iron: 0, hide: 0 }, day: 0.33 }); addBuilding('hall', 0, 0); scatter(); noMetal(); dawnFires();
  addUnit('una', 2.6, 11.6, { at: { x: 2.6, z: 11.6 } }); for (const [x, z] of [[-3, 11], [-2.5, 6.6], [3.2, 7.2]]) addUnit('villager', x, z); Object.assign(P, { x: 5, z: 21, yaw: 0.35 }); P.y = ground(P.x, P.z);
}
/** Gold and iron are in the hills, but nobody knows what they are yet. */
function noMetal() { for (const n of nodes.list) if ((n.type === 'gold' || n.type === 'iron') && n.amount > 0) nodes.remove(n, false); }
function clear() { endTrip(); G.graves = []; for (const u of G.units) scene.remove(u.m.root); for (const b of [...G.builds]) removeBuilding(b); for (const s of G.shots) scene.remove(s.m); if (G.openGate) { fixed.remove(G.openGate); G.openGate = null; } Object.assign(G, { units: [], builds: [], obst: [], shots: [], raids: [], bands: [], burns: [], ords: newOrds(), auto: { town: true, walls: true }, vet: { spear: 0, archer: 0, knight: 0, musket: 0, cannon: 0 }, ring: null, bonusPop: 0, fires: [...baseFires], aldric: null, hawk: null, down: 0, dayTo: null, lastRaid: 0 }); net.full = true; Object.assign(A, { x: 4, z: 14, hp: 100, hurtT: 9 }); for (const w of WALLS) { w.hp = 150; w.s.dead = false; w.m.visible = true; w.m.userData.hidden = false; } nodes.reset(); scoutT = {}; saga.load(null); propKey = '?'; closeMenu(); cancelPlace(); Object.assign(P, { hp: 100, st: 100, slot: 1, pitch: 0, vy: 0, vx: 0, vz: 0, draw: 0 }); herd(); }
function fresh() { clear(); setEra(null); showHard(); VS.load(null); G.world = AB.newWorld(); Object.assign(G, { res: { food: 40, wood: 15, stone: 0, gold: 0, iron: 0, hide: 0 }, age: 0, step: 0, flags: {}, up: { steel: 0, mail: 0 }, hand: { food: 0, wood: 0, stone: 0, gold: 0, iron: 0, hide: 0 }, day: 0.29 }); addBuilding('hall', 0, 0); scatter(); addUnit('maren', 2.6, 11.6, { at: { x: 2.6, z: 11.6 } }); for (const [x, z] of [[-3, 11], [-2.5, 6.6], [3.2, 7.2], [-5.5, 9]]) addUnit('villager', x, z); Object.assign(P, { x: 5, z: 21, yaw: 0.35 }); P.y = ground(P.x, P.z); }
function load(d) { clear(); setEra(d.dawn || null); G.graves = (Array.isArray(d.graves) ? d.graves : []).filter(a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)).slice(0, 40); G.hard = Number.isInteger(d.hard) ? clamp(d.hard, 0, 3) : 2; if (d.hard === undefined) setTimeout(() => note('Enemies fight harder now. Change it under Pause'), 4000); showHard(); VS.load(d.versus); saga.load(d.saga); G.world = AB.mendWorld(d.world); Object.assign(G, { res: { iron: 0, hide: 0, ...d.res }, age: d.age, flags: d.flags, up: d.up, hand: { iron: 0, hide: 0, ...d.hand }, day: d.day, vet: { ...G.vet, ...d.vet }, auto: { ...G.auto, ...d.auto }, ring: d.ring || null, bonusPop: d.bonus || 0 }); if (Array.isArray(d.ords)) G.ords = newOrds().map((q, i) => q && { ...q, ...d.ords[i] }); for (const b of d.builds) addBuilding(...b.slice(0, 9)).steward = b[9] || 0; for (const [k, x, z, v, job, hp, grp, own, kills, max, sick] of d.units) addUnit(k, x, z, { v, job, hp, own: !!own, kills: kills || 0, ...(grp ? { grp } : {}), ...(max && max < 1e8 ? { max } : {}), ...(sick > 0 && k === 'villager' ? { sick: Math.min(170, +sick) } : {}), ...(k === 'maren' || k === 'una' ? { at: { x: 2.6, z: 11.6 } } : {}), ...(k === 'oska' || k === 'neve' ? { at: { x, z } } : {}) }); if (G.dawn) { dawnFires(); noMetal(); } for (const [i, a] of d.nodes) if (nodes.list[i] && !nodes.list[i].spare) nodes.restore(nodes.list[i], a); for (const q of Array.isArray(d.finds) ? d.finds : []) { const [t, x, z, a, h] = Array.isArray(q) ? q : [], far = Math.hypot(x, z) > 158, n = nodes.list.find(o => o.spare && o.type === t && o.amount <= 0 && !!o.rich === far) || nodes.list.find(o => o.spare && o.type === t && o.amount <= 0); if (n && [x, z, a].every(Number.isFinite) && a > 0) nodes.place(n, clamp(x, -280, 280), clamp(z, -280, 280), Math.min(a, nodes.full(n)), !!h); } for (const n of nodes.list) if (n.type === 'iron' && G.builds.some(b => edge(b.obst, n.x, n.z) < n.r)) nodes.remove(n); Object.assign(P, { x: d.p[0], z: d.p[1], yaw: d.p[2] }); P.y = ground(P.x, P.z); if (d.flags.gate) { G.openGate = prop('ashgateOpen', 0, -120); } else addBuilding('ashgate', 0, -120); saga.settle(); }
function restart(cont) { $('#pause').hidden = true; const d = cont && readSave(); $('#title').hidden = true; $('#hud').hidden = false; G.intro = false; if (d) { load(d); G.mode = 'play'; startStep(d.step, true); } else { const cave = SLOT === CAVE; if (cave) freshCave(); else { fresh(); addBuilding('ashgate', 0, -120); } const INTRO2 = cave ? DAWN.INTRO : INTRO; let i = 0; G.intro = true; G.day = 0.2; const nx = () => { if (i < INTRO2.length) card(`<p style="font-size:25px">${INTRO2[i++]}</p>`, nx, true); else { G.intro = false; G.day = cave ? 0.33 : 0.29; startStep(0); } }; nx(); } if (touch) setupTouch(); }
function titleButtons() {
  const s = readSave(KEY), cv = readSave(CAVE), pal = palCode() && !kept(HOSTS); $('#start').innerHTML = (pal ? '<button class="go" id="palGo">Join your friend</button>' : '') + (s ? `<button ${pal ? '' : 'class="go"'} id="cont">Continue</button>` : '') + `<button ${s || pal ? '' : 'class="go"'} id="new">New story</button>${cv ? '<button id="cavego">Continue as cavemen</button>' : ''}<button id="cave">${cv ? 'New cavemen' : 'Begin as cavemen'}</button><button id="pals">Play with a friend</button><button id="files">Saved stories</button>` + (s ? `<p id="last">${escText(tellSave(s))}</p>` : '') + (cv ? `<p>Cavemen: ${escText(tellSave(cv))}</p>` : ''); const on = (q, f) => { const e = $(q); if (e) e.onclick = v => { v.stopPropagation(); f(); }; }, st = c => { stopSeek(); startAudio(); restart(c); lock(); if (kept(HOSTS) && !room1) hostRoom(); };
  on('#palGo', () => seek()); on('#pals', coop); on('#files', () => savesPanel()); on('#cont', () => { slotFor(KEY); st(true); }); on('#cavego', () => { slotFor(CAVE); st(true); }); on('#cave', () => { if (cv) store(CAVEWAS, JSON.stringify(cv)); slotFor(CAVE); memSave = null; st(false); }); on('#new', () => { slotFor(KEY); if (s) store(PREV, JSON.stringify(s)); st(false); }); // the old story is kept under Saved stories
}
/** A likeness of a ruler or envoy, painted the first time they speak. */
function visitor(k) { const v = CAST[k].v || 0, kind = k === 'soul' && /^Child/.test(CAST[k][1]) ? 'kid' : FACED[k], id = kind + '_' + v; if (!faces[id]) { portraits({ [id]: [kind, v] }); fit(); } faces[k] = faces[id]; }
function portraits(who = Object.fromEntries(Object.keys(CAST).map(k => [k, [k, 0]]))) {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 0.88, 0.1, 10), a = new THREE.DirectionalLight(0xffe2c0, 3.4), b = new THREE.DirectionalLight(0x7fa4ff, 1.6); a.position.set(1.5, 2, 2); b.position.set(-2, 1, -0.5); s.add(a, b, new THREE.HemisphereLight(0xffffff, 0x443322, 0.9)); s.background = new THREE.Color(0x2a4470); renderer.setPixelRatio(1); renderer.setSize(264, 300, false);
  for (const k in who) { const m = person(...who[k]); m.root.rotation.y = 0.32; s.add(m.root); c.position.set(0, 1.68, 1.75); c.lookAt(0, 1.6, 0); renderer.render(s, c); faces[k] = canvas.toDataURL('image/png'); s.remove(m.root); }
}
let quality = ART.touch ? 1 : 1.5, auto = true; $('#qual').value = quality; function fit() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); view3?.fit(); const h = renderer.domElement.height * 0.72; flames.m.material.uniforms.h.value = dust.m.material.uniforms.h.value = h; } addEventListener('resize', fit);

/** One dial for everything that costs drawing time: sharpness, grass, tree detail, edges and how many people are fully dressed. */
function setQuality(q) { quality = q; ART.dense = clamp(q / 1.25, 0.3, 1); nearU.value = ART.touch || q < 1 ? 30 : 46; $('#qual').value = q; const sh = q < 1 ? 1024 : 2048; if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } view3?.samples(q >= 1.25 ? 4 : q >= 0.75 ? 2 : 0); fit(); }
let nextQ = 0;

// ---------- Main loop ----------
const view3 = ART.ok ? await makeLook(renderer, scene, cam, W) : null;
let odd = false, last = performance.now(), hudT = 0, slow = 0, saveT = 0;
function light(dt) {
  if (G.dayTo !== null) { let d = G.dayTo - G.day; if (d < -0.02) d += 1; if (Math.abs(d) < 0.004) { G.day = G.dayTo; G.dayTo = null; } else G.day = (G.day + Math.min(d, clamp(d * 0.25, 0.004, 0.018) * dt)) % 1; /* the sun is never seen to race */ } else if (live()) G.day = (G.day + dt / 1440 * (G.day > 0.82 || G.day < 0.2 ? 1.6 : 1)) % 1;
  const { dir, night } = W.setSky(G.day, sun, hemi, scene.fog); G.night = night; renderer.toneMappingExposure = 1.02 + night * 0.62; scene.fog.density = (AB.away(cam.position.x) ? 0.0056 : 0.0044) + night * 0.002; water.material.uniforms.uFog.value = scene.fog.density; if (shore) { seaTop.position.set(cam.position.x, 0, cam.position.z); const ub = water.material.uniforms, wn = G.trip?.wind; W.sea.amp = ub.uAmp.value = lerp(W.sea.amp, wn ? 0.45 + 0.75 * wn.s : 0.7, Math.min(1, dt * 0.3)); ub.uBoat.value.forEach((v, i) => { const b = G.trip?.boats[i]; if (b && !b.sink) v.set(b.x - AB.FX, b.z, b.yaw, Math.max(0, b.v)); else v.set(0, 0, 0, 0); }); } const c = G.hawk ? { x: G.hawk.x, z: G.hawk.z } : G.mode === 'title' || G.intro ? { x: 0, z: 0 } : P, k = 104 / 2048, sx = Math.round(c.x / k / 8) * k * 8, sz = Math.round(c.z / k / 8) * k * 8; sun.target.position.set(sx, 3, sz); sun.position.set(sx + dir.x * 120, 3 + dir.y * 120, sz + dir.z * 120);
  const f = 0.85 + Math.sin(G.t * 11) * 0.07 + Math.sin(G.t * 23.7) * 0.06; hearthLight.intensity = G.dawn && !G.dawn.lit ? 0 : (10 + night * 55) * f; pyreLight.intensity = G.dawn ? 0 : (30 + night * 60) * f; { const w = G.dawn && stone1.winter() ? Math.min(1, G.dawn.snow / 14, (DAWN.WINTER - G.dawn.snow) / 14) : 0; winterU.value = w; if (w > 0.1 && G.mode === 'play') for (let i = 0; i < 3; i++) dust.add(cam.position.x + rand(-14, 14), cam.position.y + rand(3, 9), cam.position.z + rand(-14, 14), { vx: rand(0.2, 1), vy: rand(-2, -1.2), vz: rand(-0.4, 0.4), l: rand(3, 5), s: 0.07, e: 1, r: 1, gr: 1, b: 1, a: 1.4 * w }); } torch.position.set(P.x - Math.sin(P.yaw) * 0.6 + Math.cos(P.yaw) * 0.5, P.y + 2, P.z - Math.cos(P.yaw) * 0.6 - Math.sin(P.yaw) * 0.5); torch.intensity = G.mode === 'title' || G.intro ? 0 : (G.dawn && !G.dawn.lit ? 0 : night * 9 * f); GLOW.emissiveIntensity = 0.15 + night * 1.9; sky.position.copy(cam.position); W.eye.value.copy(cam.position);
}
function tick(dt) {
  G.t += dt; W.time.value = G.t; if (G.dirty) survey(); gatesTick(dt);
  mate(dt); if (net.guest) guestTick(dt);
  else if (VS.on) VS.run(dt);
  else if (live()) {
    boatsTick(dt); worldTick(dt); findsTick(dt); if (G.mode === 'play') playerTick(dt); if (net.on) allyTick(dt); unitsTick(dt); buildsTick(dt); steward(dt); if (G.dawn && G.mode === 'play') stone1.tick(dt); if (!net.guest && G.mode === 'play' && !G.trip) wilds.tick(dt, G.hall && !busy() && !saga.fighting() && (G.dawn ? G.step > 7 : G.step >= 5)); deerTick(dt); shotsTick(dt); burnsTick(dt); if (G.mode === 'play') placeTick();
    bandsTick(dt); for (const r of G.raids) { r.t -= dt; if (r.t <= 0 || (G.raidDone >= G.raidTotal - G.raids.reduce((n, q) => n + size(q.c), 0) && r.t > 6 && (r.t = 6))) { if (r.t <= 0) { r.on = 1; snd('horn'); spawn(r.c, rand(-22, 22), -74, 5, () => ({ quest: true })); say('More raiders from the north'); } } } G.raids = G.raids.filter(r => !r.on);
    const st = steps()[G.step]; if (!G.dawn && !G.trip && G.day > 0.79 && G.day < 0.82 && st.ch >= 2 && !st.raid && !saga.fighting() && G.flags.ending !== 'mercy' && G.t - (G.lastRaid || 0) > 200 && st.title !== 'The Ash King') { G.lastRaid = G.t; G.raid({ raider: st.ch, ashbow: st.ch - 1, shield: 1, berserker: 1 }, false); }
    if (st.title === 'The road north' && G.flags.tamsin === 'free' && !G.flags.gate && heroes().some(h => dist(h, G.sitesPos.gate) < 34)) { openGate(); say('The gate swings open. Tamsin is standing in it.'); }
    saveT += dt; if (saveT > 40) { saveT = 0; save(true); } if (!G.trip) stepTick(); saga.tick(dt); audio.tense = !!nearestFoe({ ...P, team: 0 }, 45);
  } else { for (const u of G.units) if (G.mode === 'title' || G.mode === 'talk' || G.mode === 'card') animate(u, dt); if (G.mode === 'title' || G.intro) deerTick(dt); }
  if (G.mode === 'talk' && conv && !conv.choice && conv.n < conv.txt?.length) { conv.n = Math.min(conv.txt.length, conv.n + dt * 55); $('#say').textContent = conv.txt.slice(0, conv.n | 0); }
  crowd(); hideFar(); placesTick(dt); doomTick(dt); goreTick(dt); moor(); sagaProps(); nodes.update(dt); firesTick(dt); flames.tick(dt); dust.tick(dt); camera(dt); light(dt); grass(cam.position); musicTick(G.night > 0.5);
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw); if (G.mode !== 'pause' || net.on) tick(dt);
  hudT += dt; if (hudT > 0.09 && !$('#hud').hidden) { hudT = 0; hud(); } VS.bar(); if (!$('#hud').hidden) { marker(); mateTag(); } renderer.shadowMap.needsUpdate = (odd = !odd) || raw > 0.04; if (view3) view3.draw(G.day, quality, raw); else renderer.render(scene, cam);
  if (auto && raw < 0.2 && G.mode === 'play' && !document.hidden) { slow = lerp(slow, raw, 0.025); if (now > nextQ && slow > 0.0225 && quality > 0.5) { setQuality(Math.max(0.5, quality - (slow > 0.033 ? 0.5 : 0.25))); slow = 0.017; nextQ = now + 3500; try { localStorage.setItem('hearthfall.quality', quality); } catch { } } }
}
// ---------- Playing together ----------
const VER = 9, STEP = 66, KINDS = Object.keys(U), BKINDS = Object.keys(B), TOOLS = [null, 'axe', 'pick', 'hammer', 'sword', 'bow', 'musket', 'fist', 'flintaxe', 'club', 'flintspear'], JOBK = [null, ...Object.keys(JOBS)], TEAM = { friend: 1, friendbow: 1, friendgun: 1 };
const esc = t => String(t).slice(0, 400).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), num = (v, d = 0) => Number.isFinite(v) ? v : d;
const worldId = () => nodes.list.slice(0, nodes.base).reduce((h, n) => (Math.imul(h, 31) + Math.round(n.x * 10) * 7 + Math.round(n.z * 10) + n.type.length) | 0, nodes.base);
function live() { return G.mode === 'play' || (net.on && net.host && (G.mode === 'pause' || (G.mode === 'talk' && !!conv?.solo) || (G.mode === 'card' && cardSolo))); }
function pose() { return [P.x, P.y, P.z, P.yaw, P.pitch, P.slot, P.swing, P.draw, P.block ? 1 : 0, P.hp, P.max, P.st, G.mode === 'play' && P.hp > 0 ? 1 : 0, G.hawk ? 1 : 0, Math.max(0, TOOLS.indexOf(toolNow)), P.combo || 0].map(r2); }
function readPose(a) {
  if (!Array.isArray(a) || a.length < 16 || !a.every(Number.isFinite)) return; const was = A.block;
  if (!(net.host && (A.hp <= 0 || VS.hold))) { const far = G.trip && AB.away(a[0]), cx = far ? AB.FX : 0; A.x = clamp(a[0], cx - 330, cx + 330); A.y = clamp(a[1], -20, 60); A.z = clamp(a[2], -W.BOUND, far ? 350 : W.BOUND); }
  A.yaw = a[3]; A.pitch = a[4]; A.slot = clamp(a[5] | 0, 1, 4); if (a[6] > A.swing + 0.15 && av) av.swing = 1; A.swing = a[6]; A.draw = a[7]; A.block = !!a[8]; if (A.block && !was) A.blockAt = G.t; if (net.guest) { A.hp = a[9]; A.max = a[10]; } A.st = a[11]; A.play = !!a[12]; A.hawk = !!a[13]; A.tool = clamp(a[14] | 0, 0, TOOLS.length - 1); A.combo = a[15] | 0; A.here = true;
}
function allyTick(dt) { if (!A.here) return; A.max = 100 + 15 * (upOf(A.team).mail || 0); A.hurtT += dt; if (A.hp > 0 && A.hurtT > 6) A.hp = Math.min(A.max, A.hp + dt * 5); }
/** Slide something toward the last place we heard it was. */
function heard(u, x, z) { if (u.tx === undefined || Math.hypot(x - u.x, z - u.z) > 9) { u.x = x; u.z = z; } u.fx = u.x; u.fz = u.z; u.tx = x; u.tz = z; u.k = 0; }
let gapT = 0, gapAvg = 0.07, gapDev = 0.01, gapNow = 0.09;
/** Stretch the glide to the real rhythm of the messages, so an uneven connection looks smooth rather than jerky. */
function rhythm() { const n = performance.now() / 1000, d = Math.min(0.5, n - gapT); gapT = n; gapDev = lerp(gapDev, Math.abs(d - gapAvg), 0.08); gapAvg = lerp(gapAvg, d, 0.08); gapNow = clamp(gapAvg + gapDev * 1.6 + 0.012, 0.08, 0.28); }
function glide(u, dt) { if (u.tx === undefined) return; const gap = gapNow, k0 = u.k; u.k = Math.min(1, u.k + dt / gap); u.x = lerp(u.fx, u.tx, u.k); u.z = lerp(u.fz, u.tz, u.k); const sp = Math.hypot(u.tx - u.fx, u.tz - u.fz) / gap; u.mv = k0 < 1 && sp > 0.35 ? Math.min(sp, 9) : 0; }

// The other player's body
let av = null;
/** Two worlds, one match. See versus.js. */
const VS = versus({
  G, P, A, RES, B, LV, U, net, ORD, forms: Object.keys(FORMS), formText: k => FORMS[k].text, places: [...W.PLACES, ...Object.values(G.sitesPos)].map(p => [p.x, p.z]), ver: VER, lastStep: STEPS.length - 1, mendLook, heightAt, slopeAt: W.slopeAt, ground, edge, tidy, steady, joinRoom, worldId, addBuilding, addUnit, collide, survey, clear, era: () => setEra(null), snd, hurt, note, orders: newOrds, newWorld: () => AB.newWorld(1), remove: b => removeBuilding(b, true), drop: m => scene.remove(m), resend: () => { net.full = true; }, pause: () => pause(), free: () => document.exitPointerLock?.(),
  read: readSave, write: d => { memSave = JSON.stringify(d); return store(SLOT, memSave) || !!memSave; }, save: () => save(true), kept: k => kept(k), keep: (k, v) => keepIn(k, v), pal: () => palCode(), mine: () => G.mode !== 'title' && !net.guest && !VS.on && !G.intro,
  step(dt) { if (G.mode === 'play') playerTick(dt); if (net.on) allyTick(dt); unitsTick(dt); buildsTick(dt); shotsTick(dt); burnsTick(dt); }, idle(dt) { for (const u of G.units) animate(u, dt); },
  stage() { conv = null; cardThen = null; cardRemote = 0; for (const q of ['#title', '#card', '#talk', '#pause', '#coop', '#saves']) $(q).hidden = true; document.body.classList.remove('talking'); $('#hud').hidden = false; closeMenu(); cancelPlace(); G.hawk = null; G.intro = false; G.mode = 'play'; if (net.guest) { net.full = true; setEra(null); } if (touch) setupTouch(); },
  arrive: () => G.world && readSave()?.world?.fleet?.ship ? 'The ships put in before dawn' : 'You ride through the night and halt before dawn',
  link: (l, host) => linkUp(l, host), unlink: () => linkDown(), refollow() { net.full = true; }, world(m) { heardAt = performance.now(); if (m[0] === 'w' && (m[1]?.full || !net.full)) { applyWorld(m[1]); net.full = false; } },
  home() { if (readSave()) restart(true); else { fresh(); G.day = 0.722; G.mode = 'title'; $('#hud').hidden = true; $('#title').hidden = false; titleButtons(); } },
});
function mate(dt) {
  if (!net.on || !A.here || G.mode === 'title') { if (av) av.m.root.visible = false; return; }
  if (!av || av.host !== net.host || av.vs !== VS.on || av.early !== !!G.dawn) { if (av) scene.remove(av.m.root); const m = person(net.host ? 'friend' : 'rowan', 0), bow = new THREE.Mesh(toolGeo('bow'), m.tool.material); bow.castShadow = true; if (m.handL) bow.rotation.x = -Math.PI / 2; else bow.position.set(0, -0.6, 0.02); (m.handL || m.armL).add(bow); if (VS.on) redden(m.root); scene.add(m.root); av = { host: net.host, vs: VS.on, early: !!G.dawn, m, bow, v: 0, x: A.x, z: A.z, y: A.y, yaw: 0, ph: 0, wk: 0, swing: 0, cd: 0 }; }
  if (av.tx !== A.x || av.tz !== A.z) heard(av, A.x, A.z); glide(av, dt); av.m.root.visible = Math.hypot(av.x - cam.position.x, av.z - cam.position.z) > 0.6; av.face = A.yaw + Math.PI; av.kind = A.slot === 4 ? 'friendgun' : A.slot === 3 && TOOLS[A.tool] !== 'flintspear' ? 'friendbow' : 'friend'; av.wind = A.draw > 0 ? 0.3 : A.block ? 0.14 : 0;
  const t = TOOLS[A.tool] || 'axe'; av.bow.visible = t === 'bow'; av.m.tool.visible = t !== 'bow' && t !== 'fist'; if (t !== 'bow' && t !== 'fist' && av.toolWas !== t) { av.m.tool.geometry = toolGeo(t); av.toolWas = t; }
  if (A.hp <= 0) av.dead = Math.min(av.dead || 0.001, 4); else if (av.dead) av.dead = 0; animate(av, dt); if (!av.dead && A.y > av.y + 0.12) av.m.root.position.y = lerp(av.my ?? A.y, A.y, 0.5); av.my = av.m.root.position.y;
}
function mateTag() { const m = $('#mate'); if (!net.on || !A.here || !av || G.mode !== 'play' || (VS.on && dist(A, P) > 22)) { m.hidden = true; return; } mv.set(av.x, av.m.root.position.y + 2.25, av.z).project(cam); m.hidden = mv.z > 1 || Math.abs(mv.x) > 1.05 || Math.abs(mv.y) > 1.05; const d = dist(A, P); m.style.transform = `translate(${(mv.x * 0.5 + 0.5) * innerWidth}px,${(-mv.y * 0.5 + 0.5) * innerHeight}px)`; set(m, `${A.hp <= 0 ? 'Fallen' : VS.on ? VS.rival() : 'Friend'}${d > 12 ? ` ${Math.round(d)} m` : ''}<div><i style="width:${clamp(A.hp / A.max * 100, 0, 100) | 0}%"></i></div>`); }

// Story moments show on both screens. Either player can continue; the host makes the choices
let shared = null, uiN = 0;
function share(u) { if (net.guest) return; shared = u && { ...u, i: ++uiN }; if (net.on) send('ui', shared); }
function plain(html) { const d = new DOMParser().parseFromString(String(html), 'text/html'); return [...d.querySelectorAll('h2,p')].map(e => `<${e.tagName}${e.tagName === 'P' ? ' style="font-size:24px"' : ''}>${esc(e.textContent)}</${e.tagName}>`).join(''); }
function showUi(u) {
  if (G.mode === 'card' && !cardRemote && cardThen) { const t = cardThen; cardThen = null; t(); } $('#pause').hidden = true; closeMenu(); cancelPlace(); mouse.l = mouse.r = false;
  if (!u) { if (cardRemote || conv?.remote || G.mode === 'pause') { cardRemote = 0; conv = null; $('#card').hidden = $('#talk').hidden = true; document.body.classList.remove('talking'); $('#hud').hidden = false; G.intro = false; G.mode = 'play'; } return; }
  if (u.card !== undefined) { conv = null; $('#talk').hidden = true; document.body.classList.remove('talking'); G.intro = !!u.intro; card(plain(u.card), null, u.clear); cardRemote = u.i; return; }
  if (cardRemote || G.mode === 'card') { cardRemote = 0; $('#card').hidden = true; $('#hud').hidden = false; } G.intro = false; G.mode = 'talk'; $('#talk').hidden = false; document.body.classList.add('talking'); conv = { remote: 1, i: u.i, q: [], n: 0, txt: '' }; $('#choices').innerHTML = '';
  if (Array.isArray(u.choice)) { conv.choice = []; $('#next').textContent = 'Your friend is choosing'; $('#choices').innerHTML = u.choice.slice(0, 8).map(t => `<button class="row" disabled><span>${esc(t)}</span></button>`).join(''); return; }
  if (own(FACED, u.who) && Array.isArray(u.nm)) { CAST[u.who] = [String(u.nm[0]).slice(0, 60), String(u.nm[1]).slice(0, 60)]; CAST[u.who].v = clamp(num(u.v) | 0, 0, 59); visitor(u.who); }
  const c = own(CAST, u.who) ? u.who : 'maren'; $('#talk h3').textContent = CAST[c][0]; $('#talk h3+small').textContent = CAST[c][1]; $('#talk img').src = faces[c]; conv.txt = String(u.text); $('#say').textContent = ''; $('#next').textContent = touch ? 'Tap to continue' : 'Click or press E to continue'; sfx('ui');
}

// What the host sends: moving things often, everything else a few times a second
let beat = 0, sentNodes = null;
const unitRow = u => [u.id, KINDS.indexOf(u.kind), u.v, u.x, u.z, u.face ?? u.yaw, u.hp, Math.max(0, u.wind || 0), u.swing, u.working > 0 ? 1 : 0, Math.max(0, TOOLS.indexOf(u.tool || null)), Math.max(0, u.open || 0), u.dead ? (u.cut ? 2 : 1) : 0, Math.max(0, JOBK.indexOf(u.job || null)), u.calm ? 1 : u.sick > 0 ? 2 : 0, u.jolt || 0, u.grp || 0, u.max > 1e8 ? 0 : u.max, u.team ? 1 : 0].map(r2);
const r3 = v => Math.round(v * 1000) / 1000;
function slowState(full) {
  if (full || !sentNodes) sentNodes = nodes.list.map(n => n.spare ? 0 : nodes.full(n)); const nd = [], fd = []; nodes.list.forEach((n, i) => { if (n.spare) { const k = n.amount > 0 ? [r2(n.x), r2(n.z), n.amount, n.hidden ? 1 : 0].join() : 0; if (k !== sentNodes[i]) { sentNodes[i] = k; fd.push(k ? [i, r2(n.x), r2(n.z), n.amount, n.hidden ? 1 : 0] : [i, 0, 0, 0, 0]); } } else if (n.amount !== sentNodes[i]) { sentNodes[i] = n.amount; nd.push(i, n.amount); } });
  return { dawn: DAWN.plain(G.dawn), res: RES.map(r => r2(G.res[r] || 0)), hand: RES.map(r => r2(G.hand[r] || 0)), age: G.age, step: G.step, flags: G.flags, up: [G.up.steel, G.up.mail], ords: G.ords.slice(1).map(q => [q.o, q.form, q.lead]), auto: G.auto, vet: G.vet, bonus: G.bonusPop || 0, raid: [G.raidDone, G.raidTotal], talked: G.talked, nd, fd, walls: WALLS.flatMap((w, i) => w.s.dead ? [i] : []), builds: G.builds.map(b => [b.id, BKINDS.indexOf(b.kind), b.x, b.z, b.rot, Math.round(b.prog * 1000) / 1000, Math.round(b.hp), b.queue.map(q => KINDS.indexOf(q.kind)), b.calm ? 1 : 0, b.lvl, b.kind === 'wall' ? r3(b.len) : 0, (b.open ? 1 : 0) + (b.want ? 2 : 0), b.work ? Math.ceil(b.work.t) : 0, b.team]), ...worldRow(full), ...(VS.on ? {} : sagaRow(full)) };
}
let rows = new Map(), brows = new Map();
const delta = (was, list, key) => { const out = [], now = new Map(); for (const q of list) { const k = JSON.stringify(q); now.set(q[key], k); if (was.get(q[key]) !== k) out.push(q); } const gone = []; for (const id of was.keys()) if (!now.has(id)) gone.push(id); return [out, gone, now]; };
function hostSend() {
  if (G.mode === 'title') { net.out = []; net.full = true; if (beat++ % 15 === 0) send('wait'); return; } if (net.link.behind > 150000 && !net.full) return;
  const full = net.full; if (full) { rows = new Map(); brows = new Map(); } const [u, x, now] = delta(rows, G.units.map(unitRow), 0); rows = now; const m = { h: pose(), hp: [r2(A.hp), A.max], d: G.day, z: live() ? 0 : 1, u, x, deer: G.deer.map(d => [r2(d.x), r2(d.z), r2(d.yaw), d.dead ? 1 : 0]), e: net.out, t: tripRow() }; net.out = []; if (full || beat++ % 4 === 0) { m.s = VS.slow(slowState(full)); const [b, bx, nb] = delta(brows, m.s.builds, 0); brows = nb; m.s.builds = b; m.s.bx = bx; } if (full) { m.full = 1; m.ui = shared; } net.full = false; send('w', m);
}

// What the guest does with it
function applySlow(s, full) {
  VS.see(s.vs);
  { const n0 = G.dawn?.n, l0 = G.dawn?.lit, t0 = G.dawn?.tribes.join(); if (s.dawn || G.dawn) { setEra(s.dawn || null); if (G.dawn && (full || G.dawn.lit !== l0)) dawnFires(); if (!full && G.hall && G.dawn?.n !== n0) newHall(); if (G.dawn && G.dawn.tribes.join() !== t0) redress(); } }
  RES.forEach((r, i) => { G.res[r] = num(s.res?.[i]); G.hand[r] = num(s.hand?.[i]); }); G.step = clamp(num(s.step) | 0, 0, steps().length - 1); G.flags = typeof s.flags === 'object' && s.flags ? s.flags : {}; G.up = { steel: num(s.up?.[0]), mail: num(s.up?.[1]) }; (s.ords || []).slice(0, 4).forEach(([o, f, l], i) => { const q = G.ords[i + 1]; if (own(ORD, o)) q.o = o; if (own(FORMS, f)) q.form = f; q.lead = l ? 1 : 0; }); G.auto = { town: !!s.auto?.town, walls: !!s.auto?.walls }; for (const k in G.vet) G.vet[k] = clamp(num(s.vet?.[k]) | 0, 0, 5); G.bonusPop = num(s.bonus); G.raidDone = num(s.raid?.[0]); G.raidTotal = num(s.raid?.[1]); G.talked = !!s.talked;
  if (s.world) { G.world = AB.mendWorld(s.world); if (Number.isInteger(s.world.hard)) G.hard = clamp(s.world.hard, 0, 3); showHard(); } if (s.sg !== undefined) saga.see(s.sg);
  const age = clamp(num(s.age) | 0, 0, TOP), older = age !== G.age; G.age = age; const seen = new Set();
  for (const q of s.builds || []) { const [id, k, x, z, rot, prog, hp, queue, calm, lvl, len, open, work, tm] = q, team = VS.on ? !tm : tm, kind = BKINDS[k]; if (!kind || ![id, x, z, rot, prog, hp].every(Number.isFinite)) continue; seen.add(id); let b = G.builds.find(o => o.id === id); if (!b) { b = addBuilding(kind, x, z, rot, prog, hp, clamp(lvl | 0, 1, (LV[kind]?.length || 2) - 1), clamp(num(len), 0, 7), open & 1, team ? 1 : 0); b.id = id; } if (b.team !== (team ? 1 : 0)) { b.team = team ? 1 : 0; dress(b); } if (LV[kind] && b.lvl !== lvl && LV[kind][lvl]) setLvl(b, lvl); if (kind === 'gate') b.far = !!(open & 2); if (b.open !== !!(open & 1)) { b.open = !!(open & 1); G.dirty = true; } b.work = work ? { t: work } : null; if (b.prog !== prog) setProg(b, prog); b.hp = hp; b.calm = !!calm; b.queue = (queue || []).filter(i => KINDS[i]).map(i => ({ kind: KINDS[i], t: 1 })); }
  { const gone = new Set(s.bx || []); for (const b of [...G.builds]) if (gone.has(b.id) || (full && !seen.has(b.id))) removeBuilding(b); } if (older && !full && G.hall) newHall();
  for (const q of s.fd || []) { const n = Array.isArray(q) && q.every(Number.isFinite) && nodes.list[q[0]]; if (!n?.spare) continue; if (q[3] <= 0) nodes.remove(n, false); else if (n.amount > 0 && Math.hypot(n.x - q[1], n.z - q[2]) < 0.1) { n.amount = q[3]; n.hidden = !!q[4]; } else nodes.place(n, q[1], q[2], q[3], !!q[4]); }
  const nd = s.nd || []; for (let i = 0; i < nd.length; i += 2) { const n = nodes.list[nd[i]]; if (!n) continue; if (nd[i + 1] > 0) nodes.restore(n, nd[i + 1]); else if (n.amount > 0) nodes.remove(n, !full, n.x - P.x, n.z - P.z); }
  for (const i of s.walls || []) { const w = WALLS[i]; if (w && !w.s.dead) { w.s.dead = true; w.m.visible = false; w.m.userData.hidden = false; } } if (G.flags.gate && !G.openGate) G.openGate = prop('ashgateOpen', 0, -120);
}
function applyWorld(m) {
  rhythm();
  if (m.full) { conv = null; cardThen = null; cardRemote = 0; clear(); setEra(m.s?.dawn || null); if (G.dawn) dawnFires(); G.age = clamp(num(m.s?.age) | 0, 0, TOP); A.here = false; $('#title').hidden = $('#card').hidden = $('#talk').hidden = $('#pause').hidden = $('#coop').hidden = true; document.body.classList.remove('talking'); $('#hud').hidden = false; G.intro = false; G.mode = 'play'; }
  readPose(m.h); if (m.full) { Object.assign(P, { x: A.x + 1.4, z: A.z + 1.4, yaw: A.yaw, hp: 100 }); P.y = ground(P.x, P.z); if (VS.on) VS.place(); if (touch) setupTouch(); }
  P.hp = P.hp <= 0 && G.mode === 'card' ? 0 : num(m.hp?.[0], P.hp); G.day = num(m.d, G.day); net.frozen = !!m.z; applyTrip(m.t, m.full, m.s?.world); if (m.s) applySlow(m.s, m.full);
  const by = new Map(G.units.map(u => [u.id, u])), seen = new Set();
  for (const q of m.u || []) {
    if (!Array.isArray(q) || !q.every(Number.isFinite)) continue; const [id, k, v, x, z, face, hp, wind, swing, work, tool, open, dead, job, calm, jolt, grp, max, tm] = q, kind = KINDS[k]; if (!kind || TEAM[kind]) continue; seen.add(id); let u = by.get(id); if (!u) { u = addUnit(kind, x, z, { v: v | 0, ...(VS.on ? { team: tm ? 0 : 1 } : {}) }); u.id = id; u.yaw = face; }
    heard(u, x, z); u.face = face; u.hp = hp; u.wind = wind; if (swing > u.swing + 0.15) u.swing = swing; u.working = work ? 0.3 : 0; u.tool = TOOLS[tool] || null; u.open = open; u.job = JOBK[job] || null; u.calm = calm === 1; u.sick = calm === 2 ? 1 : 0; u.grp = clamp(grp | 0, 0, 4); if (max) u.max = max; if (jolt > (u.jolt || 0)) u.jolt = jolt; if (dead === 2) u.cut = 1; if (dead && !u.dead) u.dead = u.mach ? 7.6 : 0.001;
  }
  const gone = new Set(m.x || []); G.units = G.units.filter(u => { if (!gone.has(u.id) && (!m.full || seen.has(u.id))) return true; scene.remove(u.m.root); if (u === G.aldric) G.aldric = null; return false; });
  (m.deer || []).forEach((q, i) => { const d = G.deer[i]; if (!d || !q.every(Number.isFinite)) return; heard(d, q[0], q[1]); d.yaw = q[2]; if (q[3] && !d.dead) d.dead = 0.01; if (!q[3] && d.dead) { d.dead = 0; d.m.root.visible = true; d.m.root.rotation.z = 0; } });
  if (!document.hidden) for (const e of m.e || []) if (Array.isArray(e)) event(e); if (m.full && m.ui) showUi(m.ui); if (m.full && !VS.on) note(touch ? 'You have joined your friend' : 'You have joined your friend. Click to look around');
}
function event([k, ...a]) {
  const n = a.every(v => typeof v !== 'number' || Number.isFinite(v)); if (!n) return;
  if (k === 'n') note(esc(a[0])); else if (k === 's') { try { sfx(a[0], (a[2] === null ? num(a[1]) : Math.hypot(a[1] - P.x, a[2] - P.z)) + num(a[3])); } catch { } } else if (k === 'p') puff(a[0], a[1], a[2], Math.min(40, a[3]), ...a.slice(4)); else if (k === 'f') feel(P, a[0]); else if (k === 'h') hitmark(); else if (k === 'fall') { if (G.mode !== 'card' && G.mode !== 'talk') { $('#pause').hidden = true; fall(); } else send('do', 'rise'); }
  else if (k === 'a') arrow(...a.slice(0, 6), VS.on ? 1 - a[6] : a[6], 0, null, a[7] === 2 ? 2 : a[7] ? 1 : 0); else if (k === 'l' && U[a[7]]?.blast) { const q = U[a[7]].blast, m = new THREE.Mesh(ballGeo, q.fire ? potMat : q.gun ? ironMat : rockMat); m.scale.setScalar(q.fire ? 0.14 : q.gun ? 0.16 : 0.34); m.position.set(a[0], a[1], a[2]); scene.add(m); G.shots.push({ m, v: new THREE.Vector3(a[3], a[4], a[5]), team: VS.on ? 1 - a[6] : a[6], dmg: 0, from: null, t: 0, blast: q }); }
}
function guestTick(dt) {
  if (!net.on) return; if (G.trip) for (const b of G.trip.boats) { if (b.sink) b.sink += dt; b.tx += Math.sin(b.tyaw) * b.v * dt; b.tz += Math.cos(b.tyaw) * b.v * dt; const k = Math.min(1, dt * 9), d = b.tyaw - b.yaw; b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; b.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; boatLook(b, dt); }
  if (G.mode === 'play') { playerTick(dt); for (const u of G.units) if (u.team && !u.dead) { const dx = P.x - u.x, dz = P.z - u.z, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.01) { P.x += dx * (0.75 - d) / d * 0.6; P.z += dz * (0.75 - d) / d * 0.6; } } placeTick(); }
  for (const u of G.units) { if (!u.dead) glide(u, dt); if (u.working > 0) u.wk = (u.wk || 0) + dt * 5; animate(u, dt); if (u.dead > 8) u.m.root.visible = false; } if (!net.frozen) { shotsTick(dt); burnsTick(dt); }
  for (const d of G.deer) { const r = d.m.root; if (d.dead) { d.dead += dt; r.rotation.z = Math.min(1.5, d.dead * 4); if (d.dead > 5) r.visible = false; continue; } glide(d, dt); d.y = heightAt(d.x, d.z); d.ph += d.mv * dt * 2.4; r.position.set(d.x, d.y, d.z); r.rotation.y = d.yaw; d.m.legs.forEach((l, i) => l.rotation.x = Math.sin(d.ph + (i % 3 ? 3.1 : 0)) * (d.mv ? 0.6 : 0)); }
  audio.tense = !!nearestFoe({ ...P, team: 0 }, 45);
}

// What the host does with the guest's messages
function fromGuest([k, ...a]) {
  if (k === 'p') readPose(a[0]); else if (k === 'next') { if (!shared || a[0] !== shared.i) return; if (G.mode === 'card' && !cardSolo) closeCard(); else if (G.mode === 'talk' && conv && !conv.solo && !conv.choice) advanceTalk(true); }
  else if (!live() || G.mode === 'title') { if (k === 'do' && a[0] === 'rise' && !VS.on) CMD.rise(A); } else if (k === 'do') { if (VS.on) VS.order(A, ...a.slice(0, 6)); else if (own(CMD, a[0])) CMD[a[0]](A, ...a.slice(1, 6)); } else if (A.hp <= 0) return;
  else if (k === 'strike') { readPose(a[0]); snd('swing', A); strike(A); } else if (k === 'arrow' && a.length === 7 && a.every(Number.isFinite) && Math.hypot(a[0] - A.x, a[2] - A.z) < 6) { const v = Math.hypot(a[3], a[4], a[5]), q = clamp(a[6], 0, 1); if (v < 60) { arrow(...a.slice(0, 6), A.team, (8 + 30 * q) * (1 + 0.2 * (upOf(A.team).steel || 0)) * (G.dawn?.n < 2 ? 1.5 : 1), A); sfx(G.dawn?.n < 2 ? 'swing' : 'bow', dist(A, P)); } }
  else if (k === 'shot' && a.length === 6 && a.every(Number.isFinite) && hasGun(A.team) && Math.hypot(a[0] - A.x, a[2] - A.z) < 6 && !(G.t < (A.gunAt || 0))) { const v = Math.hypot(a[3], a[4], a[5]); if (v > LEAD * 1.05 || v < 20) return; A.gunAt = G.t + gunLoad() * 0.85; arrow(...a, A.team, gunHit(A.team), A, 1); muzzle(a[0], a[1], a[2], a[3], a[5]); sfx('musket', dist(A, P)); }
}

// Rooms
// Your room code is yours for good, and a friend's code is remembered, so it only has to be shared once
const MYROOM = 'hearthfall.room', PAL = 'hearthfall.friend', HOSTS = 'hearthfall.hosts', keepIn = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } }, kept = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const palCode = () => { const c = tidy(kept(PAL)); return c.length === 6 ? c : ''; }; let waitT = 0, seeking = false;
{ const m = /[#&]join=([A-Za-z0-9]{6})\b/.exec(location.hash); if (m) { keepIn(PAL, tidy(m[1])); keepIn(HOSTS); history.replaceState(null, '', location.pathname + location.search); } }
let room1 = null, joining = null, code = '', heardAt = 0;
function tag() { $('#room').hidden = !code && !net.on; set($('#room'), net.guest ? 'Playing with a friend' : net.on || VS.linked ? 'Your friend is here' : `Room ${code}<br>Waiting for your friend`); }
function status(t, bad) { const e = $('#coopNote'); e.textContent = t; e.className = bad ? 'bad' : ''; }
function drawCoop() { const inGame = G.mode !== 'title'; $('#joinBox').hidden = inGame || !!room1; $('#hostGo').hidden = !!room1; $('#codeBox').hidden = !code; $('#code').textContent = code; $('#hostTip').textContent = net.on ? 'Your friend is connected.' : code ? (inGame ? 'Your friend only needs this once. After that they press “Join your friend” whenever you play.' : 'Send this to your friend once, then close this and start your story. After that they press “Join your friend”, and your room opens by itself when you play.') : 'You run the world and your friend joins you in it. Your story saves on this computer, and your friend gets a copy.'; $('#hostStop').hidden = !room1; $('#recode').hidden = !room1 || net.on || !code; $('#copyLink').hidden = !location.protocol.startsWith('http'); $('#again').hidden = !palCode(); $('#joinGo').className = palCode() ? '' : 'go'; tag(); }
function coop() { status(''); drawCoop(); $('#coop').hidden = false; }
function linkUp(l, asHost) { Object.assign(net, { on: true, host: asHost, guest: !asHost, link: l, out: [], full: true }); heardAt = performance.now(); A.here = false; A.hp = 100; A.play = false; sentNodes = null; VS.meet(l, asHost); }
function linkDown() { net.on = net.host = net.guest = false; net.link = null; net.out = []; A.here = false; for (const q of G.ords) if (q) q.lead = 0; for (const u of G.units) if (u.target === A) u.target = null; $('#mate').hidden = true; tag(); }
async function hostRoom() {
  if (room1) return; room1 = { close() { } }; const mine = tidy(kept(MYROOM)).length === 6 ? tidy(kept(MYROOM)) : newCode(); keepIn(MYROOM, mine);
  $('#hostGo').disabled = true; status('Opening a room…'); const stop = (t) => { room1?.close(); room1 = null; code = ''; $('#hostGo').disabled = false; status(t, true); drawCoop(); };
  try {
    let shut = false; room1.close = () => { shut = true; }; const r = await openRoom(mine, {
      wait() { status('Your last room is still closing. This takes a few seconds…'); },
      code(c) { code = c; keepIn(HOSTS, '1'); $('#hostGo').disabled = false; status(''); drawCoop(); }, fail: stop,
      join(l) { l.t = setTimeout(() => { if (net.link !== l) l.close(); }, 10000); },
      data(m, l) {
        if (VS.data(m, l)) return; if (net.link === l) { heardAt = performance.now(); if (m[0] === 'bye') { l.close(); return lost(l); } return fromGuest(m); } if (m[0] !== 'hello') return; clearTimeout(l.t);
        const no = net.on || VS.linked ? 'That room already has two players.' : VS.on ? 'Your friend is in the middle of a raid. Try again in a few minutes.' : m[1] !== VER ? 'You two have different versions of the game. Both refresh the page and try again.' : m[2] !== worldId() ? 'Your browsers draw the valley differently. Both use Chrome and try again.' : ''; l.send(no ? ['no', no] : ['yes']); if (no) return l.close(); if (m[3] === 'apart') { VS.meet(l, true, 1); note('Your friend is here, in their own world. Press P, then Versus'); return drawCoop(); }
        linkUp(l, true); sentAt = -99; note('Your friend has joined'); sfx('done'); drawCoop();
      }, close: lost,
    }); if (shut) return r.close(); room1 = r; drawCoop();
  } catch (e) { stop(e.message); }
}
function lost(l) { if (VS.lost(l)) return drawCoop(); if (!net.on || net.link !== l) return; linkDown(); note('Your friend has left. The room is still open'); drawCoop(); }
/** Keeps knocking until your friend is playing. */
function seek(said) { if (!palCode()) return; clearTimeout(waitT); if (!said) startAudio(); seeking = true; $('#coop').hidden = false; drawCoop(); if (!said) status('Connecting…'); waitT = setTimeout(() => join(palCode(), said), said ? 3000 : 0); }
function stopSeek() { seeking = false; clearTimeout(waitT); }
async function join(known, said) {
  if (typeof known !== 'string') { stopSeek(); known = ''; } if (net.on || room1) return stopSeek(); const c = known || tidy($('#codeIn').value); if (c.length !== 6) return status('The code has 6 letters and numbers.', true); if (joining) { if (seeking) waitT = setTimeout(() => join(known, said), 1000); return; } if (!known) { startAudio(); status('Connecting…'); } $('#joinGo').disabled = !known; joining = true;
  const end = (t, away) => { if (joining?.close) joining.close(); joining = null; $('#joinGo').disabled = false; if (known && !seeking) return; if (known && away) { status(said || 'Your friend isn’t playing yet. Leave this open and you’ll join as soon as they start.'); waitT = setTimeout(() => join(known, said), 5000); return; } stopSeek(); status(t, true); };
  try {
    joining = await joinRoom(c, {
      open(l) { l.send(['hello', VER, worldId()]); }, fail: end,
      data(m, l) {
        if (VS.data(m, l)) { heardAt = performance.now(); return; } heardAt = performance.now(); if (m[0] === 'no') { return end(String(m[1])); } if (m[0] === 'yes' && !net.on) { stopSeek(); keepIn(PAL, c); keepIn(HOSTS); linkUp(l, false); $('#joinGo').disabled = false; status(''); $('#coop').hidden = true; $('#title').hidden = true; waiting(); tag(); return; } if (!net.guest) return; if (m[0] === 'bye') return leave('Your friend closed the game.'); if (m[0] === 'keep') { try { if (String(m[1]).length < 400000 && goodSave(JSON.parse(m[1]))) store(MATE, m[1]); } catch { } return; }
        if (m[0] === 'w') { if (m[1]?.full || !net.full) { applyWorld(m[1]); net.full = false; } } else if (m[0] === 'ui') { if (!net.full) showUi(m[1]); } else if (m[0] === 'wait') { if (!net.full) { net.full = true; showUi(null); waiting(); } }
      }, close() { if (net.guest) leave('The connection to your friend ended.'); else end('The connection closed. Try again.'); },
    });
  } catch (e) { end(e.message); }
}
function waiting() { G.intro = true; card('<h2>Connected</h2><p>Waiting for your friend to start the story.</p>', null, true, true); cardRemote = -1; }
function leave(why) {
  if (VS.linked && VS.lost(null, why)) return;
  send('bye'); const j = joining; joining = null; linkDown(); j?.close?.(); conv = null; cardThen = null; cardRemote = 0; for (const q of ['#card', '#talk', '#pause', '#hud', '#touch', '#menu']) $(q).hidden = true; document.body.classList.remove('talking'); document.exitPointerLock?.(); G.intro = false; fresh(); G.day = 0.722; G.mode = 'title'; $('#title').hidden = false; titleButtons(); $('#joinGo').disabled = false; if (why) { coop(); status(why, true); if (palCode()) seek(`${why} You’ll join again by yourself when they’re back.`); }
}
steady(STEP, () => {
  const now = performance.now(); if (!net.on) return; if (now - heardAt > 15000) return net.guest ? leave('The connection to your friend was lost.') : (net.link.close(), lost(net.link));
  if (net.guest) return send('p', pose());
  if (document.hidden && now - last > 150) { let t = Math.min(1, (now - last) / 1000); last = now; while (t > 0) { tick(Math.min(0.05, t)); t -= 0.05; } } hostSend();
});
addEventListener('pagehide', () => send('bye'));
$('#hostGo').onclick = hostRoom; $('#hostStop').onclick = () => { VS.lost(); if (net.on) { send('bye'); linkDown(); } room1?.close(); room1 = null; code = ''; keepIn(HOSTS); status('Room closed'); drawCoop(); }; $('#again').onclick = () => { stopSeek(); seek(); };
$('#recode').onclick = () => { room1?.close(); room1 = null; code = ''; keepIn(MYROOM, newCode()); hostRoom(); }; $('#copyLink').onclick = async () => { const u = location.origin + location.pathname + '#join=' + code; try { await navigator.clipboard.writeText(u); status('Link copied. Your friend opens it once and is set up for good'); } catch { status('Copy it by hand: ' + u); } }; $('#joinGo').onclick = join; $('#codeIn').onkeydown = e => { if (e.key === 'Enter') join(); };
$('#coopX').onclick = () => { stopSeek(); $('#coop').hidden = true; }; $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(code); status('Copied'); } catch { status('Copy it by hand: ' + code); } }; $('#invite').onclick = coop;

try { const q = +localStorage.getItem('hearthfall.quality'); if (q >= 0.5 && q <= 2) { auto = localStorage.getItem('hearthfall.qualityset') !== '1'; setQuality(q); } } catch { }
try { portraits(); fit(); fresh(); G.day = 0.722; titleButtons(); renderer.shadowMap.autoUpdate = false; { const w = poolMat.map(m => { const q = new THREE.Mesh(poolGeo, m); q.receiveShadow = true; q.scale.setScalar(0.001); scene.add(q); return q; }); renderer.debug.checkShaderErrors = false; renderer.compile(scene, cam); setTimeout(() => w.forEach(q => scene.remove(q)), 1500); } requestAnimationFrame(frame); } catch (e) { $('#load').textContent = `The game could not start: ${e.message}`; throw e; }
Object.assign(G, { VS, PLACES: W.PLACES, mateView: () => av && { tool: av.m.tool.visible ? av.toolWas || 'axe' : av.bow.visible ? 'bow' : 'none', kind: av.kind }, wilds, stone1, setEra, DAWN, steps, slotFor, goal, claim, visit, stow, checkSpot2: checkSpot, saga, bookMenu, onFlag, newFind, findsTick, known, scatter, AB, SHIPS, setSail, goHome, goAshore, yieldLand, worldEvent, worldChoice, whyNot, worldMenu, flagship, deckAt, hurtBoat, popCap, dockMenu, nearShip, net, A, run, coop, WALLS, hurt, lob, tick, act, restart, startStep, STEPS, P, keys, mouse, addUnit, addBuilding, giveOrder: order, startPlace, placeNow, pay, advance, renderer, survey, nav: navHome, navFar, planRing, spotFor, checkSpot, snapWall, save, saveNow, readSave, playSave, savesPanel, mend, steward, LV, B, U, edge, setLvl, heightAt, inCo, dist, setLook: (y, p) => { P.yaw = y; P.pitch = p; } });
