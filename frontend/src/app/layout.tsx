import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from 'react-hot-toast'
import { Suspense } from 'react'
import { QueryProvider } from '@/components/providers/QueryProvider'
import { AuthProvider } from '@/components/providers/AuthProvider'
import { RouteProgress } from '@/components/RouteProgress'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'YojanaTracker — AI-Powered Welfare Delivery',
  description: 'A unified AI-powered platform that makes welfare delivery transparent, fast, and corruption-proof. 700+ schemes. Real-time tracking. SLA enforcement.',
  keywords: 'government schemes, welfare, eligibility, India, yojana, apply online',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'YojanaTracker' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0D1117',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans bg-dark text-white antialiased min-h-screen`}>
        <QueryProvider>
          <AuthProvider>
            <Suspense fallback={null}>
              <RouteProgress />
            </Suspense>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                style: { background: '#161B27', color: '#fff', border: '1px solid #1E2635' },
                success: { iconTheme: { primary: '#00FFB2', secondary: '#0D1117' } },
                error: { iconTheme: { primary: '#EF4444', secondary: '#0D1117' } },
              }}
            />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
