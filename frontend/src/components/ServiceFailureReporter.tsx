"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle, Copy, RefreshCw, Shield, Clock, XCircle, DollarSign, Star, MailX } from "lucide-react";
import { api } from "@/lib/api";

interface ServiceFailureFormProps {
  citizenProfile?: {
    state?: string;
    district?: string;
  };
  onSuccess?: () => void;
}

export default function ServiceFailureReporter({
  citizenProfile,
  onSuccess,
}: ServiceFailureFormProps) {
  const [formData, setFormData] = useState({
    failure_type: "delay",
    description: "",
    state: citizenProfile?.state || "",
    district: citizenProfile?.district || "",
    block: "",
    panchayat: "",
    ward: "",
    office_location: "",
    scheme_id: "",
    application_id: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportDetails, setReportDetails] = useState<any>(null);

  const failureTypes = [
    { value: "delay", label: "Service Delay", icon: <Clock className="w-5 h-5" />, color: "amber-500" },
    { value: "denial", label: "Unfair Denial", icon: <XCircle className="w-5 h-5" />, color: "red-500" },
    { value: "corruption", label: "Corruption/Bribery", icon: <DollarSign className="w-5 h-5" />, color: "purple-500" },
    { value: "poor_quality", label: "Poor Quality", icon: <Star className="w-5 h-5" />, color: "blue-500" },
    { value: "no_response", label: "No Response", icon: <MailX className="w-5 h-5" />, color: "gray-400" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.post("/failures/report", formData);
      
      setReportDetails(data);
      setSuccess(true);

      // Reset form
      setFormData({
        ...formData,
        description: "",
        office_location: "",
        scheme_id: "",
        application_id: "",
      });

      if (onSuccess) onSuccess();
    } catch (err: any) {
      const errorMessage = err?.response?.data?.detail || err?.message || "Failed to submit report";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (success && reportDetails) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="card p-6"
      >
        <div className="flex items-center gap-3 mb-6 pb-6 border-b border-neutral-200">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
            <CheckCircle className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-neutral-900">Report Submitted</h2>
            <p className="text-sm text-neutral-600">Your issue has been recorded</p>
          </div>
        </div>

        <div className="space-y-4">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-neutral-50 rounded-lg p-4">
              <span className="text-xs text-neutral-500 font-medium">Report ID</span>
              <p className="font-mono text-neutral-900 font-semibold mt-1">
                {reportDetails.failure_id}
              </p>
            </div>
            <div className="bg-neutral-50 rounded-lg p-4">
              <span className="text-xs text-neutral-500 font-medium">Timestamp</span>
              <p className="text-neutral-900 font-semibold mt-1 text-sm">
                {new Date(reportDetails.timestamp).toLocaleString()}
              </p>
            </div>
          </div>
          
          <div className="bg-neutral-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-3.5 h-3.5 text-neutral-500" />
              <span className="text-xs text-neutral-500 font-medium">Verification Hash</span>
            </div>
            <div className="flex items-center gap-2">
              <p className="font-mono text-xs text-neutral-700 break-all flex-1">
                {reportDetails.timestamp_hash}
              </p>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(reportDetails.timestamp_hash);
                }}
                className="p-2 rounded-md hover:bg-neutral-200 text-neutral-600 hover:text-neutral-900 transition-colors"
                title="Copy Hash"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => {
                setSuccess(false);
                setReportDetails(null);
              }}
              className="flex-1 btn-secondary"
            >
              <RefreshCw className="w-4 h-4" /> Report Another
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(
                  `Report ID: ${reportDetails.failure_id}\nHash: ${reportDetails.timestamp_hash}`
                );
              }}
              className="flex-1 btn-primary"
            >
              <Copy className="w-4 h-4" /> Copy Details
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-6"
    >
      <div className="mb-6 pb-6 border-b border-neutral-200">
        <h2 className="text-xl font-bold text-neutral-900 mb-1">
          Report Service Issue
        </h2>
        <p className="text-sm text-neutral-600">
          Submit verifiable reports for transparency and accountability
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Failure Type */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-3">
            Issue Type <span className="text-red-600">*</span>
          </label>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
            {failureTypes.map((type) => {
              const isSelected = formData.failure_type === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, failure_type: type.value })}
                  className={`rounded-lg p-3 flex flex-col items-center gap-2 transition-all border text-center ${
                    isSelected 
                      ? 'bg-primary text-white border-primary shadow-sm' 
                      : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
                  }`}
                >
                  <div className={`w-5 h-5 flex items-center justify-center ${isSelected ? 'opacity-100' : 'opacity-60'}`}>
                    {type.icon}
                  </div>
                  <span className="text-xs font-medium leading-tight">{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Description <span className="text-red-600">*</span>
          </label>
          <textarea
            required
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={4}
            className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all resize-none text-sm"
            placeholder="Describe the issue in detail..."
          />
          <p className="text-xs text-neutral-500 mt-1.5">
            Include dates, names, and relevant details
          </p>
        </div>

        {/* Location */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              State <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.state}
              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-2.5 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              District <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.district}
              onChange={(e) => setFormData({ ...formData, district: e.target.value })}
              className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-2.5 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Panchayat/Block
            </label>
            <input
              type="text"
              value={formData.panchayat}
              onChange={(e) => setFormData({ ...formData, panchayat: e.target.value })}
              className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-2.5 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Ward <span className="text-neutral-500 text-xs">(optional)</span>
            </label>
            <input
              type="text"
              value={formData.ward}
              onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
              className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-2.5 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Office Location */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Office/Department
          </label>
          <input
            type="text"
            value={formData.office_location}
            onChange={(e) => setFormData({ ...formData, office_location: e.target.value })}
            className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-2.5 text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            placeholder="District Collector Office, Block Development Office..."
          />
        </div>

        {/* Error Display */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <p className="text-red-600 text-sm">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed py-2.5"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <span className="font-semibold">Submit Report</span>
          )}
        </button>

        {/* Privacy Note */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
          <Shield className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-blue-700 leading-relaxed">
              Reports are publicly visible and timestamped for transparency and accountability.
            </p>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
