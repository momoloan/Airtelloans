import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";
import { Header, Footer } from "@/components/Layout";
import { loadApplication, clearApplication, emptyApplication, fmt, fmt2, calcLoan } from "@/lib/application";

export default function Confirmation() {
  const [, navigate] = useLocation();
  const [data, setData] = useState(() => loadApplication());

  useEffect(() => {
    document.title = "Application received | Warm Brass Loans";
    setData(loadApplication());
  }, []);

  const amount = Number(data.loanAmount) || data.calcAmount || 10000;
  const calc = calcLoan(amount, data.calcTerm || 12);
  const firstName = data.fullName ? data.fullName.split(" ")[0] : "there";

  function startNew() {
    clearApplication();
    // keep defaults for a fresh form
    navigate("/");
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="rounded-2xl border border-[#F5BFC6] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#B3262D]">All steps complete</p>
              <h1 className="mt-1 text-2xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
                Application received — thank you, {firstName}!
              </h1>
            </div>
          </div>

          <dl className="mt-6 space-y-3 rounded-xl bg-[#FFFFFF] p-5 text-sm">
            {data.loanId && (
              <div className="flex justify-between gap-4">
                <dt className="text-[#5B6B7A]">Loan ID (Step 1)</dt>
                <dd className="font-bold text-[#293F56]">{data.loanId}</dd>
              </div>
            )}
            {data.appId && (
              <div className="flex justify-between gap-4">
                <dt className="text-[#5B6B7A]">Application ID (Step 2)</dt>
                <dd className="font-bold text-[#293F56]">{data.appId}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-[#5B6B7A]">Name</dt>
              <dd className="font-semibold text-[#293F56]">{data.fullName || "—"}</dd>
            </div>
            {data.phone && (
              <div className="flex justify-between gap-4">
                <dt className="text-[#5B6B7A]">Phone number</dt>
                <dd className="font-semibold text-[#293F56]">{data.phone}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-[#5B6B7A]">Loan amount</dt>
              <dd className="font-semibold text-[#293F56]">{fmt(amount)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5B6B7A]">Monthly repayment (5% / month)</dt>
              <dd className="font-semibold text-[#293F56]">{fmt2(calc.monthly)} × {data.calcTerm || 12} months</dd>
            </div>
          </dl>

          <p className="mt-4 text-sm leading-relaxed text-[#3D4A57]">
            We recorded your request, your phone number, your Loan ID (Step 1), and your Application ID (Step 2) for our team to contact you on.
            Both steps were approved on Telegram before you reached this confirmation.
            {emptyApplication ? null : null}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button type="button" size="lg" className="rounded-full bg-[#293F56] px-7 text-white hover:bg-[#344F6B]" onClick={startNew}>
              Start a new application
            </Button>
            <Button type="button" variant="outline" size="lg" className="rounded-full border-[#293F56] text-[#293F56]" onClick={() => navigate("/")}>
              Back to calculator
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
