'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { FileText, Clock, CheckCircle, XCircle, AlertTriangle, Eye, RefreshCcw, TrendingUp } from 'lucide-react'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { format } from 'date-fns'
import { motion } from 'framer-motion'

const STATUS_CONFIG = {
  draft: { label: 'Draft', color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/30', icon: FileText },
  submitted: { label: 'Submitted', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', icon: TrendingUp },
  under_review: { label: 'Under Review', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: Clock },
  approved: { label: 'Approved', color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/30', icon: CheckCircle },
  rejected: { label: 'Rejected', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', icon: XCircle },
  disbursed: { label: 'Disbursed', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', icon: CheckCircle },
}

export default function ApplicationsPage() {
  const { data: applications, isLoading, refetch } = useQuery({
    queryKey: ['my-applications'],
    queryFn: () => api.get('/citizen/applications').then(r => r.data),
    refetchInterval: 10000, // Poll every 10 seconds for real-time updates
  })

  const handleRefresh = () => {
    refetch()
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-4xl font-black text-black mb-3 tracking-tight">My Applications</h1>
            <p className="text-black text-lg">Track your scheme applications in real-time</p>
          </div>
          <div className="flex gap-4">
            <button
              onClick={handleRefresh}
              className="btn-secondary flex items-center gap-2 group bg-white/[0.03] border-white/10 hover:bg-white/[0.08]"
            >
              <RefreshCcw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
              Refresh
            </button>
            <Link href="/citizen/applications/new" className="btn-primary flex items-center gap-2">
              <FileText className="w-4 h-4" />
              New Application
            </Link>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-32">
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin"></div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!applications || applications.length === 0) && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card text-center py-24"
          >
            <div className="w-24 h-24 rounded-lg bg-primary/10 border-2 border-primary/30 flex items-center justify-center mx-auto mb-6">
              <FileText className="w-12 h-12 text-primary" />
            </div>
            <h3 className="text-2xl font-black text-black mb-3">No Applications Yet</h3>
            <p className="text-black mb-8 text-lg max-w-md mx-auto">
              Start by finding schemes that match your profile and apply for them.
            </p>
            <div className="flex gap-3 justify-center">
              <Link href="/citizen/query" className="btn-secondary inline-flex items-center gap-2">
                Find Schemes
              </Link>
              <Link href="/citizen/applications/new" className="btn-primary inline-flex items-center gap-2">
                New Application
              </Link>
            </div>
          </motion.div>
        )}

        {/* Applications Grid */}
        {!isLoading && applications && applications.length > 0 && (
          <div className="grid grid-cols-1 gap-5">
            {applications.map((app: any, index: number) => {
              const statusConfig = STATUS_CONFIG[app.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft
              const StatusIcon = statusConfig.icon
              const isSLABreached = app.sla_breached

              return (
                <motion.div
                  key={app.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link href={`/citizen/applications/${app.id}/track`}>
                    <div className="card group cursor-pointer hover:shadow-lg transition-all duration-300">
                      <div className="flex flex-col md:flex-row md:items-center gap-6">
                        {/* Status Icon */}
                        <div className={`w-16 h-16 rounded-lg flex items-center justify-center flex-shrink-0 ${statusConfig.bg} ${statusConfig.border} border`}>
                          <StatusIcon className={`w-8 h-8 ${statusConfig.color}`} />
                        </div>

                        {/* Application Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                            <div>
                              <h3 className="text-xl font-black text-black mb-1 group-hover:text-primary transition-colors duration-300">
                                {app.application_number}
                              </h3>
                              <p className="text-black text-sm font-medium">
                                Submitted {app.submitted_at ? format(new Date(app.submitted_at), 'MMM d, yyyy') : 'Recently'}
                              </p>
                            </div>
                            <div className={`badge ${statusConfig.color} ${statusConfig.bg} ${statusConfig.border} border flex items-center gap-2 px-3 py-1.5`}>
                              <StatusIcon className="w-4 h-4" />
                              <span className="font-bold tracking-wide">{statusConfig.label}</span>
                            </div>
                          </div>

                          {/* Current Stage */}
                          {app.current_stage && (
                            <div className="mb-4 bg-neutral-50 rounded-lg p-4 border border-neutral-200">
                              <span className="text-black text-xs font-bold uppercase tracking-wider mb-1 block">Current Stage</span>
                              <p className="text-black font-bold text-lg">{app.current_stage}</p>
                              {app.current_desk && (
                                <p className="text-black text-sm mt-1 flex items-center gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                                  At: {app.current_desk}
                                </p>
                              )}
                            </div>
                          )}

                          {/* SLA Warning */}
                          {isSLABreached && (
                            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-4 flex items-center gap-3 shadow-[0_0_15px_rgba(239,68,68,0.15)]">
                              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 animate-pulse" />
                              <span className="text-red-400 text-sm font-bold">SLA Breached</span>
                              {app.sla_deadline && (
                                <span className="text-red-400/70 text-xs ml-auto">
                                  Deadline: {format(new Date(app.sla_deadline), 'MMM d, yyyy')}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Action Button */}
                          <div className="flex items-center justify-between pt-4 border-t border-neutral-200 mt-2">
                            <span className="text-neutral-600 text-xs font-medium">
                              Last updated: {app.updated_at ? format(new Date(app.updated_at), 'MMM d, h:mm a') : 'N/A'}
                            </span>
                            <div className="flex items-center gap-2 text-primary text-sm font-bold group-hover:gap-3 transition-all duration-300">
                              <span>Track Application</span>
                              <Eye className="w-4 h-4" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              )
            })}
          </div>
        )}

        {/* Live Update Indicator */}
        {applications && applications.length > 0 && (
          <div className="mt-8 flex items-center justify-center gap-3 text-neutral-600 text-sm font-medium bg-white py-3 px-6 rounded-full w-fit mx-auto border border-neutral-200">
            <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
            <span>Live updates every 10 seconds</span>
          </div>
        )}
      </div>
    </div>
  )
}
