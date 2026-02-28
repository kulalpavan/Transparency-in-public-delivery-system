'use client'

import { FileText, CheckCircle } from 'lucide-react'

interface FormDataDisplayProps {
  formData: Record<string, any>
  schemeMetadata?: any
}

export function FormDataDisplay({ formData, schemeMetadata }: FormDataDisplayProps) {
  if (!formData || Object.keys(formData).length === 0) {
    return (
      <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-6 text-center">
        <p className="text-gray-600 text-sm">No form data available</p>
      </div>
    )
  }

  // If we have metadata, use it to display fields with proper labels
  if (schemeMetadata && schemeMetadata.custom_fields) {
    return (
      <div className="space-y-6">
        {/* Category Badge */}
        {schemeMetadata.category && (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border-2 border-primary/30 rounded-lg">
            <FileText className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-primary capitalize">
              {schemeMetadata.category.replace('_', ' ')} Scheme Application
            </span>
          </div>
        )}

        {/* Form Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {schemeMetadata.custom_fields.map((field: any) => {
            const value = formData[field.id]
            
            // Skip if no value
            if (value === undefined || value === null || value === '') {
              return null
            }

            let displayValue: string | React.ReactNode = value

            // Format based on field type
            if (field.type === 'multiselect' && Array.isArray(value)) {
              displayValue = (
                <div className="flex flex-wrap gap-2 mt-1">
                  {value.map((item: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-primary/10 text-primary border border-primary/30 rounded text-xs font-semibold"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )
            } else if (field.type === 'select') {
              displayValue = (
                <span className="px-3 py-1 bg-gray-100 text-gray-700 border border-gray-300 rounded-lg text-sm font-semibold inline-block mt-1">
                  {value}
                </span>
              )
            } else if (field.type === 'number') {
              displayValue = (
                <span className="text-gray-900 font-mono font-bold text-lg">
                  {value}
                  {field.id.includes('percentage') && '%'}
                  {field.id.includes('cgpa') && ' / 10'}
                </span>
              )
            }

            return (
              <div
                key={field.id}
                className={`bg-white border-2 border-gray-200 rounded-xl p-4 ${
                  field.type === 'textarea' || Array.isArray(value) ? 'md:col-span-2' : ''
                }`}
              >
                <label className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">
                  {field.label}
                </label>
                <div className="text-gray-900 font-medium">
                  {displayValue}
                </div>
              </div>
            )
          })}
        </div>

        {/* Completion Status */}
        {schemeMetadata.custom_fields && (
          <div className="bg-emerald-50 border-2 border-emerald-200 rounded-xl p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <span className="text-emerald-900 font-semibold text-sm">
                {Object.keys(formData).length} fields completed
              </span>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Fallback: Display as key-value pairs if no metadata
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {Object.entries(formData).map(([key, value]) => (
        <div key={key} className="bg-white border-2 border-gray-200 rounded-xl p-4">
          <label className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">
            {key.replace(/_/g, ' ')}
          </label>
          <div className="text-gray-900 font-medium">
            {Array.isArray(value) ? value.join(', ') : String(value)}
          </div>
        </div>
      ))}
    </div>
  )
}
