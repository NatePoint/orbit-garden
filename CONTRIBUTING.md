# Contributing

Thanks for making a little space for Orbit Garden! Bug reports, accessibility improvements, translations, documentation, and code are welcome.

1. For a larger idea, open an issue first to discuss the direction.
2. Fork the repository and create a descriptive branch.
3. Run `npm start` with Node.js 20+ and open `http://localhost:4173`.
4. Make a focused change and add tests for logic changes.
5. Run `npm test` and `npm run check`; test desktop and mobile where appropriate.
6. Open a pull request explaining what changed, why, and how it was tested.

Please keep the app dependency-light, avoid adding tracking, use semantic HTML, respect keyboard and reduced-motion users, and never include personal data or secrets in issues, screenshots, or commits. The development server binds to all interfaces by default; use `HOST=127.0.0.1 npm start` if you only want local access.

Be kind and constructive. For security concerns, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

For offline changes, update the cache version in `sw.js` when manually deploying a new release. The GitHub Pages workflow automatically stamps its deployed worker with the commit SHA. Test both online and offline after the first cached visit.
