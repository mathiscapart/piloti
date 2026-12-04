// Issue #108 — quand une Server Action renvoie { error }, React 19 vide le
// formulaire. Les actions doivent renvoyer aussi `values` (saisie à ré-afficher),
// sans jamais y mettre de champ sensible. La vraie matrice `can` est utilisée.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    category: { findUnique: vi.fn(), aggregate: vi.fn() },
  },
}));
vi.mock("@/lib/get-current-user", () => ({ getCurrentUser: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Comme le vrai `redirect`, lève : un succès ne doit jamais passer pour un refus.
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/audit", () => ({ withAudit: vi.fn() }));

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/get-current-user";
import type { CurrentUser } from "@/lib/get-current-user";
import { createCategory } from "./category-actions";
import { createEquipment } from "./actions";
import { createDonation } from "./donation-actions";

const user = (role: string) =>
  ({
    id: `${role}-1`,
    firstName: "Test",
    lastName: "User",
    role,
    roles: [role],
    status: "ACTIVE",
    unit: null,
    ledUnits: [],
  }) as unknown as CurrentUser;

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

const prev = { error: null };

describe("actions inventaire — conservation de la saisie en erreur (#108)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue(user("RESPONSABLE_MATERIEL"));
  });

  it("createCategory : doublon → erreur + values de la saisie", async () => {
    vi.mocked(db.category.findUnique).mockResolvedValue({
      slug: "STOCK_RACINE",
      label: "[STOCK] racine",
    } as never);

    const res = await createCategory(
      prev,
      form({ label: "[STOCK] racine", parentSlug: "", canDry: "on" }),
    );

    expect(res.error).toContain("existe déjà");
    expect(res.values).toEqual({
      label: "[STOCK] racine",
      parentSlug: "",
      canDry: "on",
    });
  });

  it("createEquipment : quantité 0 → erreur + values de la saisie", async () => {
    const res = await createEquipment(
      prev,
      form({
        name: "[STOCK] qty zero",
        category: "X",
        totalQty: "0",
        condition: "BON",
      }),
    );

    expect(res?.error).toBeTruthy();
    expect(res?.values?.name).toBe("[STOCK] qty zero");
    expect(res?.values?.totalQty).toBe("0");
  });

  it("createDonation : quantité 0 → erreur + values de la saisie", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user("PARENT"));

    const res = await createDonation(
      prev,
      form({
        category: "X",
        name: "[STOCK] don",
        quantity: "0",
        condition: "BON",
      }),
    );

    expect(res.error).toBeTruthy();
    expect(res.values).toMatchObject({ name: "[STOCK] don", quantity: "0" });
  });

  it("createEquipment : un champ password n'est jamais renvoyé dans values", async () => {
    const res = await createEquipment(
      prev,
      form({
        name: "[STOCK] secret",
        totalQty: "0",
        password: "hunter2",
      }),
    );

    expect(res?.error).toBeTruthy();
    // values doit exister (sinon le garde-fou ne prouverait rien) mais sans password.
    expect(res?.values).toBeDefined();
    expect(res?.values).not.toHaveProperty("password");
    expect(res?.values?.name).toBe("[STOCK] secret");
  });
});
