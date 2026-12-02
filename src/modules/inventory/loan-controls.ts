import { can } from "@/lib/permissions";

/**
 * #227 — contrôles de la liste /prets visibles pour un utilisateur. Chacun
 * exige EXACTEMENT la permission de sa cible (garde serveur), pour ne jamais
 * afficher un bouton ou un lien qui mène à un refus.
 */
export interface LoanListControls {
  /** Bouton « Nouveau prêt » → /prets/nouveau. */
  createLoan: boolean;
  /** « Retourner » → /prets/[id]/retour et action `returnLoan`. */
  returnLoan: boolean;
  /** Nom du matériel en lien → /stock/[id]. */
  equipmentLink: boolean;
  /** « Séchage » (`DryingDialog`) → action `markAsDrying`. */
  markDrying: boolean;
  /** Nom de l'emprunteur en lien → /membres/[id]. */
  borrowerLink: boolean;
}

export function loanListControls(
  user: Parameters<typeof can>[0],
): LoanListControls {
  return {
    createLoan: can(user, "loan.create"),
    returnLoan: can(user, "loan.return.validate"),
    equipmentLink: can(user, "equipment.view"),
    markDrying: can(user, "equipment.status.change"),
    borrowerLink: can(user, "member.view"),
  };
}
