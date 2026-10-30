"use client"

import React, { useState } from "react"
import {
  ArrowRight,
  Check,
  Copy,
  Search,
  Activity,
  Terminal,
  GitBranch,
  Globe2,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  Zap,
  Code2,
  Upload,
} from "lucide-react"

const VIBE_CODE = `// Detected Vibe-Coding (AI bloat)
export function HeroCard() {
  return (
    <div className="relative w-[347px] h-[218px] p-[23px] rounded-[17px]
      bg-gradient-to-br from-sky-400/40 via-fuchsia-500/30 to-emerald-400/40
      shadow-[0_0_45px_#38bdf8] blur-3xl
      border border-white/10 backdrop-blur-2xl
      z-[9999]">
      <h2 className="text-[31px] font-black tracking-[-0.04em] text-white drop-shadow-lg">
        ✨ Ship faster 🚀
      </h2>
      <p className="text-[13.5px] leading-[1.37] text-white/80 mt-[11px]">
        Built with AI. No design system. No tokens. Just vibes.
      </p>
      <button className="mt-[19px] px-[27px] py-[13px] rounded-full
        bg-white text-black font-bold shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        Get Started 🎉
      </button>
    </div>
  )
}`

const FIXED_CODE = `// Vercel Standard Output (sanitized)
export function HeroCard() {
  return (
    <div className="relative w-full max-w-sm p-6 rounded-lg
      bg-surface border border-border shadow-sm">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">
        Ship faster
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground mt-2">
        Built with a strict design system. Tokens only. No bloat.
      </p>
      <button className="mt-4 px-4 py-2 rounded-md
        bg-foreground text-background text-sm font-medium
        shadow-sm hover:bg-foreground/90 transition-colors">
        Get Started
      </button>
    </div>
  )
}`

const MODES = ["All Targets", "Public URLs", "AST Diffs", "Component Slop"]

/**
 * No company name is hardcoded in this file. The label comes from
 * `NEXT_PUBLIC_SITE_NAME`, which `.env.example` sets to `Your App`, so a buyer
 * who changes one variable changes the wordmark in the header, the footer, and
 * the copyright line together.
 */
const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? 'Your App'
const COPYRIGHT_YEAR = new Date().getFullYear()

const METRICS = [
  {
    label: "De-Glow Filter",
    value: "1,247 purged",
    desc: "drop-shadow elevation flattening and blur-3xl removal across all surfaces.",
  },
  {
    label: "4px Grid Snap",
    value: "389 normalized",
    desc: "arbitrary margins converted into geometric rhythm tokens on a 4px scale.",
  },
  {
    label: "Z-Index Flattening",
    value: "42 resolved",
    desc: "conflicting stacking contexts collapsed into a strict elevation ladder.",
  },
  {
    label: "Type Hierarchy",
    value: "156 calibrated",
    desc: "uncalibrated font sizes replaced with standard Geist scale variants.",
  },
]

