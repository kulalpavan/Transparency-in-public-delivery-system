'use client'

import { useState, useRef, useEffect } from 'react'
import { Brain, Send, Sparkles, RotateCcw, User, Mic, MicOff } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Navbar } from '@/components/layout/Navbar'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MarkdownRenderer } from '@/components/MarkdownRenderer'

interface Message {
  role: 'user' | 'assistant'
  content: string
  schemes?: any[]
  timestamp: number
}

export default function QuerySchemesPage() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [language, setLanguage] = useState<'en' | 'hi' | 'kn'>('en')
  const [messages, setMessages] = useState<Message[]>([])
  const [isListening, setIsListening] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Restore messages from sessionStorage on mount
  useEffect(() => {
    const stored = sessionStorage.getItem('ai_scheme_results')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setMessages(parsed)
        }
      } catch (e) {
        console.error('Failed to restore AI results:', e)
      }
    }
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const queryMutation = useMutation({
    mutationFn: (data: { query: string; language: string }) =>
      api.post('/citizen/query-schemes', data).then(r => r.data),
    onSuccess: (data) => {
      const newMessage = {
        role: 'assistant' as const,
        content: data.answer,
        schemes: data.matched_schemes,
        timestamp: Date.now()
      }
      
      // Add to messages
      setMessages(prev => {
        const updated = [...prev, newMessage]
        // Store in sessionStorage so it persists when navigating away
        sessionStorage.setItem('ai_scheme_results', JSON.stringify(updated))
        return updated
      })
      setQuery('')
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail || err?.message || 'Unknown error'
      const status = err?.response?.status
      if (status === 502 || status === 503) {
        toast.error('AI engine is temporarily unavailable. Please try again in a moment.')
      } else if (status === 422) {
        toast.error('Invalid request. Please rephrase your query.')
      } else if (err?.code === 'ECONNABORTED' || detail.toLowerCase().includes('timeout')) {
        toast.error('Request timed out. The AI is busy — please try again.')
      } else {
        toast.error(`AI query failed: ${detail}`)
      }
    },
  })

  const handleSubmit = () => {
    if (!query.trim()) return
    
    // Add user message
    setMessages(prev => [...prev, {
      role: 'user',
      content: query,
      timestamp: Date.now()
    }])
    
    queryMutation.mutate({ query, language })
  }

  const handleNewChat = () => {
    setMessages([])
    setQuery('')
  }

  const handleMicClick = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error('Speech recognition is not supported in your browser.')
      return
    }

    if (isListening) {
      setIsListening(false)
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = language === 'hi' ? 'hi-IN' : language === 'kn' ? 'kn-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    setIsListening(true)

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      setQuery(prev => prev ? `${prev} ${transcript}` : transcript)
      setIsListening(false)
    }

    recognition.onerror = () => {
      setIsListening(false)
      toast.error('Could not recognize speech. Please try again.')
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognition.start()
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <Navbar role="citizen" />

      {/* Header */}
      <div className="border-b border-neutral-200 bg-white sticky top-16 z-40 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-primary flex items-center justify-center shadow-sm">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-neutral-900">AI Scheme Discovery</h2>
              <p className="text-black text-xs font-medium">
                Find government schemes tailored to your needs
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Language Toggle */}
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg border border-neutral-200">
              <button
                onClick={() => setLanguage('en')}
                className={`text-xs font-semibold px-3 py-1.5 rounded transition-all ${
                  language === 'en' 
                    ? 'bg-primary text-white shadow-sm' 
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200'
                }`}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('hi')}
                className={`text-xs font-semibold px-3 py-1.5 rounded transition-all ${
                  language === 'hi' 
                    ? 'bg-primary text-white shadow-sm' 
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200'
                }`}
              >
                हि
              </button>
              <button
                onClick={() => setLanguage('kn')}
                className={`text-xs font-semibold px-3 py-1.5 rounded transition-all ${
                  language === 'kn' 
                    ? 'bg-primary text-white shadow-sm' 
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200'
                }`}
              >
                ಕ
              </button>
            </div>

            {messages.length > 0 && (
              <button
                onClick={handleNewChat}
                className="px-3 py-2 text-sm font-medium rounded-md border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50 transition-colors flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                New Chat
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto relative z-10">
        <div className="max-w-4xl mx-auto px-6 py-10">
          {/* Welcome Message */}
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-10"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-primary mb-6 shadow-md">
                <Brain className="w-9 h-9 text-white" />
              </div>
              <h1 className="text-4xl font-bold text-black mb-3">
                Find Your Schemes
              </h1>
              <p className="text-black text-lg mb-8 max-w-2xl mx-auto">
                Chat with AI to discover government schemes you're eligible for
              </p>

              {/* Example Prompts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {[
                  "I am a 35-year-old farmer with 2 acres of land...",
                  "Student from SC category, family income ₹50,000/year",
                  "Pregnant woman, below poverty line, need healthcare support",
                  "Small business owner, want loan for expansion"
                ].map((example, i) => (
                  <button
                    key={i}
                    onClick={() => setQuery(example)}
                    className="card text-left p-4 text-sm text-black hover:border-primary/30 hover:bg-primary/5 transition-all group"
                  >
                    <span className="text-primary font-semibold mr-2">→</span>
                    {example}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Chat Messages */}
          <AnimatePresence>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mb-8 flex gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'assistant' && (
                  <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                    <Brain className="w-5 h-5 text-white" />
                  </div>
                )}

                <div className={`max-w-[85%] ${message.role === 'user' ? 'order-first' : ''}`}>
                  <div className={`rounded-2xl p-5 shadow-sm ${
                    message.role === 'user'
                      ? 'bg-primary text-white ml-auto rounded-tr-sm'
                      : 'bg-white border border-neutral-200 rounded-tl-sm'
                  }`}>
                    {message.role === 'user' ? (
                      <p className="text-base leading-relaxed">{message.content}</p>
                    ) : (
                      <MarkdownRenderer content={message.content} className="text-sm leading-relaxed text-black" />
                    )}
                  </div>

                  {/* Matched Schemes for AI messages */}
                  {message.role === 'assistant' && message.schemes && message.schemes.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {message.schemes.map((scheme: any, i: number) => (
                        <div key={i} className="card p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3 flex-1">
                              <div className="w-8 h-8 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center flex-shrink-0">
                                <span className="text-primary font-bold text-sm">{i + 1}</span>
                              </div>
                              <div className="flex-1">
                                <h4 className="font-semibold text-black text-sm mb-0.5">{scheme.scheme_name}</h4>
                                <p className="text-xs text-black mb-2">{scheme.ministry}</p>
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-primary rounded-full"
                                      style={{ width: `${scheme.relevance_score * 100}%` }}
                                    ></div>
                                  </div>
                                  <span className="text-primary text-xs font-semibold">
                                    {(scheme.relevance_score * 100).toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                // Store selected scheme in sessionStorage for document verification flow
                                sessionStorage.setItem('selected_scheme', JSON.stringify(scheme))
                                // Navigate to document verification using Next.js router
                                router.push(`/citizen/verify-document?scheme=${scheme.scheme_code}`)
                              }}
                              className="btn-primary text-xs py-2 px-4 whitespace-nowrap"
                            >
                              Apply Now
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {message.role === 'user' && (
                  <div className="w-9 h-9 rounded-lg bg-neutral-200 flex items-center justify-center flex-shrink-0 mt-1">
                    <User className="w-5 h-5 text-neutral-600" />
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Loading State */}
          {queryMutation.isPending && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-4 mb-8"
            >
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <div className="card p-5 flex-1 rounded-2xl rounded-tl-sm max-w-[85%]">
                <div className="flex items-center gap-3 text-black">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                  <span className="text-sm font-medium ml-1 text-black">Analyzing your query...</span>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Bar - Fixed at bottom */}
      <div className="border-t border-neutral-200 bg-white sticky bottom-0 z-20 shadow-lg">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="relative bg-white border-2 border-neutral-200 rounded-xl focus-within:border-primary transition-all">
            <textarea
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'अपना सवाल पूछें या जानकारी दें...'
                  : language === 'kn'
                  ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಕೇಳಿ ಅಥವಾ ವಿವರ ನೀಡಿ...'
                  : 'Ask a question or describe your situation...'
              }
              className="w-full bg-transparent border-none text-neutral-900 text-base leading-relaxed resize-none focus:outline-none placeholder:text-neutral-400 pr-28 py-3 pl-4 min-h-[56px] max-h-[200px]"
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
              rows={1}
            />
            
            <button
              onClick={handleMicClick}
              type="button"
              className={`absolute right-14 bottom-2.5 p-2.5 rounded-lg transition-all ${
                isListening
                  ? 'bg-red-50 text-red-600 border border-red-200 animate-pulse'
                  : 'text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              onClick={handleSubmit}
              disabled={queryMutation.isPending || !query.trim()}
              className={`absolute right-2.5 bottom-2.5 p-2.5 rounded-lg transition-all ${
                query.trim() 
                  ? 'bg-primary text-white hover:bg-primary/90 shadow-sm' 
                  : 'bg-neutral-100 text-neutral-300 cursor-not-allowed'
              }`}
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          
          <p className="text-center text-black text-xs mt-2">
            Press <kbd className="px-1.5 py-0.5 rounded bg-neutral-100 font-mono text-xs border border-neutral-200">Enter</kbd> to send, <kbd className="px-1.5 py-0.5 rounded bg-neutral-100 font-mono text-xs border border-neutral-200">Shift+Enter</kbd> for new line
          </p>
        </div>
      </div>
    </div>
  )
}
