# Magnolia Skin Center — Services Site: Project Status

_Last updated: 2026-09-20_

Public marketing / services site for Magnolia Skin Center (Burbank, CA). Browse all
treatments, search by concern, watch per-treatment videos, read pre-treatment &
after-care guides, and book a complimentary video consultation.

**Related docs:** [`README.md`](../README.md) (dev/deploy quickstart) ·
[`docs/ACCESSIBILITY-CHECKLIST.md`](ACCESSIBILITY-CHECKLIST.md) (WCAG 2.2 AA audit).

---

## 2026-12-04 — `/links` (Instagram link in bio) + portal light/dark

- **`/links`** — public, indexable, in the sitemap. Plum header + cream page, big phone-first
  buttons. Edited in **/admin → Link in bio** (top section): ↑/↓ to reorder, ✕ to remove,
  "+ 💬 Text us" / "+ 📞 Call us" build `sms:` / `tel:` from the Main footer phone. Stored as
  `serviceLinks/config.bioLinks`; until the first save it shows `DEFAULT_BIO_LINKS`
  (`lib/types.ts`). Only `https://`, `/path`, `sms:`, `tel:`, `mailto:` are shown
  (`isSafeBioUrl`). A save revalidates `/links`. Commit `f0f7e73`.
- **Patient portal light/dark** — ☀/☾ in the header of `/my` and `/journey`
  (`components/PortalTheme.tsx`): dark by default, picked per device (localStorage
  `msc_portal_theme`), applied before paint. Light = `.portal-dark` removed from the wrapper
  (always `.portal`). Commit `88abfd3`. (Its first rollout failed on a Google Fonts fetch in
  the builder; a forced re-rollout went through.)

---

## 2026-11-19 — `/packages` is the REAL page now (the hard-coded prices are gone)
- **What:** `app/packages/page.tsx` reads records **`/api/public/packages`** (ISR, every 60 s):
  every package that is **Offered** + ticked **🌐 Show on the website** in records → Packages,
  not past its **Show until** day, **★ Holiday specials first**. Build/edit a package there →
  it is on this page within a minute. No code change, no rollout.
- **Each card** (`app/packages/PackageCard.tsx`, like the portal's Our packages): name, price,
  "4 visits · $300 a visit", summary, **Learn more** (YouTube + the Markdown deep dive),
  **💬 Text Eileen to start** (Messages opens "Hi Eileen! I'd like to start the … package
  ($1,200).") — **no Stripe: "you pay at your first visit"** (Eric 11-19) — Ask a question · 📞.
- **Feed down or nothing ticked:** "Our current packages are being updated — 💬 Text Eileen"
  (a flyer scan never lands on a blank page).
- Still noindex + robots disallow (unlisted). Checked end to end locally (records emulator →
  this page): special first, unticked left out, Learn more + video, phone width.

---

## 2026-11-09 — `/packages` PLACEHOLDER (UNLISTED) for the Burbank street-event flyer
- **Why:** the club flyer (2.25 × 4 in, printed 11-10) has a QR code to
  `https://services.magnoliaskincenter.com/packages` — "Explore our clinical treatment
  packages · Holiday Specials". The real page wasn't ready, so this stops a scan landing on a 404.
- **What:** `app/packages/page.tsx` — the three specials **hard-coded in the flyer's own
  words**: PRX Glow & Laser (PRX Plus or PRX C · 4 treatments · $1,200 · includes 2 Micro
  Lasers), NAD+ Cellular Injections (10 · $600), Vitamin B12 Boosts (10 · $250), prices from
  the records app's Packages tab on 11-09; per-visit price; **💬 Text us about this** (Messages
  opens with "Hi! I saw the Holiday Special for … on your flyer"), **📞 Call**, Book a
  consultation. noindex + robots disallow. LIVE 11-09 (forced rollout).
- **⚠ Prices are in the code** — if Eileen changes them in the Packages tab before the real
  page lands, change them here too and roll out.
- **Next (a couple of weeks):** the real page reads the records Packages tab — per-package
  "Show on website" + "Holiday special" ticks + a "Show until" date (a public, PHI-free
  records endpoint for the catalogue). Then drop the hard-coded list.

## 2026-11-07 — `/build-your-journey` (UNLISTED): Agnes RF Targeted face/body pricing map
- **What:** tap an area (or its label) on a face or body line drawing → blurb + price +
  **Add to total**; packages list; a 💡 "X covers … for less — save $Y / Switch" hint; 1/2/3
  sessions (× price, less the package discount, default 15%); sticky running total;
  **💬 Text us this plan** = `sms:` to `mainFooter.phone` with the list + estimate.
- **📸 Use my photo:** front camera + the records app's head-and-shoulders guide (same 92×160
  frame as records `components/CameraSilhouette.tsx`), then the dotted areas draw over the
  client's own face. **The photo is never uploaded or stored** — page memory only, gone on
  refresh; "Choose a photo" fallback. Keep it that way: an upload would make it PHI.
