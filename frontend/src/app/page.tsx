'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, ShieldCheck, Zap, Eye, Brain, ScanLine } from 'lucide-react'

const PROBLEMS = [
  {
    icon: '🙈',
    title: 'Information Asymmetry',
    desc: '700+ schemes scattered across portals. Citizens don\'t know what they\'re eligible for.',
    border: 'border-red-500/50',
  },
  {
    icon: '📦',
    title: 'Opaque Processing',
    desc: 'Zero visibility after submission. Applications disappear into a black hole for weeks.',
    border: 'border-yellow-500/50',
  },
  {
    icon: '⏳',
    title: 'Verification Bottlenecks',
    desc: 'Manual document checks take months. High rejection rates due to avoidable errors.',
    border: 'border-blue-500/50',
  },
  {
    icon: '🚫',
    title: 'No Accountability',
    desc: 'No SLA enforcement. Officers face zero consequences for delays or corrupt practices.',
    border: 'border-purple-500/50',
  },
]

const STATS = [
  { label: 'Citizens Eligible', value: '650M+', color: 'text-primary' },
  { label: 'Welfare Schemes', value: '700+', color: 'text-accent-cyan' },
  { label: 'Avg Processing', value: '47 days', color: 'text-accent-gold' },
  { label: 'Unclaimed Benefits/yr', value: '₹65,000Cr', color: 'text-red-400' },
]

