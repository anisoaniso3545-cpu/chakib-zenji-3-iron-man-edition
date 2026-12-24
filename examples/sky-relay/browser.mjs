import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

import { course } from './course.js'

async function playCourse(out) {
  const { gates, speed, radius } = course
  const flightMs = 1000 * gates.at(-1)[2] / speed
  const expected = gates.filter(([x, y]) => Math.hypot(x, y) <= radius).length
  mkdirSync(out, { recursive: true })
  const executablePath = [process.env.STEEL_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => p && existsSync(p))
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--enable-webgl'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, offline: true })
    const errors = []
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
    const state = name => page.waitForFunction(value => document.body.dataset.state === value, name, { timeout: 30000 + 3 * flightMs })
    const capture = name => page.screenshot({path:join(out, name + '.jpg'), quality:94})
    const count = async id => Number(await page.locator('#' + id).textContent())
    try {
      await page.goto(pathToFileURL(resolve('dist/index.html')).href)
      await state('ready')
      await capture('sky-relay')
      await page.locator('#launch').click()
      await state('flying')
      await page.waitForFunction(() => Number(document.querySelector('#passed').textContent) >= 1,
        null, {timeout: 30000 + 3 * flightMs})
      await capture('sky-flight')
      await state('finished')
      assert.equal(await count('passed'), await count('total'))
      assert.equal(await count('total'), gates.length)
      assert.equal(await count('score'), expected, 'Score a straight run using the current gate positions')
      console.log('Straight flight:', expected, '/', gates.length)
      await capture('sky-finish')
      await page.keyboard.press('Space')
      await state('flying')

      await page.keyboard.down('ArrowLeft')
      await page.waitForFunction(() => Number(document.body.dataset.x) < -1)
      await page.keyboard.up('ArrowLeft')
      await page.keyboard.press('r')
      await state('ready')
      assert.equal(await count('passed'), 0)
      assert.equal(await count('score'), 0)
      await page.setViewportSize({width:390,height:844})
      await capture('sky-portrait')
      await page.locator('#launch').click()
      await page.mouse.move(165, 450)
      await page.mouse.down()
      await page.mouse.move(235, 380)
      await page.waitForFunction(() => +document.body.dataset.x > 0 && +document.body.dataset.y > 0)
      await page.mouse.up()
      assert.deepEqual(errors, [])
    } catch (error) {
      console.error(errors)
      throw error
    }
    console.log('Passed offline flight, gates, finish, keyboard, reset and portrait drag.')
  } finally {
    await browser.close()
  }
}

await playCourse(resolve(process.env.AEGIS_TEST_OUT ?? 'artifacts', 'starter'))
