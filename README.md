# Cloudflare Pages Contact Form Example

A minimal [Cloudflare Worker](https://www.cloudflare.com/products/workers/) that receives a contact form POST, verifies it with
[Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/), and forwards it as an
email via [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/).

Includes a few sensible spam prevention measures.

## How it works

1. Your site POSTs form data to the Worker.
2. The Worker verifies the Turnstile token server-side.
3. It checks a honeypot field and validates the required fields.
4. It builds a MIME email with [mimetext](https://github.com/muratgozel/MIMEText) and sends it through the `SEND_EMAIL` Workers binding.

## Prerequisites

- A domain added to Cloudflare with [Email Routing](https://developers.cloudflare.com/email-routing/) enabled, and a destination address verified.
- A [Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) widget (site key + secret key) for the site that will host the form.
- [Node.js](https://nodejs.org/) and the Cloudflare `wrangler` CLI (installed as a dev dependency below).

## Setup

```sh
npm install
cp wrangler.toml.example wrangler.toml
```

Edit `wrangler.toml`:

- `ALLOWED_ORIGIN` — the site that's allowed to submit to this worker. Used for CORS - requests from any other `Origin` are rejected.
- `origin_email_address` — the "from" address. Must be a verified domain with [DNS managed by Cloudflare](https://developers.cloudflare.com/dns/manage-dns-records/).
  - hot tip - your users won't see this from-address, so get the cheapest domain possible. You can currently get `<random_string_of_numbers>.xyz` domains for ~$0.85/yr! (thanks [gv14982](https://github.com/gv14982)!)
- `destination_email_address` — where submissions get forwarded. Needs to be an email inbox, set up as an Email Routing destination. Update it in both the `[vars]` and `[[send_email]]` sections.

Then set the Turnstile secret (it's a secret, so it isn't stored in `wrangler.toml`):

```sh
npx wrangler secret put TURNSTILE_SECRET_KEY
```

`wrangler.toml` is gitignored since it holds your real domain/addresses — keep
`wrangler.toml.example` as the template for anyone else using this repo.

## Development

```sh
npm run dev
```

## Deploy

```sh
npm run deploy
```

## Expected form fields

The Worker expects a `multipart/form-data` or `application/x-www-form-urlencoded` POST with:

- `name`
- `email`
- `message`
- `cf-turnstile-response`

It will _reject_ any submissions with content for `mood` (a honeypot field)

Example minimal HTML form:

```html
<form method="POST" action="https://your-contact-worker.example/">
  <input type="text" name="name" required>
  <input type="email" name="email" required>
  <textarea name="message" required></textarea>
  <input type="text" name="mood" style="display:none" tabindex="-1" autocomplete="off">
  <div class="cf-turnstile" data-sitekey="YOUR_TURNSTILE_SITE_KEY"></div>
  <button type="submit">Send</button>
</form>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
```

## Additional Suggestions

You may want to set up rate-limiting on your Worker via the [Cloudflare Dashboard](https://developers.cloudflare.com/waf/rate-limiting-rules/) or through the [Rate Limiting API](developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) 

