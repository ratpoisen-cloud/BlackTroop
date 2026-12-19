/// <reference types="vite/client" />

// Vite serves the original files during development. The offline build embeds
// the same imports as data URLs, including images referenced from the JSON.
const atlas = import.meta.glob<string>(
  [
    '../../assets/**/*.{jpg,png}',
    '!../../assets/officers/*.png',
    '!../../assets/characters/{beryl-lord,vanguard-general,siege-marshal,limper-avatar}.jpg',
    '!../../assets/characters/{the-lady,shifter,soulcatcher,silent-man,limper-avatar,hanged-man}-field.png',
  ],
  { eager: true, import: 'default' },
)
export const art = (path: string) => atlas['../../' + path] ?? path
