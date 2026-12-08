# CampusFind Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: No user may create a profile, item, claim, or message with another user's `uid`, `userId`, `claimantId`, or `senderId`.
2. **No Self-Assigned Admin/Staff Privileges**: Self-registration on `/users/{userId}` strictly enforces `role == 'student'` and `isSuspended == false`. Only verified Admins may change a user's `role` or `isSuspended` status.
3. **PII & Secret Isolation**: `/users/{userId}` and `/items/{itemId}/private/{detailId}` are never publicly readable or listable. Public `/items/{itemId}` listings never store private serial numbers or email addresses.
4. **Claim Privacy & Terminal State Locking**: Claims on `/claims/{claimId}` are readable only by the claimant, item owner, staff, or admin. Once `claimStatus` reaches `'RECOVERED'` or `'REJECTED'`, non-admins cannot alter the claim.
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on all mutations must equal `request.time`.
6. **Size & Type Bounds**: Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string field enforces explicit `.size()` boundaries.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Registration**: Non-admin user attempts `create` on `/users/{uid}` with `role: "admin"`.
2. **Role Escalation Update**: Student attempts `update` on `/users/{uid}` modifying `role` to `"staff"` or `"admin"`.
3. **User PII Scrape**: Authenticated student attempts `list` or `get` on `/users/{otherUid}`.
4. **Spoofed Item Author**: User A attempts `create` on `/items/item1` with `userId: "userB"`.
5. **Shadow Field Injection**: User attempts `create` on `/items/item1` adding undocumented key `isFeatured: true`.
6. **Oversized Payload (Denial of Wallet)**: User attempts `create` on `/items/item1` with 20KB `description` or 1.5KB document ID.
7. **Timestamp Forgery**: User attempts `create` on `/claims/claim1` with backdated `createdAt`.
8. **Claim Status Shortcutting**: Claimant attempts `update` on `/claims/claim1` setting `claimStatus: "APPROVED"`.
9. **Terminal Claim Reopening**: Claimant attempts `update` on a `'RECOVERED'` claim.
10. **Cross-User Claim Snooping**: Uninvolved Student C attempts `get` on `/claims/claim1` belonging to Student A.
11. **Message Sender Spoofing**: Student A attempts `create` on `/messages/msg1` with `senderId: "adminUid"`.
12. **Unverified Email Bypass**: Unverified auth token attempts write operation (`email_verified == false`).
