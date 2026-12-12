'use client'
/**
 * Talks to the records app from the browser, like the booking widget and the
 * manage page, and for the same reason: the data stays over there.
 *
 * The plan is the top of the page on purpose. It is the reason to open the
 * link — what is coming and why — and everything else on here is admin.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import FindMyPage from './FindMyPage'
import PortalTips from './PortalTips'
import { forgetSession, readSession, writeSession } from './session'
import BookTreatment from '@/components/BookTreatment'
import PortalJourney, { portalLoader, type Journey } from './PortalJourney'
import PortalShare, { type JourneyShare } from './PortalShare'
import Section from './Section'
import RealResults, { type RealResultsAlbum } from './RealResults'
import PortalAccount, { type AccountItem } from './PortalAccount'
import ConsultVideo, { EarlierVideo } from './ConsultVideo'
import BackgroundPicker from './BackgroundPicker'
import { SiteLink } from './SiteViewer'
import TextSize, { useTextSize } from './TextSize'
import OurPackages, { type OurPackage } from './OurPackages'
import { backgroundFor } from './backgrounds'
import PortalMedHolds, { type PortalMedHold } from './PortalMedHolds'
import SendUsSomething from './SendUsSomething'
import PaidNotice from './PaidNotice'
import SignedForms, { type SignedFormRow } from './SignedForms'
import AgreeBox from './AgreeBox'
import { phoneSignInConfigured, robotCheckToken } from '@/lib/phoneSignIn'

const API = process.env.NEXT_PUBLIC_RECORDS_API ?? ''

function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const period = h < 12 ? 'AM' : 'PM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${period}`
}

/** "Aug 12, 2026" — for things that already happened, where the weekday is
 *  noise and the year is not. Also just narrower, which matters in a two-column
 *  row on a 375px screen. */
function pastDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

function longDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
}

interface Appt {
  date: string
  start: string
  end: string
  treatment: string
  provider: string
  manageUrl: string | null
  /** "How to prepare" — the records app's tracked link (a click shows the
   *  clinic it was read), forwarding to this site's pre-treatment guide.
   *  Null when the treatment has none; absent on older APIs. */
  prepUrl?: string | null
}

interface PlanItem {
  title: string
  /** The rest of the same visit, when the clinic stacked treatments into one
   *  appointment. Absent on every plan written before stacking existed. */
  also?: string[]
  timing: string
  note: string
  walkthroughUrl: string | null
  /** The clinic has this one in the diary. Absent on every plan written
   *  before the status existed, so it is read as false. */
  scheduled?: boolean
  done: boolean
}

interface ConsentItem { names: string[]; url: string }

/** Clinic-editable buttons. `href` arrives already normalised and filtered by
 *  the records app, so this renders it without interpreting anything. */
interface PortalLink { label: string; href: string; emoji: string }

interface PastVisit {
  date: string
  treatment: string
  provider: string
  /** This site's after-care guide for it, when there is one. */
  afterCareUrl?: string | null
}
interface SignedConsent { names: string[]; signedAt: string | null }

/** An ISO timestamp as a patient would say it. Used for "we have your video
 *  from ..." — a date, never a time, because the time it was uploaded is not
 *  something anyone needs to be reminded of. */
function shortDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}
interface History { visits: PastVisit[]; consents: SignedConsent[] }

/**
 * What the API sends before anyone has proved anything: which ways a code can
 * be sent, and the clinic's own number. Nothing about the patient — not even a
 * first name, because "Hello, Jane" to whoever opened a forwarded link is
 * already a disclosure.
 */
interface LockedView {
  locked: true
  /** Offering a button the API answers 503 to is worse than offering nothing. */
  channels: { sms: boolean; email: boolean }
  /** Last four of the chart's mobile — Google phone sign-in (10-12): the
   *  patient types their number and it must end in these. */
  phoneLast4?: string
  clinicPhone: string
  /** Public documents. They belong on the login screen too — the privacy
   *  policy should not sit behind the login it describes. */
  legalLinks?: PortalLink[]
}

interface OpenView {
  locked?: false
  firstName: string
  upcoming: Appt[]
  plan: PlanItem[]
  consents: ConsentItem[]
  questionnaireNeeded: boolean
  /** "Has anything changed in your health history?" — sent in the week before
   *  a booked visit until they answer (records app, lib/healthReview.ts).
   *  `since` is when it was last reviewed or signed. Absent on older APIs. */
  healthCheck?: { since: string | null } | null
  /** The soonest appointment whose preparation has started (inside its lead
   *  time, 8 days by default) — a line in "Before your next visit". */
  prepNow?: { treatment: string; date: string; url: string } | null
  bookingUrl: string
  clinicPhone: string
  clinicAddress: string
  links: PortalLink[]
  legalLinks?: PortalLink[]
  /** Share your story. `signed` is the authorization; `sent` is what they have
   *  already given, newest first. */
  testimonial?: { signed: boolean; sent: string[] }
  /** Photo & marketing authorization — offered until it is signed. */
  /** level "none" = they chose "Not at this time" (records 11-01). */
  photoAuth?: { signed: boolean; level?: 'private' | 'public' | 'none' | null }
  /** "Your progress" — their photos by opaque id, minus any the clinic hid. */
  journey?: Journey
  /** Their live public share of some of those photos, if any. */
  journeyShare?: JourneyShare
  /** Dr. David's photo consults (Visage Clinical), newest first — the video
   *  links he has sent. Filed on the chart by Visage's onShareForRecords. */
  photoConsults?: PhotoConsultVideo[]
  /** Photos the clinic has asked for and is still waiting on. */
  photoRequests?: { label: string; slots: string[]; procedureName: string; url: string }[]
  /** Real results from our clients — Before & After albums the clinic sent
   *  to this patient (records app, 10-11). Absent on older APIs. */
  realResults?: RealResultsAlbum[]
  /** Packages, deposits & quotes the clinic sent from the chart (records
   *  lib/money.ts, 10-13) — as they are now. Absent on older APIs. */
  account?: AccountItem[]
  /** Medication holds still to do (records lib/medHolds.ts, 10-16). */
  medHolds?: PortalMedHold[]
  /** Every form they signed (records lib/portalSigned.ts, 10-16). */
  signedForms?: SignedFormRow[]
  /** Test charts only (records clients.portalPreview, 10-17): background
   *  picker + text size show only when true. Absent = off. */
  preview?: boolean
  /** The background they chose (records lib/portalBackground.ts, 10-17). */
  background?: string
  /** Our packages (records lib/packageCatalog.ts) — every client since 10-18. */
  ourPackages?: OurPackage[]
  /** Pay / Buy packages online (records lib/packagePay.ts, 10-26) — test charts only. */
  payEnabled?: boolean
  history: History | null
  termsNeeded?: undefined
}

