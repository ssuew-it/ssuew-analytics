import { beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ kto: vi.fn(), zapis: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: () => m.kto() }))
vi.mock('@/lib/sprawozdanie/zrodla', () => ({ zapiszPoprawki: m.zapis }))
import { PUT } from './route'

const wyslij = (x: unknown) => PUT({ json: async () => x } as never)
const dobre = { zakres: '2026', sekcje: { wstep: 'Cześć' } }
beforeEach(() => { m.kto.mockReset().mockResolvedValue({ rola: 'owner' }); m.zapis.mockReset().mockResolvedValue(undefined) })

it('bez sesji 401, zarząd 403, śmieci 400 - bez zapisu', async () => {
  m.kto.mockResolvedValueOnce(null)
  expect((await wyslij(dobre)).status).toBe(401)
  m.kto.mockResolvedValueOnce({ rola: 'board' })
  expect((await wyslij(dobre)).status).toBe(403)
  expect((await wyslij({ zakres: 'x' })).status).toBe(400)
  expect(m.zapis).not.toHaveBeenCalled()
})
it('właściciel zapisuje; awaria bazy to 500, a nie „ok”', async () => {
  expect((await wyslij(dobre)).status).toBe(200)
  expect(m.zapis).toHaveBeenCalledWith('2026', dobre.sekcje, expect.any(Number))
  vi.spyOn(console, 'error').mockImplementationOnce(() => {})
  m.zapis.mockRejectedValueOnce(new Error('x'))
  expect((await wyslij(dobre)).status).toBe(500)
})
