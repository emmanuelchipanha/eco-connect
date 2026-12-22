# ECO CONNECT — AI VSLA Data Analyst

This Supabase Edge Function calls Vercel AI Gateway from the server. The gateway key is never placed in Vite/browser code.

## Configure once in Supabase

1. Create an AI Gateway API key in the Vercel AI Gateway dashboard.
2. In the Supabase project terminal/CLI, set the key as an Edge Function secret:

   `supabase secrets set AI_GATEWAY_API_KEY=YOUR_KEY`

3. Optional model override (default is `openai/gpt-4.1-mini`):

   `supabase secrets set AI_GATEWAY_MODEL=provider/model-slug`

4. Deploy:

   `supabase functions deploy eco-ai-analyst`

5. Ensure the function has JWT verification enabled (default Supabase function behavior). It also independently validates the caller's JWT and active `eco_profiles` record.

## Data handling

- The function is read-only and never writes to financial tables.
- The browser sends aggregated group/system statistics, not member names, phone numbers, emails or bank account numbers.
- An uploaded `.xlsx` is summarized locally in the browser. The AI receives sheet names, row counts, numeric aggregates, category frequencies and sheet names, row counts, numeric aggregates and category frequencies. Avoid uploading confidential or personally identifying data.
- The Edge Function limits question length and context size and checks that the caller has an active ECO CONNECT profile.
- AI output is decision support. Verify important calculations against official records.
