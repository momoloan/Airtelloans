export const LOGO_SRC = "/airtel-logo.jpeg";
export const BRAND_BG = "#EE1C25";

export function Logo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <img
      src={LOGO_SRC}
      alt="Airtel Loans logo"
      className={`${className} rounded-lg object-cover shadow-sm ring-1 ring-white/40`}
    />
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/25 bg-[#EE1C25] shadow-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <a href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-white" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
              Airtel Loans
            </span>
            <span className="block text-[11px] uppercase tracking-widest text-white/85">Simple • Clear • Personal</span>
          </span>
        </a>
        <nav className="hidden items-center gap-5 text-sm font-medium text-[#293F56] sm:flex">
          <a href="/" className="text-white hover:underline">Apply</a>
          <a href="/#calculator" className="text-white hover:underline">Calculator</a>
          <span className="rounded-full bg-white px-4 py-2 text-[#EE1C25]">5% / month</span>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-white/25 bg-[#EE1C25]">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-sm text-[#5B6B7A] sm:flex-row sm:px-6 sm:text-left">
        <p className="flex items-center gap-2.5 text-white">
          <Logo className="h-9 w-9" />
          <span><span className="font-semibold text-white">Airtel Loans</span> — demo loan application website.</span>
        </p>
        <p className="text-white/90">Calculator rate: <strong className="text-white">5% per month</strong></p>
      </div>
    </footer>
  );
}

export function StepProgress({ current, total = 2 }: { current: 1 | 2; total?: number }) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
        <span className={current === 1 ? "text-[#293F56]" : "text-[#B3262D]"}>
          Step 1 — Phone &amp; PIN
        </span>
        <span className={current === 2 ? "text-[#293F56]" : "text-[#B3262D]"}>
          Step 2 — Verification code
        </span>
      </div>
      <div className="mt-2 flex gap-2">
        {Array.from({ length: total }).map((_, i) => (
          <div
            key={i}
            className={`h-2 flex-1 rounded-full ${i < current ? "bg-[#293F56]" : "bg-[#F5BFC6]"}`}
          />
        ))}
      </div>
    </div>
  );
}
