'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Brain, FileText, Clock, CheckCircle, XCircle, AlertTriangle, ArrowRight, Bell, User, Search, FileCheck, DollarSign, MessageSquare } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Navbar } from '@/components/layout/Navbar'
import { format } from 'date-fns'
import dynamic from 'next/dynamic'

const WidgetSkeleton = ({ h = 'h-48' }: { h?: string }) => (
  <div className={`${h} rounded-lg bg-neutral-100 border border-neutral-200 animate-pulse`} />
)

const QuickEligibilityChecker = dynamic(() => import('@/components/QuickEligibilityChecker'), {
  loading: () => <WidgetSkeleton h="h-56" />,
  ssr: false,
})
const FundTransparencyDashboard = dynamic(() => import('@/components/FundTransparencyDashboard'), {
  loading: () => <WidgetSkeleton h="h-64" />,
  ssr: false,
})
const ServiceFailureReporter = dynamic(() => import('@/components/ServiceFailureReporter'), {
  loading: () => <WidgetSkeleton h="h-40" />,
  ssr: false,
})

export default function CitizenDashboard() {
  const { user } = useAuthStore()

  const { data: profile } = useQuery({
    queryKey: ['citizen-profile'],
    queryFn: () => api.get('/citizen/profile').then(r => r.data),
  })

  const { data: applications, isLoading } = useQuery({
    queryKey: ['my-applications'],
    queryFn: () => api.get('/citizen/applications').then(r => r.data),
    refetchInterval: 30000, // Real-time polling every 30s
  })

  const { data: notifications } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => api.get('/notifications/my').then(r => r.data),
  })

  const stats = [
    {
      label: 'Total Applied',
      value: applications?.length ?? 0,
      icon: <FileText className="w-5 h-5" />,
      color: 'text-accent-cyan border-accent-cyan/20',
    },
    {
      label: 'Approved',
      value: applications?.filter((a: any) => a.status === 'approved').length ?? 0,
      icon: <CheckCircle className="w-5 h-5" />,
      color: 'text-primary border-primary/20',
    },
    {
      label: 'Under Review',
      value: applications?.filter((a: any) => ['submitted', 'under_review'].includes(a.status)).length ?? 0,
      icon: <Clock className="w-5 h-5" />,
      color: 'text-amber-400 border-amber-400/20',
    },
    {
      label: 'Rejected',
      value: applications?.filter((a: any) => a.status === 'rejected').length ?? 0,
      icon: <XCircle className="w-5 h-5" />,
      color: 'text-red-400 border-red-400/20',
    },
  ]

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Welcome Banner */}
        <div className="card mb-8 bg-gradient-to-r from-primary to-blue-600 text-white">
          <div className="flex items-center justify-between flex-wrap gap-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold mb-2">
                Welcome back, {user?.full_name ?? 'Citizen'} 👋
              </h1>
              <p className="text-white/90 text-base flex items-center gap-2">
                <Brain className="w-5 h-5" />
                Discover welfare schemes powered by AI
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/citizen/query" className="px-4 py-2 rounded-md bg-white text-primary font-semibold hover:bg-white/90 transition-colors flex items-center gap-2 shadow-sm">
                <Brain className="w-4 h-4" />
                Find My Schemes
              </Link>
              <Link href="/citizen/fund-transparency" className="px-4 py-2 rounded-md bg-white/20 backdrop-blur-sm text-white font-semibold hover:bg-white/30 transition-colors flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Fund Transparency
              </Link>
              <Link href="/citizen/service-failure" className="px-4 py-2 rounded-md bg-white/20 backdrop-blur-sm text-white font-semibold hover:bg-white/30 transition-colors flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Report Issue
              </Link>
            </div>
          </div>
        </div>

        {/* KYC Verification Alert */}
        {!profile?.aadhaar_verified && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 mb-8 flex items-center gap-4">
            <div className="w-11 h-11 rounded-md bg-amber-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-amber-900 text-base mb-1">Complete Your KYC Verification</p>
              <p className="text-amber-700 text-sm">Link Aadhaar & DigiLocker for instant document verification and faster approvals</p>
            </div>
            <Link href="/citizen/profile/verify" className="px-4 py-2 rounded-md bg-accent-green text-white font-semibold hover:bg-accent-green/90 transition-colors text-sm whitespace-nowrap">
              Verify Now
              <ArrowRight className="w-4 h-4 inline ml-1" />
            </Link>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {stats.map((s, idx) => (
            <div key={s.label} className="card hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 rounded-md ${
                  s.color.includes('cyan') ? 'bg-cyan-100' : 
                  s.color.includes('primary') ? 'bg-primary/10' : 
                  s.color.includes('amber') ? 'bg-amber-100' : 
                  'bg-red-100'
                } flex items-center justify-center`}>
                  <span className={s.color.split(' ')[0]}>
                    {s.icon}
                  </span>
                </div>
                <span className={`text-3xl font-bold ${s.color.split(' ')[0]}`}>
                  {s.value}
                </span>
              </div>
              <p className="text-black text-sm font-medium">{s.label}</p>
              <div className="mt-3 w-full h-1 bg-neutral-100 rounded-full overflow-hidden">
                <div className={`h-full ${
                  s.color.includes('cyan') ? 'bg-cyan-500' : 
                  s.color.includes('primary') ? 'bg-primary' : 
                  s.color.includes('amber') ? 'bg-amber-500' : 
                  'bg-red-500'
                } rounded-full`} 
                     style={{ width: `${Math.min(s.value * 10, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>

        {/* NEW FEATURES SECTION */}
        <div className="mb-8">
          {/* Quick Eligibility Checker */}
          {profile && <QuickEligibilityChecker profile={profile} />}
        </div>

        {/* Fund Transparency Dashboard */}
        <div className="mb-8">
          <FundTransparencyDashboard state={user?.state || profile?.state || 'Karnataka'} district={profile?.district} />
        </div>

        {/* Service Failure Reporter */}
        <div className="mb-8">
          <ServiceFailureReporter />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Enhanced Applications List */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-black mb-0.5">My Applications</h2>
                <p className="text-blacksm">Track your scheme applications in real-time</p>
              </div>
              <Link href="/citizen/applications" className="text-primary text-sm hover:text-primary/80 font-semibold flex items-center gap-1.5\">
                View all
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[1,2,3].map(i => <div key={i} className="h-28 rounded-lg bg-neutral-100 border border-neutral-200 animate-pulse" />)}
              </div>
            ) : applications?.length === 0 ? (
              <div className="card text-center py-14">
                <div className="w-16 h-16 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Search className="w-8 h-8 text-primary" />
                </div>
                <p className="text-black font-semibold text-base mb-2">No applications yet</p>
                <p className="text-blacksm mb-5 max-w-sm mx-auto">
                  Let our AI discover schemes you're eligible for based on your profile
                </p>
                <Link href="/citizen/query" className="btn-primary inline-flex items-center gap-2">
                  <Brain className="w-4 h-4" />
                  Discover Schemes with AI
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {applications?.slice(0, 5).map((app: any, idx: number) => (
                  <Link key={app.id} href={`/citizen/applications/${app.id}`}>
                    <div className="card hover:shadow-md transition-shadow cursor-pointer">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className="font-mono text-xs font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded">
                              {app.application_number}
                            </span>
                            <StatusBadge status={app.status} />
                            {app.sla_breached && (
                              <span className="text-xs bg-red-50 border border-red-200 text-red-700 px-2 py-1 rounded font-semibold flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> SLA Breach
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-black font-semibold mb-1">{app.scheme_name || 'Scheme Application'}</p>
                          <p className="text-sm text-black">{app.current_stage}</p>
                          <p className="text-xs text-black5">{app.current_desk}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-black mb-0.5 font-medium">SLA Deadline</p>
                          <p className="text-sm font-semibold text-amber-600">
                            {app.sla_deadline ? format(new Date(app.sla_deadline), 'dd MMM yyyy') : 'N/A'}
                          </p>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all" style={{ 
                          width: app.status === 'approved' ? '100%' : 
                                 app.status === 'under_review' ? '50%' : 
                                 app.status === 'submitted' ? '25%' : '0%' 
                        }} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div>
            <div className="flex items-center gap-2 mb-5">
              <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
                <Bell className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-black">Notifications</h2>
                <p className="text-blackxs">Latest updates</p>
              </div>
            </div>
            <div className="space-y-3">
              {notifications?.slice(0, 6).map((n: any, idx: number) => (
                <div key={n.id} className="card py-3">
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-black text-sm leading-relaxed">{n.message}</p>
                      <p className="text-neutral-600 text-xs mt-1.5">
                        {format(new Date(n.created_at), 'dd MMM, HH:mm')}
                      </p>
                    </div>
                  </div>
                </div>
              )) ?? (
                <div className="card text-center py-10">
                  <Bell className="w-10 h-10 text-neutral-300 mx-auto mb-2" />
                  <p className="text-black text-sm">No notifications yet</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