- **Files:** `config/targetedAreas.ts` (areas, shapes, labels, packages, default prices +
  drafted blurbs; names match the records "Which one?" list), `components/TargetedBuilder.tsx`,
  `app/build-your-journey/page.tsx`, `/admin` → "Build Your Journey — Agnes RF Targeted
  pricing" (`components/TargetedPricingEditor.tsx`; stored as `serviceLinks/config.targetedPricing`;
  blank price = "Priced at consultation"; saves revalidate the page).
- **Unlisted:** `robots: noindex`, in `robots.ts` disallow, not in the sitemap, no links to it.
  To launch: drop the noindex + robots line, add to sitemap, link from the Targeted page.
- **Waiting on Eileen:** edit the drafted blurbs + confirm prices in /admin (defaults: Upper
  Eyes $1,200, Full Lower Face $5,500, Nose Lift at consultation; several packages cost MORE
  than their parts on her sheet — the 💡 hint only fires when a package is cheaper).
- **Not yet tested:** the live camera on a real phone (the browser pane blocks cameras; the
  photo overlay itself was checked with a stand-in image). Phone labels are small (~7px) —
  labels and areas are both tap targets.
- Commit `783b028`. Later 11-07 (Eric): body labels widened (`f206406`); **layout** = plan in a sticky side panel on a computer (with the tapped area), one-line CLOSED-by-default plan bar on a phone (`edda8e0`); **booking** = Text Us + Book a Video Call in the header (`mainFooter.bookingUrl`), a "Not sure which areas?" InlineConsultCTA, and "Or book a free video consultation" under the plan.

## 2026-10-04 — `/booking` is THE booking page
- `/bookingpreview`'s page moved to **`/booking`** (video consult button +
  `BookTreatment`, which hides itself while the records app's "Let patients
  book online" switch is off). Indexed, canonical `/booking`, in the sitemap,
  revalidated by `/api/revalidate`.
- **`/bookings`** (printed material + Google Business Profile) and
  **`/bookingpreview`** → **308 to `/booking`** in `next.config.mjs`, query
  string kept (`?treatment=`, `?c=`). EXACT paths only: `/bookings/manage` and
  `/bookings/cancel` are real pages that confirmation emails link — never add
  a `/bookings/:path*` redirect.
- Internal links point at `/booking`; records app `PUBLIC_BOOKING_URL` too
  (records `c5ae156`). Verified live 10-04: both redirects 308, `/booking`
  200 without noindex, `/bookings/manage` 200.
- Commits `30f9c6c` (page move only — a git slip), `5ef941d` (redirects +
  links), `86cf53a` (indexable page).

## 0. Newest first — 2026-09-16 → 09-20

### The angle diagram on /photos, and the convention behind it (2026-09-20)

A patient holding a phone at arm's length has never heard "Right 45°", and a
guessed angle is worse than no photograph — it lands in the comparison row
beside the one staff took, where the whole point is that the two are the same
view. So each angle now carries a diagram of a head seen from above, with the
camera below it, plus the instruction in words.

