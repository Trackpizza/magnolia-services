'use client'
/**
 * /admin → Link in bio (12-04, Eric): the buttons on /links, in order.
 * ↑ / ↓ move a button, ✕ removes it. Quick adds for Text us / Call us build
 * the sms: / tel: link from the clinic's phone number.
 */
import { isSafeBioUrl, type FooterLink } from '@/lib/types'

const field =
  'rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500'
const iconBtn =
  'shrink-0 w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:text-gray-900 hover:border-gray-300 disabled:opacity-30 disabled:hover:text-gray-500 transition-colors'

/** "(747) 305-8973" → "+17473058973" (US numbers). */
function e164(phone: string): string {
  const d = phone.replace(/\D/g, '')
  if (d.length === 10) return `+1${d}`
  if (d.length === 11 && d.startsWith('1')) return `+${d}`
  return d ? `+${d}` : ''
}

export default function BioLinksEditor({
  links,
  phone,
  onChange,
}: {
  links: FooterLink[]
  phone: string
  onChange: (next: FooterLink[]) => void
}) {
  const set = (i: number, key: 'label' | 'url', val: string) =>
    onChange(links.map((l, idx) => (idx === i ? { ...l, [key]: val } : l)))
  const move = (i: number, by: -1 | 1) => {
    const j = i + by
    if (j < 0 || j >= links.length) return
    const next = [...links]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const remove = (i: number) => onChange(links.filter((_, idx) => idx !== i))
  const add = (l: FooterLink = { label: '', url: '' }) => onChange([...links, l])
  const num = e164(phone)

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={() => add()} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
          <span className="text-lg leading-none">+</span> Add link
        </button>
        {num && (
          <>
            <button type="button" onClick={() => add({ label: 'Text us', url: `sms:${num}` })} className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              + 💬 Text us
            </button>
            <button type="button" onClick={() => add({ label: 'Call us', url: `tel:${num}` })} className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              + 📞 Call us
            </button>
          </>
        )}
      </div>
      <p className="mb-4 text-xs text-gray-400">
        Shown in this order. The link can be a full https:// address, a page on this site such as /booking,
        or <code>sms:+17473058973</code> (opens Messages) / <code>tel:+17473058973</code> (calls) /{' '}
        <code>mailto:you@example.com</code>.
      </p>

      {links.length === 0 ? (
        <p className="text-sm italic text-gray-400">No buttons yet — /links will be empty. Click &ldquo;+ Add link&rdquo;.</p>
      ) : (
        <ol className="space-y-3">
          {links.map((l, i) => {
            const bad = l.url.trim() !== '' && !isSafeBioUrl(l.url)
            return (
              <li key={i}>
                <div className="flex items-start gap-2">
                  <span className="w-5 shrink-0 pt-2 text-right text-xs tabular-nums text-gray-400">{i + 1}.</span>
                  <input value={l.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder="Button text (e.g. Book now)" className={field + ' w-1/3'} />
                  <input value={l.url} onChange={(e) => set(i, 'url', e.target.value)} placeholder="https://…  /booking  sms:+1…  tel:+1…" className={field + ' min-w-0 flex-1' + (bad ? ' border-red-400' : '')} />
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" title="Move up" className={iconBtn}>↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label="Move down" title="Move down" className={iconBtn}>↓</button>
                  <button type="button" onClick={() => remove(i)} aria-label="Remove" title="Remove" className={iconBtn + ' hover:!text-red-500 hover:!border-red-200'}>✕</button>
                </div>
                {bad && (
                  <p className="ml-7 mt-1 text-xs text-red-600">
                    This link won&apos;t show — start it with https://, /, sms:, tel: or mailto:
                  </p>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
