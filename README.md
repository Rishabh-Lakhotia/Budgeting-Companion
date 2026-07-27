# Finance Companion Agent

A mobile-installable agentic personal finance application using Next.js and the OpenAI Responses API.

## What makes it agentic

The model can decide whether to:

- ask for missing information
- record an expense
- record income
- transfer funds
- inspect account balances
- calculate monthly spending and budget position
- answer conversational finance questions

The model does not directly modify browser data. It calls server-side finance tools, and those tools return an updated state to the phone.

## Current architecture

- Next.js mobile PWA frontend
- OpenAI Responses API agent
- Function tools for finance actions
- OpenAI audio transcription endpoint
- Browser localStorage for the first private prototype
- Vercel-compatible backend routes
- No API key exposed to the phone

## Setup

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add your OpenAI API key.
4. Run:

```bash
npm install
npm run dev
```

5. Open `http://localhost:3000`.

## Deploy to Vercel

1. Create a GitHub repository and upload this project.
2. Import that repository into Vercel.
3. Add these environment variables in Vercel:

```text
OPENAI_API_KEY=your_key
OPENAI_MODEL=gpt-5-mini
```

4. Deploy.
5. Open the Vercel URL on your phone.
6. Add it to the home screen.

## Example agent commands

- `Spent $18 on dinner using Cash Wallet`
- `I paid $42 for groceries with Main Bank`
- `Received $500 salary into Main Bank`
- `Move $100 from Main Bank to Cash Wallet`
- `How much money do I have?`
- `Where did most of my money go this month?`

## Security

The OpenAI key only exists on the server. Never place it in frontend code or commit `.env.local` to GitHub.

## Important production upgrade

The current prototype stores finance data in browser localStorage. For multi-device sync, authentication, reliable persistence, and scheduled proactive alerts, replace localStorage with Supabase or another secure database.

Recommended next production tables:

- users
- accounts
- transactions
- recurring_rules
- budgets
- merchant_preferences
- agent_memories

## Not included yet

- Authentication
- Cloud database
- Receipt OCR
- Scheduled notifications
- Bank integrations
- Shared accounts
- Automatic background monitoring

Those require additional services and security work.


## Fixed build

This package includes a corrected Responses API input implementation for strict TypeScript builds on Vercel.
