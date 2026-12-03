// #79 — encart « Soldes des caisses » du tableau de bord finances.
// Prend le retour de listCashBoxes() (cashbox.ts) et reprend son total tel
// quel : un seul calcul de solde. Le total peut être négatif (D-048).

export function summarizeCashBoxes(list: {
  boxes: readonly { balanceCents: number }[];
  totalCents: number;
}): { count: number; totalCents: number } | null {
  if (list.boxes.length === 0) return null; // pas d'encart vide
  return { count: list.boxes.length, totalCents: list.totalCents };
}
