import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

const read = file => readFile(file, 'utf8')
const [layout, style, license, bundle] = await Promise.all([
  read('src/layout.html'), read('src/style.css'), read('node_modules/three/LICENSE'),
  build({
    entryPoints: ['src/main.js'], bundle: true, write: false, minify: true,
    format: 'iife', target: 'es2021', charset: 'utf8', legalComments: 'inline'
  })
])
const html = layout
  .replace('<!-- styles -->', () => '<style>' + style + '</style>')
  .replace('<!-- game -->', () => '<script>\n/* three.js\n' + license + '*/\n' + bundle.outputFiles[0].text + '</script>')
await writeFile('index.html', html)
console.log('index.html  ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