⚠️ **THE CONVENTION, confirmed with Eric on 2026-09-20:** "Right 45°" means
the patient's **RIGHT side faces the camera** — the aesthetics standard, and
what the clinic's own Before photos are shot to. To show their right cheek the
patient turns towards their **LEFT** shoulder. **Changing this silently
mismatches every before/after pair.** Phrased as "towards your left shoulder"
rather than "to your left": a shoulder is a thing you can find, a direction is
one you work out while looking at a mirrored preview of yourself.

Seen from above with the face pointing at the camera, **the patient's right is
on the LEFT of the picture** — true, and the single most confusing thing about
the drawing. It is now labelled **R** and **L**, counter-rotated so they stay
upright, and they are what makes the diagram self-checking: for Right 45° you
can watch R swing down towards the camera, and at Right 90° it faces it
squarely.

🪤 **The arrow was wrong when first shipped, and it was reported before the
geometry was.** The head rotates counter-clockwise on screen for a right-side
shot (`rotate(-45)`, nose measured to bottom-right) but the arrow swept
clockwise. It was also drawn over the top of the head — the crown, which
travels *opposite* to the face, so even drawn correctly it contradicts the
thing it describes. It now traces where the **nose** goes: from the camera
line round to where the face lands.

Verified by measuring in the browser rather than reading the picture —
`getScreenCTM()` on the nose tip, and a cross-product on the arc to get its
sweep direction. Both are worth redoing if this drawing is ever touched.

---

This site is no longer only marketing. It now hosts three patient surfaces that
talk to the records app's public API from the browser (never through this
site's server — see §5, that boundary is what keeps this project out of HIPAA
scope).

### `/my` — the patient portal, now behind a login

The link is no longer the credential. `?t=<32 hex>` says WHICH chart; a texted
or emailed code says it is them; a 90-day device session means that happens
once per device. A forwarded email or a screenshot opens nothing.

- Everything is behind it — the old "treatment history behind a separate code"
  tier is gone, and `prefill` moved behind it too (it was handing the name,
  mobile and address on a chart to any link holder).
- **SMS is the default whenever the chart has a mobile.** That is security, not
  taste: staff send the LINK by email, so emailing the code as well puts the
  door and its key in one inbox.
- **Booking happens inside the portal.** The widget is embedded with the
  session, which the records app accepts INSTEAD of a texted code — the portal
  code already went to the contact on the chart, which is a stronger proof.
- Cards: a photo request when one is outstanding, the plan, appointments,
  "Share your story" (video testimonial, self-serve), treatment history, clinic
  links, legal links.
- `/my` with no token, or a dead one, shows **Find your page** — prove a mobile
  or an email and the browser walks in. Zero charts and TWO charts on one
  number say the identical thing.

### `/photos/[token]` — follow-up photos from the patient

One angle at a time, front camera, mirrored preview and an **unmirrored file**
(a flipped clinical photo compares the wrong side). Cropped to **9:16** at
capture, verified against a 1920×1080 landscape camera → 608×1080. Each angle
uploads as it is taken, so giving up halfway still leaves the clinic something.

### `/terms` — editable

Hand-written privacy page beside it stays as-is; terms are the clinic's own
policy and Eileen edits them in `/admin` without a deploy. Ships with a
developer's draft, **clearly marked for a lawyer to review**. Saving revalidates
the page.

### Booking widget

- First question is now **"This is my first visit"** vs **"I'm an existing
  patient — log in to my page"**, with a quiet third option for a returning
  patient who cannot get a code (a failed login must not become a lost
  booking).
- "Been here before?" identifies by **mobile or email**; an emailed code
  issues no verified-phone token, so booking still asks for its text.
- Legal links render beside the Book button — "by booking you agree" means
  nothing when the thing agreed to is elsewhere.

### Testimonial recorder — a bug worth remembering

The live preview was a black rectangle for the whole take while playback
afterwards worked. `srcObject` was set BEFORE the stage that mounts the
`<video>`, so the ref was null and the guard skipped in silence. Attaching now
happens in an effect keyed on the stage. Not mobile-only, despite how it
showed up.

### A site-wide bar

