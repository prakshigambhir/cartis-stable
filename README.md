# Carrot

Horse/stable management, private two-reviewer research cases and event planning. Auction is Coming soon. Responsive static web app; no frontend build required.

Read CLAUDE.md before continuing development. The repository root is deployed to Vercel. Run a local static server with `python3 -m http.server 4173` and open http://localhost:4173/#login. This connects to real Supabase, without fictional test-account bypasses.

Install test dependencies with `npm --prefix tests ci`; run `node scripts/test.mjs`. Tests use isolated mocks and embedded PostgreSQL, not production credentials.

Do not commit service-role, SMTP, Google client-secret or AI credentials. Backend migrations and Google provider settings require separate setup; frontend deployment alone does not install them.
