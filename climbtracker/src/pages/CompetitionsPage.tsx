import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Plus, Trophy, MapPin, Calendar, Key, Trash2, LogIn, Settings, X, Lock, Copy, Check, Shield, Clock, QrCode, BarChart2, Layers } from 'lucide-react'
import type { Competition, Competitor } from '../types'
import { CompetitionStatus } from '../types'
import { getStatusColor } from '../App'
import type { Language } from '../translations'
import { translations } from '../translations'
import PasswordModal from '../components/PasswordModal'
import UndoToast from '../components/UndoToast'
import QRModal from '../components/QRModal'
import { DIALOG_OVERLAY, dialogPanel } from '../components/dialogStyles'

interface CompetitionsPageProps {
  competitions:    Competition[]
  activeCompId:    string
  currentUser:     Competitor
  theme:           'light' | 'dark'
  lang:            Language
  onEnter:         (compId: string) => void
  onManage:        (compId: string) => void
  onClone:         (compId: string) => void
  onCreate:        (name: string, location: string, description: string) => void
  onDelete:        (compId: string) => void
  onLeave:         (compId: string) => void
  onJoinByCode:    (code: string, password?: string, traitIds?: string[], gender?: string) => Promise<boolean | 'full' | 'error'>
  isRegistered:    (compId: string) => boolean
  competitorsMap:  Record<string, Competitor[]>
  onJoinSuccess?:  (comp: Competition) => void
  getCompRole?:    (compId: string) => string | null
  waitlistMap?:    Record<string, Competitor[]>
  onJoinWaitlist?: (compId: string) => void
  onLeaveWaitlist?:(compId: string) => void
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: CompetitionStatus }) {
  const labels: Record<CompetitionStatus, string> = {
    DRAFT: 'Draft', LIVE: 'Live', FINISHED: 'Finished', ARCHIVED: 'Archived',
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-medium border"
      style={{
        color:           getStatusColor(status),
        borderColor:     getStatusColor(status) + '40',
        backgroundColor: getStatusColor(status) + '15',
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getStatusColor(status) }} />
      {labels[status]}
    </span>
  )
}

