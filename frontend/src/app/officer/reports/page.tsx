'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from 'recharts'
import {
  CheckCircle, XCircle, FileText, AlertTriangle, Clock, TrendingUp, DollarSign,
  Shield, ChevronLeft, ChevronRight, Filter, Download,
} from 'lucide-react'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { format, parseISO } from 'date-fns'

const PERIODS = [
  { label: '7 Days', value: 7 },
  { label: '30 Days', value: 30 },
  { label: '90 Days', value: 90 },
]

const ACTION_COLORS: Record<string, string> = {
  approved: '#10B981',
  rejected: '#EF4444',
  pending_docs: '#F59E0B',
  claimed: '#3B82F6',
}

const REASON_LABELS: Record<string, string> = {
  DOC_MISMATCH: 'Doc Mismatch',
  INELIGIBLE_INCOME: 'Income Limit',
  INELIGIBLE_AGE: 'Age Range',
  INELIGIBLE_CASTE: 'Caste Mismatch',
  DUPLICATE_APP: 'Duplicate',
  ALREADY_BENEFITING: 'Already Benefiting',
  OTHER: 'Other',
}

const PIE_COLORS = ['#10B981', '#EF4444', '#F59E0B', '#3B82F6', '#8B5CF6', '#F97316', '#6B7280']

