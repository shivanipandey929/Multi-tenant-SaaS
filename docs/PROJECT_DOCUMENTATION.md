# TenantOS Module 3 — Complete Project Documentation

## 1. Overview
**TenantOS Module 3 (Tenant Workspace & Data Management)** is a multi-tenant B2B SaaS project and workspace management application built on the **MERN** stack (MongoDB, Express.js, React, Node.js).

Every organization operates inside a strictly isolated tenant boundary:
- `tenantId` is extracted exclusively from the verified JWT (`httpOnly` cookie or `Bearer` token) — never from request body, query, or URL params.
- All tenant-owned collections use a Mongoose isolation plugin (`tenantIsolationPlugin`) backed by `AsyncLocalStorage`, automatically scoping reads/writes and throwing on unscoped queries.
- Designed with isolated adapter layers (`server/src/integration/`) for drop-in integration with **Module 1 (Auth)**, **Module 2 (Tenant Lifecycle)**, and **Module 4 (Platform Analytics)**.

---

## 2. Architecture & Tenant Isolation Diagram

```mermaid
flowchart TB
  UI["React Client (Vite + Tailwind + CSS Variables)"] -->|httpOnly Cookie / Bearer JWT| GW["Express API (/api/*)"]
  GW --> AuthAdapter["auth.adapter.js (AUTH_MODE=local | external)"]
  AuthAdapter --> TenantAdapter["tenant.adapter.js (isTenantActive -> 403 TENANT_SUSPENDED)"]
  TenantAdapter --> ALS["AsyncLocalStorage Context (tenantId, userId, role, name)"]
  ALS --> Controllers["Controllers (Projects, Tasks, Comments, Workspace, Team, Notifications, Settings)"]
  Controllers --> Plugin["Mongoose tenantIsolationPlugin (Auto-inject tenantId + Strip client tenantId)"]
  Plugin --> DB["MongoDB Collections (Compound tenantId Indexes)"]
  Module4["Module 4 Analytics"] -->|x-service-api-key| Internal["GET /api/internal/tenant-metrics (Counts only)"]
```

---

## 3. Folder Structure

```text
infooooooo/
├── client/
│   ├── index.html                  # Pre-render theme script + Google Fonts
│   ├── src/
│   │   ├── api/                    # Axios client & typed API wrappers
│   │   ├── components/             # Layout, AuthSplitLayout, KanbanBoard, ProjectForm, Badge, Modals
│   │   ├── constants/              # Roles, Project statuses/priorities/tags
│   │   ├── context/                # AuthContext (theme, RBAC helpers) & ToastContext
│   │   ├── pages/                  # Dashboard, Projects, Board, MyWork, Activity, Archive, Reports, Team, Notifications, Settings, Auth
│   │   └── utils/                  # Formatters, chart tokens, confetti helper
├── server/
│   ├── src/
│   │   ├── auth/                   # Auth controller, middleware bridge, Zod schemas
│   │   ├── config/                 # Env config & MongoDB connection (Atlas/local/memory fallback)
│   │   ├── controllers/            # Records, Tasks, Comments, Workspace, Team, Notifications, Settings, Internal
│   │   ├── integration/            # auth.adapter.js (Module 1) & tenant.adapter.js (Module 2)
│   │   ├── jobs/                   # node-cron 48h deadline notification sweep
│   │   ├── models/                 # Tenant, User, Project, Task, Comment, Activity, Notification + tenantIsolationPlugin
│   │   ├── routes/                 # Express routers (/api/projects, /api/workspace, /api/internal, etc.)
│   │   ├── scripts/                # demoReset.js & demoSeed.js
│   │   └── validation/             # Zod schemas
│   └── tests/                      # Jest + Supertest unit & cross-tenant isolation tests
├── scripts/
│   └── e2e.mjs                     # Playwright multi-tenant, Light/Dark, 3-viewport E2E suite
└── docs/
    ├── INTEGRATION.md
    ├── PROJECT_DOCUMENTATION.md
    ├── TEST_REPORT.md
    ├── TenantOS-Module3.postman_collection.json
    └── screenshots/
```

---

## 4. Database Schema (Collections, Fields & Indexes)

1. **`tenants`**
   - Fields: `name` (String, required), `slug` (String, unique), `status` (`'active' | 'suspended'`), `isActive` (Boolean), `createdAt`, `updatedAt`.
2. **`users`** (`tenantIsolationPlugin`)
   - Fields: `tenantId` (ObjectId, ref `Tenant`, indexed), `name`, `email` (unique lowercase), `passwordHash` (`select: false`), `role` (`'Tenant Admin' | 'Tenant User'`), `isActive` (Boolean), `avatarUrl`, `themePreference` (`'light' | 'dark'`), `tokenVersion` (Number), `resetPasswordTokenHash`, `resetPasswordExpiresAt`.
   - Indexes: `email` (unique), `(tenantId, isActive)`, `(tenantId, role)`.
