'use client'
/**
 * Light / dark on the patient's pages (12-04, Eric: "like we have in the app").
 *
 * Same idea as the records app's ThemeToggle (medspa_records
 * components/ThemeToggle.tsx): dark unless THIS device has picked light,
 * remembered in localStorage, never following the phone's own setting.
 *
 * Dark is the `.portal-dark` class on the page's wrapper (app/globals.css
 * remaps the portal's light utilities under it). Light is simply that class
 * removed — the portal's components are written in light utilities, so light
 * needs no CSS of its own. `PortalThemeScript` runs as the wrapper's first
 * child, before anything below it paints, so a light-mode client never sees
 * a dark flash.
 */
import { useEffect, useRef, useState } from 'react'

const KEY = 'msc_portal_theme'

/** Put first inside the `portal portal-dark` wrapper. */
export function PortalThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `try{if(localStorage.getItem('${KEY}')==='light')document.currentScript.parentElement.classList.remove('portal-dark')}catch(e){}`,
      }}
    />
  )
}

/** ☀ / ☾ in the page header — white on the plum bar, in both modes. */
export default function PortalThemeToggle() {
  const ref = useRef<HTMLButtonElement>(null)
  // Starts dark (what the server rendered), then reads what the script decided.
  const [dark, setDark] = useState(true)
  useEffect(() => {
    const w = ref.current?.closest('.portal')
    if (w) setDark(w.classList.contains('portal-dark'))
  }, [])

  const flip = () => {
    const next = !dark
    setDark(next)
    ref.current?.closest('.portal')?.classList.toggle('portal-dark', next)
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light')
    } catch {
      /* private window: this visit only */
    }
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={flip}
      className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-xl text-white/85 hover:bg-white/10 hover:text-white"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      {dark ? '☀' : '☾'}
    </button>
  )
}
