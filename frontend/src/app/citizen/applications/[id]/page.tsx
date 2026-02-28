'use client'

import { useQuery } from '@tanstack/react-query'
import { useParams } from 'next/navigation'
import { CheckCircle, Clock, Circle, AlertTriangle, FileText, Building, User } from 'lucide-react'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { format } from 'date-fns'
import { motion } from 'framer-motion'

const LIFECYCLE_STAGES = [
  { name: 'Application Submitted', desk: 'Citizen Portal', icon: FileText },
  { name: 'Document Verification', desk: 'AI Verification Engine', icon: CheckCircle },
  { name: 'Auto-Route to Desk', desk: 'Routing Engine', icon: Building },
  { name: 'Under Review', desk: 'Officer Desk', icon: User },
  { name: 'Decision', desk: 'Department Head', icon: CheckCircle },
  { name: 'DBT Transfer', desk: 'NPCI Gateway', icon: CheckCircle },
]

export default function TrackApplicationPage() {
  const { id } = useParams<{ id: string }>()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['track-application', id],
    queryFn: () => api.get(`/citizen/applications/${id}/track`).then(r => r.data),
    refetchInterval: 15000, // Real-time: poll every 15 seconds
  })

  if (isLoading) return (
    <div className="min-h-screen bg-dark relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-primary/10 rounded-full blur-[120px] animate-blob"></div>
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] bg-emerald-500/10 rounded-full blur-[120px] animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-[20%] left-[20%] w-[60%] h-[60%] bg-cyan-500/10 rounded-full blur-[120px] animate-blob animation-delay-4000"></div>
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5"></div>
      </div>
      <Navbar role="citizen" />
      <div className="flex items-center justify-center h-96 relative z-10">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin shadow-[0_0_15px_rgba(0,255,178,0.5)]"></div>
        </div>
      </div>
    </div>
  )

  if (isError) return (
    <div className="min-h-screen bg-dark relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-red-500/10 rounded-full blur-[120px] animate-blob"></div>
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5"></div>
      </div>
      <Navbar role="citizen" />
      <div className="max-w-2xl mx-auto px-6 py-16 text-center relative z-10">
        <div className="w-24 h-24 rounded-3xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(239,68,68,0.1)]">
          <AlertTriangle className="w-12 h-12 text-red-400" />
        </div>
        <h3 className="text-2xl font-black text-white mb-3">Application Not Found</h3>
        <p className="text-white/60 text-lg">The application you are looking for does not exist or you do not have access to it.</p>
      </div>
    </div>
  )

  const stages = data?.stages || []
  const completedStages = stages.filter((s: any) => s.status === 'completed').length
  const totalStages = LIFECYCLE_STAGES.length
  const progressPct = Math.round((completedStages / totalStages) * 100)

  return (
    <div className="min-h-screen bg-dark relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-primary/10 rounded-full blur-[120px] animate-blob"></div>
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] bg-emerald-500/10 rounded-full blur-[120px] animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-[20%] left-[20%] w-[60%] h-[60%] bg-cyan-500/10 rounded-full blur-[120px] animate-blob animation-delay-4000"></div>
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5"></div>
      </div>

      <Navbar role="citizen" />

      <div className="max-w-3xl mx-auto px-6 py-12 relative z-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-black text-white mb-3 tracking-tight">Track Application</h1>
          <p className="text-white/60 text-lg">Monitor the real-time status of your application</p>
        </div>

        <div className="card mb-10 bg-white/[0.02] border-white/5 backdrop-blur-xl p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="font-mono text-primary text-lg font-bold tracking-wider">{data?.application_number}</span>
                <StatusBadge status={data?.status} />
              </div>
              <p className="text-white/60 text-sm">Submitted on {data?.created_at ? format(new Date(data.created_at), 'dd MMM yyyy') : 'N/A'}</p>
            </div>
            {data?.sla_breached && (
              <div className="flex items-center gap-2 text-red-400 bg-red-500/10 px-4 py-2 rounded-xl border border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.1)]">
                <AlertTriangle className="w-5 h-5" />
                <span className="font-medium">SLA Breached — Escalated</span>
              </div>
            )}
          </div>

          {/* Progress bar */}
          <div className="mb-8">
            <div className="flex justify-between text-sm text-white/60 mb-3">
              <span className="font-medium">Overall Progress</span>
              <span className="text-primary font-bold">{progressPct}% Complete</span>
            </div>
            <div className="h-3 bg-white/5 rounded-full overflow-hidden border border-white/10">
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-emerald-400 rounded-full relative"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
              >
                <div className="absolute inset-0 bg-white/20 w-full h-full animate-shimmer" style={{ backgroundImage: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)' }}></div>
              </motion.div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
            <div className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
              <p className="text-white/40 text-xs mb-1 uppercase tracking-wider font-semibold">Current Stage</p>
              <p className="text-white font-medium">{data?.current_stage}</p>
            </div>
            <div className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
              <p className="text-white/40 text-xs mb-1 uppercase tracking-wider font-semibold">Current Desk</p>
              <p className="text-white font-medium">{data?.current_desk}</p>
            </div>
            <div className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
              <p className="text-white/40 text-xs mb-1 uppercase tracking-wider font-semibold">SLA Deadline</p>
              <p className={data?.sla_breached ? 'text-red-400 font-bold' : 'text-amber-400 font-bold'}>
                {data?.sla_deadline ? format(new Date(data.sla_deadline), 'dd MMM yyyy, HH:mm') : 'N/A'}
              </p>
            </div>
            <div className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
              <p className="text-white/40 text-xs mb-1 uppercase tracking-wider font-semibold">Escalations</p>
              <p className={data?.escalation_count > 0 ? 'text-orange-400 font-bold' : 'text-primary font-bold'}>
                {data?.escalation_count ?? 0} time(s)
              </p>
            </div>
          </div>
        </div>

        {/* Stage timeline */}
        <h2 className="text-2xl font-bold text-white mb-8 flex items-center gap-3">
          <Clock className="w-6 h-6 text-primary" />
          Application Journey
        </h2>
        <div className="relative ml-4 md:ml-8">
          {/* Vertical line */}
          <div className="absolute left-[19px] top-8 bottom-8 w-0.5 bg-gradient-to-b from-primary via-white/10 to-white/5" />

          <div className="space-y-8">
            {LIFECYCLE_STAGES.map((stage, i) => {
              const actualStage = stages.find((s: any) => s.stage_number === i + 1)
              const status = actualStage?.status || (i < completedStages ? 'completed' : i === completedStages ? 'active' : 'pending')
              const Icon = stage.icon

              return (
                <motion.div
                  key={stage.name}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex gap-6 relative"
                >
                  {/* Status icon */}
                  <div className="relative z-10 flex-shrink-0 mt-1">
                    {status === 'completed' ? (
                      <div className="w-10 h-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center shadow-[0_0_15px_rgba(0,255,178,0.3)]">
                        <CheckCircle className="w-5 h-5 text-primary" />
                      </div>
                    ) : status === 'active' ? (
                      <div className="w-10 h-10 rounded-full bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center animate-pulse shadow-[0_0_15px_rgba(251,191,36,0.3)]">
                        <Clock className="w-5 h-5 text-amber-400" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-white/5 border-2 border-white/10 flex items-center justify-center">
                        <Circle className="w-5 h-5 text-white/20" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className={`flex-1 p-5 rounded-2xl border backdrop-blur-sm transition-all duration-300 ${
                    status === 'active' 
                      ? 'border-amber-400/30 bg-amber-400/5 shadow-[0_0_20px_rgba(251,191,36,0.05)]' 
                      : status === 'completed' 
                        ? 'border-primary/20 bg-primary/5' 
                        : 'border-white/5 bg-white/[0.01] opacity-50'
                  }`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div>
                        <p className={`font-bold text-lg ${status === 'active' ? 'text-amber-400' : status === 'completed' ? 'text-white' : 'text-white/60'}`}>
                          {stage.name}
                        </p>
                        <p className="text-sm text-white/60 flex items-center gap-2 mt-1">
                          <Icon className="w-4 h-4" />
                          {actualStage?.desk || stage.desk}
                        </p>
                      </div>
                      <div className="text-left md:text-right text-sm font-medium">
                        {actualStage?.completed_at && (
                          <span className="text-primary">{format(new Date(actualStage.completed_at), 'dd MMM yyyy, HH:mm')}</span>
                        )}
                        {status === 'active' && <span className="text-amber-400 flex items-center gap-2 md:justify-end"><Clock className="w-4 h-4 animate-spin-slow" /> In Progress</span>}
                        {status === 'pending' && <span className="text-white/40">Pending</span>}
                      </div>
                    </div>
                    {actualStage?.notes && (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-sm text-white/80 bg-white/5 p-3 rounded-lg border border-white/5">
                          <span className="text-white/40 font-semibold mr-2">Note:</span>
                          {actualStage.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* SLA info */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-12 bg-gradient-to-r from-primary/10 to-emerald-500/10 border border-primary/20 rounded-2xl p-6 shadow-[0_0_30px_rgba(0,255,178,0.05)]"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="font-bold text-white text-lg mb-2">SLA Accountability Guarantee</p>
              <p className="text-white/70 leading-relaxed">
                Every stage has a strict time limit. If the officer doesn't act within the deadline, your application is automatically escalated to their supervisor, then to the district officer, and finally to the secretary. Delays cannot be hidden.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