`ExistingPatientBar` in the layout carries "Already a patient? … Log in" on
every page except `/my` and `/admin`. The sixteen page-level headers were left
alone deliberately — threading a button through all of them is sixteen chances
to break a layout for one link.

---

## 1. At a glance

| | |
|---|---|
| **Live URL** | https://services.magnoliaskincenter.com |
| **App Hosting URL** | https://magnolia-services--magnolia-services.us-central1.hosted.app |
| **Repo** | `Trackpizza/magnolia-services` (branch `main`) |
| **Local path** | `C:/ERIC/APPS/med_spa_services_app` |
| **Firebase project** | `magnolia-services` (standalone; owner **trackpizzamusic@gmail.com**) |
| **Stack** | Next.js 14 (App Router) · TypeScript · Tailwind · Firebase Firestore (Admin SDK) · Firebase App Hosting |
| **Booking** | Google Calendar appointment link (in Firestore, editable in `/admin`) |
| **Business phone** | (747) 305-8973 |

---

## 2. Pages / routes

| Route | Purpose |
|---|---|
| `/` | Home — concern finder + full treatment directory |
| `/services/[slug]` | Treatment detail (video, highlights, "how it works", guides) |
| `/services/[slug]/pre-treatment` | Pre-Treatment & Planning guide (video + checklist) |
| `/services/[slug]/after-care` | After-Care guide (video + checklist) |
| `/bookings` | Booking landing page (used as the Google Business Profile "Book" link) |
| `/photo-consult` | Photo-consult landing page — sells the free video walkthrough and hands off to the intake form on `portal.magnoliaskincenter.com`. **Unlisted (noindex + robots) until the Cloud BAA is accepted** |
| `/privacy` | Privacy Policy + Accessibility Statement (one page; `#accessibility` anchor) |
| `/admin` | Content editor (Firestore-backed) — **unlisted, token-gated** |
| `/spin` | Internal content tool — **unlisted** (excluded from robots/sitemap) |
| `/api/admin/links` | GET/PUT the `serviceLinks/config` doc (auth: `x-admin-token`) |
| `/api/revalidate` | On-demand ISR revalidation webhook |

**Campaign pages — all `noindex` + disallowed in `robots.ts`.** These are handed out by
email or QR code rather than crawled, so they stay out of search (which also keeps the
salon promo codes off coupon-scraper sites):

| Route | Purpose |
|---|---|
| `/rejuvenation-journeys` | Both practitioners' own before/after videos — the one emailed to patients |
| `/dr-davids-rejuvenation` | Dr. David's solo page (`VIDEO_URL` still empty) |
| `/nurse-eileens-rejuvenation` | Nurse Eileen's solo page (`VIDEO_URL` still empty) |
| `/stylists/[slug]` | Partner-salon stylist VIP pass, reached by QR from a business card |

**Content:** 39 services in `config/services.ts` (source of truth for names/slugs/copy).
36 have guide videos + guide text loaded; 3 do not yet (weight-loss-consultation,
weight-loss-program, cherry-payment-plans).

---

## 3. How content is managed

All editable content lives in **one Firestore document: `serviceLinks/config`** and is
edited via **`/admin`** (or `PUT /api/admin/links`). The API does `set(..., { merge: true })`,
so partial updates are safe. Key fields:

- `mainFooter` — address, phone, email, **bookingUrl**, websiteUrl, customLinks
- `serviceFooter` — phone + custom links for service-page footers
- `videos` / `videoDates` — main treatment video per service id
- `prepVideos` / `prepContent` (+ dates) — Pre-Treatment guide per id
- `afterCareVideos` / `afterCareContent` (+ dates) — After-Care guide per id
- `hours` — business hours (drives the openingHoursSpecification schema + the bookings page)

Static per-treatment copy (highlights, "how it works", taglines, keywords, disclaimer)
is **code**, in `config/services.ts` — not admin-editable. So are the campaign pages: the
stylist pages read `config/stylists.ts`, and the rejuvenation pages hold their video URLs
in constants at the top of each file. Changing any of those needs a rollout, not an admin save.

