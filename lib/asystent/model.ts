import { cloudflarePodlaczony, zapytajCloudflare } from './cloudflare'
import { zapytajGemini, type OdpowiedzGemini, type PytanieDoModelu } from './gemini'

const geminiPodlaczone = () => Boolean(process.env.GEMINI_API_KEY?.trim())
export const modelPodlaczony = () => cloudflarePodlaczony() || geminiPodlaczone()

/** Jedyne wejście do modeli: najpierw Cloudflare, a gdy zawiedzie - Gemini. Rzuca `BladAsystenta`. */
export async function zapytajModel(o: PytanieDoModelu): Promise<OdpowiedzGemini> {
  if (o.bezZapasu) return zapytajCloudflare(o)
  if (!cloudflarePodlaczony()) return zapytajGemini(o)
  try {
    return await zapytajCloudflare(o)
  } catch (e) {
    console.error('[asystent] Cloudflare:', e instanceof Error ? e.message : e)
    if (!geminiPodlaczone()) throw e
    // Gdy zawiodą oba, użytkownik widzi powód pierwszego - to on jest głównym dostawcą.
    return zapytajGemini(o).catch(() => { throw e })
  }
}
