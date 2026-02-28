export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1117] to-[#0a0e1a]">
      <div className="h-16 bg-dark-card/80 border-b border-white/[0.08] mb-10 animate-pulse" />
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div className="h-24 rounded-3xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
        ))}
      </div>
    </div>
  )
}
