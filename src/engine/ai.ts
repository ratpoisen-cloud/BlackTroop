import { at, enemy, fortAt, lines, living, missions, morale, nullZone, rand, region, say } from './types'
import type { Enemy, Game, Intent } from './types'
import { clearLane, damageFort, hit, hitCamp, hurt } from './combat'

export function intent(s: Game, id: string, skip?: string): Intent {
  const list = enemy[id].intents.filter((i) => i.type !== skip)
  let r = rand(
    s,
    list.reduce((a, b) => a + b.weight, 0),
  )
  return list.find((i) => (r -= i.weight) < 0)!
}
export function spawn(s: Game, id: string, lane: number) {
  const { hp, armor, row } = enemy[id]
  s.enemies.push({
    id,
    lane,
    hp,
    armor,
    uid: 'e' + ++s.serial,
    weak: 0,
    poison: 0,
    burn: 0,
    bleed: 0,
    back: row === 'back',
    power: 0,
    vuln: 0,
    born: s.round,
    intent: intent(s, id),
  })
}
export function wave(s: Game) {
  const m = missions[s.mission]
  m.waves[s.wave].forEach((row, lane) => {
    if (row) row.split(' ').forEach((id) => spawn(s, id, lane))
  })
  say(s, s.wave === 3 ? 'Последняя волна • ' + m.boss.name : 'Волна ' + (s.wave + 1))
}
const magic = ['magic_pierce', 'curse_deck', 'weaken_officer', 'summon']
export const isMagic = (e: Enemy) => magic.includes(e.intent.type)
export function blocked(s: Game, e: Enemy) {
  if (e.cancelled) return true
  if (
    s.round === 1 &&
    s.pact === 'silent-man' &&
    [...magic, 'buff_allies', 'buff_armor_all'].includes(e.intent.type)
  )
    return true
  return nullZone(s, e.lane) && (isMagic(e) || e.id === 'barrow-ghost')
}
export const aimedLane = (s: Game, e: Enemy) =>
  e.intent.type === 'switch_lane_attack' ? (clearLane(s, e) ?? e.lane) : e.lane
export function incoming(s: Game, e: Enemy) {
  const i = e.intent
  if (
    blocked(s, e) ||
    [
      'defend',
      'strip_armor',
      'morale_hit',
      'weaken_officer',
      'buff_allies',
      'buff_armor_all',
      'damage_tower',
    ].includes(i.type)
  )
    return 0
  let n = (i.damage ?? i.value ?? 0) + e.power
  if (e.id === 'forest-ambusher') n += (e.born === s.round ? 3 : 0) + (region(s) === 'juniper' ? 2 : 0)
  if (e.id === 'rebel-cavalry' && fortAt(s, aimedLane(s, e))?.id !== 'barracks') n *= 2
  return Math.max(0, Math.round(n * (e.weak ? 0.75 : 1)) - (e.blind ? 4 : 0))
}
export function enemyPhase(s: Game) {
  for (const e of [...s.enemies]) {
    if (!e.hp || blocked(s, e) || !s.camp || !living(s).length) continue
    const i = e.intent,
      n = i.value ?? 0,
      lane = aimedLane(s, e)
    const f = fortAt(s, lane),
      o = at(s, lane)
    const guard = living(s).find((q) => q.guard && Math.abs(q.lane - lane) <= 1)
    switch (i.type) {
      case 'defend':
        e.armor += n
        continue
      case 'buff_allies':
        for (const a of s.enemies) if (a.lane === lane) a.power += n
        continue
      case 'buff_armor_all':
        for (const a of s.enemies) if (a.back === e.back) a.armor += n
        continue
      case 'morale_hit':
        if (o?.id !== 'elmo') morale(s, -n)
        continue
      case 'curse_deck':
        s.discard.push(i.cardId!)
        say(s, i.note)
        continue
      case 'strip_armor':
        if (o) o.armor = Math.max(0, o.armor - n)
        continue
      case 'weaken_officer':
        if (o) o.weak += n
        continue
      case 'damage_tower':
        if (f) damageFort(s, f, n)
        continue
      case 'summon': {
        const slot = lines.find((l) => !s.enemies.some((a) => a.lane === l && !a.back))
        if (slot !== undefined) spawn(s, i.summon!, slot)
        continue
      }
      case 'suicide_blast':
        if (!e.armed) {
          e.armed = true
          say(s, 'Подрывник зажёг фитиль')
          continue
        }
        break
      case 'defend_attack':
        e.armor += i.armor!
        break
      case 'attack_aoe_line':
        if (f) damageFort(s, f, n)
        break
    }
    const amount = incoming(s, e)
    e.lane = lane
    if (f?.mine) {
      hit(s, e, f.mine, 'fire')
      f.mine = 0
    }
    for (let j = 0; j < (i.hits ?? 1) && e.hp; j++) {
      const target = guard?.hp ? guard : at(s, lane)
      if (target?.dodge) {
        target.dodge = false
        continue
      }
      if (target) {
        hurt(s, target, amount, i.type === 'magic_pierce')
        if (i.poison) target.poison += i.poison + (region(s) === 'opal' ? 1 : 0)
        if (i.bleed) target.bleed += i.bleed
        if (i.morale && target.id !== 'elmo') morale(s, -i.morale)
      } else if (f?.id === 'barracks' && f.hp > 0) damageFort(s, f, amount)
      else hitCamp(s, amount)
      if (f?.id === 'barracks' && f.tier >= 2 && !e.back && f.hp > 0) hit(s, e, f.tier === 3 ? 5 : 3)
    }
    if (i.type === 'suicide_blast' && e.hp) hit(s, e, e.hp, 'execute')
  }
}
