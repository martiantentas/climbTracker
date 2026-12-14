import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  LayoutGrid, Trophy, Layers, Info, SlidersHorizontal, User, BookOpen, CalendarDays, Users, BarChart2,
  ClipboardList, Settings, Plus, LogOut, Sun, Moon, ChevronRight,
} from 'lucide-react'

import UserAvatar from './UserAvatar'
import type { Competitor, Competition } from '../types'
import { getStatusColor } from '../App'
import type { Language } from '../translations'
import { translations } from '../translations'

// ─── MOBILE BOTTOM NAVIGATION ────────────────────────────────────────────────
// App-style tab bar below the lg breakpoint (the desktop Sidebar takes over from lg).
// At most 5 tabs. Slots 1, 2 and 5 never move; slot 3 is always Events and slot 4 groups
// the role-specific pages of the active event:
//   competitor  Boulders | Standings | Events | Info (rules, my registration)          | Profile
//   organizer   Boulders | Standings | Events | Manage (judging, users, stats, rules, settings) | Profile
//   judge       Judging  | Standings | Events | Manage (boulders, users, stats, rules)          | Profile
// Without access to an event only Events and Profile are shown.

type SheetId = 'events' | 'more' | 'profile'

interface BottomNavProps {
  theme:              'light' | 'dark'
  setTheme:           (t: 'light' | 'dark') => void
  lang:               Language
  setLang:            (l: Language) => void
  currentUser:        Competitor
  activeCompetition?: Competition
  isOrganizer:        boolean
  isJudge?:           boolean
  canAccessComp?:     boolean
  onLogout:           () => void
}

interface SheetItem {
  to:    string
  icon:  ReactNode
  label: string
}

const SPRING = { type: 'spring', stiffness: 420, damping: 36, mass: 0.8 } as const

