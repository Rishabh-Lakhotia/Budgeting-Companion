import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";
import { FinanceState, Transaction } from "@/lib/types";
import { balanceOf, monthExpenses, netWorth, newId } from "@/lib/finance";

export const runtime = "nodejs";

type ToolCall = {
  name: string;
  arguments: string;
};

const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",
    name: "add_expense",
    description:
      "Record a completed expense only after the amount, account, description, category, and date are known.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        amount: { type: "number" },
        description: { type: "string" },
        category: { type: "string" },
        account_id: { type: "string" },
        date: { type: "string", description: "Date in YYYY-MM-DD format" },
      },
      required: ["amount", "description", "category", "account_id", "date"],
    },
  },
  {
    type: "function",
    name: "add_income",
    description:
      "Record income only after the amount, destination account, description, and date are known.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        amount: { type: "number" },
        description: { type: "string" },
        account_id: { type: "string" },
        date: { type: "string", description: "Date in YYYY-MM-DD format" },
      },
      required: ["amount", "description", "account_id", "date"],
    },
  },
  {
    type: "function",
    name: "transfer_money",
    description:
      "Transfer money between two non-credit accounts after both accounts and the amount are known.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        amount: { type: "number" },
        from_account_id: { type: "string" },
        to_account_id: { type: "string" },
        date: { type: "string", description: "Date in YYYY-MM-DD format" },
        description: { type: "string" },
      },
      required: [
        "amount",
        "from_account_id",
        "to_account_id",
        "date",
        "description",
      ],
    },
  },
  {
    type: "function",
    name: "get_finance_summary",
    description:
      "Calculate account balances, net worth, spending, category totals, and budget position for a month.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        month: {
          type: "string",
          description: "Month in YYYY-MM format",
        },
      },
      required: ["month"],
    },
  },
];

function executeTool(state: FinanceState, call: ToolCall) {
  const args = JSON.parse(call.arguments) as Record<string, unknown>;
  const next: FinanceState = structuredClone(state);

  if (call.name === "add_expense") {
    const transaction: Transaction = {
      id: newId(),
      type: "expense",
      amount: Number(args.amount),
      description: String(args.description),
      category: String(args.category),
      accountId: String(args.account_id),
      date: String(args.date),
    };

    next.transactions.push(transaction);

    return {
      state: next,
      output: { success: true, transaction },
      action: `Recorded expense: ${transaction.description} — ${transaction.amount}`,
    };
  }

  if (call.name === "add_income") {
    const transaction: Transaction = {
      id: newId(),
      type: "income",
      amount: Number(args.amount),
      description: String(args.description),
      accountId: String(args.account_id),
      date: String(args.date),
    };

    next.transactions.push(transaction);

    return {
      state: next,
      output: { success: true, transaction },
      action: `Recorded income: ${transaction.description} — ${transaction.amount}`,
    };
  }

  if (call.name === "transfer_money") {
    const transaction: Transaction = {
      id: newId(),
      type: "transfer",
      amount: Number(args.amount),
      description: String(args.description),
      fromAccountId: String(args.from_account_id),
      toAccountId: String(args.to_account_id),
      date: String(args.date),
    };

    next.transactions.push(transaction);

    return {
      state: next,
      output: { success: true, transaction },
      action: `Transferred ${transaction.amount} between accounts`,
    };
  }

  if (call.name === "get_finance_summary") {
    const month = String(args.month);
    const expenses = monthExpenses(next, month);
    const categories: Record<string, number> = {};

    for (const transaction of expenses) {
      const category = transaction.category || "Miscellaneous";
      categories[category] =
        (categories[category] || 0) + transaction.amount;
    }

    return {
      state: next,
      output: {
        netWorth: netWorth(next),
        balances: Object.fromEntries(
          next.accounts.map((account) => [
            account.name,
            balanceOf(next, account.id),
          ]),
        ),
        monthlySpending: expenses.reduce(
          (total, transaction) => total + transaction.amount,
          0,
        ),
        monthlyBudget: next.monthlyBudget,
        categories,
      },
      action: "Calculated your finance summary",
    };
  }

  throw new Error(`Unknown tool: ${call.name}`);
}

function buildConversationTranscript(
  history: Array<{ role?: unknown; content?: unknown }>,
  message: string,
): string {
  const priorMessages = history
    .filter(
      (item) =>
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string",
    )
    .map((item) => {
      const speaker = item.role === "assistant" ? "Assistant" : "User";
      return `${speaker}: ${String(item.content)}`;
    })
    .join("\n");

  return priorMessages
    ? `Recent conversation:\n${priorMessages}\n\nCurrent user message:\n${message}`
    : message;
}

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY is not configured in Vercel." },
        { status: 500 },
      );
    }

    const body = (await request.json()) as {
      message?: unknown;
      state?: FinanceState;
      history?: Array<{ role?: unknown; content?: unknown }>;
    };

    if (typeof body.message !== "string" || !body.message.trim()) {
      return NextResponse.json(
        { error: "A message is required." },
        { status: 400 },
      );
    }

    if (!body.state) {
      return NextResponse.json(
        { error: "Finance state is required." },
        { status: 400 },
      );
    }

    const state = body.state;
    const history = Array.isArray(body.history) ? body.history : [];
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const today = new Date().toISOString().slice(0, 10);

    const instructions = `
You are Finance Companion, an agentic personal finance assistant.

Today is ${today}.
The user's currency is ${state.currency}.
Monthly budget: ${state.monthlyBudget}.

Available accounts:
${JSON.stringify(
  state.accounts.map((account) => ({
    id: account.id,
    name: account.name,
    type: account.type,
    balance: balanceOf(state, account.id),
  })),
)}

Rules:
- Use the provided tools to record expenses, record income, transfer money, and calculate finance summaries.
- Never invent an amount, account, date, or transfer destination.
- Ask one concise follow-up question when required information is missing or ambiguous.
- Infer a sensible spending category only when it is clear.
- Use account IDs exactly as listed above.
- Record credit-card purchases with add_expense using the credit account ID.
- Clearly confirm every completed action.
- Do not claim to be a licensed financial, tax, legal, or debt professional.
`.trim();

    let currentState = state;
    const actions: string[] = [];

    let response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5-mini",
      instructions,
      input: buildConversationTranscript(history, body.message.trim()),
      tools,
      tool_choice: "auto",
    });

    for (let round = 0; round < 4; round += 1) {
      const calls = response.output.filter(
        (item): item is OpenAI.Responses.ResponseFunctionToolCall =>
          item.type === "function_call",
      );

      if (calls.length === 0) {
        break;
      }

      const toolOutputs: OpenAI.Responses.ResponseInputItem[] = [];

      for (const call of calls) {
        const result = executeTool(currentState, {
          name: call.name,
          arguments: call.arguments,
        });

        currentState = result.state;
        actions.push(result.action);

        toolOutputs.push({
          type: "function_call_output",
          call_id: call.call_id,
          output: JSON.stringify(result.output),
        });
      }

      response = await client.responses.create({
        model: process.env.OPENAI_MODEL || "gpt-5-mini",
        instructions,
        previous_response_id: response.id,
        input: toolOutputs,
        tools,
        tool_choice: "auto",
      });
    }

    return NextResponse.json({
      reply: response.output_text || "Done.",
      state: currentState,
      actions,
    });
  } catch (error) {
    console.error("Finance agent error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The finance agent request failed.",
      },
      { status: 500 },
    );
  }
}
