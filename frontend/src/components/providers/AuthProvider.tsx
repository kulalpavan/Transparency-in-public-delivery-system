'use client'

import { ReactNode, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'

const PUBLIC_PATHS = ['/', '/auth/login', '/auth/register']

// Role → allowed path prefixes
const ROLE_PATHS: Record<string, string[]> = {
  citizen: ['/citizen'],
  officer: ['/officer'],
  supervisor: ['/officer'],
  district_officer: ['/officer'],
  secretary: ['/officer'],
  admin: ['/admin', '/officer', '/citizen'],
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { token, user, logout } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()

  // Sync token to axios on mount / change
  useEffect(() => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
    } else {
      delete api.defaults.headers.common['Authorization']
    }
  }, [token])

  // Redirect unauthenticated users, and wrong-role users
  useEffect(() => {
    const isPublic = PUBLIC_PATHS.some(p => pathname === p)
    if (!token) {
      if (!isPublic) router.replace('/auth/login')
      return
    }
    if (!user || isPublic) return

    const role = user.role?.toLowerCase() ?? ''
    const allowed = ROLE_PATHS[role] ?? []
    const isProtected = ['/citizen', '/officer', '/admin'].some(p => pathname.startsWith(p))
    if (isProtected && !allowed.some(p => pathname.startsWith(p))) {
      // Redirect to correct home
      const home = role === 'admin' ? '/admin/dashboard'
        : role === 'citizen' ? '/citizen/dashboard'
        : '/officer/dashboard'
      router.replace(home)
    }
  }, [token, user, pathname, router])

  return <>{children}</>
}