function CreateModal({ theme, lang, onSave, onClose }: {
  theme: 'light' | 'dark'; lang: Language
  onSave: (name: string, location: string, description: string) => void
  onClose: () => void
}) {
  const t = translations[lang]
  const dk = theme === 'dark'
  const [name, setName]             = useState('')
  const [location, setLocation]     = useState('')
  const [description, setDescription] = useState('')

  const inputClass = `w-full px-4 py-3 rounded border outline-none text-sm transition-colors duration-[330ms] ${dk ? 'bg-white/5 border-white/10 text-[#F1F4F0] placeholder:text-[#8F9A93] focus:border-brand-ink/50' : 'bg-white border-[#E2E6E0] text-[#141816] placeholder:text-[#6B746E] focus:border-brand-ink'}`

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    onSave(name.trim(), location.trim(), description.trim())
    onClose()
  }

  return (
    <>
      <div className={`fixed inset-0 z-[400] ${DIALOG_OVERLAY}`} onClick={onClose} />
      <div className={`fixed inset-x-4 top-1/2 -translate-y-1/2 z-[500] max-w-md mx-auto ${dialogPanel(dk)}`}>
        <div className={`flex items-center justify-between p-6 border-b ${dk ? 'border-white/10' : 'border-[#E2E6E0]'}`}>
          <h2 className={`text-lg font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.newCompetition}</h2>
          <button onClick={onClose} className={`p-2 rounded transition-colors duration-[330ms] ${dk ? 'hover:bg-white/5 text-[#8F9A93]' : 'hover:bg-[#EEF1EC] text-[#57605A]'}`}><X size={17} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={`block text-xs font-medium mb-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.name} *</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Summer Bouldering Open 2025" className={inputClass} autoFocus />
          </div>
          <div>
            <label className={`block text-xs font-medium mb-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.location}</label>
            <input type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="Vertical Heights Gym, Barcelona" className={inputClass} />
          </div>
          <div>
            <label className={`block text-xs font-medium mb-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.description}</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} className={`${inputClass} resize-none`} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className={`flex-1 py-3 rounded font-medium text-sm transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7]'}`}>{t.cancel}</button>
            <button type="submit" disabled={!name.trim()} className="flex-1 py-3 rounded font-medium text-sm bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms] disabled:opacity-40 disabled:cursor-not-allowed">{t.createCompetition}</button>
          </div>
        </form>
      </div>
    </>
  )
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function CompetitionsPage({
  competitions, activeCompId, currentUser, theme, lang,
  onEnter, onManage, onClone, onCreate, onDelete, onLeave, onJoinByCode, isRegistered, competitorsMap,
  onJoinSuccess, getCompRole, waitlistMap = {}, onLeaveWaitlist,
}: CompetitionsPageProps) {
  const t        = translations[lang]
  const dk       = theme === 'dark'
  const navigate = useNavigate()

  const [showCreate,         setShowCreate]         = useState(false)

  // "Create event" from the mobile BottomNav lands here with ?create=1: open the modal, then drop the param
  const [searchParams, setSearchParams] = useSearchParams()
  const createRequested = searchParams.get('create') === '1'
  if (createRequested && !showCreate) setShowCreate(true)
  useEffect(() => {
    if (createRequested) setSearchParams(prev => { prev.delete('create'); return prev }, { replace: true })
  }, [createRequested, setSearchParams])
  const [joinCode,           setJoinCode]           = useState('')
  const [codeError,          setCodeError]          = useState(false)
  const [joinFull,           setJoinFull]           = useState(false)
  const [confirmDelete,      setConfirmDelete]      = useState<string | null>(null)
  const [confirmClone,       setConfirmClone]       = useState<string | null>(null)
  const [copiedId,           setCopiedId]           = useState<string | null>(null)
  const [pendingDeleteComp,  setPendingDeleteComp]  = useState<Competition | null>(null)
  const [pendingComp,        setPendingComp]        = useState<Competition | null>(null)
  const [passwordError,      setPasswordError]      = useState(false)
  const [qrComp,             setQrComp]             = useState<Competition | null>(null)

  // Returns true when the competition has a participant cap and it's reached
  function isCompFull(comp: Competition): boolean {
    const limit = (comp as any).participantLimit
    if (!limit) return false
    const list = competitorsMap[comp.id] ?? []
    const count = list.filter(c => c.role === 'competitor' || !c.role).length
    return count >= limit + ((comp as any).additionalCapacity ?? 0)
  }

  const myComps   = competitions.filter(c => c.ownerId === currentUser.id)
  const joined    = competitions.filter(c => c.ownerId !== currentUser.id && isRegistered(c.id))
  // Nobody has created or joined anything yet: show the welcome panel instead of the empty list
  const isNewUser = myComps.length === 0 && joined.length === 0
  // Visible to outsiders only when LIVE and public — DRAFT/FINISHED/ARCHIVED never appear here
  const available = competitions.filter(c =>
    c.ownerId !== currentUser.id &&
    !isRegistered(c.id) &&
    c.status === CompetitionStatus.LIVE &&
    (c as any).visibility !== 'private'
  )

  function activate(compId: string) {
    onEnter(compId)
    navigate(`/${lang}/boulders`)
  }

  function afterJoin(comp: Competition) {
    activate(comp.id)
    if (onJoinSuccess) onJoinSuccess(comp)
  }

  async function handleJoinCode(e: React.FormEvent) {
    e.preventDefault()
    setCodeError(false)
    setJoinFull(false)
    // Typed codes open the invite page, which handles private competitions,
    // passwords, categories and gender in one place.
    const code = joinCode.trim().toUpperCase()
    if (!code) { setCodeError(true); return }
    setJoinCode('')
    navigate(`/${lang}/join/${code}`)
  }

  async function handlePasswordConfirm(password: string) {
    if (!pendingComp) return
    const ok = await onJoinByCode(pendingComp.inviteCode, password)
    if (ok === true) { afterJoin(pendingComp); setPendingComp(null); setJoinCode(''); setPasswordError(false) }
    else if (ok === 'full') { setPendingComp(null); setJoinFull(true) }
    else if (ok === false) setPasswordError(true)
    else setPendingComp(null)   // 'error': a toast already explained it
  }

  async function handleJoinAvailable(comp: Competition) {
    setJoinFull(false)
    if (comp.joinPassword || comp.hasJoinPassword) { setPendingComp(comp); setPasswordError(false) }
    else { const ok = await onJoinByCode(comp.inviteCode); if (ok === true) afterJoin(comp); else if (ok === 'full') setJoinFull(true) }
  }

  function copyLink(comp: Competition) {
    const url = `${window.location.origin}${window.location.pathname}#/${lang}/join/${comp.inviteCode}`
    navigator.clipboard.writeText(url)
      .catch(() => prompt('Copy this link:', url))
    setCopiedId(comp.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const inputClass = `w-full px-4 py-3 rounded border outline-none text-sm transition-colors duration-[330ms] ${dk ? 'bg-white/5 border-white/10 text-[#F1F4F0] placeholder:text-[#8F9A93] focus:border-brand-ink/50' : 'bg-white border-[#E2E6E0] text-[#141816] placeholder:text-[#6B746E] focus:border-brand-ink'}`

  // Invite-code form, shared by the welcome panel and the normal header
  function renderJoinForm(className: string) {
    return (
      <form onSubmit={handleJoinCode} className={className}>
        <div className="relative flex-1">
          <Key size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`} />
          <input
            type="text"
            value={joinCode}
            onChange={e => { setJoinCode(e.target.value.toUpperCase()); setCodeError(false) }}
            placeholder={t.enterInviteCode}
            aria-label={t.enterInviteCode}
            maxLength={12}
            className={`${inputClass} pl-9 uppercase tracking-widest font-medium placeholder:normal-case placeholder:tracking-normal placeholder:font-normal ${codeError ? dk ? '!border-red-400/60' : '!border-red-400' : ''}`}
          />
        </div>
        <button
          type="submit"
          disabled={joinCode.trim().length < 4}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand text-on-brand rounded font-medium text-sm hover:bg-brand-hover transition-colors duration-[330ms] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <LogIn size={14} />{t.joinByCodeAction}
        </button>
      </form>
    )
  }

  function SectionHeading({ label }: { label: string }) {
    return <h2 className={`text-xs font-medium mb-3 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{label}</h2>
  }

  function CompCard({ comp }: { comp: Competition }) {
    const active        = comp.id === activeCompId
    const isMine        = comp.ownerId === currentUser.id
    const registered    = isRegistered(comp.id)
    const waitlist      = waitlistMap[comp.id] ?? []
    const waitlistPos   = waitlist.findIndex(c => c.id === currentUser.id) + 1
    const isOnWaitlist  = waitlistPos > 0

    return (
      <div className={`
        rounded border p-5 transition-all duration-[330ms]
        ${active
          ? dk
            ? 'border-brand-ink/30 bg-brand-ink/5'
            : 'border-brand-ink/30 bg-brand-ink/5'
          : dk
            ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.05] hover:border-white/20'
            : 'bg-white border-[#E2E6E0] hover:border-[#CDD4CB]'
        }
        scale-100
      `}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {active && (
                <span className="text-[9px] font-medium text-brand-ink bg-brand-ink/10 px-2 py-0.5 rounded border border-brand-ink/20">
                  ● Active
                </span>
              )}
              <StatusBadge status={comp.status} />
              {getCompRole && (() => {
                const role = getCompRole(comp.id)
                if (role === 'judge')      return <span className="inline-flex items-center gap-1 text-[9px] font-medium px-2 py-0.5 rounded border bg-purple-400/10 text-purple-400 border-purple-400/20"><Shield size={8} /> Judge</span>
                if (role === 'organizer' && !isMine) return <span className="inline-flex items-center gap-1 text-[9px] font-medium px-2 py-0.5 rounded border bg-amber-400/10 text-amber-400 border-amber-400/20"><Shield size={8} /> Co-organizer</span>
                return null
              })()}
              {(comp.joinPassword || comp.hasJoinPassword) && (
                <span className={`inline-flex items-center gap-1 text-[9px] font-medium px-2 py-0.5 rounded border ${dk ? 'bg-amber-400/10 text-amber-400 border-amber-400/20' : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                  <Lock size={8} /> Password
                </span>
              )}
            </div>
            <h3 className={`font-medium text-base leading-tight ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{comp.name}</h3>
          </div>
        </div>

        {/* Description */}
        {comp.description && (
          <p className={`text-xs mb-3 leading-relaxed line-clamp-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
            {comp.description}
          </p>
        )}

        {/* Meta row */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-4">
          {comp.location && (
            <div className="flex items-center gap-1.5">
              <MapPin size={11} className="text-[#78827C]" />
              <span className="text-xs text-[#57605A]">{comp.location}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Calendar size={11} className="text-[#78827C]" />
            <span className="text-xs text-[#57605A]">
              {new Date(comp.startDate).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock size={11} className="text-[#78827C]" />
            <span className="text-xs text-[#57605A]">
              {new Date(comp.startDate).toLocaleTimeString(lang === 'en' ? 'en-GB' : lang, { hour: '2-digit', minute: '2-digit' })}
              {' – '}
              {new Date(comp.endDate).toLocaleTimeString(lang === 'en' ? 'en-GB' : lang, { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Key size={11} className="text-[#78827C]" />
            <span className={`text-xs font-medium ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{comp.inviteCode}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {(registered || isMine) && (
            <motion.button
              onClick={() => activate(comp.id)}
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${
                active
                  ? 'bg-brand text-on-brand hover:bg-brand-hover'
                  : dk
                    ? 'bg-white/10 text-[#D3DAD5] hover:bg-white/20'
                    : 'bg-[#EEF1EC] text-[#303833] hover:bg-[#E9ECE7]'
              }`}
            >
              {/* Same call to action in both states; the active one is highlighted by colour */}
              <Trophy size={12} />{t.goToCompetition}
            </motion.button>
          )}

          {isMine && (
            <>
              <motion.button
                onClick={() => onManage(comp.id)}
                whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-purple-400/10 text-purple-400 hover:bg-purple-400/20 border border-purple-400/20' : 'bg-purple-50 text-purple-600 hover:bg-purple-100 border border-purple-200'}`}
              >
                <Settings size={12} />{t.manageEvent}
              </motion.button>

              {confirmClone === comp.id ? (
                <div className="flex items-center gap-2">
                  <span className={`text-xs ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{t.cloneConfirm}</span>
                  <motion.button
                    onClick={() => { onClone(comp.id); setConfirmClone(null) }}
                    whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    className="px-3 py-2 rounded text-xs font-medium bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms]"
                  >{t.cloneConfirmYes}</motion.button>
                  <motion.button
                    onClick={() => setConfirmClone(null)}
                    whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    className={`px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD]' : 'bg-[#EEF1EC] text-[#57605A]'}`}
                  >{t.cancel}</motion.button>
                </div>
              ) : (
                <motion.button
                  onClick={() => setConfirmClone(comp.id)}
                  whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7] border border-[#E2E6E0]'}`}
                >
                  <Layers size={12} /> {t.cloneEvent}
                </motion.button>
              )}

              <motion.button
                onClick={() => copyLink(comp)}
                whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7] border border-[#E2E6E0]'}`}
              >
                {copiedId === comp.id
                  ? <><Check size={12} className="text-brand-ink" /> Copied!</>
                  : <><Copy size={12} /> {t.copyLink}</>
                }
              </motion.button>

              <motion.button
                onClick={() => setQrComp(comp)}
                whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7] border border-[#E2E6E0]'}`}
              >
                <QrCode size={12} /> {t.qrButton}
              </motion.button>
            </>
          )}

          {(comp.status === CompetitionStatus.LIVE || comp.status === CompetitionStatus.FINISHED) && (
            <motion.a
              href={`${window.location.origin}${window.location.pathname}#/${lang}/results/${comp.id}`}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7] border border-[#E2E6E0]'}`}
            >
              <BarChart2 size={12} /> {t.publicViewResults}
            </motion.a>
          )}

          {registered && !isMine && (
            <motion.button
              onClick={() => onLeave(comp.id)}
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-red-400/10 text-red-400 hover:bg-red-400/20 border border-red-400/20' : 'bg-red-50 text-red-500 hover:bg-red-100 border border-red-200'}`}
            >
              <X size={12} />{t.leaveCompetition}
            </motion.button>
          )}

          {!registered && !isMine && isOnWaitlist && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded text-xs font-medium border ${dk ? 'bg-brand-ink/10 border-brand-ink/20 text-brand-ink' : 'bg-brand-ink/5 border-brand-ink/20 text-brand-ink'}`}>
              <span>#{waitlistPos} {t.waitlistJoin}</span>
              {onLeaveWaitlist && (
                <motion.button onClick={() => onLeaveWaitlist(comp.id)}
                  whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.86 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 22 }}
                  className="ml-1 opacity-60 hover:opacity-100 transition-opacity">
                  <X size={10} />
                </motion.button>
              )}
            </div>
          )}

          {isMine && (
            confirmDelete === comp.id ? (
              <div className="flex items-center gap-2 ml-auto">
                <span className={`text-xs ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>Delete?</span>
                <motion.button
                  onClick={() => { setPendingDeleteComp(comp); setConfirmDelete(null) }}
                  whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                  className="px-3 py-2 rounded text-xs font-medium bg-red-400 text-white hover:bg-red-500 transition-colors duration-[330ms]"
                >Yes, delete</motion.button>
                <motion.button onClick={() => setConfirmDelete(null)}
                  whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                  className={`px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD]' : 'bg-[#EEF1EC] text-[#57605A]'}`}>{t.cancel}</motion.button>
              </div>
            ) : (
              <motion.button
                onClick={() => setConfirmDelete(comp.id)}
                whileHover={{ scale: 1.1, color: '#f87171' }} whileTap={{ scale: 0.90 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ml-auto ${dk ? 'text-[#8F9A93] hover:text-red-400 hover:bg-red-400/10' : 'text-[#6B746E] hover:text-red-500 hover:bg-red-50'}`}
              >
                <Trash2 size={12} />
              </motion.button>
            )
          )}
        </div>

      </div>
    )
  }

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
    >

      {isNewUser ? (
        <section className="mb-10">
          <div className="mb-8">
            <h1 className={`text-2xl font-medium mb-2 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.welcomeTitle}</h1>
            <p className={`text-sm max-w-xl ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{t.welcomeSubtitle}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 mb-10">
            {/* Organize */}
            <div className={`flex flex-col rounded border p-6 ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>
              <div className="flex items-center gap-3 mb-3">
                <span className={`flex items-center justify-center w-9 h-9 rounded ${dk ? 'bg-brand-ink/15 text-brand-ink' : 'bg-brand-ink/10 text-brand-ink'}`}><Trophy size={18} /></span>
                <h2 className={`text-base font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.welcomeOrganizeTitle}</h2>
              </div>
              <p className={`text-sm mb-4 ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{t.welcomeOrganizeDesc}</p>
              <ul className="space-y-2 mb-6">
                {[t.welcomeOrg1, t.welcomeOrg2, t.welcomeOrg3].map(text => (
                  <li key={text} className={`flex items-start gap-2 text-sm ${dk ? 'text-[#C7C8CA]' : 'text-[#3A3C40]'}`}>
                    <Check size={14} className="mt-0.5 flex-shrink-0 text-brand-ink" />{text}
                  </li>
                ))}
              </ul>
              <motion.button
                onClick={() => setShowCreate(true)}
                className="mt-auto flex items-center justify-center gap-2 px-4 py-2.5 bg-brand text-on-brand rounded font-medium text-sm hover:bg-brand-hover transition-colors duration-[330ms]"
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              >
                <Plus size={15} />{t.createCompetition}
              </motion.button>
            </div>

            {/* Join */}
            <div className={`flex flex-col rounded border p-6 ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>
              <div className="flex items-center gap-3 mb-3">
                <span className={`flex items-center justify-center w-9 h-9 rounded ${dk ? 'bg-brand-ink/15 text-brand-ink' : 'bg-brand-ink/10 text-brand-ink'}`}><Key size={18} /></span>
                <h2 className={`text-base font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.welcomeCompeteTitle}</h2>
              </div>
              <p className={`text-sm mb-6 ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{t.welcomeCompeteDesc}</p>
              <div className="mt-auto">
                {renderJoinForm('flex flex-col gap-3')}
                {codeError && <p className="text-xs text-red-400 mt-2">{t.invalidCode}</p>}
                {joinFull && <p className="text-xs text-red-400 mt-2">{t.compFull}</p>}
                {available.length > 0 && (
                  <p className={`text-xs mt-3 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.welcomeNoCode}</p>
                )}
              </div>
            </div>
          </div>

          <h2 className={`text-xs font-medium mb-3 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.welcomeHowTitle}</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([
              ['01', t.workStep1title, t.workStep1desc],
              ['02', t.workStep2title, t.workStep2desc],
              ['03', t.workStep3title, t.workStep3desc],
              ['04', t.workStep4title, t.workStep4desc],
            ] as const).map(([n, title, desc]) => (
              <li key={n} className={`rounded border p-4 ${dk ? 'border-white/10' : 'border-[#E2E6E0] bg-white'}`}>
                <span className="text-xs font-medium text-brand-ink">{n}</span>
                <p className={`text-sm font-medium mt-1 mb-1 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{title}</p>
                <p className={`text-xs leading-relaxed ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{desc}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <>
        <div className="flex items-center justify-between mb-8">
          <h1 className={`text-2xl font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.myCompetitions}</h1>
          <motion.button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-brand text-on-brand rounded font-medium text-sm hover:bg-brand-hover transition-colors duration-[330ms]"
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <Plus size={15} />{t.newCompetition}
          </motion.button>
        </div>

          {renderJoinForm(`flex gap-3 p-4 rounded border mb-2 ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`)}
          {codeError && <p className="text-xs text-red-400 mb-2 px-1">{t.invalidCode}</p>}
          {joinFull && <p className="text-xs text-red-400 mb-2 px-1">{t.compFull}</p>}
          <div className="mb-6" />
        </>
      )}

      {myComps.length > 0 && (
        <div className="mb-8">
          <SectionHeading label={t.compMine} />
          <div className="space-y-2">
            {myComps.map((c, index) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: index * 0.045 }}
              >
                <CompCard comp={c} />
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {joined.length > 0 && (
        <div className="mb-8">
          <SectionHeading label={t.compRegistered} />
          <div className="space-y-2">
            {joined.map((c, index) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: index * 0.045 }}
              >
                <CompCard comp={c} />
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {available.length > 0 && (
        <div className="mb-8">
          <SectionHeading label={t.compAvailable} />
          <div className="space-y-2">
            {available.map((comp, index) => (
              <motion.div
                key={comp.id}
                className={`rounded border p-5 flex items-center justify-between gap-4 transition-colors duration-[330ms] ${dk ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.05]' : 'bg-white border-[#E2E6E0] hover:border-[#CDD4CB]'}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: index * 0.045 }}
              >
                <div className="flex-1 min-w-0">
                  <StatusBadge status={comp.status} />
                  <h3 className={`font-medium text-base mt-1 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{comp.name}</h3>
                  {comp.location && <p className={`text-xs mt-0.5 text-[#57605A]`}>{comp.location}</p>}
                  {(comp.joinPassword || comp.hasJoinPassword) && (
                    <span className="inline-flex items-center gap-1 mt-1 text-[9px] font-medium text-amber-400"><Lock size={8} /> Password required</span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {isCompFull(comp) ? (
                    <span className={`px-3 py-2 rounded text-xs font-medium border ${dk ? 'bg-white/5 border-white/10 text-[#8F9A93]' : 'bg-[#EEF1EC] border-[#E2E6E0] text-[#6B746E]'}`}>
                      {t.compFull.split('—')[0].trim()}
                    </span>
                  ) : (
                    <button
                      onClick={() => handleJoinAvailable(comp)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-brand text-on-brand rounded font-medium text-xs hover:bg-brand-hover transition-colors duration-[330ms]"
                    >
                      <LogIn size={13} />{t.joinByCodeAction}
                    </button>
                  )}
                  <a
                    href={`${window.location.origin}${window.location.pathname}#/${lang}/results/${comp.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'bg-white/5 text-[#A9B3AD] hover:bg-white/10 border border-white/10' : 'bg-[#EEF1EC] text-[#57605A] hover:bg-[#E9ECE7] border border-[#E2E6E0]'}`}
                  >
                    <BarChart2 size={12} />{t.publicViewResults}
                  </a>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {showCreate && <CreateModal theme={theme} lang={lang} onSave={onCreate} onClose={() => setShowCreate(false)} />}

      {pendingComp && (
        <PasswordModal
          competition={pendingComp}
          theme={theme}
          externalError={passwordError}
          onConfirm={handlePasswordConfirm}
          onCancel={() => { setPendingComp(null); setPasswordError(false) }}
        />
      )}

      {pendingDeleteComp && (
        <UndoToast
          key={pendingDeleteComp.id}
          message={`"${pendingDeleteComp.name}" deleted`}
          theme={theme}
          onUndo={() => setPendingDeleteComp(null)}
          onCommit={() => { onDelete(pendingDeleteComp.id); setPendingDeleteComp(null) }}
          onDismiss={() => setPendingDeleteComp(null)}
        />
      )}

      {qrComp && (
        <QRModal
          url={`${window.location.origin}${window.location.pathname}#/${lang}/join/${qrComp.inviteCode}`}
          competitionName={qrComp.name}
          theme={theme}
          lang={lang}
          onClose={() => setQrComp(null)}
        />
      )}
    </motion.div>
  )
}