const ACTION_FILTERS = [
  { label: 'All', value: '' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Pending Docs', value: 'pending_docs' },
  { label: 'Claimed', value: 'claimed' },
]

function StatCard({
  label, value, sub, icon, color,
}: {
  label: string; value: string | number; sub?: string; icon: React.ReactNode; color: string
}) {
  const colorClasses: Record<string, { bg: string; border: string; text: string; valueText: string }> = {
    cyan: { bg: 'bg-cyan-50', border: 'border-cyan-200', text: 'text-cyan-700', valueText: 'text-cyan-700' },
    emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', valueText: 'text-emerald-700' },
    red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', valueText: 'text-red-700' },
    amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', valueText: 'text-amber-700' },
    orange: { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', valueText: 'text-orange-700' },
    blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', valueText: 'text-blue-700' },
    violet: { bg: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-700', valueText: 'text-violet-700' },
  }
  const classes = colorClasses[color] || colorClasses.cyan
  
  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-5 group hover:shadow-md transition-all duration-300">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${classes.bg} border-2 ${classes.border} group-hover:scale-110 transition-transform`}>
          <span className={classes.text}>{icon}</span>
        </div>
        <span className={`text-3xl font-black ${classes.valueText}`}>{value}</span>
      </div>
      <p className="text-gray-700 text-sm font-bold">{label}</p>
      {sub && <p className="text-gray-600 text-xs mt-0.5 font-medium">{sub}</p>}
    </div>
  )
}

export default function OfficerReports() {
  const [period, setPeriod] = useState(30)
  const [auditPage, setAuditPage] = useState(1)
  const [actionFilter, setActionFilter] = useState('')

  const { data: summary, isLoading: sumLoading } = useQuery({
    queryKey: ['officer-reports-summary', period],
    queryFn: () => api.get(`/officer/reports/summary?days=${period}`).then(r => r.data),
    refetchInterval: 30000, // Real-time updates every 30 seconds
  })

  const { data: activity, isLoading: actLoading } = useQuery({
    queryKey: ['officer-reports-activity', period],
    queryFn: () => api.get(`/officer/reports/activity?days=${period}`).then(r => r.data),
    refetchInterval: 30000, // Real-time updates every 30 seconds
  })

  const { data: auditLog, isLoading: auditLoading } = useQuery({
    queryKey: ['officer-audit-log', auditPage, actionFilter],
    queryFn: () =>
      api.get(`/officer/reports/audit-log?page=${auditPage}&limit=15${actionFilter ? `&action_filter=${actionFilter}` : ''}`).then(r => r.data),
    refetchInterval: 15000, // Real-time updates every 15 seconds
  })

  // Condense activity to weekly buckets if > 30 days
  const chartData = (() => {
    if (!activity?.data) return []
    if (period <= 30) return activity.data.filter((_: any, i: number) => i % (period <= 14 ? 1 : 2) === 0)
    // For 90 days, bucket weekly
    const weeks: any[] = []
    const raw = activity.data as any[]
    for (let i = 0; i < raw.length; i += 7) {
      const slice = raw.slice(i, i + 7)
      weeks.push({
        date: slice[0]?.date?.slice(5) + ' – ' + (slice[slice.length - 1]?.date?.slice(5)),
        approved: slice.reduce((s: number, d: any) => s + d.approved, 0),
        rejected: slice.reduce((s: number, d: any) => s + d.rejected, 0),
        pending_docs: slice.reduce((s: number, d: any) => s + d.pending_docs, 0),
        claimed: slice.reduce((s: number, d: any) => s + d.claimed, 0),
      })
    }
    return weeks
  })()

  const reasonData = Object.entries(summary?.rejection_reasons ?? {}).map(([k, v]) => ({
    name: REASON_LABELS[k] ?? k,
    value: v as number,
  }))

  const handleExport = () => {
    if (!summary) return
    const rows = [
      ['Metric', 'Value'],
      ['Period (Days)', summary.period_days],
      ['Total Assigned', summary.total_assigned],
      ['Approved', summary.approved],
      ['Rejected', summary.rejected],
      ['Pending Docs', summary.pending_docs],
      ['SLA Compliance %', summary.sla_compliance_pct],
      ['Approval Rate %', summary.approval_rate_pct],
      ['Rejection Rate %', summary.rejection_rate_pct],
      ['Disbursed Total ₹', summary.disbursed_total],
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `officer_report_${period}days_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar role="officer" />

      <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-1">Performance Reports</h1>
            <p className="text-gray-700 text-lg font-medium">Your processing metrics, SLA compliance and decision audit trail</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Period selector */}
            <div className="flex items-center gap-1 bg-gray-100 border border-gray-200 rounded-xl p-1">
              {PERIODS.map(p => (
                <button
                  key={p.value}
                  onClick={() => { setPeriod(p.value); setAuditPage(1) }}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                    period === p.value
                      ? 'bg-primary text-white shadow-md'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border-2 border-gray-200 hover:border-primary hover:text-primary text-gray-700 text-sm font-bold transition-all shadow-sm hover:shadow-md"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        {sumLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-gray-100 border-2 border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard label="Total Assigned" value={summary?.total_assigned ?? 0} icon={<FileText className="w-5 h-5" />} color="cyan" />
            <StatCard label="Approved" value={summary?.approved ?? 0} sub={`${summary?.approval_rate_pct ?? 0}% approval rate`} icon={<CheckCircle className="w-5 h-5" />} color="emerald" />
            <StatCard label="Rejected" value={summary?.rejected ?? 0} sub={`${summary?.rejection_rate_pct ?? 0}% rejection rate`} icon={<XCircle className="w-5 h-5" />} color="red" />
            <StatCard label="Pending Docs" value={summary?.pending_docs ?? 0} icon={<FileText className="w-5 h-5" />} color="amber" />
            <StatCard label="SLA Compliance" value={`${summary?.sla_compliance_pct ?? 100}%`} sub={`${summary?.sla_breached_count ?? 0} breached`} icon={<Shield className="w-5 h-5" />} color="emerald" />
            <StatCard label="Escalated" value={summary?.escalated_count ?? 0} icon={<AlertTriangle className="w-5 h-5" />} color="orange" />
            <StatCard label="Under Review" value={summary?.under_review ?? 0} icon={<Clock className="w-5 h-5" />} color="blue" />
            <StatCard
              label="Disbursed Value"
              value={summary?.disbursed_total ? `₹${(summary.disbursed_total / 100000).toFixed(1)}L` : '₹0'}
              sub="Approved total"
              icon={<DollarSign className="w-5 h-5" />}
              color="violet"
            />
          </div>
        )}

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Activity bar chart */}
          <div className="lg:col-span-2 bg-white border-2 border-gray-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border-2 border-primary/30">
                <TrendingUp className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900">Daily Activity</h2>
                <p className="text-gray-600 text-xs font-medium">Decisions made per day — last {period} days (Updates every 30s)</p>
              </div>
            </div>
            {actLoading ? (
              <div className="h-56 bg-gray-100 rounded-xl animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={chartData} barSize={period <= 14 ? 18 : 10}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={v => typeof v === 'string' ? v.slice(5) : v}
                  />
                  <YAxis tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 500 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#FFFFFF', border: '2px solid #E5E7EB', borderRadius: 12, fontSize: 12, fontWeight: 600 }}
                    labelStyle={{ color: '#111827', marginBottom: 4, fontWeight: 700 }}
                    cursor={{ fill: '#F3F4F6' }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 12, fontWeight: 600 }} />
                  <Bar dataKey="approved" name="Approved" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="rejected" name="Rejected" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending_docs" name="Pending Docs" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Rejection reasons pie */}
          <div className="bg-white border-2 border-gray-200 rounded-xl p-6 shadow-sm flex flex-col">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center border-2 border-red-200">
                <XCircle className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900">Rejection Reasons</h2>
                <p className="text-gray-600 text-xs font-medium">Breakdown of rejection codes</p>
              </div>
            </div>
            {sumLoading ? (
              <div className="flex-1 bg-gray-100 rounded-xl animate-pulse min-h-[200px]" />
            ) : reasonData.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <CheckCircle className="w-12 h-12 text-emerald-400 mb-3" />
                <p className="text-gray-600 text-sm font-medium">No rejections in this period</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={reasonData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={72} innerRadius={44} paddingAngle={3}>
                      {reasonData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '2px solid #E5E7EB', borderRadius: 10, fontSize: 12, fontWeight: 600 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-4 space-y-2">
                  {reasonData.map((r, i) => (
                    <div key={r.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span className="text-gray-700 font-medium">{r.name}</span>
                      </div>
                      <span className="font-bold text-gray-900">{r.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Decision window stats */}
        {summary && (
          <div className="bg-white border-2 border-gray-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-black text-gray-900 mb-5 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Window Summary — Last {period} Days
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Decisions Made', value: summary.window_decisions, color: 'text-gray-900' },
                { label: 'Approved', value: summary.window_approved, color: 'text-emerald-600' },
                { label: 'Rejected', value: summary.window_rejected, color: 'text-red-600' },
                { label: 'Pending Docs', value: summary.window_pending_docs, color: 'text-amber-600' },
              ].map(s => (
                <div key={s.label} className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4 text-center">
                  <p className={`text-3xl font-black ${s.color}`}>{s.value}</p>
                  <p className="text-gray-600 text-xs mt-1 font-semibold">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Audit Log */}
        <div className="bg-white border-2 border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center border-2 border-violet-200">
                <Shield className="w-4 h-4 text-violet-600" />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900">Audit Trail</h2>
                <p className="text-gray-600 text-xs font-medium">Immutable record of all your actions (Updates every 15s)</p>
              </div>
            </div>
            {/* Action filter */}
            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="w-4 h-4 text-gray-500" />
              {ACTION_FILTERS.map(f => (
                <button
                  key={f.value}
                  onClick={() => { setActionFilter(f.value); setAuditPage(1) }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    actionFilter === f.value
                      ? 'bg-primary text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 border border-gray-200 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {auditLoading ? (
            <div className="space-y-3">
              {Array(5).fill(0).map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse border-2 border-gray-200" />)}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border-2 border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-gray-200 bg-gray-50">
                      <th className="text-left py-3 px-4 text-gray-700 font-bold text-xs uppercase tracking-wider">Time</th>
                      <th className="text-left py-3 px-4 text-gray-700 font-bold text-xs uppercase tracking-wider">Action</th>
                      <th className="text-left py-3 px-4 text-gray-700 font-bold text-xs uppercase tracking-wider">Application</th>
                      <th className="text-left py-3 px-4 text-gray-700 font-bold text-xs uppercase tracking-wider">Status Change</th>
                      <th className="text-left py-3 px-4 text-gray-700 font-bold text-xs uppercase tracking-wider">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {auditLog?.logs?.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-gray-500 text-sm font-medium">No actions recorded yet</td>
                      </tr>
                    ) : auditLog?.logs?.map((log: any) => (
                      <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                        <td className="py-3.5 px-4 text-gray-600 font-mono text-xs whitespace-nowrap font-medium">
                          {log.created_at ? format(parseISO(log.created_at), 'dd MMM, HH:mm') : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border-2 ${
                            log.action === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : log.action === 'rejected' ? 'bg-red-50 text-red-700 border-red-200'
                              : log.action === 'pending_docs' ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-gray-50 text-gray-700 border-gray-200'
                          }`}>
                            {log.action === 'approved' && <CheckCircle className="w-3 h-3" />}
                            {log.action === 'rejected' && <XCircle className="w-3 h-3" />}
                            {log.action === 'pending_docs' && <FileText className="w-3 h-3" />}
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-gray-700 max-w-[160px] truncate font-medium">
                          {log.application_id ? log.application_id.slice(0, 8) + '…' : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-600 font-medium">
                          {log.old_status && log.new_status ? (
                            <span className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-200 rounded text-gray-600 font-semibold">{log.old_status}</span>
                              <span className="text-gray-400">→</span>
                              <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-200 rounded text-gray-700 font-semibold">{log.new_status}</span>
                            </span>
                          ) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-600 max-w-[200px] truncate font-medium">
                          {log.details?.reason_code || log.details?.notes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {auditLog && auditLog.pages > 1 && (
                <div className="flex items-center justify-between mt-5 pt-4 border-t-2 border-gray-200">
                  <p className="text-gray-600 text-sm font-medium">
                    Page {auditLog.page} of {auditLog.pages} — {auditLog.total} total records
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAuditPage(p => Math.max(1, p - 1))}
                      disabled={auditPage === 1}
                      className="p-2 rounded-xl bg-white border-2 border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-3 py-1.5 bg-gray-50 border-2 border-gray-200 rounded-xl text-gray-700 text-sm font-mono font-bold">
                      {auditPage}
                    </span>
                    <button
                      onClick={() => setAuditPage(p => Math.min(auditLog.pages, p + 1))}
                      disabled={auditPage === auditLog.pages}
                      className="p-2 rounded-xl bg-white border-2 border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
