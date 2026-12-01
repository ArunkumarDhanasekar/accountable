# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month (over the last 6–12 months), the open pipeline and its expected revenue (each open deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and follow-ups that are overdue or upcoming (due within the next 7 days), with a one-click **Mark done** action directly on the dashboard. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, deals and rolled-up activity timeline.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization (if any), their deals and a timeline of everything that has happened with them (including activities from their deals).
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. An open deal whose expected close date is before today stands out as late/overdue, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board with all 6 stages as columns (**New**, **Qualified**, **Proposal**, **Negotiation**, **Won** and **Lost**). Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open (excluding Won and Lost), each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first and states the exact counts of linked records affected:
- Deleting an **Organization** cascade-deletes its linked Contacts, Deals and Activities.
- Deleting a **Deal** cascade-deletes its Activities.
- Deleting a **Contact** keeps any linked Deals (clearing their main contact) and deletes the Contact's Activities.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. An activity can link to a Contact, a Deal, or both, and Deal activities also roll up onto the linked Contact and Organization timelines. A follow-up shows on the dashboard until it's marked done (either in one click from the dashboard or on the record itself). Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

### Four kinds of record

- **Organization**: a company we do business with. Name (required), website (valid URL if provided), industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name (required), status (`lead`, `qualified` or `customer`, required), email (valid email if provided), phone, job title and an optional organization (allowing standalone leads). A lead is a contact with the `lead` status, so there's no separate list of leads.
- **Deal**: a potential sale. Name (required), organization (required), optional main contact, stage (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won` or `Lost`, required), value in non-negative whole US dollars (required), probability of close (`0–100%`, required) and expected or actual close date (optional). Each stage has a default probability of close—**New (10%)**, **Qualified (25%)**, **Proposal (50%)**, **Negotiation (75%)**, **Won (100%)**, **Lost (0%)**—and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. Moving a deal to **Won** or **Lost** automatically sets its close date to today if it is unset or in the future.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (`note`, `call` or `email`, required), linked contact, deal, or both, a description (required) and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status (including standalone leads), deals at every stage (including deals won and lost over the past 6–12 months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due within 7 days and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. Forms show clear inline validation (such as non-negative whole-dollar values, 0–100% probabilities, and valid email/URL formats), and empty lists or filtered views show friendly empty states with a quick-add action.

## Affected users and systems

- One non-technical salesperson, using Accountable on their own computer (Mac, Linux or Windows) every day once the required runtime tools (Node.js, Python and `uv`) are installed. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`, assuming Node.js, Python and `uv` are pre-installed on the machine.
- It runs locally with one documented command (`npm run dev`) that works on Mac, Linux and Windows, prints the local URL (or opens the browser), and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Deal values use whole US dollars (no cents).
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, see or open the printed local URL in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Forms show clear inline validation on invalid inputs, empty states offer a quick-add action, deleting asks first with exact affected counts (applying the cascade/unlink rules above), and the reset command brings back the sample data.
3. Contacts can be filtered by status (and created without an organization), and each record's page shows the records it's linked to.
4. The pipeline shows all 6 stage columns with their default close probabilities. Dragging a deal to another column changes its stage, probability of close (and sets close date to today on Won/Lost if unset or future), and the deals list reflects all changes. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. Open pipeline totals and expected revenue (excluding Won and Lost) update as soon as a card moves. A deal added in a column starts at that stage, and open deals past their expected close date stand out.
5. An activity or follow-up logged on a contact, a deal, or both appears in its timeline newest first (and Deal activities roll up to the linked Contact and Organization timelines), and so does an entry for each change of stage. Overdue and upcoming (next 7 days) follow-ups show on the dashboard until marked done, including via one-click **Mark done** on the dashboard.
6. The dashboard's figures and 6–12 month won deals/revenue chart match the data, and they reflect a deal marked won or a new/completed follow-up immediately.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
