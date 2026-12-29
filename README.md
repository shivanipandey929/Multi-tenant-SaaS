# TenantOS — Module 3: Agency Campaign Workspace & Data Management

Multi-tenant B2B SaaS **Agency Campaign Management** platform built with the **MERN** stack (MongoDB, Express.js, React, Node.js) and **Socket.IO**.

## Key Features

- **Zero Seeded Default State**: Starts cleanly with `0` organizations, `0` users, `0` campaigns, and `0` activities.
- **Dark-First Brand Theme (Light & Dark Mode)**: CSS custom properties (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--primary`, `--accent`, `--brand-gradient`, channel tokens) applied before React mounts (`index.html` inline script) with zero white flash, syncing `localStorage` and user DB profile.
- **Agency Campaign Workflows**:
  - Campaigns with `clientName`, `channel` (`Instagram`, `YouTube`, `Email`, `Paid Ads`, `Website`, `Events`), `budget`, `spent`, `goal`, `startDate`, `dueDate`, `tags`, 6 statuses (`Planned`, `In Progress`, `In Review`, `Live`, `Completed`, `On Hold`), and 4 priorities (`Low`, `Medium`, `High`, `Critical`).
  - Four workspace views: **List**, **Board** (drag-and-drop with Framer Motion / dnd-kit), **Calendar**, and **Timeline**.
  - Campaign detail tabs: **Overview** (with 5MB tenant-scoped file attachments), **Deliverables**, **Comments** (with `@mention` notifications), **Activity**, and **Budget**.
- **Real-Time Collaboration (Socket.IO)**:
  - Socket connections authenticated via `httpOnly` JWT cookie; clients join only `tenant:<tenantId>`.
  - Live **Team Online** story rings, bottom **Live Activity Bar**, `"Live"` connection indicator, and instant query updates across windows.
- **Responsive App-Shell Navigation**:
  - Desktop fixed collapsible left sidebar (`260px` / `76px` icon rail) with org card, role-aware links, user profile card, and keyboard shortcuts (`Ctrl+K`, `N`, `G+D/P/T`, `?`).
  - Tablet icon rail by default; mobile slide-in drawer + fixed bottom navigation bar with safe-area padding.
- **Split-Screen Auth & Password Reset**:
  - Organization registration, login with `Remember me`, show/hide password, password strength meter, and `Forgot password` / `Reset password` flow via Nodemailer (Ethereal/console in dev).
  - Real `httpOnly` JWT cookies with `tokenVersion` revocation (`Log out of all devices`).
- **Strict Tenant Isolation Across Every Collection**:
  - `tenantId` extracted solely from the verified JWT and enforced by `tenantIsolationPlugin` across `User`, `Project`, `Task`, `Comment`, `Activity`, `Notification`, and tenant-scoped avatar uploads (`/api/settings/avatar/:userId`).
  - Cross-tenant lookups return `404`.

---

## Architecture: Tenant Isolation Flow

```mermaid
flowchart LR
  Client["React Client (httpOnly Cookie)"] -->|API Request| AuthMW["authenticateAndScopeTenant Middleware"]
  AuthMW -->|Verify JWT, Active User & tokenVersion| Context["AsyncLocalStorage (tenantId, userId, role)"]
  Context --> Controllers["Controllers (Records / Tasks / Comments / Team / Notifications / Settings)"]
  Controllers --> Plugin["Mongoose tenantIsolationPlugin"]
  Plugin -->|Auto-inject tenantId & Strip Client tenantId| MongoDB["MongoDB Collections (tenantId Compound Indexes)"]
  Controllers -->|Cross-tenant ID or Avatar Lookup| NotFound["404 Not Found"]
```

---

## Setup & Running Locally

```bash
npm install
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`
- Leave `MONGODB_URI=` blank in `server/.env` to use the built-in disk-persisted local MongoDB (`server/.data/mongo`), or provide your MongoDB Atlas/local URI.

### Demo & Verification Scripts
- Reset database cleanly to `0` records: `npm run demo:reset`
- Optional sample dataset (`demo.admin@acmesample.io` / `DemoPass123!`): `npm run demo:seed`
- Run Jest + Supertest suite: `npm test`
- Run Playwright end-to-end suite (Light & Dark modes, `375px`/`768px`/`1366px`, multi-tenant isolation): `npm run test:e2e`
- Build production client: `npm run build`
- Full Project Documentation: [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- Module 1/2/4 Integration & Handover Guide: [docs/INTEGRATION.md](docs/INTEGRATION.md)
- Test & Verification Report: [docs/TEST_REPORT.md](docs/TEST_REPORT.md)
- Postman Collection: [docs/TenantOS-Module3.postman_collection.json](docs/TenantOS-Module3.postman_collection.json)

---

## API Reference

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and MongoDB connection health check |
| `POST` | `/api/auth/register` | Public | Register Organization + first Tenant Admin |
| `POST` | `/api/auth/login` | Public | Sign in (`rememberMe` supported) and set `httpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `POST` | `/api/auth/logout-all` | Auth | Increment `tokenVersion` and revoke all active sessions |
| `POST` | `/api/auth/forgot-password` | Public | Generate hashed reset token and send email via Nodemailer |
| `POST` | `/api/auth/reset-password` | Public | Verify reset token, update password, revoke old sessions |
| `GET` | `/api/auth/session` / `/me` | Public / Auth | Silent session check or strict authenticated user/tenant |
| `GET` | `/api/workspace/summary` | Auth | Live KPIs, 7-day trends, 30-day series, workload, onboarding, activities |
| `GET` | `/api/workspace/trends` / `/workload` | Auth | 30-day created vs completed series and per-member workload |
| `GET` | `/api/workspace/my-work` | Auth | Projects & subtasks assigned to the current user, grouped by due date |
| `GET` | `/api/workspace/activity` | Auth | Filterable workspace activity timeline (`userId`, `action`, `from`, `to`, `page`, `limit`) |
| `GET` | `/api/workspace/reports/export.csv` | Auth | Filtered CSV report export |
| `GET` / `POST` | `/api/campaigns` *(aliases `/api/projects`, `/api/records`)* | Auth | Search, filter (`channel`, `over_budget`), `dueFrom`/`dueTo`, `archived=true`, sort, paginate, or create |
| `GET` | `/api/projects/export` | Auth | Export current filtered view as CSV |
| `POST` | `/api/projects/bulk` | Auth + Role | Bulk status update, assign, or archive (Admin) |
| `GET`/`PATCH`/`PUT`/`DELETE` | `/api/projects/:id` | Auth + Role | Single campaign read/update or soft-delete archive (`404` across tenants) |
| `PATCH` | `/api/projects/:id/status` | Auth + Role | Fast status transition with activity log |
| `POST` | `/api/projects/:id/restore` | Admin | Restore an archived campaign back to active |
| `DELETE` | `/api/projects/:id/permanent` | Admin | Permanently delete archived campaign + deliverables + comments |
| `POST`/`GET`/`DELETE` | `/api/projects/:id/attachments` | Auth + Role | Tenant-scoped file attachments (max 5MB) |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/projects/:id/tasks` | Auth + Role | Deliverables checklist driving campaign `progress %` |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/projects/:id/comments` | Auth / Author | Threaded campaign comments with `@mention` notifications |
| `GET` | `/api/projects/:id/activities` | Auth | Project-specific activity timeline |
| `GET` / `PATCH` / `POST` | `/api/notifications` | Auth | Sync deadline alerts, list, mark read / read-all |
| `GET` / `POST` / `PATCH` | `/api/team` | Admin (write) | Member directory + workload, add, change role, deactivate |
| `PATCH` | `/api/settings/profile` / `organization` | Auth / Admin | Display name, theme preference, password change, org rename |
| `POST` / `DELETE` / `GET` | `/api/settings/avatar` | Auth | Tenant-scoped avatar upload (max 2MB PNG/JPG/WEBP), remove, fetch |
| `GET` | `/api/internal/tenant-metrics` | Service Key | Module 4 aggregate per-tenant metrics (`x-service-api-key`) |

---

## Screenshots

Responsive screenshots across `375px` (mobile), `768px` (tablet), and `1366px` (desktop) in both Light and Dark themes are stored in [docs/screenshots](docs/screenshots).
