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
  const opponents = ['Вожак синих', 'Болотный змей', 'Загребущий', 'Страж кургана', 'Твердец', 'Хромой']
  const figures = ['Синдик Берилла', 'Лорд Джалена', null, 'Властелин', null, null]
  for (const [i, name] of opponents.entries()) {
    await page.locator('.marker').nth(i).click()
    assert.equal(await page.locator('.leader b').textContent(), name)
    await click('.leader')
    assert.equal(await page.locator('.scout .lore').locator('..').locator('b').textContent(), name)
    const names = [name, figures[i]].filter(Boolean)
    assert.deepEqual(await page.locator('.cast b').allTextContents(), names)
    for (const who of names) {
      await click('.cast [aria-label="' + who + '"]')
      const image = page.locator('.scoutPortraits figure img')
      assert.equal(await image.getAttribute('alt'), who)
      assert.deepEqual(await image.evaluate(async img => {
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }), [480, 480])
      if (who === name) {
        const matches = await page.evaluate(() =>
          document.querySelector('.leader img').src === document.querySelector('.scoutPortraits figure img').src,
        )
        assert.ok(matches)
      }
      await click('[aria-label="Свернуть портрет"]')
    }
    await click('[title="Закрыть"]')
  }
  await page.locator('.marker').first().click()
  await click('.editing')
  await click('.roster button:nth-child(8)')
  assert.equal(await page.locator('.peek .cardOwner').textContent(), 'Душечка')
  await click('.roster button:nth-child(4)')
  await click('.prep .secondary')
  await click('.slots button:last-child')
  await click('.roster button:nth-child(4)')
  assert.equal(await page.locator('.peek .cardOwner').textContent(), 'Меняющий Облик')
  await click('.roster button:nth-child(5)')
  assert.equal(await page.locator('.peek .cardOwner').textContent(), 'Висельник')
  await click('.roster button:nth-child(6)')
  assert.match(await page.locator('.bio > small').textContent(), /Колдун Чёрного Отряда/)
  await click('.roster button:nth-child(2)')
  await click('.prep .secondary')
  await click('.prep .primary')
  await page.reload()
  await click('nav button:nth-child(3)')
  assert.equal(await page.locator('.cardFace').count(), 20)
  assert.equal(await page.locator('.collection .cardOwner').count(), 14)
  assert.equal(await page.locator('.collection .cardOwner').last().textContent(), 'Душелов')
  assert.deepEqual((await get()).party, { team: ['elmo', 'raven', 'croaker'], pact: 'soulcatcher' })
  await click('[title="Закрыть"]')
  await click('[aria-label="Курганье"]')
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
    let bossSeen = false
    for (const a of trace) {
      try {
        if (!bossSeen && await page.locator('.foe.boss').count()) {
          const boss = page.locator('.foe.boss')
          assert.equal(await boss.locator('.enemyData b').textContent(), opponents[i])
          assert.ok(await boss.locator('.sprite img').evaluate((img) => img.decode().then(() => img.naturalWidth)))
          bossSeen = true
        }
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
    assert.ok(bossSeen)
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