/** Signed in, but not yet agreed to the CURRENT Terms + privacy notice
 *  (10-11) — nothing of the chart until they do. `updated`: they agreed to
 *  an earlier version. */
interface TermsView {
  locked?: false
  termsNeeded: { privacyUrl: string; termsUrl: string; updated: boolean }
  clinicPhone: string
}

type View = LockedView | OpenView | TermsView

/** One video from Dr. David. `kind` "ai" = AI photo consult (simulations);
 *  "real" = a journey of their own photos, which can end on AI next-step
 *  images when they authorized them (`ai`). Older API answers carry neither
 *  field: treated as the AI consult, which is all there was. */
interface PhotoConsultVideo {
  title: string
  url: string
  readyAt: string
  kind?: 'ai' | 'real'
  ai?: boolean
  /** 10-15: the video file + poster, to play in the card, and the notes-free
   *  copy to share. Absent on older APIs → the Watch link. */
  file?: string
  poster?: string
  shareUrl?: string
}

/** "Photo consult · September 29" / "Your journey · October 2". */
function videoLabel(v: PhotoConsultVideo): string {
  const what = v.kind === 'real' ? 'Your journey' : 'Photo consult'
  return v.readyAt && shortDate(v.readyAt) ? `${what} · ${shortDate(v.readyAt)}` : what
}

/** What is in it, in a line — the honest part about AI included. */
function videoNote(v: PhotoConsultVideo): string {
  if (v.kind === 'real') {
    return v.ai
      ? 'Your own photos from your visits. Any image marked AI is a simulation, not a guarantee of results.'
      : 'Your own photos from your visits.'
  }
  return 'What Dr. David sees and would suggest. Includes AI simulations — not a guarantee of results.'
}

/** The walkthrough's own name, when it says more than the label does. */
function videoTitle(v: PhotoConsultVideo): string {
  const t = v.title.trim()
  return t && !/^photo consult$/i.test(t) ? t : ''
}


/** A form link that knows its way back here: the form page shows "Back to your
 *  page" instead of "You can close this page", which closed the portal too. */
function withReturn(url: string): string {
  if (typeof window === 'undefined') return url
  return `${url}${url.includes('?') ? '&' : '?'}return=${encodeURIComponent(window.location.href)}`
}

const heading = { fontFamily: 'var(--font-cormorant), Georgia, serif' }
const card = 'bg-white rounded-2xl border border-gray-100 p-6 sm:p-8'
const primaryBtn =
  'w-full bg-brand-600 hover:bg-brand-700 text-white text-base font-semibold px-6 py-4 rounded-xl transition-colors disabled:opacity-50'
const quietBtn = 'text-sm text-brand-600 hover:text-brand-700'
/** A small rounded button — the Text / Call / Directions pills (10-17). */
const pill =
  'inline-flex items-center gap-1.5 rounded-full border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 transition-colors'
/** The clinic on Google Maps (Eric, 10-17). */
const CLINIC_DIRECTIONS_URL = 'https://maps.app.goo.gl/CsynoEibqcPGhdnAA'

