import { useEffect, useState } from 'react'
import { Check, Coins, Download, RotateCcw } from 'lucide-react'
import Button from '../components/Button'
import RewardCard from '../components/RewardCard'
import { useProgress } from '../lib/progress'
import { downloadProgressSnapshot } from '../lib/snapshot'
import { isSyncConfigured } from '../lib/sync'

// Coin economy: 1 coin per rep (and per hold-second), so a completed session
// banks roughly 200–300 coins. Prices ladder from daily affection coupons to
// big-ticket dates and cash — tweak freely, nothing else depends on them.
const REWARDS = [
  { id: 'hug-claim', emoji: '🤗', name: 'Hug claim', price: 15 },
  { id: 'kiss-claim', emoji: '💋', name: 'Kiss claim', price: 25 },
  { id: 'cuddle-session', emoji: '🫂', name: 'Cuddle session', price: 40 },
  { id: 'bubble-tea', emoji: '🧋', name: 'Bubble tea run', price: 50 },
  { id: 'matcha-drink', emoji: '🍵', name: 'Matcha drink', price: 60 },
  { id: 'shoulder-massage', emoji: '💆‍♀️', name: 'Shoulder massage', price: 90 },
  { id: 'dessert-date', emoji: '🍰', name: 'Dessert date', price: 130 },
  { id: 'dinner-on-me', emoji: '🍽️', name: 'Dinner — anywhere', price: 400 },
  { id: 'rm-100', emoji: '💵', name: 'RM 100 cash', price: 1000 },
] as const

// Staggered entrance delays; cycled with modulo for cards past the list length.
const CARD_DELAYS = [
  '[animation-delay:120ms]',
  '[animation-delay:180ms]',
  '[animation-delay:240ms]',
  '[animation-delay:300ms]',
  '[animation-delay:360ms]',
  '[animation-delay:420ms]',
] as const

export default function Shop() {
  const { progress, resetProgress } = useProgress()
  const [confirmingReset, setConfirmingReset] = useState(false)

  // The confirm step is transient — it reverts if not completed quickly.
  useEffect(() => {
    if (!confirmingReset) return
    const timer = window.setTimeout(() => setConfirmingReset(false), 5000)
    return () => window.clearTimeout(timer)
  }, [confirmingReset])

  const handleExport = () => downloadProgressSnapshot(progress)

  const handleReset = () => {
    resetProgress()
    setConfirmingReset(false)
  }

  return (
    <section className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="animate-rise-in">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Reward shop</h1>
          <p className="mt-2 text-ink-soft">Redeem your coins for real-world treats.</p>
        </div>
        <div className="animate-rise-in flex w-fit items-center gap-2 rounded-full border border-line bg-surface py-2 pl-3.5 pr-4 shadow-card [animation-delay:80ms]">
          <Coins className="h-4 w-4 text-amber-500" aria-hidden />
          <span className="text-sm font-semibold tabular-nums text-ink">{progress.coins}</span>
          <span className="text-sm text-ink-soft">coins</span>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REWARDS.map((reward, i) => (
          <RewardCard
            key={reward.id}
            emoji={reward.emoji}
            name={reward.name}
            price={reward.price}
            className={`animate-rise-in ${CARD_DELAYS[i % CARD_DELAYS.length]}`}
          />
        ))}
      </div>

      <div className="mt-12 flex flex-col items-center gap-2 border-t border-line pt-6">
        <Button variant="secondary" size="sm" onClick={handleExport}>
          <Download className="h-4 w-4" aria-hidden />
          Save progress file
        </Button>
        <p className="text-xs text-ink-faint">
          {isSyncConfigured()
            ? 'Automatic sync is on — this file is an offline backup.'
            : 'Downloads coins, streaks and workout history as JSON — send it to your coach.'}
        </p>
        {confirmingReset ? (
          <Button variant="secondary" size="sm" onClick={handleReset}>
            <Check className="h-4 w-4" aria-hidden />
            Tap again to erase everything
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirmingReset(true)}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            Reset progress
          </Button>
        )}
        <p className="text-xs text-ink-faint">
          Clears coins, streaks and workout history. This cannot be undone.
        </p>
      </div>
    </section>
  )
}
