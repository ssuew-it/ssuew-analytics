import { DOKUMENTACJA, ORGANIZACJA } from '@/lib/it/dokumentacja'

/** `HEAD` prowadzi na gałąź główną niezależnie od tego, czy to main, czy master. */
export function SkrotyDokumentacji({ nazwa }: { nazwa: string }) {
  const pliki: [string, string][] = [['README', 'README.md'], ...(DOKUMENTACJA[nazwa]?.pliki ?? [])]
  return (
    <ul aria-label={`Dokumentacja ${nazwa}`} className="mt-1.5 flex flex-wrap gap-1.5">
      {pliki.map(([tytul, sciezka]) => (
        <li key={sciezka}>
          <a href={`https://github.com/${ORGANIZACJA}/${nazwa}/blob/HEAD/${sciezka}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text">
            {tytul}
          </a>
        </li>
      ))}
    </ul>
  )
}
