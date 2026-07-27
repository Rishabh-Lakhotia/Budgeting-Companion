import { Account, FinanceState, Transaction } from "./types";

export const defaultState: FinanceState = {
  currency: "SGD",
  monthlyBudget: 0,
  accounts: [
    { id: "cash", name: "Cash Wallet", type: "cash", openingBalance: 0 },
    { id: "bank", name: "Main Bank", type: "bank", openingBalance: 0 }
  ],
  transactions: [],
  preferences: { defaultExpenseAccountId: "bank", merchantCategories: {} }
};

export function balanceOf(state: FinanceState, accountId: string): number {
  const account = state.accounts.find(a => a.id === accountId);
  if (!account) return 0;

  if (account.type === "credit") {
    let owed = account.openingBalance;
    for (const t of state.transactions) {
      if (t.type === "expense" && t.accountId === accountId) owed += t.amount;
      if (t.type === "credit_payment" && t.creditAccountId === accountId) owed -= t.amount;
    }
    return owed;
  }

  let value = account.openingBalance;
  for (const t of state.transactions) {
    if (t.type === "expense" && t.accountId === accountId) value -= t.amount;
    if (t.type === "income" && t.accountId === accountId) value += t.amount;
    if (t.type === "transfer") {
      if (t.fromAccountId === accountId) value -= t.amount;
      if (t.toAccountId === accountId) value += t.amount;
    }
    if (t.type === "credit_payment" && t.accountId === accountId) value -= t.amount;
  }
  return value;
}

export function netWorth(state: FinanceState): number {
  const assets = state.accounts
    .filter(a => a.type !== "credit")
    .reduce((sum, a) => sum + balanceOf(state, a.id), 0);
  const debt = state.accounts
    .filter(a => a.type === "credit")
    .reduce((sum, a) => sum + balanceOf(state, a.id), 0);
  return assets - debt;
}

export function monthExpenses(state: FinanceState, month: string): Transaction[] {
  return state.transactions.filter(t => t.type === "expense" && t.date.startsWith(month));
}

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}
