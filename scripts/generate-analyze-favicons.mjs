import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const app = new URL('../apps/bukae_analyze/', import.meta.url)
const require = createRequire(new URL('package.json', app))
const sharp = createRequire(require.resolve('next/package.json'))('sharp')
// Scale around (24, 24), then shift right 2.2 and up 3 within the 48px canvas.
// Keep the shared brand originals unchanged for in-page logos and social images.
const positionForFavicon = (svg) => Buffer.from(svg.replace(
  '<path ', '<path transform="matrix(0.86 0 0 0.86 5.56 0.36)" ',
))
const source = positionForFavicon(await readFile(new URL('public/bukae_favicon_dark.svg', app), 'utf8'))
const lightSource = positionForFavicon(await readFile(new URL('public/bukae_favicon_light.svg', app), 'utf8'))
const sizes = [16, 32, 48, 96, 256]
const images = await Promise.all(sizes.map((size) =>
  sharp(source, { density: 384 }).resize(size, size).png().toBuffer(),
))

// ICO directory entries point to PNG frames, all rendered from the same SVG.
const directory = Buffer.alloc(6 + sizes.length * 16)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(sizes.length, 4)
let offset = directory.length
for (const [index, size] of sizes.entries()) {
  const entry = 6 + index * 16
  directory[entry] = size === 256 ? 0 : size
  directory[entry + 1] = size === 256 ? 0 : size
  directory.writeUInt16LE(1, entry + 4)
  directory.writeUInt16LE(32, entry + 6)
  directory.writeUInt32LE(images[index].length, entry + 8)
  directory.writeUInt32LE(offset, entry + 12)
  offset += images[index].length
}

await writeFile(new URL('public/favicon.svg', app), source)
await writeFile(new URL('public/favicon-light.svg', app), lightSource)
await writeFile(new URL('public/favicon.png', app), images[sizes.indexOf(96)])
await writeFile(new URL('public/favicon-light.png', app),
  await sharp(lightSource, { density: 384 }).resize(96, 96).png().toBuffer())
await writeFile(new URL('public/favicon.ico', app), Buffer.concat([directory, ...images]))
