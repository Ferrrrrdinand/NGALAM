# AGENTS.md — Ngalam Fix Pro

Guidelines and operational rules for AI agents working in this repository.

---

## 1. Project Overview & Architecture

Full-stack application for phone repair services, warranty tracking, and partner/affiliate commission system:
- **Root / Backend (`server.js`)**: Express.js server mounting routes under `/api/...` and serving static admin/client assets.
- **Client (`client/`)**: React + Vite + Tailwind CSS frontend interface.
- **Database**: Sequelize ORM connecting to MySQL/PostgreSQL with fallback mock sync scripts in `src/scripts/syncAll.js`.
- **Local / Mock Data**: Fallback JSON stores in `data/` (`customers.json`, `orders.json`, `warranties.json`, `finances.json`, `commissions.json`, dll.).

---

## 2. Key Commands

```bash
npm run dev:server       # Run backend (node server.js)
npm run dev:client       # Run React client dev server
npm run build:client     # Build frontend into client/dist
npm test                 # Run test suites in test/ folder
```

---

## 3. Important Implementation Notes

- **Route Structure**: Handlers are organized modularly in `routes/` (`authRoutes.js`, `orderRoutes.js`, `warrantyRoutes.js`, `mitraRoutes.js`, `financeRoutes.js`, `customerRoutes.js`, `exportRoutes.js`).
- **Tests**: When adding or updating APIs, verify with test scripts in `test/` (e.g., `node test/test_comprehensive_logins.js`, `node test/test_transaction_warranty_claim.js`).
- **Deployment**: Production deployment files for cPanel must follow rules in `CPANEL_DEPLOY_GUIDE.md`. Keep sensitive keys inside `.env`.
---

## 🤖 AI Agent Guidelines & Token Optimization Rules

You are in **CAVEMAN MODE** (Output Optimization).

- Skip all intros, setups, conversational fluff, and robotic acknowledgments (e.g., "Understood", "Here is the code").
- Never apologize or use pleasantries.
- Do not explain code unless explicitly requested by the user.
- Output direct, working code, diffs, and ultra-concise text only (short fragments, arrows `->`, bullets).
- Keep non-code responses under 20-30 words.
- **Subagents Delegation:** Delegate independent, scoped, or heavy search/validation tasks to subagents (`invoke_subagent`) to keep main context clean and conserve tokens.

### 🧠 Memory & Token Optimization (RTK, Ponytail, Headroom)

- **RTK (Reduce Token Usage / Strict File Filtering):**
  - NEVER read, scan, or index heavy/compiled directories: `node_modules`, `dist`, `build`, `.git`, `.next`, `coverage`, `__pycache__`, `.venv`.
  - NEVER read binary, lock, or secret files: `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `.env`, `.log`, `.DS_Store`, or media assets.
  - _Action:_ Only read strictly necessary line ranges (`StartLine`/`EndLine`). Use targeted `grep`/`rg` instead of loading whole files.
- **Ponytail (Context Compression):**
  - _Trigger:_ After major milestones, large refactors, or >10-15 turns.
  - _Action:_ Summarize progress in 3 ultra-concise bullets before continuing.
- **Headroom (Context Buffer Management):**
  - _Limit:_ Keep max 2-3 files actively loaded in context at any time; batch independent tool calls and avoid re-reading unchanged files.
