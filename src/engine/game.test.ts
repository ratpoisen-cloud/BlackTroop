import { run } from '../../tests/strategy'
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { applyAction, createGame } from './reducer'
import { deck, enemy, missions, officers, patrons, towers } from './types'
import type { Action, Game, Selection } from './types'
import { secondary, targets } from './orders'
import { build, fortPhase, hit } from './combat'
import { blocked, spawn } from './ai'

const team = ['captain', 'raven', 'croaker']
const game = (i = 0, ids = team, pact = 'the-lady') => createGame(i, ids, pact)
const act = (s: Game, a: Action) => applyAction(s, a).nextState
function choose(s: Game, a: Selection, t?: string) {
  const first = t ?? targets(s, a)[0]
  return { ...a, target: first, second: secondary(s, a, first)[0] } as Action
}
it('проверяет графику и позиции в каждой волне', () => {
  const files = [
    'assets/north.jpg',
    'assets/cards/orders.jpg',
    'assets/chapters.jpg',
    'assets/northern-campaign.jpg',
  ]
  for (const o of [...officers, ...patrons]) files.push(o.portrait)
  for (const e of Object.values(enemy)) files.push(e.portrait, e.sprite)
  for (const f of towers) files.push(...f.tiers.map((t) => t.sprite))
  for (const m of missions) {
    if (m.figure) files.push(m.figure.portrait)
    for (const suffix of ['-sky.jpg', '-battlefield.jpg', '-landmark.png'])
      files.push('assets/battlefields/' + m.id + suffix)
    for (const w of m.waves)
      for (const lane of w.filter(Boolean)) {
        const ids = lane.split(' ')
        expect(new Set(ids.map((i) => enemy[i].row)).size).toBe(ids.length)
      }
  }
  expect(files.filter((f) => !existsSync(f))).toEqual([])
})
it('у предводителей и сюжетных персонажей разные портреты', () => {
  const portraits = missions.flatMap(({ boss, figure }) => [
    enemy[boss.id].portrait,
    ...(figure ? [figure.portrait] : []),
  ])
  expect(new Set(portraits).size).toBe(9)
})
it('собирает 20 карт из любой тройки и контракта', () => {
  for (const a of officers)
    for (const b of officers)
      for (const c of officers)
        if (a.id < b.id && b.id < c.id)
          for (const p of patrons) expect(deck([a.id, b.id, c.id], p.id)).toHaveLength(20)
})
it('не меняет исходное состояние, не тратит недоступные ресурсы', () => {
  const s = game(),
    before = structuredClone(s)
  expect(act(s, { kind: 'annals' })).toBe(s)
  expect(act(s, { kind: 'end' })).toEqual(act(s, { kind: 'end' }))
  expect(s).toEqual(before)
  s.annals = 5
  const a = act(s, { kind: 'annals' })
  expect([a.hand.length, a.annals, a.shield]).toEqual([7, 0, 4])
})
it('защищает тыл, учитывает уязвимость перед бронёй, поднимает скелета один раз', () => {
  const s = game(3)
  spawn(s, 'barrow-ghost', 0)
  const e = s.enemies[0]
  s.hand = [{ id: 'base_formation_strike', mod: 0 }]
  expect(targets(s, { kind: 'play', index: 0 })).not.toContain(s.enemies[3].uid)
  e.vuln = 1
  hit(s, e, 8)
  expect([e.hp, e.armor]).toEqual([7, 0])
  hit(s, e, 20)
  expect(s.pending).toHaveLength(1)
  const a = act(s, { kind: 'end' }),
    revived = a.enemies.find((x) => x.risen)!
  expect(revived.hp).toBe(5)
  hit(a, revived, 10)
  expect(a.pending).toHaveLength(0)
})
it('Душечка блокирует духа и башню, манёвр снимает Нуль-поле', () => {
  let s = game(3, ['darling', 'croaker', 'captain'])
  spawn(s, 'barrow-ghost', 0)
  expect(blocked(s, s.enemies[3])).toBe(true)
  build(s, 0, 'wizards')
  build(s, 0, 'wizards')
  expect(act(s, { kind: 'end' }).hand.length).toBe(5)
  s = act(s, { kind: 'move', id: 'darling', target: '1' })
  expect(blocked(s, s.enemies[3])).toBe(false)
  expect(act(s, { kind: 'end' }).hand.length).toBe(6)
})
it('проверяет три уровня каждого укрепления', () => {
  for (const type of towers)
    for (let tier = 1; tier <= 3; tier++) {
      let s = game()
      s.command = 4
      s.supply = 6
      for (let i = 0; i < tier; i++) s = act(s, { kind: 'build', id: type.id, lane: 0 })
      expect(s.forts[0].hp).toBe(type.tiers[tier - 1].hp)
      const e = s.enemies[0]
      e.armor = 14
      e.hp = 11
      fortPhase(s)
      if (type.id === 'crossbow') expect(e.armor).toBe(14 - (1 + 3 * tier))
      if (type.id === 'barracks') expect(s.team[0].armor).toBe(3 + 3 * tier)
      if (type.id === 'sapper') expect(e.armor).toBe([10, 6, 0][tier - 1])
      if (type.id === 'wizards') expect(act(s, { kind: 'end' }).hand.length).toBe(tier > 1 ? 6 : 5)
    }
})
it('принимает каждую из 47 карт и все умения', () => {
  const played = new Set<string>()
  for (const o of officers)
    for (const p of patrons) {
      const ids = [o.id, ...team.filter((id) => o.id !== id).slice(0, 2)]
      const s = game(0, ids, p.id)
      expect(act(s, choose(s, { kind: 'skill', id: o.id }))).not.toBe(s)
      for (const id of deck(ids, p.id)) {
        s.hand = [
          { id, mod: 0 },
          { id: 'base_formation_strike', mod: 0 },
        ]
        const a = choose(s, { kind: 'play', index: 0 })
        expect(act(s, a), id).not.toBe(s)
        played.add(id)
      }
    }
  expect(played.size).toBe(47)
})
it('при пропуске ходов отряд проигрывает', () => {
  let s = game()
  for (let i = 0; i < 40 && s.status === 'playing'; i++) s = act(s, { kind: 'end' })
  expect(s.status).toBe('lost')
})

