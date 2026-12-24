import { chromium } from 'playwright-core'
import { newGamePage } from './game-page.mjs'
import { existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  headless: true,
  executablePath: [process.env.STEEL_BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => p && existsSync(p)),
  args: ['--enable-webgl']
})
try {
  const page = await newGamePage(browser)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  for (const file of ['AEGIS.html','Motion Lab.html']) {
    await page.goto(pathToFileURL('dist/' + file).href)
    if (file === 'AEGIS.html') {
      await page.waitForSelector('body[data-mode=home] #start:enabled')
      await page.click('#help')
      await page.click('#manualTab3')
    }
    for (const href of ['https://github.com/Mnilax/aegis','https://x.com/mnilax']) {
      const link = page.locator('a[href="' + href + '"]')
      await link.scrollIntoViewIfNeeded()
      await link.click({trial:true})
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
