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

Deskora now includes a public landing page, account creation and sign-in, a protected support workspace, and a demo plan checkout with account-specific trial countdowns. The workplace requirements follow the [Group 1 Trello board](https://trello.com/b/I5VP4aJr/group-1): shared inbox, customer request intake, agent replies, status updates, search, channel filtering, customer history, and plan comparison.

### Run locally

Run `python3 server.py` on macOS or `python server.py` on Windows from the project folder. Open [Sign in](http://localhost:8000/login.html). Check the authentication mode printed in the terminal. Restart the server after changing the configuration.

#### Supabase Auth

Enable the Email provider in Supabase. Keep the shared project’s Site URL pointed at the hosted app. Use `http://localhost:8000` as the Site URL only for a dedicated local project. Add these two settings to the ignored `.env` file next to `server.py` on each developer's machine. Replace both placeholders with values for the same project.

```dotenv
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_<your-public-key>
```

Use the publishable key only. Keep database passwords, secret keys and service role keys out of the application. If either setting is present, authentication uses Supabase exclusively. A missing or invalid value results in an error.

Sign in with an existing confirmed user or choose **Create account**. If confirmation is required, follow the email link and sign in. Supabase's [default email service](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients and volume. Configure SMTP for external recipients.

Supabase stores identities. The server keeps an expiring Deskora session in memory for up to one hour or until logout or restart. Each user has a separate inbox on each installation, keyed by project and user ID. Company names are display labels. Tickets and demo subscriptions remain in local SQLite; subscription records are keyed to the authenticated user ID. Sharing an inbox across devices and employee invitations require further work.

#### Password recovery with Supabase

In Supabase, add `http://localhost:8000/reset-password.html` to the allowed Redirect URLs under Authentication → URL Configuration. Keep the standard reset email template with `{{ .ConfirmationURL }}`. This callback is configured for local development.

With the server running, open [Sign in](http://localhost:8000/login.html) and select **Forgot your password?**. Enter a confirmed test account's email. Open the latest email link in the same browser profile on the same computer. The browser keeps a proof key in an HTTP-only cookie. Opening the link on a phone or in a different browser will not work.

After the link is verified, you have up to 10 minutes to choose a new password. If the link expires or the server restarts, request another link. After a successful reset, check that you can sign in with the new password and the previous password fails. This server clears the user's active Deskora sessions. Other running Deskora servers may retain their local sessions for up to one hour.

#### SQLite demo

Leave both Supabase variables unset to use the local demo. The server creates `deskora.sqlite3` and seeds example conversations on first run. Choose **Use demo account** on the login page. Only use synthetic data in this mode.

#### Demo plan checkout

Choose a plan on the landing page or in **Plans & billing** to open `/payment.html`. Sign in or create an account before continuing. Once signed in, select the card, Visa, or PayPal demo option and complete the checkout to start that account's 14-day trial. The server stores the plan, payment-method label, start time, end time, and demo provider in SQLite. For a subscribed account, **Plans & billing** replaces the plan cards with its selected plan, trial dates, demo payment method, empty invoice state, no-charge notice, and live months/days/hours/minutes/seconds countdown. Growth also highlights its top-plan benefits beside the Starter switch option. A plan change during an active trial keeps the original end time, and an expired trial cannot be restarted for the same account.

This is a local checkout simulation, not a payment integration. **Complete demo checkout** does not charge or schedule a charge; the PayPal choice does not open PayPal. The **Fill fake card details** button fills browser-only sample values. The browser sends only the selected plan and demo method to Deskora; card number, expiry, and security code are never sent to the server or stored. Real card entry must use a payment provider's hosted or tokenized fields. Provider credentials, approval/return flow, signed webhooks, billing reminders, cancellations, refunds, payment recovery, and subscription access enforcement still need implementation before a live launch.

#### Authentication checks

Run `python3 -m unittest discover -s tests -v`. These tests simulate Supabase and use temporary databases. They also verify that accounts with the same company name cannot run tone checks on each other’s tickets. Run `python3 -B -m unittest -v test_tone` for the separate tone tests. To verify your actual project, confirm the terminal shows `Authentication: Supabase`, sign in with a confirmed test user, reload the workspace and sign out. Reopening `/workspace.html` should return you to sign-in.

### Gemini reply suggestions

Set `GEMINI_API_KEY` in the environment before starting the server. Never put the key in source files or commit it. Optionally set `GEMINI_MODEL`; the default is `gemini-3.5-flash-lite` for faster reply drafts.

```powershell
$env:GEMINI_API_KEY = '<your Gemini API key>'
python server.py
```

In an open ticket, choose **Suggest reply**. Deskora sends the ticket subject and conversation to Gemini and validates a structured JSON draft containing a suggested reply, language, tone and short agent note. Review it and choose **Add draft to reply** to place it in the composer. The agent must still review it and press **Send**; generation never sends or saves a message. If the key is missing, Gemini is slow or the request fails, Deskora shows a recoverable error and the normal reply composer remains available.

Workspace APIs require a signed-in session. The WhatsApp and email items are sample inbox conversations; external channel delivery, real payment processing, and production deployment/monitoring still need provider credentials and deployment configuration.

### AI Tone Check

Set `GEMINI_API_KEY` in the server environment or add a line in the form `GEMINI_API_KEY=your_key_here` to the ignored `.env` beside `server.py`. Restart the server. Both AI tools use the same optional `GEMINI_MODEL`. Environment variables take precedence.

Write up to 8,000 characters in an open ticket and click **Check tone**. Only the unsent draft goes to Gemini for this check. Review the explanation and rating (**Professional**, **Needs Improvement** or **Unprofessional**). For the latter two, choose **Use improved reply** or **Keep original**. Editing clears the review. Confirm language, meaning, facts and commitments before pressing **Send reply**. A failed check leaves manual replies available.

Run `python -B -m unittest -v test_tone` with Python 3.11+ for isolated, mocked tests. For a live check, try a polite thank-you, a rude demand, a neutral update, a long draft with a reference number, Arabic and Turkish. Verify the wording and numbers in each revision and confirm the thread stays unchanged until you send.

## Build plan and acceptance

1. **Main page:** explain Deskora, show the shared inbox preview, channels, plans, and clear sign-up/sign-in actions. Follow the visual direction of [Steep](https://steep.app/) with editorial type, a spacious layout, layered product preview, and reduced-motion-aware 3D hover and entrance transitions.
2. **Login page:** offer sign-in, account creation and email recovery with Supabase, validate inputs, show useful errors, keep password fields accessible, and redirect into the workspace after successful authentication.
3. **Workplace:** require a session; show the message index in one inbox, filter by channel/status and search customer or message text, inspect customer history, submit requests, reply, and resolve/reopen tickets. Demo checkout saves a per-user plan and 14-day trial to the local backend.
4. **Backend:** authenticate through Supabase when configured, keep workspace data scoped to its owner and support the standalone SQLite demo.
5. **Acceptance checks:** create a workspace; sign in/out; confirm direct workspace access redirects when signed out; verify tickets, replies, status changes, request submission and the plan/trial countdown survive reload; check mobile and reduced-motion presentation. Production launch additionally needs live email/WhatsApp providers, payment provider setup, secure deployment, monitoring, and load testing against the Trello 10,000-ticket and 99.9% availability targets.
