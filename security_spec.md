# ZEORA CRM Security Specification (Phase 0)

## 1. Data Invariants
1. **Multi-Tenant Isolation**: Every CRM business record (`leads`, `contacts`, `companies`, `deals`, `tasks`, `activities`, `meetings`, `campaigns`, `tickets`, `notifications`, `automation_rules`, `automation_logs`, `comm_templates`, `team_invites`, `settings`) MUST carry an immutable `organizationId` matching the authenticated user's `users/{uid}.organizationId`.
2. **Identity Integrity**: On `create`, `createdBy` MUST strictly equal `request.auth.uid`. On `update`, `createdBy` and `organizationId` MUST remain unchanged.
3. **Verified Authentication**: Every read/write requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Role-Based Access Control (RBAC)**: Roles live inside `/organizations/{orgId}/members/{uid}` and `/users/{uid}` (never trusted from client tokens or claims). Viewers have read-only access to business data. Only org owners/admins (or bootstrapped verified platform admin `zeenathnisha2411@gmail.com`) can modify org settings, team invites, or other users' roles.
5. **PII Isolation**: User email and phone are isolated under `/users/{userId}/private/info` readable only by the owning user or platform admin.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change on update; `updatedAt` must equal `request.time` on create and update.
7. **Schema & Volumetric Integrity**: Every string has strict `.size()` bounds; arrays (`tags`, `participants`) are bounded to `<= 20` items with first-element type validation; numeric fields (`value`, `estimatedValue`, `budget`, `score`, `probability`) are range-checked.
8. **List Query Enforcement**: Every `allow list` verifies `resource.data.organizationId == userOrgId()` (or `recipientId == request.auth.uid` for notifications). No blanket `isSignedIn()` reads.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User in `org_A` queries `leads` where `organizationId == 'org_B'`.
2. **Spoofed Creator**: User `u1` creates a `lead` with `createdBy: 'u2'`.
3. **Shadow Field Injection**: User creates a `deal` containing an unexpected field `isVerified: true`.
4. **Unverified Admin Email Spoof**: Request has `email: 'zeenathnisha2411@gmail.com'` with `email_verified: false`.
5. **Viewer Write Attempt**: User with role `viewer` tries to create or update a `lead`.
6. **ID Poisoning**: Creating `/leads/` with a 300-character document ID containing spaces or `$`.
7. **Value Poisoning**: Updating a `deal`'s `value` to a string `"999999"` or negative number `-500`.
8. **Immutable Field Swap**: Updating a `contact` to change its `organizationId` or `createdBy`.
9. **Client Timestamp Forgery**: Creating a `task` with a forged past `createdAt` instead of `serverTimestamp()`.
10. **Self-Privilege Escalation**: Non-admin user updates `/users/{uid}` changing `role` from `viewer` to `super_admin`.
11. **PII Snooping**: User `u1` reads `/users/u2/private/info`.
12. **Array Overflow**: Creating a `contact` with `tags` containing 50 strings.
