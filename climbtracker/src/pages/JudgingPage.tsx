import { useState, useMemo, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Search, ChevronDown, Check, Zap, XCircle, ShieldCheck, Plus, Minus, Mountain } from 'lucide-react'

import type { Boulder, Competitor, Completion, Competition } from '../types'
import type { Language } from '../translations'
import { translations } from '../translations'
import { calcBoulderPoints } from '../utils/scoring'
import { trackEvent } from '../lib/analytics'

// ─── SCORE HELPER ─────────────────────────────────────────────────────────────
// Uses the shared scoring util — identical numbers to the leaderboard.

function calcCompetitorScore(
  competitorId:   string,
  competition:    Competition,
  boulders:       Boulder[],
  allCompletions: Completion[],
): number {
  const myCompletions = allCompletions.filter(c => c.competitorId === competitorId)
  const scores = myCompletions.map(mc => {
    const boulder = boulders.find(b => b.id === mc.boulderId)
    if (!boulder) return 0
    return calcBoulderPoints(mc, boulder, competition, allCompletions)
  })
  if (competition.topKBoulders && scores.length > competition.topKBoulders) {
    return scores.sort((a, b) => b - a).slice(0, competition.topKBoulders).reduce((a, b) => a + b, 0)
  }
  return scores.reduce((a, b) => a + b, 0)
}

// ─── RESULT STATES (brand guidelines, section 04) ─────────────────────────────
// Every state has its own shape and label, so nothing depends on colour alone.
// A top is always Moss; a zone is always Glacier.

type ResultState = 'flash' | 'top' | 'zone' | 'attempted' | 'none'

function stateOf(c: Completion | undefined): ResultState {
  if (!c) return 'none'
  if (c.topValidated) return c.attempts === 1 ? 'flash' : 'top'
  if (c.hasZone || (c.zonesReached ?? 0) > 0) return 'zone'
  if (c.attempts > 0) return 'attempted'
  return 'none'
}

function StateMark({ state, attempts, dk }: { state: ResultState; attempts: number; dk: boolean }) {
  const box = 'w-6 h-6 rounded-md text-[10px] shrink-0'
  switch (state) {
    case 'flash':
      return <span title="Flash" className={`${box} inline-flex items-center justify-center bg-moss-deep text-white`}><Zap size={12} fill="currentColor" /></span>
    case 'top':
      return <span title="Top" className={`${box} inline-flex items-center justify-center bg-moss-300 text-[#141816]`}><Check size={12} strokeWidth={3} /></span>
    case 'zone':
      return <span title="Zone" className={`${box} inline-flex items-center justify-center bg-glacier-300 text-[#141816] font-mono font-medium`}>Z</span>
    case 'attempted':
      return <span className={`${box} inline-flex items-center justify-center border-2 font-mono font-medium ${dk ? 'border-[#F1F4F0] text-[#F1F4F0]' : 'border-[#141816] text-[#141816]'}`}>{attempts}</span>
    default:
      return <span className={`${box} inline-block border-2 border-dashed ${dk ? 'border-[#303833]' : 'border-[#CDD4CB]'}`} />
  }
}

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface JudgingPageProps {
  competition:  Competition
  boulders:     Boulder[]
  competitors:  Competitor[]
  completions:  Completion[]
  theme:        'light' | 'dark'
  lang:         Language
  onLogScore:   (
    competitorId: string,
    boulderId:    string,
    attempts:     number,
    hasZone:      boolean,
    zoneAttempts: number,
    isTop:        boolean,
    judgeId:      string,
    zonesReached: number,
  ) => void | Promise<boolean>   // resolves true once the database confirmed
  currentUser:  Competitor
  showSuccess:  (msg: string) => void
}

// ─── BOULDER JUDGING PANEL ────────────────────────────────────────────────────

interface JudgingLabels {
  topped:            string
  zonesReached:      (n: number, m: number) => string
  zoneLabel:         string
  zoneAttempts:      string
  topAttempts:       string
  saveScore:         string
  clear:             string
  topLabel:          string
  requiredBoulders:  string
}