**Bulk content loads.** `scripts/load-service-content.mjs` parses the client's numbered
notes file (`C:/KeepitLocal PRO/magnolia-skin-center/MY NOTES/PWA services.txt`) and pushes
`videos` + `videoDates` + `content` for many services in one PUT. Dry-runs by default,
writing the payload to `scripts/.out/payload.json` for review; `--apply` backs the live
config up to `scripts/.out/backup-<ts>.json` first. That directory is gitignored — it holds
production backups.

```bash
# from the repo root, token never printed
$env:ADMIN_TOKEN=((Select-String -Path .env.local -Pattern '^ADMIN_PASSWORD=' | Select-Object -First 1).Line -replace '^ADMIN_PASSWORD=',''); node scripts/load-service-content.mjs --apply
```

**Auth:** the admin/revalidate endpoints check `x-admin-token` / `x-revalidate-token`
against the **`ADMIN_PASSWORD`** secret (Secret Manager). The value is not stored in this
repo — ask the project owner or read it from Secret Manager.

---

## 4. Deploying

```bash
# 1. commit + push to main
git push origin main

# 2. make sure the Firebase CLI is on the right account
firebase login:use trackpizzamusic@gmail.com   # "Failed to get project" / 403 = wrong account

# 3. roll out (App Hosting builds from main HEAD and swaps in)
firebase apphosting:rollouts:create magnolia-services --git-branch main --force --project magnolia-services

# 4. verify on the live URL (poll until the change appears)
```

Docs-only changes (like this file) don't need a rollout.

---

## 5. Architecture notes / gotchas

- **ISR + build-time data.** Pages are prerendered (`revalidate = 60`). The three
  `FIREBASE_*` secrets in `apphosting.yaml` carry `availability: [BUILD, RUNTIME]` so
  `getLinks()` reads real Firestore data **at build time** and bakes it into the static
  HTML. Without `[BUILD]`, pages build with `DEFAULT_LINKS` (no videos, default booking
  URL) and only self-heal later via per-edge ISR — which shows as "content only appears
  after a refresh, and differs between devices." If you add another Firestore-driven
  secret, remember the BUILD availability + `firebase apphosting:secrets:grantaccess`.
- **Revalidation.** `POST /api/revalidate` revalidates `/`, `/bookings`, and every
  concrete `/services/<slug>` + `/pre-treatment` + `/after-care` path (not just the
  layout), so an admin save reliably evicts the dynamic guide pages from the CDN. The
  admin `PUT` calls this automatically.
- **YouTube** players are click-to-load facades (`YouTubeEmbed.tsx`, youtube-nocookie)
  for performance; posters come from the YouTube thumbnail CDN.
- **SEO:** `lib/schema.ts` (MedicalBusiness + Service + VideoObject), `app/sitemap.ts`,
  `app/robots.ts` (admin + spin disallowed). Canonical host is hardcoded there.
- **Deploys need the GitHub App on "All repositories".** A rollout failing with
  `fetchReadToken ... repository not found under installation ID` is **not** a build
  problem — `git push` uses your own credentials while the rollout uses a separate
  Firebase App Hosting GitHub App authorization. It was set to "Only select repositories"
  and the selection proved unstable (adding one repo silently dropped another; this bit
  `magnolia-services` and `trumpet-studio` on consecutive days). Fixed permanently on
  2026-08-22 by switching the install to **All repositories** at
  github.com/settings/installations. If it ever returns, check that setting first.
- **Occasional rollout build-ID errors.** `build "build-YYYY-MM-DD-NNN" was not found and
  is invalid`, or `409 unable to queue`, means the CLI's daily build counter is wedged —
  not a code problem. It clears on its own within a few hours; the Firebase Console
  rollout assigns its own ID and usually works immediately.
- **The native share sheet can't be filtered.** `navigator.share()` hands the OS a URL and
  the OS lists every installed app that accepts one — Amazon, Instagram, Facebook, 30+
  entries, most unable to deliver a message. No API can filter, reorder or restrict that,
  so `ShareVipPass.tsx` deliberately does **not** use it and renders its own fixed sheet
  instead (Text / WhatsApp / Email / Copy link). No separate Gmail entry: `mailto:` already
  lets the phone offer Gmail, whereas a `mail.google.com` compose link forces mobile web
  Gmail and nags to install the app.
