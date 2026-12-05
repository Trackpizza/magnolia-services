/**
 * The client portal — a patient's own page.
 *
 * What is on it: the plan for the next few visits, what they are booked for,
 * anything still to sign, and how to reach the clinic. What is not: past
 * visits, photographs or notes. Those are the sensitive half and they go
 * behind a texted code.
 *
 * No account, no password, nothing to recover. The link is bound to one chart
 * when staff mint it, which is how this avoids the problem every commercial
 * portal has: it never has to work out who is holding it. A portal that asks
 * for a phone number and then looks up a patient has to get identity right
 * from contact details alone — and a household shares an email and a mobile.
 *
 * Every piece of data is fetched from the records app as the page renders.
 * Nothing clinical is stored on this project, which is what keeps the HIPAA
 * split from June intact while the page lives on the domain patients know.
 *
 * Noindex AND no-referrer: the URL carries a token, and a token in a query
 * string otherwise rides the Referer header to every third-party asset.
 */
import type { Metadata, Viewport } from 'next'
import PortalClient from './PortalClient'
import { SiteViewerProvider } from './SiteViewer'
import { getLinks } from '@/lib/links'
import PortalThemeToggle, { PortalThemeScript } from '@/components/PortalTheme'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>
}): Promise<Metadata> {
  const { t } = await searchParams
  const token = /^[0-9a-f]{32}$/.test(t ?? '') ? t : ''
  return {
    title: 'Your page | Magnolia Skin Center',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
    // Installable (10-03): "Add to Home Screen" makes a real app icon. On an
    // iPhone that matters for staying signed in — Safari erases a site's saved
    // sign-in after 7 days without a visit, and an installed web app is exempt.
    // Scoped to /my, so the marketing site is NOT an app. Per page (10-06):
    // its start_url is this page, token included — Chrome / Edge only offer
    // "Install app" when a manifest has one (app/my/manifest/route.ts).
    manifest: token ? `/my/manifest?t=${token}` : '/portal/manifest.webmanifest',
    appleWebApp: { capable: true, title: 'Magnolia', statusBarStyle: 'black-translucent' },
  }
}

export const viewport: Viewport = {
  themeColor: '#1a1b1a',
}

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>
}) {
  const { t } = await searchParams
  return (
    <div className="portal portal-dark min-h-screen" suppressHydrationWarning>
      {/* Light / dark, picked on this device (12-04, components/PortalTheme.tsx). */}
      <PortalThemeScript />
      {/* 20% larger everywhere on the patient's page (2026-10-01, Eric —
          many patients are seniors). Tailwind sizes are rem, so this scales
          text, spacing and the photo viewer together. Rendered with the page,
          so it leaves when they navigate away; the rest of the site is
          unchanged. */}
      {/* 10-17: the client's own A− / A+ (app/my/TextSize.tsx) multiplies it
          by --ts. Phones had an extra 10% (132%) — taken back the same day
          once every client could pick their own size. */}
      <style>{'html{font-size:calc(120% * var(--ts, 1))}'}</style>
      <header className="bg-plum-900">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center">
          {/* Not a link (10-17, Eric): nothing on the portal leads out of it. */}
          <img src="/wordmark-white.webp" alt="Magnolia Skin Center" width={380} height={141} fetchPriority="high" className="h-9 w-auto" />
          <PortalThemeToggle />
        </div>
      </header>
      <main className="max-w-xl mx-auto px-6 py-10 sm:py-14">
        {/* Our own pages open inside the portal (10-17, SiteViewer). */}
        <SiteViewerProvider>
          <PortalClient token={t ?? ''} learnMore={(await getLinks()).resultsLinks ?? []} />
        </SiteViewerProvider>
      </main>
    </div>
  )
}