export default function PortalClient({ token, learnMore = [] }: {
  token: string
  /** "Learn more" links under Real results — services /admin. */
  learnMore?: { label: string; url: string }[]
}) {
  const [view, setView] = useState<View | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'gone' | 'busy' | 'error'>('loading')

  // 'idle' → 'sending' → 'entering' → unlocked (which lives on `view`)
  const [gate, setGate] = useState<'idle' | 'sending' | 'entering' | 'checking'>('idle')
  // One-tap Google text (10-12): the server's handle for the code it sent.
  const smsHandle = useRef('')
  const [code, setCode] = useState('')
  const [last4, setLast4] = useState('')
  const [sentTo, setSentTo] = useState('')
  // Which way the code went. A patient whose number changed is the reason the
  // email route exists, and they are also the one most likely to be staring at
  // a page saying "check your phone".
  const [gateChannel, setGateChannel] = useState<'sms' | 'email'>('sms')
  const [gateError, setGateError] = useState('')
  // "I agree to the Terms of Service and acknowledge the Notice of Privacy
  // Practices" — ticked beside the code, sent with it (10-11).
  const [agree, setAgree] = useState(false)
  const [agreeBusy, setAgreeBusy] = useState(false)
  // The booking widget, shown on request. Both Book buttons open it and scroll
  // to it — a picker that is always open would make the page about booking,
  // and the page is about the plan.
  // Minted on demand rather than handed out with the page: a testimonial link
  // sitting unused in a payload is a live upload link for whoever sees it.
  const [busy, setBusy] = useState('')
  const [linkError, setLinkError] = useState('')
  const openLink = async (action: 'video-consent' | 'testimonial-link' | 'marketing-consent') => {
    setBusy(action)
    setLinkError('')
    try {
      const { ok, data } = await call({ action, session: readSession(token) })
      if (!ok || !data.url) {
        setLinkError('We could not open that just now. Please try again, or call or text us.')
        return
      }
      window.location.href = withReturn(String(data.url))
    } catch {
      setLinkError('We could not open that just now. Please try again, or call or text us.')
    } finally {
      setBusy('')
    }
  }

  // One loader per session, so the photos' effects do not re-fetch on every
  // render of this page.
  const session = view && !view.locked ? readSession(token) : ''
  // ?package=<id> — an email's package button (records lib/emailBlast.ts,
  // 10-27): Our packages opens on that package. Read once, in the browser.
  const [focusPackage, setFocusPackage] = useState('')
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('package') ?? ''
    if (/^[A-Za-z0-9_-]{1,128}$/.test(p)) setFocusPackage(p)
  }, [])
  const photoLoader = useMemo(() => portalLoader(token, session), [token, session])

  const [booking, setBooking] = useState(false)
  const bookingRef = useRef<HTMLDivElement | null>(null)
  const openBooking = () => {
    setBooking(true)
    // After paint, or it scrolls to where the card is about to be.
    requestAnimationFrame(() =>
      bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    )
  }

  const call = useCallback(
    async (extra: Record<string, unknown> = {}) => {
      const res = await fetch(`${API}/api/public/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, ...extra }),
      })
      return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) }
    },
    [token],
  )

  const load = useCallback(async () => {
    if (!token) { setState('gone'); return }
    try {
      // The stored session rides along on the first call, so a trusted device
      // arrives with history already open rather than being asked again.
      const { ok, status, data } = await call({ session: readSession(token) })
      // 429 is "too many just now", not "no such page": showing Find your
      // page for it sent a patient whose link was fine hunting for another
      // (10-02). Keep what is on screen if there is something.
      if (status === 429) { setState((s) => (s === 'ok' ? s : 'busy')); return }
      if (!ok) { setState('gone'); return }
      setView(data as View)
      setState('ok')
    } catch {
      setState('error')
    }
  }, [token, call])

  useEffect(() => { load() }, [load])

  // Their background (10-17): the page behind the cards, plus the card
  // accents — CSS variables on <body> read by app/globals.css. Applied at
  // once when they pick; saved on their chart; gone when they leave the page.
  const savedBg = view && !view.locked && 'background' in view ? view.background ?? '' : ''
  const [bgOverride, setBgOverride] = useState<string | null>(null)
  const bg = bgOverride ?? savedBg
  const [pickingBg, setPickingBg] = useState(false)
  // Background picker: test charts only for now (records portalPreview).
  const preview = !!view && !view.locked && 'preview' in view && view.preview === true
  // Their text size on this device (app/my/TextSize.tsx) — every client, applied before sign-in too.
  const [textStep, setTextStep] = useTextSize()
  useEffect(() => {
    const look = backgroundFor(bg)
    if (!look) return
    const b = document.body
    b.dataset.bg = '1'
    b.style.setProperty('--pbg', look.css)
    b.style.setProperty('--pbg-wide', look.wide)
    b.style.setProperty('--accent', look.accent)
    return () => {
      delete b.dataset.bg
      b.style.removeProperty('--pbg')
      b.style.removeProperty('--pbg-wide')
      b.style.removeProperty('--accent')
    }
  }, [bg])
  const setBackground = useCallback(
    async (next: string) => {
      const before = bg
      setBgOverride(next)
      try {
        const { ok } = await call({ action: 'set-background', session: readSession(token), background: next })
        if (!ok) setBgOverride(before)
        return ok
      } catch {
        setBgOverride(before)
        return false
      }
    },
    [bg, call, token],
  )

  // Coming BACK to the portal — the back arrow (served from the browser's
  // page cache), or switching back to this tab — re-asks the server, so a
  // form they have just signed shows as signed instead of still waiting
  // (2026-09-25).
  useEffect(() => {
    // At most every 20 s: flicking between tabs reloaded the page each time,
    // and each reload counts against the link's hourly allowance.
    let last = Date.now()
    const again = () => {
      if (Date.now() - last < 20_000) return
      last = Date.now()
      load()
    }
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) again() }
    const onVisible = () => { if (document.visibilityState === 'visible') again() }
    window.addEventListener('pageshow', onShow)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('pageshow', onShow)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const sendCode = async (channel: 'sms' | 'email' = gateChannel) => {
    smsHandle.current = ''
    setGate('sending')
    setGateError('')
    setGateChannel(channel)
    try {
      const { ok, data } = await call({ action: 'code', channel })
      if (!ok) {
        // Say WHICH failure (10-06): one message for all three left patients
        // (and Eric) guessing whether to wait, switch, or call.
        const err = String(data?.error ?? '')
        setGateError(
          err === 'rate_limited'
            ? 'Too many codes have been sent for this page. Please wait an hour and try again, or call or text us.'
            : err === 'bad_number'
              ? data?.emailOk
                ? 'The mobile number we have for you can’t receive texts. Tap “email it to me instead”, and let us know your current number.'
                : 'The mobile number we have for you can’t receive texts. Please call or text us so we can update it.'
            : err === 'unavailable'
              ? channel === 'email'
                ? 'We do not have an email address for you. Use the text option, or call or text us.'
                : 'We do not have a mobile number for you. Use the email option, or call or text us.'
              : channel === 'sms'
                ? 'We could not text a code just now. Try “email it to me instead”, or call or text us.'
                : 'We could not send a code just now. Please call or text us.',
        )
        setGate('idle')
        return
      }
      setLast4(String(data.last4 ?? ''))
      setSentTo(String(data.sentTo ?? ''))
      setGate('entering')
    } catch {
      setGateError('We could not send a code just now. Please call or text us.')
      setGate('idle')
    }
  }

  // One tap, through Google (10-12): the browser proves it is not a robot,
  // the records server texts the number ON THE CHART (lib/googleSms.ts there).
  // Nothing to type; the number never comes to this page.
  const textCode = async () => {
    setGate('sending')
    setGateError('')
    setGateChannel('sms')
    try {
      const recaptchaToken = await robotCheckToken('portal-recaptcha')
      const { ok, data } = await call({ action: 'code', channel: 'sms', recaptchaToken })
      if (!ok || !data.handle) {
        const reason = String(data?.reason ?? '')
        setGateError(
          reason === 'quota'
            ? 'Text codes are paused for today. Please use email, or call or text us.'
            : reason === 'bad_number'
              ? 'The mobile we have for you can’t receive texts. Use email instead, and let us know your current number.'
              : `We could not text a code just now. Please use email, or call or text us.${data?.detail ? ` (${data.detail})` : ''}`,
        )
        setGate('idle')
        return
      }
      smsHandle.current = String(data.handle)
      setLast4(String(data.last4 ?? ''))
      setGate('entering')
    } catch (e) {
      setGateError(e instanceof Error ? e.message : 'We could not text a code just now.')
      setGate('idle')
    }
  }

  const unlock = async () => {
    setGate('checking')
    setGateError('')
    try {
      // A one-tap Google text: the server checks the code with Google.
      const handle = gateChannel === 'sms' ? smsHandle.current : ''
      const { ok, data } = await call(
        handle
          ? { action: 'unlock', handle, code, channel: 'sms', agreeTerms: agree }
          : { action: 'unlock', code, channel: gateChannel, agreeTerms: agree },
      )
      if (!ok) {
        setGateError('That code did not work. Check it and try again, or send a new one.')
        setGate('entering')
        return
      }
      // Saved first, then the page asks for itself again WITH the session —
      // which is also exactly what every later visit on this device does, so
      // the logged-in path is the same code as the returning path rather than
      // a second one that can drift.
      writeSession(token, String(data.session ?? ''))
      setGate('idle')
      setCode('')
      await load()
    } catch {
      setGateError('Something went wrong. Please try again.')
      setGate('entering')
    }
  }

  if (state === 'loading') {
    return <div className={card}><p className="text-gray-600">Loading your page&hellip;</p></div>
  }

  // No token at all, or one that no longer resolves. Both used to end at
  // "call us"; both are now the same question — which mobile or email do you
  // use with us — answered on the spot.
  if (state === 'gone') {
    return <FindMyPage />
  }

  if (state === 'busy') {
    return (
      <div className={card}>
        <h1 className="text-2xl font-semibold text-plum-900 mb-3" style={heading}>Please try again in a few minutes</h1>
        <p className="text-gray-700">
          Your page has been opened a lot in the last little while, so we are pausing it briefly to keep it
          safe. Nothing is wrong with your link — try again shortly, or call or text us.
        </p>
      </div>
    )
  }

  if (state === 'error' || !view) {
    return (
      <div className={card}>
        <h1 className="text-2xl font-semibold text-plum-900 mb-3" style={heading}>Something went wrong</h1>
        <p className="text-gray-700">
          We could not load your page just now. Please try again, or call or text us.
        </p>
      </div>
    )
  }

  // ── Locked: the link named the chart, the code says it is them ───────────
  //
  // This is the whole portal now, not a second gate on one section. The page
  // below never renders for somebody who has only got hold of a link.
  if (view.locked) {
    // Google phone sign-in when the chart has a mobile (10-12); the old
    // Twilio send only if this build has no Google config.
    const googleSms = phoneSignInConfigured && !!view.phoneLast4
    const canSms = googleSms || view.channels.sms
    const canEmail = view.channels.email
    const startSms = () => (googleSms ? textCode() : sendCode('sms'))
    return (
      <div className={card}>
        <h1 className="text-2xl font-semibold text-plum-900 mb-2" style={heading}>
          Your page
        </h1>
        {/* The pitch, not an apology. A code is worth typing for something,
            and this says what — without saying anything about the chart. */}
        <p className="text-sm text-gray-600 mb-5">
          Your treatment plan, your appointments and anything still to sign are inside. To
          keep them private we send a code first, to the number or address we already have
          for you.
        </p>
        {/* The invisible "not a robot" check for Google's texted code. */}
        <div id="portal-recaptcha" />

        {gate === 'entering' || gate === 'checking' ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-700">
              {gateChannel === 'email' ? (
                <>We sent a code to <strong className="text-plum-900">{sentTo}</strong>.</>
              ) : (
                <>We sent a code to the number ending <strong className="text-plum-900">{last4}</strong>.</>
              )}
            </p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-lg tracking-widest text-center"
            />
            <AgreeBox checked={agree} onChange={setAgree} />
            <button onClick={unlock} disabled={gate === 'checking' || code.length < 4 || !agree} className={primaryBtn}>
              {gate === 'checking' ? 'Checking…' : 'Open my page'}
            </button>
            <div className="flex flex-wrap gap-4">
              <button onClick={() => (gateChannel === 'sms' && googleSms ? textCode() : sendCode())} disabled={gate === 'checking'} className={quietBtn}>
                Send a new code
              </button>
              {gateChannel === 'sms' && canEmail && (
                <button onClick={() => sendCode('email')} disabled={gate === 'checking'} className={quietBtn}>
                  Not your number any more? Email it instead
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* SMS first whenever we have a mobile, and that is security
                rather than taste: the LINK usually arrives by email, so a
                code to the same inbox would put the door and its key in one
                place. */}
            {canSms && (
              <button onClick={startSms} disabled={gate === 'sending'} className={primaryBtn}>
                {gate === 'sending' ? 'Sending…' : 'Text me a code'}
              </button>
            )}
            {canEmail && (
              <button
                onClick={() => sendCode('email')}
                disabled={gate === 'sending'}
                className={canSms ? quietBtn : primaryBtn}
              >
                {canSms ? 'Or email it to me instead' : gate === 'sending' ? 'Sending…' : 'Email me a code'}
              </button>
            )}
            {!canSms && !canEmail && (
              /* Nothing on the chart to send to. The records app now refuses
                 to mint a link for one of these, so this is an older link
                 rather than a new mistake — and there is no self-serve way
                 out of it by design. */
              <p className="text-sm text-gray-700">
                We do not have a mobile or an email on file for this page, so we cannot send
                a code. Please call or text us{view.clinicPhone ? ` on ${view.clinicPhone}` : ''} and
                we will sort it out.
              </p>
            )}
          </div>
        )}

        {gateError && <p className="mt-3 text-sm text-plum-900 bg-cream-100 rounded-xl px-4 py-3">{gateError}</p>}

        <div className="mt-6">
          <LegalFooter links={view.legalLinks} />
        </div>
      </div>
    )
  }

  // ── Signed in, Terms not yet agreed (or changed since) ───────────────────
  if (view.termsNeeded) {
    const accept = async () => {
      setAgreeBusy(true)
      setGateError('')
      try {
        const { ok } = await call({ action: 'accept-terms', agreeTerms: true, session: readSession(token) })
        if (!ok) throw new Error('accept')
        await load()
      } catch {
        setGateError('Something went wrong. Please try again, or call or text us.')
      } finally {
        setAgreeBusy(false)
      }
    }
    return (
      <div className={card}>
        <h1 className="text-2xl font-semibold text-plum-900 mb-2" style={heading}>
          {view.termsNeeded.updated ? 'We have updated our terms' : 'One more step'}
        </h1>
        <p className="text-sm text-gray-600 mb-5">
          {view.termsNeeded.updated
            ? 'Please read and agree to our updated Terms of Service and Notice of Privacy Practices to open your page.'
            : 'Please read and agree to our Terms of Service and Notice of Privacy Practices to open your page.'}
        </p>
        <div className="space-y-3">
          <AgreeBox checked={agree} onChange={setAgree} />
          <button onClick={accept} disabled={!agree || agreeBusy} className={primaryBtn}>
            {agreeBusy ? 'Opening…' : 'Open my page'}
          </button>
        </div>
        {gateError && <p className="mt-3 text-sm text-plum-900 bg-cream-100 rounded-xl px-4 py-3">{gateError}</p>}
      </div>
    )
  }

  // Every form still to sign, by name, once each (12-12).
  const formsOwed = Array.from(new Set(view.consents.flatMap((c) => c.names)))
  const toDo =
    view.consents.length + (view.questionnaireNeeded ? 1 : 0) + (view.healthCheck ? 1 : 0) + (view.prepNow ? 1 : 0)

  // "Has anything changed?" — No records that they were asked and said so;
  // Yes opens their health history form already filled in (the grant rides
  // in the #fragment, after ?return=, and is used once by the form page).
  const answerHealth = async (changed: boolean) => {
    setBusy(changed ? 'health-update' : 'health-confirm')
    setLinkError('')
    try {
      const { ok, data } = await call({
        action: changed ? 'health-update' : 'health-confirm',
        session: readSession(token),
      })
      if (!ok || (changed && !data.url)) {
        setLinkError('We could not do that just now. Please try again, or call or text us.')
        return
      }
      if (changed) {
        window.location.href = `${withReturn(String(data.url))}${data.grant ? `#g=${data.grant}` : ''}`
        return
      }
      await load()
    } catch {
      setLinkError('We could not do that just now. Please try again, or call or text us.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-4">
      <div className="portal-onbg px-1 flex items-start justify-between gap-3">
        <h1 className="text-3xl font-semibold text-plum-900" style={heading}>
          Hello{view.firstName ? `, ${view.firstName}` : ''}
        </h1>
        {/* Sign out (10-02): a shared or borrowed phone should not stay signed
            in (sessions never expire since 10-31). Ends the session on the server too, then this
            device asks for a code again. */}
        <button
          onClick={async () => {
            const s = readSession(token)
            try {
              await call({ action: 'sign-out', session: s })
            } catch {
              /* forgotten here regardless */
            }
            forgetSession(token)
            setCode('')
            setGate('idle')
            await load()
          }}
          className={quietBtn + ' shrink-0 mt-2'}
        >
          Sign out
        </button>
      </div>

      {/* Their own background (10-17) — test charts only until Dr. David
          OKs it (records clients.portalPreview). Text size: every client. */}
      {preview &&
        (pickingBg ? (
          <BackgroundPicker value={bg} onChange={setBackground} onClose={() => setPickingBg(false)} />
        ) : (
          <button type="button" onClick={() => setPickingBg(true)} className={'portal-onbg ' + quietBtn + ' px-1 font-semibold'}>
            🎨 Your background
          </button>
        ))}
      <TextSize step={textStep} onChange={setTextStep} />

      {/* Staying signed in: open in Safari / Add to Home Screen (10-03). */}
      <PortalTips />

      {/* Back from paying for a package (10-26). */}
      <PaidNotice />

      {/* Order (10-20, Eric): what is waiting on them first (medication holds,
          to-dos, photo requests), then their own things, then the clinic's
          (real results, our packages). */}
      {/* Talk to your doctor — time sensitive (10-16): medications to pause
          before a treatment. First of all, because it has the earliest
          deadline on the page. */}
      {view.medHolds && view.medHolds.length > 0 && (
        <PortalMedHolds holds={view.medHolds} token={token} session={session} />
      )}

      {/* ── Still to do ───────────────────────────────────────────────────
          First when there is anything, because it is the only part of this
          page with a deadline attached to it. Absent entirely when there is
          nothing — an empty "nothing to do" card is noise on every visit. */}
      {toDo > 0 && (
        // Forms owed (12-12, Eric): orange, the forms named under the title,
        // and open on arrival — it is what they came to the page to do.
        <Section
          title="Before your next visit"
          badge={`${toDo} to do`}
          urgent
          warn={formsOwed.length > 0}
          note={formsOwed.length > 0 ? `We need these forms signed: ${formsOwed.join(' · ')}` : undefined}
          defaultOpen={formsOwed.length > 0}
        >
          <p className="text-sm text-gray-600 mb-4">
            {toDo === 1 && view.prepNow
              ? 'A few minutes of reading now saves a rescheduled visit.'
              : 'A couple of minutes on your phone, and there is nothing to fill in when you arrive.'}
          </p>
          <div className="space-y-2">
            {view.questionnaireNeeded && (
              <p className="text-sm text-gray-700">
                Your health history — we will text or email you the form.
              </p>
            )}
            {view.consents.map((c) => (
              <a
                key={c.url}
                href={withReturn(c.url)}
                className="block w-full text-center bg-brand-600 hover:bg-brand-700 text-white text-base font-semibold px-6 py-4 rounded-xl transition-colors"
              >
                Read and sign: {c.names.join(' · ')}
              </a>
            ))}
            {view.healthCheck && (
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="text-base font-semibold text-gray-900">
                  Has anything changed in your health history
                  {view.healthCheck.since && shortDate(view.healthCheck.since)
                    ? ` since ${shortDate(view.healthCheck.since)}`
                    : ''}
                  ?
                </p>
                <p className="mt-1 text-sm text-gray-600">
                  New medications, allergies, conditions, a pregnancy, a procedure — anything at all.
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button onClick={() => answerHealth(false)} disabled={busy !== ''} className={primaryBtn}>
                    {busy === 'health-confirm' ? 'Saving…' : 'No changes'}
                  </button>
                  <button
                    onClick={() => answerHealth(true)}
                    disabled={busy !== ''}
                    className="w-full border border-brand-600 text-brand-700 hover:bg-brand-50 text-base font-semibold px-6 py-4 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {busy === 'health-update' ? 'Opening…' : 'Yes, update it'}
                  </button>
                </div>
              </div>
            )}
            {/* Preparation that has already started (10-09) — backs up the
                reminder email for anyone who never opened it. */}
            {view.prepNow && (
              <SiteLink
                href={view.prepNow.url}
                className="block rounded-xl border border-brand-600 p-4 hover:bg-brand-50 transition-colors"
              >
                <span className="block text-base font-semibold text-gray-900">
                  Start preparing for {view.prepNow.treatment} &rarr;
                </span>
                <span className="block mt-1 text-sm text-gray-600">
                  Your visit on {longDate(view.prepNow.date)} — some things need to stop a week or more before.
                </span>
              </SiteLink>
            )}
            {linkError && busy === '' && view.healthCheck && (
              <p className="text-sm text-red-700">{linkError}</p>
            )}
          </div>
        </Section>
      )}

      {/* Photos the clinic is waiting on.
          Near the top, above the plan, because it is the one thing on this
          page somebody else is waiting for — everything else is theirs to
          read whenever. It also makes "check your page" a real instruction:
          an email from three weeks ago is not somewhere a patient can be
          sent, and this is why Eileen can text four words instead of
          re-sending a link. */}
      {(view.photoRequests ?? []).map((r) => (
        <Section key={r.url} title="Could you send us a photo?" badge="Waiting on you" urgent>
          <p className="text-sm text-gray-600 mb-4">
            It has been {r.label}
            {r.procedureName ? ` since your ${r.procedureName}` : ""}. A couple of photos lets
            your provider see how it is settling — it takes a minute on your phone, and they
            go straight onto your record.
          </p>
          {r.slots.length > 0 && (
            <p className="text-sm text-gray-600 mb-4">
              We will ask for {r.slots.length}: {r.slots.join(', ')}.
            </p>
          )}
          <a href={r.url} className={primaryBtn + ' text-center block'}>
            Take the photos
          </a>
        </Section>
      ))}

      {/* ── Send us something (10-21) ─────────────────────────────────
          Photos of a concern, or a document — records /api/public/portal-upload,
          behind this session. Only Eileen is told. */}
      {session && <SendUsSomething token={token} session={session} clinicPhone={view.clinicPhone ?? ''} />}

      {/* ── What is booked ────────────────────────────────────────────── */}
      <Section title="Your appointments" badge={view.upcoming.length ? `${view.upcoming.length} booked` : undefined}>
        {view.upcoming.length === 0 ? (
          <>
            <p className="text-sm text-gray-700 mb-4">Nothing booked at the moment.</p>
            <button
              onClick={openBooking}
              className="inline-block bg-brand-600 hover:bg-brand-700 text-white text-base font-semibold px-8 py-4 rounded-xl transition-colors"
            >
              Book an appointment
            </button>
          </>
        ) : (
          <div className="space-y-4">
            {view.upcoming.map((a) => (
              <div key={`${a.date}-${a.start}`} className="border-l-2 border-brand-600 pl-4">
                <p className="text-base font-medium text-gray-900">{longDate(a.date)}</p>
                <p className="text-base text-gray-900">{to12h(a.start)} &ndash; {to12h(a.end)}</p>
                <p className="text-sm text-gray-700 mt-1">{a.treatment}</p>
                <p className="text-sm text-gray-600">with {a.provider}</p>
                {/* Every appointment carries one now. It used to be only the
                    self-booked ones, because `cancelToken` was minted at
                    booking — so an appointment the clinic put in the diary
                    over the phone offered no way to move it, which is the one
                    thing this page is opened to do. The records API mints a
                    token for any that lack one when it serves this page. */}
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  {a.prepUrl && (
                    <SiteLink href={a.prepUrl} className="text-sm font-medium text-brand-600 hover:text-brand-700">
                      How to prepare &rarr;
                    </SiteLink>
                  )}
                  {a.manageUrl && (
                    <a href={a.manageUrl} className="text-sm text-brand-600 hover:text-brand-700">
                      Reschedule or cancel &rarr;
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── The plan ──────────────────────────────────────────────────── */}
      {view.plan.length > 0 && (() => {
        /** The first step that has not happened yet — the only live one. */
        const nextIdx = view.plan.findIndex((s) => !s.done);
        const next = nextIdx >= 0 ? view.plan[nextIdx] : null;
        return (
        <Section title="Where we are going">
          {/* "Discussed", never "agreed". This is a clinical conversation
              written down, not a contract, and the wording is the whole
              difference between the two. */}
          {/* "Discussed, not booked" is the whole premise of this list, and it
              stops being true the moment one of them IS booked. Saying it
              anyway next to a step the patient has already made an
              appointment for reads as the page not knowing. */}
          <p className="text-sm text-gray-600 mb-5">
            {next?.scheduled
              ? 'What we discussed for the months ahead. The next one is already in the diary — the rest we adjust as we go.'
              : 'What we discussed for the months ahead. Nothing here is booked or fixed — we adjust as we go.'}
          </p>
          {/* Everything on this list except ONE step is a conversation about
              next year. The live one is the first that has not happened yet:
              it is the only one that can be scheduled, the only one worth
              telling somebody how to book, and — once it is booked — the only
              one carrying a green pill. Every step after it says nothing at
              all, which is what stops a five-step plan reading as five things
              to chase. */}
          <ol className="space-y-5">
            {view.plan.map((s, i) => (
              <li key={i} className="flex gap-4">
                <span
                  className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold ${
                    s.done
                      ? 'bg-brand-600 text-white'
                      : s.scheduled
                        ? 'border-2 border-brand-600 text-brand-700'
                        : 'border border-gray-300 text-gray-500'
                  }`}
                >
                  {s.done ? '✓' : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${s.done ? 'text-gray-500' : 'text-gray-900'}`}>
                    {s.title}
                  </p>
                  {/* Stacked treatments sit under the first one, inside the
                      SAME numbered step — one visit, several things done at
                      it. Numbering them separately would read as extra trips,
                      and a plan that looks longer than it is gets declined. */}
                  {(s.also ?? []).map((t, j) => (
                    <p
                      key={j}
                      className={`font-medium ${s.done ? 'text-gray-500' : 'text-gray-900'}`}
                    >
                      <span className="text-gray-400 mr-1" aria-hidden>
                        +
                      </span>
                      {t}
                    </p>
                  ))}
                  {(s.also ?? []).length > 0 && (
                    <p className="text-xs text-gray-500 mt-0.5">Together, in one visit</p>
                  )}
                  {/* Beside the timing rather than under the title, because
                      "January 2027" and "scheduled" are the same fact told
                      two ways, and reading them apart is what made the
                      patient work it out. No date here on purpose — the plan
                      has never carried one, and the real one is in Your
                      appointments above. */}
                  <div className="flex flex-wrap items-center gap-2">
                    {s.timing && <p className="text-sm text-gray-600">{s.timing}</p>}
                    {i === nextIdx && s.scheduled && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-brand-600 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                        Scheduled
                      </span>
                    )}
                  </div>
                  {/* How to book, on the one step that can be booked.
                      Not a button: self-booking cannot reach a date this far
                      out, and a button that fails is worse than a sentence
                      that works. Not repeated down the list either — five
                      "get in touch" lines reads as five things owed. */}
                  {i === nextIdx && !s.scheduled && (
                    <p className="mt-1 text-sm text-gray-700">
                      Ready when you are — call or text us
                      {view.clinicPhone ? (
                        <>
                          {' on '}
                          <a
                            href={`tel:${view.clinicPhone.replace(/\D/g, '')}`}
                            className="font-semibold text-brand-700 hover:text-brand-800"
                          >
                            {view.clinicPhone}
                          </a>
                        </>
                      ) : null}{' '}
                      and we will find a time.
                    </p>
                  )}
                  {s.note && <p className="text-sm text-gray-700 mt-1">{s.note}</p>}
                  {s.walkthroughUrl && (
                    <a
                      href={s.walkthroughUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-2 text-sm font-medium text-brand-600 hover:text-brand-700"
                    >
                      ▶ Watch Dr. David explain this &rarr;
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {/* No booking button here any more.
              A plan runs years out — five steps, the last of them a long way
              past any diary the clinic keeps open — so "book your next visit"
              under a list of five was an invitation to try to book something
              nobody can book yet, five times over. What is bookable is the
              NEXT one, and that is handled on the step itself. "Your
              appointments" above still has a Book button when there is
              nothing in the diary at all. */}
        </Section>
        );
      })()}

      {/* Packages, deposits & quotes the clinic sent from the chart (10-13). */}
      {view.account && view.account.length > 0 && (
        <PortalAccount items={view.account} token={token} session={session} />
      )}

      {/* Dr. David's videos — walkthroughs he recorded in Visage Clinical:
          the AI photo consult and the real-photo journey, in ONE card (to
          the patient both are "a video from Dr. David"), each labelled. A new
          video is ADDED, never replaces one: newest first as the big button,
          older ones dated underneath (10-02, Eric). First among the photo
          sections: it is what the text they just got points at. */}
      {(view.photoConsults ?? []).length > 0 && (() => {
        const [latest, ...older] = view.photoConsults!
        return (
          <Section title="Your videos from Dr. David" badge={`${view.photoConsults!.length}`}>
            <div className="mb-4">
              <p className="text-sm font-semibold text-gray-900">{videoLabel(latest)}</p>
              {videoTitle(latest) && <p className="text-sm text-gray-700">{videoTitle(latest)}</p>}
              <p className="text-sm text-gray-600 mt-1">{videoNote(latest)}</p>
            </div>
            <ConsultVideo v={latest} watchClass={primaryBtn} />
            {older.length > 0 && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Earlier videos</p>
                <ul className="divide-y divide-gray-100">
                  {older.map((v) => (
                    <EarlierVideo
                      key={v.url}
                      v={v}
                      label={videoLabel(v)}
                      title={videoTitle(v)}
                      note={videoNote(v)}
                      watchClass={primaryBtn}
                    />
                  ))}
                </ul>
              </div>
            )}
          </Section>
        )
      })()}

      {/* Your progress — their own photos, first & latest or every one. */}
      {view.journey && view.journey.points.length > 0 && (
        <Section title="Your progress">
          <p className="text-sm text-gray-600 mb-4">
            Your photos from each visit, oldest to newest. Pick an angle to compare the same view over
            time. Only you can see these — they are part of your record with us.
          </p>
          <PortalJourney journey={view.journey} load={photoLoader} />
          <PortalShare
            journey={view.journey}
            share={view.journeyShare ?? null}
            load={photoLoader}
            token={token}
            session={readSession(token)}
            onChanged={load}
          />
        </Section>
      )}

      {/* Your before-and-after photos — the photo & marketing authorization.
          Eileen used to have to ask in the chair; here the patient decides on
          their own time, or she texts "it's on your page". Optional, so it is
          its own card and never under "Before your next visit". Gone once
          signed. */}
      {view.photoAuth && !view.photoAuth.signed && (
        <Section title="Your before-and-after photos">
          <p className="text-sm text-gray-600 mb-4">
            With your permission, we may share your before-and-after photos to help others see
            what is possible. You choose how: privately only (consultations and private links),
            everywhere including our website and social media, or not at all. Your full name is
            never shown, and you can change or withdraw your choice at any time. Entirely
            optional, and it makes no difference to your care.
          </p>
          <button onClick={() => openLink('marketing-consent')} disabled={busy !== ''} className={primaryBtn}>
            {busy === 'marketing-consent' ? 'Opening…' : 'Read the authorization'}
          </button>
          {linkError && <p className="mt-3 text-sm text-plum-900">{linkError}</p>}
        </Section>
      )}

      {/* "Not at this time" (records 11-01, Eileen): the form said they can
          change their mind here, so the door stays open — quietly. Level 1 / 2
          patients never see this. */}
      {view.photoAuth?.signed && view.photoAuth.level === 'none' && (
        <Section title="Your before-and-after photos">
          <p className="text-sm text-gray-600 mb-4">
            You chose not to share your photos for now — they stay in your medical record only.
            Changed your mind? You can choose to share them privately (consultations and private
            links) or everywhere, including our website and social media. Entirely optional.
          </p>
          <button onClick={() => openLink('marketing-consent')} disabled={busy !== ''} className={primaryBtn}>
            {busy === 'marketing-consent' ? 'Opening…' : 'Changed your mind? Read the authorization'}
          </button>
          {linkError && <p className="mt-3 text-sm text-plum-900">{linkError}</p>}
        </Section>
      )}

      {/* Share your story.
          Eileen had to remember to ask, chart by chart, at the moment she is
          busiest. The person best placed to decide is the patient reading
          their own plan and looking at what has changed — so it is offered
          here, on their own time, and she stops being the bottleneck.

          Authorization first, recording second, the same order staff follow.
          Filming a testimonial before somebody has agreed to it being used is
          collecting footage you have no right to. */}
      {view.testimonial && (
        <Section title="Share your story">

          {view.testimonial.sent.length > 0 && (
            <p className="text-sm text-gray-600 mb-3">
              {view.testimonial.sent.length === 1
                ? `Thank you — we have your video${view.testimonial.sent[0] ? ` from ${shortDate(view.testimonial.sent[0])}` : ''}.`
                : `Thank you — we have ${view.testimonial.sent.length} videos from you${
                    view.testimonial.sent[0] ? `, the most recent from ${shortDate(view.testimonial.sent[0])}` : ''
                  }.`}
            </p>
          )}

          {!view.testimonial.signed ? (
            <>
              <p className="text-sm text-gray-600 mb-4">
                If you are happy with how things are going, a short video helps someone else
                decide. First there is a one-page authorization to read and sign — nothing is
                ever used without it, and you can withdraw it at any time.
              </p>
              <button onClick={() => openLink('video-consent')} disabled={busy !== ''} className={primaryBtn}>
                {busy === 'video-consent' ? 'Opening…' : 'Read the authorization'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600 mb-4">
                {view.testimonial.sent.length > 0
                  ? 'Happy to record another? A minute is plenty, filmed on your own phone.'
                  : 'A minute is plenty, filmed on your own phone, whenever suits you. You can watch it back and record it again before anything is sent.'}
              </p>
              <button onClick={() => openLink('testimonial-link')} disabled={busy !== ''} className={primaryBtn}>
                {busy === 'testimonial-link' ? 'Opening…' : 'Record a video'}
              </button>
            </>
          )}

          {linkError && <p className="mt-3 text-sm text-plum-900">{linkError}</p>}
        </Section>
      )}

      {/* Booking, in the portal rather than off it.
          The widget already knows who this is, so there is no form to fill in
          and no code to wait for: the session it carries IS the proof, and it
          is a stronger one than the text the booking form would otherwise
          send. Rendered only once asked for, so the page still opens on the
          plan rather than on a treatment picker. */}
      {booking && (
        <div ref={bookingRef}>
          <BookTreatment portal={{ token, session: readSession(token) }} />
        </div>
      )}

      {/* Every form they signed, as signed — view / print (10-16). */}
      {view.signedForms && view.signedForms.length > 0 && (
        <SignedForms forms={view.signedForms} token={token} session={session} />
      )}

      {view.history && (
        <Section title="History and aftercare instructions">

          {view.history.visits.length === 0 ? (
            <p className="text-sm text-gray-700">Nothing recorded yet — your first visit is still to come.</p>
          ) : (
            <ul className="space-y-3">
              {view.history.visits.map((v, i) => (
                <li key={i} className="flex justify-between gap-4 border-b border-gray-100 pb-3 last:border-0">
                  <span className="min-w-0">
                    <span className="block text-gray-900">{v.treatment}</span>
                    <span className="block text-sm text-gray-600">with {v.provider}</span>
                    {v.afterCareUrl && (
                      <SiteLink href={v.afterCareUrl} className="inline-block mt-1 text-sm font-medium text-brand-600 hover:text-brand-700">
                        Aftercare instructions &rarr;
                      </SiteLink>
                    )}
                  </span>
                  <span className="shrink-0 text-sm text-gray-600">{pastDate(v.date)}</span>
                </li>
              ))}
            </ul>
          )}

          {view.history.consents.length > 0 && (
            <>
              <h3 className="text-sm font-semibold text-gray-900 mt-6 mb-2">Forms you have signed</h3>
              <ul className="space-y-1.5">
                {view.history.consents.map((c, i) => (
                  <li key={i} className="flex justify-between gap-4 text-sm">
                    <span className="min-w-0 text-gray-700">{c.names.join(' · ')}</span>
                    {c.signedAt && (
                      <span className="shrink-0 text-gray-500">
                        {new Date(c.signedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="text-xs text-gray-500 mt-5">
            Need your photos or treatment notes? Ask us — they are part of your medical record
            and we will go through them with you.
          </p>
        </Section>
      )}

      {/* Real results from our clients — albums the clinic sent (10-11). */}
      {view.realResults && view.realResults.length > 0 && (
        <RealResults albums={view.realResults} token={token} session={session} learnMore={learnMore} />
      )}

      {/* Our packages (10-17) — the clinic's catalogue; every client since 10-18. */}
      {view.ourPackages && view.ourPackages.length > 0 && (
        <OurPackages
          packages={view.ourPackages}
          phone={view.clinicPhone ?? ''}
          buy={view.payEnabled && session ? { token, session } : null}
          focus={focusPackage}
        />
      )}

      {/* ── The clinic's own buttons ────────────────────────────────
          Whatever the clinic would otherwise have typed into a text message:
          book, leave a review, the services site, a number to tap. Editable in
          Settings, so the list changes without a deploy. */}
      {view.links.length > 0 && (
        <Section title="Useful links">
          <div className="space-y-2">
            {view.links.map((l) => (
              <SiteLink
                key={l.href + l.label}
                href={l.href}
                className="flex items-center gap-3 w-full border border-gray-200 hover:border-brand-600 rounded-xl px-5 py-4 transition-colors"
              >
                <span className="text-xl shrink-0" aria-hidden>{l.emoji}</span>
                <span className="font-medium text-gray-900">{l.label}</span>
              </SiteLink>
            ))}
          </div>
        </Section>
      )}

      {/* ── Reaching a person ─────────────────────────────────────────── */}
      <Section title="Questions?">
        {view.clinicPhone ? (
          <p className="text-gray-700">
            Text or call us on{' '}
            <a href={`tel:${view.clinicPhone.replace(/\D/g, '')}`} className="font-semibold text-plum-900 hover:text-brand-700">
              {view.clinicPhone}
            </a>
            .
          </p>
        ) : (
          <p className="text-gray-700">Give us a call or a text any time.</p>
        )}
        {/* Text / Call pills on a phone (10-17, Eric) — one tap instead of
            copying the number. sms: and tel: with the US country code. */}
        {view.clinicPhone && (
          <div className="mt-3 flex flex-wrap gap-2 sm:hidden">
            <a href={`sms:+1${view.clinicPhone.replace(/\D/g, '').slice(-10)}`} className={pill}>💬 Text</a>
            <a href={`tel:+1${view.clinicPhone.replace(/\D/g, '').slice(-10)}`} className={pill}>📞 Call</a>
          </div>
        )}
        {/* From settings, not hardcoded. A clinic that moves should not need a
            deploy to stop sending patients to the old address. */}
        {view.clinicAddress && (
          <p className="text-sm text-gray-600 mt-3">{view.clinicAddress}</p>
        )}
        {/* Directions (10-17): the clinic's Google Maps place. ⚠ A hardcoded
            link — if the clinic ever moves, change CLINIC_DIRECTIONS_URL too. */}
        <div className="mt-2">
          <a href={CLINIC_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className={pill}>📍 Directions</a>
        </div>
      </Section>

      <p className="portal-onbg text-center text-xs text-gray-500 px-4">
        This page is yours — keep the link. It stays up to date on its own.
      </p>

      <LegalFooter links={view.legalLinks} />
    </div>
  )
}

/** Privacy, Terms and whatever else the clinic lists in Settings. Quiet, at
 *  the bottom, present for the person who goes looking. The clinic's own
 *  Privacy notice and Terms are always there (10-11); Settings adds more. */
function LegalFooter({ links: extra }: { links?: PortalLink[] }) {
  const own: PortalLink[] = [
    { label: 'Notice of Privacy Practices', href: '/privacy', emoji: '' },
    { label: 'Terms of Service', href: '/terms', emoji: '' },
  ]
  const links = [...own, ...(extra ?? []).filter((l) => !/\/(privacy|terms)(#|$)/.test(l.href))]
  return (
    <p className="portal-onbg text-center text-xs text-gray-400 px-4 pb-2">
      {links.map((l, i) => (
        <span key={l.href}>
          {i > 0 && <span className="mx-1.5">·</span>}
          <SiteLink href={l.href} className="hover:text-gray-600 underline">
            {l.label}
          </SiteLink>
        </span>
      ))}
    </p>
  )
}
