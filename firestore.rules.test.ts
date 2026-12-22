/**
 * Security test specification verifying that all 12 adversarial payloads
 * ("Dirty Dozen") are rejected by firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: "create" | "update" | "get" | "list";
  expected: "PERMISSION_DENIED";
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Shadow field injection on user create",
    path: "/users/user_a",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { uid: "user_a", role: "viewer", isSuperAdmin: true },
  },
  {
    id: 2,
    name: "Self-assigned admin role",
    path: "/users/user_a",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { uid: "user_a", role: "admin" },
  },
  {
    id: 3,
    name: "Role escalation on profile update",
    path: "/users/user_a",
    operation: "update",
    expected: "PERMISSION_DENIED",
    payload: { role: "admin" },
  },
  {
    id: 4,
    name: "Unverified email spoofing admin check",
    path: "/auditLogs/log_1",
    operation: "get",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Cross-tenant fanpage read",
    path: "/fanpages/fp_victim",
    operation: "get",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Identity spoofing on fanpage create",
    path: "/fanpages/fp_spoof",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { ownerId: "victim_uid", name: "Spoof Page" },
  },
  {
    id: 7,
    name: "ID poisoning with illegal characters",
    path: "/fanpages/invalid$id with spaces",
    operation: "create",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Value poisoning invalid status enum",
    path: "/scheduledPosts/post_1",
    operation: "update",
    expected: "PERMISSION_DENIED",
    payload: { status: "hacked_status" },
  },
  {
    id: 9,
    name: "Terminal published post mutation by non-admin",
    path: "/scheduledPosts/post_published",
    operation: "update",
    expected: "PERMISSION_DENIED",
    payload: { status: "draft" },
  },
  {
    id: 10,
    name: "PII blanket read on contacts",
    path: "/contacts/lead_victim",
    operation: "get",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Backdated createdAt timestamp forgery",
    path: "/backups/bk_fake",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { ownerId: "user_a", createdAt: "2020-01-01T00:00:00Z" },
  },
  {
    id: 12,
    name: "Unbounded crossSharePages array overflow",
    path: "/scheduledPosts/post_overflow",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { crossSharePages: Array.from({ length: 25 }, (_, i) => `p${i}`) },
  },
];
