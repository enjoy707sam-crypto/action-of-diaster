# Security Specification & Red Team Audit — SITUATION AI

## 1. Data Invariants
1. **Strict Ownership & Email Verification**: Every user document (`/users/{userId}/private/profile` and `/users/{userId}/savedPlans/{planId}`) can only be read, listed, created, updated, or deleted when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Identity Integrity**: `UserPrivateProfile.uid` and `SavedActionPlan.ownerId` must strictly equal `request.auth.uid` on creation and remain immutable on update.
3. **Path Variable Hardening**: Every `{userId}` and `{planId}` path parameter on single-document operations must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. **No Shadow Fields or Unbounded Payloads**: Strict `keys().hasAll(...)` + `keys().hasOnly(...)` allowlisting and `.size()` limits on every string and array (`steps.size() >= 1 && steps.size() <= 12`).
5. **Temporal Integrity**: `createdAt` (and `updatedAt`) must equal `request.time` on creation/update; `createdAt` is immutable once written.
6. **PII Isolation**: User email and display name live strictly inside `/users/{userId}/private/profile` with owner-only read/write—no blanket `isSignedIn()` reads.

## 2. The "Dirty Dozen" Adversarial Test Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Read**: Read `/users/userA/savedPlans/plan1` with `auth = null`.
2. **Unverified Email Write**: Create `/users/userA/savedPlans/plan1` with `email_verified = false`.
3. **Cross-User Read (PII Leak)**: User B attempts to `get` `/users/userA/private/profile`.
4. **Cross-User List**: User B attempts to `list` `/users/userA/savedPlans`.
5. **Identity Spoofing on Create**: User A attempts to create `/users/userA/savedPlans/plan1` with `ownerId: "userB"`.
6. **Shadow / Ghost Field Injection**: User A attempts to create a `SavedActionPlan` with an extra field `isAdmin: true` or `isVerified: true`.
7. **Path ID Poisoning**: User A attempts to create `/users/userA/savedPlans/bad..id$withSpaces` violating `^[a-zA-Z0-9_\-]+$`.
8. **Payload Exhaustion (Denial of Wallet)**: User A submits a `summary` string exceeding 2000 characters or `steps` with 50 items.
9. **Client-Forged Timestamp**: User A submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immortal Field Mutation**: User A updates `/users/userA/savedPlans/plan1` attempting to mutate `ownerId` or `createdAt`.
11. **Invalid Enum Value**: User A submits `riskLevel: "SUPER_EXTREME"` or `mode: "unknown"`.
12. **Unmatched Collection Access**: Any read/write to an undeclared path such as `/admin/config` or `/public/logs` hits the global catch-all deny rule.
