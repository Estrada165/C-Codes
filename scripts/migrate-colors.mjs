#!/usr/bin/env node
// StreamPanel v2 · Migración de colores hardcodeados a variables de marca.
// Uso (desde la raíz del repo):
//   node scripts/migrate-colors.mjs --dry   → solo muestra qué cambiaría
//   node scripts/migrate-colors.mjs         → aplica los cambios
//
// Qué hace (solo en archivos .jsx de frontend/src):
//   'Inter, sans-serif' / 'Outfit, sans-serif'  → 'inherit'
//   rgba(124,58,237,X) / rgba(147,51,234,X)      → color-mix(in srgb, var(--brand) X%, transparent)
// No toca atributos SVG (fill="..." / stroke="...").

import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const DRY  = process.argv.includes('--dry')
const ROOT = join(process.cwd(), 'frontend', 'src')

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.jsx')) out.push(p)
  }
  return out
}

const FONT_RE = /(['"])(?:Inter|Outfit),\s*sans-serif\1/g
const RGBA_RE = /rgba\(\s*(?:124\s*,\s*58\s*,\s*237|147\s*,\s*51\s*,\s*234)\s*,\s*([0-9]*\.?[0-9]+)\s*\)/g
const SVG_ATTR_RE = /\b(?:fill|stroke|stopColor|stop-color)=("[^"]*"|\{[^}]*\})/g

function pct(alpha) {
  const n = Math.round(parseFloat(alpha) * 1000) / 10
  return `${n}%`
}

let totalFiles = 0, totalFont = 0, totalRgba = 0

let files
try { files = walk(ROOT) } catch {
  console.error(`✖ No encuentro ${ROOT}. Ejecuta el script desde la raíz del repo.`)
  process.exit(1)
}

for (const file of files) {
  const src = readFileSync(file, 'utf8')

  // Proteger atributos SVG con placeholders
  const guarded = []
  let text = src.replace(SVG_ATTR_RE, m => { guarded.push(m); return `__SVG_GUARD_${guarded.length - 1}__` })

  let nFont = 0, nRgba = 0
  text = text.replace(FONT_RE, (_m, q) => { nFont++; return `${q}inherit${q}` })
  text = text.replace(RGBA_RE, (_m, a) => { nRgba++; return `color-mix(in srgb, var(--brand) ${pct(a)}, transparent)` })

  text = text.replace(/__SVG_GUARD_(\d+)__/g, (_m, i) => guarded[Number(i)])

  if (nFont || nRgba) {
    totalFiles++; totalFont += nFont; totalRgba += nRgba
    console.log(`${DRY ? '·' : '✔'} ${relative(process.cwd(), file)}  fuentes:${nFont}  violeta:${nRgba}`)
    if (!DRY) writeFileSync(file, text)
  }
}

console.log(`\n${DRY ? 'Simulación' : 'Hecho'}: ${totalFiles} archivos · ${totalFont} fuentes · ${totalRgba} colores violeta`)
if (DRY && totalFiles) console.log('Ejecuta sin --dry para aplicar.')
