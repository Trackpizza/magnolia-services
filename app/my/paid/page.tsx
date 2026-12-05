import type { Metadata } from 'next'
import PaidReturn from './PaidReturn'
import { PortalThemeScript } from '@/components/PortalTheme'

/**
 * Where Stripe Checkout sends a client back to (records lib/packagePay.ts,
 * 10-26). The URL carries no portal token — this page sends them on to the
 * page they paid from, which the browser remembered (app/my/pay.ts).
 */
export const metadata: Metadata = {
  title: 'Payment | Magnolia Skin Center',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function PaidPage() {
  return (
    <div className="portal portal-dark min-h-screen" suppressHydrationWarning>
      <PortalThemeScript />
      <PaidReturn />
    </div>
  )
}
