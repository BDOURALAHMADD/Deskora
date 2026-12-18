# Deskora agent guide

## 1. Product

Deskora is a local demonstration of a shared customer support inbox. A team can record requests, read conversation threads, write replies and track which tickets still need attention. The public site explains the product and compares Starter and Growth plans. A signed-in workspace stores the team's work in SQLite.

Treat this as a demo with persistent local data. The landing page illustrates the intended experience. Check the browser scripts and server handlers before treating a marketing claim or a README acceptance target as implemented.

## 2. Users & Channels

- **Visitors** can explore features, compare plans, sign in or create a workspace account.
- **Support agents** work with tickets associated with their account's company. Signup assigns the `admin` role. The handlers do not enforce separate admin and agent permissions.
- **Customers** are the people named in requests. The app stores their names and email addresses. There is no separate customer login or anonymous submission endpoint.

The three channel values are exactly `Web form`, `Email` and `WhatsApp`. The request form defaults to `Web form` and lets a signed-in user select any of the three. The public **Submit a request** link targets `/workspace.html#request`. Signed-out visitors must authenticate first. If the dialog is closed after sign-in, use **New request**.

Email and WhatsApp appear in sample conversations and filters. Choosing either label records the source locally. Deskora does not read from a mailbox, receive provider events or deliver replies externally.

## 3. What Exists Now

### Pages and behavior

| Page | Working features |
| --- | --- |
| `/` or `/index.html` | Public feature and channel sections, illustrative analytics, plan comparison, FAQ, mobile navigation and links into authentication and the workspace. |
| `/login.html` | Sign in, autofill public test credentials, switch to account creation or open `?mode=signup` directly. Signup requires a name, company, unique email and password of at least eight characters. Successful authentication opens the workspace or a requested local path. |
| `/payment.html` | Shows the selected plan, requires sign-in or account creation before checkout, and offers demo card, Visa and PayPal choices. The fake card values stay in the browser and are never submitted. |
| `/workspace.html` | Session-protected page with Inbox, Customers and Plans & billing views, a request dialog, account details and sign-out. Billing shows the account’s plan, trial dates, demo payment method, empty invoice state, no-charge notice and live countdown in place of plan cards while a subscription exists. Growth also explains its top-plan benefits beside the Starter switch option. |

The inbox loads company tickets with their messages, newest update first. It initially shows open tickets. The browser filters by channel and status and searches customer name, email, subject and **latest message**. Earlier messages remain visible in the selected thread.

Agents can create a ticket with an initial customer message, save a manual reply, resolve the ticket and reopen it. The interface disables replies on resolved tickets. The Customers view groups loaded tickets by customer email and shows name, email, channel and ticket count. Search the inbox by email with **All statuses** selected to review related threads.

Open and awaiting-reply counts come from ticket data. Awaiting reply counts open tickets whose latest sender is the customer. The landing analytics, resolved-today and satisfaction figures, workspace greeting and agent name on reply bubbles use fixed demo content.

All pages use the shared light and dark theme toggle and theme preference. The landing page and checkout translate the interface between English and Arabic. The login page also has a language toggle. The workspace language toggle changes document language and direction while most text stays in English.

### Current implementation and planned work

| Area | Implemented | Planned or missing |
| --- | --- | --- |
| Authentication | Signup, login, logout, password hashing, session checks and signed-out redirects | Password recovery and persistent server sessions |
| Email and WhatsApp | Local channel labels, seeded examples and filtering | Live inbound and outbound provider integrations |
| AI-generated replies | Gemini returns a validated JSON draft with suggested reply, language, tone and short agent note. The agent must review and explicitly send it. Missing credentials, timeouts and provider errors leave the normal reply flow available. | Live provider behavior requires a valid `GEMINI_API_KEY`; generated drafts still need human judgment. |
| AI Tone Check | Developed by Bdour Alahmad. **Check tone** evaluates only the unsent reply. Agents can use a revision or keep their original. Only **Send reply** saves a message. | Verify language, facts and meaning before sending. |
| Conversation summaries | Full thread and latest-message preview | Generated conversation summaries |
| Message prioritization | Ticket priority is displayed and defaults to `Normal`. Tickets sort by update time. | Priority editing, automatic classification and priority-based ordering |
| Trials and billing | Signed-in demo checkout saves one Starter or Growth trial per account for 14 days. The workspace replaces plan cards with the chosen plan, dates, demo payment method, no-charge notice and a live months/days/hours/minutes/seconds countdown. Growth shows its benefits beside the Starter switch option. Changing plans does not restart the clock; expired trials cannot be restarted. Payment options and fake card values are demonstrations only. | Live provider checkout, recurring charges, payment recovery, cancellation and access enforcement |

The README lists 10,000 tickets and 99.9% availability as targets. The repository contains no load-test results or production monitoring that demonstrate those targets.

## 4. Tech & Structure

The application uses Python 3 standard-library modules, SQLite, HTML, CSS and plain browser JavaScript. There is no package installation, frontend build, framework or separate database service. All application files are in the repository root.

