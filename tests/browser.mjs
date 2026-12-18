import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const root = process.env.GAME_URL || pathToFileURL('./dist/index.html').href
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
const { createGame } = await server.ssrLoadModule('/src/engine/reducer.ts')
const { run } = await server.ssrLoadModule('/tests/strategy.ts')
await server.close()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(2500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const click = (selector) => page.locator(selector).click()
  const get = () => page.evaluate(() => JSON.parse(localStorage.getItem('black-company.north.v2')))
  await page.goto(root)
  await click('[title="Выключить звук"]')
  await click('.editing')
  await click('.roster button:nth-child(4)')
  await click('.prep .secondary')
  await click('.slots button:last-child')
  await click('.roster button:nth-child(2)')
  await click('.prep .secondary')
  await click('.prep .primary')
  await page.reload()
  await click('nav button:nth-child(3)')
  assert.equal(await page.locator('.cardFace').count(), 20)
  assert.deepEqual((await get()).party, { team: ['elmo', 'raven', 'croaker'], pact: 'soulcatcher' })
  await click('[title="Закрыть"]')
  await click('[aria-label="Шепчущие Курганы"]')
  await click('.brief .primary')
  await click('[title="Манёвр • Эльмо"]')
  await click('[data-dest="2"]')
  await page.reload()
  await page.waitForSelector('.battle')
  assert.equal((await get()).battle.team[0].lane, 2)
  await click('[title="Отступить"]')
  await click('.menu .primary')
  assert.equal((await get()).cleared, 0)
  await click('[title="Настройки"]')
  await page.getByText('Новый поход', { exact: true }).click()
  await click('.menu .primary')
  const choose = async (id) => {
    if (!id || id === 'auto') return
    if (id.startsWith('e')) return click('[data-uid="' + id + '"].target')
    if (Number.isInteger(+id)) return click('[data-dest="' + id + '"],[data-lane="' + id + '"] .fort.target')
    await click('[data-ally="' + id + '"]')
  }
  let total = 0,
    supply = 0
  for (let i = 0; i < 6; i++) {
    const { s, trace } = run(createGame(i, ['captain', 'raven', 'croaker'], 'the-lady', supply))
    assert.equal(s.status, 'won')
    supply = Math.min(6, s.supply)
    await click('.brief .primary')
    for (const a of trace) {
      try {
        if (a.kind === 'end') await click('.turn .primary')
        if (a.kind === 'annals') await click('.resources button.ready')
        if (a.kind === 'build') {
          await click('[data-lane="' + a.lane + '"] .fort')
          await click('[data-build="' + a.id + '"]')
        }
        if (a.kind === 'play') await click('[data-index="' + a.index + '"]')
        if (a.kind === 'strike' || a.kind === 'skill') await click('[data-' + a.kind + '="' + a.id + '"]')
        await choose(a.target)
        await choose(a.second)
        total++
      } catch (e) {
        console.error('Action', i, a, total, errors)
        await page.screenshot({ path: 'tests/failure.png' })
        throw e
      }
    }
    await page.waitForSelector('.result')
    const save = await get()
    assert.equal(save.cleared, i + 1)
    assert.equal(save.battle.status, 'won')
    assert.equal(save.battle.round, s.round)
    console.log('Chapter', i + 1, s.round, 'turns', trace.length, 'actions')
    await click('.result .primary')
  }
  await page.reload()
  await click('nav button:last-child')
  assert.equal(await page.locator('.journal article').count(), 6)
  assert.deepEqual(errors, [])
  console.log(total, 'UI actions. Campaign completed and saved without browser errors.')
} finally {
  await browser.close()
}
