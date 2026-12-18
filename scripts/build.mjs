import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

const read = file => readFile(file, 'utf8')
const packages=['three','peerjs','peerjs-js-binarypack','@msgpack/msgpack','eventemitter3','sdp','webrtc-adapter']
const licenses=Promise.all(packages.map(async name=>{
  const file=name==='webrtc-adapter'?'LICENSE.md':'LICENSE'
  return name+'\n'+await read('node_modules/'+name+'/'+file)
}))
const [layout, style, notices, bundle] = await Promise.all([
  read('src/layout.html'), read('src/style.css'), licenses,
  build({
    entryPoints: ['src/main.js'], bundle: true, write: false, minify: true,
    format: 'iife', target: 'es2021', charset: 'utf8', legalComments: 'inline'
  })
])
const html = layout
  .replace('<!-- styles -->', () => '<style>' + style + '</style>')
  .replace('<!-- game -->', () => '<script>\n/*\n' + notices.join('\n') + '*/\n' + bundle.outputFiles[0].text + '</script>')
await writeFile('index.html', html)
console.log('index.html  ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