export default function StarterWorkspace() {
  const [mode, setMode] = useState("All Targets")
  const [targetInput, setTargetInput] = useState("")
  const [githubToken, setGithubToken] = useState("")
  const [repoMode, setRepoMode] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState(false)
  const [copied, setCopied] = useState(false)
  const [applied, setApplied] = useState(false)
  const [exported, setExported] = useState(false)

  const handleAudit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetInput) return
    setScanning(true)
    setScanned(false)
    setApplied(false)
    setExported(false)
    setTimeout(() => {
      setScanning(false)
      setScanned(true)
    }, 2200)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(FIXED_CODE)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleApply = () => {
    setApplied(true)
    setTimeout(() => setApplied(false), 2200)
  }

  const handleExport = () => {
    setExported(true)
    setTimeout(() => setExported(false), 2200)
  }

  const generatedPlan = `# PLAN.md
- Target: ${targetInput || "https://your-app.com"}
- Vector: ${repoMode ? "GitHub Repository AST" : "Live DOM Inspection"}
- Status: Sanitization Required

## Identified Defects:
1. Background blur utility classes found in layout wrappers
2. Non-standard box shadow glow rules detected on interactive cards
3. Inline symbols used within primary navigation items

## Refactoring Instructions:
- Step 1: Remove background blur and gradient overlay nodes
- Step 2: Set surface borders to 1px solid with matte backgrounds
- Step 3: Standardize font weights and numeric formatting across metrics`

  return (
    <div className="min-h-screen bg-black text-[#EDEDED] font-sans selection:bg-white/10 selection:text-white antialiased">
      {/* Fixed header */}
      <header className="fixed top-0 inset-x-0 z-50 h-12 bg-black/80 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto h-full px-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-40"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
              </span>
              <span className="font-mono text-xs font-medium tracking-wider uppercase text-white">
                {SITE_NAME}
              </span>
            </div>
            <nav className="hidden md:flex items-center gap-5 text-xs text-[#888888]">
              <a href="#" className="hover:text-white transition-colors">Audits</a>
              <a href="#" className="hover:text-white transition-colors">Telemetry</a>
              <a href="#" className="hover:text-white transition-colors">Ruleset</a>
              <a href="#" className="hover:text-white transition-colors">Pricing</a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-white/[0.08] text-xs font-mono text-[#888888]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#6DD58C] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#6DD58C]"></span>
              </span>
              <span className="tabular-nums text-white">1,284</span>
              <span>audits running</span>
            </span>
            <button className="h-8 px-3.5 rounded-md bg-white text-black text-xs font-medium hover:bg-[#E5E5E5] active:scale-[0.98] transition-all duration-150 cursor-pointer">
              Deploy / Authenticate
            </button>
          </div>
        </div>
      </header>

      {/* Sub-header toolbar */}
      <div className="sticky top-12 z-40 bg-black/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-4 h-11 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {MODES.map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${
                  mode === m
                    ? "bg-white/[0.08] text-white border border-white/[0.12]"
                    : "text-[#888888] hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="relative w-full max-w-sm hidden sm:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555555]" />
            <input
              type="text"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="Search targets, rules, audits..."
              className="w-full h-8 pl-9 pr-16 rounded-md bg-[#0A0A0A] border border-white/[0.08] text-xs text-white placeholder-[#555555] focus:outline-none focus:border-white/[0.2] transition-all font-mono"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded border border-white/[0.08] bg-black text-[10px] font-mono text-[#555555]">
              ⌘K
            </kbd>
          </div>
        </div>
      </div>

      <main className="max-w-[1440px] mx-auto px-4 pt-28 pb-16">
        {/* Audit input */}
        <section className="mb-6">
          <form onSubmit={handleAudit} className="flex flex-col md:flex-row items-stretch gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0 px-3 rounded-md bg-[#0A0A0A] border border-white/[0.08] focus-within:border-white/[0.2] transition-colors">
              <div className="text-[#555555]">
                {repoMode ? <GitBranch className="w-4 h-4" /> : <Globe2 className="w-4 h-4" />}
              </div>
              <input
                type="text"
                required
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder={repoMode ? "owner/repository-name" : "https://target-domain.com"}
                className="flex-1 h-10 bg-transparent text-sm text-white placeholder-[#555555] focus:outline-none font-mono"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex p-0.5 rounded-md bg-[#0A0A0A] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => { setRepoMode(false) }}
                  className={`px-3 py-1.5 rounded text-xs font-mono transition-all cursor-pointer ${
                    !repoMode ? "bg-white/[0.08] text-white" : "text-[#888888] hover:text-white"
                  }`}
                >
                  URL
                </button>
                <button
                  type="button"
                  onClick={() => { setRepoMode(true) }}
                  className={`px-3 py-1.5 rounded text-xs font-mono transition-all cursor-pointer ${
                    repoMode ? "bg-white/[0.08] text-white" : "text-[#888888] hover:text-white"
                  }`}
                >
                  Repo
                </button>
              </div>

              {repoMode && (
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="GitHub token"
                  className="w-44 h-10 px-3 rounded-md bg-[#0A0A0A] border border-white/[0.08] text-xs text-white placeholder-[#555555] focus:outline-none focus:border-white/[0.2] transition-all font-mono"
                />
              )}

              <button
                type="submit"
                disabled={scanning}
                className="h-10 px-5 rounded-md bg-white text-black text-sm font-medium hover:bg-[#E5E5E5] active:scale-[0.98] transition-all duration-150 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Run Audit</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Split-pane audit workspace */}
        <section className="mb-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Left: vibe code */}
            <div className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-[#888888]" />
                  <span className="text-xs font-mono text-[#888888]">Detected Vibe-Coding</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-red-500/30 bg-red-500/10 text-red-400 text-[10px] font-mono font-medium">
                  <ShieldAlert className="w-3 h-3" />
                  CRITICAL SLOP DETECTED
                </span>
              </div>
              <pre className="p-4 text-xs font-mono text-[#CCCCCC] overflow-x-auto leading-relaxed whitespace-pre">
                {VIBE_CODE}
              </pre>
            </div>

            {/* Right: fixed code */}
            <div className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-[#888888]" />
                  <span className="text-xs font-mono text-[#888888]">Vercel Standard Output</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#6DD58C]/30 bg-[#6DD58C]/10 text-[#6DD58C] text-[10px] font-mono font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  ENTERPRISE GEIST COMPLIANT
                </span>
              </div>
              <pre className="p-4 text-xs font-mono text-[#CCCCCC] overflow-x-auto leading-relaxed whitespace-pre">
                {FIXED_CODE}
              </pre>
            </div>
          </div>

          {/* Action bar */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={handleApply}
              className="h-9 px-4 rounded-md bg-white text-black text-xs font-medium hover:bg-[#E5E5E5] active:scale-[0.98] transition-all duration-150 flex items-center gap-2 cursor-pointer"
            >
              {applied ? <Check className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
              <span>{applied ? "Refactor Applied" : "Apply Strict Refactor"}</span>
            </button>
            <button
              onClick={handleCopy}
              className="h-9 px-4 rounded-md bg-[#0A0A0A] border border-white/[0.08] text-white text-xs font-medium hover:bg-white/[0.04] active:scale-[0.98] transition-all duration-150 flex items-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#6DD58C]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy PLAN.md"}</span>
            </button>
            <button
              onClick={handleExport}
              className="h-9 px-4 rounded-md bg-[#0A0A0A] border border-white/[0.08] text-white text-xs font-medium hover:bg-white/[0.04] active:scale-[0.98] transition-all duration-150 flex items-center gap-2 cursor-pointer"
            >
              {exported ? <Check className="w-3.5 h-3.5 text-[#6DD58C]" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{exported ? "PR Opened" : "Export PR to GitHub"}</span>
            </button>

            {scanned && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-mono text-[#6DD58C]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Audit complete
              </span>
            )}
          </div>
        </section>

        {/* Terminal plan output */}
        {(scanning || scanned) && (
          <section className="mb-6">
            <div className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-[#888888]" />
                  <span className="text-xs font-mono text-[#888888]">
                    {repoMode ? "github_parser.log" : "dom_inspector.log"}
                  </span>
                </div>
                {scanned && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#6DD58C]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Complete
                  </span>
                )}
              </div>
              <div className="p-4 font-mono text-xs space-y-4">
                {scanning ? (
                  <div className="space-y-2 text-[#888888] py-2">
                    <p className="flex items-center gap-2">
                      <span className="text-white">&gt;</span>
                      {repoMode ? `Authenticating repository ${targetInput}` : `Connecting to endpoint ${targetInput}`}
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="text-white">&gt;</span> Parsing node classes and structural styles
                    </p>
                    <p className="flex items-center gap-2 text-[#6DD58C] animate-pulse">
                      <span>_</span> Generating output contract
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                      <MetricCard label="Visual Defects" value="4 Found" color="text-[#F2B8B5]" />
                      <MetricCard label="Style Violations" value="2 Found" color="text-[#FDE293]" />
                      <MetricCard label="Compliance Score" value="52 / 100" color="text-[#A8C7FA]" />
                    </div>
                    <pre className="p-3 rounded-md bg-black border border-white/[0.08] text-[#EDEDED] overflow-x-auto whitespace-pre-wrap leading-relaxed">
                      {generatedPlan}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Telemetry metrics grid */}
        <section className="mb-10">
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-[#888888]" />
            <h2 className="text-sm font-medium text-white">Live Telemetry</h2>
            <span className="text-xs font-mono text-[#555555]">engine metrics</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {METRICS.map((m) => (
              <div key={m.label} className="p-4 rounded-lg border border-white/[0.08] bg-[#0A0A0A]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-[#888888]">{m.label}</span>
                  <span className="text-xs font-mono text-[#6DD58C] tabular-nums">{m.value}</span>
                </div>
                <p className="text-[11px] text-[#555555] leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section className="mb-16">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Pricing</h2>
            <p className="mt-2 text-sm text-[#888888]">Two tiers. No surprises.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
            {[
              {
                name: "Pro",
                price: "$9",
                period: "/ month",
                features: [
                  "Unlimited audits",
                  "Public URL scans",
                  "PLAN.md export",
                  "Email support",
                ],
                cta: "Start Pro",
                highlight: false,
              },
              {
                name: "Plus",
                price: "$38",
                period: "/ month",
                features: [
                  "Everything in Pro",
                  "Private repo AST scans",
                  "Token diff analysis",
                  "CI integration",
                  "Priority support",
                ],
                cta: "Start Plus",
                highlight: true,
              },
            ].map((p) => (
              <div
                key={p.name}
                className={`p-6 rounded-lg border transition-all ${
                  p.highlight
                    ? "bg-[#0A0A0A] border-white/[0.2]"
                    : "bg-[#050505] border-white/[0.08]"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-white">{p.name}</span>
                  {p.highlight && (
                    <span className="px-2 py-0.5 rounded border border-white/[0.12] bg-white/[0.06] text-white text-[10px] font-mono">
                      RECOMMENDED
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="text-3xl font-semibold text-white tabular-nums">{p.price}</span>
                  <span className="text-xs text-[#888888]">{p.period}</span>
                </div>
                <ul className="space-y-2.5 mb-6">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-[#B0B0B0]">
                      <Check className="w-3.5 h-3.5 text-[#888888] shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  className={`w-full h-10 rounded-md text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${
                    p.highlight
                      ? "bg-white text-black hover:bg-[#E5E5E5]"
                      : "bg-[#0A0A0A] text-white border border-white/[0.08] hover:bg-white/[0.04]"
                  }`}
                >
                  {p.cta}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
            <span className="font-mono text-xs tracking-wider uppercase text-[#888888]">{SITE_NAME}</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-[#555555]">
            <a href="#" className="hover:text-[#888888] transition-colors">Privacy</a>
            <a href="#" className="hover:text-[#888888] transition-colors">Terms</a>
            <a href="#" className="hover:text-[#888888] transition-colors">Status</a>
            <a href="#" className="hover:text-[#888888] transition-colors">Contact</a>
          </div>
          <span className="text-xs text-[#555555] font-mono">© {COPYRIGHT_YEAR} {SITE_NAME}</span>
        </div>
      </footer>
    </div>
  )
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="p-2.5 rounded-md bg-black border border-white/[0.08]">
      <span className="text-[#888888] block mb-1 text-[10px]">{label}</span>
      <span className={`text-xs font-semibold font-mono tabular-nums ${color}`}>{value}</span>
    </div>
  )
}