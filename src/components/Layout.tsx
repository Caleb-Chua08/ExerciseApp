import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Dumbbell, Flower2 } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/program', label: 'Program' },
  { to: '/workout', label: 'Workout' },
  { to: '/shop', label: 'Shop' },
] as const

const linkClasses = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
    isActive ? 'bg-accent-soft text-accent' : 'text-ink-soft hover:bg-canvas hover:text-ink'
  }`

interface LayoutProps {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
              <Dumbbell className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-base font-bold tracking-tight text-ink">Exercise Buddy</span>
          </Link>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClasses}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-1.5 px-4 py-6 sm:px-6">
          <Flower2 className="h-3.5 w-3.5 text-rose-300" aria-hidden />
          <p className="text-sm text-ink-faint">
            © 2026 Exercise Buddy ·{' '}
            <Link to="/admin" className="transition-colors hover:text-ink-soft">
              Admin
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
