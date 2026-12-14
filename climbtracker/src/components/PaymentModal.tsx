import { useState } from 'react'
import { X, Check, Lock, Zap, ArrowLeft, Sparkles, Palette } from 'lucide-react'
// Check is used in the plan feature lists below
import type { Competition } from '../types'
import { authedFetchInit } from '../lib/supabase'
import { trackEvent, track } from '../lib/analytics'

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface PaymentModalProps {
  competition:     Competition
  competitorCount: number
  onClose:         () => void
  onSuccess:       (comp: Competition) => void
  theme:           'light' | 'dark'
}

type Tier = 'standard' | 'premium'

// ─── PRICING ─────────────────────────────────────────────────────────────────

const TIERS = {
  standard: {
    label:       'Standard',
    basePrice:   129,
    baseUsers:   300,
    overageRate: 0.12,
    features: [
      'Up to 300 participants',
      'Live leaderboard',
      'Analytics & exports',
      'Judge management',
      'Extra capacity bundles',
    ],
  },
  premium: {
    label:       'Premium',
    basePrice:   209,
    baseUsers:   500,
    overageRate: 0.10,
    features: [
      'Up to 500 participants',
      'White-label branding',
      'Custom logo & color scheme',
      'Live leaderboard',
      'Analytics & exports',
      'Judge management',
      'Extra capacity bundles',
    ],
  },
} as const

function calcTotal(count: number, tier: Tier): number {
  const { basePrice, baseUsers, overageRate } = TIERS[tier]
  const overage = Math.max(0, count - baseUsers)
  return basePrice + overage * overageRate
}

// ─── PAYMENT MODAL ────────────────────────────────────────────────────────────

