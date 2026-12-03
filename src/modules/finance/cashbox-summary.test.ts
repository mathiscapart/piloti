// Tests de src/modules/finance/cashbox-summary.ts — encart « caisses » du
// tableau de bord finances. La fonction reprend le total déjà calculé par
// listCashBoxes() : un seul calcul de solde, jamais de recalcul ici.

import { describe, expect, it } from "vitest";
import { summarizeCashBoxes } from "./cashbox-summary";

describe("summarizeCashBoxes", () => {
  it("aucune caisse : pas d'encart (null)", () => {
    expect(summarizeCashBoxes({ boxes: [], totalCents: 0 })).toBeNull();
  });

  it("une caisse : reprend le total de l'entrée", () => {
    expect(
      summarizeCashBoxes({ boxes: [{ balanceCents: 12500 }], totalCents: 12500 }),
    ).toEqual({ count: 1, totalCents: 12500 });
  });

  it("plusieurs caisses : count = nombre de caisses, total repris tel quel", () => {
    expect(
      summarizeCashBoxes({
        boxes: [{ balanceCents: 10000 }, { balanceCents: 2500 }, { balanceCents: 500 }],
        totalCents: 13000,
      }),
    ).toEqual({ count: 3, totalCents: 13000 });
  });

  it("ne recalcule pas le total : celui de l'entrée fait foi", () => {
    // Soldes incohérents avec totalCents à dessein : preuve qu'on ne somme pas.
    expect(
      summarizeCashBoxes({
        boxes: [{ balanceCents: 100 }, { balanceCents: 200 }],
        totalCents: 999,
      }),
    ).toEqual({ count: 2, totalCents: 999 });
  });

  it("solde négatif (D-048) : jamais plafonné à 0 ni masqué", () => {
    expect(
      summarizeCashBoxes({
        boxes: [{ balanceCents: 30000 }, { balanceCents: -45000 }],
        totalCents: -15000,
      }),
    ).toEqual({ count: 2, totalCents: -15000 });
  });

  it("une caisse à solde 0 : l'encart est présent, c'est l'existence qui compte", () => {
    expect(
      summarizeCashBoxes({ boxes: [{ balanceCents: 0 }], totalCents: 0 }),
    ).toEqual({ count: 1, totalCents: 0 });
  });
});
