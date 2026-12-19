import { art } from './art'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Castle,
  ChevronRight,
  ChevronsUp,
  Clock3,
  Crown,
  Feather,
  Flag,
  Flame,
  Layers,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Tent,
  Trash2,
  Wheat,
  X,
  Zap,
} from 'lucide-react'
import {
  at,
  cards,
  enemy,
  fortAt,
  laneNames,
  lines,
  mages,
  missions,
  nullZone,
  officer,
  patron,
  tower,
  towers,
} from '../engine/types'
import type { Action, Enemy, Game, Officer, Selection } from '../engine/types'
import { aimedLane, blocked, incoming } from '../engine/ai'
import { costToBuild } from '../engine/combat'
import { cost, moveCost, secondary, targets } from '../engine/orders'
import { applyAction } from '../engine/reducer'
import { CardFace, Dialog, IconButton, Ornament, Portrait, Scene, Stats, bg, roman } from './common'
import type { Panel } from './common'
import { Deck } from './Campaign'
import './battle.css'

type Props = {
  s: Game
  free: boolean
  update: (s: Game) => void
  tools: ReactNode
  open: (p: Panel) => void
  retry: () => void
  leave: (next?: boolean) => void
}
type Info = 'draw' | 'discard' | 'contract' | 'history' | number | Enemy | Officer
const intentText: Record<string, string> = {
  defend: 'Броня',
  buff_allies: 'Натиск',
  buff_armor_all: 'Щиты',
  morale_hit: 'Страх',
  curse_deck: 'Проклятие',
  weaken_officer: 'Слабость',
  summon: 'Призыв',
  strip_armor: 'Кислота',
  damage_tower: 'Подрыв',
  suicide_blast: 'Фитиль',
  apply_poison: 'Яд',
  apply_bleed: 'Рана',
  magic_pierce: 'Чары',
  charge: 'Наскок',
  drain_morale: 'Ужас',
  attack_aoe_line: 'Осада',
}
function status(u: Enemy | Officer) {
  const marks = [u.weak && 'Слабость ' + u.weak, u.bleed && 'Кровь ' + u.bleed, u.poison && 'Яд ' + u.poison]
  if ('uid' in u)
    marks.push(u.vuln && 'Уязв. ' + u.vuln, u.burn && 'Огонь ' + u.burn, u.blind ? 'Ослеплён' : '')
  else
    marks.push(
      u.guard ? 'Перехват' : '',
      u.dodge ? 'Уклонение' : '',
      u.banner ? 'Знамя' : '',
      u.edge ? 'Жало' : '',
      u.ambush ? 'Тень' : '',
    )
  return marks.filter(Boolean).join(' · ')
}
function IntentBadge({ s, e }: { s: Game; e: Enemy }) {
  const i = e.intent,
    n = incoming(s, e),
    lane = aimedLane(s, e)
  if (blocked(s, e)) return <span className="intent cancelled">Отменено</span>
  const label = i.type === 'suicide_blast' && e.armed ? 'Взрыв' : intentText[i.type]
  const Mark = n ? Sword : i.type.includes('defend') || i.type.includes('armor') ? Shield : Flame
  return (
    <span className={'intent ' + (n ? 'danger' : '')}>
      <Mark />
      {label} {n || i.value}
      {i.hits ? ' × ' + i.hits : ''}
      {lane !== e.lane ? ' → ' + roman[lane] : ''}
    </span>
  )
}
function Details({
  s,
  info,
  close,
  send,
}: {
  s: Game
  info: Info
  close: () => void
  send: (a: Action) => void
}) {
  if (info === 'history')
    return (
      <Dialog title="Летопись Костоправа" close={close}>
        <div className="events">
          {[...s.log].reverse().map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      </Dialog>
    )
  if (info === 'draw' || info === 'discard') {
    const list = info === 'draw' ? [...s.draw].sort() : s.discard
    return (
      <Dialog
        wide={list.length > 2}
        title={(info === 'draw' ? 'В колоде' : 'В сбросе') + ' · ' + list.length}
        close={close}
      >
        {list.length ? <Deck list={list} /> : <p>Здесь пока нет карт.</p>}
      </Dialog>
    )
  }
  if (info === 'contract')
    return (
      <Dialog title="Контракт" close={close}>
        <div className="menu">
          <h3>{patron[s.pact].name}</h3>
          <small>{patron[s.pact].title}</small>
          <p>{patron[s.pact].blessing}</p>
          <p>{patron[s.pact].price}</p>
          <Deck list={patron[s.pact].cards.map((c) => c.id)} />
        </div>
      </Dialog>
    )
  if (typeof info === 'number') {
    const f = fortAt(s, info)
    return (
      <Dialog title={f ? 'Улучшение башни' : 'Строительство'} close={close}>
        <div className="fortList">
          {(f ? [tower[f.id]] : towers).map((t) => {
            const price = costToBuild(s, info, t.id),
              preview = t.tiers[Math.min(f?.tier ?? 0, 2)]
            return (
              <button
                key={t.id}
                data-build={t.id}
                disabled={!price || price.command > s.command || price.supplies > s.supply || s.discardOne}
                onClick={() => {
                  send({ kind: 'build', lane: info, id: t.id })
                  close()
                }}
              >
                <img src={art(preview.sprite)} alt="" />
                <div>
                  <b>
                    {t.name} {roman[preview.tier - 1]}
                  </b>
                  <p>
                    {preview.endOfTurnEffect} {preview.passive}
                  </p>
                  <span>
                    {price ? (
                      <>
                        <Zap size={15} />
                        {price.command} <Wheat size={15} />
                        {price.supplies} • {f ? 'Улучшить' : 'Построить'}
                      </>
                    ) : (
                      'Высший уровень'
                    )}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </Dialog>
    )
  }
  const x = info
  return (
    <Dialog title={(enemy[x.id] ?? officer[x.id]).name} close={close}>
      <div className="dossier">
        <Portrait id={x.id} />
        <div>
          <Stats hp={x.hp} armor={x.armor} />
          <p>{status(x)}</p>
          {'uid' in x ? (
            <>
              <p>
                {x.back ? 'Тыл' : 'Авангард'} • {laneNames[x.lane]}
              </p>
              <IntentBadge s={s} e={x} />
              <p>{x.intent.note}</p>
              {enemy[x.id].lore && <p>{enemy[x.id].lore}</p>}
              <p>{enemy[x.id].passive}</p>
            </>
          ) : (
            <>
              <p>{officer[x.id].role}</p>
              <b>{officer[x.id].passive.name}</b>
              <p>{officer[x.id].passive.description}</p>
              <b>{officer[x.id].activeAbility.name}</b>
              <p>{officer[x.id].activeAbility.description}</p>
            </>
          )}
        </div>
      </div>
    </Dialog>
  )
}
export function Battle({ s, tools, open, update, retry, leave, free }: Props) {
  const [selection, setSelection] = useState<Selection>()
  const [first, setFirst] = useState('')
  const [info, setInfo] = useState<Info>()
  const [feedback, show] = useState('')
  const [last, setLast] = useState<Game>()
  const m = missions[s.mission]
  const valid = selection ? (first ? secondary(s, selection, first) : targets(s, selection)) : []
  const card = selection?.kind === 'play' ? cards[s.hand[selection.index]?.id] : undefined
  const lanes =
    card?.id === 'rv_shadow_step' || selection?.kind === 'move' || (card?.id === 'base_redeploy' && first)
  const handTarget = card?.id === 'pat_sh_skin_shift'
  function cancel() {
    setSelection(undefined)
    setFirst('')
    show('')
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) cancel()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  function send(a: Action) {
    const { nextState, events } = applyAction(s, a)
    if (s === nextState) return
    cancel()
    setLast(s)
    update(nextState)
    show(
      a.kind === 'end'
        ? 'Ход ' +
            nextState.round +
            ' • ' +
            (nextState.wave > s.wave ? 'Новая волна' : 'Приказы восстановлены')
        : (events.at(-1) ?? ''),
    )
  }
  function begin(a: Selection) {
    if (s.discardOne) return
    if (JSON.stringify(selection) === JSON.stringify(a)) {
      cancel()
      return
    }
    const opts = targets(s, a)
    if (!opts.length) return
    cancel()
    if (opts[0] === 'auto' || (a.kind === 'play' && s.hand[a.index].random)) send(a)
    else setSelection(a)
  }
  function aim(t: string) {
    if (!selection || !valid.includes(t)) return
    if (!first && secondary(s, selection, t).length) setFirst(t)
    else send({ ...selection, target: first || t, second: first ? t : undefined })
  }
  function target(t: string) {
    return valid.includes(t) && !handTarget ? ' target' : ''
  }
  function floats(x: Officer | Enemy) {
    const prev =
      'uid' in x ? last?.enemies.find((q) => q.uid === x.uid) : last?.team.find((q) => q.id === x.id)
    if (!prev || prev.hp === x.hp) return null
    return (
      <i className={'float ' + (x.hp > prev.hp ? 'heal' : '')} key={s.log.length + '-' + x.hp}>
        {x.hp > prev.hp ? '+' : ''}
        {x.hp - prev.hp}
      </i>
    )
  }
  if (s.status !== 'playing') {
    const won = s.status === 'won',
      final = won && s.mission === 5 && !free
    return (
      <div className="result" style={bg('northern-campaign.jpg')}>
        <div className="frame">
          <Scene index={s.mission} />
          <div>
            <span className="label">
              {free ? 'Вольный бой' : 'Глава ' + roman[s.mission]} · {m.name}
            </span>
            <h1>{final ? 'Поход завершён' : won ? 'Победа' : 'Поражение'}</h1>
            <Ornament />
            <p>
              {won
                ? m.outro
                : !s.camp
                  ? 'Лагерь пал. На этот раз враг прорвался через открытые линии.'
                  : 'Все трое офицеров выбыли. Перегруппируйтесь и попробуйте сменить контракт.'}
            </p>
            <p>
              Ходов — {s.round} · Повержено врагов — {s.kills}
            </p>
            <button className="primary" onClick={() => (won ? leave(!free) : retry())}>
              {won ? (final || free ? 'К карте похода' : 'К следующей главе') : 'Повторить бой'}
              <ChevronRight />
            </button>
            {!won && <button onClick={() => leave()}>К карте похода</button>}
            <button onClick={() => setInfo('history')}>
              <BookOpen /> Летопись боя
            </button>
          </div>
        </div>
        {info && <Details s={s} close={() => setInfo(undefined)} info={info} send={send} />}
      </div>
    )
  }
  const prompt = s.discardOne
    ? 'Сортировка раненых • выберите карту для сброса'
    : selection
      ? lanes
        ? 'Выберите новую линию'
        : handTarget
          ? 'Выберите карту для замены'
          : first
            ? 'Выберите цель второго броска'
            : card?.target === 'tower_slot'
              ? 'Выберите площадку для башни'
              : valid.some((t) => t.startsWith('e'))
                ? 'Выберите противника'
                : 'Выберите офицера'
      : !s.enemies.length
        ? 'Поле зачищено • завершите ход'
        : feedback || 'Выберите карту или действие офицера'
  return (
    <main className="battle">
      <header className="combatHead">
        <IconButton title="Отступить" className="icon" onClick={() => open('retreat')}>
          <ArrowLeft />
        </IconButton>
        <button className="location" onClick={() => open('scout')} title={m.effect}>
          <b>{m.short}</b>
          <small>
            {free ? 'Вольный бой · ' : ''}
            {m.rule}
          </small>
        </button>
        <div className="resources">
          <div title="Лагерь • если он падёт, бой проигран">
            <Tent />
            <span>
              Лагерь
              <b>
                {s.camp} / 40{s.shield ? ' +' + s.shield : ''}
              </b>
            </span>
          </div>
          <div title="От 8 морали атаки сильнее на 25%. От 2 и ниже — паника.">
            <Flag />
            <span>
              Мораль<b>{s.morale} / 10</b>
            </span>
          </div>
          <div title="Припасы для улучшения укреплений">
            <Wheat />
            <span>
              Припасы<b>{s.supply}</b>
            </span>
          </div>
          <button
            className={s.annals >= 5 ? 'ready' : ''}
            onClick={() => send({ kind: 'annals' })}
            disabled={s.annals < 5 || s.discardOne}
            title="За 5 записей возьмите 2 карты и получите 4 брони лагеря"
          >
            <Feather />
            <span>
              Анналы
              <b>
                {s.annals} / 5 {s.annals >= 5 && <Plus />}
              </b>
            </span>
          </button>
        </div>
        {tools}
      </header>
      <div className="field" style={bg('battlefields/' + m.id + '-battlefield.jpg')}>
        <div className="sky" style={bg('battlefields/' + m.id + '-sky.jpg')} />
        <img className="landmark" src={art('assets/battlefields/' + m.id + '-landmark.png')} alt="" />
        <div className="wave">
          <span className="label">Ход {s.round}</span>
          <Ornament />
          <b>{s.wave === 3 ? m.boss.name : 'Волна ' + (s.wave + 1) + ' / 4'}</b>
          <Ornament />
          <button onClick={() => open('scout')}>
            Разведка <ChevronRight />
          </button>
        </div>
        <div className="lines">
          <div className="line legend">
            <span>Бастион</span>
            <span>Чёрный Отряд</span>
            <span>Авангард</span>
            <span>Тыл</span>
          </div>
          {lines.map((l) => {
            const o = at(s, l),
              f = fortAt(s, l),
              tier = f && tower[f.id].tiers[f.tier - 1]
            return (
              <section className={'line row ' + (nullZone(s, l) ? 'null' : '')} key={l}>
                <div className="fortSlot" data-lane={l}>
                  {l === 1 ? (
                    <div className="campIcon" title="Лагерь">
                      <Tent />
                      <span>{s.camp} ОЗ</span>
                    </div>
                  ) : (
                    <button
                      className={'fort ' + (f ? 'built' : '') + target(String(l))}
                      title={
                        tier ? tier.endOfTurnEffect + ' ' + (tier.passive ?? '') : 'Строительство за 1 приказ'
                      }
                      onClick={() => (target(String(l)) ? aim(String(l)) : setInfo(l))}
                    >
                      {f && tier ? (
                        <>
                          <img key={f.tier} src={art(tier.sprite)} alt={tower[f.id].name} />
                          <span>
                            {roman[f.tier - 1]} · {f.hp} ОЗ {f.tier < 3 && <ChevronsUp />}
                          </span>
                        </>
                      ) : (
                        <>
                          <Castle />
                          <span>
                            <Plus /> Башня
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="allySlot">
                  {lanes && valid.includes(String(l)) ? (
                    <button className="destination target" data-dest={l} onClick={() => aim(String(l))}>
                      <ArrowUpDown />
                      {laneNames[l]} {selection?.kind === 'move' ? '• ' + moveCost(s, l) + ' пр.' : ''}
                    </button>
                  ) : o ? (
                    <div className={'officer ' + target(o.id)} key={o.id}>
                      <button
                        className="portraitBtn"
                        title={officer[o.id].passive.description}
                        onClick={() => (target(o.id) ? aim(o.id) : setInfo(o))}
                      >
                        <Portrait id={o.id} />
                        {floats(o)}
                      </button>
                      <div className="officerData">
                        <button className="unitHead" onClick={() => (target(o.id) ? aim(o.id) : setInfo(o))}>
                          <b>{officer[o.id].name}</b>
                          <Stats hp={o.hp} armor={o.armor} />
                        </button>
                        <div className="health">
                          <i style={{ width: (o.hp / officer[o.id].hp) * 100 + '%' }} />
                        </div>
                        <div className="actions">
                          <IconButton
                            className="skill"
                            data-skill={o.id}
                            title={officer[o.id].activeAbility.description}
                            disabled={!targets(s, { kind: 'skill', id: o.id }).length}
                            onClick={() => begin({ kind: 'skill', id: o.id })}
                          >
                            {o.cd ? (
                              <>
                                <Clock3 />
                                {o.cd}
                              </>
                            ) : (
                              <Sparkles />
                            )}
                            <span>{officer[o.id].activeAbility.name}</span>
                          </IconButton>
                          <IconButton
                            data-strike={o.id}
                            title={'Удар • ' + officer[o.id].name + ' • 5 урона за 1 приказ'}
                            disabled={!targets(s, { kind: 'strike', id: o.id }).length}
                            onClick={() => begin({ kind: 'strike', id: o.id })}
                          >
                            <Swords />
                          </IconButton>
                          <IconButton
                            title={'Манёвр • ' + officer[o.id].name}
                            disabled={!targets(s, { kind: 'move', id: o.id }).length}
                            onClick={() => begin({ kind: 'move', id: o.id })}
                          >
                            <ArrowUpDown />
                          </IconButton>
                        </div>
                      </div>
                      {status(o) && <small className="marks">{status(o)}</small>}
                      {target(o.id) && (
                        <button
                          className="pickAlly"
                          data-ally={o.id}
                          aria-label={'Выбрать ' + officer[o.id].name}
                          onClick={() => aim(o.id)}
                        />
                      )}
                    </div>
                  ) : (
                    <span className="emptyLane">Линия открыта</span>
                  )}
                </div>
                {[false, true].map((back) => {
                  const e = s.enemies.find((x) => x.lane === l && x.back === back)
                  if (!e)
                    return (
                      <div key={String(back)} className="vacant">
                        <i />
                      </div>
                    )
                  const def = enemy[e.id]
                  return (
                    <button
                      key={e.uid}
                      data-uid={e.uid}
                      className={'foe ' + def.tier + target(e.uid)}
                      onClick={() => (target(e.uid) ? aim(e.uid) : setInfo(e))}
                    >
                      <div className="sprite">
                        <img src={art(def.sprite)} alt="" />
                        {floats(e)}
                      </div>
                      <div className="enemyData">
                        <IntentBadge e={e} s={s} />
                        <b>{def.name}</b>
                        <Stats hp={e.hp} armor={e.armor} />
                        <div className="health">
                          <i style={{ width: (e.hp / def.hp) * 100 + '%' }} />
                        </div>
                        {status(e) && <small>{status(e)}</small>}
                      </div>
                      <div className="tooltip">
                        <Portrait id={e.id} />
                        <div>
                          <b>{def.name}</b>
                          <p>{e.intent.note}</p>
                          <small>{def.passive}</small>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </section>
            )
          })}
        </div>
      </div>
      <div className="prompt" role="status">
        <Ornament />
        {selection && (
          <b>
            {card?.name ?? (selection.kind === 'skill' ? officer[selection.id].activeAbility.name : 'Приказ')}{' '}
            ·{' '}
          </b>
        )}
        {prompt}
        {selection ? (
          <IconButton title="Отменить" onClick={cancel}>
            <X />
          </IconButton>
        ) : (
          <Ornament />
        )}
      </div>
      <div className="table">
        <aside className="pact">
          <button onClick={() => setInfo('contract')} title={patron[s.pact].blessing}>
            <Portrait id={s.pact} />
            <span>
              <Crown /> {patron[s.pact].name}
            </span>
          </button>
          {s.pact === 'shifter' && !s.shifted && (
            <button
              className="reroll"
              onClick={() => begin({ kind: 'change' })}
              disabled={!targets(s, { kind: 'change' }).length}
            >
              <RotateCcw /> Намерение
            </button>
          )}
          <div className="piles">
            <IconButton title="Добор" onClick={() => setInfo('draw')}>
              <Layers />
              {s.draw.length}
            </IconButton>
            <IconButton title="Сброс" onClick={() => setInfo('discard')}>
              <Trash2 />
              {s.discard.length}
            </IconButton>
          </div>
          {mages(s).some((f) => f.tier === 1) && s.draw.length > 0 && (
            <small>Далее · {cards[s.draw.at(-1)!].name}</small>
          )}
        </aside>
        <div className={'hand ' + (s.hand.length > 5 ? 'crowded' : '')}>
          {s.hand.map((h, index) => {
            const a = { kind: 'play' as const, index }
            const name = cards[h.id].name,
              can = s.discardOne || (handTarget ? valid.includes(String(index)) : targets(s, a).length > 0)
            return (
              <button
                key={s.round + '-' + index + h.id}
                className={
                  'handCard ' +
                  (selection?.kind === 'play' && selection.index === index ? 'selected ' : '') +
                  (can ? '' : 'dim ') +
                  (s.discardOne || (handTarget && can) ? 'target' : '')
                }
                aria-label={name}
                aria-disabled={!can}
                data-index={index}
                onClick={() => {
                  if (s.discardOne) send({ kind: 'discard', index })
                  else if (handTarget) aim(String(index))
                  else if (can) begin(a)
                  else
                    show(
                      cost(s, h) > s.command
                        ? 'Недостаточно приказов'
                        : 'Нет доступной цели или офицер выбыл',
                    )
                }}
              >
                <CardFace id={h.id} price={cost(s, h)} random={h.random} />
              </button>
            )
          })}
        </div>
        <aside className="turn">
          <div className="command">
            <b>
              <Zap />
              {s.command}
            </b>
            <span>Приказы</span>
          </div>
          <button className="primary" disabled={s.discardOne} onClick={() => send({ kind: 'end' })}>
            {!s.enemies.length && !s.pending.length ? 'Далее' : 'Конец хода'}
            <ChevronRight />
          </button>
          <button className="logBtn" onClick={() => setInfo('history')}>
            <ScrollText />
            Летопись
          </button>
        </aside>
      </div>
      {info !== undefined && <Details s={s} info={info} close={() => setInfo(undefined)} send={send} />}
    </main>
  )
}
