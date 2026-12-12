# Deskora v0

Deskora is a local support workspace. Use Node.js 22.13 or newer with built-in SQLite. Tested with Node.js 22.20. No package installation, API keys or separate database setup are needed.

## Run

From the project folder, run `node server.js` and open [Deskora](http://127.0.0.1:3000). Keep the terminal open. Press Ctrl+C to stop the server. Some Node versions print an experimental SQLite warning.

## Try the app

1. Open **Support form**. Submit a request with an email address. Repeat with WhatsApp and a phone number.
2. Open **Inbox**. Filter by channel and select the new conversation. Send a reply. The ticket moves to Pending.
3. Open **Tickets**, search for the subject and change the status to Resolved. Check the dashboard counts. The cards count all tickets and the charts show rolling 7 or 14 day periods.
4. Open **Plans** and start the 14-day Pro trial. Reload the page to see the saved end date. The plan returns to Free after expiry. Choosing another plan ends the trial. Each database gets one trial.
5. Run `node --test test.js` to check both channels, invalid inputs, replies, status changes, plans and persistence. The test creates and removes its own temporary database.

## How it works

- `public/index.html`, `public/style.css` and `public/app.js` provide the interface using standard HTML, CSS and JavaScript.
- `server.js` serves the files and a JSON API using Node's HTTP and SQLite modules.
- `deskora.sqlite` is created on first launch with 55 sample tickets. The tickets table holds customer details, channel and status. Messages link to a ticket by ID. The subscription table stores the workspace plan and trial end time. Git ignores this file.
- To start over, stop Deskora and rename the database file as a backup. Restart to create a new sample workspace.

This single-user demo has no login or access controls. Keep it local and use fictional customer details. The form simulates incoming messages. Replies stay in SQLite. Plans simulate billing and do not enforce seat limits. Refresh to see changes made in another tab.

## Team: Deskora Stars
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
