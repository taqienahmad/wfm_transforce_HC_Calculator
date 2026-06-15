# Trans-Force HCM

Headcount Management module for Trans-Force (transport & logistics).

Built with: **Vite + React 19 + TypeScript**, Tailwind v4, shadcn/ui, Zustand, Recharts.

---

## Prerequisites

| Tool | Version | Download |
|------|---------|----------|
| Node.js | 18 or newer | https://nodejs.org |
| npm | comes with Node | — |
| Git | any recent | https://git-scm.com |

---

## Install on a new machine

### 1. Clone the repo

```bash
git clone https://github.com/tachibanamei22/trans-force.git
cd trans-force
```

### 2. Install dependencies

```bash
npm install
```

> Do **not** use `pnpm install` — there is a workspace conflict. Always use `npm`.

### 3. Environment variables (optional — only needed for real DB)

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/transforce
```

Leave this out entirely to run in mock-data mode (fully local, no DB needed).

### 4. Start the dev server

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start dev server with hot-reload on port 3000 |
| `npm run build` | Production build → `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | TypeScript type-check (no emit) |

---

## Project structure

```
TransforceApp/
├── data/
│   └── mockDb.ts          # Seed data + TypeScript types (mirrors PostgreSQL schema)
├── store/
│   └── hcStore.ts         # Zustand store — all state, queries, actions
├── src/
│   ├── main.tsx
│   └── components/
│       └── HCManagementModule.tsx   # Main UI module
├── components/ui/         # shadcn/ui primitives
├── server.ts              # Express + Vite middleware server
├── vite.config.ts
└── package.json
```

---

## Notes

- All data is stored in **localStorage** (via Zustand persist) when running without a database. No data is lost between page refreshes.
- The `dist/` folder is git-ignored — run `npm run build` to regenerate it.
- `node_modules/` is git-ignored — run `npm install` after every clone or pull.
