'use client'

import { useQuery } from '@tanstack/react-query'
import { BarChart3, Users, FileText, AlertTriangle, CheckCircle, Clock, TrendingUp, Shield, Activity } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { format } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'

const COLORS = ['#00FFB2', '#00E5FF', '#7C3AED', '#F59E0B', '#EF4444']

export default function AdminDashboard() {
  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/admin/dashboard').then(r => r.data),
    refetchInterval: 60000,
  })

  const { data: slaData } = useQuery({
    queryKey: ['sla-dashboard'],
    queryFn: () => api.get('/sla/dashboard').then(r => r.data),
  })

  const { data: auditLogs } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => api.get('/admin/audit-logs').then(r => r.data),
  })

  const kpis = [
    { label: 'Total Users', value: stats?.total_users ?? 0, icon: <Users className="w-6 h-6" />, color: 'text-accent-cyan', bg: 'bg-accent-cyan/10', border: 'border-accent-cyan/20', shadow: 'shadow-[0_0_15px_rgba(0,229,255,0.15)]' },
    { label: 'Total Applications', value: stats?.total_applications ?? 0, icon: <FileText className="w-6 h-6" />, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', shadow: 'shadow-[0_0_15px_rgba(0,255,178,0.15)]' },
    { label: 'Active Schemes', value: stats?.total_active_schemes ?? 0, icon: <BarChart3 className="w-6 h-6" />, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', shadow: 'shadow-[0_0_15px_rgba(124,58,237,0.15)]' },
    { label: 'Benefits Disbursed', value: stats?.benefits_disbursed ?? 0, icon: <CheckCircle className="w-6 h-6" />, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', shadow: 'shadow-[0_0_15px_rgba(0,255,178,0.15)]' },
    { label: 'SLA Breaches', value: stats?.sla_breaches ?? 0, icon: <AlertTriangle className="w-6 h-6" />, color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', shadow: 'shadow-[0_0_15px_rgba(239,68,68,0.15)]' },
    { label: 'Pending', value: stats?.applications_pending ?? 0, icon: <Clock className="w-6 h-6" />, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', shadow: 'shadow-[0_0_15px_rgba(245,158,11,0.15)]' },
  ]

  const pieData = stats ? [
    { name: 'Approved', value: stats.applications_approved },
    { name: 'Pending', value: stats.applications_pending },
    { name: 'Rejected', value: stats.applications_rejected },
    { name: 'Disbursed', value: stats.benefits_disbursed },
  ] : []

  return (
    <div className="min-h-screen bg-dark relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px] animate-blob" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent-cyan/5 rounded-full blur-[120px] animate-blob animation-delay-2000" />
        <div className="absolute top-[40%] left-[60%] w-[30%] h-[30%] bg-purple-500/5 rounded-full blur-[100px] animate-blob animation-delay-4000" />
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />
      </div>

      <Navbar role="admin" />

      <div className="max-w-7xl mx-auto px-6 py-8 relative z-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
              <Activity className="w-8 h-8 text-primary drop-shadow-[0_0_10px_rgba(0,255,178,0.5)]" />
              Admin Dashboard
            </h1>
            <p className="text-white/60 text-sm">Platform-wide analytics & SLA accountability</p>
          </div>
          <div className="px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary text-sm font-medium shadow-[0_0_15px_rgba(0,255,178,0.2)] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            System Live
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {kpis.map((k, i) => (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              key={k.label} 
              className={`bg-white/[0.02] border border-white/10 backdrop-blur-xl rounded-2xl p-5 hover:bg-white/[0.05] hover:border-white/20 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_32px_rgba(0,0,0,0.3)] group`}
            >
              <div className={`w-12 h-12 rounded-xl ${k.bg} ${k.border} border flex items-center justify-center mb-4 ${k.shadow} group-hover:scale-110 transition-transform duration-300`}>
                <span className={k.color}>{k.icon}</span>
              </div>
              <div className={`text-3xl font-extrabold mb-1 ${k.color} drop-shadow-[0_0_8px_currentColor]`}>
                {k.value.toLocaleString()}
              </div>
              <p className="text-white/50 text-xs font-medium uppercase tracking-wider">{k.label}</p>
            </motion.div>
          ))}
        </div>

        {/* SLA Breaches Alert */}
        <AnimatePresence>
          {(slaData?.breached_count || 0) > 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-red-500/10 border border-red-500/30 backdrop-blur-xl rounded-2xl p-5 mb-8 shadow-[0_0_30px_rgba(239,68,68,0.15)] relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
              
              <div className="flex items-center gap-3 mb-3 relative z-10">
                <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                  <AlertTriangle className="w-5 h-5 text-red-400 drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
                </div>
                <span className="font-bold text-red-400 text-lg drop-shadow-[0_0_5px_rgba(239,68,68,0.3)]">
                  SLA Alert: {slaData?.breached_count} Active Breaches
                </span>
              </div>
              <div className="text-sm text-red-400/80 flex flex-wrap gap-3 relative z-10 pl-13">
                {slaData?.breached_applications?.slice(0, 3).map((a: any) => (
                  <div key={a.application_number} className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-1.5 flex items-center gap-2">
                    <span className="font-mono font-bold">{a.application_number}</span>
                    <span className="w-1 h-1 rounded-full bg-red-500/50" />
                    <span>{a.sla_level}</span>
                    <span className="w-1 h-1 rounded-full bg-red-500/50" />
                    <span className="text-red-300">Escalated {a.escalation_count}x</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Pie chart */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-white/[0.02] border border-white/10 backdrop-blur-xl rounded-2xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.3)]"
          >
            <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <div className="w-2 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(0,255,178,0.5)]" />
              Application Status Distribution
            </h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i]} className="drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]" />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: 'rgba(22, 27, 39, 0.8)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}
                  itemStyle={{ color: '#fff' }}
                  labelStyle={{ color: 'rgba(255,255,255,0.5)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-4 justify-center mt-4">
              {pieData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2 text-sm text-white/80 bg-white/[0.02] border border-white/5 px-3 py-1.5 rounded-full">
                  <div className="w-3 h-3 rounded-full shadow-[0_0_8px_currentColor]" style={{ backgroundColor: COLORS[i], color: COLORS[i] }} />
                  <span className="font-medium">{d.name}</span>
                  <span className="text-white/40 font-mono ml-1">{d.value}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* SLA Stats */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-white/[0.02] border border-white/10 backdrop-blur-xl rounded-2xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.3)] relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
            
            <div className="flex items-center gap-3 mb-6 relative z-10">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-[0_0_15px_rgba(0,255,178,0.15)]">
                <Shield className="w-5 h-5 text-primary drop-shadow-[0_0_8px_rgba(0,255,178,0.5)]" />
              </div>
              <h2 className="text-lg font-bold text-white">SLA Accountability Engine</h2>
            </div>
            
            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between p-4 bg-white/[0.02] rounded-xl border border-white/10 hover:bg-white/[0.05] transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                  <span className="text-white/80 font-medium">Active Breaches</span>
                </div>
                <span className="text-red-400 font-bold text-2xl drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]">{slaData?.breached_count ?? 0}</span>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-white/[0.02] rounded-xl border border-white/10 hover:bg-white/[0.05] transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                  <span className="text-white/80 font-medium">At-Risk (24h)</span>
                </div>
                <span className="text-amber-400 font-bold text-2xl drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]">{slaData?.at_risk_count ?? 0}</span>
              </div>
              
              <div className="p-4 bg-primary/5 rounded-xl border border-primary/20 text-sm text-white/60 relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/5 to-primary/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                <strong className="text-primary flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4" />
                  Auto-escalation chain:
                </strong>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs mb-3">
                  <span className="px-2 py-1 rounded bg-white/5 border border-white/10">Officer (48h)</span>
                  <span className="text-primary/50">→</span>
                  <span className="px-2 py-1 rounded bg-white/5 border border-white/10">Supervisor (120h)</span>
                  <span className="text-primary/50">→</span>
                  <span className="px-2 py-1 rounded bg-white/5 border border-white/10">District (240h)</span>
                  <span className="text-primary/50">→</span>
                  <span className="px-2 py-1 rounded bg-white/5 border border-white/10">Secretary (480h)</span>
                </div>
                <p className="text-xs border-t border-primary/10 pt-3">
                  Delays are <strong className="text-white">impossible to hide</strong>. Every escalation is immutably logged.
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Audit Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/[0.02] border border-white/10 backdrop-blur-xl rounded-2xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.3)]"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent-gold/10 flex items-center justify-center border border-accent-gold/20 shadow-[0_0_15px_rgba(255,215,0,0.15)]">
                <Shield className="w-5 h-5 text-accent-gold drop-shadow-[0_0_8px_rgba(255,215,0,0.5)]" />
              </div>
              <h2 className="text-lg font-bold text-white">Immutable Audit Log</h2>
            </div>
            <div className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium flex items-center gap-1.5 shadow-[0_0_10px_rgba(245,158,11,0.2)]">
              <Shield className="w-3 h-3" />
              Tamper-proof
            </div>
          </div>
          
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs uppercase tracking-wider">
                  <th className="text-left py-4 pr-4 font-medium">Time</th>
                  <th className="text-left py-4 pr-4 font-medium">Application</th>
                  <th className="text-left py-4 pr-4 font-medium">Actor</th>
                  <th className="text-left py-4 pr-4 font-medium">Action</th>
                  <th className="text-left py-4 pr-4 font-medium">Status Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {auditLogs?.slice(0, 15).map((log: any, i: number) => (
                  <motion.tr 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    key={log.id} 
                    className="hover:bg-white/[0.02] transition-colors group"
                  >
                    <td className="py-4 pr-4 text-white/60 text-xs whitespace-nowrap font-mono">
                      {log.created_at ? format(new Date(log.created_at), 'dd MMM HH:mm') : '-'}
                    </td>
                    <td className="py-4 pr-4">
                      <span className="font-mono text-xs text-primary group-hover:drop-shadow-[0_0_5px_rgba(0,255,178,0.5)] transition-all">{log.application_id?.slice(0, 8)}...</span>
                    </td>
                    <td className="py-4 pr-4 text-white/80 text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px]">
                          {(log.actor_role || 'S')[0].toUpperCase()}
                        </div>
                        {log.actor_role || 'system'}
                      </div>
                    </td>
                    <td className="py-4 pr-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        log.action === 'approved' ? 'bg-primary/10 text-primary border-primary/20 shadow-[0_0_10px_rgba(0,255,178,0.2)]' :
                        log.action === 'rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20 shadow-[0_0_10px_rgba(239,68,68,0.2)]' :
                        log.action === 'sla_escalated' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.2)]' :
                        'bg-accent-cyan/10 text-accent-cyan border-accent-cyan/20 shadow-[0_0_10px_rgba(0,229,255,0.2)]'
                      }`}>
                        {log.action.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-4 pr-4 text-xs text-white/60">
                      {log.old_status && (
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-1 rounded bg-white/5">{log.old_status}</span>
                          <span className="text-white/30">→</span>
                          <span className="px-2 py-1 rounded bg-white/10 text-white">{log.new_status}</span>
                        </div>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            {(!auditLogs || auditLogs.length === 0) && (
              <div className="text-center py-12 text-white/40">
                <Shield className="w-8 h-8 mx-auto mb-3 opacity-20" />
                <p>No audit logs available</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
