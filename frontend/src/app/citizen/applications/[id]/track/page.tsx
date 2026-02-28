'use client'

import { useQuery } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle, Clock, Circle, AlertTriangle, Calendar, User, Building, FileText } from 'lucide-react'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { format } from 'date-fns'
import { motion } from 'framer-motion'

const STAGE_STATUS_CONFIG = {
  pending: { color: 'text-white/40', bg: 'bg-white/5', icon: Circle },
  in_progress: { color: 'text-cyan-400', bg: 'bg-cyan-500/10', icon: Clock },
  completed: { color: 'text-primary', bg: 'bg-primary/10', icon: CheckCircle },
  rejected: { color: 'text-red-400', bg: 'bg-red-500/10', icon: AlertTriangle },
}

export default function TrackApplicationPage() {
  const params = useParams()
  const router = useRouter()
  const applicationId = params.id as string

  const { data: tracking, isLoading, refetch } = useQuery({
    queryKey: ['track-application', applicationId],
    queryFn: () => api.get(`/citizen/applications/${applicationId}/track`).then(r => r.data),
    refetchInterval: 5000, // Poll every 5 seconds for real-time updates
    enabled: !!applicationId,
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5 pointer-events-none"></div>
        <Navbar role="citizen" />
        <div className="flex items-center justify-center py-32 relative z-10">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin shadow-[0_0_15px_rgba(0,255,178,0.5)]"></div>
          </div>
        </div>
      </div>
    )
  }

  if (!tracking) {
    return (
      <div className="min-h-screen bg-dark relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5 pointer-events-none"></div>
        <Navbar role="citizen" />
        <div className="max-w-4xl mx-auto px-6 py-32 text-center relative z-10">
          <div className="w-24 h-24 rounded-3xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(239,68,68,0.15)]">
            <AlertTriangle className="w-12 h-12 text-red-400" />
          </div>
          <h2 className="text-3xl font-black text-white mb-3">Application Not Found</h2>
          <p className="text-white/60 mb-8 text-lg max-w-md mx-auto">The application you're looking for doesn't exist or you don't have permission to view it.</p>
          <button onClick={() => router.back()} className="btn-secondary bg-white/[0.03] border-white/10 hover:bg-white/[0.08]">
            Go Back
          </button>
        </div>
      </div>
    )
  }

  const stages = tracking.stages || []
  const completedStages = stages.filter((s: any) => s.status === 'completed').length
  const totalStages = stages.length
  const progressPercent = totalStages > 0 ? (completedStages / totalStages) * 100 : 0

  return (
    <div className="min-h-screen bg-dark relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-primary/10 rounded-full blur-[120px] animate-blob"></div>
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] bg-emerald-500/10 rounded-full blur-[120px] animate-blob animation-delay-2000"></div>
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-5"></div>
      </div>

      <Navbar role="citizen" />

      <div className="max-w-4xl mx-auto px-6 py-12 relative z-10">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-white/60 hover:text-white mb-8 transition-colors duration-300 group w-fit"
        >
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform duration-300" />
          <span className="font-medium">Back to Applications</span>
        </button>

        {/* Header Card */}
        <div className="card-gradient mb-10 rounded-3xl p-8 border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] pointer-events-none"></div>
          
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8 relative z-10">
            <div>
              <h1 className="text-3xl font-black text-white mb-2 tracking-tight">
                {tracking.application_number}
              </h1>
              <p className="text-white/60 text-lg">Application Tracking</p>
            </div>
            <div className="badge bg-primary/10 text-primary border border-primary/30 px-4 py-2 text-sm font-bold shadow-[0_0_15px_rgba(0,255,178,0.2)]">
              {tracking.status.replace('_', ' ').toUpperCase()}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mb-8 relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-white/60 text-sm font-bold uppercase tracking-wider">Overall Progress</span>
              <span className="text-primary font-black text-lg drop-shadow-[0_0_8px_rgba(0,255,178,0.5)]">{completedStages} of {totalStages} stages completed</span>
            </div>
            <div className="h-4 bg-white/5 rounded-full overflow-hidden border border-white/5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-primary to-emerald-400"
              />
            </div>
          </div>

          {/* Current Status */}
          {tracking.current_stage && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 relative z-10">
              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 backdrop-blur-md hover:bg-white/[0.05] transition-colors duration-300">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-white/50 text-xs font-bold uppercase tracking-wider">Current Stage</span>
                </div>
                <p className="text-white font-bold text-lg pl-11">{tracking.current_stage}</p>
              </div>
              
              {tracking.current_desk && (
                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 backdrop-blur-md hover:bg-white/[0.05] transition-colors duration-300">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                      <Building className="w-4 h-4 text-cyan-400" />
                    </div>
                    <span className="text-white/50 text-xs font-bold uppercase tracking-wider">Current Desk</span>
                  </div>
                  <p className="text-white font-bold text-lg pl-11">{tracking.current_desk}</p>
                </div>
              )}
            </div>
          )}

          {/* SLA Warning */}
          {tracking.sla_breached && (
            <div className="mt-6 bg-red-500/10 border border-red-500/30 rounded-2xl px-5 py-4 flex items-center gap-4 shadow-[0_0_20px_rgba(239,68,68,0.15)] relative z-10">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-400 animate-pulse" />
              </div>
              <div className="flex-1">
                <p className="text-red-400 font-bold text-lg">SLA Deadline Breached</p>
                {tracking.sla_deadline && (
                  <p className="text-red-400/70 text-sm mt-0.5">
                    Deadline was: {format(new Date(tracking.sla_deadline), 'MMM d, yyyy h:mm a')}
                  </p>
                )}
              </div>
              {tracking.escalation_count > 0 && (
                <div className="badge bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1.5 font-bold shadow-[0_0_10px_rgba(239,68,68,0.2)]">
                  Escalated {tracking.escalation_count}x
                </div>
              )}
            </div>
          )}
        </div>

        {/* Timeline */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/30 shadow-[0_0_10px_rgba(0,255,178,0.2)]">
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">Application Timeline</h2>
        </div>
        
        {stages.length === 0 ? (
          <div className="card text-center py-16 bg-white/[0.02] border-white/5 backdrop-blur-xl">
            <div className="w-20 h-20 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-10 h-10 text-white/20" />
            </div>
            <p className="text-white/60 text-lg">No stage information available yet</p>
          </div>
        ) : (
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-8 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-primary/50 before:via-white/10 before:to-transparent">
            {stages.map((stage: any, index: number) => {
              const statusConfig = STAGE_STATUS_CONFIG[stage.status as keyof typeof STAGE_STATUS_CONFIG] || STAGE_STATUS_CONFIG.pending
              const StatusIcon = statusConfig.icon
              const isLast = index === stages.length - 1

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                >
                  {/* Timeline Icon */}
                  <div className={`flex items-center justify-center w-16 h-16 rounded-2xl border-4 border-dark shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_20px_rgba(0,0,0,0.5)] z-10 ${statusConfig.bg} ${
                    stage.status === 'completed' ? 'shadow-[0_0_15px_rgba(0,255,178,0.3)]' : ''
                  }`}>
                    <StatusIcon className={`w-6 h-6 ${statusConfig.color}`} />
                  </div>

                  {/* Timeline Card */}
                  <div className="w-[calc(100%-5rem)] md:w-[calc(50%-3rem)] p-6 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl hover:bg-white/[0.04] transition-all duration-300 shadow-lg group-hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] md:order-2">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-white/40 text-xs font-bold tracking-wider">STAGE {stage.stage_number}</span>
                            {stage.status === 'in_progress' && (
                              <div className="flex items-center gap-1.5 bg-cyan-500/10 border border-cyan-500/30 rounded-full px-2.5 py-0.5 shadow-[0_0_10px_rgba(34,211,238,0.2)]">
                                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                <span className="text-cyan-400 text-xs font-bold">In Progress</span>
                              </div>
                            )}
                          </div>
                          <h3 className={`text-xl font-black mb-1 ${stage.status === 'completed' ? 'text-primary drop-shadow-[0_0_8px_rgba(0,255,178,0.3)]' : 'text-white'}`}>
                            {stage.stage_name}
                          </h3>
                          {stage.desk && (
                            <p className="text-white/50 text-sm flex items-center gap-1.5">
                              <Building className="w-3.5 h-3.5" />
                              {stage.desk}
                            </p>
                          )}
                        </div>
                        <span className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${statusConfig.color} ${statusConfig.bg} border-current/20 shadow-sm`}>
                          {stage.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>

                      {/* Timestamps */}
                      <div className="flex flex-wrap items-center gap-4 text-sm mt-2 pt-3 border-t border-white/5">
                        {stage.started_at && (
                          <div className="flex items-center gap-1.5 text-white/40">
                            <Calendar className="w-4 h-4" />
                            <span>Started: {format(new Date(stage.started_at), 'MMM d, h:mm a')}</span>
                          </div>
                        )}
                        {stage.completed_at && (
                          <div className="flex items-center gap-1.5 text-primary drop-shadow-[0_0_5px_rgba(0,255,178,0.3)]">
                            <CheckCircle className="w-4 h-4" />
                            <span>Completed: {format(new Date(stage.completed_at), 'MMM d, h:mm a')}</span>
                          </div>
                        )}
                      </div>

                      {/* Notes */}
                      {stage.notes && (
                        <div className="bg-white/[0.03] rounded-xl p-4 border border-white/5 mt-2">
                          <p className="text-white/70 text-sm leading-relaxed">{stage.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {/* Live Update Indicator */}
        <div className="mt-12 flex items-center justify-center gap-3 text-white/50 text-sm font-medium bg-white/[0.02] py-3 px-6 rounded-full w-fit mx-auto border border-white/5 backdrop-blur-md">
          <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse shadow-[0_0_10px_rgba(0,255,178,0.5)]" />
          <span>Live updates every 5 seconds</span>
        </div>
      </div>
    </div>
  )
}
