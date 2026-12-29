import { describe, expect, it } from 'vitest'
import { stopkaZKodu } from './html'

const kolor = (t: string) => `<span style="color:#808080">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`
const linia = (...t: string[]) => `<div>${t.map(kolor).join('')}</div>`

describe('stopkaZKodu', () => {
  it('kod wklejony z edytora zamienia w prawdziwą stopkę', () => {
    const wklejone = `<div style="background:#121314">${linia('<', '!doctype html>')}${linia('<html><head><title>Stopka</title></head>')}${linia('<body style="margin:0">')}${linia('<table width="600"><tr><td>Samorząd&nbsp;UEW</td></tr></table>')}${linia('</body></html>')}</div>`
    expect(stopkaZKodu(wklejone)).toBe('<table width="600"><tr><td>Samorząd&nbsp;UEW</td></tr></table>')
  })
  it('zwykła stopka zostaje bez zmian, także ze znakiem mniejszości w tekście', () => {
    for (const s of ['', '<p>Samorząd</p>', '<p>a &lt; b</p>']) expect(stopkaZKodu(s)).toBe(s)
  })
  it('skrypt ukryty w kodzie nie przechodzi', () => {
    expect(stopkaZKodu(linia('<div>A<script>x()</script></div>'))).toBe('<div>A</div>')
  })
})
