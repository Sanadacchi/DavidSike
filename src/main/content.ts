/*
 * The shape of content.json and photos.json, and the rules they must follow.
 * The site, the admin panel and the publishing function all use this file.
 */

export const PHOTO_SECTIONS = ['brands', 'portraits', 'events', 'stories', 'covers'] as const
export type PhotoSection = (typeof PHOTO_SECTIONS)[number]
export const SECTION_TITLES: Record<PhotoSection, string> = {
  brands: 'Brands', portraits: 'Portraits', events: 'Events', stories: 'Stories', covers: 'Covers',
}

export type PhotoData = {
  w: number
  h: number
  /** height of the face, as a fraction of the picture */
  f: number
  shutter: string | null
  aperture: string | null
  iso: string | null
  lens: string | null
  /** red, green and blue, 32 bars each, 0 to 100 */
  hist: number[][]
}
export type PhotoDb = Record<string, PhotoData>

export type ShootData = { id: string; title: string; section: PhotoSection; photos: string[] }

export type Content = {
  /** in the order the control dial goes through them */
  shoots: ShootData[]
  /** the line under each section name, and the photos the menu shows for it */
  sections: Record<PhotoSection, { line: string; menu: string[] }>
  about: { line: string; text: string }
  contact: { line: string; email: string; instagram: string }
}

export const MENU_SIZE = 4

/** The menu photos of a section: the chosen ones, topped up from its shoots when some are gone. */
export function menuPhotos(c: Content, section: PhotoSection): string[] {
  const shoots = c.shoots.filter((s) => s.section === section)
  const here = new Set(shoots.flatMap((s) => s.photos))
  const chosen = c.sections[section].menu.filter((id) => here.has(id))
  const covers = shoots.flatMap((s) => (s.photos.some((id) => chosen.includes(id)) ? [] : s.photos.slice(0, 1)))
  return [...new Set([...chosen, ...covers, ...here])].slice(0, MENU_SIZE)
}

/* checks ----------------------------------------------------------------- */

export const PHOTO_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/
const SHOOT_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
const EMAIL = /^[^\s@<>?&#%]+@[^\s@<>?&#%]+\.[^\s@<>?&#%]+$/
const HANDLE = /^[A-Za-z0-9._]{1,30}$/

const text = (v: unknown, max: number, min = 1): v is string =>
  typeof v === 'string' && v.trim().length >= min && v.length <= max
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi
const setting = (v: unknown) => v === null || text(v, 24)

/** What is wrong with the content, in words David can act on, or null when it is fine. */
export function problem(c: Content, db: PhotoDb): string | null {
  if (!Array.isArray(c?.shoots) || !c.sections || !c.about || !c.contact || !db || typeof db !== 'object') return 'The content is incomplete.'
  if (c.shoots.length > 200) return 'That is more than 200 shoots.'
  const shootIds = new Set<string>()
  const used = new Set<string>()
  for (const s of c.shoots) {
    if (!text(s?.title, 60)) return 'Every shoot needs a name of up to 60 characters.'
    if (!SHOOT_ID.test(s.id) || shootIds.has(s.id)) return `“${s.title}” has a web address that is already taken.`
    if (!PHOTO_SECTIONS.includes(s.section)) return `“${s.title}” needs a section.`
    if (!Array.isArray(s.photos)) return `“${s.title}” has no photo list.`
    shootIds.add(s.id)
    for (const id of s.photos) {
      if (typeof id !== 'string' || !PHOTO_ID.test(id) || !Object.hasOwn(db, id)) return `A photo in “${s.title}” is missing.`
      if (used.has(id)) return `The photo ${id} is in the site twice.`
      used.add(id)
    }
  }
  if (!used.size) return 'The site needs at least one shoot with a photo in it.'
  for (const [id, p] of Object.entries(db)) {
    const ok =
      used.has(id) && num(p?.w, 1, 20000) && num(p.h, 1, 20000) && num(p.f, 0, 1) &&
      [p.shutter, p.aperture, p.iso, p.lens].every(setting) &&
      Array.isArray(p.hist) && p.hist.length === 3 && p.hist.every((h) => Array.isArray(h) && h.length === 32 && h.every((v) => num(v, 0, 100)))
    if (!ok) return `The details of the photo ${id.slice(0, 80)} are not right.`
  }
  for (const k of PHOTO_SECTIONS) {
    const s = c.sections[k]
    if (!text(s?.line, 80, 0)) return `The line for ${SECTION_TITLES[k]} can be up to 80 characters.`
    if (!Array.isArray(s.menu) || s.menu.length > MENU_SIZE || !s.menu.every((id) => typeof id === 'string' && PHOTO_ID.test(id))) return `The menu photos for ${SECTION_TITLES[k]} are not right.`
  }
  if (!text(c.about.line, 80, 0) || !text(c.contact.line, 80, 0)) return 'The lines for About and Contact can be up to 80 characters.'
  if (!text(c.about.text, 600)) return 'The About text needs 1 to 600 characters.'
  if (!text(c.contact.email, 120) || !EMAIL.test(c.contact.email)) return 'The email address does not look right.'
  if (typeof c.contact.instagram !== 'string' || !HANDLE.test(c.contact.instagram)) return 'The Instagram name can only have letters, numbers, dots and underscores.'
  return null
}

/** Only the known fields, in a fixed order, so nothing else can reach the repository. */
export function tidy(c: Content, db: PhotoDb): { content: Content; photos: PhotoDb } {
  const sections = {} as Content['sections']
  for (const k of PHOTO_SECTIONS) sections[k] = { line: c.sections[k].line.trim(), menu: [...c.sections[k].menu] }
  const photos: PhotoDb = {}
  for (const [id, { w, h, f, shutter, aperture, iso, lens, hist }] of Object.entries(db)) photos[id] = { w, h, f, shutter, aperture, iso, lens, hist }
  return {
    content: {
      shoots: c.shoots.map((s) => ({ id: s.id, title: s.title.trim(), section: s.section, photos: [...s.photos] })),
      sections,
      about: { line: c.about.line.trim(), text: c.about.text.trim() },
      contact: { line: c.contact.line.trim(), email: c.contact.email.trim(), instagram: c.contact.instagram },
    },
    photos,
  }
}

export const contentFile = (c: Content) => JSON.stringify(c, null, 2) + '\n'
/** One photo per line, so changes read well in the history. */
export const photosFile = (db: PhotoDb) => JSON.stringify(db).replace(/("[^"]+":\{"w")/g, '\n$1') + '\n'
