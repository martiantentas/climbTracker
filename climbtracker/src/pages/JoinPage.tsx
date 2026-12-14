import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { LogIn, CheckCircle2, MapPin, Calendar, Users, Lock, Tag } from 'lucide-react'
import type { Competition, Competitor } from '../types'
import type { Language } from '../translations'
import { translations } from '../translations'
import PasswordModal from '../components/PasswordModal'
import { fetchCompetitionByInviteCode } from '../lib/db'

interface JoinPageProps {
  competitions:     Competition[]
  currentUser:      Competitor
  theme:            'light' | 'dark'
  lang:             Language
  isRegistered:     (compId: string) => boolean
  onJoin:           (compId: string, password?: string, traitIds?: string[], gender?: string, externalComp?: Competition) => Promise<boolean | 'full' | 'error'>
  waitlistMap:      Record<string, Competitor[]>
  onJoinWaitlist:   (compId: string) => void
  onLeaveWaitlist:  (compId: string) => void
}

function formatDate(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

export default function JoinPage({
  competitions, currentUser, theme, lang, isRegistered, onJoin,
  waitlistMap, onJoinWaitlist, onLeaveWaitlist,
}: JoinPageProps) {
  const { code } = useParams<{ code: string }>()
  const navigate  = useNavigate()
  const t         = translations[lang]
  const dk        = theme === 'dark'

  // Competition found in local state (user already owns or is a member)
  const localComp = competitions.find(c => c.inviteCode === code?.toUpperCase())

  // Competition fetched from DB (user has never seen this competition before)
  const [fetchedComp,  setFetchedComp]  = useState<Competition | null>(null)
  const [fetchLoading, setFetchLoading] = useState(!localComp)
  const [fetchFailed,  setFetchFailed]  = useState(false)
  const [joining,      setJoining]      = useState(false)

  // If not in local state, look it up by invite code in the DB
  useEffect(() => {
    if (localComp || !code) { setFetchLoading(false); return }
    setFetchLoading(true)
    setFetchFailed(false)
    fetchCompetitionByInviteCode(code)
      .then(found => { setFetchedComp(found); setFetchLoading(false) })
      .catch(err => { console.error('[join] invite lookup:', err); setFetchFailed(true); setFetchLoading(false) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, localComp?.id])

  const comp          = localComp ?? fetchedComp
  const isExternal    = !localComp && !!fetchedComp   // came from DB, not local state
  const needsPassword = !!comp?.joinPassword || !!comp?.hasJoinPassword
  const hasTraits     = (comp?.traits?.length ?? 0) > 0
  const requireTraits = comp?.requireTraits ?? false

  const waitlist         = comp ? (waitlistMap[comp.id] ?? []) : []
  const waitlistPos      = waitlist.findIndex(c => c.id === currentUser.id) + 1  // 0 = not on list
  const isOnWaitlist     = waitlistPos > 0

  const [joined,            setJoined]            = useState(false)
  const [passwordError,     setPasswordError]     = useState(false)
  const [eventFull,         setEventFull]         = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [selectedTraitIds,  setSelectedTraitIds]  = useState<string[]>([])
  const [gender,            setGender]            = useState('')

  useEffect(() => {
    if (comp && isRegistered(comp.id)) navigate(`/${lang}`, { replace: true })
  }, [comp, isRegistered, navigate, lang])

  // ── Loading state while fetching from DB ─────────────────────────────────
  if (fetchLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-6 h-6 rounded-full border-2 border-brand-ink border-t-transparent animate-spin" />
      </div>
    )
  }

  // ── Lookup failed (network/server), not "unknown code" ───────────────────
  if (!comp && fetchFailed) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center max-w-sm mx-auto px-6">
          <p className="text-5xl mb-4">📶</p>
          <p className={`text-sm mb-6 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.joinErrorNetwork}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-brand text-on-brand rounded font-medium text-sm hover:bg-brand-hover transition-colors duration-[330ms]"
          >
            {t.appCrashedReload}
          </button>
        </div>
      </div>
    )
  }

  // ── Unknown code ─────────────────────────────────────────────────────────
  if (!comp) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center max-w-sm mx-auto px-6">
          <p className="text-5xl mb-4">🔍</p>
          <h2 className={`text-xl font-medium mb-2 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
            {t.joinNotFound}
          </h2>
          <p className={`text-sm mb-6 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
            {t.joinNotFoundDesc(code ?? '')}
          </p>
          <button
            onClick={() => navigate(`/${lang}/competitions`)}
            className="px-6 py-3 bg-brand text-on-brand rounded font-medium text-sm hover:bg-brand-hover transition-colors duration-[330ms]"
          >
            {t.joinBrowse}
          </button>
        </div>
      </div>
    )
  }

  function toggleTrait(id: string) {
    setSelectedTraitIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  async function attemptJoin(password?: string) {
    if (joining) return            // ignore double taps
    setJoining(true)
    setPasswordError(false)
    try {
      const result = await onJoin(comp!.id, password, selectedTraitIds, gender || undefined, isExternal ? comp! : undefined)
      if (result === true) {
        setJoined(true)
        setShowPasswordModal(false)
        setTimeout(() => navigate(`/${lang}`), 1200)
      } else if (result === 'full') {
        setEventFull(true)
        setShowPasswordModal(false)
      } else if (result === false) {
        setPasswordError(true)     // wrong password
      }
      // 'error': a toast already explained the problem; the user can retry.
    } finally {
      setJoining(false)
    }
  }

  function handleJoinClick() {
    if (needsPassword) {
      setShowPasswordModal(true)
    } else {
      attemptJoin()
    }
  }

  const canJoin = !requireTraits || !hasTraits || selectedTraitIds.length > 0

  // ── Success screen ────────────────────────────────────────────────────────
  if (joined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <CheckCircle2 size={56} className="text-brand-ink mx-auto mb-4" />
          <h2 className={`text-2xl font-medium mb-2 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.joinYoureIn}</h2>
          <p className={`text-sm ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.joinRedirecting}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className={`w-full max-w-md mx-auto rounded border ${dk ? 'bg-[#1D2320] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>

        {/* Header */}
        <div className={`px-8 pt-8 pb-6 border-b ${dk ? 'border-white/10' : 'border-[#E2E6E0]'}`}>
          <p className={`text-[10px] font-medium mb-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
            {t.joinInvitedTo}
          </p>
          <h1 className={`text-2xl font-medium mb-4 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
            {comp.name}
          </h1>

          <div className="flex flex-col gap-2">
            {comp.location && (
              <div className="flex items-center gap-2">
                <MapPin size={13} className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'} />
                <span className={`text-sm ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>{comp.location}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar size={13} className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'} />
              <span className={`text-sm ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>{formatDate(comp.startDate, lang)}</span>
            </div>
            {comp.description && (
              <p className={`text-sm mt-1 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{comp.description}</p>
            )}
          </div>

          {needsPassword && (
            <div className={`flex items-center gap-2 mt-4 px-3 py-2 rounded border ${dk ? 'bg-amber-400/5 border-amber-400/20' : 'bg-amber-50 border-amber-100'}`}>
              <Lock size={13} className="text-amber-400 flex-shrink-0" />
              <p className={`text-xs font-medium ${dk ? 'text-amber-300' : 'text-amber-700'}`}>
                {t.joinPasswordReq}
              </p>
            </div>
          )}
        </div>

        <div className="px-8 py-6 space-y-5">

          {/* Joining as */}
          <div className={`flex items-center gap-3 px-4 py-3 rounded border ${dk ? 'bg-white/[0.02] border-white/10' : 'bg-[#EEF1EC] border-[#E2E6E0]'}`}>
            <div className={`w-9 h-9 rounded flex items-center justify-center flex-shrink-0 ${dk ? 'bg-brand-ink/10' : 'bg-brand-ink/10'}`}>
              <Users size={15} className="text-brand-ink" />
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-medium truncate ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>
                {t.joinJoiningAs} {currentUser.displayName}
              </p>
              <p className={`text-[10px] ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{currentUser.email}</p>
            </div>
          </div>

          {/* Gender picker */}
          <div>
            <p className={`text-[10px] font-medium mb-2 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
              {t.joinGenderOpt}
            </p>
            <div className="flex flex-wrap gap-2">
              {[t.joinMale, t.joinFemale, t.joinOther].map(option => (
                <button
                  key={option}
                  onClick={() => setGender(gender === option ? '' : option)}
                  className={`
                    px-3 py-2 rounded text-xs font-medium border transition-colors duration-[330ms]
                    ${gender === option
                      ? 'bg-brand-ink/10 text-brand-ink border-brand-ink/30'
                      : dk
                        ? 'bg-white/5 text-[#8F9A93] border-white/10 hover:bg-white/10 hover:text-[#D3DAD5]'
                        : 'bg-[#EEF1EC] text-[#6B746E] border-[#E2E6E0] hover:bg-[#E9ECE7] hover:text-[#303833]'
                    }
                  `}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Trait picker */}
          {hasTraits && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Tag size={13} className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'} />
                <p className={`text-[10px] font-medium ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
                  {requireTraits ? t.joinTraitsReq : t.joinTraitsOpt}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(comp.traits ?? []).map(trait => {
                  const active = selectedTraitIds.includes(trait.id)
                  return (
                    <button
                      key={trait.id}
                      onClick={() => toggleTrait(trait.id)}
                      className={`
                        flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border transition-colors duration-[330ms]
                        ${active
                          ? 'bg-brand-ink/10 text-brand-ink border-brand-ink/30'
                          : dk
                            ? 'bg-white/5 text-[#8F9A93] border-white/10 hover:bg-white/10 hover:text-[#D3DAD5]'
                            : 'bg-[#EEF1EC] text-[#6B746E] border-[#E2E6E0] hover:bg-[#E9ECE7] hover:text-[#303833]'
                        }
                      `}
                    >
                      {active && <CheckCircle2 size={11} />}
                      {trait.name}
                    </button>
                  )
                })}
              </div>
              {requireTraits && selectedTraitIds.length === 0 && (
                <p className={`text-[10px] mt-2 ${dk ? 'text-amber-400/80' : 'text-amber-600'}`}>
                  {t.joinTraitsRequired}
                </p>
              )}
            </div>
          )}

          {/* Waitlist position — if already on waitlist */}
          {isOnWaitlist && (
            <div className={`px-4 py-3 rounded border flex items-center justify-between gap-3 ${dk ? 'bg-brand-ink/10 border-brand-ink/20' : 'bg-brand-ink/5 border-brand-ink/20'}`}>
              <div>
                <p className={`text-sm font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.waitlistPosition(waitlistPos)}</p>
                <p className={`text-xs mt-0.5 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.waitlistDesc}</p>
              </div>
              <button
                onClick={() => { onLeaveWaitlist(comp!.id); setEventFull(false) }}
                className={`flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded border transition-colors duration-[330ms] ${dk ? 'bg-white/5 border-white/10 text-[#8F9A93] hover:text-red-400 hover:border-red-400/30 hover:bg-red-400/10' : 'bg-white border-[#E2E6E0] text-[#6B746E] hover:text-red-500 hover:border-red-200 hover:bg-red-50'}`}
              >
                {t.waitlistLeave}
              </button>
            </div>
          )}

          {/* Event full — offer waitlist */}
          {eventFull && !isOnWaitlist && (
            <div className={`px-4 py-4 rounded border ${dk ? 'bg-white/[0.02] border-white/10' : 'bg-[#EEF1EC] border-[#E2E6E0]'}`}>
              <p className={`text-sm font-medium mb-1 ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{t.waitlistFull}</p>
              <p className={`text-xs mb-3 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{t.waitlistDesc}</p>
              <button
                onClick={() => onJoinWaitlist(comp!.id)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded text-sm font-medium bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms]"
              >
                {t.waitlistJoin}
              </button>
            </div>
          )}

          {/* Join button — hidden once on waitlist or full */}
          {!isOnWaitlist && !eventFull && (
            <button
              onClick={handleJoinClick}
              disabled={!canJoin || joining}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded font-medium text-sm bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <LogIn size={16} />
              {needsPassword ? t.joinJoinPassword : t.joinByCodeAction}
            </button>
          )}

          <button
            onClick={() => navigate(`/${lang}/competitions`)}
            className={`w-full py-2.5 rounded text-sm font-medium transition-colors duration-[330ms] ${dk ? 'text-[#8F9A93] hover:text-[#D3DAD5]' : 'text-[#6B746E] hover:text-[#303833]'}`}
          >
            {t.cancel}
          </button>
        </div>
      </div>

      {showPasswordModal && (
        <PasswordModal
          competition={comp}
          theme={theme}
          onConfirm={password => {
            setPasswordError(false)
            attemptJoin(password)
          }}
          onCancel={() => { setShowPasswordModal(false); setPasswordError(false) }}
          externalError={passwordError}
        />
      )}
    </div>
  )
}
