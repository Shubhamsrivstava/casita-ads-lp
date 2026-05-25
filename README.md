# Casita — Student Accommodation in London (Google Ads Landing Page)

A direct-response landing page for paid Google Ads traffic, targeting international students searching for **student accommodation in London**.

Brand-matched to [Casita.com](https://casita.com) — real navy `#1A1F71` and magenta `#9B2461` palette.

## Stack

Pure static HTML, CSS and vanilla JS. No framework, no build step. Drop into any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3, etc.).

## Files

| File | Size | Purpose |
|---|---|---|
| `index.html` | ~38 KB | Main landing page with hero form, 12 properties, FAQ, CTA |
| `styles.css` | ~43 KB | Full styles + design tokens + animations |
| `script.js` | ~30 KB | Form validation, property catalog, filter, modal, analytics events |
| `thanks.html` | ~8 KB | Post-submit conversion page (with Google Ads tag placeholder) |

## Local preview

```bash
cd casita-ads-lp
python3 -m http.server 5174
# then open http://127.0.0.1:5174/
```

Or use any other static server (`npx serve`, `live-server`, etc.).

## Targeted Google Ads keywords

- student accommodation in London (primary)
- student housing london
- student apartment in london
- cheap student accommodation london
- private student accommodation london
- best student accommodation london

These appear naturally in the H1 badge, hero subhead, rooms section, and final CTA to maximise message-match and Quality Score.

## Conversion architecture

- **One goal**: lead form submission. Every CTA on the page either fills the form or pre-fills it via the property modal.
- **5 fields**: Name · Email · Phone · University · Move-in date.
- **Honeypot** anti-spam field.
- **GDPR consent** checkbox required.
- **Real-time validation** with field-level errors.
- **Conversion redirect** to `thanks.html` after submit.
- **Analytics scaffolding** — `data-track="..."` on 11+ elements; `track()` helper fans events into `dataLayer` and `gtag` if loaded.

## Before going live

1. Replace placeholder phone number `+44 20 4577 1234` in `index.html` (4 spots) and `thanks.html`.
2. Replace placeholder WhatsApp `wa.me/447000000000` with the real number.
3. Drop your **GTM container ID** OR **GA4 ID** into the placeholder block in `<head>` of `index.html`.
4. Drop your **Google Ads conversion ID + label** into the placeholder script in `thanks.html`.
5. Point the form `submit` handler in `script.js` at your real lead endpoint (Formspree, HubSpot, your own API). The spot is clearly commented.
6. Write real **Privacy policy**, **Terms** and **Cookie policy** pages and link them from the footer.
