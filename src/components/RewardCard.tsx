import { Coins } from 'lucide-react'
import Button from './Button'

interface RewardCardProps {
  emoji: string
  name: string
  price: number
  className?: string
}

export default function RewardCard({ emoji, name, price, className = '' }: RewardCardProps) {
  return (
    <article
      className={`flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-card-hover ${className}`}
    >
      <div
        aria-hidden
        className="flex h-20 items-center justify-center rounded-xl bg-canvas text-4xl"
      >
        {emoji}
      </div>
      <h3 className="mt-4 text-base font-semibold text-ink">{name}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
        <Coins className="h-4 w-4 text-amber-500" aria-hidden />
        <span className="font-semibold tabular-nums text-ink">{price}</span>
        <span>coins</span>
      </p>
      <Button variant="secondary" size="sm" className="mt-4 w-full">
        Buy
      </Button>
    </article>
  )
}
