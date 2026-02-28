'use client'

import { Navbar } from '@/components/layout/Navbar'
import ServiceFailureReporter from '@/components/ServiceFailureReporter'
import { AlertTriangle, Shield } from 'lucide-react'

export default function ServiceFailurePage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="bg-gradient-to-br from-red-50 to-orange-50 rounded-lg p-8 mb-8 border border-red-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center border border-red-300">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-neutral-900">Report Service Failure</h1>
              <p className="text-neutral-700 text-sm font-medium">Corruption-proof reporting with blockchain-style timestamps</p>
            </div>
          </div>
          <p className="text-neutral-600 text-base mt-4 flex items-start gap-2">
            <Shield className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <span>
              Your report is timestamped with cryptographic hash for tamper-proof accountability. 
              Nobody can delete or modify your complaint.
            </span>
          </p>
        </div>

        {/* Service Failure Reporter */}
        <ServiceFailureReporter />
      </div>
    </div>
  )
}
