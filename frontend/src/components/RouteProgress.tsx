'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

// Only shows the bar when navigation takes LONGER than SHOW_THRESHOLD ms.
// This prevents a visible "flash after load" on fast/cached routes.
const SHOW_THRESHOLD = 150

export function RouteProgress() {
  const pathname = usePathname()
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const visibleRef = useRef(false)          // mirrors visible without stale closure
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loadingRef = useRef(false)
  const progressRef = useRef(0)
  const prevPathnameRef = useRef(pathname)

  const clearAll = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (showTimerRef.current) { clearTimeout(showTimerRef.current); showTimerRef.current = null }
  }

  const start = () => {
    if (loadingRef.current) return
    loadingRef.current = true
    progressRef.current = 0
    clearAll()

    // Only reveal bar if the navigation is still in-flight after SHOW_THRESHOLD ms
    showTimerRef.current = setTimeout(() => {
      if (!loadingRef.current) return   // already finished — skip
      progressRef.current = 8
      setProgress(8)
      visibleRef.current = true
      setVisible(true)
      timerRef.current = setInterval(() => {
        const next = progressRef.current + (88 - progressRef.current) * 0.07
        progressRef.current = next
        setProgress(next)
      }, 100)
    }, SHOW_THRESHOLD)
  }

  const done = () => {
    if (!loadingRef.current) return
    loadingRef.current = false
    clearAll()

    // If bar was never made visible (fast nav), reset silently
    if (!visibleRef.current) {
      progressRef.current = 0
      return
    }

    progressRef.current = 100
    setProgress(100)
    setTimeout(() => {
      visibleRef.current = false
      setVisible(false)
      setProgress(0)
      progressRef.current = 0
    }, 220)
  }

  // Intercept navigation START
  useEffect(() => {
    const origPush = history.pushState.bind(history)
    const origReplace = history.replaceState.bind(history)
    history.pushState = (...args: Parameters<typeof history.pushState>) => { start(); return origPush(...args) }
    history.replaceState = (...args: Parameters<typeof history.replaceState>) => { start(); return origReplace(...args) }
    return () => {
      history.pushState = origPush
      history.replaceState = origReplace
      clearAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Pathname change = page rendered → signal done
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname
      done()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  if (!visible) return null

  return (
    <div
      className="fixed top-0 left-0 z-[9999] h-[3px] pointer-events-none"
      style={{
        width: `${progress}%`,
        background: 'linear-gradient(90deg, #00FFB2, #00e5a0, #00c987)',
        boxShadow: '0 0 10px #00FFB2, 0 0 20px #00FFB250',
        transition: progress >= 100 ? 'width 0.15s ease-out, opacity 0.2s 0.1s' : 'width 0.1s linear',
        opacity: progress >= 100 ? 0 : 1,
      }}
    />
  )
}
