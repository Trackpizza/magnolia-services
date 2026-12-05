import type { Metadata } from 'next'
import { getLinks } from '@/lib/links'
import ShareVipPass from '@/components/ShareVipPass'

/**
 * /links — the Instagram "link in bio" (12-04, Eric). One phone-first page of
 * big buttons, in the order the clinic sets in /admin → Link in bio (sms: and
 * tel: links open Messages / the dialer). Plum and cream, like the site.
 *
 * Public and indexable: it is marketing only — nothing about any patient.
 * Rebuilt at most once a minute, and at once when /admin saves.
 */
export const revalidate = 60

export const metadata: Metadata = {
  title: 'Links | Magnolia Skin Center',
  description: 'Book, text, call, or explore our treatments — Magnolia Skin Center in Burbank, CA.',
  alternates: { canonical: '/links' },
}

/** A small mark before the label, from the kind of link. */
function iconFor(url: string): string {
  const u = url.trim().toLowerCase()
  if (u.startsWith('sms:')) return '💬'
  if (u.startsWith('tel:')) return '📞'
  if (u.startsWith('mailto:')) return '✉️'
  return ''
}

export default async function LinksPage() {
  const links = await getLinks()
  const list = links.bioLinks ?? []
  return (
    <div className="min-h-screen bg-cream-100">
      <header className="bg-plum-900">
        <div className="mx-auto flex max-w-md flex-col items-center px-6 py-8 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- same wordmark as the rest of the site */}
          <img src="/wordmark-white.webp" alt="Magnolia Skin Center" width={380} height={141} fetchPriority="high" className="h-14 w-auto" />
          <p className="mt-3 text-sm text-white/70">Medical aesthetics · Burbank, CA</p>
        </div>
      </header>

      <main className="mx-auto max-w-md px-5 py-8">
        <ul className="space-y-3">
          {list.map((l, i) => {
            const icon = iconFor(l.url)
            return (
              <li key={i}>
                <a
                  href={l.url.trim()}
                  className="flex min-h-[3.5rem] w-full items-center justify-center gap-2 rounded-2xl border border-plum-900/15 bg-white px-5 py-3 text-center text-base font-semibold text-plum-900 shadow-sm transition-colors hover:bg-plum-900 hover:text-white"
                >
                  {icon && <span aria-hidden="true">{icon}</span>}
                  {l.label || l.url}
                </a>
              </li>
            )
          })}
        </ul>

        {/* Share this page (12-04, Eric) — the stylist pages' Text / WhatsApp /
            Email / Copy link sheet. Always the clean address, never whatever
            tracking Instagram added to the one they opened. */}
        <div className="mt-8">
          <ShareVipPass
            salonName="Magnolia Skin Center"
            title="Magnolia Skin Center"
            message="Magnolia Skin Center in Burbank — book, text, or see their treatments:"
            buttonLabel="Share with friends & family"
            lead="Send this page:"
            url="https://services.magnoliaskincenter.com/links"
          />
        </div>

        {links.mainFooter.address && (
          <p className="mt-10 text-center text-sm text-gray-500">{links.mainFooter.address}</p>
        )}
      </main>
    </div>
  )
}
