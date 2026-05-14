'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { 
  Home, 
  Factory, 
  Package, 
  ShoppingCart, 
  TrendingUp, 
  LogOut, 
  User,
  Users,
  Bell,
  Search,
  Menu,
  Wallet,
  Settings,
  Layers,
  ChevronLeft,
} from 'lucide-react'
import { getCompanySettings } from '@/app/lib/actions/settings'

// =============================================
// VIENNA OFFICE FURNITURE — DASHBOARD THEME
// Warm Wood + Cream palette for professional feel
// =============================================
const SIDEBAR_BG    = "#1a1208"   // Deep espresso wood
const SIDEBAR_HOVER = "#2c1f0e"   // Lighter warm wood
const ACCENT        = "#b08955"   // Walnut gold
const ACCENT_LIGHT  = "#c9a46e"   // Light gold
const TEXT_PRIMARY  = "#f5ede0"   // Warm cream
const TEXT_MUTED    = "#9a8170"   // Muted warm tone
const MAIN_BG       = "#f7f1e8"   // Parchment / cream background

// Links that require manufacturing module to be enabled
const MANUFACTURING_LINKS = [
  "/dashboard/manufacturing",
  "/dashboard/contracts",
]

const navLinks = [
  { name: "الرئيسية",               href: "/dashboard",                       icon: Home,         roles: ['Super_Admin', 'Admin', 'Sales_Rep', 'Purchasing_Officer', 'Inventory_Manager', 'Cashier', 'Demo'] },
  { name: "التصنيع والخامات",       href: "/dashboard/manufacturing",         icon: Factory,      roles: ['Super_Admin', 'Admin', 'Demo'] },
  { name: "المنتجات والمخزون",      href: "/dashboard/products",              icon: Package,      roles: ['Super_Admin', 'Admin', 'Inventory_Manager', 'Demo'] },
  { name: "المخازن",                href: "/dashboard/inventory",             icon: Package,      roles: ['Super_Admin', 'Admin', 'Inventory_Manager', 'Demo'] },
  { name: "المبيعات",               href: "/dashboard/sales",                 icon: ShoppingCart, roles: ['Super_Admin', 'Admin', 'Sales_Rep', 'Demo'] },
  { name: "المشتريات",              href: "/dashboard/purchases",             icon: ShoppingCart, roles: ['Super_Admin', 'Admin', 'Purchasing_Officer', 'Demo'] },
  { name: "إدارة الموردين",         href: "/dashboard/suppliers",             icon: Users,        roles: ['Super_Admin', 'Admin', 'Purchasing_Officer', 'Demo'] },
  { name: "الطلبيات الخاصة",       href: "/dashboard/contracts",             icon: Factory,      roles: ['Super_Admin', 'Admin', 'Sales_Rep', 'Demo'] },
  { name: "إدارة العملاء والفروع", href: "/dashboard/customers",             icon: Users,        roles: ['Super_Admin', 'Admin', 'Sales_Rep', 'Demo'] },
  { name: "الخزينة والمصروفات",    href: "/dashboard/treasury",              icon: Wallet,       roles: ['Super_Admin', 'Admin', 'Cashier', 'Demo'] },
  { name: "التقارير والماليات",     href: "/dashboard/reports",               icon: TrendingUp,   roles: ['Super_Admin', 'Admin', 'Demo'] },
  { name: "إدارة التصنيفات",       href: "/dashboard/settings/categories",   icon: Layers,       roles: ['Super_Admin', 'Admin', 'Demo'] },
  { name: "إدارة المستخدمين",      href: "/dashboard/settings/users",        icon: Users,        roles: ['Super_Admin', 'Admin'] },
  { name: "إعدادات المنصة",        href: "/dashboard/settings/company",      icon: Settings,     roles: ['Super_Admin', 'Admin'] },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router   = useRouter()
  const { data: session } = useSession()
  let userRole = (session?.user as any)?.role || 'Admin'
  if (userRole === 'admin') userRole = 'Admin'
  const userId = (session?.user as any)?.userId
  const moduleManufacturing = (session?.user as any)?.moduleManufacturing ?? false
  const isSuperAdmin = userRole === 'Super_Admin'
  const [settings, setSettings] = React.useState<any>(null)

  React.useEffect(() => {
    if (userRole === 'Demo' && (pathname.includes('/settings/company') || pathname.includes('/settings/users'))) {
      router.push('/dashboard')
      return
    }
    getCompanySettings().then(data => setSettings(data))
  }, [router, pathname, userRole])

  const currentPageName = navLinks.find(l => pathname === l.href)?.name || "لوحة التحكم"

  return (
    <div className="flex h-screen w-full font-sans" dir="rtl" style={{ backgroundColor: MAIN_BG }}>

      {/* ─── SIDEBAR ─────────────────────────────────── */}
      <aside
        className="hidden md:flex flex-col w-72 h-full shrink-0 border-l print:hidden"
        style={{ backgroundColor: SIDEBAR_BG, borderColor: `${ACCENT}22` }}
      >
        {/* Logo / Brand Header */}
        <div className="px-6 py-7 border-b" style={{ borderColor: `${ACCENT}20` }}>
          <Link href="/dashboard" className="flex items-center gap-3 group">
            <div className="relative h-11 w-11 flex-shrink-0 bg-white/10 rounded-xl p-1.5 group-hover:scale-105 transition-transform overflow-hidden border" style={{ borderColor: `${ACCENT}40` }}>
              {settings?.companyLogoUrl ? (
                <img src={settings.companyLogoUrl} alt="Logo" className="w-full h-full object-contain" />
              ) : (
                <Image src="/assets/logo.png" alt="Vienna Logo" fill sizes="44px" className="object-contain" />
              )}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="brand-text text-lg font-bold whitespace-nowrap truncate max-w-[155px]" style={{ color: TEXT_PRIMARY }}>
                {settings?.companyName || "فيينا للأثاث المكتبي"}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: ACCENT }}>
                إدارة ذكية
              </span>
            </div>
          </Link>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
          {navLinks
          .filter(l => l.roles.includes(userRole))
          .filter(l => {
            // Manufacturing links hidden unless Super_Admin or module is ON
            if (MANUFACTURING_LINKS.includes(l.href)) {
              return isSuperAdmin || moduleManufacturing
            }
            return true
          })
          .map((link) => {
            const Icon = link.icon
            const isActive = pathname === link.href
            return (
              <Link
                key={link.name}
                href={link.href}
                className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group"
                style={{
                  backgroundColor: isActive ? ACCENT : 'transparent',
                  color: isActive ? '#fff' : TEXT_MUTED,
                }}
                onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = SIDEBAR_HOVER }}
                onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent' }}
              >
                <Icon
                  size={20}
                  style={{ color: isActive ? '#fff' : ACCENT, opacity: isActive ? 1 : 0.7 }}
                />
                <span className="font-bold text-sm" style={{ color: isActive ? '#fff' : TEXT_PRIMARY, opacity: isActive ? 1 : 0.85 }}>
                  {link.name}
                </span>
                {isActive && <ChevronLeft size={16} className="mr-auto" style={{ color: 'rgba(255,255,255,0.6)' }} />}
              </Link>
            )
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="px-3 py-5 border-t" style={{ borderColor: `${ACCENT}20` }}>
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-xl transition-all group font-bold text-sm"
            style={{ color: '#e88' }}
            onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(239,68,68,0.1)'}
            onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
          >
            <LogOut size={20} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* ─── MAIN AREA ───────────────────────────────── */}
      <div className="flex flex-col flex-1 h-full relative">

        {/* Top Header */}
        <header
          className="h-[70px] flex items-center justify-between px-8 shrink-0 border-b print:hidden"
          style={{ backgroundColor: '#fff', borderColor: `${ACCENT}25` }}
        >
          {/* Page Title */}
          <div className="flex items-center gap-3">
            <button className="md:hidden p-2 rounded-lg transition-colors" style={{ color: TEXT_MUTED }}>
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2">
              <div className="h-5 w-1 rounded-full" style={{ backgroundColor: ACCENT }} />
              <h2 className="text-lg font-black" style={{ color: '#2d1f0e', fontFamily: 'var(--font-cairo)' }}>
                {currentPageName}
              </h2>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-5">
            {/* Search */}
            <div
              className="hidden lg:flex items-center rounded-xl px-4 py-2.5 gap-3 w-64 border transition-all"
              style={{ backgroundColor: MAIN_BG, borderColor: `${ACCENT}30` }}
            >
              <Search size={16} style={{ color: ACCENT }} />
              <input
                type="text"
                placeholder="ابحث هنا..."
                className="bg-transparent border-none outline-none text-sm w-full font-bold"
                style={{ color: '#2d1f0e', fontFamily: 'var(--font-tajawal)' }}
              />
            </div>

            {/* Notifications */}
            <button
              className="relative p-2.5 rounded-xl transition-all"
              style={{ color: ACCENT }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = `${ACCENT}15`}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
            >
              <Bell size={22} />
              <span className="absolute top-2 right-2 h-2.5 w-2.5 bg-red-500 border-2 border-white rounded-full" />
            </button>

            {/* User Profile */}
            <div className="flex items-center gap-3 pr-5 border-r" style={{ borderColor: `${ACCENT}25` }}>
              <div className="hidden md:flex flex-col items-start">
                <span className="text-sm font-black uppercase" style={{ color: '#2d1f0e' }}>
                  {session?.user?.name || "System User"}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: ACCENT }}>
                  {userRole.replace('_', ' ')}
                </span>
              </div>
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center shadow-md"
                style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_LIGHT})`, color: '#fff' }}
              >
                <User size={20} />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-8 print:p-0 print:overflow-visible" style={{ backgroundColor: MAIN_BG }}>
          <div className="max-w-[1600px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
