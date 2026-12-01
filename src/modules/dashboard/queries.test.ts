// Tests de la tuile « comptes en attente » du tableau de bord (#59).
// La destination doit être la file de validation (/admin/inscriptions), et la
// tuile ne doit apparaître que pour qui peut réellement ouvrir cette page.
// `@/lib/permissions` n'est PAS mocké : on s'appuie sur la vraie matrice.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => {
  const zero = () => vi.fn(async () => 0);
  return {
    db: {
      // `$transaction` reçoit un tableau de promesses déjà lancées.
      $transaction: vi.fn(async (ops: Promise<number>[]) => Promise.all(ops)),
      user: {
        count: vi.fn(async (args?: { where?: { status?: string } }) =>
          args?.where?.status === "PENDING" ? 1 : 0,
        ),
      },
      expense: { count: zero() },
      incident: { count: zero() },
      campPlace: { count: zero() },
      event: { count: zero() },
    },
  };
});
vi.mock("@/modules/communication/moderation-queries", () => ({
  listReports: vi.fn(async () => []),
}));
vi.mock("@/modules/finance/campaigns", () => ({
  getFamilyDues: vi.fn(async () => []),
}));

import type { CurrentUser } from "@/lib/get-current-user";
import { EXTRA_ROLES, PRIMARY_ROLES } from "@/lib/enums";
import { can, canAccessAdminZone } from "@/lib/permissions";
import { getActionItems } from "./queries";

const user = (role: string, roles: string[]) =>
  ({
    id: `${role}-1`,
    role,
    roles,
    status: "ACTIVE",
    unit: null,
    ledUnits: [],
  }) as unknown as CurrentUser;

const tuileComptes = async (u: CurrentUser) =>
  (await getActionItems(u)).find((i) => i.key === "comptes");

describe("getActionItems — tuile « comptes »", () => {
  beforeEach(() => vi.clearAllMocks());

  it("pointe vers la file de validation /admin/inscriptions", async () => {
    const item = await tuileComptes(user("ADMIN", ["ADMIN"]));
    expect(item?.count).toBe(1);
    expect(item?.href).toBe("/admin/inscriptions");
  });

  it("n'apparaît que pour qui a `user.approve`, et reste accessible à la page", async () => {
    const profils: CurrentUser[] = [
      ...PRIMARY_ROLES.map((r) => user(r, [r])),
      // Casquette portée par un PARENT : la permission vient de la casquette.
      ...EXTRA_ROLES.map((r) => user("PARENT", ["PARENT", r])),
    ];

    let sansPermission = 0;
    for (const u of profils) {
      const item = await tuileComptes(u);
      const label = `${u.role}+${u.roles}`;
      // Même permission que `requireCan("user.approve")` de la page. Limite :
      // `user.manage` a aujourd'hui la même matrice, ce test ne les distingue pas.
      expect(Boolean(item), label).toBe(can(u, "user.approve"));
      if (!can(u, "user.approve")) sansPermission++;
      if (item) expect(canAccessAdminZone(u), label).toBe(true);
    }
    // Garde-fou : la boucle contient bien des rôles sans la permission.
    expect(sansPermission).toBeGreaterThan(0);
  });
});
