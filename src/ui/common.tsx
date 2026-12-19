import { art } from './art'
import { useEffect, useRef, useState } from 'react'
import { summary } from './summaries'
import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { X, Shield, Swords, Heart, Star, Crown, Flame, ZoomIn, ZoomOut } from 'lucide-react'
import { cards, enemy, missions, officer, patron } from '../engine/types'
import type { Game } from '../engine/types'

export type Party = { team: string[]; pact: string }
export type Save = {
  party: Party
  cleared: number
  selected: number
  supply: number
  battle?: Game
  free?: boolean
  muted?: boolean
}
export type Panel = '' | 'squad' | 'deck' | 'log' | 'help' | 'scout' | 'menu' | 'reset' | 'retreat'
export const roman = ['I', 'II', 'III', 'IV', 'V', 'VI']
export const bg = (src: string) => ({ backgroundImage: 'url("' + art('assets/' + src) + '")' })
export function Scene({ index }: { index: number }) {
  return (
    <div
      className="scene"
      style={{
        ...bg('chapters.jpg'),
        backgroundPosition:
          (index % 2 ? '99.7%' : '0.3%') + ' ' + [0.2, 50, 99.8][Math.floor(index / 2)] + '%',
      }}
    />
  )
}
export function Crest() {
  return (
    <svg viewBox="0 0 64 84" className="crest" aria-hidden>
      <defs>
        <linearGradient id="flag">
          <stop stopColor="#461518" />
          <stop offset=".22" stopColor="#942a20" />
          <stop offset=".75" stopColor="#681a16" />
          <stop offset="1" stopColor="#320d09" />
        </linearGradient>
      </defs>
      <path d="M3 0H61V77L53 73 54 78 33 70 11 81 12 76 3 82Z" fill="url(#flag)" stroke="#210f0d" />
      <path d="M7 0V75L33 64 57 73V0M10 0V70L33 61 54 69V0" fill="none" stroke="#ce9951" strokeWidth=".8" />
      <g fill="#dfbd81">
        <path d="M19 29Q14 22 19 15Q18 20 23 22Q19 15 27 7Q24 16 29 16Q35 10 33 4Q42 12 37 19Q45 16 45 10Q49 15 45 23L50 19 46 30Q32 19 19 29" />
        <path
          fillRule="evenodd"
          d="M18 34C18 19 46 19 46 34L44 40 45 44 40 46 39 52 36 54 36 48 34 49V55H31V49L29 48V54L25 52 24 46 19 44 20 39ZM21 34Q21 45 30 38ZM43 34Q43 45 34 38ZM32 40L29 46 32 45 35 46Z"
        />
      </g>
    </svg>
  )
}
export function Ornament() {
  return (
    <span className="ornament" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  )
}
export function IconButton({ title, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={title} title={title} {...rest}>
      {children}
    </button>
  )
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'frame modal ' + (wide ? 'wide' : '')}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <IconButton className="icon" title="Закрыть" onClick={close}>
            <X />
          </IconButton>
        </header>
        <div className="scroll">{children}</div>
      </section>
    </dialog>
  )
}
export function Portrait({ id }: { id: string }) {
  const data = officer[id] ?? patron[id] ?? enemy[id]
  return <img className="portrait" alt={data.name} title={data.name} src={art(data.portrait)} draggable={false} />
}
export function Stats({ hp, armor }: { hp: number; armor: number }) {
  return (
    <span className="stats">
      <Heart size={14} fill="currentColor" />
      {hp}
      <Shield size={14} fill="currentColor" />
      {armor}
    </span>
  )
}
export const kind: Record<string, string> = {
  tactic: 'Приказ',
  gear: 'Снаряжение',
  sorcery: 'Чары',
  structure: 'Постройка',
  burden: 'Помеха',
}
const artwork: Record<string, number> = {
  base_formation_strike: 0,
  base_raise_shields: 1,
  base_redeploy: 2,
  cap_command_word: 4,
  cap_hold_the_line: 1,
  cap_coordinated_strike: 0,
  cap_black_standard: 3,
  lt_shield_wall: 1,
  lt_shield_bash: 0,
  lt_fortify_post: 3,
  lt_unyielding: 10,
  cr_poultice: 5,
  cr_triage: 5,
  cr_annals_entry: 4,
  cr_surgical_cut: 6,
  el_gritty_slash: 10,
  el_veteran_discipline: 3,
  el_armor_breaker: 0,
  el_last_stand: 1,
  oe_spear_of_bone: 8,
  oe_fog_decoy: 11,
  oe_ash_storm: 7,
  oe_wizard_tower: 8,
  gb_toad_venom: 9,
  gb_hex_bones: 8,
  gb_corrosive_cloud: 9,
  gb_dirty_trick: 7,
  rv_throwing_knives: 6,
  rv_execute: 10,
  rv_shadow_step: 2,
  rv_bleeding_edge: 9,
  dr_null_aura: 11,
  dr_clear_mind: 4,
  dr_white_rose_oath: 3,
  dr_sapper_support: 7,
  pat_lady_decree: 4,
  pat_lady_black_fire: 10,
  pat_sc_borrowed_voices: 8,
  pat_sc_double_cross: 6,
  pat_lm_cinder_wave: 7,
  pat_lm_undying_spite: 10,
  pat_sh_skin_shift: 11,
  pat_sh_feral_ambush: 2,
  pat_hm_noose: 8,
  pat_hm_gallows_toll: 6,
  pat_sm_word_of_silence: 8,
  pat_sm_quiet_ward: 11,
}
export function CardFace({ id, price, random }: { id: string; price?: number; random?: boolean }) {
  const c = cards[id],
    i = artwork[id] ?? 7,
    owner = officer[c.owner] ?? patron[c.owner]
  return (
    <div className={'cardFace ' + c.type}>
      <div className="art">
        <div
          style={{
            ...bg('cards/orders.jpg'),
            backgroundPosition: 0.55 + (i % 4) * 32.97 + '% ' + (0.65 + Math.floor(i / 4) * 49.35) + '%',
          }}
        />
      </div>
      <span
        className={
          'cost ' +
          (price !== undefined && price < c.cost
            ? 'cheap'
            : price !== undefined && price > c.cost
              ? 'high'
              : '')
        }
      >
        {price ?? c.cost}
      </span>
      <span className="cardtype">{random ? 'Случайная цель' : kind[c.type]}</span>
      <b>{c.name}</b>
      <span className="effect">{c.effect}</span>
      <span className="briefEffect">{summary[id] ?? 'Сыграйте, чтобы сжечь.'}</span>
      {owner && (
        <>
          <img className="author" src={art(owner.portrait)} alt={owner.name} title={owner.name} />
          <small className="cardOwner">{owner.name}</small>
        </>
      )}
    </div>
  )
}
function ScoutPortraits({ index }: { index: number }) {
  const { boss, figure } = missions[index]
  const [selected, select] = useState<number | null>(null)
  const cast = [{ ...boss, portrait: enemy[boss.id].portrait }, ...(figure ? [figure] : [])]
  const active = selected === null ? undefined : cast[selected]
  return (
    <div className="scoutPortraits">
      <div className="cast">
        {cast.map(({ name, label, portrait }, i) => (
          <button
            key={portrait}
            aria-expanded={selected === i}
            aria-label={name}
            onClick={() => select(selected === i ? null : i)}
          >
            <img className="portrait" src={art(portrait)} alt={name} />
            <span>
              <small>{label}</small>
              <b>{name}</b>
            </span>
            {selected === i ? <ZoomOut /> : <ZoomIn />}
          </button>
        ))}
      </div>
      {active && (
        <figure>
          <button aria-label="Свернуть портрет" onClick={() => select(null)}>
            <img className="portrait" src={art(active.portrait)} alt={active.name} />
          </button>
          <figcaption>{active.lore}</figcaption>
        </figure>
      )}
    </div>
  )
}
export function Scout({ index }: { index: number }) {
  const m = missions[index]
  return (
    <>
      <ScoutPortraits key={m.id} index={index} />
      <p className="notice">
        <Flame /> {m.rule} • {m.effect}
      </p>
      {m.waves.map((w, i) => (
        <div className="scout" key={i}>
          <h3>{i === 3 ? 'Последняя волна' : 'Волна ' + roman[i]}</h3>
          {w.flatMap((row, l) =>
            row
              ? row.split(' ').map((id) => {
                  const e = enemy[id]
                  return (
                    <article key={l + id}>
                      <Portrait id={id} />
                      <div>
                        <b>{e.name}</b> <Stats hp={e.hp} armor={e.armor} />
                        {e.lore && <p className="lore">{e.lore}</p>}
                        <p>
                          {['Верхняя линия', 'Центр', 'Нижняя линия'][l]} ·{' '}
                          {e.row === 'back' ? 'Тыл' : 'Авангард'}
                        </p>
                        <small>
                          {e.passive} {e.intents.map((a) => a.note).join(' • ')}
                        </small>
                      </div>
                    </article>
                  )
                })
              : [],
          )}
        </div>
      ))}
    </>
  )
}
export function Help() {
  return (
    <div className="help">
      <h3>
        <Swords /> Как выиграть
      </h3>
      <p>
        Разбейте четыре волны противников. Берегите лагерь (40 ОЗ) и хотя бы одного героя. Раненые
        вернутся в следующей главе. Можно увезти до 6 припасов.
      </p>
      <h3>
        <Star /> Ваш ход
      </h3>
      <p>
        В начале хода вы получаете 3 приказа и 5 карт. Цена указана в левом углу. Нажмите на карту, затем на
        подсвеченную цель. Карты без цели срабатывают сразу. Esc отменяет выбор. Серые карты недоступны. Числа
        на картах указаны до бонусов.
      </p>
      <p>
        У каждого офицера есть бесплатный навык с перезарядкой. Кнопка меча даёт одну атаку на 5 за приказ.
        Стрелки меняют позиции за приказ. Прикрытый тыл доступен только для дальних атак. Удар строя требует
        офицера на линии.
      </p>
      <p>
        Укрепления строятся на крайних линиях. Выберите пустую площадку, затем постройку. Нажмите на башню для
        улучшения. После вашей фазы стреляют башни, срабатывают яд, горение и кровотечение, затем враги
        исполняют намерения. Временная броня и рука сбрасываются. После зачистки завершите ход для следующей
        волны.
      </p>
      <h3>
        <Crown /> Контракт и ресурсы
      </h3>
      <p>
        В колоде 6 общих карт, по 4 карты трёх героев и 2 карты поддержки. Выбирайте между Госпожой,
        четырьмя Взятыми и Молчуном, колдуном Отряда. У каждого контракта есть цена.
        Карты выбывшего героя недоступны до конца боя.
      </p>
      <p>
        Мораль от 8 усиливает атаки на 25%, при 2 и ниже в сброс попадает «Паника». Падение офицера отнимает 2
        морали, каждые 5 ОЗ урона лагерю за удар — ещё 1. За каждого врага вы получите припас и запись в
        Анналы, за элиту — две записи. Потратьте 5 записей на 2 карты и 4 брони лагеря.
      </p>
      <p>
        Слабость снижает урон на 25%, уязвимость повышает получаемый урон на 25%. Яд, горение и кровотечение
        пробивают броню и теряют по заряду за ход.
      </p>
    </div>
  )
}
