import squad from '../../data/officers.json'
import contracts from '../../data/patrons.json'
import buildings from '../../data/towers.json'
import foes from '../../data/enemies.json'
import chapters from '../../data/campaigns.json'

export const missions = chapters
export const { officers, deckRules } = squad
export const { patrons } = contracts
export const { towers, towerRules } = buildings
export const byId = <T extends { id: string }>(items: T[]) =>
  Object.fromEntries(items.map((item) => [item.id, item])) as Record<string, T>
export const officer = byId(officers),
  patron = byId(patrons),
  tower = byId(towers)
export interface Intent {
  type: string
  weight: number
  note: string
  value?: number
  damage?: number
  armor?: number
  hits?: number
  bleed?: number
  poison?: number
  morale?: number
  cardId?: string
  summon?: string
}
interface Foe {
  id: string
  name: string
  hp: number
  armor: number
  tier: string
  row: string
  portrait: string
  sprite: string
  passive?: string
  lore?: string
  intents: Intent[]
}
export const enemy = byId<Foe>([
  ...foes.enemies,
  ...missions.map(({ boss }) => ({
    ...boss,
    row: 'front',
    tier: 'boss',
    portrait: boss.portrait ?? 'assets/characters/' + (boss.art ?? boss.id) + '.jpg',
    sprite: 'assets/characters/' + (boss.art ?? boss.id) + '-field.png',
  })),
])
export type Card = (typeof officers)[number]['cards'][number] & { owner: string }
const burdens = ['Паника', 'Предательство', 'Шёпот Кургана'].map((name, i) => ({
  name,
  id: ['panic', 'burden_betrayal', 'burden_whisper'][i],
  cost: 1,
  type: 'burden',
  copies: 1,
  owner: '',
  target: 'self',
  effect: 'Помеха. Сыграйте, чтобы сжечь до конца боя.',
}))
function owned(id: string) {
  return (officer[id] ?? patron[id]).cards.map((c) => ({ ...c, owner: id }))
}
export const base = deckRules.baseSquadCards.map((c) => ({ ...c, owner: '' }))
export const cards = byId([...base, ...[...officers, ...patrons].flatMap((o) => owned(o.id)), ...burdens])
export function deck(ids: string[], pact: string) {
  return [...base, ...ids.flatMap(owned), ...owned(pact)].flatMap((c) => Array<string>(c.copies).fill(c.id))
}
export interface Unit {
  id: string
  lane: number
  hp: number
  armor: number
  weak: number
  poison: number
  bleed: number
}
export interface Officer extends Unit {
  cd: number
  banner?: boolean
  edge?: boolean
  dodge?: boolean
  retain?: boolean
  guard?: boolean
  ambush?: boolean
  struck?: boolean
}
export interface Enemy extends Unit {
  uid: string
  back: boolean
  intent: Intent
  born: number
  burn: number
  vuln: number
  power: number
  blind?: boolean
  cancelled?: boolean
  risen?: boolean
  jumped?: boolean
  armed?: boolean
}
export interface Tower {
  id: string
  tier: number
  lane: number
  hp: number
  inspired?: boolean
  mine?: number
  freeMove?: boolean
}
export interface HandCard {
  id: string
  mod: number
  random?: boolean
}
export interface Game {
  mission: number
  team: Officer[]
  pact: string
  enemies: Enemy[]
  forts: Tower[]
  wave: number
  round: number
  camp: number
  shield: number
  morale: number
  supply: number
  annals: number
  command: number
  draw: string[]
  hand: HandCard[]
  discard: string[]
  pending: Enemy[]
  seed: number
  serial: number
  status: 'playing' | 'won' | 'lost'
  kills: number
  log: string[]
  rally?: boolean
  nullAll?: boolean
  shifted?: boolean
  magic?: boolean
  tactic?: boolean
  heavy?: boolean
  discardOne?: boolean
}
export type Selection =
  | { kind: 'play'; index: number }
  | { kind: 'skill' | 'move' | 'strike'; id: string }
  | { kind: 'change' }
export type Action =
  | (Selection & { target?: string; second?: string })
  | { kind: 'build'; lane: number; id: string }
  | { kind: 'end' | 'annals' }
  | { kind: 'discard'; index: number }

export const laneNames = ['Верхняя', 'Центр', 'Нижняя']
export const lines = [0, 1, 2]
export const living = (s: Game) => s.team.filter((o) => o.hp > 0)
export const ally = (s: Game, id: string) => living(s).find((o) => o.id === id)
export const at = (s: Game, lane: number) => living(s).find((o) => o.lane === lane)
export const fortAt = (s: Game, lane: number) => s.forts.find((f) => f.lane === lane)
export const front = (s: Game, lane: number) =>
  s.enemies.find((e) => e.lane === lane && !e.back) ?? s.enemies.find((e) => e.lane === lane)
export const region = (s: Game) => missions[s.mission].id
export const nullZone = (s: Game, lane: number) => !!s.nullAll || at(s, lane)?.id === 'darling'
export const mages = (s: Game) => s.forts.filter((f) => f.id === 'wizards' && !nullZone(s, f.lane))
export const say = (s: Game, msg: string) => {
  s.log.push('Ход ' + s.round + ' · ' + msg)
}
export const morale = (s: Game, n: number) => {
  s.morale = Math.max(0, Math.min(10, s.morale + n))
}
export const dec = (x: number) => Math.max(0, x - 1)

export function rand(s: Game, n: number) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((s.seed / 4294967296) * n)
}
export const pick = <T>(s: Game, arr: T[]) => arr[rand(s, arr.length)]
export function shuffle(s: Game, arr: string[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(s, i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
export function draw(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    if (!s.draw.length) s.draw = shuffle(s, s.discard.splice(0))
    const id = s.draw.pop()
    if (id) s.hand.push({ id, mod: 0 })
  }
}