- **Boulevard booking can't be deep-linked past its location picker.** Dylan Keith has two
  locations; selecting one advances to `#/visit-type` with **no location in the URL**, so
  the choice lives in session state. The picker therefore appears on a guest's first visit
  and is skipped on every one after. That's why `salon.bookingNote` states *where the
  stylist works* rather than describing "the next screen" — an instruction about a screen
  that isn't always there reads as more confusing than no note at all.
- **Accessibility (WCAG 2.2 AA).** Audited & remediated (commit `99a01c8`): `<main>`
  landmarks on all public pages, no heading-level skips, AA color contrast (the concern
  category labels use `brand-600`, **not** the old sage `#79a191`, which failed contrast),
  `aria-label` on the search input, and a `prefers-reduced-motion` rule in `globals.css`.
  The published Accessibility Statement lives at `/privacy#accessibility`; the audit +
  per-criterion status is in [`docs/ACCESSIBILITY-CHECKLIST.md`](ACCESSIBILITY-CHECKLIST.md).
  Re-run that audit after significant UI changes. `/admin` and `/spin` were out of scope.

---

## 5b. Stylist VIP pass pages

Co-marketing with Dylan Keith Salon, who share the building. Each stylist gets a page whose
URL is printed as a QR code on ~1,000 business cards, so **a slug in `config/stylists.ts` is
permanent once cards go to print.**

Data is layered deliberately. Anything shared by a location lives on the `Salon` object —
phone, booking URL, Google review link, `bookingNote`, and the promo code and discount.
`BURBANK20` is a **location** code, not a personal one: the salon attributes the booking to
whichever stylist the client picked at checkout, so a per-stylist code would be extra setup
for them and one more thing to typo. Only `slug`, `name`, `role` and `videoUrl` are
per-stylist. Adding one is a single entry:

```ts
{ slug: 'dylan-keith-maria', name: 'Maria', role: 'Stylist', salon: DYLAN_KEITH, videoUrl: '' }
```

Then regenerate the codes — give the printer the **SVG**, and tell them not to crop the
white quiet-zone margin or scanning gets unreliable:

```bash
node scripts/generate-qr.mjs   # → scripts/.out/qr/<slug>.svg + .png
```

Empty `bookingUrl` / `reviewUrl` / `videoUrl` hide their button or show the video
placeholder, so a page ships before the salon supplies them. `qrcode` is a devDependency —
it never reaches the app bundle.

---

## 6. Key files

```
app/page.tsx                         Home (hero + ServicesSearch)
app/services/[slug]/page.tsx         Treatment detail
app/services/[slug]/{pre-treatment,after-care}/page.tsx  → GuidePage
app/bookings/page.tsx                Booking landing page
app/privacy/page.tsx                 Privacy Policy + Accessibility Statement
app/admin/page.tsx                   Content editor
app/rejuvenation-journeys/page.tsx   Both practitioners' videos (emailed campaign page)
app/{dr-davids,nurse-eileens}-rejuvenation/page.tsx  Solo practitioner pages
app/stylists/[slug]/page.tsx         Stylist VIP pass template (QR target)
config/services.ts                   39 services (names, slugs, copy) — source of truth
config/stylists.ts                   Salon + stylist data; slugs are PRINTED ON CARDS
scripts/load-service-content.mjs     Bulk video + "How it works" loader (admin API)
scripts/generate-qr.mjs              Print-ready QR codes per stylist (SVG + PNG)
lib/links.ts                         getLinks(): Firestore serviceLinks/config (+ defaults)
lib/types.ts                         ServiceLinks shape + DEFAULT_LINKS
lib/schema.ts                        Structured data builders
components/Contact.tsx               TextUsButton + CallTextPills (tel:/sms:)
components/LegalLinks.tsx            Privacy + Accessibility footer links (all footers)
components/ServicesSearch.tsx        Concern finder + search + directory (client)
components/InlineConsultCTA.tsx      Slim "book a consult" prompt
components/ServiceCTA.tsx            Bottom booking CTA
components/GuidePage.tsx             Shared pre-treatment / after-care layout
components/YouTubeEmbed.tsx          Click-to-load video facade (9:16, service pages)
components/RejuvenationVideo.tsx     9:16 facade + "coming soon" placeholder (campaign pages)
components/ShareVipPass.tsx          Fixed share sheet — deliberately NOT navigator.share
apphosting.yaml                      App Hosting config (env/secrets, incl. BUILD availability)
```

