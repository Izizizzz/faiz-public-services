# Publishing — Faiz Public Service

## What ships

`site/` is the deploy artifact. There is no build step: `npm run audit` is the only gate.

    npm run audit && npx wrangler pages deploy site --project-name faiz-public-service

## Domain

Canonical URLs in every page point at `https://faiz-public-service.pages.dev`.
If a custom domain is attached later, change `SITE_ORIGIN` in `scripts/rules.mjs`, then update
every page's canonical (scaffold skips existing files, so it will not rewrite them):

    sed -i 's|faiz-public-service.pages.dev|DOMAIN|g' site/*.html scripts/rules.mjs
    npm run audit

## Deliberately absent

- No contact form, no backend, no analytics, no cookies, no third-party requests (R9 enforces it).
- No payment path of any kind (R4 enforces it).
- No phone number on public pages; it belongs in the CV.
- No English mirror until the Indonesian set is stable.
- No "Yayasan" anywhere except the disclaimer paragraph on `statement.html` (R3 enforces it).

## When the practice changes

Taking money, incorporating a real yayasan, or adding a second person are not copy tweaks:
each changes the legal form, so `statement.html`, `tos.html`, `toa.html`, the register, and
`DOC_VERSION` change together, and the audit must still pass.

## Version bump checklist

1. `DOC_VERSION` and `DOC_EFFECTIVE` in `scripts/rules.mjs`.
2. The dated line in `site/*.html` footers (scaffold will not overwrite them).
3. `docs/legal-register.md` header.
4. `npm run audit` -> `PASS: 0 temuan`.

## Local preview

    npm run serve      # http://localhost:8080, resolves /tos like Pages does

Route check (all must match):

    for p in / /piagam /layanan /statement /tos /toa /privasi /styles.css /favicon.svg /robots.txt /nope; do
      printf '%-14s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080$p)"
    done

Expected: `200` for the first ten, `404` for `/nope`.
