export type LoanApplicationData = {
  fullName: string;
  email: string;
  dob: string;
  address: string;
  city: string;
  postcode: string;
  employer: string;
  jobTitle: string;
  employmentType: string;
  yearsEmployed: string;
  monthlyIncome: string;
  loanAmount: string;
  loanPurpose: string;
  phone: string;
  loanId: string;
  appId: string;
  calcAmount: number;
  calcTerm: number;
  serverId?: number;
};

export const emptyApplication: LoanApplicationData = {
  fullName: "",
  email: "",
  dob: "",
  address: "",
  city: "",
  postcode: "",
  employer: "",
  jobTitle: "",
  employmentType: "Full-time",
  yearsEmployed: "",
  monthlyIncome: "",
  loanAmount: "10000",
  loanPurpose: "",
  phone: "",
  loanId: "",
  appId: "",
  calcAmount: 10000,
  calcTerm: 12,
  serverId: undefined,
};

const KEY = "loanApplication";

export function loadApplication(): LoanApplicationData {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return { ...emptyApplication };
    const parsed = { ...emptyApplication, ...JSON.parse(raw) };
    // Terms are chosen from a 1-12 month dropdown; clamp any older saved value.
    parsed.calcTerm = Math.min(12, Math.max(1, parsed.calcTerm || 12));
    return parsed;
  } catch {
    return { ...emptyApplication };
  }
}

export function saveApplication(data: LoanApplicationData) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors (private mode etc.)
  }
}

export function clearApplication() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

export const MONTHLY_RATE = 0.05;

export function calcLoan(principal: number, months: number) {
  const r = MONTHLY_RATE;
  const n = Math.max(1, months);
  const p = Math.max(0, principal);
  const factor = Math.pow(1 + r, n);
  const monthly = p === 0 ? 0 : (p * r * factor) / (factor - 1);
  const total = monthly * n;
  return {
    monthly,
    total,
    interest: total - p,
    principal: p,
    firstInterest: p * r,
    firstPrincipal: monthly - p * r,
  };
}

export function fmt(n: number) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function fmt2(n: number) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
