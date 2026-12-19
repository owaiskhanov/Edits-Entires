# Stalite Ledger — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity**: Every authenticated read/write on user-owned or admin-owned records requires a signed-in Google account with `request.auth.token.email_verified == true`.
2. **Role Integrity (RBAC)**: Only verified `stalitemedia@gmail.com` (and runtime creator `owaiskhan722@gmail.com`) hold Admin privileges. Self-signup users are strictly constrained to `role: "editor"` and `payRatePerVideo: 0`.
3. **PII Isolation**: User documents containing `email` (`/users/{userId}`) can only be read by the document owner or an Admin. Only Admins may list `/users`.
4. **Submission Ownership**: Editors can only create submissions with `editorUid == request.auth.uid`, `status == "Pending"`, `payrollStatus == "Unpaid"`, `paidDate == ""`, `adminNote == ""`, and `approvedByUid == ""`.
5. **Terminal State Locking**: Once a video submission reaches `status == "Approved"`, the owning editor can no longer update or delete it. Only an Admin may modify or revert an Approved record.
6. **Payroll Integrity**: Only Admins can modify `payRatePerVideo`, `currency`, `payrollStatus`, `paidDate`, `approvedByUid`, `adminNote`, or create/read `/payrollBatches`.
7. **Temporal & Schema Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`. All documents enforce strict `hasAll` + `hasOnly` key allowlists, field types, regex patterns, and size limits verbatim from `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promote to Admin on Create** (`/users/uid1`): `{ uid: "uid1", role: "admin", ... }` as non-admin → `PERMISSION_DENIED`.
2. **Self-Inflate Pay Rate on Update** (`/users/uid1`): `{ payRatePerVideo: 500 }` as editor → `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: `request.auth.token.email == "stalitemedia@gmail.com"` with `email_verified: false` → `PERMISSION_DENIED`.
4. **PII Scraping List** (`list /users`): Editor attempts to query all user emails → `PERMISSION_DENIED`.
5. **Cross-Editor Submission Read** (`get /submissions/other_doc`): Editor reads another editor's submission → `PERMISSION_DENIED`.
6. **Unfiltered Submission List** (`list /submissions` without `where("editorUid", "==", uid)`): Editor attempts full collection list → `PERMISSION_DENIED`.
7. **Auto-Approve on Create** (`/submissions/s1`): Editor creates submission with `status: "Approved"` → `PERMISSION_DENIED`.
8. **Shadow Field Injection** (`/submissions/s1`): Editor adds `isVerified: true` ghost key → `PERMISSION_DENIED`.
9. **Owner Spoofing** (`/submissions/s1`): Editor creates submission with `editorUid: "someone_else"` → `PERMISSION_DENIED`.
10. **Edit Locked Approved Video** (`/submissions/s_approved`): Editor updates `title` or `videoUrl` after Admin approved it → `PERMISSION_DENIED`.
11. **Mark Own Video Paid** (`/submissions/s1`): Editor sets `payrollStatus: "Paid"` → `PERMISSION_DENIED`.
12. **ID Poisoning / Value Poisoning** (`/submissions/<1500 chars>` or `videoUrl: "javascript:alert(1)"`) → `PERMISSION_DENIED`.

## 3. Verification Mapping
- Every payload above is explicitly blocked by `/firestore.rules` boolean gates: `isVerifiedUser()`, `isAdmin()`, `isValidId()`, `isValidUserProfile()`, `isValidVideoSubmission()`, `isValidPayrollBatch()`, `affectedKeys().hasOnly(...)`, `existing().status != 'Approved'`, and `incoming().updatedAt == request.time`.
