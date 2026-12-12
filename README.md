# Estimates

Roofing sheet and wood estimates, supplier rates, customer PDFs, clients,
reminders, projects with part payments, and a tracking link for clients.
It works without internet and shares data between devices through a cloud
database. Nothing in the code belongs to one company: each company enters its
own name, logo, colour, prices and suppliers.

The sums follow the "SHEET AND WOOD CALCULATION" workbook. `tests/calc.test.mjs`
checks them against the workbook's own numbers and a real DBS estimate.

The screens follow the Figma file
https://www.figma.com/design/Q0oAvKKpOVJBqRJ9KC0LmC (mobile and desktop pages).

## 1. Put it online (Netlify)

Quickest: open https://app.netlify.com/drop and drag the `dist` folder onto the
page. Netlify gives you a web address straight away.

For the long run (and for the SMS function): put this folder in a GitHub
repository and choose "Import from Git" in Netlify. `netlify.toml` already
tells Netlify how to build it.

## 2. First run on one device

1. Open the site. On a phone, use the browser menu and choose "Add to Home
   screen". After the first visit it opens with no internet.
2. On the first screen, tap "Bring in a saved file" and choose
   `Power Roofing starter data.json`. It holds the company details, terms,
   usual prices, supplier rates and the 30 customers from the old workbook.
   (Another company skips this and fills in the three setup steps.)
3. Open Account > Suppliers and rates. For each sheet type enter the price per
   metre you charge. Supplier rates came from old documents; check them.

Until a cloud database is connected, data stays on that device. Use
Account > Backup to save a file now and then.

## 3. Shared cloud and sign-in (Supabase)

This copy is set up for one company, Power Roofing System. There is no public
sign-up: people get in by invite only.

- `public/config.js` holds the Supabase project URL and publishable key (safe
  to ship; row-level security decides what each person can see).
- The company already exists in the database, with the owner's email listed
  under Team as Owner. New companies cannot be created from the app.
- The owner gets an invite email (Supabase > Authentication > Users > Invite
  user), opens the link, sets a password and fills in the company profile.
- Staff: the owner or an admin adds their email under Settings > Team and taps
  Invite. The `invite` Netlify function emails them a link to set a password.
  It needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Netlify >
  Site configuration > Environment variables (the same ones SMS uses).
- "Forgot password?" on the sign-in page emails a reset link.
- In Supabase > Authentication > URL Configuration, the Site URL must be this
  site's address so invite and reset links open the app.

To set this up for another company later, use a new Supabase project, run
`supabase/schema.sql`, and change the company name and owner email.

Each device keeps its own copy and syncs when online. If two people edit the
same record while offline, the later edit wins.

## 4. Client tracking link

Open a project, turn on "Client link", and send it by WhatsApp. The client
opens it with no login, from anywhere, and sees the project title, stages and
updates with your logo and colour. Prices, payments and notes are never sent.
Turning the link off stops it working. This needs the cloud database.

## 5. Payments

A project shows what has been paid and the balance. "Record payment" takes a
deposit, the balance or any other amount, by cash, MoMo or bank, so part
payments add up over time. Each payment has a receipt PDF. When the deposit
is reached, the first stage is ticked and a reminder to collect the balance is
added.

## 6. WhatsApp and SMS

WhatsApp buttons open WhatsApp on the staff member's phone with the message
ready. No set-up and no cost.

SMS goes out through Arkesel, under each company's own sender name. Each
company picks one of two options in Settings > Messages and SMS:

- Included: texts go through your Arkesel account, up to a monthly limit
  (200 texts by default). You pay Arkesel and can bill the company.
- Own Arkesel account: the company pastes its own Arkesel API key and pays
  Arkesel itself. No limit from you.

Set-up, once (the SMS function only runs when the site is deployed from
GitHub, not with Netlify Drop):

1. In Netlify > Site configuration > Environment variables, add
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase > Project Settings >
   API, the secret service_role key) and `ARKESEL_API_KEY` (your key from the
   Arkesel dashboard). Deploy again.
2. For each company on "Included", register its sender name in your Arkesel
   dashboard (Sender IDs). Approval usually takes about a day. Companies on
   their own account register in their own Arkesel dashboard.
3. To change a company's monthly limit, run in the Supabase SQL Editor:
   `update public.orgs set sms_limit = 500 where name = 'Power Roofing System';`
   To see who sent what: `select * from public.sms_log order by created_at desc;`

API keys never reach the app or the staff phones. Without the cloud, or when
the site has no SMS function, the SMS button opens the phone's messages app.

SMS is sent only when someone taps an SMS button (estimate screen on desktop,
client screens) or "Send a test" in Settings.

## How the figures are worked out

Roofing (`src/lib/calc.js`). Each charge is either an amount or a percent.

    sheets       = sum of length x quantity x price per metre
    items        = accessories and fixings, quantity x price
    materials    = sheets + items
    workmanship  = amount, or % of materials
    transport    = amount, or % of materials
    income       = amount, or % of (materials + workmanship + transport)
    total        = materials + workmanship + transport + income + discount room

On the customer's invoice the income and the discount room sit inside the sheet
line: unit price = (sheets + income + discount room) / sheet count, rounded up
to the pesewa, so the row always multiplies out exactly.

Supplier bill (private margin): length x quantity x supplier rate, plus
accessories as pieces x piece length x rate, then that supplier's discount,
levies and VAT.

Wood: materials = sum of quantity x price; workmanship and transport as above;
income % of (materials + workmanship + incise + transport). Timber comes from
the "total layout" figure and is billed as 2x6 pieces.

## Working on the code

    npm install
    npm run dev      # local preview (add #/demo to load sample data)
    npm test         # checks the formulas against the workbook
    npm run build    # makes the dist folder

Data lives in the browser (IndexedDB) as simple records; `src/lib/store.jsx`
saves them and syncs with Supabase. Styles come from `src/styles/tokens.css`,
which mirrors the Figma variables and text styles.
