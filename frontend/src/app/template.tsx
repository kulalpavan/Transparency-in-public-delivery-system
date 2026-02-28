'use client'

export default function Template({ children }: { children: React.ReactNode }) {
  // Instant render — no animation that could look like "loading after load"
  return <>{children}</>
}
