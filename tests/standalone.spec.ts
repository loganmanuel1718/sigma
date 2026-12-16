import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'

test('portable build edits and exports a poster offline', async ({ page, context }) => {
  const file = pathToFileURL('dist/Sigma.html')
  test.skip(!existsSync(file), 'Build the portable file with npm run build first.')
  await context.setOffline(true)
  page.on('pageerror', (err) => {
    throw err
  })
  const requests: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url())
  })
  await page.goto(file.href)
  await expect(page.locator('.selection')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.brand img')).toHaveJSProperty('complete', true)
  await page.getByLabel('Width', { exact: true }).fill('600')
  await page.keyboard.press('Enter')
  await page.reload()
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue('600')
  await page.keyboard.press('Control+Shift+e')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export 01 — Orbit' }).click()
  const png = await readFile(await (await download).path())
  expect(png.readUInt32BE(16)).toBe(600)
  expect([...new Set(requests)]).toEqual([file.href])
})
