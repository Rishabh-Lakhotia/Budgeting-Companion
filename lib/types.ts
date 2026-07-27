export type AccountType = "cash" | "bank" | "credit" | "ewallet";

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
};

export type Transaction = {
  id: string;
  type: "expense" | "income" | "transfer" | "credit_payment";
  amount: number;
  date: string;
  description: string;
  category?: string;
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  creditAccountId?: string;
};

export type FinanceState = {
  currency: string;
  monthlyBudget: number;
  accounts: Account[];
  transactions: Transaction[];
  preferences: {
    defaultExpenseAccountId?: string;
    merchantCategories: Record<string, string>;
  };
};
