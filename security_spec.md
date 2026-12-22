# SocialFlow Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched document paths are denied for read and write.
2. **Owner & Admin Isolation**: Every operational record (`fanpages`, `scheduledPosts`, `contacts`, `backups`) is strictly scoped to `ownerId == request.auth.uid` or verified admin.
3. **PII Isolation**: User private email/phone data (`/users/{userId}/private/{docId}`) and CRM contact phone numbers (`/contacts/{contactId}`) are never readable by non-owners.
4. **Prevent Privilege Escalation**: Users cannot self-assign `admin` or `manager` roles when creating or updating `/users/{userId}` profiles.
5. **Strict Timestamps & Immutable Ownership**: `createdAt == request.time` on creation, `updatedAt == request.time` on update, and `ownerId`/`createdAt` are immutable after creation.
6. **Path & Size Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars) and every string/array field enforces explicit size bounds.

## 2. The "Dirty Dozen" Adversarial Test Payloads
1. **Shadow Field Injection on User Create**: Including `isSuperAdmin: true` in `/users/{uid}`.
2. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: "admin"`.
3. **Role Escalation on Profile Update**: Updating `role` field on own `/users/{uid}` profile.
4. **Email Spoofing Without Verification**: Attempting admin read with `email_verified: false`.
5. **Cross-Tenant Fanpage Read/List**: Listing `/fanpages` without owner filter or reading another user's fanpage.
6. **Identity Spoofing on Fanpage Create**: Creating `/fanpages/fp_evil` with `ownerId: "victim_uid"`.
7. **ID Poisoning**: Creating a document with a 200-character invalid document ID containing `$` or spaces.
8. **Value Poisoning on Post Update**: Updating `status` on `/scheduledPosts/{id}` with an invalid enum `"hacked"` or 10KB string.
9. **Terminal State Mutation**: Non-admin attempting to edit a `/scheduledPosts/{id}` after `status == "published"`.
10. **PII Blanket Access**: Authenticated non-owner reading `/contacts/{contactId}` or `/users/{otherUid}/private/info`.
11. **Backdated Timestamp Forgery**: Creating a `/backups/{id}` record with client-forged `createdAt` not equal to `request.time`.
12. **Array Overflow Attack**: Creating `/scheduledPosts/{id}` with `crossSharePages` containing > 10 entries.
