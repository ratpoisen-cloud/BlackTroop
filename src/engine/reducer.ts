import {
  ally,
  cards,
  deck,
  deckRules,
  dec,
  draw,
  living,
  mages,
  missions,
  morale,
  officer,
  patron,
  pick,
  region,
  say,
  shuffle,
} from './types'
import type { Action, Game } from './types'
import { enemyPhase, intent, wave } from './ai'
import { build, costToBuild, fortPhase, hit, hitCamp, inspired, tick } from './combat'
import { order, secondary, targets } from './orders'

function start(s: Game, wasMagic = false) {
  const towers = mages(s)
  s.command = deckRules.startingCommandPerTurn + (wasMagic ? towers.filter((f) => f.tier === 3).length : 0)
  draw(s, deckRules.startingHandSize + towers.filter((f) => f.tier >= 2).length)
  for (const o of living(s)) if (inspired(s, o)) o.armor += 2
  if (s.round % 3 === 0 && ally(s, 'goblin') && ally(s, 'one_eye') && s.hand.length) {
    pick(s, s.hand).mod++
    say(s, 'Грызня магов • одна карта подорожала')
  }
  if (s.hand.length && s.pact === 'soulcatcher') pick(s, s.hand).random = true
}
export function createGame(
  mission: number,
  ids: string[],
  pact: string,
  supply = 0,
  seed = 17693 + mission * 11,
): Game {
  if (
    !missions[mission] ||
    !patron[pact] ||
    ids.length !== 3 ||
    new Set(ids).size !== 3 ||
    ids.some((id) => !officer[id])
  )
    throw Error('Неверный состав')
  const s: Game = {
    mission,
    pact,
    supply,
    seed,
    team: ids.map((id, lane) => ({
      id,
      lane,
      hp: officer[id].hp,
      armor: officer[id].startingArmor,
      cd: 0,
      weak: 0,
      poison: 0,
      bleed: 0,
    })),
    enemies: [],
    forts: [],
    wave: 0,
    round: 1,
    camp: deckRules.campBaseHp,
    shield: 0,
    morale: deckRules.startingMorale - (pact === 'hanged-man' ? 1 : 0),
    annals: 0,
    command: 0,
    draw: [],
    hand: [],
    discard: [],
    pending: [],
    serial: 0,
    kills: 0,
    status: 'playing',
    log: [],
  }
  s.draw = shuffle(s, deck(ids, pact))
  wave(s)
  if (pact === 'limper') for (const e of s.enemies) hit(s, e, 5, 'magic')
  start(s)
  return s
}
function result(s: Game) {
  if (!s.camp || !living(s).length) s.status = 'lost'
  else if (s.wave === 3 && !s.enemies.length && !s.pending.length) s.status = 'won'
  return s.status !== 'playing'
}
function endTurn(s: Game) {
  fortPhase(s)
  tick(s)
  if (result(s)) return
  enemyPhase(s)
  if (region(s) === 'black-gate' && s.round % 3 === 0) hitCamp(s, 3)
  if (result(s)) return
  if (s.pact === 'the-lady' && s.round >= 7) morale(s, -2)
  if (s.pact === 'shifter') {
    const o = pick(s, living(s))
    o.armor = Math.max(0, o.armor - 2)
  }
  if (s.morale <= 2) s.discard.push('panic')
  s.discard.push(...s.hand.map((c) => c.id))
  s.hand = []
  for (const o of living(s)) {
    o.cd = dec(o.cd)
    if (!o.retain) o.armor = 0
    o.guard = o.struck = o.retain = o.dodge = false
  }
  for (const f of s.forts) {
    f.freeMove = false
    f.mine = 0
  }
  const cast = s.magic
  s.nullAll = s.shifted = s.magic = s.tactic = s.heavy = s.rally = false
  s.shield = 0
  s.round++
  for (const e of s.pending) {
    if (s.enemies.some((x) => x.lane === e.lane && x.back === e.back)) e.back = !e.back
    e.risen = true
    e.hp = 5
    e.armor = e.poison = e.bleed = e.burn = 0
    s.enemies.push(e)
  }
  s.pending = []
  for (const e of s.enemies) {
    e.weak = dec(e.weak)
    e.vuln = dec(e.vuln)
    e.cancelled = e.blind = e.jumped = false
    if (!e.armed) e.intent = intent(s, e.id)
  }
  if (!s.enemies.length) {
    s.wave++
    wave(s)
  }
  start(s, cast)
}
export function applyAction(state: Game, a: Action) {
  const unchanged = { nextState: state, events: [] as string[] }
  if (state.status !== 'playing' || (state.discardOne && a.kind !== 'discard')) return unchanged
  const s = structuredClone(state)
  switch (a.kind) {
    case 'end':
      endTurn(s)
      break
    case 'annals':
      if (s.annals < 5) return unchanged
      s.annals -= 5
      draw(s, 2)
      s.shield += 4
      say(s, 'Летописный приказ • +2 карты и +4 брони лагерю')
      break
    case 'discard': {
      if (!s.discardOne || !s.hand[a.index]) return unchanged
      const h = s.hand.splice(a.index, 1)[0]
      if (cards[h.id].type !== 'burden') s.discard.push(h.id)
      s.discardOne = false
      say(s, 'Сброс • ' + cards[h.id].name)
      break
    }
    case 'build': {
      const price = costToBuild(s, a.lane, a.id)
      if (!price || s.supply < price.supplies || s.command < price.command) return unchanged
      s.command -= price.command
      s.supply -= price.supplies
      build(s, a.lane, a.id)
      break
    }
    default: {
      const valid = targets(s, a)
      if (!valid.length) return unchanged
      const random = a.kind === 'play' && s.hand[a.index].random
      const first = random ? pick(s, valid) : (a.target ?? 'auto')
      if (!valid.includes(first)) return unchanged
      const more = secondary(s, a, first)
      const second = random && more.length ? pick(s, more) : (a.second ?? '')
      if (more.length && !more.includes(second)) return unchanged
      order(s, a, first, second)
    }
  }
  result(s)
  const events = s.log.slice(state.log.length)
  s.log = s.log.slice(-200)
  return { nextState: s, events }
}
