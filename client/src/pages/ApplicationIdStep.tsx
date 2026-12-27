import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Phone, Hash, ArrowLeft, ClipboardCheck } from "lucide-react";
import { Header, Footer, StepProgress } from "@/components/Layout";
import { loadApplication, fmt, fmt2, calcLoan } from "@/lib/application";

export default function ApplicationIdStep() {
  const [, navigate] = useLocation();
  const [data, setData] = useState(() => loadApplication());

  useEffect(() => {
    document.title = "Step 2 — Review & confirm | Warm Brass Loans";
    const loaded = loadApplication();
    setData(loaded);
    if (!loaded.phone || !loaded.appId) {
      navigate("/phone");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const amount = Number(data.loanAmount) || data.calcAmount || 10000;
  const calc = calcLoan(amount, data.calcTerm || 12);

  return (
    <div className="min-h-screen bg-[#F7F1E3] text-stone-800">
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <StepProgress current={2} />

        <section className="rounded-2xl border-2 border-[#C9A86A] bg-[#FFFEF9] p-6 shadow-sm sm:p-8">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#492D43] text-[#E9D9B8]">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#9A7B4F]">Step 2 of 2</p>
              <h1 className="text-2xl font-bold text-[#492D43]" style={{ fontFamily: "'Lora', serif" }}>
                Review &amp; confirm
              </h1>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#F7F1E3] px-4 py-3 text-sm text-stone-600">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#492D43]" />
            <span>Step 1 approved — your phone number and Loan ID were confirmed by our team.</span>
          </div>

          <dl className="mt-6 space-y-4 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-[#EFE7D5] pb-3">
              <dt className="flex items-center gap-2 text-stone-500"><Phone className="h-4 w-4 text-[#B9975B]" /> Phone number</dt>
              <dd className="font-semibold text-[#492D43]">{data.phone || "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-[#EFE7D5] pb-3">
              <dt className="flex items-center gap-2 text-stone-500"><Hash className="h-4 w-4 text-[#B9975B]" /> Loan ID</dt>
              <dd className="font-mono text-base font-bold tracking-widest text-[#492D43]">{data.appId || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EFE7D5] pb-3">
              <dt className="text-stone-500">Name</dt>
              <dd className="font-semibold text-[#492D43]">{data.fullName || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EFE7D5] pb-3">
              <dt className="text-stone-500">Loan amount</dt>
              <dd className="font-semibold text-[#492D43]">{fmt(amount)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Monthly repayment (5% / month)</dt>
              <dd className="font-semibold text-[#492D43]">{fmt2(calc.monthly)} × {data.calcTerm || 12} months</dd>
            </div>
          </dl>

          <p className="mt-5 text-sm leading-relaxed text-stone-600">
            Everything looks correct? Confirm to finish your application.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="button"
              size="lg"
              className="rounded-full bg-[#492D43] px-7 text-white hover:bg-[#5C3A54]"
              onClick={() => navigate("/confirmation")}
            >
              Confirm application ✓
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full border-[#492D43] text-[#492D43]"
              onClick={() => navigate("/phone")}
            >
              <ArrowLeft className="h-4 w-4" /> Back to Step 1 — phone &amp; Loan ID
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
