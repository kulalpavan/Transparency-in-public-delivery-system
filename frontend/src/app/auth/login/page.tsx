'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Zap, Eye, EyeOff, ArrowRight, ShieldCheck, Brain, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginForm) => {
    setLoading(true)
    try {
      const result = await login(data.email, data.password)
      toast.success(`Welcome back, ${result.full_name}!`)

      // Role-based redirect
      const roleRoutes: Record<string, string> = {
        citizen: '/citizen/dashboard',
        officer: '/officer/dashboard',
        supervisor: '/officer/dashboard',
        district_officer: '/officer/dashboard',
        secretary: '/admin/sla',
        admin: '/admin/dashboard',
      }
      router.push(roleRoutes[result.role] || '/citizen/dashboard')
    } catch (err: any) {
      const status = err.response?.status
      const detail = err.response?.data?.detail
      if (!err.response) {
        toast.error('Cannot reach server. Make sure the backend is running.')
      } else if (status === 401) {
        toast.error('Incorrect email or password')
      } else if (status === 403) {
        toast.error('Account is disabled. Contact support.')
      } else {
        toast.error(detail || 'Login failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-blue-600 to-primary flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 mb-6 group">
            <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center shadow-lg group-hover:shadow-xl transition-shadow">
              <Zap className="w-7 h-7 text-primary" />
            </div>
            <span className="text-3xl font-bold text-white tracking-tight">YojanaTracker</span>
          </Link>
          <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
          <p className="text-white/90 text-sm">Sign in to access your welfare portal</p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-xl shadow-xl p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email Input */}
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-neutral-700">Email Address</label>
              <div>
                <input
                  {...register('email')}
                  type="email"
                  placeholder="your.email@example.com"
                  className="input w-full"
                  autoComplete="email"
                />
              </div>
              {errors.email && (
                <p className="text-red-600 text-xs font-medium flex items-center gap-1.5 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-neutral-700">Password</label>
                <Link href="/auth/forgot-password" className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="input pr-11 w-full"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-primary transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-600 text-xs font-medium flex items-center gap-1.5 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input type="checkbox" className="w-4 h-4 rounded border-neutral-300 text-primary focus:ring-primary/50 transition-all" />
                <span className="text-sm text-neutral-600 group-hover:text-neutral-900 transition-colors">Remember me</span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base mt-2"
            >
              {loading ? (
                <div className="spinner" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Demo Accounts */}
          <div className="mt-7 pt-6 border-t border-neutral-200">
            <p className="text-xs text-neutral-400 text-center mb-3 font-semibold uppercase tracking-wide">Quick Demo Login</p>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => {
                  const event = { preventDefault: () => {} } as any
                  onSubmit({ email: 'priya@demo.in', password: 'demo123' })
                }}
                className="px-3 py-2.5 rounded-md border border-neutral-200 bg-white hover:bg-primary/5 hover:border-primary/30 transition-colors text-xs font-medium flex flex-col items-center gap-1.5"
              >
                <User className="w-4 h-4 text-primary" />
                Citizen
              </button>
              <button
                onClick={() => {
                  const event = { preventDefault: () => {} } as any
                  onSubmit({ email: 'ravi.officer@demo.in', password: 'demo123' })
                }}
                className="px-3 py-2.5 rounded-md border border-neutral-200 bg-white hover:bg-cyan-50 hover:border-cyan-200 transition-colors text-xs font-medium flex flex-col items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4 text-cyan-600" />
                Officer
              </button>
              <button
                onClick={() => {
                  const event = { preventDefault: () => {} } as any
                  onSubmit({ email: 'admin@yojana.gov.in', password: 'admin123' })
                }}
                className="px-3 py-2.5 rounded-md border border-neutral-200 bg-white hover:bg-purple-50 hover:border-purple-200 transition-colors text-xs font-medium flex flex-col items-center gap-1.5"
              >
                <Brain className="w-4 h-4 text-purple-600" />
                Admin
              </button>
            </div>
          </div>

          {/* Register Link */}
          <div className="mt-6 text-center">
            <p className="text-neutral-600 text-sm">
              Don't have an account?{' '}
              <Link href="/auth/register" className="text-primary hover:text-primary/80 transition-colors font-semibold inline-flex items-center">
                Create Account
                <ArrowRight className="w-4 h-4 ml-0.5" />
              </Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-white/90 text-xs mt-8 font-medium">
          Secured platform for <span className="font-bold">welfare delivery</span>
        </p>
      </div>
    </div>
  )
}