| Files | Responsibility |
| --- | --- |
| `server.py` | Starts a threaded HTTP server, serves static files, handles JSON requests, manages sessions, initializes and queries SQLite, and calls Gemini for structured reply suggestions. |
| `index.html`, `landing.js` | Public content, navigation, translations, theme selection and plan links into checkout. |
| `login.html`, `login.js` | Authentication forms, demo autofill, pending plan submission and redirects. |
| `payment.html`, `payment.js`, `payment.css` | Bilingual plan checkout, demo payment choices and account return flow. No card fields are sent to the server. |
| `workspace.html`, `workspace.js`, `billing.css` | Workspace markup, view switching, ticket rendering, filters, request and reply forms, human-reviewed AI drafts, status updates, customers, subscription details and trial countdown. |
| `theme.js` | Applies the stored theme or system preference, updates every page’s theme button and label, and listens for storage and language changes. The shared local storage key is `deskora-theme`. |
| `variables.css`, `styles.css`, `steep.css`, `design.css` | Loaded in this order. Shared design variables, base layouts, visual refinements and final page and theme overrides. Check the cascade across all four files. |
| `README.md`, `.gitignore` | Team notes, setup and acceptance goals. Git ignores Python caches, bytecode and the default local database. |

### Storage and access

`init()` creates missing tables and ensures the demo account exists. It seeds four Email and WhatsApp tickets when Northstar Studio has no tickets. Existing data can differ from a fresh database. The default file is `deskora.sqlite3` beside the server. Set `DESKORA_DB_PATH` before startup to use another file.

- `users` stores company, name, globally unique email, role, salt and PBKDF2-HMAC-SHA256 password hash.
- `customers` identifies a customer by the unique pair of company and email.
- `tickets` references a customer and stores company, subject, channel, status, priority and update time.
- `messages` references a ticket and stores sender (`customer` or `agent`), body and creation time. Threads are read in message ID order.
- `subscriptions` records the authenticated account key, company label, plan, demo payment-method label, provider placeholders, status, and trial start/end times. Trial state is per account, even where multiple accounts use the same company name.
- `trials` is a legacy table retained for existing local databases; new checkout records go to `subscriptions`.

The `deskora_session` HttpOnly cookie identifies an in-memory session. Restarting the server clears sessions while SQLite records persist. Company scope uses the company string entered at signup. Accounts entering the same company name can share data without membership verification. The server also serves files from the repository root. Keep the demo local and use synthetic data.

### JSON API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health`, `GET /api/me` | Return server status and the current user respectively. A signed-out user is `null`. |
| `POST /api/signup`, `POST /api/login`, `POST /api/logout` | Create an account and session, start a session or end it. |
| `GET /api/tickets`, `POST /api/tickets` | List company tickets or create one with `name`, `email`, `subject`, `message` and optional `channel`. |
| `POST /api/tickets/{id}/replies` | Save an agent reply using `body`. |
| `POST /api/tickets/{id}/ai-suggestion` | Return a validated Gemini JSON draft for a signed-in agent; never sends the draft. Requires `GEMINI_API_KEY`. |
| `POST /api/tickets/{id}/tone-check` | Check an open company ticket's draft `body` (up to 8,000 characters). Returns validated `tone`, `explanation` and `improved_reply`. |
| `PATCH /api/tickets/{id}/status` | Set `status` to `open` or `resolved`. |
| `POST /api/trial` | Start or update a demo trial with `plan`, `payment_method` (`card`, `visa` or `paypal`) and `demo_payment: true`. The server never accepts card details. |

Ticket and trial operations require a session. Ticket updates check both ticket ID and the signed-in user's company. Trial records use the authenticated user ID, keep the original 14-day end time after plan changes and reject a restart after expiration. The workspace remains available after expiration in this local demo; live billing and entitlement enforcement are not implemented.

## 5. How to Run & Test

Run these PowerShell commands from the repository root with Python 3 installed.

```powershell
python --version
python server.py
```

Open `http://localhost:8000/`. The server binds to `127.0.0.1:8000`. Opening the HTML files directly bypasses the API. Stop the server with Ctrl+C.

For an isolated test run, use this startup sequence instead of the default one. It creates a fresh database in the system temporary directory. Keep this terminal open to retain the path.

```powershell
$env:DESKORA_DB_PATH = Join-Path $env:TEMP ("deskora-" + [guid]::NewGuid().ToString() + ".sqlite3")
python server.py
```

Run `python -B -m unittest -v test_tone` with Python 3.11+ for isolated HTTP tests with mocked Gemini responses. For live tone checks, put `GEMINI_API_KEY` in the ignored root `.env` file and restart. The server allows only public page assets through its static handler. Follow the README tone checks with synthetic drafts.

With the server running, use a second PowerShell terminal at the repository root for these smoke checks.

