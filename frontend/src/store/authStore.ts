import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '@/lib/api'

export interface User {
  id: string
  email: string
  full_name: string
  role: 'citizen' | 'officer' | 'supervisor' | 'district_officer' | 'secretary' | 'admin'
  state: string
  aadhaar_verified: boolean
}

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<User>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  clearError: () => void
}

export interface RegisterData {
  email: string
  password: string
  full_name: string
  phone: string
  state: string
  district?: string
  address?: string
  date_of_birth?: string
  role?: 'citizen' | 'officer' | 'supervisor' | 'district_officer' | 'secretary' | 'admin'
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isLoading: false,
      error: null,

      login: async (email, password) => {
        set({ isLoading: true, error: null })
        try {
          const form = new URLSearchParams({ username: email, password })
          const { data } = await api.post('/auth/login', form, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          })
          api.defaults.headers.common['Authorization'] = `Bearer ${data.access_token}`
          const { data: me } = await api.get('/auth/me')
          set({ token: data.access_token, user: me, isLoading: false })
          return me as User
        } catch (err: any) {
          set({ error: err.response?.data?.detail || 'Login failed', isLoading: false })
          throw err
        }
      },

      register: async (data) => {
        set({ isLoading: true, error: null })
        try {
          const { data: res } = await api.post('/auth/register', data)
          api.defaults.headers.common['Authorization'] = `Bearer ${res.access_token}`
          const { data: me } = await api.get('/auth/me')
          set({ token: res.access_token, user: me, isLoading: false })
        } catch (err: any) {
          set({ error: err.response?.data?.detail || 'Registration failed', isLoading: false })
          throw err
        }
      },

      logout: () => {
        delete api.defaults.headers.common['Authorization']
        set({ user: null, token: null, error: null })
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'yojana-auth',
      partialize: (state: AuthState) => ({ token: state.token, user: state.user }),
    } as any
  )
)
