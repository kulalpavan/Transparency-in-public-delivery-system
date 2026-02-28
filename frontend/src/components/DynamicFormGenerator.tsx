'use client'

import { useState, useEffect } from 'react'
import { AlertCircle, CheckCircle, Upload, X, FileText } from 'lucide-react'

interface FormField {
  id: string
  type: 'text' | 'number' | 'select' | 'multiselect' | 'textarea' | 'date'
  label: string
  required: boolean
  placeholder?: string
  hint?: string
  options?: string[]
  min?: number
  max?: number
  step?: number
  rows?: number
}

interface DocumentRequirement {
  id: string
  label: string
  description: string
  mandatory: boolean
  formats: string[]
}

interface SchemeMetadata {
  category: string
  custom_fields: FormField[]
  required_documents: DocumentRequirement[]
}

interface DynamicFormGeneratorProps {
  metadata: SchemeMetadata | null
  formData: Record<string, any>
  onFormDataChange: (data: Record<string, any>) => void
  onValidate?: (isValid: boolean, errors: Record<string, string>) => void
}

export function DynamicFormGenerator({
  metadata,
  formData,
  onFormDataChange,
  onValidate,
}: DynamicFormGeneratorProps) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})

  // Validate form data whenever it changes
  useEffect(() => {
    if (!metadata) return

    const newErrors: Record<string, string> = {}
    
    metadata.custom_fields.forEach((field) => {
      if (field.required && !formData[field.id]) {
        newErrors[field.id] = `${field.label} is required`
      } else if (field.type === 'number' && formData[field.id]) {
        const value = Number(formData[field.id])
        if (field.min !== undefined && value < field.min) {
          newErrors[field.id] = `Minimum value is ${field.min}`
        }
        if (field.max !== undefined && value > field.max) {
          newErrors[field.id] = `Maximum value is ${field.max}`
        }
      }
    })

    setErrors(newErrors)
    
    // Call validation callback
    if (onValidate) {
      onValidate(Object.keys(newErrors).length === 0, newErrors)
    }
  }, [formData, metadata, onValidate])

  const handleFieldChange = (fieldId: string, value: any) => {
    onFormDataChange({
      ...formData,
      [fieldId]: value,
    })
    setTouched({ ...touched, [fieldId]: true })
  }

  const handleMultiselectChange = (fieldId: string, option: string) => {
    const currentValues = formData[fieldId] || []
    const newValues = currentValues.includes(option)
      ? currentValues.filter((v: string) => v !== option)
      : [...currentValues, option]
    
    handleFieldChange(fieldId, newValues)
  }

  const renderField = (field: FormField) => {
    const hasError = touched[field.id] && errors[field.id]
    const fieldValue = formData[field.id] || ''

    const fieldClasses = `input w-full ${
      hasError ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''
    }`

    switch (field.type) {
      case 'text':
        return (
          <input
            type="text"
            id={field.id}
            value={fieldValue}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            onBlur={() => setTouched({ ...touched, [field.id]: true })}
            placeholder={field.placeholder}
            className={fieldClasses}
            required={field.required}
          />
        )

      case 'number':
        return (
          <input
            type="number"
            id={field.id}
            value={fieldValue}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            onBlur={() => setTouched({ ...touched, [field.id]: true })}
            placeholder={field.placeholder}
            className={fieldClasses}
            min={field.min}
            max={field.max}
            step={field.step || 1}
            required={field.required}
          />
        )

      case 'select':
        return (
          <select
            id={field.id}
            value={fieldValue}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            onBlur={() => setTouched({ ...touched, [field.id]: true })}
            className={fieldClasses}
            required={field.required}
          >
            <option value="">-- Select {field.label} --</option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )

      case 'multiselect':
        return (
          <div className="space-y-2">
            {field.options?.map((option) => {
              const isSelected = (formData[field.id] || []).includes(option)
              return (
                <label
                  key={option}
                  className="flex items-center gap-3 p-3 bg-white border-2 border-gray-200 rounded-lg hover:border-primary/30 cursor-pointer transition-all"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => handleMultiselectChange(field.id, option)}
                    className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                  />
                  <span className="text-gray-700 font-medium text-sm">{option}</span>
                </label>
              )
            })}
          </div>
        )

      case 'textarea':
        return (
          <textarea
            id={field.id}
            value={fieldValue}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            onBlur={() => setTouched({ ...touched, [field.id]: true })}
            placeholder={field.placeholder}
            className={fieldClasses}
            rows={field.rows || 4}
            required={field.required}
          />
        )

      case 'date':
        return (
          <input
            type="date"
            id={field.id}
            value={fieldValue}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            onBlur={() => setTouched({ ...touched, [field.id]: true })}
            className={fieldClasses}
            required={field.required}
          />
        )

      default:
        return null
    }
  }

  if (!metadata) {
    return (
      <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-8 text-center">
        <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600 font-medium">No form configuration available for this scheme</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Scheme Category Badge */}
      <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border-2 border-primary/30 rounded-lg">
        <FileText className="w-4 h-4 text-primary" />
        <span className="text-sm font-bold text-primary capitalize">
          {metadata.category.replace('_', ' ')} Scheme
        </span>
      </div>

      {/* Dynamic Form Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {metadata.custom_fields.map((field) => {
          const hasError = touched[field.id] && errors[field.id]
          
          return (
            <div
              key={field.id}
              className={field.type === 'textarea' || field.type === 'multiselect' ? 'md:col-span-2' : ''}
            >
              <label htmlFor={field.id} className="block text-sm font-semibold text-gray-700 mb-2">
                {field.label}
                {field.required && <span className="text-red-500 ml-1">*</span>}
              </label>
              
              {renderField(field)}
              
              {/* Hint Text */}
              {field.hint && !hasError && (
                <p className="text-gray-500 text-xs mt-1.5 flex items-start gap-1">
                  <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  {field.hint}
                </p>
              )}
              
              {/* Error Message */}
              {hasError && (
                <p className="text-red-600 text-xs mt-1.5 flex items-center gap-1 font-medium">
                  <X className="w-3 h-3" />
                  {errors[field.id]}
                </p>
              )}
            </div>
          )
        })}
      </div>

      {/* Required Documents Section */}
      {metadata.required_documents && metadata.required_documents.length > 0 && (
        <div className="mt-8 pt-8 border-t-2 border-gray-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border-2 border-amber-200 flex items-center justify-center">
              <Upload className="w-4 h-4 text-amber-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">Required Documents</h3>
          </div>

          <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-6 mb-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-amber-900 font-semibold mb-1">Document Upload Instructions</p>
                <p className="text-amber-800 text-sm">
                  Please keep the following documents ready. You can upload them after submitting this application.
                  All mandatory documents must be provided for application processing.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {metadata.required_documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-white border-2 border-gray-200 rounded-xl p-5 hover:border-primary/30 transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-bold text-gray-900">{doc.label}</h4>
                      {doc.mandatory ? (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded border border-red-300">
                          MANDATORY
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded border border-gray-300">
                          OPTIONAL
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 text-sm mb-2">{doc.description}</p>
                    <p className="text-gray-500 text-xs font-medium">
                      Accepted formats: {doc.formats.map((f) => f.toUpperCase()).join(', ')}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-gray-400 flex-shrink-0" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validation Summary */}
      {Object.keys(touched).length > 0 && (
        <div
          className={`rounded-xl p-4 border-2 ${
            Object.keys(errors).length === 0
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {Object.keys(errors).length === 0 ? (
              <>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span className="text-emerald-900 font-semibold text-sm">
                  All required fields are filled correctly
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span className="text-red-900 font-semibold text-sm">
                  {Object.keys(errors).length} field{Object.keys(errors).length > 1 ? 's' : ''} need{Object.keys(errors).length === 1 ? 's' : ''} attention
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
