# Security Specification — santa. Secret Santa 2026

## 1. Data Invariants
- Secret Santa assignments (`giverId -> recipientId`) and individual access code hashes never enter Firestore, client-side JavaScript, `localStorage`, or organiser dashboard API responses.
- All Firestore reads/writes on `/events/{eventId}` and `/events/{eventId}/participants/{participantId}` require verified Google authentication (`request.auth.token.email_verified == true`) and strict organiser ownership/admin status (`isAdmin()`).
- Every document ID path variable is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
- Every write enforces strict schema validation (`keys().hasAll` + `keys().hasOnly` on create; `affectedKeys().hasOnly` + `isValid*()` on update), string length bounds, and server timestamp integrity (`request.time`).
- `allow list` queries strictly validate `resource.data.ownerUid == request.auth.uid || isAdmin()`.

## 2. Adversarial Payloads Blocked by Rules
1. Unauthenticated read on `/events/santa-2026` -> PERMISSION_DENIED
2. Unverified email admin read (`email_verified: false`) -> PERMISSION_DENIED
3. Non-admin signed-in user reading `/events/santa-2026/participants/ariv` -> PERMISSION_DENIED
4. Self-assignment to `/admins/{uid}` via client write -> PERMISSION_DENIED
5. Shadow field injection (`{ isSuperAdmin: true }`) on `/events/santa-2026` -> PERMISSION_DENIED
6. Oversized document ID (`> 128` chars) or invalid characters in `{participantId}` -> PERMISSION_DENIED
7. Forged `createdAt` timestamp not equal to `request.time` -> PERMISSION_DENIED
8. Mutating immutable `ownerUid` or `createdAt` during update -> PERMISSION_DENIED
9. Blanket `list` query by non-admin -> PERMISSION_DENIED
10. Oversized `name` string (`> 80` chars) in participant document -> PERMISSION_DENIED
11. Missing parent `/events/{eventId}` when creating participant sub-doc -> PERMISSION_DENIED
12. Storing unexpected assignment field (`assignedRecipientId`) on participant doc -> PERMISSION_DENIED
