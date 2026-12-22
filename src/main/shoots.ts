import db from './photos.json'

export type Photo = {
  id: string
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

export type SectionId = 'brands' | 'portraits' | 'events' | 'stories' | 'covers' | 'about' | 'contact'

export type Shoot = { id: string; title: string; section: SectionId; photos: Photo[] }

const pick = (ids: string): Photo[] =>
  ids.split(' ').map((id) => {
    const p = (db as Record<string, Omit<Photo, 'id'>>)[id]
    if (!p) throw new Error(`No photo called ${id}. Run: npm run photos`)
    return { id, ...p }
  })

/** The order here is the order the control dial goes through. */
export const SHOOTS: Shoot[] = [
  {
    id: 'portraits', title: 'Portraits', section: 'portraits',
    photos: pick('IMG_9638 IMG_9644 IMG_9493 IMG_9526 IMG_9554 IMG_9617 IMG_9590 IMG_9681 IMG_9654 IMG_9663 IMG_9428 IMG_9431'),
  },
  {
    id: 'agelez', title: 'Agelez', section: 'brands',
    photos: pick('IMG_2946 IMG_3068 IMG_3029 IMG_3094 IMG_3081 IMG_2952 IMG_3073 IMG_3034 IMG_3100 IMG_2982 IMG_3027 IMG_3038 IMG_3043 IMG_3086 IMG_3035'),
  },
  {
    id: 'knightz', title: 'Knightz', section: 'brands',
    photos: pick('IMG_2539 IMG_2573 IMG_2718 IMG_2680 IMG_2645 IMG_2675 IMG_2715 IMG_2554 IMG_2558 IMG_2571 IMG_2629'),
  },
  {
    id: 'mr-aun', title: 'Mr Aun', section: 'stories',
    photos: pick('IMG_3892 IMG_9851 IMG_9944 IMG_0022 IMG_3894 IMG_9973 IMG_9854 IMG_0046 IMG_3934 IMG_9857 IMG_9859'),
  },
  {
    id: 'all-white', title: 'All white', section: 'events',
    photos: pick('DSC02204 DSC01839 DSC02208 DSC01948 DSC02224 DSC01910 DSC01842 DSC02014 DSC01904 DSC01846 DSC02007 DSC01831 DSC01841 DSC01901 DSC01843'),
  },
  { id: 'studio', title: 'Studio', section: 'portraits', photos: pick('IMG_3900 IMG_3876 DSC_4322-2') },
  {
    id: 'outdoors', title: 'Outdoors', section: 'brands',
    photos: pick('IMG_2868 IMG_2819 IMG_2852 IMG_2842 IMG_2891 IMG_2835'),
  },
  {
    id: 'culture-night', title: 'Culture night', section: 'events',
    photos: pick('IMG_3148 IMG_3132 IMG_3217 IMG_3232 20250927_221258 radiate'),
  },
  {
    id: 'indoors', title: 'Indoors', section: 'brands',
    photos: pick('IMG_4304 IMG_4275 IMG_4296 IMG_4343 IMG_4354 IMG_4350'),
  },
  {
    id: 'birthday', title: 'Birthday', section: 'events',
    photos: pick('IMG_3719 IMG_3580 IMG_3761 IMG_3789 IMG_3821 IMG_3659 IMG_3598'),
  },
  { id: 'covers', title: 'Covers', section: 'covers', photos: pick('Independence-day-flyer lkl syk-3000-x-3000') },
]

export type Section = {
  id: SectionId
  title: string
  line: string
  thumbs: { shoot: number; photo: number }[]
  text?: string
  links?: { label: string; text: string; href: string }[]
}

const at = (shoot: string, photo: string) => {
  const s = SHOOTS.findIndex((x) => x.id === shoot)
  return { shoot: s, photo: SHOOTS[s].photos.findIndex((p) => p.id === photo) }
}

/** Clockwise round the mode dial, starting from the index mark. */
export const SECTIONS: Section[] = [
  {
    id: 'brands', title: 'Brands', line: 'Agelez, Knightz and more',
    thumbs: [at('agelez', 'IMG_2946'), at('knightz', 'IMG_2718'), at('agelez', 'IMG_3068'), at('knightz', 'IMG_2539')],
  },
  {
    id: 'portraits', title: 'Portraits', line: 'Garden and studio',
    thumbs: [at('portraits', 'IMG_9638'), at('studio', 'IMG_3876'), at('portraits', 'IMG_9493'), at('studio', 'DSC_4322-2')],
  },
  {
    id: 'events', title: 'Events', line: 'All white, culture night, birthday',
    thumbs: [at('all-white', 'DSC02204'), at('culture-night', 'IMG_3148'), at('all-white', 'DSC01839'), at('birthday', 'IMG_3719')],
  },
  {
    id: 'stories', title: 'Stories', line: 'Mr Aun',
    thumbs: [at('mr-aun', 'IMG_3892'), at('mr-aun', 'IMG_9851'), at('mr-aun', 'IMG_9944'), at('mr-aun', 'IMG_3934')],
  },
  {
    id: 'covers', title: 'Covers', line: 'Flyers and cover art',
    thumbs: [at('covers', 'Independence-day-flyer'), at('covers', 'lkl'), at('covers', 'syk-3000-x-3000')],
  },
  {
    id: 'about', title: 'About', line: 'Abuja, Nigeria', thumbs: [],
    text: 'David Sike is an Abuja-based creative trying to capture the world through his lens: portraits, brands, events and the quiet moments in between. If there is a story in it, he wants to photograph it.',
  },
  {
    id: 'contact', title: 'Contact', line: 'Book a shoot', thumbs: [],
    links: [
      { label: 'Email', text: 'sikedavid3000@gmail.com', href: 'mailto:sikedavid3000@gmail.com?subject=Booking%20a%20shoot' },
      { label: 'Instagram', text: '@sike.cod', href: 'https://www.instagram.com/sike.cod/' },
    ],
  },
]

export const sectionIndex = (id: SectionId) => SECTIONS.findIndex((s) => s.id === id)
export const src = (p: Photo) => `/photos/${p.id}.webp`
export const thumb = (p: Photo) => `/photos/${p.id}-t.webp`
