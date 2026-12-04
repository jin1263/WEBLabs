# Cookly

Recipe catalog and cookbook web application built with Vite, EJS, and SCSS.

## Stack

- **Bundler:** Vite
- **Templating:** EJS
- **Styles:** SCSS (7-1 architecture)
- **JS:** Vanilla ES6+
- **Mock API:** JSON Server (`api/`)
- **Linters:** ESLint, Stylelint, HTML-validate, Prettier

## Structure

```text
├── .github/workflows/   # GitHub Actions deploy
├── api/                 # Mock DB & routes
├── src/
│   ├── assets/img/      # Responsive images (webp/jpg)
│   ├── components/      # EJS partials
│   ├── data/            # Static JSON data
│   ├── i18n/            # Translations
│   ├── js/              # API client, store, UI logic
│   └── styles/          # SCSS modules
├── *.html               # Entry pages
├── start.cmd            # Windows dev launcher
└── vite.config.mjs      # Vite config
```

## Setup & Run

```bash
npm install
npm run dev      # Start dev server (or run start.cmd on Windows)
npm run build    # Production build
```

## Linting

```bash
npm run lint     # Check code style
npm run format   # Auto-format with Prettier
```

## Note

No chefs were harmed in the making of this repo. Side effects may include late-night pasta cravings.
