'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import toast from 'react-hot-toast'
import { AlertTriangle, MessageSquare, CheckCircle, Clock, MapPin, ThumbsUp, Send, X, Inbox, UserCheck } from 'lucide-react'
import { format } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'

const FAILURE_TYPE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  delay: { label: 'Delay', color: 'text-amber-400', bg: 'bg-amber-500/10', icon: <Clock className="w-4 h-4" /> },
  denial: { label: 'Denial', color: 'text-red-400', bg: 'bg-red-500/10', icon: <X className="w-4 h-4" /> },
  corruption: { label: 'Corruption', color: 'text-purple-400', bg: 'bg-purple-500/10', icon: <AlertTriangle className="w-4 h-4" /> },
  poor_quality: { label: 'Poor Quality', color: 'text-orange-400', bg: 'bg-orange-500/10', icon: <AlertTriangle className="w-4 h-4" /> },
  no_response: { label: 'No Response', color: 'text-gray-400', bg: 'bg-gray-500/10', icon: <MessageSquare className="w-4 h-4" /> },
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  reported: { label: 'Reported', color: 'text-red-400', bg: 'bg-red-500/10' },
  acknowledged: { label: 'Acknowledged', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  under_investigation: { label: 'Under Investigation', color: 'text-amber-400', bg: 'bg-amber-500/10' },
  resolved: { label: 'Resolved', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  closed: { label: 'Closed', color: 'text-gray-400', bg: 'bg-gray-500/10' },
}

export default function ServiceFailuresPage() {
  const qc = useQueryClient()
  const [selectedReport, setSelectedReport] = useState<any>(null)
  const [responseNotes, setResponseNotes] = useState('')
  const [newStatus, setNewStatus] = useState('')
  const [newPriority, setNewPriority] = useState('')
  const [activeTab, setActiveTab] = useState<'unassigned' | 'assigned'>('unassigned')

  // Fetch unassigned service failure reports
  const { data: unassignedReports, isLoading: loadingUnassigned } = useQuery({
    queryKey: ['officer-unassigned-failures'],
    queryFn: () => api.get('/failures/unassigned').then(r => r.data),
    refetchInterval: 30000,
  })

  // Fetch assigned service failure reports
  const { data: assignedReports, isLoading: loadingAssigned } = useQuery({
    queryKey: ['officer-assigned-failures'],
    queryFn: () => api.get('/failures/assigned').then(r => r.data),
    refetchInterval: 30000,
  })

  // Claim report mutation
  const claimMutation = useMutation({
    mutationFn: (failureId: string) => api.post(`/failures/${failureId}/claim`).then(r => r.data),
    onSuccess: () => {
      toast.success('Report claimed successfully')
      qc.invalidateQueries({ queryKey: ['officer-unassigned-failures'] })
      qc.invalidateQueries({ queryKey: ['officer-assigned-failures'] })
      setSelectedReport(null)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Failed to claim report')
    },
  })

  // Update failure status
  const updateMutation = useMutation({
    mutationFn: (data: any) => 
      api.put(`/failures/${selectedReport.id}`, data).then(r => r.data),
    onSuccess: () => {
      toast.success('Service failure updated successfully')
      setSelectedReport(null)
      setResponseNotes('')
      setNewStatus('')
      qc.invalidateQueries({ queryKey: ['officer-unassigned-failures'] })
      qc.invalidateQueries({ queryKey: ['officer-assigned-failures'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Failed to update service failure')
    },
  })

  const handleSubmitResponse = () => {
    if (!newStatus && !responseNotes) {
      toast.error('Please provide a status update or response notes')
      return
    }

    updateMutation.mutate({
      status: newStatus || undefined,
      priority: newPriority || undefined,
      resolution_notes: responseNotes || undefined,
    })
  }

  const unassignedCount = unassignedReports?.unassigned_failures?.length || 0
  const assignedCount = assignedReports?.assigned_failures?.length || 0
  const acknowledgedCount = assignedReports?.assigned_failures?.filter((r: any) => r.status === 'acknowledged').length || 0
  const investigatingCount = assignedReports?.assigned_failures?.filter((r: any) => r.status === 'under_investigation').length || 0
  const resolvedCount = assignedReports?.assigned_failures?.filter((r: any) => r.status === 'resolved').length || 0
  
  const isLoading = loadingUnassigned || loadingAssigned
  const currentReports = activeTab === 'unassigned' 
    ? unassignedReports?.unassigned_failures || [] 
    : assignedReports?.assigned_failures || []

  return (
    <div className="min-h-screen bg-white">
      <Navbar role="officer" />

      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-4xl font-black text-gray-900 mb-3 tracking-tight">Service Failure Reports</h1>
          <p className="text-gray-700 text-lg font-medium">Review and respond to citizen-reported service delivery issues</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-5 mb-10">
          {[
            { label: 'Unassigned Queue', value: unassignedCount, color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
            { label: 'Assigned to Me', value: assignedCount, color: 'text-primary', bg: 'bg-indigo-50', border: 'border-indigo-200' },
            { label: 'Acknowledged', value: acknowledgedCount, color: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200' },
            { label: 'Investigating', value: investigatingCount, color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
            { label: 'Resolved', value: resolvedCount, color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
          ].map(s => (
            <div key={s.label} className={`bg-white border-2 ${s.border} rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow`}>
              <div className={`text-4xl font-black ${s.color} mb-2`}>{s.value}</div>
              <p className="text-gray-700 text-sm font-bold uppercase tracking-wide">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Reports List */}
          <div className="lg:col-span-2 space-y-4">
            {/* Tabs */}
            <div className="flex items-center gap-2 mb-6">
              <button
                onClick={() => setActiveTab('unassigned')}
                className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all ${
                  activeTab === 'unassigned'
                    ? 'bg-primary text-white shadow-md'
                    : 'bg-white text-neutral-600 hover:bg-neutral-50 border border-neutral-200'
                }`}
              >
                <Inbox className="w-5 h-5" />
                Unassigned Queue
                {unassignedCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    activeTab === 'unassigned' ? 'bg-white text-primary' : 'bg-primary text-white'
                  }`}>
                    {unassignedCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('assigned')}
                className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all ${
                  activeTab === 'assigned'
                    ? 'bg-primary text-white shadow-md'
                    : 'bg-white text-neutral-600 hover:bg-neutral-50 border border-neutral-200'
                }`}
              >
                <UserCheck className="w-5 h-5" />
                My Assigned
                {assignedCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    activeTab === 'assigned' ? 'bg-white text-primary' : 'bg-primary text-white'
                  }`}>
                    {assignedCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">
                {activeTab === 'unassigned' ? 'Unassigned Reports' : 'My Assigned Reports'}
              </h2>
              {isLoading && <div className="spinner" />}
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="card h-32 animate-pulse bg-neutral-100" />
                ))}
              </div>
            ) : currentReports.length === 0 ? (
              <div className="bg-white border-2 border-gray-200 rounded-xl p-12 text-center shadow-sm">
                {activeTab === 'unassigned' ? (
                  <>
                    <Inbox className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No Unassigned Reports</h3>
                    <p className="text-gray-600 font-medium">All service failure reports have been assigned</p>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No Reports Assigned</h3>
                    <p className="text-gray-600 font-medium">You have no service failure reports assigned to you at the moment</p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {currentReports.map((report: any) => {
                  const typeConfig = FAILURE_TYPE_CONFIG[report.failure_type] || FAILURE_TYPE_CONFIG.delay
                  const statusConfig = STATUS_CONFIG[report.status] || STATUS_CONFIG.reported

                  return (
                    <motion.div
                      key={report.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => setSelectedReport(report)}
                      className={`bg-white border-2 rounded-xl p-5 cursor-pointer transition-all hover:shadow-lg ${
                        selectedReport?.id === report.id ? 'border-primary shadow-lg' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Type Icon */}
                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${typeConfig.bg} border border-${typeConfig.color.replace('text-', '')}/30 flex-shrink-0`}>
                          <span className={typeConfig.color}>{typeConfig.icon}</span>
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${typeConfig.bg} ${typeConfig.color}`}>
                                  {typeConfig.icon}
                                  {typeConfig.label}
                                </span>
                                <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusConfig.bg} ${statusConfig.color}`}>
                                  {statusConfig.label}
                                </span>
                              </div>
                              <p className="text-gray-800 text-sm font-medium line-clamp-2 mt-2">
                                {report.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 text-xs text-gray-600 font-medium">
                              <div className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {report.location}
                              </div>
                              <div className="flex items-center gap-1">
                                <ThumbsUp className="w-3 h-3" />
                                {report.upvotes} upvotes
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format(new Date(report.reported_at), 'MMM d, yyyy')}
                              </div>
                            </div>
                            {activeTab === 'unassigned' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  claimMutation.mutate(report.id)
                                }}
                                disabled={claimMutation.isPending}
                                className="btn-primary text-xs py-1.5 px-3"
                              >
                                Claim
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Response Panel */}
          <div className="lg:col-span-1">
            <AnimatePresence mode="wait">
              {selectedReport ? (
                <motion.div
                  key="response-panel"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-white border-2 border-gray-200 rounded-xl p-6 sticky top-24 shadow-md"
                >
                  {activeTab === 'unassigned' ? (
                    /* Claim Panel for Unassigned */
                    <>
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-gray-900">Claim Report</h3>
                        <button
                          onClick={() => setSelectedReport(null)}
                          className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center transition-colors"
                        >
                          <X className="w-5 h-5 text-gray-600" />
                        </button>
                      </div>

                      <div className="mb-6">
                        <p className="text-gray-800 text-sm leading-relaxed font-medium">
                          {selectedReport.description}
                        </p>
                      </div>

                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                        <p className="text-blue-900 text-sm font-medium">
                          Claim this report to start investigating and responding to the issue.
                        </p>
                      </div>

                      <button
                        onClick={() => claimMutation.mutate(selectedReport.id)}
                        disabled={claimMutation.isPending}
                        className="btn-primary w-full flex items-center justify-center gap-2"
                      >
                        {claimMutation.isPending ? (
                          <>
                            <div className="spinner" />
                            Claiming...
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-4 h-4" />
                            Claim Report
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    /* Response Panel for Assigned */
                    <>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-gray-900">Respond to Report</h3>
                    <button
                      onClick={() => setSelectedReport(null)}
                      className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center transition-colors"
                    >
                      <X className="w-5 h-5 text-gray-600" />
                    </button>
                  </div>

                  {/* Priority */}
                  <div className="mb-5">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                      Priority Level
                    </label>
                    <select
                      value={newPriority || selectedReport.priority}
                      onChange={(e) => setNewPriority(e.target.value)}
                      className="input w-full"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  {/* Status */}
                  <div className="mb-5">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                      Status
                    </label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="input w-full"
                    >
                      <option value="">Keep current status</option>
                      <option value="acknowledged">Acknowledged</option>
                      <option value="under_investigation">Under Investigation</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>

                  {/* Response Notes */}
                  <div className="mb-5">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                      Response / Resolution Notes
                    </label>
                    <textarea
                      value={responseNotes}
                      onChange={(e) => setResponseNotes(e.target.value)}
                      placeholder="Provide details about actions taken, findings, or resolution..."
                      className="input w-full min-h-[120px]"
                      rows={5}
                    />
                  </div>

                  {/* Submit */}
                  <button
                    onClick={handleSubmitResponse}
                    disabled={updateMutation.isPending}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    {updateMutation.isPending ? (
                      <>
                        <div className="spinner" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Submit Response
                      </>
                    )}
                  </button>
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty-panel"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="bg-white border-2 border-gray-200 rounded-xl p-12 text-center shadow-sm"
                >
                  <MessageSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-gray-900 mb-2">Select a Report</h3>
                  <p className="text-gray-600 text-sm font-medium">Click on any report to view details and respond</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
