export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1117] to-[#0a0e1a]">
      <div className="h-16 bg-dark-card/80 border-b border-white/[0.08] animate-pulse" />
      <div className="max-w-7xl mx-auto px-6 py-12 space-y-8">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <div className="h-10 w-64 rounded-xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
            <div className="h-5 w-96 rounded-lg bg-white/[0.03] animate-pulse" />
          </div>
          <div className="h-10 w-48 rounded-xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {Array(8).fill(0).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" style={{ animationDelay: `${i * 60}ms` }} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-80 rounded-3xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
          <div className="h-80 rounded-3xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        </div>
        <div className="h-80 rounded-3xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
      </div>
    </div>
  )
}
