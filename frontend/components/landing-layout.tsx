import type { ReactNode } from "react"
import Link from "next/link"
import { Menu } from "lucide-react"

export function LandingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-gray-100 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Left: Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0d9488]">
              <span className="text-sm font-bold text-white">R</span>
            </div>
            <span className="font-bold text-[#1e293b]">ReferralWriter BI</span>
          </Link>

          {/* Centre: Nav links (hidden on mobile) */}
          <div className="hidden md:flex items-center gap-8">
            <a href="/#features" className="text-sm text-[#64748b] hover:text-[#1e293b] transition-colors">
              Features
            </a>
            <a href="/#how-it-works" className="text-sm text-[#64748b] hover:text-[#1e293b] transition-colors">
              How It Works
            </a>
            <a href="/#pricing" className="text-sm text-[#64748b] hover:text-[#1e293b] transition-colors">
              Pricing
            </a>
            <Link href="/disclaimers" className="text-sm text-[#64748b] hover:text-[#1e293b] transition-colors">
              Disclaimers
            </Link>
          </div>

          {/* Right: Sign Up + Sign In (hidden on mobile) + Hamburger (mobile only) */}
          <div className="flex items-center gap-3">
            <Link
              href="/signup"
              className="hidden md:block px-4 py-2 rounded-lg border border-[#0d9488] text-[#0d9488] text-sm font-semibold hover:bg-[#0d9488] hover:text-white transition-colors"
            >
              Sign Up
            </Link>
            <Link
              href="/firebase-login"
              className="hidden md:block px-4 py-2 rounded-lg bg-[#0d9488] text-white text-sm font-semibold hover:bg-[#0b7c72] transition-colors"
            >
              Sign In
            </Link>
            <button className="md:hidden p-2 text-[#64748b]" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </nav>

      {/* Page content — offset for fixed nav */}
      <main className="flex-1 pt-16">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0d9488]">
              <span className="text-sm font-bold text-white">R</span>
            </div>
            <span className="font-bold text-[#1e293b]">ReferralWriter BI</span>
          </Link>
          <p className="text-sm text-[#64748b]">© 2026 ReferralWriter BI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}
