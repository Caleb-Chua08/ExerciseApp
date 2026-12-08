import { Coins } from 'lucide-react'
import RewardCard from '../components/RewardCard'
import { useProgress } from '../lib/progress'

const REWARDS = [
  { id: 'bow-tie', emoji: '🎀', name: 'Bow Tie', price: 30 },
  { id: 'party-hat', emoji: '🎩', name: 'Party Hat', price: 50 },
  { id: 'cozy-scarf', emoji: '🧣', name: 'Cozy Scarf', price: 80 },
  { id: 'gold-crown', emoji: '👑', name: 'Gold Crown', price: 150 },
] as const

const CARD_DELAYS = [
  '[animation-delay:120ms]',
  '[animation-delay:180ms]',
  '[animation-delay:240ms]',
  '[animation-delay:300ms]',
] as const

export default function Shop() {
  const { progress } = useProgress()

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
            className={`animate-rise-in ${CARD_DELAYS[i]}`}
          />
        ))}
      </div>
    </section>
  )
}
