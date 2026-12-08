# Security Specification & Payload-First Verification

## 1. Data Invariants
1. **Identity Integrity**: No user may create or mutate a `users/{uid}` document with an elevated `role` (`university_admin`, `system_admin`, `lecturer`) unless verified as an administrator (`isAdmin()`). Self-registration defaults strictly to `student` and `isActive: true`.
2. **PII Isolation**: `students/{studentId}` and `users/{uid}` contain PII (`email`, `phone`, `address`). Public unauthenticated reads are strictly prohibited; students may only read their own record (`resource.data.ownerUid == request.auth.uid`).
3. **Examination Result Integrity**: Students may ONLY read `examination_results` where `resource.data.studentUid == request.auth.uid && resource.data.publicationStatus == 'Published'`. Lecturers and admins enforce controlled updates with monotonic `version` increment and immutable `createdAt`.
4. **Path & Size Hardening**: Every document ID must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string property has an explicit `.size() <= MAX` bound.
5. **Email Spoofing Guard**: Bootstrapped admin email checks always require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Self-escalation on `/users/{uid}` setting `role: "system_admin"` by non-admin -> `PERMISSION_DENIED`
2. Shadow field `isVerified: true` injected on `/users/{uid}` update -> `PERMISSION_DENIED`
3. Unverified email claim spoofing `margaretnduta@students.tukenya.ac.ke` (`email_verified: false`) -> `PERMISSION_DENIED`
4. Cross-student `get` on `/students/{otherId}` by student -> `PERMISSION_DENIED`
5. Blanket `list` query on `/students` by student without `ownerUid == auth.uid` -> `PERMISSION_DENIED`
6. Student reading unpublished (`Draft`) `/examination_results/{id}` -> `PERMISSION_DENIED`
7. Student creating or updating `/examination_results/{id}` -> `PERMISSION_DENIED`
8. Spoofed `createdAt` timestamp (`!= request.time`) on `/students/{id}` create -> `PERMISSION_DENIED`
9. Mutating immutable `createdAt` or `ownerUid` on `/students/{id}` update -> `PERMISSION_DENIED`
10. Document ID poisoning (>128 chars or special characters) on `/courses/{badId}` -> `PERMISSION_DENIED`
11. Unbounded 1MB string injected into `title` on `/news/{id}` -> `PERMISSION_DENIED`
12. Non-admin modifying `/university_settings/main` or `/synchronization_events/{id}` -> `PERMISSION_DENIED`