export default function BottomNav({
  theme, setTheme, lang, setLang, currentUser, activeCompetition,
  isOrganizer, isJudge = false, canAccessComp = false, onLogout,
}: BottomNavProps) {
  const t  = translations[lang]
  const dk = theme === 'dark'
  const { pathname } = useLocation()
  const [sheet, setSheet] = useState<SheetId | null>(null)

  // Close any open sheet on navigation (state adjusted during render, no effect needed)
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) { setPrevPath(pathname); setSheet(null) }

  const p       = (s: string) => `/${lang}/${s}`
  const route   = pathname.split('/')[2] ?? ''
  const hasComp = !!activeCompetition && canAccessComp
  const isStaff = isOrganizer || isJudge

  // ── Slot 4 contents per role ──
  const moreItems: SheetItem[] = !hasComp ? [] : isStaff
    ? [
        isJudge && !isOrganizer
          ? { to: p('boulders'), icon: <LayoutGrid size={18} />,    label: t.boulders }
          : { to: p('judging'),  icon: <ClipboardList size={18} />, label: t.judging },
        { to: p('users'),     icon: <Users size={18} />,     label: t.users },
        { to: p('analytics'), icon: <BarChart2 size={18} />, label: t.analytics },
        { to: p('rules'),     icon: <BookOpen size={18} />,  label: t.rules },
        ...(isOrganizer ? [{ to: p('settings'), icon: <Settings size={18} />, label: t.settings }] : []),
      ]
    : [
        { to: p('rules'),         icon: <BookOpen size={18} />,     label: t.rules },
        { to: p('event-profile'), icon: <CalendarDays size={18} />, label: t.eventSettings },
      ]
  const moreRoutes = moreItems.map(i => i.to.split('/')[2])

  const firstTab = isJudge && !isOrganizer
    ? { route: 'judging',  icon: <ClipboardList size={22} />, label: t.judging }
    : { route: 'boulders', icon: <LayoutGrid size={22} />,    label: t.boulders }

  const toggle = (id: SheetId) => setSheet(s => (s === id ? null : id))

  // ── Colours ──
  const barBg   = dk ? 'bg-[#121614]/95 border-[#303833]' : 'bg-white/95 border-[#E2E6E0]'
  const idle    = dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'
  const sheetBg = dk ? 'bg-[#1D2320] border-[#303833]' : 'bg-white border-[#E2E6E0]'
  const strong  = dk ? 'text-[#F1F4F0]' : 'text-[#141816]'
  const muted   = dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'
  const rowHover = dk ? 'hover:bg-white/5' : 'hover:bg-[#EEF1EC]'

  function tab({ active, icon, label, to, onClick, walkthrough }: {
    active: boolean; icon: ReactNode; label: string; to?: string; onClick?: () => void; walkthrough?: string
  }) {
    const cls = `flex-1 min-w-0 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 transition-colors duration-200 ${
      active ? 'text-brand-ink' : idle
    }`
    const inner = (
      <>
        <span className={`flex items-center justify-center w-12 h-7 rounded-full transition-colors duration-200 ${
          active ? (dk ? 'bg-white/[0.06]' : 'bg-moss-100') : ''
        }`}>
          {icon}
        </span>
        <span className="text-[11px] font-medium leading-none truncate max-w-full px-1">{label}</span>
      </>
    )
    return to
      ? <Link to={to} className={cls} data-walkthrough={walkthrough} aria-current={active ? 'page' : undefined}>{inner}</Link>
      : <button type="button" onClick={onClick} className={cls} data-walkthrough={walkthrough} aria-expanded={active}>{inner}</button>
  }

  function sheetLink(item: SheetItem) {
    const active = pathname === item.to
    return (
      <Link
        key={item.to}
        to={item.to}
        className={`flex items-center justify-between px-3 py-3 rounded-xl transition-colors duration-200 ${
          active ? (dk ? 'bg-white/[0.06]' : 'bg-moss-100') : rowHover
        }`}
      >
        <span className={`flex items-center gap-3 text-sm font-medium ${active ? strong : muted}`}>
          <span className={active ? 'text-brand-ink' : ''}>{item.icon}</span>
          {item.label}
        </span>
        <ChevronRight size={15} className={active ? 'opacity-70' : 'opacity-25'} />
      </Link>
    )
  }

  function segmented<T extends string>({ value, options, onChange }: {
    value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void
  }) {
    return (
      <div className={`flex p-1 rounded-xl ${dk ? 'bg-[#121614]' : 'bg-[#EEF1EC]'}`}>
        {options.map(o => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors duration-200 ${
              value === o.value ? (dk ? 'bg-[#303833] text-[#F1F4F0]' : 'bg-white text-[#141816] shadow-sm') : muted
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    )
  }

  const roleLabel = isOrganizer ? t.organizer : isJudge ? t.navRoleJudge : t.competitor

  return (
    <>
      {/* ── Sheet backdrop ── */}
      <AnimatePresence>
        {sheet && (
          <motion.div
            key="backdrop"
            className="lg:hidden fixed inset-0 z-[130] bg-black/40"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSheet(null)}
          />
        )}
      </AnimatePresence>

      {/* ── Sheet (sits right above the tab bar) ── */}
      <AnimatePresence>
        {sheet && (
          <motion.div
            key={sheet}
            role="dialog"
            className={`lg:hidden fixed inset-x-2 z-[140] rounded-2xl border p-3 shadow-xl max-h-[70vh] overflow-y-auto ${sheetBg}`}
            style={{ bottom: 'calc(4.25rem + env(safe-area-inset-bottom))' }}
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}
            transition={SPRING}
          >
            {sheet === 'events' && (
              <div className="flex flex-col gap-1">
                {activeCompetition && (
                  <div className="px-3 pt-1 pb-3">
                    <p className={`font-mono text-[10px] uppercase tracking-wider ${muted}`}>{t.navCurrentEvent}</p>
                    <div className="flex items-center gap-2 mt-1 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getStatusColor(activeCompetition.status) }} />
                      <span className={`text-sm font-semibold truncate ${strong}`}>{activeCompetition.name}</span>
                    </div>
                  </div>
                )}
                {sheetLink({ to: p('competitions'), icon: <Layers size={18} />, label: t.navViewAllEvents })}
                <Link
                  to={`${p('competitions')}?create=1`}
                  className="mt-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-brand text-on-brand text-sm font-semibold hover:bg-brand-hover transition-colors duration-200"
                >
                  <Plus size={16} />{t.navCreateEvent}
                </Link>
              </div>
            )}

            {sheet === 'more' && (
              <div className="flex flex-col gap-1">
                {activeCompetition && (
                  <p className={`px-3 pt-1 pb-2 text-xs font-semibold truncate ${muted}`}>{activeCompetition.name}</p>
                )}
                {moreItems.map(sheetLink)}
              </div>
            )}

            {sheet === 'profile' && (
              <div className="flex flex-col gap-3">
                <Link to={p('profile')} className={`flex items-center gap-3 px-2 py-2 rounded-xl ${rowHover}`}>
                  <UserAvatar
                    avatar={currentUser.avatar}
                    displayName={currentUser.displayName}
                    sizeClass="w-10 h-10"
                    className="rounded-full bg-brand-ink/10"
                    iconSize={18}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold truncate ${strong}`}>{currentUser.displayName}</p>
                    <p className={`text-xs ${muted}`}>
                      {roleLabel}{currentUser.bibNumber ? <span className="font-mono"> · BIB {String(currentUser.bibNumber).padStart(3, '0')}</span> : null}
                    </p>
                  </div>
                  <ChevronRight size={15} className="opacity-40" />
                </Link>

                <div className="px-1">
                  <p className={`font-mono text-[10px] uppercase tracking-wider mb-1.5 ${muted}`}>{t.theme}</p>
                  {segmented({
                    value: theme,
                    onChange: setTheme,
                    options: [
                      { value: 'light', label: <><Sun size={14} />{t.navLight}</> },
                      { value: 'dark',  label: <><Moon size={14} />{t.navDark}</> },
                    ],
                  })}
                </div>

                <div className="px-1">
                  <p className={`font-mono text-[10px] uppercase tracking-wider mb-1.5 ${muted}`}>{t.lang}</p>
                  {segmented({
                    value: lang,
                    onChange: setLang,
                    options: [
                      { value: 'ca', label: 'CA' },
                      { value: 'es', label: 'ES' },
                      { value: 'en', label: 'EN' },
                    ],
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => { setSheet(null); onLogout() }}
                  className="w-full py-3 rounded-xl bg-red-400/10 text-red-400 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-red-400/20 transition-colors duration-200"
                >
                  <LogOut size={15} />{t.logout}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Tab bar ── */}
      <nav
        aria-label="Main"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-[150] border-t backdrop-blur-md transition-colors duration-[330ms] ${barBg}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-stretch max-w-xl mx-auto">
          {hasComp && (
            <>
              {tab({
                to: p(firstTab.route),
                active: !sheet && route === firstTab.route,
                icon: firstTab.icon,
                label: firstTab.label,
                walkthrough: firstTab.route === 'boulders' ? 'boulders' : undefined,
              })}
              {tab({
                to: p('leaderboard'),
                active: !sheet && route === 'leaderboard',
                icon: <Trophy size={22} />,
                label: t.leaderboard,
                walkthrough: 'leaderboard',
              })}
            </>
          )}
          {tab({
            onClick: () => toggle('events'),
            active: sheet === 'events' || (!sheet && (route === 'competitions' || route === 'join')),
            icon: <Layers size={22} />,
            label: t.myCompetitions,
            walkthrough: 'competitions',
          })}
          {hasComp && tab({
              onClick: () => toggle('more'),
              active: sheet === 'more' || (!sheet && moreRoutes.includes(route)),
              icon: isStaff ? <SlidersHorizontal size={22} /> : <Info size={22} />,
              label: isStaff ? t.navManage : t.navInfo,
              walkthrough: isOrganizer ? 'settings' : undefined,
            })}
          {tab({
            onClick: () => toggle('profile'),
            active: sheet === 'profile' || (!sheet && route === 'profile'),
            icon: <User size={22} />,
            label: t.profile,
          })}
        </div>
      </nav>
    </>
  )
}