```powershell
python -B -c "import server"
curl.exe -i http://localhost:8000/api/health
curl.exe -i http://localhost:8000/api/me
curl.exe -i http://localhost:8000/api/tickets
curl.exe -i http://localhost:8000/workspace.html
```

The import should exit silently. Expect health to return 200 with `ok` true and storage `sqlite`. Without cookies, expect 200 with a null user, 401 for tickets and 302 to login for the workspace. Health alone does not exercise database writes.

### Browser acceptance checks

1. In a signed-out browser, open the workspace directly and confirm the login redirect. Try an invalid password, then use **Use demo account** and **Sign in**. The demo email `admin@deskora.local` and password `Deskora2026!` are **public test credentials only**. Never reuse them for real accounts or production systems.
2. On a fresh database, confirm four sample tickets. Filter by Email and WhatsApp, search by subject, then clear filters. Check that the selected thread and customer details match.
3. Submit a **New request** with a unique subject and Web form channel. Check the initial message and Customers entry. Reply, reload and verify both messages. Resolve the ticket, find it under **Resolved**, reopen it and reload.
4. Select a plan from the landing page, sign in or create an account, choose a demo method, fill the fake card fields if using a card, and complete checkout. Confirm the workspace countdown is about 14 days and survives reload. Start a trial for a second account (including one with the same company label) and confirm it has a separate countdown. Change the first account's plan and confirm its end time does not reset; an expired trial cannot be restarted.
5. Check mobile layouts, keyboard navigation, both themes, right-to-left layout and reduced-motion preferences. Verify that controls remain readable and usable.

After an isolated run, stop the server and check saved demo subscriptions in the **original** terminal.

```powershell
python -B -c "import server; print([tuple(r) for r in server.connect().execute('SELECT account_key, company, plan, status, started_at, ends_at, payment_method, provider FROM subscriptions ORDER BY id')])"
Remove-Item Env:DESKORA_DB_PATH
```

The last command clears the environment override for that terminal. It leaves the test database in the temporary directory.

## 6. Team Workflow

### Deskora Stars

The README lists one assigned task and two preferred features. Confirm ownership before treating a preference as an assignment.

| Team member | Role | Task or stated interest |
| --- | --- | --- |
| Bdour Alahmad | Frontend Developer | Wants to own the customer support request form. |
| Ahmed Abazaid | Technical Lead | Task 6 requires a message index for support agents. |
| Dogan Altinci | Frontend Developer | Wants to own subscription plan comparison and the free trial. |
| Ahmed Kewan | Unspecified in the README | No responsibility listed. |

### Task branches and review

1. Before starting a task, check `git status --short --branch`. Preserve any work in progress. With a clean working tree, switch to `main` using `git switch main` and pull the latest changes using `git pull --ff-only origin main`.
2. Work on a separate branch. Use `git switch -c <task-branch>` for a new branch or `git switch <task-branch>` for an existing assignment. Replace the placeholder with the assigned name.
3. Work only on the assigned task. Review the diff, check untracked files and run the relevant tests before handing off.
4. Stage only task-related files. Review `git diff --cached` before committing. Write a short, specific commit message that starts with an action verb and names the change, such as `Document the demo sign-in steps`. Explain the reason in the commit body when needed.
5. Confirm the active branch with `git branch --show-current`. Push the assigned task branch with `git push -u origin <task-branch>`. Use `git push` for later updates after confirming the upstream branch.
6. Request review of the changes against `main`. Summarize the task, tests run and any remaining limitations. Address review feedback and repeat the relevant checks before merging.
7. Merge reviewed branches into `main` one at a time. Verify the result of each merge and check the next branch against the updated `main` before merging it.
8. After merging, switch back to `main` and run `git pull --ff-only origin main` to bring the updated branch into the local checkout.

## 7. Rules for the Agent

- Read `AGENTS.md` before starting any task. Ask for clarification when requirements are unclear. Explain the plan before modifying files.
- Never work directly on `main`. Make changes on the assigned task branch only.
- Never modify unrelated features.
- Never expose real passwords, API keys or personal data in code, documentation, logs, screenshots or messages.
- Update the documentation when functionality changes. Keep setup instructions, examples and test steps consistent with the application.
- Follow the current assignment's branch and file limits. If restricted to one branch, stay there and skip workflow steps that would switch branches or integrate changes. The team workflow does not authorize a commit, push or merge.
- Inspect the relevant HTML, scripts, styles and server handlers together. Preserve matching DOM selectors, API paths, JSON keys and channel and status values.
- Keep edits focused. Avoid reformatting entire compact files or adding dependencies for unrelated work.
- Preserve session checks, company-scoped queries, parameterized SQL, password hashing and escaping of customer-supplied text. Never rely on hidden controls alone for authorization.
- Protect local data. Use an isolated database for write tests. Do not reset an existing database, include it in version control or add real customer information or credentials.
- Check responsive layouts, theme contrast, keyboard access, language direction and reduced motion when changing the interface.
- Report the files changed, checks actually run and anything unverified. Distinguish sample content, implemented behavior and future work in documentation and handoffs.
