import { build as viteBuild } from 'vite'
import { build as esbuild } from 'esbuild'
import sharp from 'sharp'
import { readFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const OUT = resolve('extension-dist')

// 1. 拡張ページ(popup.html, app.html)をESMビルド
await viteBuild({ configFile: resolve('vite.config.ext.js') })

// 2. content.js を IIFE 単体バンドル(content scriptはESM不可)
await esbuild({
  entryPoints: [resolve('extension/content.js')],
  bundle: true,
  format: 'iife',
  outfile: resolve(OUT, 'content.js'),
  target: ['chrome100', 'firefox109'],
  legalComments: 'none',
})

// 3. アイコン生成(SVG -> PNG)
mkdirSync(resolve(OUT, 'icons'), { recursive: true })
const svg = readFileSync(resolve('extension/icons/icon.svg'))
for (const size of [16, 48, 128]) {
  await sharp(svg).resize(size, size).png().toFile(resolve(OUT, `icons/icon-${size}.png`))
}

// 4. manifest をコピー
copyFileSync(resolve('extension/manifest.json'), resolve(OUT, 'manifest.json'))

// 5. xpi(zip)を作成
const manifest = JSON.parse(readFileSync(resolve('extension/manifest.json'), 'utf8'))
mkdirSync(resolve('dist'), { recursive: true })
const xpi = resolve('dist', `note-reading-log-${manifest.version}.xpi`)
if (existsSync(xpi)) rmSync(xpi)
execFileSync('zip', ['-r', '-X', '-FS', xpi, '.'], { cwd: OUT, stdio: 'inherit' })

console.log('build:ext done ->', OUT, 'and', xpi)
