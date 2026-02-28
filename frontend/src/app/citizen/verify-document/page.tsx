'use client'

import { useState, useEffect } from 'react'
import { Upload, FileCheck, AlertCircle, CheckCircle, XCircle, Scan, FileText, CreditCard, User, Home, ArrowRight } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { useSearchParams, useRouter } from 'next/navigation'

const DOCUMENT_TYPES = [
  { value: 'aadhaar', label: 'Aadhaar Card', icon: CreditCard, description: 'Identity proof' },
  { value: 'pan', label: 'PAN Card', icon: CreditCard, description: 'Identity & tax proof' },
  { value: 'income_certificate', label: 'Income Certificate', icon: FileText, description: 'Income verification' },
  { value: 'caste_certificate', label: 'Caste Certificate', icon: FileText, description: 'Category proof' },
  { value: 'address_proof', label: 'Address Proof', icon: Home, description: 'Residence verification' },
  { value: 'bank_passbook', label: 'Bank Passbook', icon: FileText, description: 'Account verification' },
  { value: 'photo_id', label: 'Photo ID', icon: User, description: 'Any government ID' },
  { value: 'marksheet', label: 'Marksheet / Report Card', icon: FileText, description: 'Academic records' },
  { value: 'bonafide', label: 'Bonafide Certificate', icon: FileText, description: 'Institution proof' },
  { value: 'land_ownership', label: 'Land Ownership / 7/12 Extract', icon: FileText, description: 'Land documents' },
]

