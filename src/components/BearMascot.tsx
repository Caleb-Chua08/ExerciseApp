export default function BearMascot({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`animate-bob ${className}`}>
      <div className="relative h-28 w-28">
        {/* Ears */}
        <div className="absolute -top-1 left-2 h-9 w-9 rounded-full bg-bear">
          <div className="absolute inset-[7px] rounded-full bg-blush" />
        </div>
        <div className="absolute -top-1 right-2 h-9 w-9 rounded-full bg-bear">
          <div className="absolute inset-[7px] rounded-full bg-blush" />
        </div>

        {/* Head */}
        <div className="absolute inset-x-0 top-5 h-[88px] rounded-[2.5rem] bg-bear" />

        {/* Eyes — they blink */}
        <div className="animate-blink absolute left-[26px] top-[46px] h-3.5 w-2.5 rounded-full bg-bear-dark" />
        <div className="animate-blink absolute right-[26px] top-[46px] h-3.5 w-2.5 rounded-full bg-bear-dark" />

        {/* Cheeks */}
        <div className="absolute left-2.5 top-[60px] h-4 w-4 rounded-full bg-blush" />
        <div className="absolute right-2.5 top-[60px] h-4 w-4 rounded-full bg-blush" />

        {/* Muzzle */}
        <div className="absolute bottom-1 left-1/2 h-10 w-14 -translate-x-1/2 rounded-full bg-bear-light">
          <div className="absolute left-1/2 top-2 h-3 w-4 -translate-x-1/2 rounded-[45%] bg-bear-dark" />
          <div className="absolute bottom-1.5 left-1/2 h-2 w-4 -translate-x-1/2 rounded-b-full border-b-[3px] border-bear-dark" />
        </div>
      </div>
    </div>
  )
}
