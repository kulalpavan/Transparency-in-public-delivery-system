'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import { LogOut, Bell, User } from 'lucide-react'

interface NavbarProps {
  role: 'citizen' | 'officer' | 'admin'
}

const CITIZEN_LINKS = [
  { href: '/citizen/dashboard', label: 'Dashboard' },
  { href: '/citizen/query', label: 'Find Schemes' },
  { href: '/citizen/verify-document', label: 'Verify Documents' },
  { href: '/citizen/applications', label: 'My Applications' },
  { href: '/citizen/fund-transparency', label: 'Fund Transparency' },
  { href: '/citizen/service-failure', label: 'Report Issue' },
]

const OFFICER_LINKS = [
  { href: '/officer/dashboard', label: 'Application Queue' },
  { href: '/officer/service-failures', label: 'Service Reports' },
  { href: '/officer/reports', label: 'Reports' },
]

const ADMIN_LINKS = [
  { href: '/admin/dashboard', label: 'Analytics' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/schemes', label: 'Schemes' },
  { href: '/admin/audit', label: 'Audit Log' },
]

const NAV_MAP = { citizen: CITIZEN_LINKS, officer: OFFICER_LINKS, admin: ADMIN_LINKS }

export function Navbar({ role }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  const links = NAV_MAP[role] ?? []

  const handleLogout = () => {
    logout()
    router.push('/auth/login')
  }

  return (
    <nav className="bg-white border-b border-neutral-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow duration-200">
            <span className="text-white font-bold text-base">YT</span>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-neutral-900 tracking-tight">YojanaTracker</span>
            <span className="text-[10px] text-neutral-500 font-medium -mt-1">Welfare Delivery Platform</span>
          </div>
          {role === 'admin' && <span className="text-xs bg-accent-orange/10 text-accent-orange px-2 py-1 rounded ml-2 font-semibold">ADMIN</span>}
          {role === 'officer' && <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded ml-2 font-semibold">OFFICER</span>}
        </Link>

        {/* Links */}
        <div className="hidden md:flex items-center gap-1">
          {links.map(l => (
            <Link
              key={l.href}
              href={l.href}
              prefetch={true}
              onMouseEnter={() => router.prefetch(l.href)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                pathname.startsWith(l.href)
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          <button className="p-2 rounded-md text-neutral-500 hover:text-primary hover:bg-neutral-100 transition-colors relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-accent-red rounded-full border-2 border-white"></span>
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-neutral-100 border border-neutral-200 hover:border-primary/30 transition-colors cursor-pointer">
            <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
              <User className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm text-neutral-700 font-medium truncate max-w-[120px]">
              {user?.full_name?.split(' ')[0] ?? 'User'}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-md text-neutral-500 hover:text-accent-red hover:bg-red-50 transition-colors"
            title="Sign out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </nav>
  )
}
