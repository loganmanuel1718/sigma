// Package the public source even from a first, uncommitted checkout. Never add the
// working tree as a whole, its git history, local tool configuration or build outputs.
import { execFileSync } from 'node:child_process'
import { lstat, mkdtemp, copyFile, mkdir, readdir, readFile, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const base = 'Sigma-' + version
const stage = await mkdtemp(resolve(tmpdir(), 'sigma-source-'))
const root = resolve(stage, base)
const files = [
  '.gitignore',
  '.prettierrc.json',
  'LICENSE',
  'README.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'index.html',
  'package.json',
  'package-lock.json',
  'playwright.config.ts',
  'tsconfig.json',
  'vite.config.ts',
]
for (const folder of ['.github', 'src', 'tests', 'macOS', 'scripts', 'public', 'docs']) {
  for (const name of await readdir(folder, { recursive: true })) {
    const path = folder + '/' + name
    const info = await lstat(path)
    if (info.isDirectory()) continue
    if (name === '.DS_Store') continue
    if (!info.isFile() || !/\.(tsx?|mjs|json|png|plist|svg|css|swift|sh|md|ya?ml)$/i.test(name))
      throw Error('Review unexpected source file ' + path)
    files.push(path)
  }
}
for (const file of files.sort()) {
  const out = resolve(root, file)
  if (!(await lstat(file)).isFile()) throw Error('Expected regular file: ' + file)
  await mkdir(dirname(out), { recursive: true })
  await copyFile(file, out)
}
const zip = base + '-source.zip'
execFileSync('zip', ['-qX', zip, '-@'], {
  cwd: stage,
  input: files.map((f) => base + '/' + f).join('\n') + '\n',
})
await rename(resolve(stage, zip), resolve('release', zip))