3. **`projects`** (`tenantIsolationPlugin`, exposed as Campaigns via `/api/campaigns` & `/api/projects`)
   - Fields: `tenantId`, `title`, `description`, `clientName`, `channel` (`'Instagram' | 'YouTube' | 'Email' | 'Paid Ads' | 'Website' | 'Events'`), `budget` (Number), `spent` (Number), `goal` (String), `status` (`'Planned' | 'In Progress' | 'In Review' | 'Live' | 'Completed' | 'On Hold'`), `priority` (`'Low' | 'Medium' | 'High' | 'Critical'`), `tags` (`[String]`, max 10), `progress` (`0..100`), `assignedTo` (ObjectId `User`), `startDate`, `dueDate`, `estimatedHours`, `attachments` (`[{ originalName, storedName, mimeType, size, uploadedBy, uploadedAt }]`), `createdBy` (ObjectId `User`), `isArchived` (Boolean, default `false`), `archivedAt`, `archivedBy`.
   - Indexes: `(tenantId, status)`, `(tenantId, channel)`, `(tenantId, dueDate)`, `(tenantId, assignedTo)`, `(tenantId, isArchived, createdAt)`, `(tenantId, updatedAt)`, text index on `title` + `description`.
4. **`tasks`** (`tenantIsolationPlugin`)
   - Fields: `tenantId`, `projectId` (ObjectId `Project`), `title`, `completed` (Boolean), `assignedTo` (ObjectId `User`), `createdBy` (ObjectId `User`).
   - Indexes: `(tenantId, projectId, createdAt)`, `(tenantId, assignedTo, completed)`.
5. **`comments`** (`tenantIsolationPlugin`)
   - Fields: `tenantId`, `projectId` (ObjectId `Project`), `authorId` (ObjectId `User`), `body`.
   - Indexes: `(tenantId, projectId, createdAt)`.
6. **`activities`** (`tenantIsolationPlugin`)
   - Fields: `tenantId`, `projectId`, `userId`, `action` (`created`, `updated`, `status_changed`, `archived`, `restored`, `permanently_deleted`, `deleted`, `task_added`, `task_completed`, `comment_added`), `projectTitle`, `details`, `timestamp`.
   - Indexes: `(tenantId, timestamp desc)`, `(tenantId, projectId, timestamp desc)`.
7. **`notifications`** (`tenantIsolationPlugin`)
   - Fields: `tenantId`, `userId`, `type` (`'assigned' | 'due_soon' | 'overdue' | 'comment'`), `title`, `message`, `projectId`, `read` (Boolean), `dedupeKey`.
   - Indexes: `(tenantId, userId, read, createdAt desc)`, `(tenantId, dedupeKey)` sparse.

---

## 5. Roles & Permissions Matrix

| Capability | Tenant Admin | Tenant User |
| --- | --- | --- |
| Create project | Yes | Yes |
| View all tenant projects / board / reports | Yes | Yes |
| Edit any project in tenant | Yes | Own created or assigned only (`403` otherwise) |
| Quick status change / Board drag-and-drop | Yes | Own created or assigned only |
| Add/toggle subtasks & comments | Yes | Own/assigned (or own comments) |
| Soft-delete (Archive) project | Yes | **No** (`403`, UI hidden) |
| Restore or Permanently Delete archived project | Yes | **No** (`403`, UI hidden) |
| Bulk Archive | Yes | **No** (`403`, UI hidden) |
| Invite / manage Team members & Org Settings | Yes | **No** (`403`, route guarded) |

---

## 6. Key API Reference (Examples)

### Create Project (`POST /api/projects`)
**Request:**
```json
{
  "title": "Q4 Billing Migration",
  "description": "Migrate billing webhooks",
  "status": "Planned",
  "priority": "High",
  "tags": ["Backend", "Ops"],
  "estimatedHours": 16,
  "startDate": "2026-12-08",
  "dueDate": "2026-12-20"
}
```
**Response (`201 Created`):**
```json
{
  "data": {
    "_id": "67...",
    "tenantId": "67...",
    "title": "Q4 Billing Migration",
    "status": "Planned",
    "priority": "High",
    "progress": 0,
    "isArchived": false
  }
}
```

### Error Format (All endpoints)
```json
{
  "success": false,
  "code": "FORBIDDEN",
  "message": "Only Tenant Admins can archive projects"
}
```

---

## 7. Setup Guide
1. Install dependencies: `npm install`
2. Start dev servers (`5173` client + `5000` API): `npm run dev`
3. Optional: seed sample data (`npm run demo:seed`) or wipe clean (`npm run demo:reset`)
4. Run unit/integration tests: `npm test`
5. Run Playwright E2E tests: `npm run test:e2e`
6. Build production bundle: `npm run build`

---

## 8. Known Limitations
- Local standalone `mongod` runs without a replica set, so `withTransaction()` automatically falls back to sequential writes locally while executing full ACID multi-document transactions on MongoDB Atlas/replica sets.
- Password reset emails in local development log preview URLs via Nodemailer/Ethereal unless SMTP credentials are set in `server/.env`.
- `AUTH_MODE=external` expects Module 1 and Module 3 to share the configured `JWT_SECRET` (or HS256 secret) and claim names defined in `server/.env`.
