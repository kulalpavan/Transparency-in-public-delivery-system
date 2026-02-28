'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, AlertTriangle, CheckCircle, XCircle, FileText, ChevronDown, User, ArrowRight, Shield } from 'lucide-react'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'

export default function OfficerDashboard() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<any>(null)
  const [decision, setDecision] = useState('')
  const [reasonCode, setReasonCode] = useState('')
  const [notes, setNotes] = useState('')
  const [approvedAmount, setApprovedAmount] = useState('')

  const { data: queue, isLoading } = useQuery({
    queryKey: ['officer-queue'],
    queryFn: () => api.get('/officer/queue').then(r => r.data),
    refetchInterval: 20000,
  })

  const decideMutation = useMutation({
    mutationFn: (data: any) => api.post(`/officer/applications/${selected.id}/decide`, data).then(r => r.data),
    onSuccess: () => {
      toast.success('Decision recorded')
      setSelected(null)
      qc.invalidateQueries({ queryKey: ['officer-queue'] })
    },
    onError: () => toast.error('Failed to submit decision'),
  })

  const claimMutation = useMutation({
    mutationFn: (appId: string) => api.post(`/officer/applications/${appId}/claim`).then(r => r.data),
    onSuccess: () => {
      toast.success('Application claimed')
      qc.invalidateQueries({ queryKey: ['officer-queue'] })
    },
  })

  const breachedCount = queue?.filter((a: any) => a.sla_breached).length || 0
  const escalatedCount = queue?.filter((a: any) => a.status === 'escalated').length || 0

  return (
    <div className="min-h-screen bg-white">
      <Navbar role="officer" />

      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div>
            <h1 className="text-4xl font-black text-gray-900 mb-2 tracking-tight">Officer Dashboard</h1>
            <p className="text-gray-700 text-lg font-medium">Pre-verified application packets ready for review</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          {[
            { label: 'Total in Queue', value: queue?.length || 0, color: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200', icon: <FileText className="w-6 h-6" /> },
            { label: 'SLA Breached', value: breachedCount, color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', icon: <AlertTriangle className="w-6 h-6" /> },
            { label: 'Escalated', value: escalatedCount, color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', icon: <Clock className="w-6 h-6" /> },
            { label: 'Pending Docs', value: queue?.filter((a: any) => a.status === 'pending_docs').length || 0, color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: <FileText className="w-6 h-6" /> },
          ].map(s => (
            <div key={s.label} className="bg-white border-2 hover:shadow-md transition-all duration-300 p-6 rounded-xl group ${s.border}">
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${s.bg} border-2 ${s.border} group-hover:scale-110 transition-transform duration-300`}>
                  <span className={s.color}>{s.icon}</span>
                </div>
                <span className={`text-4xl font-black ${s.color}`}>{s.value}</span>
              </div>
              <p className="text-gray-700 text-sm font-bold uppercase tracking-wide">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Queue */}
          <div className="bg-white border-2 border-gray-200 p-6 rounded-xl shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border-2 border-primary/30">
                <FileText className="w-4 h-4 text-primary" />
              </div>
              <h2 className="text-2xl font-black text-gray-900 tracking-tight">Application Queue</h2>
            </div>
            <p className="text-gray-600 text-sm mb-6 ml-11 font-medium">Sorted by SLA deadline — most urgent first</p>

            {isLoading ? (
              <div className="space-y-4">
                {[1,2,3].map(i => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse border-2 border-gray-200" />)}
              </div>
            ) : (
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {queue?.map((app: any) => (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={app.id}
                    onClick={() => setSelected(app)}
                    className={`group cursor-pointer p-5 rounded-xl transition-all duration-300 border-2 ${
                      selected?.id === app.id 
                        ? 'bg-primary/5 border-primary shadow-lg' 
                        : 'bg-white border-gray-200 hover:border-gray-300 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className={`font-mono text-sm font-bold transition-colors ${selected?.id === app.id ? 'text-primary' : 'text-gray-700 group-hover:text-gray-900'}`}>
                        {app.application_number}
                      </span>
                      <StatusBadge status={app.status} />
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <p className="text-gray-800 font-semibold">{app.current_stage}</p>
                        <p className="text-gray-600 text-xs mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Escalations: <span className="text-gray-800 font-mono font-medium">{app.escalation_count}</span>
                        </p>
                      </div>
                      <div className="text-right">
                        {app.sla_breached ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border-2 border-red-200 text-red-700 text-xs font-bold">
                            <AlertTriangle className="w-3 h-3" /> SLA Breached
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border-2 border-amber-200 text-amber-700 text-xs font-bold">
                            <Clock className="w-3 h-3" />
                            Due: {app.sla_deadline ? format(new Date(app.sla_deadline), 'dd MMM HH:mm') : '-'}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
                {queue?.length === 0 && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white border-2 border-gray-200 rounded-xl text-center py-12"
                  >
                    <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="w-8 h-8 text-emerald-600" />
                    </div>
                    <p className="text-gray-900 font-bold text-lg">Queue is empty!</p>
                    <p className="text-gray-600 text-sm mt-1 font-medium">Great work, all applications processed.</p>
                  </motion.div>
                )}
              </div>
            )}
          </div>

          {/* Decision Panel */}
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border-2 border-primary/30">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                Decision Panel
              </h2>
              <p className="text-gray-700 font-medium">Review pre-verified packet and record decision</p>
            </div>

            <AnimatePresence mode="wait">
              {selected ? (
                <motion.div 
                  key="selected"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-white border-2 border-gray-200 rounded-xl p-6 shadow-md"
                >
                  <div className="flex items-center justify-between mb-6 pb-4 border-b-2 border-gray-200">
                    <div>
                      <p className="text-gray-600 text-xs mb-1 uppercase tracking-wider font-semibold">Application ID</p>
                      <span className="font-mono text-primary text-lg font-bold">
                        {selected.application_number}
                      </span>
                    </div>
                    <StatusBadge status={selected.status} />
                  </div>

                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-bold text-gray-900 mb-3">Decision <span className="text-red-600">*</span></label>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { value: 'approved', label: 'Approve', icon: <CheckCircle className="w-5 h-5" /> },
                          { value: 'rejected', label: 'Reject', icon: <XCircle className="w-5 h-5" /> },
                          { value: 'pending_docs', label: 'Need Docs', icon: <FileText className="w-5 h-5" /> },
                        ].map(d => {
                          const isSelected = decision === d.value;
                          const styles = {
                            approved: isSelected
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-md'
                              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300',
                            rejected: isSelected
                              ? 'bg-red-50 border-red-500 text-red-700 shadow-md'
                              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300',
                            pending_docs: isSelected
                              ? 'bg-amber-50 border-amber-500 text-amber-700 shadow-md'
                              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300',
                          } as Record<string, string>;
                          return (
                            <button
                              key={d.value}
                              onClick={() => setDecision(d.value)}
                              className={`rounded-xl p-3 flex flex-col items-center gap-2 transition-all duration-300 border-2 font-semibold ${styles[d.value]}`}
                            >
                              <div>{d.icon}</div>
                              <span className="text-sm font-medium">{d.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <AnimatePresence>
                      {decision === 'rejected' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-2">
                            <label className="block text-sm font-bold text-gray-900 mb-2">Reason Code <span className="text-red-600">*</span></label>
                            <select 
                              value={reasonCode} 
                              onChange={e => setReasonCode(e.target.value)} 
                              className="w-full bg-white border-2 border-gray-300 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all"
                            >
                              <option value="">Select reason code</option>
                              <option value="DOC_MISMATCH">Document data mismatch</option>
                              <option value="INELIGIBLE_INCOME">Income exceeds limit</option>
                              <option value="INELIGIBLE_AGE">Age not in range</option>
                              <option value="INELIGIBLE_CASTE">Caste category mismatch</option>
                              <option value="DUPLICATE_APP">Duplicate application</option>
                              <option value="ALREADY_BENEFITING">Already receiving benefit</option>
                              <option value="OTHER">Other (explain in notes)</option>
                            </select>
                          </div>
                        </motion.div>
                      )}

                      {decision === 'approved' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-2">
                            <label className="block text-sm font-bold text-gray-900 mb-2">Approved Amount (₹)</label>
                            <div className="relative">
                              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600 font-semibold">₹</span>
                              <input
                                type="number"
                                value={approvedAmount}
                                onChange={e => setApprovedAmount(e.target.value)}
                                placeholder="0.00"
                                className="w-full bg-white border-2 border-gray-300 rounded-xl pl-8 pr-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all font-mono font-medium"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div>
                      <label className="block text-sm font-bold text-gray-900 mb-2">Officer Notes</label>
                      <textarea
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder="Add notes for the citizen or for the record..."
                        className="w-full bg-white border-2 border-gray-300 rounded-xl px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all min-h-[100px] resize-none font-medium"
                      />
                    </div>

                    <button
                      onClick={() => decideMutation.mutate({
                        decision,
                        reason_code: reasonCode || null,
                        notes: notes || null,
                        approved_amount: approvedAmount ? parseFloat(approvedAmount) : null,
                      })}
                      disabled={!decision || decideMutation.isPending || (decision === 'rejected' && !reasonCode)}
                      className="w-full btn-primary flex items-center justify-center gap-2 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {decideMutation.isPending ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <span className="font-bold tracking-wide">Submit Decision</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-center gap-2 text-xs text-gray-600 mt-4 font-medium">
                      <Shield className="w-3.5 h-3.5" />
                      <p>This action is permanently recorded in the immutable audit log</p>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="empty"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white border-2 border-gray-200 rounded-xl text-center py-16 px-6 shadow-sm"
                >
                  <div className="w-20 h-20 rounded-full bg-gray-100 border-2 border-gray-200 flex items-center justify-center mx-auto mb-6">
                    <User className="w-10 h-10 text-gray-400" />
                  </div>
                  <p className="text-gray-900 font-bold text-lg mb-2">No Application Selected</p>
                  <p className="text-gray-600 text-sm max-w-[250px] mx-auto font-medium">Select an application from the queue on the left to review and record your decision.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
