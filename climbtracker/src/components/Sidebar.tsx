import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Layers, LayoutGrid, Trophy, BookOpen, CalendarDays, Users, BarChart2, ClipboardList, Settings, ChevronLeft,
} from 'lucide-react'

import type { Competition } from '../types'
import { getStatusColor } from '../App'
import type { Language } from '../translations'
import { translations } from '../translations'
import BrandLogo from './BrandLogo'

// ─── DESKTOP SIDEBAR ──────────────────────────────────────────────────────────
// Shown from the lg breakpoint (w-60; App pads its shells with lg:pl-60). Below it, NavBar (top) + BottomNav (tab bar) handle navigation.
// Layout follows the "Overview" screen of the Ascendr brand guidelines:
// logo, competition context, icon nav, and the plan card at the bottom.

interface SidebarProps {
  theme:              'light' | 'dark'
  lang:               Language
  activeCompetition?: Competition
  isOrganizer:        boolean
  isJudge?:           boolean
  canAccessComp?:     boolean
  spotsUsed?:         number
  branding?:          { logoDataUrl?: string }
}

interface ItemProps {
  to:          string
  icon:        ReactNode
  label:       string
  dk:          boolean
  walkthrough?: string
}

function SidebarItem({ to, icon, label, dk, walkthrough }: ItemProps) {
  const { pathname } = useLocation()
  const active = pathname === to
  return (
    <Link
      to={to}
      data-walkthrough={walkthrough}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-200 ${
        active
          ? dk ? 'bg-[#1D2320] text-[#F1F4F0]' : 'bg-moss-100 text-[#141816]'
          : dk ? 'text-[#A9B3AD] hover:text-[#F1F4F0] hover:bg-white/5' : 'text-[#57605A] hover:text-[#141816] hover:bg-[#EEF1EC]'
      }`}
    >
      <span className={active ? 'text-brand-ink' : ''}>{icon}</span>
      {label}
    </Link>
  )
}

export default function Sidebar({
  theme, lang, activeCompetition, isOrganizer, isJudge = false, canAccessComp = false, spotsUsed, branding,
}: SidebarProps) {
  const t  = translations[lang]
  const dk = theme === 'dark'
  const { pathname } = useLocation()
  const onCompList  = pathname.endsWith('/competitions')
  const showCompNav = !onCompList && !!activeCompetition && canAccessComp
  const p = (s: string) => `/${lang}/${s}`

  const comp      = activeCompetition
  // Same capacity rule as SettingsPage: 300 base when no limit is stored
  const limit     = comp ? (comp.participantLimit ?? 300) + (comp.additionalCapacity ?? 0) : 0
  const showPlan  = isOrganizer && !!comp?.tier && limit > 0 && spotsUsed !== undefined
  const usedPct   = showPlan ? Math.min(100, Math.round((spotsUsed! / limit) * 100)) : 0

  return (
    <aside
      className={`hidden lg:flex fixed inset-y-0 left-0 z-[110] w-60 flex-col border-r px-4 py-5 transition-colors duration-[330ms] ${
        dk ? 'bg-[#121614] border-[#303833]' : 'bg-white border-[#E2E6E0]'
      }`}
    >
      {/* Logo */}
      <Link to={p('competitions')} className="flex items-center px-2 mb-6">
        {branding?.logoDataUrl
          ? <img src={branding.logoDataUrl} alt="logo" className="h-8 w-auto object-contain" />
          : <BrandLogo dark={dk} className="h-8" />}
      </Link>

      {/* Competition context */}
      {showCompNav && comp && (
        <div className="mb-4 px-2">
          <Link
            to={p('competitions')}
            data-walkthrough="competitions"
            className={`inline-flex items-center gap-1 text-xs font-medium mb-2 transition-colors duration-200 ${
              dk ? 'text-[#A9B3AD] hover:text-[#F1F4F0]' : 'text-[#57605A] hover:text-[#141816]'
            }`}
          >
            <ChevronLeft size={12} strokeWidth={2.5} />
            {t.myCompetitions}
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getStatusColor(comp.status) }} />
            <span className={`text-sm font-semibold truncate ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`} title={comp.name}>
              {comp.name}
            </span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex flex-col gap-1">
        {!showCompNav && (
          <SidebarItem to={p('competitions')} icon={<Layers size={18} />} label={t.myCompetitions} dk={dk} />
        )}
        {showCompNav && (
          <>
            <SidebarItem to={p('boulders')}    icon={<LayoutGrid size={18} />} label={t.boulders}    dk={dk} walkthrough="boulders" />
            <SidebarItem to={p('leaderboard')} icon={<Trophy size={18} />}     label={t.leaderboard} dk={dk} walkthrough="leaderboard" />
            <SidebarItem to={p('rules')}       icon={<BookOpen size={18} />}   label={t.rules}       dk={dk} />
            {!isOrganizer && !isJudge && (
              <SidebarItem to={p('event-profile')} icon={<CalendarDays size={18} />} label={t.eventSettings} dk={dk} />
            )}
            {(isOrganizer || isJudge) && (
              <>
                <SidebarItem to={p('users')}     icon={<Users size={18} />}         label={t.users}     dk={dk} />
                <SidebarItem to={p('analytics')} icon={<BarChart2 size={18} />}     label={t.analytics} dk={dk} />
                <SidebarItem to={p('judging')}   icon={<ClipboardList size={18} />} label={t.judging}   dk={dk} />
              </>
            )}
            {isOrganizer && (
              <SidebarItem to={p('settings')} icon={<Settings size={18} />} label={t.settings} dk={dk} walkthrough="settings" />
            )}
          </>
        )}
      </nav>

      {/* Plan card */}
      {showPlan && comp && (
        <div className={`mt-auto rounded-xl p-4 ${dk ? 'bg-[#1D2320]' : 'bg-[#EEF1EC]'}`}>
          <p className={`text-sm font-semibold ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
            {comp.tier === 'premium' ? t.pricingPrem : t.pricingStd}
          </p>
          <p className={`font-mono text-[11px] uppercase tracking-wide mt-1 ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>
            {spotsUsed} / {limit} {t.sidebarSpotsUsed}
          </p>
          <div className={`h-1.5 rounded-full mt-3 overflow-hidden ${dk ? 'bg-[#303833]' : 'bg-[#E2E6E0]'}`}>
            <div className="h-full rounded-full bg-brand" style={{ width: `${usedPct}%` }} />
          </div>
        </div>
      )}
    </aside>
  )
}