export default function LandingPage() {
  const solutions = [
    {
      num: '01',
      icon: <Brain className="w-5 h-5" />,
      title: 'AI Scheme Discovery',
      desc: 'Citizen describes their situation in plain language. RAG-based LLM matches them to eligible schemes from 700+ central & state programs.',
      textColor: 'text-primary',
      borderColor: 'border-primary/30',
      bgColor: 'bg-primary/5',
    },
    {
      num: '02',
      icon: <ScanLine className="w-5 h-5" />,
      title: 'Automated Pre-Verification',
      desc: 'OCR + AI cross-validates every uploaded document against Aadhaar, PAN & state databases before submission — killing rejection rates.',
      textColor: 'text-accent-cyan',
      borderColor: 'border-accent-cyan/30',
      bgColor: 'bg-accent-cyan/5',
    },
    {
      num: '03',
      icon: <Eye className="w-5 h-5" />,
      title: 'Real-Time Lifecycle Tracking',
      desc: 'Stage-by-stage visibility at desk level. Citizens see exactly where their application is at every moment — no more black holes.',
      textColor: 'text-purple-400',
      borderColor: 'border-purple-400/30',
      bgColor: 'bg-purple-500/5',
    },
    {
      num: '04',
      icon: <ShieldCheck className="w-5 h-5" />,
      title: 'SLA Enforcement Engine',
      desc: 'Every stage has a time limit. Breaches auto-escalate — supervisor → district officer → secretary. Delays become impossible to hide.',
      textColor: 'text-accent-gold',
      borderColor: 'border-accent-gold/30',
      bgColor: 'bg-amber-500/5',
    },
  ]

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1117] to-[#0a0e1a] text-white overflow-x-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute top-1/4 -right-48 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[120px] animate-blob" />
        <div className="absolute bottom-1/4 -left-48 w-[600px] h-[600px] bg-purple-500/10 rounded-full blur-[120px] animate-blob" style={{ animationDelay: '2s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-[100px] animate-blob" style={{ animationDelay: '4s' }} />
      </div>

      {/* ─── NAVBAR ─────────────────────────────────────────────────── */}
      <nav className="fixed top-0 w-full z-50 bg-dark/60 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg shadow-primary/50">
              <Zap className="w-6 h-6 text-dark" />
            </div>
            <span className="text-xl font-black neon-text">YojanaTracker</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-white/70 font-semibold">
            <a href="#problem" className="hover:text-primary transition-colors">Problem</a>
            <a href="#solution" className="hover:text-primary transition-colors">Solution</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="btn-secondary text-sm py-2.5 px-5">Login</Link>
            <Link href="/auth/register" className="btn-primary text-sm py-2.5 px-5 flex items-center gap-2 group">
              Get Started
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── HERO ────────────────────────────────────────────────────── */}
      <section className="relative pt-40 pb-32 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-20 pointer-events-none"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="max-w-5xl mx-auto relative z-10"
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/30 rounded-full px-6 py-2.5 text-sm text-primary font-bold mb-10 backdrop-blur-md shadow-[0_0_30px_rgba(0,255,178,0.2)] hover:shadow-[0_0_40px_rgba(0,255,178,0.4)] transition-shadow duration-500 cursor-default">
            <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse shadow-[0_0_10px_rgba(0,255,178,0.8)]" />
            AI-Powered Welfare Delivery Platform
          </div>
          <h1 className="text-7xl md:text-9xl font-black mb-8 leading-tight tracking-tighter">
            <span className="neon-text drop-shadow-2xl">YojanaTracker</span>
          </h1>
          <p className="text-2xl md:text-3xl text-white/80 mb-6 font-semibold leading-relaxed max-w-3xl mx-auto">
            A unified AI-powered platform that makes welfare delivery
          </p>
          <p className="text-4xl md:text-5xl font-black mb-14 leading-relaxed">
            <span className="text-primary drop-shadow-[0_0_15px_rgba(0,255,178,0.5)]">transparent</span>,{' '}
            <span className="text-accent-cyan drop-shadow-[0_0_15px_rgba(0,229,255,0.5)]">fast</span>, and{' '}
            <span className="text-accent-gold drop-shadow-[0_0_15px_rgba(245,158,11,0.5)]">corruption-proof</span>
          </p>
          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
            <Link href="/auth/register" className="btn-primary flex items-center justify-center gap-3 text-xl px-12 py-5 group shadow-[0_0_40px_rgba(0,255,178,0.3)] hover:shadow-[0_0_60px_rgba(0,255,178,0.5)] w-full sm:w-auto">
              Apply for Schemes
              <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform duration-300" />
            </Link>
            <Link href="/auth/login?role=officer" className="btn-secondary flex items-center justify-center gap-3 text-xl px-12 py-5 shadow-xl w-full sm:w-auto hover:bg-white/10">
              Officer Portal
            </Link>
          </div>
        </motion.div>
      </section>

      {/* ─── STATS BAR ───────────────────────────────────────────────── */}
      <section className="relative py-12 border-y border-white/[0.08] bg-gradient-to-r from-dark-card/50 via-dark-card/30 to-dark-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="text-center"
              >
                <div className={`text-3xl md:text-4xl font-black ${s.color} drop-shadow-lg mb-2`}>{s.value}</div>
                <div className="text-white/60 text-sm font-semibold">{s.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PROBLEM ─────────────────────────────────────────────────── */}
      <section id="problem" className="relative py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <div className="inline-block border border-primary/30 text-primary text-xs font-black tracking-[0.2em] px-8 py-3 rounded-full mb-6 backdrop-blur-md bg-primary/10 shadow-[0_0_20px_rgba(0,255,178,0.15)]">
              THE PROBLEM STATEMENT
            </div>
            <h2 className="text-5xl md:text-6xl font-black text-white mb-6 tracking-tight">Why Does This Need to Exist?</h2>
            <p className="text-white/70 text-xl font-medium max-w-2xl mx-auto">650M+ citizens eligible for welfare — most never receive it</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {PROBLEMS.map((p, i) => (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className={`card-hover border-t-4 ${p.border} hover:shadow-[0_10px_40px_rgba(0,0,0,0.5)] transition-all duration-500 bg-white/[0.02]`}
              >
                <div className="text-5xl mb-6 drop-shadow-lg">{p.icon}</div>
                <h3 className="font-black text-white text-xl mb-4">{p.title}</h3>
                <p className="text-white/60 text-base leading-relaxed font-medium">{p.desc}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-16 bg-gradient-to-r from-red-500/10 via-rose-500/10 to-red-500/10 border border-red-500/20 rounded-3xl p-8 text-center text-base text-red-200 font-semibold backdrop-blur-md shadow-[0_0_30px_rgba(239,68,68,0.1)] relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('/noise.png')] opacity-5 mix-blend-overlay pointer-events-none"></div>
            <div className="flex flex-wrap items-center justify-center gap-4 relative z-10">
              <span className="px-4 py-2 bg-red-500/10 rounded-full border border-red-500/20">Only 40% of eligible citizens actually receive PM welfare schemes</span>
              <span className="text-red-500/50 hidden md:inline">✦</span>
              <span className="px-4 py-2 bg-red-500/10 rounded-full border border-red-500/20">Avg processing time: 47 days</span>
              <span className="text-red-500/50 hidden md:inline">✦</span>
              <span className="px-4 py-2 bg-red-500/20 rounded-full border border-red-500/40 text-red-400 font-bold shadow-[0_0_15px_rgba(239,68,68,0.3)]">₹65,000 Cr in unclaimed benefits annually</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SOLUTION ────────────────────────────────────────────────── */}
      <section id="solution" className="relative py-32 px-6 bg-gradient-to-br from-dark-card/60 via-transparent to-dark-card/60 border-y border-white/[0.05]">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-10 pointer-events-none"></div>
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center mb-20">
            <div className="inline-block border border-primary/30 text-primary text-xs font-black tracking-[0.2em] px-8 py-3 rounded-full mb-6 backdrop-blur-md bg-primary/10 shadow-[0_0_20px_rgba(0,255,178,0.15)]">
              OUR SOLUTION
            </div>
            <h2 className="text-5xl md:text-6xl font-black mb-6 tracking-tight">What is YojanaTracker?</h2>
            <p className="text-white/70 text-xl font-medium max-w-3xl mx-auto leading-relaxed">
              A unified AI-powered platform that makes welfare delivery transparent, fast, and corruption-proof
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {solutions.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className={`card-hover ${s.borderColor} border bg-white/[0.02] relative overflow-hidden`}
              >
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-8">
                    <div className={`w-14 h-14 rounded-2xl border ${s.borderColor} flex items-center justify-center ${s.textColor} ${s.bgColor} shadow-lg`}>
                      {s.icon}
                    </div>
                    <span className={`text-5xl font-black opacity-10 ${s.textColor}`}>{s.num}</span>
                  </div>
                  <h3 className="font-black text-white mb-4 text-xl">{s.title}</h3>
                  <p className="text-white/60 text-base leading-relaxed font-medium">{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─────────────────────────────────────────────────────── */}
      <section className="relative py-40 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/10 to-transparent pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] pointer-events-none" />
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto relative z-10"
        >
          <h2 className="text-5xl md:text-7xl font-black mb-8 leading-tight tracking-tight">
            Ready to receive benefits you <span className="neon-text drop-shadow-2xl">deserve</span>?
          </h2>
          <p className="text-white/70 text-xl md:text-2xl mb-12 font-medium max-w-2xl mx-auto leading-relaxed">
            Over 650 million citizens are eligible. Most never receive it. Let AI find what's yours.
          </p>
          <Link href="/auth/register" className="btn-primary inline-flex items-center gap-3 text-xl px-14 py-6 group shadow-[0_0_50px_rgba(0,255,178,0.4)] hover:shadow-[0_0_80px_rgba(0,255,178,0.6)]">
            Start Your Application
            <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform duration-300" />
          </Link>
        </motion.div>
      </section>

      {/* ─── FOOTER ──────────────────────────────────────────────────── */}
      <footer className="relative border-t border-white/[0.08] py-12 px-6 text-center bg-gradient-to-b from-dark-card/30 to-transparent">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg shadow-primary/50">
            <Zap className="w-6 h-6 text-dark" />
          </div>
          <span className="text-primary font-black text-xl">YojanaTracker</span>
        </div>
        <p className="text-white/70 font-semibold mb-2">Making welfare delivery transparent, fast, and corruption-proof.</p>
        <p className="text-white/50 text-sm">Built with ❤️ for India 🇮🇳</p>
      </footer>
    </main>
  )
}
