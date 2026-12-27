import { Landmark } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#F5BFC6] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <a href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]">
            <Landmark className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
              Warm Brass Loans
            </span>
            <span className="block text-[11px] uppercase tracking-widest text-[#B3262D]">Simple • Clear • Personal</span>
          </span>
        </a>
        <nav className="hidden items-center gap-5 text-sm font-medium text-[#293F56] sm:flex">
          <a href="/" className="hover:underline">Apply</a>
          <a href="/#calculator" className="hover:underline">Calculator</a>
          <span className="rounded-full bg-[#293F56] px-4 py-2 text-white">5% / month</span>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[#F5BFC6] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-sm text-[#5B6B7A] sm:flex-row sm:px-6 sm:text-left">
        <p><span className="font-semibold text-[#293F56]">Warm Brass Loans</span> — demo loan application website.</p>
        <p>Calculator rate: <strong className="text-[#293F56]">5% per month</strong></p>
      </div>
    </footer>
  );
}

export function StepProgress({ current, total = 2 }: { current: 1 | 2; total?: number }) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
        <span className={current === 1 ? "text-[#293F56]" : "text-[#B3262D]"}>
          Step 1 — Phone &amp; Loan ID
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
