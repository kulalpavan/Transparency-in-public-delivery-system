"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion } from "framer-motion";
import { IndianRupee, TrendingUp, Users, Shield, AlertTriangle, CheckCircle, MapPin } from "lucide-react";

interface FundAllocation {
  id: string;
  location: {
    state: string;
    district: string;
    block?: string;
    panchayat?: string;
    ward?: string;
  };
  fiscal_year: string;
  allocated_amount: number;
  utilized_amount: number;
  pending_amount: number;
  utilization_percentage: number;
  beneficiaries_planned: number;
  beneficiaries_served: number;
}

interface FundDashboardProps {
  state: string;
  district?: string;
  fiscalYear?: string;
}

export default function FundTransparencyDashboard({
  state,
  district,
  fiscalYear = "2025-26",
}: FundDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>(null);
  const [allocations, setAllocations] = useState<FundAllocation[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchFundData();
  }, [state, district, fiscalYear]);

  const fetchFundData = async () => {
    setLoading(true);
    setError(null);

    try {
      // Fetch summary
      const summaryRes = await fetch(
        `/api/funds/dashboard/summary?state=${state}${district ? `&district=${district}` : ""}&fiscal_year=${fiscalYear}`
      );
      
      if (!summaryRes.ok) throw new Error("Failed to fetch fund summary");
      const summaryData = await summaryRes.json();
      setSummary(summaryData);

      // Fetch allocations
      const allocRes = await fetch(
        `/api/funds/allocations?state=${state}${district ? `&district=${district}` : ""}&fiscal_year=${fiscalYear}`
      );
      
      if (!allocRes.ok) throw new Error("Failed to fetch allocations");
      const allocData = await allocRes.json();
      setAllocations(allocData.allocations || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6">
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-red-600" />
          <p className="text-red-600 font-medium">Error: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-8"
      >
        <div>
          <h1 className="text-3xl font-bold mb-2 text-neutral-900 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/30">
              <IndianRupee className="w-6 h-6 text-primary" />
            </div>
            Fund Transparency Dashboard
          </h1>
          <div className="flex items-center gap-3 mt-4">
            <span className="px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 text-sm font-medium">
              {district || state}
            </span>
            <span className="px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-sm font-medium">
              FY {fiscalYear}
            </span>
          </div>
          <p className="text-sm text-neutral-600 mt-4 max-w-2xl">
            Complete visibility into scheme fund allocation and utilization at local level. Every transaction is immutably recorded.
          </p>
        </div>
      </motion.div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-6 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 flex items-center justify-center border border-cyan-200 group-hover:scale-110 transition-transform">
                <IndianRupee className="w-5 h-5 text-cyan-600" />
              </div>
              <h3 className="text-sm font-medium text-neutral-600 uppercase tracking-wider">Total Allocated</h3>
            </div>
            <div className="text-2xl font-bold text-cyan-600">
              {formatCurrency(summary.summary.total_allocated)}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-6 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center border border-green-200 group-hover:scale-110 transition-transform">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <h3 className="text-sm font-medium text-neutral-600 uppercase tracking-wider">Total Utilized</h3>
            </div>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(summary.summary.total_utilized)}
            </div>
            <div className="text-sm text-neutral-600 mt-2 font-mono">
              {summary.summary.utilization_rate}% utilized
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card p-6 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center border border-amber-200 group-hover:scale-110 transition-transform">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-sm font-medium text-neutral-600 uppercase tracking-wider">Pending</h3>
            </div>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(summary.summary.total_pending)}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card p-6 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center border border-purple-200 group-hover:scale-110 transition-transform">
                <Users className="w-5 h-5 text-purple-600" />
              </div>
              <h3 className="text-sm font-medium text-neutral-600 uppercase tracking-wider">Beneficiaries</h3>
            </div>
            <div className="text-2xl font-bold text-purple-600">
              {summary.summary.beneficiaries_served.toLocaleString()}
            </div>
            <div className="text-sm text-neutral-600 mt-2 font-mono">
              of {summary.summary.beneficiaries_planned.toLocaleString()} planned
              ({summary.summary.service_delivery_rate}%)
            </div>
          </motion.div>
        </div>
      )}

      {/* Utilization Progress */}
      {summary && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="card p-6"
        >
          <h3 className="text-lg font-bold text-neutral-900 mb-6 flex items-center gap-2">
            <div className="w-2 h-6 bg-primary rounded-full" />
            Fund Utilization Progress
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Overall Utilization Rate</span>
              <span className="font-bold text-green-600">
                {summary.summary.utilization_rate}%
              </span>
            </div>
            <div className="w-full bg-neutral-200 rounded-full h-4 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${summary.summary.utilization_rate}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* Scheme-wise Allocations */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="card p-6"
      >
        <h3 className="text-lg font-bold text-neutral-900 mb-6 flex items-center gap-2">
          <div className="w-2 h-6 bg-cyan-600 rounded-full" />
          Scheme-wise Fund Allocation
        </h3>
        <div className="space-y-4">
          {allocations.length === 0 ? (
            <div className="text-center py-12 bg-neutral-50 rounded-xl border border-neutral-200">
              <Shield className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
              <p className="text-neutral-600">No fund allocations found for this location</p>
            </div>
          ) : (
            allocations.map((allocation, i) => (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.1 }}
                key={allocation.id}
                className="bg-white border border-neutral-200 rounded-xl p-5 hover:shadow-lg hover:border-neutral-300 transition-all duration-300 group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-neutral-900 group-hover:text-primary transition-colors flex items-center gap-2">
                      {allocation.location.panchayat ||
                        allocation.location.block ||
                        allocation.location.district}
                    </h3>
                    {allocation.location.ward && (
                      <p className="text-sm text-neutral-600 mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> Ward: {allocation.location.ward}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      allocation.utilization_percentage >= 75
                        ? "bg-green-100 text-green-700 border border-green-200"
                        : allocation.utilization_percentage >= 50
                        ? "bg-amber-100 text-amber-700 border border-amber-200"
                        : "bg-red-100 text-red-700 border border-red-200"
                    }`}
                  >
                    {allocation.utilization_percentage}% utilized
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div>
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Allocated</p>
                    <p className="font-bold text-neutral-900 font-mono">
                      {formatCurrency(allocation.allocated_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Utilized</p>
                    <p className="font-bold text-green-600 font-mono">
                      {formatCurrency(allocation.utilized_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Pending</p>
                    <p className="font-bold text-amber-600 font-mono">
                      {formatCurrency(allocation.pending_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Beneficiaries</p>
                    <p className="font-bold text-neutral-900 font-mono">
                      <span className="text-purple-600">{allocation.beneficiaries_served}</span>
                      <span className="text-neutral-400 mx-1">/</span>
                      {allocation.beneficiaries_planned}
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="w-full bg-neutral-200 rounded-full h-1.5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${allocation.utilization_percentage}%` }}
                      transition={{ duration: 1, delay: 0.5 }}
                      className={`h-full rounded-full ${
                        allocation.utilization_percentage >= 75
                          ? "bg-green-500"
                          : allocation.utilization_percentage >= 50
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                    />
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </motion.div>

      {/* Transparency Note */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="bg-blue-50 border border-blue-200 rounded-xl p-5 relative overflow-hidden group"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-blue-50 via-blue-100 to-blue-50 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
        <div className="flex items-start gap-4 relative z-10">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center border border-blue-300 shrink-0">
            <Shield className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h4 className="font-bold text-blue-700 mb-1">
              Complete Transparency
            </h4>
            <p className="text-sm text-blue-600 leading-relaxed">
              All fund allocations and utilizations are publicly visible and
              immutable. Every rupee can be traced from allocation to disbursement,
              making corruption impossible.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
