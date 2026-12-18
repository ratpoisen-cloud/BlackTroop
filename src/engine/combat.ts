import {
  ally,
  at,
  dec,
  enemy,
  fortAt,
  front,
  lines,
  living,
  mages,
  morale,
  nullZone,
  officer,
  region,
  say,
  tower,
  towerRules,
} from './types'
import type { Game, Enemy, Officer, Tower, Card } from './types'

export function hurt(s: Game, o: Officer, n: number, pierce = false) {
  if (o.hp <= 0) return
  const absorbed = pierce ? 0 : Math.min(o.armor, n)
  o.armor -= absorbed
  o.hp = Math.max(0, o.hp - n + absorbed)
  if (n > 0)
    say(s, officer[o.id].name + ' −' + (n - absorbed) + ' ОЗ' + (absorbed ? ' • броня −' + absorbed : ''))
  if (!o.hp) {
    morale(s, -2)
    say(s, officer[o.id].name + ' выбывает до конца боя. Мораль −2')
  }
}
export function hitCamp(s: Game, n: number) {
  const rest = Math.max(0, n - s.shield)
  s.shield = Math.max(0, s.shield - n)
  s.camp = Math.max(0, s.camp - rest)
  morale(s, -Math.floor(rest / 5))
  say(s, 'Лагерь −' + rest + ' ОЗ')
}
export const heal = (o: Officer, n: number) => {
  if (o.hp) o.hp = Math.min(officer[o.id].hp, o.hp + n)
}
export function damageFort(s: Game, f: Tower, n: number) {
  f.hp -= n
  if (f.hp <= 0) {
    say(s, tower[f.id].name + ' разрушена')
    s.forts = s.forts.filter((a) => a !== f)
  }
}
export const lowest = (list: Enemy[]) => [...list].sort((a, b) => a.hp - b.hp)[0]
export function clearLane(s: Game, e: Enemy) {
  return lines.find((l) => l !== e.lane && !s.enemies.some((q) => q.lane === l && q.back === e.back))
}
export function swapRows(s: Game, e: Enemy) {
  for (const u of s.enemies) if (u.lane === e.lane) u.back = !u.back
}
type Source = 'physical' | 'magic' | 'fire' | 'status' | 'execute'
export function hit(s: Game, e: Enemy, n: number, kind: Source = 'physical', pierce = false, player = false) {
  if (!e?.hp) return false
  if (kind === 'physical' && e.id === 'barrow-ghost') n /= 2
  if (e.vuln) n *= 1.25
  if (kind === 'execute') n = e.hp
  const damage = Math.round(n)
  const blocked = pierce || kind === 'status' || kind === 'execute' ? 0 : Math.min(e.armor, damage)
  e.armor -= blocked
  e.hp = Math.max(0, e.hp - damage + blocked)
  say(s, enemy[e.id].name + ' −' + (damage - blocked) + ' ОЗ' + (blocked ? ' • броня −' + blocked : ''))
  if (e.hp) {
    if (e.id === 'shadow-beast' && !e.jumped && !nullZone(s, e.lane) && damage > blocked) {
      e.lane = clearLane(s, e) ?? e.lane
      e.jumped = true
    }
    return false
  }
  s.enemies = s.enemies.filter((a) => a !== e)
  if (e.id === 'barrow-skeleton' && !e.risen && kind !== 'magic' && kind !== 'fire') {
    s.pending.push(e)
    say(s, 'Кости срастаются. В конце хода скелет вернётся с 5 ОЗ.')
    return true
  }
  s.kills++
  s.supply += region(s) === 'beryl' ? 2 : 1
  s.annals += enemy[e.id].tier === 'common' && s.pact !== 'hanged-man' ? 1 : 2
  say(s, enemy[e.id].name + ' повержен')
  if (player && ally(s, 'captain') && !s.rally) {
    s.rally = true
    morale(s, 1)
  }
  if (ally(s, 'croaker') && s.kills % 3 === 0) {
    const wounded = living(s).sort((a, b) => officer[b.id].hp - b.hp - (officer[a.id].hp - a.hp))[0]
    heal(wounded, 2)
    s.supply++
  }
  if (e.id === 'marsh-bomber') {
    const o = at(s, e.lane)
    if (o) hurt(s, o, 6)
    for (const q of [...s.enemies]) if (q.lane === e.lane) hit(s, q, 6, 'fire')
  }
  return true
}
export const inspired = (s: Game, o: Officer) =>
  living(s).some((q) => q.banner && Math.abs(q.lane - o.lane) <= 1)
