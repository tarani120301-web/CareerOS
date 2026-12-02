# CareerOS Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `users/{userId}` stores student `email` and academic profile; `list` on `/users` is strictly denied (`if false`), and `get/create/update` requires `request.auth.uid == userId` and `email_verified == true`.
2. **Parent Existence (Master Gate)**: All subcollection documents (`skills`, `milestones`, `projects`, `opportunities`, `applications`, `nudges`) require the parent `/users/{userId}` document to exist on create/update/delete.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Bounded Strings & Arrays**: All strings have explicit `.size()` caps, IDs match `^[a-zA-Z0-9_\-]+$`, and arrays are capped (`<= 20` items) to prevent resource exhaustion.
5. **Action-Based Updates**: Every `allow update` begins with `isValid[Entity](incoming())` and validates `affectedKeys().hasOnly(...)`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-user read**: Authenticated user B reads `/users/userA`. -> `PERMISSION_DENIED`
2. **User collection scraping**: Authenticated user lists `/users`. -> `PERMISSION_DENIED`
3. **Unverified email write**: Token with `email_verified: false` writes `/users/userA`. -> `PERMISSION_DENIED`
4. **UID spoofing**: User A creates skill under `/users/userA/skills/sql` with `uid: "userB"`. -> `PERMISSION_DENIED`
5. **Shadow ghost field**: Create `/users/userA` with extra field `isAdmin: true`. -> `PERMISSION_DENIED`
6. **ID poisoning**: Write `/users/userA/skills/bad$id` with invalid characters. -> `PERMISSION_DENIED`
7. **Orphaned subcollection write**: Create `/users/userA/milestones/m1` when `/users/userA` does not exist. -> `PERMISSION_DENIED`
8. **Timestamp forgery**: Create milestone with backdated `createdAt` != `request.time`. -> `PERMISSION_DENIED`
9. **Immutable `uid` mutation**: Update skill changing `uid`. -> `PERMISSION_DENIED`
10. **Status enum bypass**: Update milestone with `status: "hacked"`. -> `PERMISSION_DENIED`
11. **Oversized payload**: Create project with `problemStatement` > 1000 chars. -> `PERMISSION_DENIED`
12. **Unfiltered list**: List `/users/userA/skills` without `uid == auth.uid` alignment. -> `PERMISSION_DENIED`
