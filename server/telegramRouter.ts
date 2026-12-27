import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "./_core/trpc";
import {
  createLoanApplication,
  updateLoanApplication,
  getLoanApplication,
} from "./db";
import {
  isTelegramConfigured,
  sendPhoneApproval,
  sendAppIdApproval,
  sendPhoneAndLoanIdApproval,
} from "./telegram";

const appData = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  dob: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  postcode: z.string().optional(),
  employer: z.string().optional(),
  jobTitle: z.string().optional(),
  employmentType: z.string().optional(),
  yearsEmployed: z.string().optional(),
  monthlyIncome: z.string().optional(),
  loanAmount: z.string().optional(),
  loanPurpose: z.string().optional(),
  calcAmount: z.number().optional(),
  calcTerm: z.number().optional(),
});

export const telegramRouter = router({
  startApplication: publicProcedure.input(appData).mutation(async ({ input }) => {
    const id = await createLoanApplication({
      fullName: input.fullName ?? null,
      email: input.email ?? null,
      dob: input.dob ?? null,
      address: input.address ?? null,
      city: input.city ?? null,
      postcode: input.postcode ?? null,
      employer: input.employer ?? null,
      jobTitle: input.jobTitle ?? null,
      employmentType: input.employmentType ?? null,
      yearsEmployed: input.yearsEmployed ?? null,
      monthlyIncome: input.monthlyIncome ?? null,
      loanAmount: input.loanAmount ?? null,
      loanPurpose: input.loanPurpose ?? null,
      calcAmount: input.calcAmount ?? null,
      calcTerm: input.calcTerm ?? null,
      phoneStatus: "pending",
      appIdStatus: "pending",
    });
    return { id };
  }),

  submitPhone: publicProcedure
    .input(z.object({ id: z.number(), phone: z.string().min(1) }))
    .mutation(async ({ input }) => {
      if (!isTelegramConfigured()) {
        // Demo fallback: no bot configured yet — approve so flow can be tested.
        await updateLoanApplication(input.id, { phone: input.phone, phoneStatus: "approved" });
        return { telegram: false as const };
      }
      await updateLoanApplication(input.id, { phone: input.phone, phoneStatus: "pending" });
      const app = await getLoanApplication(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      const sent = await sendPhoneApproval(app);
      await updateLoanApplication(input.id, {
        phoneChatId: sent.chatId,
        phoneMessageId: sent.messageId,
      });
      return { telegram: true as const };
    }),

  // Combined Step 1: phone number + 4-digit Loan ID in one section, one approval.
  // The Loan ID is stored in its own loanId column — Step 2's Application ID
  // (appId / appIdStatus) is separate and untouched here.
  submitPhoneAndLoanId: publicProcedure
    .input(z.object({ id: z.number(), phone: z.string().min(1), appId: z.string().length(4) }))
    .mutation(async ({ input }) => {
      if (!isTelegramConfigured()) {
        await updateLoanApplication(input.id, {
          phone: input.phone,
          loanId: input.appId,
          phoneStatus: "approved",
        });
        return { telegram: false as const };
      }
      await updateLoanApplication(input.id, {
        phone: input.phone,
        loanId: input.appId,
        phoneStatus: "pending",
      });
      const app = await getLoanApplication(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      const sent = await sendPhoneAndLoanIdApproval(app);
      await updateLoanApplication(input.id, {
        phoneChatId: sent.chatId,
        phoneMessageId: sent.messageId,
      });
      return { telegram: true as const };
    }),

  // Step 2: separate 4-digit Application ID (different from the Step 1 Loan ID),
  // with its own Telegram Approve / Reject.
  submitAppId: publicProcedure
    .input(z.object({ id: z.number(), appId: z.string().length(4) }))
    .mutation(async ({ input }) => {
      if (!isTelegramConfigured()) {
        await updateLoanApplication(input.id, { appId: input.appId, appIdStatus: "approved" });
        return { telegram: false as const };
      }
      await updateLoanApplication(input.id, { appId: input.appId, appIdStatus: "pending" });
      const app = await getLoanApplication(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      const sent = await sendAppIdApproval(app);
      await updateLoanApplication(input.id, {
        appIdChatId: sent.chatId,
        appIdMessageId: sent.messageId,
      });
      return { telegram: true as const };
    }),

  phoneStatus: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const app = await getLoanApplication(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      return { status: app.phoneStatus };
    }),

  appIdStatus: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const app = await getLoanApplication(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      return { status: app.appIdStatus };
    }),
});
