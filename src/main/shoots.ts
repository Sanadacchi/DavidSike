import json from './content.json'
import photosJson from './photos.json'
import {
  PHOTO_SECTIONS, SECTION_TITLES, menuPhotos,
  type Content, type PhotoData, type PhotoDb, type PhotoSection,
} from './content'

/*
 * What the site shows. The shoots, their order and the words are in content.json,
 * which the admin panel (/admin) edits.
 */

const content = json as Content
const db = photosJson as PhotoDb

export type Photo = PhotoData & { id: string }

export type SectionId = PhotoSection | 'about' | 'contact'

export type Shoot = { id: string; title: string; section: SectionId; photos: Photo[] }

/** The order here is the order the control dial goes through. A shoot without photos waits until it has some. */
export const SHOOTS: Shoot[] = content.shoots
  .filter((s) => s.photos.length > 0)
  .map((s) => ({
    ...s,
    photos: s.photos.map((id) => {
      if (!db[id]) throw new Error(`No photo called ${id}. Run: npm run photos`)
      return { id, ...db[id] }
    }),
  }))

export type Section = {
  id: SectionId
  title: string
  line: string
  thumbs: { shoot: number; photo: number }[]
  text?: string
  links?: { label: string; text: string; href: string }[]
}

const at = (photo: string) => {
  const shoot = SHOOTS.findIndex((s) => s.photos.some((p) => p.id === photo))
  return { shoot, photo: SHOOTS[shoot].photos.findIndex((p) => p.id === photo) }
}

const { about, contact } = content

/** Clockwise round the mode dial, starting from the index mark. */
export const SECTIONS: Section[] = [
  ...PHOTO_SECTIONS.filter((id) => SHOOTS.some((s) => s.section === id)).map((id) => ({
    id, title: SECTION_TITLES[id], line: content.sections[id].line, thumbs: menuPhotos(content, id).map(at),
  })),
  { id: 'about', title: 'About', line: about.line, thumbs: [], text: about.text },
  {
    id: 'contact', title: 'Contact', line: contact.line, thumbs: [],
    links: [
      { label: 'Email', text: contact.email, href: `mailto:${contact.email}?subject=Booking%20a%20shoot` },
      { label: 'Instagram', text: `@${contact.instagram}`, href: `https://www.instagram.com/${contact.instagram}/` },
    ],
  },
]

export const sectionIndex = (id: SectionId) => SECTIONS.findIndex((s) => s.id === id)
export const src = (p: Photo) => `/photos/${p.id}.webp`
export const thumb = (p: Photo) => `/photos/${p.id}-t.webp`
