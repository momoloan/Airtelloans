import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Phone, Hash, ArrowLeft, CheckCircle2, XCircle, Loader2, Send } from "lucide-react";
import { Header, Footer, StepProgress } from "@/components/Layout";
import { loadApplication, saveApplication, fmt, fmt2, calcLoan } from "@/lib/application";
import { trpc } from "@/lib/trpc";

const inputCls =
  "h-12 rounded-xl border-[#F5BFC6] bg-white/80 px-3.5 shadow-none focus-visible:border-[#293F56] focus-visible:ring-[#42AFC9]/40 text-base";

type Phase = "enter" | "sending" | "waiting" | "rejected";

export default function PhoneStep() {
  const [, navigate] = useLocation();
  const [data, setData] = useState(() => loadApplication());
  const [phone, setPhone] = useState(() => loadApplication().phone || "");
  const [digits, setDigits] = useState<string[]>(() => {
    const saved = (loadApplication().loanId || "").padEnd(4, " ").slice(0, 4).split("");
    return saved.map((c) => (/\d/.test(c) ? c : ""));
  });
  const [phoneError, setPhoneError] = useState("");
  const [loanIdError, setLoanIdError] = useState("");
  const [phase, setPhase] = useState<Phase>("enter");
  const [serverId, setServerId] = useState<number | undefined>(() => loadApplication().serverId);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    document.title = "Step 1 — Phone number & Loan ID | Warm Brass Loans";
    const loaded = loadApplication();
    setData(loaded);
    setPhone(loaded.phone || "");
    setServerId(loaded.serverId);
    if (loaded.loanId && /^\d{4}$/.test(loaded.loanId)) {
      setDigits(loaded.loanId.split(""));
    }
    if (!loaded.fullName && !loaded.email && !loaded.loanAmount) {
      navigate("/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  const amount = Number(data.loanAmount) || data.calcAmount || 10000;
  const calc = calcLoan(amount, data.calcTerm || 12);
  const loanId = digits.join("");

  const startApplication = trpc.telegram.startApplication.useMutation();
  const submitCombined = trpc.telegram.submitPhoneAndLoanId.useMutation();
  const phoneStatus = trpc.telegram.phoneStatus.useQuery(
    { id: serverId ?? 0 },
    { enabled: phase === "waiting" && !!serverId, refetchInterval: 2000 }
  );

  useEffect(() => {
    if (phase !== "waiting") return;
    const status = phoneStatus.data?.status;
    if (status === "approved") {
      if (pollRef.current) window.clearInterval(pollRef.current);
      saveApplication({ ...data, phone: phone.trim(), loanId, serverId });
      navigate("/application-id");
    } else if (status === "rejected") {
      if (pollRef.current) window.clearInterval(pollRef.current);
      setPhase("rejected");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneStatus.data?.status, phase]);

  function handleDigitChange(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setLoanIdError("");
    if (digit && index < 3) {
      document.getElementById(`loanid-${index + 1}`)?.focus();
    }
  }

  function handleDigitKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      document.getElementById(`loanid-${index - 1}`)?.focus();
    }
  }

  function handleDigitPaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!text) return;
    e.preventDefault();
    const next = ["", "", "", ""];
    text.split("").forEach((d, i) => { next[i] = d; });
    setDigits(next);
    setLoanIdError("");
    document.getElementById(`loanid-${Math.min(text.length, 3)}`)?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const phoneDigits = phone.replace(/\D/g, "");
    let valid = true;
    if (phoneDigits.length < 7) {
      setPhoneError("Please enter a valid phone number (at least 7 digits).");
      valid = false;
    }
    if (loanId.length !== 4) {
      setLoanIdError("Please enter all 4 digits of your Loan ID.");
      valid = false;
    }
    if (!valid) {
      if (phoneDigits.length < 7) document.getElementById("phone-input")?.focus();
      else {
        const emptyIdx = digits.findIndex((d) => !d);
        document.getElementById(`loanid-${emptyIdx === -1 ? 0 : emptyIdx}`)?.focus();
      }
      return;
    }
    setPhoneError("");
    setLoanIdError("");
    setPhase("sending");
    try {
      let id = serverId;
      if (!id) {
        const created = await startApplication.mutateAsync({
          fullName: data.fullName,
          email: data.email,
          dob: data.dob,
          address: data.address,
          city: data.city,
          postcode: data.postcode,
          employer: data.employer,
          jobTitle: data.jobTitle,
          employmentType: data.employmentType,
          yearsEmployed: data.yearsEmployed,
          monthlyIncome: data.monthlyIncome,
          loanAmount: data.loanAmount,
          loanPurpose: data.loanPurpose,
          calcAmount: data.calcAmount,
          calcTerm: data.calcTerm,
        });
        id = created.id;
        setServerId(id);
      }
      saveApplication({ ...data, phone: phone.trim(), loanId, serverId: id });
      const result = await submitCombined.mutateAsync({ id, phone: phone.trim(), appId: loanId });
      if (!result.telegram) {
        saveApplication({ ...data, phone: phone.trim(), loanId, serverId: id });
        navigate("/application-id");
        return;
      }
      setPhase("waiting");
    } catch (err) {
      console.error(err);
      setPhase("enter");
      setPhoneError("Could not send for approval. Please check your connection and try again.");
    }
  }

  function tryAgain() {
    setPhase("enter");
    setPhoneError("");
    setLoanIdError("");
    setTimeout(() => document.getElementById("phone-input")?.focus(), 50);
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <StepProgress current={1} />

        <section className="rounded-2xl border border-[#F5BFC6] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]">
              <Phone className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#B3262D]">Step 1 of 2</p>
              <h1 className="text-2xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
                Phone number &amp; Loan ID
              </h1>
            </div>
          </div>

          {phase === "rejected" ? (
            <div className="mt-6">
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                <div>
                  <h2 className="font-bold text-red-800" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>Not approved</h2>
                  <p className="mt-1 text-sm leading-relaxed text-red-700">
                    Our team rejected the details you sent (phone <strong>{phone}</strong>, Loan ID <strong>{loanId || "—"}</strong>).
                    Please check them and try again, or go back to your application details.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" className="rounded-full bg-[#293F56] px-7 text-white hover:bg-[#344F6B]" onClick={tryAgain}>
                  Enter details again
                </Button>
                <Button type="button" variant="outline" size="lg" className="rounded-full border-[#293F56] text-[#293F56]" onClick={() => navigate("/")}>
                  <ArrowLeft className="h-4 w-4" /> Back to application
                </Button>
              </div>
            </div>
          ) : phase === "waiting" || phase === "sending" ? (
            <div className="mt-6 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FCE8EB] text-[#ED1C24]">
                {phase === "sending" ? <Send className="h-7 w-7" /> : <Loader2 className="h-7 w-7 animate-spin" />}
              </span>
              <h2 className="mt-4 text-xl font-bold text-[#293F56]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
                {phase === "sending" ? "Sending to our team…" : "Waiting for approval…"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#3D4A57]">
                {phase === "sending"
                  ? "We're sending your phone number and Loan ID for review on Telegram."
                  : <>We've sent your phone number <strong className="text-[#293F56]">{phone}</strong> and Loan ID{" "}
                    <strong className="text-[#293F56]">{loanId}</strong> to our team on Telegram with Approve / Reject buttons.
                    This page will proceed to Step 2 automatically as soon as they tap <strong>Approve</strong>. Please keep this page open.</>}
              </p>
              <div className="mx-auto mt-5 max-w-sm rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#3D4A57]">
                Application for <strong className="text-[#293F56]">{data.fullName || "—"}</strong> • {fmt(amount)} at {fmt2(calc.monthly)}/month
              </div>
              <p className="mt-4 text-xs text-[#8A99A8]">Checking for your approval every few seconds…</p>
              <Button type="button" variant="outline" className="mt-5 rounded-full border-[#293F56] text-[#293F56]" onClick={tryAgain}>
                <ArrowLeft className="h-4 w-4" /> Cancel / edit details
              </Button>
            </div>
          ) : (
            <>
              <p className="mt-4 text-[15px] leading-relaxed text-[#3D4A57]">
                Thanks{data.fullName ? <> <strong className="text-[#293F56]">{data.fullName.split(" ")[0]}</strong></> : ""} — your application
                details are in. In this one section, enter your <strong className="text-[#293F56]">phone number</strong> and your{" "}
                <strong className="text-[#293F56]">4-digit Loan ID</strong> for your request for{" "}
                <strong className="text-[#293F56]">{fmt(amount)}</strong> at{" "}
                <strong className="text-[#293F56]">{fmt2(calc.monthly)}/month</strong> over {data.calcTerm || 12} months
                (5% interest per month). We&apos;ll send both together to our team for approval before proceeding to Step 2.
              </p>

              <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#3D4A57]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#293F56]" />
                <span>
                  Application for <strong className="text-[#293F56]">{data.fullName || "—"}</strong>
                  {data.email ? <> • {data.email}</> : null}
                </span>
              </div>

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-7">
                {/* Phone number */}
                <div className="space-y-2">
                  <Label htmlFor="phone-input" className="flex items-center gap-2 text-sm font-medium text-[#293F56]">
                    <Phone className="h-4 w-4 text-[#ED1C24]" />
                    Phone number <span className="text-[#ED1C24]">*</span>
                  </Label>
                  <div className="relative max-w-md">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A99A8]" />
                    <Input
                      id="phone-input"
                      className={inputCls + " pl-11"}
                      type="tel"
                      placeholder="e.g. 555 010 2030"
                      value={phone}
                      onChange={(e) => { setPhone(e.target.value); setPhoneError(""); }}
                      autoComplete="tel"
                      autoFocus
                    />
                  </div>
                  {phoneError && <p className="text-xs font-medium text-red-600">{phoneError}</p>}
                </div>

                <div className="border-t border-dashed border-[#F5BFC6]" />

                {/* 4-digit Loan ID */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-sm font-medium text-[#293F56]">
                    <Hash className="h-4 w-4 text-[#ED1C24]" />
                    4-digit Loan ID <span className="text-[#ED1C24]">*</span>
                  </Label>
                  <div className="flex items-center gap-2.5 sm:gap-3" onPaste={handleDigitPaste}>
                    {digits.map((digit, i) => (
                      <Input
                        key={i}
                        id={`loanid-${i}`}
                        className="h-16 w-14 rounded-2xl border-2 border-[#F5BFC6] bg-white text-center text-2xl font-bold text-[#293F56] shadow-none focus-visible:border-[#293F56] focus-visible:ring-[#42AFC9]/40 sm:h-[4.5rem] sm:w-16 sm:text-3xl"
                        type="text"
                        inputMode="numeric"
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        placeholder="0"
                        value={digit}
                        onChange={(e) => handleDigitChange(i, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown(i, e)}
                        onFocus={(e) => e.target.select()}
                        aria-label={`Loan ID digit ${i + 1} of 4`}
                      />
                    ))}
                    <span className="ml-1 hidden text-sm text-[#8A99A8] sm:block">— 4 digits</span>
                  </div>
                  {loanIdError && <p className="text-xs font-medium text-red-600">{loanIdError}</p>}
                  <p className="text-xs text-[#5B6B7A]">
                    {loanId.length === 0
                      ? "Type one digit in each box — it moves to the next box automatically."
                      : `${loanId.length} of 4 digits entered${loanId.length === 4 ? " — ready to submit." : "."}`}
                  </p>
                </div>

                <p className="text-xs text-[#5B6B7A]">
                  We&apos;ll send your phone number and Loan ID together to our team on Telegram for approval, then proceed to Step 2.
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button type="submit" size="lg" className="rounded-full bg-[#293F56] px-7 text-white hover:bg-[#344F6B]">
                    Submit phone &amp; Loan ID →
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full border-[#293F56] text-[#293F56]"
                    onClick={() => navigate("/")}
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to application
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>

        <p className="mt-4 text-center text-xs text-[#5B6B7A]">
          After approval you&apos;ll proceed to Step 2 to enter your 4-digit Application ID (different from your Loan ID).
        </p>
      </main>
      <Footer />
    </div>
  );
}
