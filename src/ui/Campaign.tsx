import { useState, useRef } from 'react'
import {
  BookOpen,
  ChevronRight,
  Check,
  ChevronLeft,
  Crown,
  Feather,
  Flag,
  Flame,
  Focus,
  LockKeyhole,
  Minus,
  Plus,
  Skull,
  Snowflake,
  Swords,
  Trees,
  Waves,
  Wheat,
  Zap,
} from 'lucide-react'
import { cards, missions, officer, officers, patron, patrons, laneNames } from '../engine/types'
import { CardFace, IconButton, Ornament, Portrait, Scene, Stats, bg, roman } from './common'
import type { Party, Save, Panel } from './common'

function Compass() {
  return (
    <svg className="compass" viewBox="-55 -55 110 110" aria-hidden>
      <g fill="none" stroke="currentColor">
        <circle r="34" />
        <circle r="28" strokeWidth=".6" />
        <circle r="31" strokeDasharray="1 3.05" strokeWidth="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={'rotate(' + i * 45 + ') scale(' + (i % 2 ? 0.65 : 1) + ')'}>
            <path d="M0 -50 6 0 -6 0Z" fill="#211e17" />
            <path d="M0 -50 0 0 -6 0Z" fill="currentColor" />
          </g>
        ))}
        <circle r="6" fill="#231b13" />
        <circle r="2" fill="currentColor" />
      </g>
    </svg>
  )
}
const paths = [
  'M30 69 C33 61 41 67 45 54',
  'M45 54 C50 42 33 44 36 27',
  'M36 27 C43 13 52 32 62 20',
  'M62 20 C78 18 65 32 72 44',
  'M72 44 C78 52 69 64 83 67',
]
function Chart({
  selected,
  cleared,
  select,
}: {
  selected: number
  cleared: number
  select: (i: number) => void
}) {
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  function zoom(z: number) {
    setScale(z)
    if (z === 1) setOffset({ x: 0, y: 0 })
  }
  return (
    <div className="chart">
      <div
        className="paper"
        style={{
          transform: 'translate(' + offset.x + 'px,' + offset.y + 'px) scale(' + scale + ')',
          cursor: scale > 1 ? 'grab' : '',
        }}
        onPointerDown={(e) => {
          if (scale === 1 || (e.target as Element).closest('button')) return
          drag.current = { x: e.clientX - offset.x, y: e.clientY - offset.y }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          const { offsetWidth: w, offsetHeight: h } = e.currentTarget
          const clamp = (v: number, max: number) =>
            Math.max((-max * (scale - 1)) / 2, Math.min((max * (scale - 1)) / 2, v))
          setOffset({ x: clamp(e.clientX - drag.current.x, w), y: clamp(e.clientY - drag.current.y, h) })
        }}
      >
        <div className="mapArt" style={bg('north.jpg')} />
        <svg viewBox="0 0 100 100" className="routes" preserveAspectRatio="none" aria-hidden>
          {paths.map((d, i) => (
            <g key={d}>
              <path d={d} className="under" />
              <path d={d} className={'trail ' + (cleared > i ? 'reached' : '')} />
            </g>
          ))}
        </svg>
        {missions.map((m, i) => {
          const done = i < cleared,
            open = cleared === i,
            current = i === selected
          const Mark = done ? Check : open ? Swords : i === 5 ? Skull : LockKeyhole
          return (
            <button
              key={m.id}
              className={
                'marker ' + (current ? 'chosen ' : '') + (open ? 'unlocked' : done ? 'done' : 'sealed')
              }
              style={{
                left: m.x + '%',
                top: m.y + '%',
                transform: 'translate(-50%,-50%) scale(' + 1 / Math.sqrt(scale) + ')',
              }}
              aria-label={m.name}
              aria-pressed={current}
              onClick={() => select(i)}
            >
              <span className="ring">
                <Mark strokeWidth={1.85} />
              </span>
              <span className="nameplate">{m.short}</span>
            </button>
          )
        })}
      </div>
      <div className="vignette" />
      <div className="mapTitle">
        <div className="label">
          Кампания I<Ornament />
        </div>
        <h1>Северный поход</h1>
        <div className="progress">
          {missions.map((m, i) => (
            <i key={m.id} className={cleared > i ? 'won' : cleared === i ? 'now' : ''} />
          ))}
          <span>{cleared} / 6 глав</span>
        </div>
      </div>
      <Compass />
      <div className="zoom">
        <IconButton title="Приблизить" disabled={scale >= 2} onClick={() => zoom(scale + 0.5)}>
          <Plus />
        </IconButton>
        <IconButton title="Отдалить" disabled={scale <= 1} onClick={() => zoom(scale - 0.5)}>
          <Minus />
        </IconButton>
        <IconButton title="К центру карты" onClick={() => zoom(1)}>
          <Focus />
        </IconButton>
      </div>
    </div>
  )
}
type Open = (p: Panel) => void
export function Campaign({
  save,
  open,
  select,
  start,
}: {
  save: Save
  open: Open
  select: (n: number) => void
  start: (free: boolean) => void
}) {
  const {
      selected: i,
      cleared,
      party: { team, pact },
    } = save,
    m = missions[i]
  const locked = i > cleared,
    RuleIcon = [Wheat, Waves, Trees, Snowflake, Flame, Zap][i]
  return (
    <main className="campaign">
      <Chart select={select} selected={i} cleared={cleared} />
      <aside className="brief frame" key={i}>
        <Scene index={i} />
        <div className="briefContent">
          <div className="chapter label">
            <span />
            Глава {roman[i]}
            <span />
            {i < cleared && <Check size={17} />}
          </div>
          <div className="chapterTitle">
            <IconButton title="Предыдущая глава" onClick={() => select((i + 5) % 6)}>
              <ChevronLeft />
            </IconButton>
            <h2>{m.name}</h2>
            <IconButton title="Следующая глава" onClick={() => select((i + 1) % 6)}>
              <ChevronRight />
            </IconButton>
          </div>
          <p className="story">{m.story}</p>
          <div className="divider">
            <Ornament />
          </div>
          <div className="rule">
            <span className="rune">
              <RuleIcon />
            </span>
            <div>
              <b>{m.rule}</b>
              <p>{m.effect}</p>
            </div>
          </div>
          <button className="leader" onClick={() => open('scout')} title="Разведка • посмотреть волны">
            <Portrait id={m.boss.id} />
            <div>
              <small>{m.boss.label}</small>
              <b>{m.boss.name}</b>
            </div>
            <ChevronRight size={19} />
          </button>
          <div className="divider">
            <Ornament />
          </div>
          <button className="editing" onClick={() => open('squad')}>
            <span className="label">Ваш отряд</span>
            <span>
              <Feather size={15} />
              Изменить
            </span>
          </button>
          <button className="party" onClick={() => open('squad')} aria-label="Состав отряда и контракт">
            {team.map((id) => (
              <Portrait key={id} id={id} />
            ))}
            <i />
            <span>
              <Portrait id={pact} />
              <Crown size={17} />
            </span>
          </button>
          {locked && <small className="locked">Для похода пройдите главу {roman[i - 1]}</small>}
          <button className="primary" onClick={() => start(locked)}>
            <Swords size={23} />
            {locked ? 'Вольный бой' : i < cleared ? 'Повторить бой' : 'Начать бой'}
          </button>
        </div>
      </aside>
    </main>
  )
}
export function Squad({ party, save }: { party: Party; save: (p: Party) => void }) {
  const [draft, setDraft] = useState(party)
  const [slot, setSlot] = useState(0)
  const [view, setView] = useState(party.team[0])
  const [peek, setPeek] = useState(0)
  const magic = slot === 3
  const item = magic ? patron[view] : officer[view]
  function focus(n: number) {
    setSlot(n)
    setView(n === 3 ? draft.pact : draft.team[n])
    setPeek(0)
  }
  function assign() {
    const team = [...draft.team],
      from = team.indexOf(view)
    if (magic) setDraft({ ...draft, pact: view })
    else {
      if (from >= 0) team[from] = team[slot]
      team[slot] = view
      setDraft({ ...draft, team })
    }
  }
  const here = magic ? draft.pact === view : draft.team[slot] === view
  return (
    <div className="prep">
      <div>
        <h3>Позиции и контракт</h3>
        <div className="slots">
          {[...draft.team, draft.pact].map((id, i) => (
            <button key={i} onClick={() => focus(i)} className={slot === i ? 'on' : ''}>
              <Portrait id={id} />
              <span>{laneNames[i] ?? 'Поддержка'}</span>
            </button>
          ))}
        </div>
        <h3>{magic ? 'Поддержка' : 'Герои Отряда'}</h3>
        <div className="roster">
          {(magic ? patrons : officers).map((o) => (
            <button
              key={o.id}
              className={view === o.id ? 'on' : ''}
              onClick={() => {
                setView(o.id)
                setPeek(0)
              }}
            >
              <Portrait id={o.id} />
              <b>{o.name}</b>
              {[...draft.team, draft.pact].includes(o.id) && <Check size={16} />}
            </button>
          ))}
        </div>
        <button className="secondary" disabled={here} onClick={assign}>
          {here
            ? magic
              ? 'Контракт выбран'
              : 'На позиции'
            : magic
              ? 'Выбрать контракт'
              : draft.team.includes(view)
                ? 'Поменять местами'
                : 'Заменить героя'}
        </button>
      </div>
      <div className="bio">
        <h2>
          {item.name} {!magic && <Stats hp={officer[view].hp} armor={officer[view].startingArmor} />}
        </h2>
        <small>{magic ? patron[view].title : officer[view].role}</small>
        {magic ? (
          <>
            <p>
              <b>Благосклонность. </b>
              {patron[view].blessing}
            </p>
            <p>
              <b>Цена. </b>
              {patron[view].price}
            </p>
          </>
        ) : (
          <>
            <p>
              <b>{officer[view].passive.name}. </b>
              {officer[view].passive.description}
            </p>
            <p>
              <b>
                {officer[view].activeAbility.name} (каждые {officer[view].activeAbility.cooldown} х.).{' '}
              </b>
              {officer[view].activeAbility.description}
            </p>
          </>
        )}
        <div className="peek">
          <CardFace id={item.cards[peek].id} />
          <div>
            {item.cards.map((c, j) => (
              <button className={j === peek ? 'active' : ''} onClick={() => setPeek(j)} key={c.id}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>
      <footer>
        <button className="primary" onClick={() => save(draft)}>
          <Check />
          Сохранить состав
        </button>
      </footer>
    </div>
  )
}
export function Deck({ list }: { list: string[] }) {
  return (
    <div className="collection">
      {list.map((id, i) => (
        <div key={i} title={cards[id].effect}>
          <CardFace id={id} />
        </div>
      ))}
    </div>
  )
}
export function Journal({ cleared }: { cleared: number }) {
  return (
    <div className="journal">
      <div style={bg('northern-campaign.jpg')}>
        <BookOpen size={32} />
        <h2>Северный поход</h2>
        <span>Записи Костоправа</span>
      </div>
      {cleared === 0 && (
        <p>
          Нанялись на одну ночь. Так в контракте и написано. На всякий случай я взял с собой вторую
          чернильницу.
        </p>
      )}
      {missions
        .slice(0, cleared)
        .reverse()
        .map((m) => (
          <article key={m.id}>
            <h3>
              <Flag />
              {m.name}
            </h3>
            <p>{m.outro}</p>
          </article>
        ))}
      <p className="label">{cleared === 6 ? 'Поход завершён' : 'Следующая запись после победы'}</p>
    </div>
  )
}
