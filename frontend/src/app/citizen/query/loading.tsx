export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1117] to-[#0a0e1a]">
      <div className="h-16 bg-dark-card/80 border-b border-white/[0.08] mb-10 animate-pulse" />
      <div className="max-w-4xl mx-auto px-6 py-8 flex flex-col h-[80vh] space-y-6">
        {/* Language toggle skeleton */}
        <div className="flex justify-end">
          <div className="h-10 w-48 rounded-xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        </div>
        {/* Chat area skeleton */}
        <div className="flex-1 rounded-3xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
        {/* Input skeleton */}
        <div className="h-16 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
      </div>
    </div>
  )
}
