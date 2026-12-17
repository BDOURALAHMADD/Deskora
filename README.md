Team: Deskora Stars
## Ahmed Abazaid
Role: Technical Leads
Task: (6) [Must] As a support agent, I want to have an index that displays the messages
## Dogan Altinci
Role: Frontend Developer ,Feature I want to own: Subscription Plans Comparison & Free Trial
## Bdour Alahmad
Role: Frontend Developer
Feature I want to own: Customer support request form
## Ahmed Kewan
Role , Feature I want to own

## Deskora

Deskora now includes a public landing page, account creation and sign-in, and a protected support workspace. The workplace requirements follow the [Group 1 Trello board](https://trello.com/b/I5VP4aJr/group-1): shared inbox, customer request intake, agent replies, status updates, search, channel filtering, customer history, and plan comparison/trial selection.

### Run locally

Requires Python 3. Run `python server.py`, then open `http://localhost:8000` in your browser. The server creates `deskora.sqlite3` locally and seeds sample conversations on first run. Use **Create account** to make a workspace, or use the seeded demo login:

- Email: `admin@deskora.local`
- Password: `Deskora2026!`

### Gemini reply suggestions

Set `GEMINI_API_KEY` in the environment before starting the server. Never put the key in source files or commit it. Optionally set `GEMINI_MODEL`; the default is `gemini-3.5-flash-lite` for faster reply drafts.

```powershell
$env:GEMINI_API_KEY = '<your Gemini API key>'
python server.py
```

In an open ticket, choose **Suggest reply**. Deskora sends the ticket subject and conversation to Gemini and validates a structured JSON draft containing a suggested reply, language, tone and short agent note. Review it and choose **Add draft to reply** to place it in the composer. The agent must still review it and press **Send**; generation never sends or saves a message. If the key is missing, Gemini is slow or the request fails, Deskora shows a recoverable error and the normal reply composer remains available.

The backend stores accounts, customer requests, messages, ticket statuses, and trial selections in SQLite. Passwords are salted and hashed; workplace APIs require a signed-in session and ticket queries are scoped to that account's company. The WhatsApp and email items are sample inbox conversations; external channel delivery, payment processing, password recovery, and production deployment/monitoring still need provider credentials and deployment configuration.

### AI Tone Check

Set `GEMINI_API_KEY` in the server environment or add a line in the form `GEMINI_API_KEY=your_key_here` to the ignored `.env` beside `server.py`. Restart the server. Both AI tools use the same optional `GEMINI_MODEL`. Environment variables take precedence.

Write up to 8,000 characters in an open ticket and click **Check tone**. Only the unsent draft goes to Gemini for this check. Review the explanation and rating (**Professional**, **Needs Improvement** or **Unprofessional**). For the latter two, choose **Use improved reply** or **Keep original**. Editing clears the review. Confirm language, meaning, facts and commitments before pressing **Send reply**. A failed check leaves manual replies available.

Run `python -B -m unittest -v test_tone` with Python 3.11+ for isolated, mocked tests. For a live check, try a polite thank-you, a rude demand, a neutral update, a long draft with a reference number, Arabic and Turkish. Verify the wording and numbers in each revision and confirm the thread stays unchanged until you send.

## Build plan and acceptance

1. **Main page:** explain Deskora, show the shared inbox preview, channels, plans, and clear sign-up/sign-in actions. Follow the visual direction of [Steep](https://steep.app/) with editorial type, a spacious layout, layered product preview, and reduced-motion-aware 3D hover and entrance transitions.
2. **Login page:** offer sign-in and account creation, validate inputs, show useful errors, keep password fields accessible, and redirect into the workspace after successful authentication.
3. **Workplace:** require a session; show the message index in one inbox, filter by channel/status and search customer or message text, inspect customer history, submit requests, reply, and resolve/reopen tickets. Plan selection is saved to the demo backend.
4. **Backend:** persist account, tenant, customer, ticket, message, and trial data in SQLite; hash passwords and scope workspace API operations by company. Seed a demo tenant for first-run exploration.
5. **Acceptance checks:** create a workspace; sign in/out; confirm direct workspace access redirects when signed out; verify tickets, replies, status changes, request submission and plan selection survive reload; check mobile and reduced-motion presentation. Production launch additionally needs live email/WhatsApp providers, payment provider setup, secure deployment, monitoring, and load testing against the Trello 10,000-ticket and 99.9% availability targets.
