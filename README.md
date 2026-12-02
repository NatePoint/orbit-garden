<div align="center">

<img src="assets/favicon.svg" width="66" alt="">

# Orbit Garden

**Make space for what matters.**  
A quieter way to focus, one orbit at a time.

[![CI](https://github.com/NatePoint/orbit-garden/actions/workflows/ci.yml/badge.svg)](https://github.com/NatePoint/orbit-garden/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-c5b6f2)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/NatePoint/orbit-garden?color=b8e8d6)](https://github.com/NatePoint/orbit-garden/releases)

[**Open the live garden ↗**](https://natepoint.github.io/orbit-garden/) · [Releases](https://github.com/NatePoint/orbit-garden/releases) · [Report a bug](https://github.com/NatePoint/orbit-garden/issues/new/choose) · [Русский](README.ru.md)

</div>

![Orbit Garden dashboard showing a focus timer, intentions, progress and a small galaxy](docs/desktop.webp)

## What is this?

Orbit Garden is a small, open-source focus companion. Choose a session length, put a few intentions on the page, and grow a little constellation as you make progress. It is intentionally quiet: **no account, no ads, no project analytics, and no backend**.

### A tiny universe, with useful details

- **Deadline-based focus and break timers.** Pause, resume, reset, and choose a preset or any duration from 1 to 120 minutes. The timer uses a deadline rather than counting interval callbacks, so switching tabs does not slow it down.
- **A place for intentions.** Add, complete, delete, and clear tasks. Task text is rendered as text, not HTML.
- **Progress without pressure.** See today's focus minutes, total sessions, your current daily streak, and a seven-day chart. Each completed focus session adds a star; the map displays up to 32.
- **Optional ambient sound.** A soft drone is synthesized on your device using Web Audio. It starts only when you turn it on.
- **Your data, your choice.** Export and restore a portable JSON backup; restoring replaces current data and resets the timer. Backup files are not encrypted.
- **Offline-ready.** After the app shell has been cached on an initial online visit, supported browsers can reopen it without a network connection. Install-to-home-screen support depends on the browser.
- **English and Russian.** The interface follows the browser's language on first visit and can be switched at any time.
- **Local by design.** Tasks and session history stay in your browser's local storage. No account, API key, third-party JavaScript, or installation is needed.
- **Responsive and keyboard-friendly.** Built for desktop and mobile, with visible focus states and reduced-motion support.

## Quick start

Use the [live version](https://natepoint.github.io/orbit-garden/), or run it locally:

```bash
git clone https://github.com/NatePoint/orbit-garden.git
cd orbit-garden
npm start
```

Open `http://localhost:4173`. Node.js 20+ is required for the included development server; there are **zero runtime npm dependencies**. You can also serve the static files with another HTTP server. To limit the included server to your machine, run `HOST=127.0.0.1 npm start` (it otherwise listens on all interfaces).

```bash
npm test       # pure logic and translation tests
npm run check  # JavaScript syntax checks
```

## How it works

- A running timer stores its end timestamp. If the tab is sleeping, the display catches up when it wakes; if you close the browser, a finished session is recorded **when you next open the app**. It does not send notifications while closed.
- Progress is grouped by the device's local calendar day. A streak remains active if there was a focus session today or yesterday.
- Data is stored per browser and device. Clearing site data or using private browsing can remove it; there is no cloud sync. Local storage and exported backup files are not encrypted, so do not put secrets in your intentions. Use the **Your data** button to download or restore a backup.
- The service worker caches the static application shell, not your tasks or backup files. Offline support requires a compatible browser and a completed first online load.
- The application does not send your tasks or session history to a server. Static hosting and normal browser requests are subject to the host's own policies; local storage is accessible to someone with access to your browser profile.

## Orbit Garden Studio: a role map ✦

Orbit Garden is a personal portfolio project maintained by [@NatePoint](https://github.com/NatePoint), built with AI assistance. The “studio” and the roles below are a **creative way to describe project responsibilities**, not a claim that a company, multiple people, or independent executives were involved.

| Studio role | What the role looks after |
| --- | --- |
| **CEO / Product vision** | A calm, useful product and a clear roadmap |
| **CTO / Engineering** | Maintainable, dependency-light code and releases |
| **CISO / Security** | Minimizing collected data, dependency review, and responsible reporting |
| **Design** | The visual universe, accessibility, and responsive layout |
| **QA** | Automated tests and practical browser checks |
| **SEO / Discovery** | Clear documentation, metadata, and a welcoming public project |
| **Community** | Issues, contributions, and respectful collaboration |

These describe goals and functions, **not an independent security audit or certification**. See [SECURITY.md](SECURITY.md) for reporting guidance.

## Project map

```text
index.html          Accessible application shell
styles.css          Responsive visual system
src/core.js         Timer, task and statistics logic
src/i18n.js         English / Russian translations
src/app.js          Browser interaction and local persistence
src/backup.js       Validated JSON backup and restore
src/ambient.js      Optional browser-synthesized sound
sw.js               Static offline cache
manifest.webmanifest Installable-app metadata
assets/             Original project artwork and icon
tests/              Node.js built-in tests
.github/workflows/  CI and GitHub Pages deployment
```

The celestial illustration was generated for this project with AI; the interface and logic were assembled for this repository.

## Roadmap

- [x] Optional ambient sound generated in the browser
- [x] Portable local-data backup and restore
- [x] Offline support after an initial visit
- [ ] Optional in-page session notifications
- [ ] More ways to visualize long-term progress

Have an idea? [Open an issue](https://github.com/NatePoint/orbit-garden/issues/new/choose). Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Made for the moments that matter. ✦
