import {
  ally,
  at,
  cards,
  draw,
  enemy,
  fortAt,
  front,
  lines,
  living,
  mages,
  morale,
  officer,
  officers,
  patron,
  pick,
  region,
  say,
} from './types'
import type { Game, Selection, Officer, Enemy, Card, HandCard } from './types'
import { attack, build, debuff, fortMax, heal, hit, hurt, lady, poison, swapRows } from './combat'
import { incoming, intent, isMagic } from './ai'

export function cost(s: Game, h: HandCard) {
  const c = cards[h.id]
  if (h.random) return 0
  let n = c.cost + h.mod
  if (c.type === 'sorcery') {
    if (region(s) === 'charm') n--
    if (!s.magic && mages(s).some((f) => f.tier === 3)) n--
  }
  if (
    !s.tactic &&
    ['gear', 'tactic'].includes(c.type) &&
    s.forts.some((f) => f.id === 'sapper' && f.tier === 3)
  )
    n--
  return Math.max(0, n)
}
export function moveCost(s: Game, lane: number) {
  const f = fortAt(s, lane)
  return (s.pact === 'shifter' && !s.shifted) || (f?.id === 'barracks' && f.tier === 3 && !f.freeMove) ? 0 : 1
}
export function available(s: Game, idx: number) {
  const h = s.hand[idx]
  if (!h) return false
  const c = cards[h.id],
    price = cost(s, h)
  return (
    price <= s.command &&
    !(s.heavy && s.pact === 'silent-man' && price >= 2) &&
    (!officer[c.owner] || !!ally(s, c.owner))
  )
}
const noTarget = ['auto']
const otherCards = (s: Game, idx: number) => s.hand.flatMap((_, i) => (i === idx ? [] : [String(i)]))
export function targets(s: Game, a: Selection): string[] {
  if (s.status !== 'playing' || s.discardOne) return []
  const all = living(s).map((o) => o.id),
    foes = s.enemies.map((e) => e.uid),
    lanes = lines.map(String)
  if (a.kind === 'change')
    return s.pact === 'shifter' && !s.shifted
      ? s.enemies.filter((e) => enemy[e.id].tier === 'common').map((e) => e.uid)
      : []
  if (a.kind === 'play') {
    if (!available(s, a.index)) return []
    const c = cards[s.hand[a.index].id]
    if (c.id === 'pat_sh_skin_shift') return otherCards(s, a.index)
    if (c.id === 'rv_shadow_step') return lanes
    if (c.id === 'el_last_stand')
      return s.enemies.filter((e) => e.lane === ally(s, 'elmo')?.lane).map((e) => e.uid)
    switch (c.target) {
      case 'enemy_front':
        return s.enemies
          .filter((e) => front(s, e.lane) === e && (c.id !== 'base_formation_strike' || at(s, e.lane)))
          .map((e) => e.uid)
      case 'enemy_line':
      case 'enemy_any':
        return foes
      case 'ally_officer':
        return all
      case 'tower_slot':
        return [0, 2].filter((l) => (fortAt(s, l)?.tier ?? 0) < 3).map(String)
      default:
        return noTarget
    }
  }
  const o = ally(s, a.id)
  if (!o) return []
  if (a.kind === 'move') return lines.filter((l) => o.lane !== l && moveCost(s, l) <= s.command).map(String)
  if (a.kind === 'strike') {
    if (o.struck || !s.command) return []
    return a.id === 'raven' ? foes : s.enemies.filter((e) => e === front(s, o.lane)).map((e) => e.uid)
  }
  if (o.cd) return []
  if (a.id === 'croaker') return all
  if (['goblin', 'raven', 'one_eye', 'darling'].includes(a.id)) return foes
  return noTarget
}
export function secondary(s: Game, a: Selection, t: string) {
  if (a.kind !== 'play') return []
  const id = s.hand[a.index]?.id
  if (id === 'base_redeploy') return lines.filter((l) => l !== ally(s, t)?.lane).map(String)
  if (id === 'rv_throwing_knives') return s.enemies.map((e) => e.uid)
  return []
}
function move(s: Game, o: Officer, lane: number) {
  const old = s.forts.map((f) => fortMax(s, f)),
    other = at(s, lane)
  if (other) other.lane = o.lane
  o.lane = lane
  s.forts.forEach((f, i) => {
    f.hp += fortMax(s, f) - old[i]
  })
  s.forts = s.forts.filter((f) => f.hp > 0)
}
export function burn(s: Game, n = 1, discard = false) {
  let count = 0
  for (let i = s.hand.length - 1; i >= 0 && count < n; i--) {
    if (cards[s.hand[i].id].type === 'burden') {
      s.hand.splice(i, 1)
      count++
    }
  }
  if (discard && count < n) {
    const i = s.discard.findIndex((id) => cards[id].type === 'burden')
    if (i >= 0) {
      s.discard.splice(i, 1)
      count++
    }
  }
  return count
}
function skill(s: Game, o: Officer, e: Enemy, q: Officer) {
  o.cd = officer[o.id].activeAbility.cooldown
  say(s, officer[o.id].activeAbility.name)
  switch (o.id) {
    case 'captain':
      s.command++
      living(s).forEach((x) => (x.armor += 4))
      break
    case 'lieutenant':
      o.guard = true
      o.armor += 8
      break
    case 'croaker':
      heal(q, 6)
      if (q.poison) q.poison = 0
      else if (q.bleed) q.bleed = 0
      else if (q.weak) q.weak = 0
      else burn(s)
      break
    case 'elmo': {
      const h = [...s.hand].sort((a, b) => cost(s, b) - cost(s, a))[0]
      if (h) h.mod--
      break
    }
    case 'one_eye':
      s.enemies.forEach((x) => {
        if (x.lane === e.lane) x.blind = true
      })
      break
    case 'goblin':
      e.poison += poison(s, 3)
      swapRows(s, e)
      break
    case 'raven':
      if (attack(s, e, 7, o)) o.cd = 0
      break
    case 'darling':
      e.armor = e.power = 0
      if (isMagic(e)) e.cancelled = true
  }
}
const structures: Record<string, string> = {
  lt_fortify_post: 'barracks',
  oe_wizard_tower: 'wizards',
  dr_sapper_support: 'sapper',
}
function play(s: Game, c: Card, t: string, two: string, e: Enemy, q: Officer, other?: HandCard) {
  const o = ally(s, c.owner) ?? (e ? at(s, e.lane) : undefined) ?? living(s)[0]
  const line = e ? s.enemies.filter((u) => u.lane === e.lane) : []
  let attacking = false
  function deal(n: number, u = e, pierce = false) {
    attacking = true
    return attack(s, u, n, o, c, pierce)
  }
  const shield = (n: number, u = q) => (u.armor += n + lady(s, c))
  const shieldAll = (n: number) => living(s).forEach((u) => shield(n, u))
  say(s, c.name)
  if (c.type === 'structure') build(s, +t, structures[c.id])
  switch (c.id) {
    case 'base_formation_strike':
      deal(6)
      break
    case 'base_raise_shields':
      shield(7)
      break
    case 'base_redeploy':
      move(s, q, +two)
      shield(3)
      break
    case 'cap_command_word':
      s.command++
      draw(s, 1)
      break
    case 'cap_hold_the_line':
      shieldAll(s.morale >= 7 ? 8 : 5)
      break
    case 'cap_coordinated_strike':
      deal(10 + 3 * (living(s).length - 1))
      break
    case 'cap_black_standard':
      q.banner = true
      break
    case 'lt_shield_wall':
      shield(10)
      q.retain = true
      break
    case 'lt_shield_bash':
      deal(o.armor + 4)
      break
    case 'lt_unyielding':
      shield(14, o)
      o.guard = true
      break
    case 'cr_poultice':
      heal(q, 7)
      shield(3)
      break
    case 'cr_triage':
      draw(s, 2)
      s.discardOne = s.hand.length > 0
      break
    case 'cr_annals_entry':
      morale(s, 1)
      s.shield += 4 + lady(s, c)
      s.annals++
      burn(s)
      break
    case 'cr_surgical_cut':
      deal(5, e, true)
      e.weak += debuff(s, 2)
      break
    case 'el_gritty_slash':
      if (!deal(8)) shield(4, o)
      break
    case 'el_veteran_discipline':
      morale(s, 1)
      burn(s)
      break
    case 'el_armor_breaker':
      e.armor = Math.max(0, e.armor - 8)
      deal(6)
      break
    case 'el_last_stand':
      line.forEach((u) => deal(9, u))
      shield(6, o)
      break
    case 'oe_spear_of_bone':
      deal(8, e, true)
      break
    case 'oe_fog_decoy':
      shield(6)
      q.dodge = true
      break
    case 'oe_ash_storm':
      line.forEach((u) => {
        deal(10, u)
        u.burn += 2
      })
      break
    case 'gb_toad_venom':
      deal(4)
      e.poison += poison(s, 4)
      break
    case 'gb_hex_bones':
      e.vuln += debuff(s, 2)
      break
    case 'gb_corrosive_cloud':
      s.enemies.forEach((u) => {
        u.poison += poison(s, 3)
        u.armor = Math.max(0, u.armor - 5)
      })
      break
    case 'gb_dirty_trick':
      if (e.poison) e.cancelled = true
      else deal(6)
      break
    case 'rv_throwing_knives': {
      const next = s.enemies.find((u) => u.uid === two)!
      deal(4)
      if (next.hp) deal(4, next)
      break
    }
    case 'rv_execute':
      deal(e.hp * 2 < enemy[e.id].hp ? 14 : 8)
      break
    case 'rv_shadow_step':
      move(s, o, +t)
      shield(4, o)
      o.ambush = true
      break
    case 'rv_bleeding_edge':
      o.edge = true
      break
    case 'dr_null_aura':
      s.nullAll = true
      break
    case 'dr_clear_mind':
      s.command += burn(s, 2)
      break
    case 'dr_white_rose_oath':
      morale(s, 2)
      shieldAll(4)
      break
    case 'pat_lady_decree':
      s.command++
      shieldAll(4)
      break
    case 'pat_lady_black_fire':
      line.forEach((u) => deal(14, u))
      burn(s)
      break
    case 'pat_sc_borrowed_voices':
      deal(
        incoming(s, e) || 8,
        pick(
          s,
          s.enemies.filter((u) => u !== e),
        ) ?? e,
      )
      break
    case 'pat_sc_double_cross':
      draw(s, 2)
      if (s.hand.length) pick(s, s.hand).mod++
      break
    case 'pat_lm_cinder_wave':
      ;[...s.enemies].forEach((u) => {
        deal(7, u)
        u.burn += 2
      })
      living(s).forEach((u) => hurt(s, u, 2, true))
      break
    case 'pat_lm_undying_spite':
      deal(10 + Math.min(10, officer[o.id].hp - o.hp))
      break
    case 'pat_sh_skin_shift': {
      const source = cards[other!.id].owner
      const pool = officers
        .filter((x) => x.id !== source && ally(s, x.id))
        .flatMap((x) => x.cards)
        .filter((x) => x.cost > 0)
      if (!pool.length) pool.push(...officer[o.id].cards.filter((x) => x.cost > 0))
      other!.id = pick(s, pool).id
      other!.mod = -1
      other!.random = false
      break
    }
    case 'pat_sh_feral_ambush':
      deal(7)
      e.bleed += 3
      if (e.hp && e.back) swapRows(s, e)
      break
    case 'pat_hm_noose':
      e.vuln += debuff(s, 3)
      if (e.hp <= 10) hit(s, e, e.hp, 'execute', true, true)
      break
    case 'pat_hm_gallows_toll':
      if (deal(8)) {
        s.command++
        s.supply += 3
      }
      break
    case 'pat_sm_word_of_silence':
      if (e.intent.type !== 'attack') e.cancelled = true
      deal(6)
      break
    case 'pat_sm_quiet_ward':
      shieldAll(6)
      burn(s, 1, true)
      break
  }
  if (s.pact === 'limper' && attacking) hurt(s, o, 1, true)
}
export function order(s: Game, a: Selection, t: string, two: string) {
  const e = s.enemies.find((u) => u.uid === t)!,
    q = ally(s, t)!
  if (a.kind === 'change') {
    s.shifted = true
    e.intent = intent(s, e.id, e.intent.type)
    say(s, patron[s.pact].name + ' меняет намерение врага')
  } else if (a.kind === 'play') {
    const other = s.hand[+t],
      h = s.hand.splice(a.index, 1)[0],
      c = cards[h.id],
      n = cost(s, h)
    s.command -= n
    if (n >= 2) s.heavy = true
    if (c.type === 'sorcery') s.magic = true
    if (c.type === 'tactic' || c.type === 'gear') s.tactic = true
    play(s, c, t, two, e, q, other)
    if (!['gear', 'burden'].includes(c.type)) s.discard.push(c.id)
  } else {
    const o = ally(s, a.id)!
    if (a.kind === 'skill') skill(s, o, e, q)
    if (a.kind === 'strike') {
      o.struck = true
      s.command--
      attack(s, e, 5, o)
    }
    if (a.kind === 'move') {
      const f = fortAt(s, +t)
      s.command -= moveCost(s, +t)
      if (f?.id === 'barracks' && f.tier === 3 && !f.freeMove) f.freeMove = true
      else if (s.pact === 'shifter') s.shifted = true
      move(s, o, +t)
      say(s, 'Манёвр • ' + officer[o.id].name)
    }
  }
}
