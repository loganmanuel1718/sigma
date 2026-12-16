import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'
import { createHash } from 'node:crypto'

// A single HTML file can run under file:// without module or font requests.
const { output } = await build({
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    rollupOptions: { input: 'src/main.tsx', output: { inlineDynamicImports: true } },
  },
})
const script = output.find((asset) => asset.type === 'chunk' && asset.isEntry).code
const css = output.find((asset) => asset.fileName.endsWith('.css')).source
const logo = 'data:image/svg+xml;base64,' + (await readFile('public/sigma.svg')).toString('base64')
const notices = await Promise.all(
  ['react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/inter'].map(
    async (pkg) => pkg + '\n' + (await readFile('node_modules/' + pkg + '/LICENSE', 'utf8')),
  ),
)
const html = (await readFile('index.html', 'utf8'))
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replaceAll('./sigma.svg', logo)
  .replace('href="/sigma.svg"', 'href="' + logo + '"')
const source = html.match(/<script type="module">([\s\S]*)<\/script>/)[1]
const hash = createHash('sha256').update(source).digest('base64')
const policy = [
  "default-src 'none'",
  "script-src 'sha256-" + hash + "'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'connect-src data: blob:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')
const portable = html.replace(
  '<head>',
  '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">',
)
await mkdir('dist', { recursive: true })
await writeFile(
  'dist/Sigma.html',
  portable +
    '\n<!--\n' +
    (await readFile('LICENSE', 'utf8')) +
    notices.join('\n\n').replaceAll('--', '- -') +
    '\n-->',
)
await writeFile('dist/THIRD-PARTY-NOTICES.txt', notices.join('\n\n'))
console.log('Created dist/Sigma.html')
