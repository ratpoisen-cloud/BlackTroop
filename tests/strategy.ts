import { applyAction } from '../src/engine/reducer'
import { cards, front } from '../src/engine/types'
import type { Action, Game, Selection } from '../src/engine/types'
import { secondary, targets } from '../src/engine/orders'
const act = (s: Game, a: Action) => applyAction(s, a).nextState
function choose(s: Game, a: Selection, t?: string) {
  const first = t ?? targets(s, a)[0]
  return { ...a, target: first, second: secondary(s, a, first)[0] } as Action
}
// Uses only actions the UI can dispatch. No edits to state or scripted wins.
export function run(s: Game) {
  const trace: Action[] = []
  const doAction = (a: Action) => {
    const next = act(s, a)
    if (next !== s) {
      trace.push(a)
      s = next
    }
  }
  for (let i = 0; i < 45 && s.status === 'playing'; i++) {
    for (const id of ['captain', 'croaker', 'raven']) {
      const a = { kind: 'skill' as const, id }
      const valid = targets(s, a)
      if (valid.length)
        doAction(
          choose(
            s,
            a,
            id === 'croaker' ? [...s.team].filter((o) => o.hp).sort((a, b) => a.hp - b.hp)[0].id : undefined,
          ),
        )
    }
    if (s.annals >= 5) doAction({ kind: 'annals' })
    if (s.enemies.length) for (const lane of [0, 2]) doAction({ kind: 'build', id: 'crossbow', lane })
    for (let j = 0; j < 15; j++) {
      const plays = s.hand.map((h, index) => ({ index, c: cards[h.id] }))
      const best = plays.find(
        ({ index, c }) =>
          targets(s, { kind: 'play', index }).length &&
          (c.target.startsWith('enemy') ||
            ['cap_command_word', 'pat_lady_decree', 'rv_bleeding_edge'].includes(c.id)),
      )
      if (!best) break
      doAction(choose(s, { kind: 'play', index: best.index }))
    }
    for (const o of s.team) {
      const a = { kind: 'strike' as const, id: o.id }
      if (targets(s, a).length)
        doAction(choose(s, a, o.id === 'raven' ? (front(s, 1) ?? s.enemies[0]).uid : undefined))
    }
    if (s.command && s.enemies.length) {
      const index = s.hand.findIndex(
        (h, i) =>
          ['cap_hold_the_line', 'cr_poultice', 'base_raise_shields'].includes(h.id) &&
          targets(s, { kind: 'play', index: i }).length,
      )
      if (index >= 0) doAction(choose(s, { kind: 'play', index }))
    }
    doAction({ kind: 'end' })
  }
  return { s, trace }
}