export const debuff = (s: Game, n: number) => n + (ally(s, 'goblin') ? 1 : 0)
export const poison = (s: Game, n: number) => debuff(s, n) + (region(s) === 'opal' ? 1 : 0)
export const lady = (s: Game, c: Card) =>
  s.pact === 'the-lady' && ['sorcery', 'tactic'].includes(c.type) ? 2 : 0
export function attack(s: Game, e: Enemy, n: number, o?: Officer, c?: Card, pierce = false) {
  const magic = c?.type === 'sorcery'
  if (c) n += lady(s, c)
  if (magic) {
    if (ally(s, 'one_eye') && ally(s, 'goblin')) n += 2
    for (const f of mages(s)) n += 2 * f.tier + fortBonus(s, f)
  }
  if (o) {
    if (s.pact === 'limper') n += 3
    if (inspired(s, o)) n++
    if (o.id === 'elmo' && e.armor) n += 2
    if (o.ambush) {
      o.ambush = false
      n += 4
    }
    if (o.id === 'raven' && !inspired(s, o)) n *= 1.35
    if (s.morale >= 8) n *= 1.25
    if (o.weak) n *= 0.75
    if (o.edge) e.bleed += 2
  }
  if (s.pact === 'hanged-man' && e.hp < enemy[e.id].hp * 0.3) n *= 1.5
  return hit(s, e, n, magic ? 'magic' : 'physical', pierce || (magic && s.pact === 'silent-man'), true)
}
export const fortBonus = (s: Game, f: Tower) =>
  (at(s, f.lane)?.id === 'lieutenant' ? 2 : 0) + (region(s) === 'black-gate' ? 2 : 0)
export const fortMax = (s: Game, f: Tower) =>
  tower[f.id].tiers[f.tier - 1].hp + (at(s, f.lane)?.id === 'lieutenant' ? 4 : 0)
export function costToBuild(s: Game, lane: number, id: string) {
  const f = fortAt(s, lane),
    t = tower[id]
  if (!t || ![0, 2].includes(lane) || (f && (f.id !== id || f.tier >= 3))) return
  return !f ? t.buildCost : f.tier === 1 ? t.upgradeCosts.toTier2 : t.upgradeCosts.toTier3
}
export function build(s: Game, lane: number, id: string) {
  let f = fortAt(s, lane)
  if (f) f.tier++
  else {
    f = { lane, id, hp: 0, tier: 1 }
    s.forts.push(f)
  }
  f.hp = fortMax(s, f)
  say(s, tower[f.id].name + ' • уровень ' + f.tier)
}
export function fortPhase(s: Game) {
  let extra = 0
  for (const type of towerRules.triggerOrder)
    for (const f of s.forts) {
      if (f.id !== type) continue
      const o = at(s, f.lane),
        tier = f.tier,
        bonus = fortBonus(s, f) + extra
      const line = s.enemies.filter((e) => e.lane === f.lane)
      extra = 0
      if (type === 'barracks') {
        if (o) o.armor += tier * 3 + 1 + bonus
        else s.shield += 4 + bonus
        if (tier === 3 && !f.inspired) {
          f.inspired = true
          morale(s, 1)
        }
      }
      if (type === 'crossbow') {
        const e = tier === 1 ? front(s, f.lane) : lowest(tier === 2 ? line : s.enemies)
        if (e) {
          const dead = hit(s, e, 1 + tier * 3 + bonus)
          if (tier === 3) {
            if (dead) extra = 2
            else e.vuln += debuff(s, 1)
          }
        }
      }
      if (type === 'sapper') {
        for (const e of line) {
          if (tier === 1 && !e.armor) hit(s, e, 3 + bonus, 'fire')
          else e.armor = tier === 3 ? 0 : Math.max(0, e.armor - tier * 4 - bonus)
        }
        if (tier >= 2) f.mine = (tier === 3 ? 10 : 6) + bonus
      }
    }
}
export function tick(s: Game) {
  for (const e of [...s.enemies]) {
    if (e.poison + e.bleed) hit(s, e, e.poison + e.bleed, 'status')
    if (e.burn) hit(s, e, e.burn, 'fire', true)
    e.poison = dec(e.poison)
    e.bleed = dec(e.bleed)
    e.burn = dec(e.burn)
  }
  for (const o of living(s)) {
    hurt(s, o, o.bleed + o.poison, true)
    o.bleed = dec(o.bleed)
    o.poison = dec(o.poison)
    o.weak = dec(o.weak)
  }
}
