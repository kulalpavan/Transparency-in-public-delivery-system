'use client'

import { Navbar } from '@/components/layout/Navbar'
import FundTransparencyDashboard from '@/components/FundTransparencyDashboard'
import { DollarSign, TrendingUp } from 'lucide-react'

export default function FundTransparencyPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary/10 to-blue-50 rounded-lg p-8 mb-8 border border-primary/20">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/30">
              <DollarSign className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-neutral-900">Fund Transparency</h1>
              <p className="text-neutral-700 text-sm font-medium">Ward & Panchayat-level fund tracking</p>
            </div>
          </div>
          <p className="text-neutral-600 text-base mt-4">
            Track government fund allocation and utilization at the grassroots level. See where every rupee goes.
          </p>
        </div>

        {/* Fund Transparency Dashboard */}
        <FundTransparencyDashboard state="Karnataka" />
      </div>
    </div>
  )
}
