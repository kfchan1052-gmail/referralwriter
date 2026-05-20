import Link from "next/link"
import { FileText, Zap, Shield, Clock, Users, Send, CheckCircle2, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/40 bg-slate-100 backdrop-blur-lg">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <span className="text-lg font-bold text-primary-foreground">R</span>
            </div>
            <span className="text-lg font-semibold text-foreground">ReferralWriter BI Staging</span>
          </div>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Pricing
            </a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/signup">
              <Button variant="outline" size="sm">
                Sign Up
              </Button>
            </Link>
            <Link href="/firebase-login">
              <Button variant="default" size="sm">
                Sign In
              </Button>
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-32 pb-20 md:pt-40 md:pb-32">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/3" />
        </div>

        <div className="mx-auto max-w-7xl px-6 text-center">
          <div className="mx-auto max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-4 py-1.5 text-sm text-muted-foreground">
              <Zap className="h-4 w-4 text-primary" />
              AI-Powered Medical Referral Letters
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl text-balance">
              Professional Referral Letters in{" "}
              <span className="text-primary">Seconds</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed text-pretty">
              Generate polished, professional medical referral letters instantly with AI.
              Save hours of administrative work and focus on what matters most — your patients.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/signup">
                <Button size="lg" className="gap-2 px-8">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/firebase-login">
                <Button variant="outline" size="lg" className="gap-2 px-8">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>

          {/* App Preview */}
          <div className="mt-16 md:mt-20">
            <div className="relative mx-auto max-w-5xl rounded-xl border border-border bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-red-500/80" />
                  <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
                  <div className="h-3 w-3 rounded-full bg-green-500/80" />
                </div>
                <span className="ml-2 text-xs text-muted-foreground">ReferralWriter BI</span>
              </div>
              <div className="aspect-[16/9] bg-gradient-to-br from-muted/30 to-muted/10 flex items-center justify-center">
                <div className="text-center">
                  <FileText className="mx-auto h-16 w-16 text-muted-foreground/50" />
                  <p className="mt-4 text-sm text-muted-foreground">Application Preview</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 md:py-32 bg-muted/30">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Everything you need for referral letters
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Streamline your workflow with powerful features designed for healthcare professionals.
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            <FeatureCard
              icon={<Zap className="h-6 w-6" />}
              title="AI-Powered Generation"
              description="Generate professional referral letters instantly using advanced AI that understands medical terminology."
            />
            <FeatureCard
              icon={<FileText className="h-6 w-6" />}
              title="Custom Templates"
              description="Create and save custom letterheads with your practice branding and preferred formatting."
            />
            <FeatureCard
              icon={<Users className="h-6 w-6" />}
              title="Specialist Directory"
              description="Access a comprehensive directory of specialists to easily address and send referrals."
            />
            <FeatureCard
              icon={<Send className="h-6 w-6" />}
              title="One-Click Sending"
              description="Email referral letters directly to specialists with a single click from the application."
            />
            <FeatureCard
              icon={<Shield className="h-6 w-6" />}
              title="Secure & Compliant"
              description="Your patient data is protected with enterprise-grade security and healthcare compliance."
            />
            <FeatureCard
              icon={<Clock className="h-6 w-6" />}
              title="Save Hours Weekly"
              description="Reduce administrative burden and reclaim valuable time for patient care."
            />
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              How it works
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Create and send professional referral letters in three simple steps.
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-3">
            <StepCard
              number="1"
              title="Enter Patient Details"
              description="Input your patient information and the reason for referral using our intuitive form."
            />
            <StepCard
              number="2"
              title="AI Generates Letter"
              description="Our AI creates a polished, professional letter tailored to your specifications."
            />
            <StepCard
              number="3"
              title="Review & Send"
              description="Review the letter, make any edits, and send directly to the specialist."
            />
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 md:py-32 bg-muted/30">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Start for free and upgrade when you need more.
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-2 max-w-4xl mx-auto">
            <div className="rounded-2xl border border-border bg-card p-8">
              <h3 className="text-xl font-semibold text-foreground">Free</h3>
              <p className="mt-2 text-sm text-muted-foreground">Perfect for getting started</p>
              <p className="mt-6">
                <span className="text-4xl font-bold text-foreground">$0</span>
                <span className="text-muted-foreground">/month</span>
              </p>
              <ul className="mt-8 space-y-4">
                <PricingFeature>5 referral letters per month</PricingFeature>
                <PricingFeature>Basic templates</PricingFeature>
                <PricingFeature>Email support</PricingFeature>
                <PricingFeature>1 practice location</PricingFeature>
              </ul>
              <Link href="/signup" className="block mt-8">
                <Button variant="outline" className="w-full">
                  Get Started
                </Button>
              </Link>
            </div>

            <div className="rounded-2xl border-2 border-primary bg-card p-8 relative">
              <div className="absolute -top-3 left-6 bg-primary text-primary-foreground text-xs font-medium px-3 py-1 rounded-full">
                Most Popular
              </div>
              <h3 className="text-xl font-semibold text-foreground">Premium Unlimited</h3>
              <p className="mt-2 text-sm text-muted-foreground">For busy practitioners</p>
              <p className="mt-6">
                <span className="text-4xl font-bold text-foreground">$29</span>
                <span className="text-muted-foreground">/month</span>
              </p>
              <ul className="mt-8 space-y-4">
                <PricingFeature>Unlimited referral letters</PricingFeature>
                <PricingFeature>All premium templates</PricingFeature>
                <PricingFeature>Priority support</PricingFeature>
                <PricingFeature>Unlimited practice locations</PricingFeature>
                <PricingFeature>AI-powered polish feature</PricingFeature>
                <PricingFeature>Custom letterhead designs</PricingFeature>
              </ul>
              <Link href="/signup" className="block mt-8">
                <Button className="w-full">
                  Start Free Trial
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <div className="rounded-3xl bg-primary/5 border border-primary/20 p-12 md:p-16 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Ready to save hours every week?
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Join thousands of healthcare professionals who have transformed their referral workflow.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/signup">
                <Button size="lg" className="gap-2 px-8">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/firebase-login">
                <Button variant="outline" size="lg" className="gap-2 px-8">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                <span className="text-sm font-bold text-primary-foreground">R</span>
              </div>
              <span className="font-semibold text-foreground">ReferralWriter BI</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2026 ReferralWriter BI. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 transition-all hover:shadow-lg hover:border-primary/50">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  )
}

function StepCard({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground text-xl font-bold">
        {number}
      </div>
      <h3 className="mt-6 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  )
}

function PricingFeature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-sm text-muted-foreground">
      <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
      {children}
    </li>
  )
}
