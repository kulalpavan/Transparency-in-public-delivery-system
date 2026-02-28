"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, CheckCircle, XCircle, HelpCircle, RefreshCw, Clock, Database, Filter, BrainCircuit, ChevronDown } from "lucide-react";

interface CitizenProfile {
  age?: number;
  gender?: string;
  state?: string;
  district?: string;
  annual_income?: number;
  caste_category?: string;
}

interface QuickEligibilityProps {
  profile: CitizenProfile;
  onSchemeSelect?: (schemeId: string) => void;
}

export default function QuickEligibilityChecker({
  profile,
  onSchemeSelect,
}: QuickEligibilityProps) {
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<number>(0);

  const runQuickCheck = async () => {
    setChecking(true);
    setError(null);
    setStartTime(Date.now());

    try {
      // First, fetch popular schemes
      const schemesRes = await fetch("/api/schemes/list?limit=20");
      if (!schemesRes.ok) throw new Error("Failed to fetch schemes");

      const schemesData = await schemesRes.json();
      const schemes = schemesData.schemes || [];

      // Run batch eligibility check
      const batchRes = await fetch("/api/ai/batch-eligibility-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemes: schemes,
          citizen_profile: profile,
        }),
      });

      if (!batchRes.ok) throw new Error("Batch eligibility check failed");

      const batchData = await batchRes.json();
      setResults(batchData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (profile?.state && profile?.age) {
      runQuickCheck();
    }
  }, [profile]);

  const getEligibilityIcon = (eligible: boolean | null) => {
    if (eligible === true) return <CheckCircle className="w-6 h-6 text-accent-green" />;
    if (eligible === false) return <XCircle className="w-6 h-6 text-red-600" />;
    return <HelpCircle className="w-6 h-6 text-amber-600" />;
  };

  if (checking) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="card p-10 flex flex-col items-center justify-center text-center"
      >
        <div className="relative z-10">
          <div className="relative w-20 h-20 mx-auto mb-5">
            <div className="absolute inset-0 border-4 border-primary/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Zap className="w-7 h-7 text-primary animate-pulse" />
            </div>
          </div>
          
          <h3 className="text-xl font-bold text-neutral-900 mb-2">
            AI Eligibility Engine Running
          </h3>
          <p className="text-neutral-600 mb-6 max-w-md mx-auto text-sm">
            Analyzing {profile?.age ? "age" : ""}, {profile?.gender ? "gender" : ""},{" "}
            {profile?.state ? "location" : ""} and other criteria against our scheme database...
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-md mx-auto text-left">
            <div className="flex items-center gap-3 mb-2">
              <Clock className="w-4 h-4 text-primary" />
              <p className="text-sm text-neutral-700 font-medium">
                Target: Complete in under 2 minutes
              </p>
            </div>
            <p className="text-xs text-neutral-500 pl-7">
              Using cached results, rule-based pre-filtering, and optimized AI queries for maximum speed.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  if (error) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-red-50 border border-red-200 rounded-lg p-6 text-center"
      >
        <div className="relative z-10">
          <XCircle className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <p className="text-red-700 font-semibold text-base mb-5">{error}</p>
          <button
            onClick={runQuickCheck}
            className="bg-red-100 border border-red-300 text-red-700 px-6 py-2.5 rounded-lg hover:bg-red-200 transition-colors font-semibold flex items-center justify-center gap-2 mx-auto"
          >
            <RefreshCw className="w-4 h-4" /> Retry Check
          </button>
        </div>
      </motion.div>
    );
  }

  if (!results) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-10 text-center"
      >
        <div className="relative z-10">
          <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/30 mx-auto mb-5">
            <Zap className="w-7 h-7 text-primary" />
          </div>
          <h3 className="text-xl font-bold text-neutral-900 mb-2">
            Quick Eligibility Verification
          </h3>
          <p className="text-neutral-600 mb-6 max-w-md mx-auto text-sm">
            Check your eligibility for multiple schemes in under 2 minutes using our advanced AI engine.
          </p>
          <button
            onClick={runQuickCheck}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Zap className="w-4 h-4" />
            <span>Start Quick Check</span>
          </button>
        </div>
      </motion.div>
    );
  }

  const eligibleSchemes = results.results.filter(
    (r: any) => r.eligible === true
  );

  return (
    <div className="space-y-6">
      {/* Performance Banner */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-br from-primary/10 to-blue-50 border border-primary/30 rounded-lg p-6"
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center border border-primary/30 shrink-0">
              {results.performance.includes("Excellent") ? (
                <Zap className="w-7 h-7 text-primary" />
              ) : (
                <CheckCircle className="w-7 h-7 text-primary" />
              )}
            </div>
            <div>
              <h3 className="text-2xl font-bold text-neutral-900">
                Eligibility Check Complete!
              </h3>
              <p className="text-neutral-700 font-medium mt-1">
                {results.total_schemes_checked} schemes checked in{" "}
                <span className="text-primary font-bold">{results.response_time_seconds}s</span>
              </p>
            </div>
          </div>
          <div className="text-center md:text-right bg-white px-6 py-3 rounded-lg border border-neutral-200 shadow-sm">
            <div className="text-4xl font-black text-primary">
              {eligibleSchemes.length}
            </div>
            <div className="text-xs text-neutral-600 font-semibold uppercase tracking-wider mt-1">
              Eligible Schemes
            </div>
          </div>
        </div>
      </motion.div>

      {/* Performance Stats */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card p-6"
      >
        <h4 className="text-sm font-semibold text-neutral-700 mb-4 uppercase tracking-wider flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-primary" /> Engine Performance
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <p className="text-xs text-neutral-600">Response Time</p>
            </div>
            <p className="text-2xl font-bold text-blue-600">
              {results.response_time_seconds}s
            </p>
          </div>
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Database className="w-4 h-4 text-purple-600" />
              <p className="text-xs text-neutral-600">Cached Results</p>
            </div>
            <p className="text-2xl font-bold text-purple-600">
              {results.cached_results}
            </p>
          </div>
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Filter className="w-4 h-4 text-amber-600" />
              <p className="text-xs text-neutral-600">Fast Filtered</p>
            </div>
            <p className="text-2xl font-bold text-amber-600">
              {results.fast_filtered}
            </p>
          </div>
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <BrainCircuit className="w-4 h-4 text-primary" />
              <p className="text-xs text-neutral-600">AI Queries</p>
            </div>
            <p className="text-2xl font-bold text-primary">
              {results.rag_queries}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Eligible Schemes */}
      {eligibleSchemes.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card p-6"
        >
          <h4 className="text-lg font-bold text-neutral-900 mb-6 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-primary" /> Schemes You're Eligible For
          </h4>
          <div className="space-y-4">
            {eligibleSchemes.map((result: any, index: number) => (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + index * 0.1 }}
                key={result.scheme_id}
                className="group relative overflow-hidden rounded-lg border border-primary/30 bg-primary/5 p-5 hover:bg-primary/10 transition-all cursor-pointer"
                onClick={() =>
                  onSchemeSelect && onSchemeSelect(result.scheme_id)
                }
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <h4 className="text-lg font-bold text-neutral-900 group-hover:text-primary transition-colors">
                      {result.scheme_name}
                    </h4>
                    <p className="text-sm text-neutral-700 mt-2 leading-relaxed">
                      {result.explanation || result.reason}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {result.cached && (
                        <span className="inline-flex items-center gap-1 text-xs bg-purple-100 text-purple-700 border border-purple-300 px-2.5 py-1 rounded-full">
                          <Database className="w-3 h-3" /> Instant (Cached)
                        </span>
                      )}
                      {result.fast_filtered && (
                        <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full">
                          <Filter className="w-3 h-3" /> Fast Check
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                    {getEligibilityIcon(result.eligible)}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Ineligible Schemes (collapsed by default) */}
      {results.ineligible_schemes > 0 && (
        <motion.details 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="group card overflow-hidden"
        >
          <summary className="cursor-pointer list-none p-6 flex justify-between items-center hover:bg-neutral-50 transition-colors">
            <h4 className="text-lg font-bold text-neutral-700 flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-600" /> Schemes You're Not Eligible For
            </h4>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium bg-neutral-100 text-neutral-700 px-3 py-1 rounded-full">
                {results.ineligible_schemes} Schemes
              </span>
              <ChevronDown className="w-5 h-5 text-neutral-500 group-open:rotate-180 transition-transform" />
            </div>
          </summary>
          <div className="p-6 pt-0 border-t border-neutral-200">
            <div className="space-y-3 mt-4">
              {results.results
                .filter((r: any) => r.eligible === false)
                .map((result: any) => (
                  <div
                    key={result.scheme_id}
                    className="border border-neutral-200 rounded-lg p-4 bg-neutral-50"
                  >
                    <h4 className="font-semibold text-neutral-900 text-sm">
                      {result.scheme_name}
                    </h4>
                    <p className="text-xs text-red-700 mt-2 flex items-start gap-2">
                      <XCircle className="w-3 h-3 shrink-0 mt-0.5" />
                      {result.reason}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </motion.details>
      )}

      {/* Recheck Button */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="text-center pt-4"
      >
        <button
          onClick={runQuickCheck}
          className="bg-white border border-neutral-300 text-neutral-700 px-8 py-3 rounded-lg hover:bg-neutral-50 transition-colors font-semibold inline-flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Run Check Again
        </button>
      </motion.div>
    </div>
  );
}
