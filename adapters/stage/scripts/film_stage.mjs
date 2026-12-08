#!/usr/bin/env node
// Omada Stage Adapter · film wrapper
// Runs the upstream skills/stageshow/scripts/film.mjs (unmodified) with this
// adapter's node_modules and a local Chromium, against the Omada viewer.
//   node scripts/film_stage.mjs <example> [film.mjs flags...]
//   <example>: omada-licenses | upstream:hero-demo   (add --look omada for upstream under the Omada look)
//   env STAGE_URL (default http://127.0.0.1:4410/)
import { existsSync, symlinkSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const adapter = path.resolve(here, '..')
const upstream = path.resolve(adapter, '../../skills/stageshow')
const link = path.join(upstream, 'node_modules')
if (!existsSync(link)) symlinkSync(path.relative(upstream, path.join(adapter, 'node_modules')), link)
else if (!lstatSync(link).isSymbolicLink()) console.warn('skills/stageshow/node_modules is a real folder; leaving it.')

const args = process.argv.slice(2)
const name = args.shift()
if (!name) { console.error('usage: film_stage.mjs <example> [--look omada] [film.mjs flags]'); process.exit(64) }
let look = ''
const li = args.indexOf('--look')
if (li >= 0) { look = args[li + 1]; args.splice(li, 2) }
const base = process.env.STAGE_URL || 'http://127.0.0.1:4410/'
const url = `${base}?capture=${encodeURIComponent(name)}${look ? `&look=${look}` : ''}`
const env = { ...process.env }
if (!env.CHROME_PATH) for (const c of ['/usr/local/bin/chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(c)) { env.CHROME_PATH = c; break }
const r = spawnSync(process.execPath, [path.join(upstream, 'scripts/film.mjs'), url, '--select', '#example .ss-fit', ...args], { stdio: 'inherit', env })
process.exit(r.status ?? 1)
