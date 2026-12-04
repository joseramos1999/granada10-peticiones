// Solo para `npm run dev`: API con datos en memoria y ranking de ejemplo opcional.
declare const process: { env: Record<string, string | undefined> }
import { songKey } from '../shared/song'
import { searchTracks } from './deezer'
import { handleApi } from './handlers'
import { getNightStatus } from './schedule'
import { MemoryStore } from './store'

const g = globalThis as { __g10store?: MemoryStore; __g10seeded?: Promise<void> }
const store = (g.__g10store ??= new MemoryStore())
const forceOpen = process.env.G10_FORCE_OPEN === '1'
// G10_NOW=2026-12-09T20:00:00Z simula otra hora (para probar el estado cerrado).
const fixedNow = process.env.G10_NOW ? Date.parse(process.env.G10_NOW) : null

const SEED = [
  ['la bachata manuel turizo', 23], ['gasolina daddy yankee', 19], ['tusa karol g', 15],
  ['despecha rosalia', 12], ['bizarrap quevedo', 11], ['mr brightside the killers', 9],
  ['danza kuduro don omar', 7], ['provenza karol g', 6], ['un verano sin ti bad bunny titi me pregunto', 4],
  ['la macarena los del rio', 3], ['bichota karol g', 2], ['september earth wind fire', 1],
] as const

async function seed() {
  const night = getNightStatus(new Date(fixedNow ?? Date.now()), { forceOpen }).nightId
  if (!night) return
  let t = Date.now() - 3 * 3600_000
  for (const [q, n] of SEED) {
    const [track] = await searchTracks(q).catch(() => [])
    if (!track) continue
    for (let i = 0; i < n; i++) store.rows.push({ nightId: night, deviceId: crypto.randomUUID(), key: songKey(track), track, at: (t += 1000) })
  }
}

export async function handle(req: Request) {
  if (process.env.G10_SEED === '1') await (g.__g10seeded ??= seed())
  return handleApi(req, {
    store,
    forceOpen,
    now: fixedNow ? () => fixedNow : undefined,
    panelPassword: process.env.G10_PANEL_PASSWORD ?? 'granada10',
  })
}
