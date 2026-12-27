import { PHOTO_SECTIONS, SECTION_TITLES, type Content } from '../main/content'
import type { Edit, Site } from './shared'

export function Words({ site, edit }: { site: Site; edit: Edit }) {
  const c = site.content
  const set = (key: string, change: (c: Content) => Content) => edit(`words ${key}`, (s) => ({ ...s, content: change(s.content) }))
  return (
    <div className="words">
      <h1>Words</h1>

      <h2>About</h2>
      <label className="field"><span>Your story</span>
        <textarea rows={6} maxLength={600} value={c.about.text} onChange={(e) => set('about', (x) => ({ ...x, about: { ...x.about, text: e.target.value } }))} />
      </label>
      <label className="field"><span>Line under About</span>
        <input maxLength={80} value={c.about.line} onChange={(e) => set('about line', (x) => ({ ...x, about: { ...x.about, line: e.target.value } }))} />
      </label>

      <h2>Contact</h2>
      <label className="field"><span>Email</span>
        <input type="email" maxLength={120} value={c.contact.email} onChange={(e) => set('email', (x) => ({ ...x, contact: { ...x.contact, email: e.target.value.trim() } }))} />
      </label>
      <label className="field"><span>Instagram name</span>
        <input maxLength={31} autoCapitalize="none" spellCheck={false} value={c.contact.instagram} onChange={(e) => set('instagram', (x) => ({ ...x, contact: { ...x.contact, instagram: e.target.value.trim().replace(/^@/, '') } }))} />
      </label>
      <label className="field"><span>Line under Contact</span>
        <input maxLength={80} value={c.contact.line} onChange={(e) => set('contact line', (x) => ({ ...x, contact: { ...x.contact, line: e.target.value } }))} />
      </label>

      <h2>Menu</h2>
      <p className="hint">The short line the menu shows for each section.</p>
      {PHOTO_SECTIONS.map((k) => (
        <label className="field" key={k}><span>{SECTION_TITLES[k]}</span>
          <input maxLength={80} value={c.sections[k].line} onChange={(e) => set(k, (x) => ({ ...x, sections: { ...x.sections, [k]: { ...x.sections[k], line: e.target.value } } }))} />
        </label>
      ))}
    </div>
  )
}
