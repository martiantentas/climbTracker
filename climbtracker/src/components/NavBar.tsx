import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { Sun, Moon, User, Menu, LogOut, Settings, ChevronLeft } from 'lucide-react'

import type { Competitor, Competition } from '../types'
import { getStatusColor } from '../App'
import type { Language } from '../translations'
import { translations } from '../translations'
import logo from '../assets/Ascendr.webp'

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface NavBarProps {
  theme:              'light' | 'dark'
  setTheme:           (t: 'light' | 'dark') => void
  lang:               Language
  setLang:            (l: Language) => void
  currentUser:        Competitor
  activeCompetition?: Competition
  isOrganizer:        boolean
  isJudge?:           boolean
  canAccessComp?:     boolean
  branding?:          { logoDataUrl?: string; accentColor?: string; lightBg?: string; darkBg?: string }
  onOpenMenu:         () => void
  onLogout:           () => void
  notificationBell?:  ReactNode   // shown in the right controls when set
}

const BTN_SPRING = { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 } as const

// ─── NAVBAR ───────────────────────────────────────────────────────────────────

export default function NavBar({
  theme,
  setTheme,
  lang,
  setLang,
  activeCompetition,
  isOrganizer,
  branding,
  onOpenMenu,
  onLogout,
  notificationBell,
}: NavBarProps) {
  const t   = translations[lang]
  const loc = useLocation()
  const dk  = theme === 'dark'

  const pathEnd       = loc.pathname.split('/').pop() || ''
  const isCompListPage = pathEnd === 'competitions'
  const showCompNav   = !isCompListPage && !!activeCompetition

  const btnBase   = `p-2 rounded-md transition-colors duration-200 flex items-center ${
    dk
      ? 'text-[#8F9A93] hover:text-[#F1F4F0] hover:bg-white/5'
      : 'text-[#6B746E] hover:text-[#141816] hover:bg-[#EEF1EC]'
  }`

  return (
    <header
      className={`sticky top-0 z-[100] w-full transition-colors duration-[330ms] ${
        dk ? 'bg-[#121614]' : 'bg-white'
      }`}
      style={{ borderBottom: `1px solid ${dk ? 'rgba(255,255,255,0.08)' : '#E2E6E0'}` }}
    >

      {/* ── Global bar: left | center tabs | right ──────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center gap-3">

        {/* Left: logo + back link + competition name (desktop: in the Sidebar) */}
        <div className="flex lg:hidden items-center gap-3 min-w-0">

        {/* Logo */}
        <motion.div
          className="shrink-0"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.97 }}
          transition={BTN_SPRING}
        >
          {branding?.logoDataUrl
            ? <img src={branding.logoDataUrl} alt="logo" className="h-8 w-auto object-contain" />
            : <img src={logo} alt="Ascendr" className="h-8 w-auto object-contain" />
          }
        </motion.div>

        {/* Competition context: back link + comp name */}
        {showCompNav && (
          <div className="hidden md:flex items-center gap-2 min-w-0 ml-3">
            <span data-walkthrough="competitions">
              <Link
                to={`/${lang}/competitions`}
                className={`flex items-center gap-0.5 px-2 py-1 rounded text-xs font-medium transition-colors duration-200 ${
                  dk
                    ? 'text-[#8F9A93] hover:text-[#F1F4F0] hover:bg-white/5'
                    : 'text-[#6B746E] hover:text-[#141816] hover:bg-[#EEF1EC]'
                }`}
              >
                <ChevronLeft size={12} strokeWidth={2.5} />
                {t.myCompetitions}
              </Link>
            </span>
            <div className={`w-px h-3.5 shrink-0 ${dk ? 'bg-white/10' : 'bg-black/10'}`} />
            <div
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: getStatusColor(activeCompetition!.status) }}
            />
            <span
              className="text-xs font-medium whitespace-nowrap max-w-[110px] xl:max-w-[200px] truncate"
              style={{ color: dk ? '#A9B3AD' : '#57605A' }}
            >
              {activeCompetition!.name}
            </span>
          </div>
        )}

        </div>

        {/* Right controls */}
        <div className="flex items-center justify-end gap-0.5 ml-auto">

          {/* Language selector */}
          <select
            value={lang}
            onChange={e => setLang(e.target.value as Language)}
            aria-label="Language"
            className={`text-xs font-medium bg-transparent border-none outline-none cursor-pointer px-2 py-2 rounded transition-colors duration-200 ${
              dk ? 'text-[#8F9A93] hover:bg-white/5' : 'text-[#6B746E] hover:bg-[#EEF1EC]'
            }`}
          >
            <option value="en">EN</option>
            <option value="es">ES</option>
            <option value="ca">CA</option>
          </select>

          {/* Notifications */}
          {notificationBell}

          {/* Theme toggle */}
          <motion.button
            onClick={() => setTheme(dk ? 'light' : 'dark')}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.88 }}
            transition={BTN_SPRING}
            className={btnBase}
          >
            {dk ? <Sun size={17} /> : <Moon size={17} />}
          </motion.button>

          {/* Settings — organizer only */}
          {isOrganizer && (
            <span data-walkthrough="settings" className="lg:hidden">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }} transition={BTN_SPRING}>
                <Link to={`/${lang}/settings`} className={btnBase}>
                  <Settings size={17} />
                </Link>
              </motion.div>
            </span>
          )}

          {/* Profile */}
          <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }} transition={BTN_SPRING}>
            <Link to={`/${lang}/profile`} className={btnBase}>
              <User size={17} />
            </Link>
          </motion.div>

          {/* Logout */}
          <motion.button
            onClick={onLogout}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.93 }}
            transition={BTN_SPRING}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-red-400 hover:bg-red-400/10 transition-colors duration-200"
          >
            <LogOut size={14} />
            {t.logout}
          </motion.button>

          {/* Hamburger — mobile only */}
          <motion.button
            onClick={onOpenMenu}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.90 }}
            transition={BTN_SPRING}
            className="lg:hidden p-2 rounded-md bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-200"
          >
            <Menu size={17} />
          </motion.button>

        </div>
      </div>

    </header>
  )
}
