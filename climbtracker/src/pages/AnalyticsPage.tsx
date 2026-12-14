import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import { BarChart2, Users, TrendingUp, X } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

import type { Competition, Boulder, Competitor, Completion } from '../types'
import type { Language } from '../translations'
import { translations } from '../translations'

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface AnalyticsPageProps {
  competition:  Competition
  boulders:     Boulder[]
  competitors:  Competitor[]
  completions:  Completion[]
  theme:        'light' | 'dark'
  lang:         Language
}

// ─── STAT CARD ────────────────────────────────────────────────────────────────

function StatCard({
  label, value, sub, accent, theme,
}: {
  label:  string
  value:  string | number
  sub?:   string
  accent: string
  theme:  'light' | 'dark'
}) {
  const dk = theme === 'dark'
  return (
    <div className={`rounded border p-4 ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>
      <p className={`text-[10px] font-medium mb-1 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{label}</p>
      <p className={`text-3xl font-medium leading-none ${accent}`}>{value}</p>
      {sub && <p className={`text-xs mt-1 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{sub}</p>}
    </div>
  )
}

// ─── ANALYTICS PAGE ───────────────────────────────────────────────────────────

export default function AnalyticsPage({
  competition,
  boulders,
  competitors,
  completions,
  theme,
  lang,
}: AnalyticsPageProps) {
  const t  = translations[lang]
  const dk = theme === 'dark'

  // ── Derive category options from competition (categories or traits) ─────────
  const categoryOptions = useMemo(() => {
    const comp = competition as any
    const cats: { id: string; name: string }[] =
      comp.traits?.length    ? comp.traits :
      comp.categories?.length ? comp.categories : []
    return cats
  }, [competition])

  const [categoryFilters, setCategoryFilters] = useState<string[]>([])

  const toggleCategory = (name: string) =>
    setCategoryFilters(prev => prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name])

  // ── Filter competitors ──────────────────────────────────────────────────────
  const actualCompetitors = useMemo(() =>
    competitors.filter(c => c.role !== 'organizer' && c.id !== competition.ownerId),
    [competitors, competition.ownerId]
  )

  const filteredCompetitors = useMemo(() => {
    if (categoryFilters.length === 0) return actualCompetitors
    const comp   = competition as any
    const old    = (comp.categories ?? []) as { id: string; name: string }[]
    const neu    = (comp.traits     ?? []) as { id: string; name: string }[]
    const allById = new Map([
      ...old.map(c => [c.id, c.name] as [string, string]),
      ...neu.map(c => [c.id, c.name] as [string, string]),
    ])
    const oldIndexMap = new Map(old.map((c, i) => [c.id, i]))

    function idToName(id: string): string | undefined {
      if (allById.has(id)) return allById.get(id)
      const idx = oldIndexMap.get(id)
      if (idx !== undefined && neu[idx]) return neu[idx].name
      return old.find(c => c.id === id)?.name
    }

    // Pass if competitor matches ANY of the selected categories (OR logic)
    return actualCompetitors.filter(c => {
      const cv = c as any
      if (Array.isArray(cv.traitIds) && cv.traitIds.length > 0) {
        return cv.traitIds.some((id: string) => categoryFilters.includes(idToName(id) ?? ''))
      }
      if (cv.categoryId) {
        return categoryFilters.includes(idToName(cv.categoryId) ?? '')
      }
      return false
    })
  }, [actualCompetitors, categoryFilters, competition])

  // ── Boulder completion rates ─────────────────────────────────────────────────
  const activeBoulders = boulders.filter(b => b.status === 'active')

  const boulderStats = useMemo(() =>
    activeBoulders.map(b => {
      const relevantCompletions = completions.filter(c =>
        c.boulderId === b.id &&
        filteredCompetitors.some(fc => fc.id === c.competitorId)
      )
      const tops    = relevantCompletions.filter(c => c.topValidated).length
      const zones   = relevantCompletions.filter(c => (c.zonesReached ?? 0) > 0 && !c.topValidated).length
      const flashes = relevantCompletions.filter(c => c.topValidated && c.attempts === 1).length
      const total   = filteredCompetitors.length
      return {
        name:       `#${b.number}`,
        tops,
        zones,
        flashes,
        rate:       total > 0 ? Math.round((tops / total) * 100) : 0,
        color:      b.color,
      }
    }).sort((a, b) => b.tops - a.tops),
    [activeBoulders, completions, filteredCompetitors]
  )

  // ── Overall stats ───────────────────────────────────────────────────────────
  const totalTops    = completions.filter(c => c.topValidated && filteredCompetitors.some(f => f.id === c.competitorId)).length
  const totalFlashes = completions.filter(c => c.topValidated && c.attempts === 1 && filteredCompetitors.some(f => f.id === c.competitorId)).length
  const avgTopsPerCompetitor = filteredCompetitors.length > 0
    ? (totalTops / filteredCompetitors.length).toFixed(1)
    : '0'

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
    >

      {/* ── Header ── */}
      <div className="mb-6">
        <h1 className={`text-2xl font-medium ${dk ? 'text-[#F1F4F0]' : 'text-[#141816]'}`}>
          {t.analytics}
        </h1>
        <p className={`text-sm mt-1 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
          {competition.name} · {t.analyticsLiveStats}
        </p>
      </div>

      {/* ── Filters ── */}
      {categoryOptions.length > 0 && (
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[10px] font-medium w-16 flex-shrink-0 ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
              {t.category}
            </span>
            {categoryOptions.map(c => {
              const active = categoryFilters.includes(c.name)
              return (
                <button
                  key={c.id}
                  onClick={() => toggleCategory(c.name)}
                  className={`
                    px-3 py-1.5 rounded text-xs font-medium border transition-colors duration-[330ms]
                    ${active
                      ? 'bg-brand-ink/10 border-brand-ink/30 text-brand-ink'
                      : dk
                        ? 'bg-white/5 border-white/10 text-[#8F9A93] hover:text-[#D3DAD5] hover:bg-white/10'
                        : 'bg-white border-[#E2E6E0] text-[#6B746E] hover:text-[#303833]'
                    }
                  `}
                >
                  {c.name}
                </button>
              )
            })}
          </div>
          {categoryFilters.length > 0 && (
            <div className="flex items-center gap-3">
              <span className={`text-xs ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>
                {t.analyticsOfCompetitors(filteredCompetitors.length, actualCompetitors.length)}
              </span>
              <button
                onClick={() => setCategoryFilters([])}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors duration-[330ms] ${dk ? 'text-red-400 bg-red-400/10 hover:bg-red-400/20' : 'text-red-500 bg-red-50 hover:bg-red-100'}`}
              >
                <X size={10} /> {t.clearFilters}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Stat grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          { label: t.analyticsCompetitors, value: filteredCompetitors.length, accent: 'text-brand-ink' },
          { label: t.analyticsTotalTops,   value: totalTops,                  accent: 'text-brand-ink' },
          { label: t.flashes,              value: totalFlashes,               accent: 'text-amber-400' },
          { label: t.analyticsAvgTops,     value: avgTopsPerCompetitor,       accent: 'text-brand-ink', sub: t.analyticsPerClimber },
        ].map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: index * 0.045 }}
          >
            <StatCard label={card.label} value={card.value} accent={card.accent} theme={theme} sub={card.sub} />
          </motion.div>
        ))}
      </div>

      {/* ── Completion rates chart ── */}
      {boulderStats.length > 0 && (
        <div className={`rounded border p-5 mb-6 ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp size={14} className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'} />
            <h2 className={`text-sm font-medium ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>{t.analyticsCompletionRates}</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={boulderStats} barSize={20}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fontWeight: 500, fill: dk ? '#8F9A93' : '#6B746E' }}
                axisLine={false} tickLine={false}
              />
              <YAxis
                tickFormatter={v => `${v}%`}
                tick={{ fontSize: 10, fill: dk ? '#8F9A93' : '#6B746E' }}
                axisLine={false} tickLine={false} width={32}
              />
              <Tooltip
                contentStyle={{
                  background: dk ? '#121614' : '#fff',
                  border: dk ? '1px solid rgba(255,255,255,0.1)' : '1px solid #EEEEEE',
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 500,
                }}
                formatter={(v) => [`${v ?? 0}%`, t.analyticsCompletion]}
                cursor={{ fill: dk ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }}
              />
              <Bar dataKey="rate" radius={[2, 2, 0, 0]}>
                {boulderStats.map((entry, i) => (
                  <Cell key={i} fill={entry.color || '#B6E3A3'} opacity={0.85} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Boulder breakdown table ── */}
      <div className={`rounded border overflow-hidden ${dk ? 'bg-white/[0.03] border-white/10' : 'bg-white border-[#E2E6E0]'}`}>
        <div className={`px-5 py-4 border-b flex items-center gap-2 ${dk ? 'border-white/10' : 'border-[#E2E6E0]'}`}>
          <BarChart2 size={14} className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'} />
          <h2 className={`text-sm font-medium ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>{t.analyticsBoulderBreakdown}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}>
                {[t.analyticsBoulder, t.tops, t.zones, t.flashes, t.analyticsRate].map(h => (
                  <th key={h} className="text-[10px] font-medium px-5 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {boulderStats.map((b, i) => (
                <motion.tr
                  key={b.name}
                  className={`border-t transition-colors duration-[330ms] ${dk ? 'border-white/5 hover:bg-white/[0.02]' : 'border-[#E2E6E0] hover:bg-[#EEF1EC]'}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.8, delay: i * 0.045 }}
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: boulderStats[i].color || '#B6E3A3' }} />
                      <span className={`font-medium ${dk ? 'text-[#D3DAD5]' : 'text-[#303833]'}`}>{b.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium text-brand-ink">{b.tops}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`font-medium text-zone-ink`}>{b.zones}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium text-amber-400">{b.flashes}</span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className={`h-1.5 w-16 rounded-full overflow-hidden ${dk ? 'bg-white/10' : 'bg-[#E9ECE7]'}`}>
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${b.rate}%` }}
                        />
                      </div>
                      <span className={`text-xs font-medium ${dk ? 'text-[#8F9A93]' : 'text-[#6B746E]'}`}>{b.rate}%</span>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </motion.div>
  )
}
