export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1117] to-[#0a0e1a]">
      <div className="h-16 bg-dark-card/80 border-b border-white/[0.08] mb-10 animate-pulse" />
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Header skeleton */}
        <div className="h-12 w-64 rounded-xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        {/* List skeleton */}
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
        ))}
      </div>
    </div>
  )
}
