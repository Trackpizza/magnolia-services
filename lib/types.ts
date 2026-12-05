export interface FooterLink {
  label: string
  url: string
}

export type DayKey = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

export interface DayHours {
  open: string   // "HH:MM" 24h (empty = not set)
  close: string  // "HH:MM" 24h (empty = not set)
  closed: boolean
}

export const DAY_KEYS: DayKey[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export const DEFAULT_HOURS: Record<DayKey, DayHours> =
  Object.fromEntries(DAY_KEYS.map(d => [d, { open: '', close: '', closed: false }])) as Record<DayKey, DayHours>

export interface ServiceLinks {
  mainFooter: {
    address: string
    phone: string
    email: string
    bookingUrl: string
    websiteUrl: string
    customLinks: FooterLink[]  // arbitrary named links shown in the footer link row
  }
  serviceFooter: {
    bookingUrl: string
    phone: string
    customLinks: FooterLink[]  // named links shown in the footer of every service detail page
  }
  videos: Record<string, string>  // id → main treatment YouTube URL (empty = show placeholder)
  videoDates: Record<string, string>  // id → upload date (YYYY-MM-DD) for VideoObject structured data
  content: Record<string, string>  // id → markdown shown under "How it works" (empty = hide)
  terms?: string  // markdown for /terms — the clinic's own wording, edited without a deploy
  prepVideos: Record<string, string>     // id → Pre-Treatment & Planning Guide video
  prepVideoDates: Record<string, string> // id → prep video upload date (YYYY-MM-DD) for VideoObject
  prepContent: Record<string, string>    // id → Pre-Treatment & Planning Guide markdown
  afterCareVideos: Record<string, string>  // id → After Care video
  afterCareVideoDates: Record<string, string> // id → after-care video upload date for VideoObject
  afterCareContent: Record<string, string> // id → After Care markdown
  hours: Record<DayKey, DayHours>  // business hours → openingHoursSpecification schema
  resultsLinks?: FooterLink[]  // "Learn more" links on every shared Before & After page (/results/<id>)
  /** /links — the Instagram link in bio (12-04), in order. Edited in /admin. */
  bioLinks?: FooterLink[]
  /** /build-your-journey prices + blurbs (11-07) — config/targetedAreas.ts has the defaults. */
  targetedPricing?: import('@/config/targetedAreas').TargetedPricing
}

/**
 * /links before anything is saved (12-04): a starting list for the clinic to
 * reorder in /admin. sms: and tel: open Messages / the phone dialer. The
 * video call is the site's own Video Call Booking URL (Main footer) — never a
 * fixed address here (the old /zoom one is a 404).
 */
export const defaultBioLinks = (videoCallUrl: string): FooterLink[] => [
  { label: 'Book an appointment', url: '/booking' },
  { label: 'Book a free video call', url: videoCallUrl },
  { label: 'Our services', url: '/' },
  { label: 'AI photo consult', url: '/photo-consult' },
  { label: 'Text us', url: 'sms:+17473058973' },
  { label: 'Call us', url: 'tel:+17473058973' },
]

/**
 * Only links a visitor can safely tap (12-04): https/http, a page on this site
 * (/...), sms:, tel:, mailto:. Anything else — javascript: above all — is dropped.
 */
export function isSafeBioUrl(url: string): boolean {
  const u = url.trim()
  return /^(https?:\/\/|\/(?!\/)|sms:|tel:|mailto:)/i.test(u)
}

export const DEFAULT_LINKS: ServiceLinks = {
  mainFooter: {
    address: '3508½ W Magnolia Blvd, Burbank, CA 91505',
    phone: '(747) 305-8973',
    email: '',
    bookingUrl: 'https://calendar.app.google/z76kgHdK9DjC6a3T6',  // 12-04: the live one (the old /zoom is a 404)
    websiteUrl: 'https://www.magnoliaskincenter.com',
    customLinks: [],
  },
  serviceFooter: {
    bookingUrl: 'https://calendar.app.google/z76kgHdK9DjC6a3T6',  // 12-04: the live one (the old /zoom is a 404)
    phone: '(747) 305-8973',
    customLinks: [],
  },
  videos: {},
  videoDates: {},
  content: {},
  prepVideos: {},
  prepVideoDates: {},
  prepContent: {},
  afterCareVideos: {},
  afterCareVideoDates: {},
  afterCareContent: {},
  hours: DEFAULT_HOURS,
}