describe('Северный поход', () => {
  let supply = 0
  for (let i = 0; i < 6; i++)
    it(missions[i].name, () => {
      const { s } = run(createGame(i, team, 'the-lady', supply))
      console.log(
        missions[i].id,
        s.status,
        s.round,
        s.team.map((o) => o.hp),
        s.camp,
        s.kills,
      )
      expect(s.status).toBe('won')
      supply = Math.min(6, s.supply)
    })
})

it('контракты меняют стоимость, старт боя и порог морали', () => {
  const sc = game(0, team, 'soulcatcher')
  expect(sc.hand.filter((h) => h.random)).toHaveLength(1)
  const lm = game(0, team, 'limper')
  expect(lm.enemies.map((e) => e.hp + e.armor)).toEqual([12, 11, 7])
  const hm = game(0, team, 'hanged-man')
  expect(hm.morale).toBe(5)
  hit(hm, hm.enemies[0], 99)
  expect(hm.annals).toBe(2)
  const sm = game(0, team, 'silent-man')
  sm.hand = Array.from({ length: 2 }, () => ({ id: 'cap_coordinated_strike', mod: 0 }))
  sm.command = 6
  const next = act(sm, { kind: 'play', index: 0, target: 'e1' })
  expect(next.command).toBe(4)
  expect(targets(next, { kind: 'play', index: 0 })).toEqual([])
})
it('ограничивает манёвры Меняющего Облик и обновляет перезарядку', () => {
  let s = game(1, team, 'shifter')
  s = act(s, { kind: 'move', id: 'captain', target: '2' })
  expect(s.command).toBe(3)
  s = act(s, { kind: 'move', id: 'croaker', target: '2' })
  expect(s.command).toBe(2)
  s = act(s, { kind: 'skill', id: 'captain' })
  expect(s.team[0].cd).toBe(3)
  expect(act(s, { kind: 'end' }).team[0].cd).toBe(2)
})
it('яд проходит сквозь броню, а грызня меняет цену карты на третьем ходу', () => {
  const s = game(0, ['one_eye', 'goblin', 'darling'])
  s.enemies[0].poison = 3
  const next = act(s, { kind: 'end' })
  expect(next.enemies[0].hp).toBe(11)
  expect(next.enemies[0].poison).toBe(2)
  expect(
    act(next, { kind: 'end' })
      .hand.map((h) => h.mod)
      .sort(),
  ).toEqual([0, 0, 0, 0, 1])
})
it('раненый офицер выбывает, удар на открытой линии попадает в лагерь', () => {
  const s = game()
  s.team[0].hp = 1
  s.enemies = [s.enemies[0]]
  s.enemies[0].intent = { type: 'attack_multi', value: 6, hits: 2, note: 'Двойной удар', weight: 1 }
  const next = act(s, { kind: 'end' })
  expect([next.camp, next.morale, next.team[0].hp]).toEqual([34, 3, 0])
  expect(game().team[0].hp).toBe(28)
})

it('использует имена первого романа в переводе А. Новикова', () => {
  expect(officers.map(o => o.name)).toEqual([
    'Капитан', 'Лейтенант', 'Костоправ', 'Эльмо', 'Одноглазый', 'Гоблин', 'Ворон', 'Душечка',
  ])
  expect(patrons.map(p => p.name)).toEqual([
    'Госпожа', 'Душелов', 'Хромой', 'Меняющий Облик', 'Висельник', 'Молчун',
  ])
  expect(patrons.find(p => p.id === 'silent-man')?.title).toContain('Чёрного Отряда')
  const limper = patrons.find(p => p.id === 'limper')!
  expect(enemy['limper-avatar']).toMatchObject({
    name: limper.name,
    portrait: limper.portrait,
    sprite: limper.fieldSprite,
  })
  expect(JSON.stringify([missions, officers, patrons, enemy, towers])).not.toMatch(
    /Душк[аиуе]|Перевёртыш|Повешенный|Синдикат|Берила|Король Курганов|Аватар Хромого/
  )
})
