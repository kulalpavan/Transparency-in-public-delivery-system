'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Navbar } from '@/components/layout/Navbar'
import { DynamicFormGenerator } from '@/components/DynamicFormGenerator'
import { api } from '@/lib/api'
import toast from 'react-hot-toast'
import { FileText, Send, ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { motion } from 'framer-motion'

function NewApplicationContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const schemeParam = searchParams.get('scheme')
  const fromVerification = searchParams.get('from') === 'verification'
  
  const [selectedScheme, setSelectedScheme] = useState(schemeParam || '')
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [isFormValid, setIsFormValid] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [bankDetails, setBankDetails] = useState({
    bank_account: '',
    ifsc_code: '',
  })
  const [autoFilledFields, setAutoFilledFields] = useState<string[]>([])

  // Fetch scheme details if scheme code is provided
  const { data: schemeDetails, isLoading: loadingScheme } = useQuery({
    queryKey: ['scheme', selectedScheme],
    queryFn: () => api.get(`/schemes/${selectedScheme}`).then(r => r.data),
    enabled: !!selectedScheme,
  })

  // Auto-fill form data from verified documents
  useEffect(() => {
    if (!fromVerification || !schemeDetails) return

    const consolidatedDataStr = sessionStorage.getItem('extracted_data_consolidated')
    const verifiedDocs = sessionStorage.getItem('verified_documents')
    
    if (!consolidatedDataStr && !verifiedDocs) return

    try {
      // Get consolidated extracted data
      const extractedData = consolidatedDataStr ? JSON.parse(consolidatedDataStr) : {}
      
      const filledFields: string[] = []
      const newFormData: Record<string, any> = {}
      const newBankDetails = { ...bankDetails }

      // Comprehensive field mapping
      const fieldMappings: Record<string, string[]> = {
        // Bank details
        'bank_account': ['account_number', 'bank_account', 'acc_no', 'account_no'],
        'ifsc_code': ['ifsc', 'ifsc_code', 'ifsc_code'],
        
        // Personal details
        'name': ['name', 'full_name', 'applicant_name', 'student_name'],
        'dob': ['dob', 'date_of_birth', 'birth_date'],
        'father_name': ['father_name', 'fathers_name', 'parent_name'],
        'mother_name': ['mother_name', 'mothers_name'],
        'address': ['address', 'permanent_address', 'current_address'],
        'mobile': ['mobile', 'phone', 'contact', 'mobile_number'],
        'email': ['email', 'email_id', 'email_address'],
        
        // Income & Category
        'annual_income': ['annual_income', 'income', 'family_income', 'yearly_income'],
        'caste': ['caste', 'category', 'social_category'],
        
        // Education fields
        'institution_name': ['institution', 'institution_name', 'school_name', 'college_name'],
        'course_name': ['course', 'course_name', 'stream', 'branch'],
        'marks_percentage': ['marks', 'percentage', 'marks_percentage', 'score'],
        'cgpa': ['cgpa', 'gpa', 'grade_point'],
        'enrollment_number': ['enrollment', 'enrollment_number', 'roll_number', 'registration_number'],
        'year_of_study': ['year', 'year_of_study', 'current_year'],
        'education_level': ['class', 'std', 'education_level', 'qualification'],
        
        // Land/Agriculture fields
        'land_survey_number': ['survey_number', 'survey_no', 'khata_number'],
        'total_land_area': ['land_area', 'total_land', 'land_holding'],
        'land_location': ['village', 'location', 'land_location'],
      }

      // Process extracted data
      Object.entries(extractedData).forEach(([extractedKey, value]) => {
        if (!value || value === 'N/A' || value === '') return

        const normalizedKey = extractedKey.toLowerCase().trim()
        let mapped = false

        // Check bank details separately
        if (fieldMappings['bank_account'].some(k => normalizedKey.includes(k))) {
          newBankDetails.bank_account = String(value)
          filledFields.push('Bank Account')
          mapped = true
        } else if (fieldMappings['ifsc_code'].some(k => normalizedKey.includes(k))) {
          newBankDetails.ifsc_code = String(value)
          filledFields.push('IFSC Code')
          mapped = true
        }

        // Map to form fields
        if (!mapped) {
          for (const [formField, possibleNames] of Object.entries(fieldMappings)) {
            if (formField === 'bank_account' || formField === 'ifsc_code') continue
            
            if (possibleNames.some(name => normalizedKey.includes(name.toLowerCase()))) {
              newFormData[formField] = value
              filledFields.push(formField.replace(/_/g, ' '))
              mapped = true
              break
            }
          }
        }

        // If not mapped, try direct field name match with custom fields
        if (!mapped && schemeDetails?.scheme_metadata?.custom_fields) {
          const customField = schemeDetails.scheme_metadata.custom_fields.find(
            (f: any) => {
              const fieldId = f.id.toLowerCase()
              const fieldLabel = f.label.toLowerCase()
              return fieldId.includes(normalizedKey) || 
                     normalizedKey.includes(fieldId) ||
                     fieldLabel.includes(normalizedKey) ||
                     normalizedKey.includes(fieldLabel.split(' ')[0])
            }
          )
          if (customField) {
            newFormData[customField.id] = value
            filledFields.push(customField.label)
            mapped = true
          }
        }

        // Last resort: store with original key
        if (!mapped) {
          newFormData[extractedKey] = value
          filledFields.push(extractedKey.replace(/_/g, ' '))
        }
      })

      // Apply the data
      if (Object.keys(newFormData).length > 0 || newBankDetails.bank_account) {
        setFormData(prev => ({ ...prev, ...newFormData }))
        setBankDetails(newBankDetails)
        setAutoFilledFields(filledFields)
        
        const uniqueFields = Array.from(new Set(filledFields))
        toast.success(
          `✓ Auto-filled ${uniqueFields.length} field(s) from verified documents!`,
          { duration: 5000 }
        )
        
        console.log('Auto-filled data:', { formData: newFormData, bankDetails: newBankDetails })
      }
    } catch (e) {
      console.error('Failed to load verified documents:', e)
      toast.error('Failed to load verified document data')
    }
  }, [fromVerification, schemeDetails])

  // Fetch all schemes for selection
  const { data: allSchemes } = useQuery({
    queryKey: ['all-schemes'],
    queryFn: () => api.get('/schemes').then(r => r.data),
    enabled: !selectedScheme,
  })

  const createApplicationMutation = useMutation({
    mutationFn: (data: any) => api.post('/citizen/applications', data).then(r => r.data),
    onSuccess: (data) => {
      toast.success('Application submitted successfully!')
      router.push(`/citizen/applications/${data.application_id}/track`)
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail || 'Failed to submit application'
      toast.error(detail)
    },
  })

  const handleFormValidation = (isValid: boolean, errors: Record<string, string>) => {
    setIsFormValid(isValid)
    setFormErrors(errors)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedScheme) {
      toast.error('Please select a scheme')
      return
    }

    if (!isFormValid) {
      toast.error('Please fill all required fields correctly')
      return
    }

    // Validate bank details if scheme requires DBT
    if (schemeDetails?.disbursement_method === 'DBT') {
      if (!bankDetails.bank_account || !bankDetails.ifsc_code) {
        toast.error('Bank account details are required for this scheme')
        return
      }
    }

    createApplicationMutation.mutate({
      scheme_id: selectedScheme,
      form_data: formData,
      bank_account: bankDetails.bank_account || null,
      ifsc_code: bankDetails.ifsc_code || null,
    })
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-4xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-12">
          <Link 
            href="/citizen/applications" 
            className="inline-flex items-center gap-2 text-neutral-600 hover:text-primary transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Applications
          </Link>
          <h1 className="text-4xl font-black text-black mb-3 tracking-tight">
            New Application
          </h1>
          <p className="text-black text-lg">
            Apply for a government welfare scheme
          </p>
        </div>

        {/* Application Form */}
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Scheme Selection */}
          <div className="card p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-black">Select Scheme</h2>
            </div>

            {selectedScheme && schemeDetails ? (
              <div className="bg-primary/5 border-2 border-primary/30 rounded-xl p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-black mb-1">
                      {schemeDetails.scheme_name}
                    </h3>
                    <p className="text-black text-sm font-medium">
                      {schemeDetails.ministry}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedScheme('')}
                    className="text-sm text-primary hover:text-primary/80 font-semibold"
                  >
                    Change
                  </button>
                </div>
                
                {schemeDetails.objective && (
                  <p className="text-black text-sm leading-relaxed mt-3">
                    {schemeDetails.objective}
                  </p>
                )}
              </div>
            ) : (
              <div>
                {loadingScheme ? (
                  <div className="text-center py-8 text-neutral-600">Loading scheme...</div>
                ) : (
                  <select
                    value={selectedScheme}
                    onChange={(e) => setSelectedScheme(e.target.value)}
                    className="input w-full"
                    required
                  >
                    <option value="">-- Select a Scheme --</option>
                    {allSchemes?.schemes?.map((scheme: any) => (
                      <option key={scheme.scheme_code} value={scheme.scheme_code}>
                        {scheme.scheme_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Auto-filled Data Banner */}
          {autoFilledFields.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="card bg-emerald-50 border-2 border-emerald-200 p-6"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-emerald-900 mb-2">
                    Data Auto-filled from Verified Documents
                  </h3>
                  <p className="text-emerald-800 text-sm mb-3">
                    The following fields were automatically filled from your verified documents:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {autoFilledFields.map((field, i) => (
                      <span key={i} className="bg-emerald-100 text-emerald-700 border border-emerald-300 px-3 py-1 rounded-full text-xs font-semibold">
                        {field}
                      </span>
                    ))}
                  </div>
                  <p className="text-emerald-700 text-xs mt-3 font-medium">
                    Please review and update any fields if needed before submitting.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Dynamic Application Form */}
          {selectedScheme && schemeDetails?.scheme_metadata && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-8"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-2xl font-bold text-neutral-900">Application Form</h2>
              </div>

              <DynamicFormGenerator
                metadata={schemeDetails.scheme_metadata}
                formData={formData}
                onFormDataChange={setFormData}
                onValidate={handleFormValidation}
              />
            </motion.div>
          )}

          {/* Bank Details (for DBT schemes) */}
          {selectedScheme && schemeDetails?.disbursement_method === 'DBT' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-8"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-black">Bank Account Details</h2>
                  <p className="text-black text-sm">For Direct Benefit Transfer (DBT)</p>
                </div>
              </div>

              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mb-6">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-blue-900 text-sm font-medium">
                    Benefits will be transferred directly to your bank account. Please ensure the details are correct.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    Bank Account Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankDetails.bank_account}
                    onChange={(e) => setBankDetails({...bankDetails, bank_account: e.target.value})}
                    placeholder="Enter account number"
                    className="input w-full"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    IFSC Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankDetails.ifsc_code}
                    onChange={(e) => setBankDetails({...bankDetails, ifsc_code: e.target.value.toUpperCase()})}
                    placeholder="e.g., SBIN0001234"
                    className="input w-full"
                    required
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* Important Notice */}
          {selectedScheme && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-blue-50 border border-blue-200 rounded-xl p-6"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-blue-900 mb-2">Before You Submit</h4>
                  <ul className="text-blue-800 text-sm space-y-1 list-disc list-inside">
                    <li>Ensure all information provided is accurate and complete</li>
                    <li>Keep digital copies of all required documents ready</li>
                    <li>You can track your application status in real-time after submission</li>
                    <li>Officers will review your application within the SLA timeline</li>
                  </ul>
                </div>
              </div>
            </motion.div>
          )}

          {/* Submit Button */}
          {selectedScheme && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-4"
            >
              <button
                type="submit"
                disabled={createApplicationMutation.isPending || !isFormValid}
                className="btn-primary flex-1 flex items-center justify-center gap-2 py-4 text-base disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createApplicationMutation.isPending ? (
                  <>
                    <div className="spinner" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Submit Application
                  </>
                )}
              </button>
              <Link href="/citizen/applications" className="btn-secondary py-4 px-6">
                Cancel
              </Link>
            </motion.div>
          )}
          
          {/* Validation Message */}
          {selectedScheme && !isFormValid && Object.keys(formErrors).length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 border-2 border-red-200 rounded-xl p-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-red-900 font-bold mb-1">Form Incomplete</p>
                  <p className="text-red-800 text-sm">
                    Please fill all required fields before submitting the application.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </form>
      </div>
    </div>
  )
}

export default function NewApplicationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="spinner" />
      </div>
    }>
      <NewApplicationContent />
    </Suspense>
  )
}
