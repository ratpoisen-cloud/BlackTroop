import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  BookOpenText,
  CircleHelp,
  Layers,
  Map as MapIcon,
  Settings,
  Users,
  Volume2,
  VolumeX,
  Maximize,
} from 'lucide-react'
import '@fontsource/alegreya/cyrillic-400.css'
import '@fontsource/alegreya/cyrillic-500.css'
import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya-sc/cyrillic-500.css'
import '@fontsource/alegreya-sc/latin-500.css'
import '@fontsource/pt-sans/cyrillic-400.css'
import '@fontsource/pt-sans/latin-400.css'
import './style.css'
import { createGame } from './engine/reducer'
import { deck, missions } from './engine/types'
import type { Game } from './engine/types'
import { Campaign, Deck, Journal, Squad } from './ui/Campaign'
import { Crest, Dialog, Help, IconButton, Scout } from './ui/common'
import type { Panel, Save } from './ui/common'
import { Battle } from './ui/Battle'

const key = 'black-company.north.v2'
const initial: Save = {
  party: { team: ['captain', 'raven', 'croaker'], pact: 'the-lady' },
  cleared: 0,
  selected: 0,
  supply: 0,
}
function restore(): Save {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? initial
  } catch {
    return initial
  }
}
let audio: AudioContext | undefined
function sound(low = false) {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  const a = audio,
    start = a.currentTime
  for (const tone of low ? [80, 122, 239] : [294, 435]) {
    const osc = a.createOscillator(),
      g = a.createGain()
    osc.type = low ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(tone, start)
    osc.frequency.exponentialRampToValueAtTime(tone * 0.72, start + 0.14)
    g.gain.setValueAtTime(0.04, start)
    g.gain.exponentialRampToValueAtTime(0.0001, start + (low ? 0.7 : 0.17))
    osc.connect(g).connect(a.destination)
    osc.start()
    osc.stop(start + 0.8)
  }
}
function App() {
  const [save, set] = useState<Save>(restore)
  const [panel, open] = useState<Panel>('')
  const [storage, setStorage] = useState(true)
  const { battle, party, selected, cleared, free } = save
  const close = () => open('')
  function patch(changes: Partial<Save>) {
    set((prev) => ({ ...prev, ...changes }))
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(save))
    } catch {
      setStorage(false)
    }
  }, [save])
  function start(practice = false) {
    patch({
      battle: createGame(selected, party.team, party.pact, practice ? 0 : save.supply),
      free: practice,
    })
    close()
  }
  function update(b: Game) {
    if (b.status === 'won' && !free && selected === cleared)
      patch({ battle: b, cleared: cleared + 1, supply: Math.min(6, b.supply) })
    else patch({ battle: b })
  }
  const titles = {
    squad: 'Отряд и поддержка',
    deck: 'Колода · 20 карт',
    log: 'Анналы Отряда',
    help: 'Правила похода',
    scout: 'Разведка • ' + missions[selected].name,
    menu: 'Настройки',
    reset: 'Начать новый поход?',
    retreat: 'Отступить?',
    '': '',
  }
  const settings = (
    <div className="settings">
      <IconButton className="icon" title="Правила" onClick={() => open('help')}>
        <CircleHelp />
      </IconButton>
      <IconButton
        className="icon"
        title={save.muted ? 'Включить звук' : 'Выключить звук'}
        onClick={() => patch({ muted: !save.muted })}
      >
        {save.muted ? <VolumeX /> : <Volume2 />}
      </IconButton>
      <IconButton className="icon" title="Настройки" onClick={() => open('menu')}>
        <Settings />
      </IconButton>
    </div>
  )
  return (
    <div
      onClickCapture={(e) => {
        const b = (e.target as Element).closest('button')
        if (b && !save.muted) sound(b.classList.contains('primary'))
      }}
    >
      {!storage && (
        <div role="alert">Локальное сохранение недоступно. Прогресс сохранится только до закрытия окна.</div>
      )}
      {battle ? (
        <Battle
          key={selected}
          s={battle}
          free={!!free}
          update={update}
          tools={settings}
          open={open}
          retry={() => start(free)}
          leave={(next = false) =>
            patch({ battle: undefined, selected: next ? Math.min(selected + 1, 5) : selected })
          }
        />
      ) : (
        <>
          <header className="topbar">
            <div className="brand">
              <Crest />
              Чёрный Отряд
            </div>
            <nav>
              <button className="current" onClick={() => patch({ selected: Math.min(cleared, 5) })}>
                <MapIcon />
                Карта похода
              </button>
              <button onClick={() => open('squad')}>
                <Users />
                Отряд
              </button>
              <button onClick={() => open('deck')}>
                <Layers />
                Колода
              </button>
              <button onClick={() => open('log')}>
                <BookOpenText />
                Анналы
              </button>
            </nav>
            {settings}
          </header>
          <Campaign save={save} open={open} select={(selected) => patch({ selected })} start={start} />
        </>
      )}
      {panel && (
        <Dialog key={panel} title={titles[panel]} close={close} wide={panel === 'squad' || panel === 'deck'}>
          {panel === 'squad' && (
            <Squad
              party={party}
              save={(party) => {
                patch({ party })
                close()
              }}
            />
          )}
          {panel === 'deck' && <Deck list={deck(party.team, party.pact)} />}
          {panel === 'log' && <Journal cleared={cleared} />}
          {panel === 'scout' && <Scout index={selected} />}
          {panel === 'help' && <Help />}
          {panel === 'menu' && (
            <div className="menu">
              <p>
                Выполнено глав — {cleared} из 6. В обозе припасов — {save.supply}.
              </p>
              <small>
                Игра сохраняется в этом браузере после каждого действия. Вольные и повторные бои не меняют ход
                кампании.
              </small>
              <button
                className="secondary"
                onClick={() => {
                  patch({ muted: !save.muted })
                }}
              >
                {save.muted ? <VolumeX /> : <Volume2 />}Звук {save.muted ? 'выключен' : 'включён'}
              </button>
              {document.fullscreenEnabled && (
                <button
                  className="secondary"
                  onClick={() => {
                    if (document.fullscreenElement) document.exitFullscreen()
                    else document.documentElement.requestFullscreen()
                    close()
                  }}
                >
                  <Maximize />
                  Полный экран
                </button>
              )}
              <button className="secondary" onClick={() => open('help')}>
                <BookOpen />
                Правила
              </button>
              <button className="secondary" onClick={() => open('reset')}>
                Новый поход
              </button>
            </div>
          )}
          {(panel === 'reset' || panel === 'retreat') && (
            <div className="menu">
              <p>
                {panel === 'reset'
                  ? 'Все записи и прогресс этого похода будут сброшены.'
                  : 'Текущий бой будет потерян. Пройденные главы и припасы до боя сохранятся.'}
              </p>
              <button className="secondary" onClick={close}>
                Отмена
              </button>
              <button
                className="primary"
                onClick={() => {
                  if (panel === 'reset') set({ ...initial, muted: save.muted })
                  else patch({ battle: undefined })
                  close()
                }}
              >
                {panel === 'reset' ? 'Начать заново' : 'Отступить'}
              </button>
            </div>
          )}
        </Dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
  })
}