interface BoulderJudgingRowProps {
  boulder:    Boulder
  completion: Completion | undefined
  theme:      'light' | 'dark'
  isLocked:   boolean
  labels:     JudgingLabels
  onLog:      (attempts: number, hasZone: boolean, zoneAttempts: number, isTop: boolean, zonesReached: number) => void
  onClear:    () => void
}

const SPRING = { type: 'spring', stiffness: 420, damping: 26 } as const

function BoulderJudgingRow({
  boulder,
  completion,
  theme,
  isLocked,
  labels,
  onLog,
  onClear,
}: BoulderJudgingRowProps) {
  const [attempts,      setAttempts]      = useState(completion?.attempts      ?? 0)
  const [zonesReached,  setZonesReached]  = useState(completion?.zonesReached  ?? 0)
  const [zoneAttempts,  setZoneAttempts]  = useState(completion?.zoneAttempts  ?? 0)
  const [isTop,         setIsTop]         = useState(completion?.topValidated  ?? false)

  // When the stored completion changes (another judge, realtime echo of our
  // own save, a resync), refresh the inputs ONLY if the judge has not edited
  // them since the last sync. Otherwise their unsaved input would be wiped.
  const synced = useRef({ attempts, zonesReached, zoneAttempts, isTop })
  useEffect(() => {
    const next = {
      attempts:     completion?.attempts      ?? 0,
      zonesReached: completion?.zonesReached  ?? 0,
      zoneAttempts: completion?.zoneAttempts  ?? 0,
      isTop:        completion?.topValidated  ?? false,
    }
    const s = synced.current
    const untouched = attempts === s.attempts && zonesReached === s.zonesReached
      && zoneAttempts === s.zoneAttempts && isTop === s.isTop
    synced.current = next
    if (untouched) {
      setAttempts(next.attempts)
      setZonesReached(next.zonesReached)
      setZoneAttempts(next.zoneAttempts)
      setIsTop(next.isTop)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completion])

  const totalZones  = boulder.zoneCount ?? 0
  const hasZone     = zonesReached > 0
  const hasActivity = attempts > 0 || hasZone || isTop
  const dk = theme === 'dark'

  function handleSave() {
    if (isTop && attempts < 1) return  // prevent logging a top with 0 attempts
    onLog(attempts, hasZone, zoneAttempts, isTop, zonesReached)
  }

  const label = `font-mono text-[11px] uppercase tracking-wider ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`
  const stepBtn = (big: boolean) => `
    ${big ? 'w-14 h-14 rounded-xl' : 'w-10 h-10 rounded-lg'} flex items-center justify-center border transition-colors duration-200
    disabled:opacity-30 disabled:cursor-not-allowed
    ${dk ? 'bg-[#121614] border-[#303833] text-[#F1F4F0] hover:bg-[#303833]' : 'bg-white border-[#E2E6E0] text-[#141816] hover:bg-[#EEF1EC]'}
  `
  const resultCard = (on: boolean, kind: 'zone' | 'top') => `
    flex flex-col items-center justify-center gap-1 min-h-16 px-3 py-3 rounded-xl border-2 transition-colors duration-200
    ${isLocked ? 'opacity-40 cursor-not-allowed' : ''}
    ${on
      ? kind === 'top'
        ? 'bg-moss-300 border-moss-300 text-[#141816]'
        : 'bg-glacier-300 border-glacier-300 text-[#141816]'
      : dk
        ? 'bg-transparent border-[#303833] text-[#F1F4F0] hover:border-[#57605A]'
        : 'bg-white border-[#E2E6E0] text-[#141816] hover:border-[#B9C1B5]'
    }
  `

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${dk ? 'bg-[#121614] border-[#303833]' : 'bg-[#F6F7F4] border-[#E2E6E0]'}`}>

      {/* Boulder header */}
      <div className="flex items-center gap-3 mb-5">
        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: boulder.color }} />
        <span className={`font-display font-bold text-lg ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
          B{boulder.number}
        </span>
        {boulder.name && (
          <span className={`text-sm truncate ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>{boulder.name}</span>
        )}
      </div>

      {/* Attempts */}
      <p className={`${label} mb-2`}>{labels.topAttempts}</p>
      <div className="flex items-center justify-between gap-4 mb-5">
        <motion.button
          onClick={() => setAttempts(a => Math.max(0, a - 1))}
          disabled={isLocked || attempts === 0}
          whileTap={isLocked ? {} : { scale: 0.92 }} transition={SPRING}
          className={stepBtn(true)} aria-label="−1"
        >
          <Minus size={20} />
        </motion.button>
        <span className={`font-mono font-medium text-5xl tabular-nums ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
          {attempts}
        </span>
        <motion.button
          onClick={() => setAttempts(a => a + 1)}
          disabled={isLocked}
          whileTap={isLocked ? {} : { scale: 0.92 }} transition={SPRING}
          className={stepBtn(true)} aria-label="+1"
        >
          <Plus size={20} />
        </motion.button>
      </div>

      {/* Result: zones (Glacier) and top (Moss) */}
      {totalZones > 0 && <p className={`${label} mb-2`}>{labels.zonesReached(zonesReached, totalZones)}</p>}
      <div
        className="grid gap-2 mb-4"
        style={{ gridTemplateColumns: `repeat(${Math.min(totalZones + 1, 3)}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: totalZones }, (_, i) => {
          const zoneNum   = i + 1
          const isReached = zonesReached >= zoneNum
          return (
            <motion.button
              key={zoneNum}
              disabled={isLocked}
              onClick={() => {
                if (zonesReached === zoneNum) {
                  setZonesReached(zoneNum - 1)
                } else {
                  setZonesReached(zoneNum)
                  if (zoneAttempts === 0) setZoneAttempts(1)
                }
              }}
              whileTap={isLocked ? {} : { scale: 0.95 }} transition={SPRING}
              className={resultCard(isReached, 'zone')}
              aria-pressed={isReached}
            >
              <span className="text-sm font-semibold">{labels.zoneLabel}{totalZones > 1 ? ` ${zoneNum}` : ''}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider">{isReached ? 'Z ✓' : 'Z'}</span>
            </motion.button>
          )
        })}
        <motion.button
          onClick={() => setIsTop(t => !t)}
          disabled={isLocked}
          whileTap={isLocked ? {} : { scale: 0.95 }} transition={SPRING}
          className={resultCard(isTop, 'top')}
          aria-pressed={isTop}
        >
          <span className="text-sm font-semibold flex items-center gap-1.5">
            {isTop && (attempts === 1 ? <Zap size={14} fill="currentColor" /> : <Check size={14} strokeWidth={3} />)}
            {labels.topLabel}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider">{isTop && attempts === 1 ? 'Flash' : 'Top'}</span>
        </motion.button>
      </div>

      {/* Zone attempts */}
      {hasZone && (
        <div className="flex items-center justify-between gap-3 mb-5">
          <p className={label}>{labels.zoneAttempts}</p>
          <div className="flex items-center gap-3">
            <motion.button
              onClick={() => setZoneAttempts(z => Math.max(1, z - 1))}
              disabled={isLocked}
              whileTap={isLocked ? {} : { scale: 0.9 }} transition={SPRING}
              className={stepBtn(false)} aria-label="−1"
            >
              <Minus size={14} />
            </motion.button>
            <span className={`font-mono font-medium text-xl w-8 text-center tabular-nums ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
              {zoneAttempts}
            </span>
            <motion.button
              onClick={() => setZoneAttempts(z => z + 1)}
              disabled={isLocked}
              whileTap={isLocked ? {} : { scale: 0.9 }} transition={SPRING}
              className={stepBtn(false)} aria-label="+1"
            >
              <Plus size={14} />
            </motion.button>
          </div>
        </div>
      )}

      {/* Actions */}
      {!isLocked && (
        <motion.button
          onClick={handleSave}
          whileTap={{ scale: 0.98 }} transition={SPRING}
          className="w-full py-3.5 rounded-xl text-sm font-semibold bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-200"
        >
          {labels.saveScore}
        </motion.button>
      )}
      {hasActivity && !isLocked && (
        <button
          onClick={() => {
            setAttempts(0)
            setZonesReached(0)
            setZoneAttempts(0)
            setIsTop(false)
            onClear()
          }}
          className={`mt-2 w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors duration-200 ${
            dk ? 'text-[#A9B3AD] hover:text-red-400 hover:bg-red-400/10' : 'text-[#57605A] hover:text-red-600 hover:bg-red-50'
          }`}
        >
          <XCircle size={12} /> {labels.clear}
        </button>
      )}

      {completion && (
        <p className={`font-mono text-[10px] uppercase tracking-wider mt-3 text-center ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
          ✓ {completion.attempts} att · {completion.zonesReached ?? 0}/{totalZones} Z · {completion.topValidated ? 'Top' : '—'}
        </p>
      )}
    </div>
  )
}

// ─── COMPETITOR CARD ──────────────────────────────────────────────────────────

interface CompetitorCardProps {
  competitor:        Competitor
  competition:       Competition
  puntuableBoulders: Boulder[]
  allBoulders:       Boulder[]
  completions:       Completion[]
  allCompletions:    Completion[]
  theme:             'light' | 'dark'
  isLocked:          boolean
  judgeId:           string
  labels:            JudgingLabels
  onLogScore:        JudgingPageProps['onLogScore']
  onClear:           (competitorId: string, boulderId: string) => void
}

function CompetitorCard({
  competitor,
  competition,
  puntuableBoulders,
  allBoulders,
  completions,
  allCompletions,
  theme,
  isLocked,
  judgeId,
  labels,
  onLogScore,
  onClear,
}: CompetitorCardProps) {
  const [expanded, setExpanded] = useState(false)
  const dk = theme === 'dark'

  const myCompletions = completions.filter(c => c.competitorId === competitor.id)
  const toppedCount   = myCompletions.filter(c => c.topValidated).length
  const byBoulder     = (id: string) => myCompletions.find(c => c.boulderId === id)

  // Open on the first boulder without a top, so the judge lands where work is left
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const firstOpen = puntuableBoulders.find(b => !byBoulder(b.id)?.topValidated) ?? puntuableBoulders[0]
  const currentId = selectedId ?? firstOpen?.id ?? null

  const score = useMemo(() =>
    calcCompetitorScore(competitor.id, competition, allBoulders, allCompletions),
    [competitor.id, competition, allBoulders, allCompletions]
  )

  const bib = String(competitor.bibNumber ?? '').padStart(3, '0')

  return (
    <div className={`rounded-2xl border overflow-hidden transition-colors duration-[330ms] ${
      dk ? 'border-[#303833] bg-[#1D2320]' : 'border-[#E2E6E0] bg-white'
    }`}>

      <button
        onClick={() => setExpanded(e => !e)}
        aria-expanded={expanded}
        className={`w-full flex items-center gap-4 px-4 sm:px-5 py-4 text-left transition-colors duration-200 ${
          dk ? 'hover:bg-white/[0.03]' : 'hover:bg-[#F6F7F4]'
        }`}
      >
        {/* Bib: numbers first, readable from the mat */}
        <span className="w-12 h-12 rounded-xl bg-glacier-300 text-[#141816] font-mono font-medium text-sm flex items-center justify-center shrink-0">
          {bib}
        </span>

        <div className="flex-1 min-w-0">
          <p className={`text-base font-semibold truncate ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
            {competitor.displayName}
          </p>
          <p className={`font-mono text-[11px] uppercase tracking-wider mt-0.5 ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>
            {score} pts · {toppedCount}/{puntuableBoulders.length} top
          </p>
        </div>

        {/* Per-boulder state strip (desktop) */}
        <div className="hidden md:flex items-center gap-1 shrink-0">
          {puntuableBoulders.slice(0, 12).map(b => {
            const c = byBoulder(b.id)
            return <StateMark key={b.id} state={stateOf(c)} attempts={c?.attempts ?? 0} dk={dk} />
          })}
        </div>

        <ChevronDown
          size={18}
          className={`shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''} ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}
        />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ overflow: 'hidden' }}
          >
            <div className={`px-4 sm:px-5 pb-5 border-t ${dk ? 'border-[#303833]' : 'border-[#E2E6E0]'}`}>
              <p className={`font-mono text-[11px] uppercase tracking-wider pt-4 mb-2 ${dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'}`}>
                {labels.requiredBoulders}
              </p>

              {/* Boulder picker */}
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2 mb-4">
                {puntuableBoulders.map(b => {
                  const c = byBoulder(b.id)
                  const active = b.id === currentId
                  return (
                    <button
                      key={b.id}
                      onClick={() => setSelectedId(b.id)}
                      aria-pressed={active}
                      className={`flex items-center justify-between gap-1 h-12 px-2.5 rounded-xl border-2 transition-colors duration-200 ${
                        active
                          ? 'border-brand-ink bg-brand-ink/10'
                          : dk ? 'border-[#303833] hover:border-[#57605A]' : 'border-[#E2E6E0] hover:border-[#B9C1B5]'
                      }`}
                    >
                      <span className={`font-mono font-medium text-sm ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>B{b.number}</span>
                      <StateMark state={stateOf(c)} attempts={c?.attempts ?? 0} dk={dk} />
                    </button>
                  )
                })}
              </div>

              {/* One panel per boulder; hidden ones stay mounted so unsaved input survives switching */}
              {puntuableBoulders.map(boulder => (
                <div key={boulder.id} className={boulder.id === currentId ? '' : 'hidden'}>
                  <BoulderJudgingRow
                    boulder={boulder}
                    completion={byBoulder(boulder.id)}
                    theme={theme}
                    isLocked={isLocked}
                    labels={labels}
                    onLog={(attempts, hasZone, zoneAttempts, isTop, zonesReached) =>
                      onLogScore(competitor.id, boulder.id, attempts, hasZone, zoneAttempts, isTop, judgeId, zonesReached)
                    }
                    onClear={() => onClear(competitor.id, boulder.id)}
                  />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── JUDGING PAGE ─────────────────────────────────────────────────────────────

export default function JudgingPage({
  competition,
  boulders,
  competitors,
  completions,
  theme,
  lang,
  onLogScore,
  currentUser,
  showSuccess,
}: JudgingPageProps) {
  const t  = translations[lang]
  const dk = theme === 'dark'
  const [search, setSearch] = useState('')

  const judgingLabels: JudgingLabels = {
    topped:           t.topped,
    zonesReached:     t.judgingZonesReached,
    zoneLabel:        t.judgingZoneLabel,
    zoneAttempts:     t.judgingZoneAttempts,
    topAttempts:      t.judgingTopAttempts,
    saveScore:        t.judgingSaveScore,
    clear:            t.clearFilters,
    topLabel:         t.judgingTopLabel,
    requiredBoulders: t.judgingRequiredBoulders,
  }

  const puntuableBoulders = useMemo(() =>
    boulders.filter(b => b.isPuntuable && b.status === 'active'),
    [boulders]
  )

  const actualCompetitors = useMemo(() =>
    competitors.filter(c => c.id !== competition.ownerId && c.role !== 'judge' && c.role !== 'organizer'),
    [competitors, competition.ownerId]
  )

  const visible = useMemo(() => {
    if (!search.trim()) return actualCompetitors
    const q = search.toLowerCase()
    return actualCompetitors.filter(c =>
      c.displayName.toLowerCase().includes(q) ||
      String(c.bibNumber).includes(q)
    )
  }, [actualCompetitors, search])

  const toppedCount = actualCompetitors.reduce((sum, c) =>
    sum + completions.filter(x => x.competitorId === c.id && x.topValidated).length, 0
  )
  const zoneCount = actualCompetitors.reduce((sum, c) =>
    sum + completions.filter(x => x.competitorId === c.id && x.hasZone && !x.topValidated).length, 0
  )
  const pendingCount = (actualCompetitors.length * puntuableBoulders.length) - toppedCount - zoneCount

  // "Saved" is only shown once the database has confirmed the write. If it
  // fails, App shows an error toast naming the competitor and boulder.
  async function handleClear(competitorId: string, boulderId: string) {
    const ok = await onLogScore(competitorId, boulderId, 0, false, 0, false, currentUser.id, 0)
    if (ok !== false) showSuccess(t.judgingScoreCleared)
  }

  async function handleLog(...args: Parameters<typeof onLogScore>) {
    trackEvent('boulder_scored', { topped: args[5], has_zone: args[3] })
    const ok = await onLogScore(...args)
    if (ok !== false) showSuccess(t.judgingScoreSaved)
    return ok !== false
  }

  const card  = dk ? 'bg-[#1D2320] border-[#303833]' : 'bg-white border-[#E2E6E0]'
  const muted = dk ? 'text-[#A9B3AD]' : 'text-[#57605A]'

  return (
    <div className="w-full">

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
      >

      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h1 className={`font-display font-extrabold text-3xl sm:text-4xl tracking-tight ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
            {t.judging}
          </h1>
          <p className={`text-sm mt-1 ${muted}`}>
            {competition.name} · {t.judgingBoulderCount(puntuableBoulders.length)}
          </p>
        </div>
        <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border ${card} ${muted}`}>
          <ShieldCheck size={14} className="text-brand-ink shrink-0" />
          {competition.scoringMethod === 'self_scoring'
            ? t.judgingSelfScoringMode
            : competition.scoringMethod === 'self_with_approval'
              ? t.judgingApprovalMode
              : t.judgingHybridMode
          }
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: t.topped,          value: toppedCount,               mark: 'top'  as ResultState },
          { label: t.judgingZoneOnly, value: zoneCount,                 mark: 'zone' as ResultState },
          { label: t.judgingPending,  value: Math.max(0, pendingCount), mark: 'none' as ResultState },
        ].map(s => (
          <div key={s.label} className={`rounded-2xl border p-4 ${card}`}>
            <div className="flex items-start justify-between gap-2">
              <p className={`font-mono text-[10px] sm:text-[11px] uppercase tracking-wider leading-tight break-words min-w-0 ${muted}`}>{s.label}</p>
              <span className="hidden sm:block"><StateMark state={s.mark} attempts={0} dk={dk} /></span>
            </div>
            <p className={`font-mono font-medium text-3xl mt-2 tabular-nums ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {puntuableBoulders.length === 0 ? (
        <div className={`text-center py-20 ${muted}`}>
          <Mountain size={40} className="mx-auto mb-4 opacity-40" />
          <p className="font-medium text-sm mb-2">{t.judgingNoRequired}</p>
          <p className="text-xs">{t.judgingNoRequiredDesc}</p>
        </div>
      ) : (
        <>
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border mb-4 ${card}`}>
            <Search size={16} className={muted} />
            <input
              type="text"
              placeholder={t.judgingSearchPlaceholder}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={`flex-1 bg-transparent outline-none text-sm ${dk ? 'placeholder:text-[#8F9A93] text-[#F1F4F0]' : 'placeholder:text-[#6B746E] text-[#141816]'}`}
            />
            {search && (
              <button onClick={() => setSearch('')} className={`text-xs font-medium ${muted} ${dk ? 'hover:text-[#F1F4F0]' : 'hover:text-[#141816]'}`}>
                {t.clearFilters}
              </button>
            )}
          </div>

          <div className="space-y-3">
            {visible.map((competitor, index) => (
              <motion.div
                key={competitor.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: Math.min(index, 12) * 0.045 }}
              >
                <CompetitorCard
                  competitor={competitor}
                  competition={competition}
                  puntuableBoulders={puntuableBoulders}
                  allBoulders={boulders}
                  completions={completions}
                  allCompletions={completions}
                  theme={theme}
                  isLocked={competition.isLocked}
                  judgeId={currentUser.id}
                  labels={judgingLabels}
                  onLogScore={handleLog}
                  onClear={handleClear}
                />
              </motion.div>
            ))}
          </div>

          <div className={`flex items-start gap-3 mt-6 p-4 rounded-xl border ${card}`}>
            <ShieldCheck size={14} className={`shrink-0 mt-0.5 ${muted}`} />
            <p className={`text-xs leading-relaxed ${muted}`}>
              {t.judgingHelpText}
            </p>
          </div>
        </>
      )}

      </motion.div>
    </div>
  )
}
