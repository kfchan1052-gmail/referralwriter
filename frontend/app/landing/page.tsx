import { LandingLayout } from "@/components/landing-layout"

export default function LandingPage() {
  return (
    <LandingLayout>
      <section className="mx-auto max-w-5xl px-6 py-20 text-center">
        <h1 className="text-4xl font-bold text-[#0f172a] sm:text-5xl">Welcome to ReferralWriter AI</h1>
        <p className="mt-6 text-base leading-8 text-[#475569] sm:text-lg">
          Create referral letters faster with AI-powered templates, clinical workflows, and secure collaboration.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <a
            href="/firebase-login"
            className="inline-flex rounded-lg bg-[#0d9488] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b7c72]"
          >
            Sign In
          </a>
          <a
            href="/firebase-login"
            className="inline-flex rounded-lg border border-[#cbd5e1] px-5 py-3 text-sm font-semibold text-[#334155] transition hover:border-[#94a3b8]"
          >
            Learn More
          </a>
        </div>
      </section>
    </LandingLayout>
  )
}