export default function DocumentVerificationPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const schemeCode = searchParams?.get('scheme')
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [documentType, setDocumentType] = useState('')
  const [result, setResult] = useState<any>(null)
  const [verifiedDocuments, setVerifiedDocuments] = useState<any[]>([])
  const [schemeInfo, setSchemeInfo] = useState<any | null>(null)

  // Fetch scheme details if scheme code is provided
  useEffect(() => {
    if (schemeCode) {
      const selected = sessionStorage.getItem('selected_scheme')
      if (selected) {
        try {
          const scheme = JSON.parse(selected)
          setSchemeInfo(scheme)
        } catch (e) {
          console.error('Failed to parse scheme info:', e)
        }
      }
      
      // Also fetch from API to get metadata
      api.get(`/schemes/${schemeCode}`).then(res => {
        setSchemeInfo((prev: any) => ({ ...(prev || {}), ...res.data }))
      }).catch(err => {
        console.error('Failed to fetch scheme:', err)
      })
    }
  }, [schemeCode])

  const verifyMutation = useMutation({
    mutationFn: async (data: { documentType: string; fileBase64: string }) => {
      const payload = {
        document_id: `doc_${Date.now()}`,
        document_type: data.documentType,
        file_content_b64: data.fileBase64,
        use_textract: false
      }
      return api.post('http://localhost:8002/api/ai/ocr-verify', payload).then(r => r.data)
    },
    onSuccess: (data) => {
      setResult(data)
      if (data.valid) {
        toast.success('Document verified successfully!')
        
        // Store verified document data with all extracted fields
        const docData = {
          type: documentType,
          extractedData: data.extracted_data || {},
          confidence: data.confidence || 0,
          timestamp: Date.now(),
          fileName: selectedFile?.name,
          ocrEngine: data.ocr_engine
        }
        
        setVerifiedDocuments(prev => {
          // Remove duplicate document types (keep latest)
          const filtered = prev.filter(d => d.type !== documentType)
          const updated = [...filtered, docData]
          
          // Store in sessionStorage for use in application form
          sessionStorage.setItem('verified_documents', JSON.stringify(updated))
          
          // Also store a consolidated data object for easier access
          const consolidatedData: Record<string, any> = {}
          updated.forEach(doc => {
            if (doc.extractedData) {
              Object.entries(doc.extractedData).forEach(([key, value]) => {
                if (value && value !== 'N/A' && value !== '') {
                  consolidatedData[key] = value
                }
              })
            }
          })
          sessionStorage.setItem('extracted_data_consolidated', JSON.stringify(consolidatedData))
          
          return updated
        })
      } else {
        toast.error('Document has issues — check the results below')
      }
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.detail || error?.message || ''
      if (msg.includes('fetch') || msg.includes('Network') || error?.code === 'ERR_NETWORK') {
        toast.error('AI engine is offline — cannot verify documents right now')
      } else {
        toast.error('Verification failed: ' + (msg || 'Unknown error'))
      }
      console.error(error)
    },
  })

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file')
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB')
      return
    }

    setSelectedFile(file)
    
    // Create preview URL
    const reader = new FileReader()
    reader.onload = () => {
      setPreviewUrl(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const handleVerify = async () => {
    if (!selectedFile || !documentType) {
      toast.error('Please select both document type and file')
      return
    }

    // Convert file to base64
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result as string
      // Remove data:image/...;base64, prefix
      const base64Content = base64.split(',')[1]
      verifyMutation.mutate({ documentType, fileBase64: base64Content })
    }
    reader.readAsDataURL(selectedFile)
  }

  const resetForm = () => {
    setSelectedFile(null)
    setPreviewUrl(null)
    setDocumentType('')
    setResult(null)
  }

  // Get required documents for the scheme
  const getRequiredDocuments = () => {
    // Check if this is an education/scholarship scheme - never show land documents
    const category = schemeInfo?.scheme_metadata?.category?.toLowerCase() || ''
    const schemeName = schemeInfo?.name?.toLowerCase() || schemeInfo?.scheme_name?.toLowerCase() || ''
    const isEducationScheme = category.includes('education') || 
                              category.includes('scholarship') ||
                              schemeName.includes('scholarship') ||
                              schemeName.includes('matric') ||
                              schemeName.includes('student') ||
                              schemeName.includes('pragati') ||
                              schemeName.includes('pmss')
    
    if (!schemeInfo?.scheme_metadata?.required_documents) {
      // If no metadata, filter based on category/name
      if (isEducationScheme) {
        return DOCUMENT_TYPES.filter(doc => doc.value !== 'land_ownership')
      }
      return DOCUMENT_TYPES // Show all if no scheme selected
    }
    
   const required = schemeInfo.scheme_metadata.required_documents
    
    // Map scheme document IDs to our document types
    const documentMapping: Record<string, string[]> = {
      'aadhaar': ['aadhaar'],
      'aadhaar_card': ['aadhaar'],
      'pan': ['pan'],
      'pan_card': ['pan'],
      'income_certificate': ['income_certificate'],
      'income_proof': ['income_certificate'],
      'caste_certificate': ['caste_certificate'],
      'category_certificate': ['caste_certificate'],
      'address_proof': ['address_proof'],
      'bank_passbook': ['bank_passbook'],
      'bank_account': ['bank_passbook'],
      'photo_id': ['photo_id'],
      'marksheet': ['marksheet'],
      'grade_card': ['marksheet'],
      'bonafide': ['bonafide'],
      'bonafide_certificate': ['bonafide'],
      'land_ownership_proof': ['land_ownership'],
      'land_documents': ['land_ownership'],
      'land_records': ['land_ownership'],
      'fee_receipt': ['marksheet'], // Use marksheet icon for education documents
      'admission_letter': ['bonafide'],
    }
    
    // Get all document types that should be shown
    const allowedTypes = new Set<string>()
    required.forEach((req: any) => {
      const docId = req.id?.toLowerCase() || req.label?.toLowerCase() || ''
      const mappedTypes = documentMapping[docId]
      if (mappedTypes) {
        mappedTypes.forEach(t => allowedTypes.add(t))
      } else {
        // If no mapping, try to match by keywords
        Object.entries(documentMapping).forEach(([key, values]) => {
          if (docId.includes(key) || key.includes(docId)) {
            values.forEach(v => allowedTypes.add(v))
          }
        })
      }
    })
    
    // For education schemes, explicitly exclude land documents
    if (isEducationScheme) {
      allowedTypes.delete('land_ownership')
    }
    
    // Filter document types
    const result = DOCUMENT_TYPES.filter(doc => allowedTypes.has(doc.value))
    
    // If no documents matched, return education-relevant docs for education schemes
    if (result.length === 0 && isEducationScheme) {
      return DOCUMENT_TYPES.filter(doc => 
        doc.value !== 'land_ownership' && 
        (doc.value === 'aadhaar' || doc.value === 'income_certificate' || 
         doc.value === 'caste_certificate' || doc.value === 'marksheet' || 
         doc.value === 'bonafide' || doc.value === 'bank_passbook')
      )
    }
    
    return result.length > 0 ? result : DOCUMENT_TYPES.filter(doc => doc.value !== 'land_ownership')
  }

  const handleContinueToApplication = () => {
    if (!schemeCode) {
      toast.error('No scheme selected')
      return
    }
    
    // Navigate to application form with scheme pre-selected
    router.push(`/citizen/applications/new?scheme=${schemeCode}&from=verification`)
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar role="citizen" />

      <div className="max-w-5xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-lg bg-primary/10 mb-8 border-2 border-primary/30 group">
            <FileCheck className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-5xl font-black text-black mb-4 tracking-tight">
            Document Pre-Verification
          </h1>
          <p className="text-black text-xl font-medium max-w-2xl mx-auto">
            {schemeInfo ? (
              <>Verify documents for <span className="text-primary font-bold">{schemeInfo.scheme_name || schemeInfo.name}</span></>
            ) : (
              <>Upload your documents to verify them before application submission. Our AI checks for errors, missing data, and authenticity.</>
            )}
          </p>
          
          {/* Scheme Info Banner */}
          {schemeInfo && (
            <div className="mt-6 max-w-2xl mx-auto bg-primary/10 border border-primary/30 rounded-lg p-4">
              <div className="flex items-center justify-center gap-2 text-sm">
                <CheckCircle className="w-4 h-4 text-primary" />
                <span className="text-black font-medium">
                  {getRequiredDocuments().length} document(s) required for this scheme
                </span>
              </div>
              {verifiedDocuments.length > 0 && (
                <div className="mt-2 text-xs text-black">
                  {verifiedDocuments.length} verified • {getRequiredDocuments().length - verifiedDocuments.length} remaining
                </div>
              )}
            </div>
          )}
        </div>

        {!result ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Left: Document Type Selection */}
            <div>
              <h3 className="text-2xl font-black text-black mb-6 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm border border-primary/30">1</span>
                Select Document Type
              </h3>
              <div className="grid grid-cols-1 gap-4">
                {getRequiredDocuments().map((doc) => {
                  const Icon = doc.icon
                  return (
                    <button
                      key={doc.value}
                      onClick={() => setDocumentType(doc.value)}
                      className={`text-left p-5 transition-all duration-300 group rounded-lg border ${
                        documentType === doc.value
                          ? 'border-primary bg-primary/10 shadow-md'
                          : 'border-neutral-200 bg-white hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center gap-5">
                        <div className={`w-14 h-14 rounded-lg flex items-center justify-center transition-all duration-300 ${
                          documentType === doc.value
                            ? 'bg-primary/10 border-2 border-primary'
                            : 'bg-neutral-100 border border-neutral-200 group-hover:bg-neutral-200'
                        }`}>
                          <Icon className={`w-7 h-7 ${documentType === doc.value ? 'text-primary' : 'text-neutral-600'}`} />
                        </div>
                        <div className="flex-1">
                          <h4 className={`font-bold text-lg mb-1 transition-colors duration-300 ${documentType === doc.value ? 'text-primary' : 'text-black group-hover:text-primary'}`}>
                            {doc.label}
                          </h4>
                          <p className="text-black text-sm font-medium">{doc.description}</p>
                        </div>
                        {documentType === doc.value && (
                          <CheckCircle className="w-6 h-6 text-primary" />
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right: File Upload */}
            <div>
              <h3 className="text-2xl font-black text-black mb-6 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm border border-primary/30">2</span>
                Upload Document
              </h3>
              
              {/* Drop Zone */}
              {!previewUrl ? (
                <label className="cursor-pointer block bg-white border-2 border-dashed border-neutral-300 hover:border-primary rounded-lg transition-all duration-300 group">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <div className="py-24 text-center px-6">
                    <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-500 group-hover:bg-primary/20">
                      <Upload className="w-10 h-10 text-primary" />
                    </div>
                    <p className="text-black font-bold text-xl mb-3 group-hover:text-primary transition-colors duration-300">Click to upload or drag & drop</p>
                    <p className="text-black text-base font-medium">PNG, JPG or JPEG (max 5MB)</p>
                  </div>
                </label>
              ) : (
                <div className="card bg-white/[0.02] border border-white/10 backdrop-blur-xl p-6 rounded-3xl">
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden mb-6 border border-white/10 shadow-inner">
                    <img
                      src={previewUrl}
                      alt="Document preview"
                      className="w-full h-full object-contain bg-black/40"
                    />
                  </div>
                  <div className="flex items-center justify-between mb-6 bg-neutral-100 p-4 rounded-lg border border-neutral-200">
                    <div className="min-w-0 flex-1 mr-4">
                      <p className="text-black font-bold text-base truncate">{selectedFile?.name}</p>
                      <p className="text-black text-sm mt-1 font-medium">
                        {((selectedFile?.size || 0) / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <button
                      onClick={resetForm}
                      className="text-red-600 hover:text-red-700 text-sm font-bold"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {/* Verify Button */}
              {previewUrl && documentType && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={handleVerify}
                  disabled={verifyMutation.isPending}
                  className="w-full btn-primary py-4 text-lg font-black flex items-center justify-center gap-3 mt-6 shadow-[0_0_20px_rgba(0,255,178,0.3)] hover:shadow-[0_0_30px_rgba(0,255,178,0.5)]"
                >
                  {verifyMutation.isPending ? (
                    <>
                      <div className="w-6 h-6 border-3 border-dark/30 border-t-dark rounded-full animate-spin" />
                      Verifying Document...
                    </>
                  ) : (
                    <>
                      <Scan className="w-6 h-6" />
                      Verify Document
                    </>
                  )}
                </motion.button>
              )}

              {/* Help Text */}
              <div className="card bg-blue-50 border-blue-200 mt-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="text-sm text-neutral-700">
                    <p className="font-bold text-blue-600 mb-2 text-base">Tips for best results:</p>
                    <ul className="space-y-1.5 text-sm font-medium">
                      <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> Ensure good lighting and clear text</li>
                      <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> Avoid shadows or glare</li>
                      <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> Capture the entire document</li>
                      <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> Use original documents, not photocopies</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Verification Result */
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              {/* Status Card */}
              <div className={`card-gradient relative overflow-hidden rounded-3xl p-8 ${
                result.valid ? 'border-2 border-primary shadow-[0_0_30px_rgba(0,255,178,0.2)]' : 'border-2 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.2)]'
              }`}>
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-[80px] pointer-events-none"></div>
                
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8 relative z-10">
                  <div className="flex items-center gap-5">
                    <div className={`w-20 h-20 rounded-2xl flex items-center justify-center shadow-xl ${
                      result.valid
                        ? 'bg-gradient-to-br from-primary to-emerald-400 shadow-[0_0_20px_rgba(0,255,178,0.4)]'
                        : 'bg-gradient-to-br from-red-500 to-rose-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]'
                    }`}>
                      {result.valid ? (
                        <CheckCircle className="w-10 h-10 text-dark" />
                      ) : (
                        <XCircle className="w-10 h-10 text-white" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-3xl font-black text-white mb-2 tracking-tight">
                        {result.valid ? 'Document Verified ✓' : 'Verification Failed'}
                      </h3>
                      <p className="text-white/60 text-lg">
                        Document ID: <span className="font-mono text-white/80">{result.document_id}</span>
                      </p>
                    </div>
                  </div>
                  <span className={`badge text-base px-4 py-2 font-bold shadow-lg ${result.valid ? 'bg-primary/20 text-primary border-primary/40' : 'bg-red-500/20 text-red-400 border-red-500/40'}`}>
                    {result.valid ? 'Valid' : 'Invalid'}
                  </span>
                </div>

                {/* OCR notice — only shown when no real OCR engine was available */}
                {result.ocr_engine === 'image_quality_check' && result.valid && (
                  <div className="mb-6 bg-amber-500/10 border border-amber-500/30 rounded-2xl px-5 py-4 flex items-start gap-3 relative z-10">
                    <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="text-amber-300 text-sm font-medium">
                      No OCR engine available on this server — document verified by <span className="font-bold">image quality analysis only</span>. Install Tesseract for full text extraction.
                    </p>
                  </div>
                )}
                {result.ocr_engine === 'gemini_vision' && (
                  <div className="mb-6 bg-primary/10 border border-primary/30 rounded-2xl px-5 py-4 flex items-start gap-3 relative z-10">
                    <FileCheck className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-primary/80 text-sm font-medium">
                      Fields extracted using <span className="font-bold text-primary">Gemini Vision AI</span> — actual values read from your document.
                    </p>
                  </div>
                )}

                {/* Extracted Data */}
                {result.extracted_data && Object.keys(result.extracted_data).length > 0 && (
                  <div className="mb-8 relative z-10">
                    <h4 className="text-xl font-black text-white mb-4 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-primary" />
                      Extracted Information
                    </h4>
                    {(() => {
                      const filteredEntries = Object.entries(result.extracted_data)
                        .filter(([key, value]) => {
                          // Filter out status field if it contains the fallback message
                          if (key === 'status' && typeof value === 'string' && value.includes('Image quality verified')) {
                            return false
                          }
                          return true
                        })
                      
                      if (filteredEntries.length === 0) {
                        return (
                          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl px-5 py-4">
                            <p className="text-amber-300 text-sm">
                              <span className="font-bold">No text data extracted.</span> Document quality verified, but OCR engine could not read text. Gemini Vision AI will be used automatically on upload.
                            </p>
                          </div>
                        )
                      }
                      
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {filteredEntries.map(([key, value]: [string, any]) => (
                            <div key={key} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 hover:bg-white/[0.05] transition-colors duration-300">
                              <p className="text-white/50 text-xs font-bold uppercase tracking-wider mb-1.5">
                                {key.replace(/_/g, ' ')}
                              </p>
                              <p className="text-white font-bold text-lg break-words">{value || 'N/A'}</p>
                            </div>
                          ))}
                        </div>
                      )
                    })()}
                  </div>
                )}

                {/* Issues */}
                {result.issues && result.issues.length > 0 && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 relative z-10 shadow-[0_0_20px_rgba(239,68,68,0.15)]">
                    <h4 className="text-red-400 font-black text-lg mb-3 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5" />
                      Issues Found
                    </h4>
                    <ul className="space-y-2">
                      {result.issues.map((issue: string, i: number) => (
                        <li key={i} className="text-white/80 text-base flex items-start gap-2">
                          <span className="text-red-400 mt-1">•</span>
                          {issue}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Confidence Score */}
                {result.confidence && (
                  <div className="mt-8 relative z-10">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-white/60 text-sm font-bold uppercase tracking-wider">Confidence Score</span>
                      <span className="text-primary font-black text-lg drop-shadow-[0_0_8px_rgba(0,255,178,0.5)]">{(result.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-3 bg-white/5 rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-gradient-to-r from-primary to-emerald-400 transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(0,255,178,0.5)]"
                        style={{ width: `${result.confidence * 100}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-5">
                {result.valid && (
                  <button
                    onClick={() => {
                      toast.success(`✓ ${documentType.replace(/_/g, ' ').toUpperCase()} verified and saved!`, { duration: 2000 })
                      resetForm()
                    }}
                    className="flex-1 btn-primary py-4 text-lg font-bold shadow-[0_0_20px_rgba(0,255,178,0.3)] hover:shadow-[0_0_30px_rgba(0,255,178,0.5)] bg-primary text-black flex items-center justify-center gap-2"
                  >
                    <FileCheck className="w-5 h-5" />
                    Save & Verify Next Document
                  </button>
                )}
                {result.valid && schemeCode && (
                  <button
                    onClick={handleContinueToApplication}
                    className="flex-1 btn-primary py-4 text-lg font-bold shadow-[0_0_20px_rgba(0,255,178,0.3)] hover:shadow-[0_0_30px_rgba(0,255,178,0.5)] flex items-center justify-center gap-2"
                  >
                    Continue to Application
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
                {!result.valid && (
                  <button
                    onClick={resetForm}
                    className="flex-1 btn-secondary py-4 text-lg font-bold bg-white/[0.03] border-white/10 hover:bg-white/[0.08]"
                  >
                    Try Another Document
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
