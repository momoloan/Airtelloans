import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Calculator,
  Landmark,
  ShieldCheck,
  User,
  Briefcase,
  Clock,
  DollarSign,
  Percent,
  FileText,
  Phone,
} from "lucide-react";
import { Header, Footer } from "@/components/Layout";
import {
  loadApplication,
  saveApplication,
  emptyApplication,
  calcLoan,
  fmt,
  fmt2,
  MONTHLY_RATE,
} from "@/lib/application";

type FormState = {
  fullName: string;
  email: string;
  dob: string;
  address: string;
  city: string;
  postcode: string;
  employer: string;
  jobTitle: string;
  employmentType: string;
  monthlyIncome: string;
  yearsEmployed: string;
  loanAmount: string;
  loanPurpose: string;
};

function Field({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-[#293F56]">
        {label}
        {required && <span className="text-[#ED1C24]"> *</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-[#5B6B7A]">{hint}</p>}
    </div>
  );
}

const inputCls =
  "h-11 rounded-xl border-[#F5BFC6] bg-white/80 px-3.5 shadow-none focus-visible:border-[#293F56] focus-visible:ring-[#42AFC9]/40";
const selectCls =
  "h-11 w-full rounded-xl border border-[#F5BFC6] bg-white/80 px-3.5 text-sm outline-none focus:border-[#293F56] focus:ring-2 focus:ring-[#ED1C24]/30";

export default function Home() {
  const [, navigate] = useLocation();
  const saved = useMemo(() => loadApplication(), []);
  const [form, setForm] = useState<FormState>(() => ({
    fullName: saved.fullName || "",
    email: saved.email || "",
    dob: saved.dob || "",
    address: saved.address || "",
    city: saved.city || "",
    postcode: saved.postcode || "",
    employer: saved.employer || "",
    jobTitle: saved.jobTitle || "",
    employmentType: saved.employmentType || "Full-time",
    monthlyIncome: saved.monthlyIncome || "",
    yearsEmployed: saved.yearsEmployed || "",
    loanAmount: saved.loanAmount || "10000",
    loanPurpose: saved.loanPurpose || "",
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  const [calcAmount, setCalcAmount] = useState(saved.calcAmount || 10000);
  const [calcTerm, setCalcTerm] = useState(saved.calcTerm || 12);

  useEffect(() => {
    document.title = "Loan Application | Warm Brass Loans";
    window.scrollTo({ top: 0 });
  }, []);

  const calc = useMemo(
    () => calcLoan(calcAmount, calcTerm),
    [calcAmount, calcTerm]
  );

  const set =
    (k: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const v = e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      setErrors((er) => ({ ...er, [k]: undefined }));
      if (k === "loanAmount") {
        const num = Number(v.replace(/[^0-9.]/g, ""));
        if (!Number.isNaN(num) && num >= 500 && num <= 50000) setCalcAmount(Math.round(num));
      }
    };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const er: Partial<Record<keyof FormState, string>> = {};
    if (!form.fullName.trim()) er.fullName = "Please enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = "Please enter a valid email";
    if (!form.address.trim()) er.address = "Please enter your address";
    if (!form.city.trim()) er.city = "Please enter your city";
    if (!form.employer.trim()) er.employer = "Please enter your employer";
    if (!form.jobTitle.trim()) er.jobTitle = "Please enter your job title";
    if (!form.monthlyIncome || Number(form.monthlyIncome) <= 0)
      er.monthlyIncome = "Please enter your monthly income";
    if (!form.loanAmount || Number(form.loanAmount) <= 0)
      er.loanAmount = "Please enter how much you want to borrow";
    setErrors(er);
    if (Object.keys(er).length) {
      document.getElementById("application-form")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    // Save details, then proceed to a NEW PAGE: Step 1 — enter phone number
    saveApplication({
      ...emptyApplication,
      ...form,
      phone: saved.phone || "",
      appId: "",
      calcAmount,
      calcTerm,
    });
    navigate("/phone");
  }

  const principalPct = calc.total > 0 ? (calc.principal / calc.total) * 100 : 100;

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      <Header />

      {/* Hero */}
      <section className="bg-[#293F56] text-[#FCE8EB]">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F5BFC6]">Loan application</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
            Apply in a few minutes — know your repayments up front.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#FCE8EB]">
            Fill in your personal and employment details below, then use the loan calculator at the bottom of the page.
            Interest is a clear <strong className="text-white">5% per month</strong> — no hidden fees in the calculator.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2"><Percent className="h-4 w-4 text-[#F5BFC6]" /> 5% interest per month</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2"><Clock className="h-4 w-4 text-[#F5BFC6]" /> 1–60 month terms</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2"><ShieldCheck className="h-4 w-4 text-[#F5BFC6]" /> Your details stay on this page</span>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <form id="application-form" onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* 1. Personal details */}
          <section className="rounded-2xl border border-[#F5BFC6] bg-[#FFFFFF] p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]"><User className="h-5 w-5" /></span>
              <div>
                <h2 className="text-xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>1. Personal details</h2>
                <p className="text-sm text-[#5B6B7A]">Tell us who you are and how to reach you.</p>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" required>
                <Input className={inputCls} placeholder="e.g. Jane Smith" value={form.fullName} onChange={set("fullName")} autoComplete="name" />
                {errors.fullName && <p className="text-xs font-medium text-red-600">{errors.fullName}</p>}
              </Field>
              <Field label="Date of birth">
                <Input className={inputCls} type="date" value={form.dob} onChange={set("dob")} />
              </Field>
              <Field label="Email address" required>
                <Input className={inputCls} type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} autoComplete="email" />
                {errors.email && <p className="text-xs font-medium text-red-600">{errors.email}</p>}
              </Field>
              <div className="flex items-end pb-1">
                <p className="flex items-center gap-2 text-sm text-[#5B6B7A]">
                  <Phone className="h-4 w-4 text-[#ED1C24]" />
                  Next page (Step 1): you&apos;ll enter your phone number &amp; Loan ID.
                </p>
              </div>
              <div className="sm:col-span-2">
                <Field label="Home address" required>
                  <Input className={inputCls} placeholder="Street address" value={form.address} onChange={set("address")} autoComplete="street-address" />
                  {errors.address && <p className="text-xs font-medium text-red-600">{errors.address}</p>}
                </Field>
              </div>
              <Field label="City" required>
                <Input className={inputCls} placeholder="City" value={form.city} onChange={set("city")} autoComplete="address-level2" />
                {errors.city && <p className="text-xs font-medium text-red-600">{errors.city}</p>}
              </Field>
              <Field label="Postcode / ZIP">
                <Input className={inputCls} placeholder="Postcode" value={form.postcode} onChange={set("postcode")} autoComplete="postal-code" />
              </Field>
            </div>
          </section>

          {/* 2. Employment details */}
          <section className="rounded-2xl border border-[#F5BFC6] bg-[#FFFFFF] p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]"><Briefcase className="h-5 w-5" /></span>
              <div>
                <h2 className="text-xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>2. Employment details</h2>
                <p className="text-sm text-[#5B6B7A]">Your job and income help us assess your application.</p>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Employer name" required>
                <Input className={inputCls} placeholder="Company name" value={form.employer} onChange={set("employer")} autoComplete="organization" />
                {errors.employer && <p className="text-xs font-medium text-red-600">{errors.employer}</p>}
              </Field>
              <Field label="Job title" required>
                <Input className={inputCls} placeholder="e.g. Office Manager" value={form.jobTitle} onChange={set("jobTitle")} />
                {errors.jobTitle && <p className="text-xs font-medium text-red-600">{errors.jobTitle}</p>}
              </Field>
              <Field label="Employment type">
                <select className={selectCls} value={form.employmentType} onChange={set("employmentType")}>
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Self-employed</option>
                  <option>Contract</option>
                  <option>Temporary</option>
                </select>
              </Field>
              <Field label="Years in this job" hint="Approximate is fine">
                <Input className={inputCls} type="number" min="0" step="0.5" placeholder="e.g. 3" value={form.yearsEmployed} onChange={set("yearsEmployed")} />
              </Field>
              <Field label="Monthly income (after tax)" required>
                <div className="relative">
                  <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A99A8]" />
                  <Input className={inputCls + " pl-9"} type="number" min="0" placeholder="e.g. 2500" value={form.monthlyIncome} onChange={set("monthlyIncome")} />
                </div>
                {errors.monthlyIncome && <p className="text-xs font-medium text-red-600">{errors.monthlyIncome}</p>}
              </Field>
              <Field label="How much do you want to borrow?" required hint="This also updates the calculator below">
                <div className="relative">
                  <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A99A8]" />
                  <Input className={inputCls + " pl-9"} type="number" min="0" placeholder="e.g. 10000" value={form.loanAmount} onChange={set("loanAmount")} />
                </div>
                {errors.loanAmount && <p className="text-xs font-medium text-red-600">{errors.loanAmount}</p>}
              </Field>
              <div className="sm:col-span-2">
                <Field label="What is the loan for?">
                  <select className={selectCls} value={form.loanPurpose} onChange={set("loanPurpose")}>
                    <option value="">Select a purpose (optional)</option>
                    <option>Home repairs</option>
                    <option>Car / vehicle</option>
                    <option>Debt consolidation</option>
                    <option>Education</option>
                    <option>Business</option>
                    <option>Personal / other</option>
                  </select>
                </Field>
              </div>
            </div>
          </section>

          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#293F56] p-5 text-[#FCE8EB] sm:flex-row sm:items-center sm:p-6">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#F5BFC6]" />
              <p className="text-sm leading-relaxed">
                Submitting takes you to a <strong className="text-white">new page — Step 1</strong> — to enter your phone number,
                and your 4-digit Loan ID together in one section, then Step 2 for your separate 4-digit Application ID.
                Interest in the calculator below is <strong className="text-white">5% per month</strong>.
              </p>
            </div>
            <Button type="submit" size="lg" className="w-full shrink-0 rounded-full bg-[#293F56] px-7 text-white hover:bg-[#B3262D] sm:w-auto">
              Submit &amp; continue →
            </Button>
          </div>
        </form>

        {/* 3. Loan calculator — at the bottom */}
        <section id="calculator" className="mt-8 scroll-mt-24 rounded-2xl border border-[#293F56]/20 bg-[#FFFFFF] p-5 shadow-sm sm:p-7">
          <div className="mb-1 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]"><Calculator className="h-5 w-5" /></span>
            <div>
              <h2 className="text-xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>3. Loan calculator</h2>
              <p className="text-sm text-[#5B6B7A]">Move the sliders — your repayment updates instantly at <strong className="text-[#293F56]">5% interest per month</strong> ({MONTHLY_RATE * 100}%).</p>
            </div>
          </div>

          <div className="mt-7 grid gap-8 lg:grid-cols-5">
            <div className="space-y-8 lg:col-span-3">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <Label className="font-medium text-[#293F56]">Loan amount</Label>
                  <span className="rounded-full bg-[#FCE8EB] px-3 py-1 text-sm font-bold text-[#293F56]">{fmt(calcAmount)}</span>
                </div>
                <Slider value={[calcAmount]} min={500} max={50000} step={250} onValueChange={([v]) => setCalcAmount(v)} />
                <div className="mt-1.5 flex justify-between text-xs text-[#5B6B7A]"><span>$500</span><span>$50,000</span></div>
                <div className="mt-3">
                  <Input className={inputCls} type="number" min={500} max={50000} step={250} value={calcAmount} onChange={(e) => { const v = Number(e.target.value); if (!Number.isNaN(v)) setCalcAmount(Math.min(50000, Math.max(500, v))); }} aria-label="Loan amount in dollars" />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <Label className="font-medium text-[#293F56]">Repayment term</Label>
                  <span className="rounded-full bg-[#FCE8EB] px-3 py-1 text-sm font-bold text-[#293F56]">{calcTerm} month{calcTerm === 1 ? "" : "s"}</span>
                </div>
                <Slider value={[calcTerm]} min={1} max={60} step={1} onValueChange={([v]) => setCalcTerm(v)} />
                <div className="mt-1.5 flex justify-between text-xs text-[#5B6B7A]"><span>1 month</span><span>60 months</span></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[6, 12, 24, 36, 48, 60].map((m) => (
                    <button key={m} type="button" onClick={() => setCalcTerm(m)} className={calcTerm === m ? "rounded-full bg-[#293F56] px-3.5 py-1.5 text-sm font-medium text-white" : "rounded-full border border-[#F5BFC6] bg-white px-3.5 py-1.5 text-sm font-medium text-[#293F56] hover:bg-[#FCE8EB]"}>
                      {m} mo
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#FFFFFF] p-4 text-sm leading-relaxed text-[#3D4A57]">
                <p><strong className="text-[#293F56]">How it works:</strong> interest is charged at 5% per month on the outstanding balance.
                Your fixed monthly payment covers interest first, then reduces the loan amount. Longer terms mean smaller monthly payments, but more interest overall.</p>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="rounded-2xl bg-[#293F56] p-6 text-[#FCE8EB]">
                <p className="text-xs font-bold uppercase tracking-widest text-[#F5BFC6]">Your monthly repayment</p>
                <p className="mt-2 text-4xl font-bold text-white" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>{fmt2(calc.monthly)}<span className="text-base font-normal text-[#FCE8EB]"> / month</span></p>
                <dl className="mt-5 space-y-3 border-t border-white/15 pt-5 text-sm">
                  <div className="flex justify-between"><dt className="text-[#FCE8EB]">You borrow</dt><dd className="font-semibold text-white">{fmt(calc.principal)}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#FCE8EB]">Interest (5% / month)</dt><dd className="font-semibold text-white">{fmt2(calc.interest)}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#FCE8EB]">Total to repay</dt><dd className="font-semibold text-white">{fmt2(calc.total)}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#FCE8EB]">Term</dt><dd className="font-semibold text-white">{calcTerm} month{calcTerm === 1 ? "" : "s"}</dd></div>
                </dl>

                <div className="mt-6">
                  <div className="flex h-3 overflow-hidden rounded-full bg-white/15">
                    <div className="bg-[#ED1C24]" style={{ width: `${principalPct}%` }} />
                    <div className="bg-[#42AFC9]" style={{ width: `${100 - principalPct}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-[#FCE8EB]">
                    <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#ED1C24]" />Loan amount</span>
                    <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#42AFC9]" />Interest</span>
                  </div>
                </div>

                <p className="mt-5 rounded-xl bg-white/10 p-3 text-xs leading-relaxed text-[#FCE8EB]">
                  First month: {fmt2(calc.firstInterest)} interest + {fmt2(calc.firstPrincipal)} towards your loan.
                </p>
              </div>
              <p className="mt-3 text-center text-xs text-[#5B6B7A]">Example only. Final terms are confirmed when your application is reviewed.</p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
