import { DOKUMENTACJA } from '@/lib/it/dokumentacja'
import { SkrotyDokumentacji } from './SkrotyDokumentacji'

const KROKI = [
  <>Na GitHubie wejdź w <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer" className="text-deck-accent underline underline-offset-2">nowy fine-grained token</a>.</>,
  <>Ustaw najdłuższy termin ważności, a w „Repository access” wybierz „Public repositories”. Żadnych uprawnień nie dodawaj.</>,
  <>Skopiuj token do Vercela: projekt ssuew-analytics, Settings, Environment Variables, nazwa <code className="font-mono text-deck-text">GITHUB_ODCZYT</code>, środowisko Production.</>,
  <>Zrób Redeploy ostatniego wdrożenia i odśwież tę stronę.</>,
]

/** Dokumentacja działa bez tokenu, więc jest pod instrukcją. */
export function PodlaczGithub() {
  return (
    <div className="grid gap-3">
      <section className="deck-card rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Podłącz GitHub, żeby widzieć PR-y i gałęzie</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-deck-muted">
          {KROKI.map((k, i) => <li key={i}>{k}</li>)}
        </ol>
      </section>
      <section className="deck-card rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Dokumentacja projektów</h2>
        <ul className="mt-2 grid gap-3">
          {Object.entries(DOKUMENTACJA).map(([nazwa, d]) => (
            <li key={nazwa}>
              <p className="text-[13.5px]"><span className="font-medium">{nazwa}</span> <span className="text-deck-muted">{d.opis}</span></p>
              <SkrotyDokumentacji nazwa={nazwa} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
