# TenantOS Module 3 — Integration & Handover Guide

This document describes how **Module 3 (Tenant Workspace & Data Management)** integrates with **Module 1 (Authentication & Identity)**, **Module 2 (Tenant & Subscription Management)**, and **Module 4 (Platform Analytics)** without modifying Module 3 controllers, models, or UI components.

---

## 1. Architecture Overview

All external identity and tenant checks flow through two isolated adapters under `server/src/integration/`:

1. `server/src/integration/auth.adapter.js`
   - Exports `requireAuth`, `requireRole(...roles)`, and `getContext()`.
   - Re-exported by `server/src/auth/authMiddleware.js`.
2. `server/src/integration/tenant.adapter.js`
   - Exports `getTenant(tenantId)`, `isTenantActive(tenantId)`, and `listTenantMembers(tenantId)`.

Every tenant-owned Mongoose schema (`User`, `Project`, `Task`, `Comment`, `Activity`, `Notification`) uses `tenantIsolationPlugin` with `AsyncLocalStorage` (`server/src/context/tenantContext.js`) so `tenantId` is injected into every query and stripped from client payloads automatically.

---

## 2. Swapping In Module 1 (Authentication)

Set `AUTH_MODE=external` in `server/.env` and configure the claim keys emitted by Module 1's JWT:

```env
AUTH_MODE=external
JWT_SECRET=<shared-secret-or-module1-secret>
JWT_CLAIM_USER_ID=userId
JWT_CLAIM_TENANT_ID=tenantId
JWT_CLAIM_ROLE=role
JWT_CLAIM_NAME=name
```

When `AUTH_MODE=external`:
- `requireAuth` reads the token from the `httpOnly` cookie (`tenantos_token`) or `Authorization: Bearer <token>` header.
- It verifies the signature using `JWT_SECRET` and maps `JWT_CLAIM_*` into `req.user` (`{ userId, tenantId, role, name }`) and `AsyncLocalStorage`.
- If `userId` exists in Module 3's local `User` collection, it verifies `isActive` and `tokenVersion`; if Module 1 manages users externally and the user record is not yet mirrored, `req.user` still populates cleanly from the verified JWT claims as long as `tenantId` and `userId` are present and the tenant is active.

---

## 3. Integrating Module 2 (Tenant Lifecycle & Suspension)

`server/src/models/Tenant.js` includes `status: 'active' | 'suspended'` (default `'active'`).
- On every authenticated request, `requireAuth` checks `isTenantActive(tenantId)`.
- If the tenant is `suspended`, the API immediately returns:
  ```json
  {
    "success": false,
    "code": "TENANT_SUSPENDED",
    "message": "This organization workspace is currently suspended."
  }
  ```
  with HTTP `403`.
- To wire Module 2's external tenant service, replace the Mongoose lookups inside `server/src/integration/tenant.adapter.js` (`getTenant`, `isTenantActive`, `listTenantMembers`) with HTTP/RPC calls to Module 2.

---

## 4. Integrating Module 4 (Platform Analytics)

Module 4 can pull aggregate, privacy-safe counts (never PII or project titles/bodies) from:

```
GET /api/internal/tenant-metrics?tenantId=<optional-object-id>
Header: x-service-api-key: <INTERNAL_API_KEY>
```

Example response (`200 OK`):
```json
{
  "success": true,
  "data": {
    "generatedAt": "2026-12-08T15:30:00.000Z",
    "tenants": [
      {
        "tenantId": "67...",
        "name": "Acme Corp",
        "status": "active",
        "totalMembers": 5,
        "activeMembers": 4,
        "totalProjects": 18,
        "archivedProjects": 2,
        "completedProjects": 7,
        "overdueProjects": 1,
        "totalTasks": 42,
        "completedTasks": 29
      }
    ]
  }
}
```

Missing or invalid `x-service-api-key` returns `401 UNAUTHORIZED` or `403 FORBIDDEN_SERVICE_KEY`.

---

## 5. Module 3 API Endpoints Summary

- **Health**: `GET /api/health`
- **Real-Time (Socket.IO)**: `/socket.io` authenticated from the `httpOnly` JWT cookie; sockets join only `tenant:<tenantId>` from the verified token.
- **Campaigns (canonical & legacy aliases)**: `/api/campaigns/*`, `/api/projects/*`, and `/api/records/*`
  - `GET /api/projects` (supports `search`, `status`, `priority`, `assignedTo`, `dueFrom`, `dueTo`, `quickFilter`, `archived=true`, `sortBy`, `sortOrder`, `page`, `limit`)
  - `POST /api/projects`
  - `PATCH /api/projects/:id/status` (fast status transition + activity log)
  - `DELETE /api/projects/:id` (soft-delete archive; Admin or permitted user)
  - `POST /api/projects/:id/restore` (Admin only)
  - `DELETE /api/projects/:id/permanent` (Admin only hard delete + tasks/comments cleanup)
  - `POST /api/projects/bulk` (`action: 'status' | 'assign' | 'archive' | 'delete'`)
  - `GET /api/projects/export` (CSV export of active filtered projects)
- **Workspace**:
  - `GET /api/workspace/summary`
  - `GET /api/workspace/trends`
  - `GET /api/workspace/workload`
  - `GET /api/workspace/my-work`
  - `GET /api/workspace/activity` (filterable by `userId`, `action`, `from`, `to`, `page`, `limit`)
  - `GET /api/workspace/members`
  - `GET /api/workspace/reports/export.csv`
