# Contact form

This is the working record for the consulting contact form on `https://consulting.ezralabsai.dev/contact`.

Emily asked for the form on 2026-12-21. Nicki named the fields and the layout through JUSTINE. Emily named the mailbox `contact@ezralabsai.dev`.

## What a visitor does

A visitor opens `/contact`. Contact and Let's Talk open `/contact`. Get Started on `/services` opens `/contact?service=` with that service already chosen.

The visitor fills the form and presses **Send message**. The form POSTs to the Cloudflare Worker `consulting-contact`. The Worker saves a copy in D1 database `consulting-contact`. The Worker emails `contact@ezralabsai.dev` through Proton SMTP. Reply-To is the visitor's email.

The thank-you line is: **Got it! We'll get back to you soon.**

The error line is: **Something went wrong on our end. Please try again, or email us directly at contact@ezralabsai.dev.**

## Fields

| Label | Name | Required | Kind |
|---|---|---|---|
| Name | `name` | yes | text |
| Email | `email` | yes | email |
| Phone | `phone` | no | tel |
| How can we help? | `service` | no | select |
| What's on your mind? | `message` | yes | textarea |

Hidden honeypot: `company_website`. A filled honeypot is treated as spam and is not saved.

Service values:

- `general` — Not sure yet / General inquiry
- `full-ai-integration` — Full AI Integration
- `one-on-one-sessions` — One-on-One Sessions
- `team-training` — Team Training
- `setup-and-custom-tooling` — Setup and Custom Tooling
- `ai-agent-intervention` — AI Agent Intervention
- `second-opinion` — Second Opinion

Labels float: the label starts inside the box and rises on focus or input. Each label is a real `<label for>`.

## Pages and files

| Path | File | Job |
|---|---|---|
| `/contact` | `contact.html` | The form page |
| `/contact` | `404.html` | Maps the pretty path to `contact.html` |
| | `scripts/contact.js` | Pre-selects the service from the query string |
| | `stylesheets/consulting.css` | Two-column layout and floating labels |
| | `worker/` | The Cloudflare Worker, D1 schema, and Wrangler config |
| | `CONTACT.md` | This record |

The nav is **Home | Services offered | About us | Contact**. Resources and What's possible are off the nav. `resources.html` and `whats-possible.html` stay in the tree.

## Worker

Folder: `worker/`

- Config: `worker/wrangler.jsonc`
- Code: `worker/src/index.js`
- Schema: `worker/schema.sql`
- Live address: `https://consulting-contact.emily-68d.workers.dev`
- D1 database id: `bf225b11-2f12-4f61-b055-5b0b4d002a1a`
- Worker version: `638543e8-d564-421b-ae21-6e83f5ff5e30`

The Worker accepts `POST` as `application/x-www-form-urlencoded` or `application/json`. A plain HTML POST gets a redirect back to `/contact?sent=1` or `/contact?error=1`. A JSON POST gets JSON.

CORS allows `https://consulting.ezralabsai.dev`.

Secrets, set with Wrangler, never in git:

- `PROTON_SMTP_USER` — the Proton address that sends, `contact@ezralabsai.dev`
- `PROTON_SMTP_TOKEN` — the SMTP token from Proton settings

Proton SMTP host is `smtp.protonmail.ch`, port 587, STARTTLS.

## What is still open

- The Proton SMTP token is on the Worker as secret `PROTON_SMTP_TOKEN`. `PROTON_SMTP_USER` is `contact@ezralabsai.dev`. Version `638543e8-d564-421b-ae21-6e83f5ff5e30` is live.
- The left-column intro sentence. Emily names that sentence.
- The picture under the left column. Nicki picks that picture.
- The phone number. Phone stays off the page until it is named.
- A test submit on 2026-12-21 logged `contact_mailed`. The HTML publishes when consulting `main` is pushed.

## Publish

A push of consulting `main` publishes the HTML. The Worker publishes with Wrangler from `worker/`. Do not push unless Emily says so.