export default function PaymentModal({
  competition,
  competitorCount,
  onClose,
  onSuccess: _onSuccess,  // kept in props for API compat; result now comes via Stripe webhook
}: PaymentModalProps) {
  const [step,           setStep]           = useState<'plan' | 'confirm' | 'payment'>('plan')
  const [tier,           setTier]           = useState<Tier>('standard')
  const [confirmedCount, setConfirmedCount] = useState(Math.max(competitorCount, 1))
  const [loading,        setLoading]        = useState(false)
  const [stripeError,    setStripeError]    = useState('')

  async function handleStripeRedirect() {
    setLoading(true)
    setStripeError('')
    try {
      const res = await fetch('/api/create-checkout-session', await authedFetchInit({
        method: 'POST',
        body: JSON.stringify({
          type:             'base_plan',
          competitionId:    competition.id,
          competitionName:  competition.name,
          tier,
          participantCount: confirmedCount,
        }),
      }))
      const data = await res.json() as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        setStripeError(data.error ?? 'Could not create checkout session.')
        setLoading(false)
        return
      }
      trackEvent('begin_checkout', { currency: 'EUR', tier, participant_count: confirmedCount })
      track('Checkout Started', { 'competition id': competition.id, tier, 'participant count': confirmedCount, currency: 'EUR' })
      window.location.href = data.url
    } catch {
      setStripeError('Network error. Please try again.')
      setLoading(false)
    }
  }

  const total      = calcTotal(confirmedCount, tier)
  const tierConfig = TIERS[tier]
  const overage    = Math.max(0, confirmedCount - tierConfig.baseUsers)

  const btnBack = `
    flex items-center gap-1.5 py-3.5 px-4 rounded text-sm font-medium border transition-colors duration-[330ms]
    bg-transparent border-white/10 text-[#57605A] hover:text-[#C3CBC5] hover:border-white/20
  `

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#121614] border border-white/[0.08] rounded w-full max-w-[520px] max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="px-8 pt-7 pb-6 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Zap size={15} className="text-brand-ink" />
              <span className="text-[11px] font-medium text-brand-ink">Go Live</span>
            </div>
            <h2 className="text-xl font-medium text-[#F1F4F0]">Publish Competition</h2>
            <p className="text-sm text-[#57605A] mt-1">
              <span className="font-medium text-[#78827C]">{competition.name}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-[#57605A] hover:text-[#C3CBC5] transition-colors duration-[330ms] p-2"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-8">

          {/* STEP: Plan selection */}
          {step === 'plan' && (
            <>
              <p className="text-sm text-[#57605A] mb-5 leading-relaxed">
                Choose the plan that fits your event. Both include a one-time payment per competition.
              </p>

              <div className="flex flex-col gap-3 mb-6">
                {/* Standard */}
                <button
                  onClick={() => setTier('standard')}
                  className={`text-left px-5 py-4 rounded border transition-colors duration-[330ms] ${
                    tier === 'standard'
                      ? 'bg-brand-ink/[0.06] border-brand-ink/50'
                      : 'bg-white/[0.02] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center mt-0.5 ${tier === 'standard' ? 'border-brand-ink' : 'border-white/20'}`}>
                      {tier === 'standard' && <div className="w-2.5 h-2.5 rounded-full bg-brand" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-baseline justify-between mb-1.5">
                        <span className="text-sm font-medium text-[#F1F4F0]">Standard</span>
                        <div className="text-right">
                          <span className="text-lg font-medium text-[#F1F4F0] font-mono">from €129</span>
                          <span className="text-xs text-[#57605A] ml-1">/event</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#57605A] mb-2">300 participants included · €0.12/extra</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {TIERS.standard.features.map(f => (
                          <span key={f} className="text-[11px] text-[#57605A] flex items-center gap-1">
                            <Check size={10} className="text-brand-ink" strokeWidth={3} />{f}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Premium */}
                <button
                  onClick={() => setTier('premium')}
                  className={`text-left px-5 py-4 rounded border transition-colors duration-[330ms] ${
                    tier === 'premium'
                      ? 'bg-brand-ink/[0.06] border-brand-ink/50'
                      : 'bg-white/[0.02] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center mt-0.5 ${tier === 'premium' ? 'border-brand-ink' : 'border-white/20'}`}>
                      {tier === 'premium' && <div className="w-2.5 h-2.5 rounded-full bg-brand" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-baseline justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#F1F4F0]">Premium</span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-brand-ink/20 text-brand-ink flex items-center gap-1">
                            <Sparkles size={9} /> White-label
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-medium text-[#F1F4F0] font-mono">from €209</span>
                          <span className="text-xs text-[#57605A] ml-1">/event</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#57605A] mb-2">500 participants included · €0.10/extra</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {TIERS.premium.features.map(f => (
                          <span key={f} className={`text-[11px] flex items-center gap-1 ${f.includes('White') || f.includes('Custom') ? 'text-brand-ink' : 'text-[#57605A]'}`}>
                            <Check size={10} className="text-brand-ink" strokeWidth={3} />{f}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              <div className="flex gap-2.5">
                <button onClick={onClose} className={btnBack}>
                  <ArrowLeft size={14} /> Back
                </button>
                <button
                  onClick={() => setStep('confirm')}
                  className="flex-[2] py-3.5 rounded text-sm font-medium bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms]"
                >
                  Continue with {tierConfig.label}
                </button>
              </div>
            </>
          )}

          {/* STEP: Confirm participant count */}
          {step === 'confirm' && (
            <>
              <p className="text-sm text-[#57605A] mb-5 leading-relaxed">
                Set the maximum number of participants. You can always purchase extra capacity later.
              </p>

              {/* Editable participant count */}
              <div className="mb-6">
                <label className="block text-xs font-medium text-[#57605A] mb-2">Number of participants</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    value={confirmedCount}
                    onChange={e => setConfirmedCount(Math.max(1, Number(e.target.value) || 1))}
                    className="flex-1 px-4 py-3 rounded border outline-none text-lg bg-white/5 border-white/10 text-[#F1F4F0] focus:border-brand-ink/50 transition-colors duration-[330ms] font-mono"
                  />
                  {competitorCount > 0 && confirmedCount !== competitorCount && (
                    <button
                      onClick={() => setConfirmedCount(competitorCount)}
                      className="px-3 py-3 rounded border border-white/10 text-xs text-[#57605A] hover:text-[#C3CBC5] hover:border-white/20 transition-colors duration-[330ms] flex-shrink-0"
                    >
                      Reset ({competitorCount})
                    </button>
                  )}
                </div>
                {competitorCount > 0 && (
                  <p className="text-[11px] text-[#57605A] mt-1.5">
                    {competitorCount} participant{competitorCount !== 1 ? 's' : ''} currently registered
                  </p>
                )}
              </div>

              {/* Pricing summary */}
              <div className={`px-5 py-4 rounded border mb-6 transition-colors duration-[330ms] ${overage > 0 ? 'bg-amber-400/[0.03] border-amber-400/20' : 'bg-white/[0.02] border-white/[0.07]'}`}>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-sm font-medium text-[#F1F4F0]">{tierConfig.label}</span>
                  <span className="text-2xl font-medium text-[#F1F4F0] font-mono">€{total.toFixed(2)}</span>
                </div>
                <div className="text-[11px] text-[#57605A] space-y-0.5">
                  <p>€{tierConfig.basePrice} base · first {tierConfig.baseUsers} participants included</p>
                  {overage > 0
                    ? <p className="text-amber-400">+€{(overage * tierConfig.overageRate).toFixed(2)} overage · {overage} × €{tierConfig.overageRate.toFixed(2)}/participant</p>
                    : <p className="text-brand-ink">{tierConfig.baseUsers - confirmedCount} slots still available at no extra charge</p>
                  }
                </div>
              </div>

              <div className="flex gap-2.5">
                <button onClick={() => setStep('plan')} className={btnBack}>
                  <ArrowLeft size={14} /> Back
                </button>
                <button
                  onClick={() => setStep('payment')}
                  className="flex-[2] py-3.5 rounded text-sm font-medium bg-brand text-on-brand hover:bg-brand-hover transition-colors duration-[330ms]"
                >
                  Continue — €{total.toFixed(2)}
                </button>
              </div>
            </>
          )}

          {/* STEP: Payment — redirects to Stripe Checkout */}
          {step === 'payment' && (
            <>
              {/* Order summary */}
              <div className="px-4 py-3 rounded border bg-brand-ink/[0.06] border-brand-ink/15 mb-6 flex justify-between items-center">
                <div>
                  <span className="text-xs text-[#57605A] block mb-0.5">{tierConfig.label} · {confirmedCount} participants</span>
                  {overage > 0 && (
                    <span className="text-[10px] text-amber-400">incl. {overage} × €{tierConfig.overageRate.toFixed(2)} overage</span>
                  )}
                  {tier === 'premium' && (
                    <span className="text-[10px] text-brand-ink flex items-center gap-1 mt-0.5">
                      <Palette size={9} /> White-label branding included
                    </span>
                  )}
                </div>
                <span className="text-lg font-medium text-brand-ink font-mono">€{total.toFixed(2)}</span>
              </div>

              {stripeError && (
                <p className="text-xs text-red-400 mb-4">{stripeError}</p>
              )}

              <div className="flex items-center gap-2 mb-5 text-xs text-[#303833]">
                <Lock size={11} /> You'll be redirected to Stripe's secure checkout. Card data is never stored by Ascendr.
              </div>

              <div className="flex gap-2.5">
                <button onClick={() => setStep('confirm')} className={btnBack}>
                  <ArrowLeft size={14} /> Back
                </button>
                <button
                  onClick={handleStripeRedirect}
                  disabled={loading}
                  className={`
                    flex-[2] py-3.5 rounded text-sm font-medium transition-colors duration-[330ms]
                    ${loading
                      ? 'bg-brand-ink/30 text-[#57605A] cursor-not-allowed'
                      : 'bg-brand text-on-brand hover:bg-brand-hover cursor-pointer'
                    }
                  `}
                >
                  {loading ? 'Redirecting to Stripe…' : `Pay €${total.toFixed(2)} & Go Live`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