---

## 7. Current state (Sep 2026)

**Added since Aug 15:**
- **10 treatment pages got their main video + "How it works" copy** (bullets and a Q&A
  transcript) via `scripts/load-service-content.mjs`: the four Agnes RF pages plus
  AquaFirme XS, B-Complex, DE|RIVE, NAD, Revanesse Lip and Revanesse Versa. The four Agnes
  pages had their older videos replaced; the acne page's Q&A had been the *microneedling*
  questions and is now correct.
- **`/rejuvenation-journeys`** — Dr. David's and Nurse Eileen's own before/after videos side
  by side, with the business phone. Both clips were re-uploaded once (bad processing, wrong
  captions); the page carries the current IDs.
- **`/stylists/dylan-keith-lucy`** — the first partner-salon VIP pass: 20% off hair with
  code `BURBANK20` on top, 25% off clinical treatments at MSC below, joined by a "located
  right down the hall" divider. Booking, Google review, call, and a share sheet all live.
- **QR codes** generated for the printed business cards (`scripts/generate-qr.mjs`).
- 39 treatments, each with detail + pre-treatment + after-care pages.
- 72 guide videos loaded (36 pre-treatment + 36 after-care) via the admin API.
- Membership messaging removed — the **video consultation is the sole primary CTA**.
- `/bookings` landing page (for Google Business Profile).
- New **MSC logo** on the homepage hero (`logo-msc.webp`); white wordmark on plum headers.
- **Call Us / Text Us** links beside every booking CTA (`tel:+1…` / `sms:+1…`), with the
  actual phone number shown as text (so it's usable on desktop) — plus a Text Us pill in
  headers.
- **Concern finder** opens to the Face & Aging category by default; a green
  "Find more concerns" pill reveals the rest.
- Build-time Firestore baking + full-path revalidation (fixes the stale-content issue).
- **`/privacy`** page (Privacy Policy + Accessibility Statement) with Privacy +
  Accessibility links in every footer.
- **Accessibility remediation** to WCAG 2.2 AA (see §5 and the checklist doc).
- `README.md` rewritten (points to these docs).

**Pending / needs the client:**
- **Lucy's intro video** and the shared **Dr. David & Nurse Eileen salon-guest welcome
  video** — both stylist-page slots show the "coming soon" placeholder until supplied.
- **Sign-off from Dylan Keith** on the 20% / 25% offer wording before cards go to print.
  1,000 cards per stylist is not a cheap reprint, and the slug is unfixable afterwards.
- `VIDEO_URL` on `/dr-davids-rejuvenation` and `/nurse-eileens-rejuvenation` is still
  empty — the combined page has both clips, the solo pages don't.
- Guide **videos for the 3 remaining services** (weight-loss-consultation,
  weight-loss-program, cherry-payment-plans) — none provided yet.
- Real long-form content for those same 3 where placeholders remain.
- **Confirm the YouTube Terms link** on `/privacy` (points to `youtube.com/t/terms`),
  and optionally **enable closed captions** on the uploaded videos.
- Recommended accessibility follow-ups (non-blocking): manual keyboard + screen-reader
  spot-check; optional "skip to content" link — see the checklist doc.

**Future / at final handoff:**
- Move the `magnolia-services` Firebase project into the med spa's own Google account and
  re-point the custom domain.
- The admin endpoints use a single shared token (`ADMIN_PASSWORD`); consider stronger auth
  before handing admin access to non-technical staff.
