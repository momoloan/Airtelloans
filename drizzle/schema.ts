import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  /** Current Manus team role, separate from this site's role. */
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const loanApplications = mysqlTable("loanApplications", {
  id: int("id").autoincrement().primaryKey(),
  fullName: varchar("fullName", { length: 255 }),
  email: varchar("email", { length: 320 }),
  dob: varchar("dob", { length: 32 }),
  address: text("address"),
  city: varchar("city", { length: 128 }),
  postcode: varchar("postcode", { length: 32 }),
  employer: varchar("employer", { length: 255 }),
  jobTitle: varchar("jobTitle", { length: 255 }),
  employmentType: varchar("employmentType", { length: 64 }),
  yearsEmployed: varchar("yearsEmployed", { length: 32 }),
  monthlyIncome: varchar("monthlyIncome", { length: 64 }),
  loanAmount: varchar("loanAmount", { length: 64 }),
  loanPurpose: varchar("loanPurpose", { length: 128 }),
  calcAmount: int("calcAmount"),
  calcTerm: int("calcTerm"),
  phone: varchar("phone", { length: 64 }),
  phoneStatus: mysqlEnum("phoneStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  phoneChatId: varchar("phoneChatId", { length: 64 }),
  phoneMessageId: int("phoneMessageId"),
  loanId: varchar("loanId", { length: 16 }),
  appId: varchar("appId", { length: 16 }),
  appIdStatus: mysqlEnum("appIdStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  appIdChatId: varchar("appIdChatId", { length: 64 }),
  appIdMessageId: int("appIdMessageId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LoanApplication = typeof loanApplications.$inferSelect;
export type InsertLoanApplication = typeof loanApplications.$inferInsert;
