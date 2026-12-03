// Tests de src/modules/inventory/loan-controls.ts — visibilité des contrôles de
// la liste /prets (issue #227). Chaque contrôle doit suivre EXACTEMENT la
// permission de sa cible : un trésorier seul ne doit pas voir « Nouveau prêt »,
// « Retour » ni le séchage, qui mènent à un refus.

import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/enums";
import { can } from "@/lib/permissions";
import { loanListControls } from "./loan-controls";

const ALL_TRUE = {
  createLoan: true,
  returnLoan: true,
  equipmentLink: true,
  markDrying: true,
  borrowerLink: true,
};
const ALL_FALSE = {
  createLoan: false,
  returnLoan: false,
  equipmentLink: false,
  markDrying: false,
  borrowerLink: false,
};

// `roles` porte l'ensemble des rôles du compte (US-32) ; `role` n'en est que
// le miroir d'affichage, ignoré par `can()`.
const user = (roles: string[], status = "ACTIVE") =>
  ({ role: roles[0], roles, status }) as Parameters<typeof can>[0];

describe("loanListControls", () => {
  it.each([
    ["TRESORIER seul : seul le lien emprunteur", user(["TRESORIER"]), { ...ALL_FALSE, borrowerLink: true }],
    ["CHEF : tout", user(["CHEF"]), ALL_TRUE],
    [
      "RESPONSABLE_MATERIEL seul : tout sauf le lien emprunteur",
      user(["RESPONSABLE_MATERIEL"]),
      { ...ALL_TRUE, borrowerLink: false },
    ],
    ["RESPONSABLE_GROUPE : tout", user(["RESPONSABLE_GROUPE"]), ALL_TRUE],
    ["PARENT : rien", user(["PARENT"]), ALL_FALSE],
    ["CHEF + TRESORIER (compte seed) : tout", user(["CHEF", "TRESORIER"]), ALL_TRUE],
    ["ADMIN : tout", user(["ADMIN"]), ALL_TRUE],
    ["CHEF non ACTIVE (PENDING) : rien", user(["CHEF"], "PENDING"), ALL_FALSE],
  ])("%s", (_nom, u, attendu) => {
    expect(loanListControls(u)).toEqual(attendu);
  });

  it.each(ROLES)(
    // Garde-fou de dérive : fige la correspondance contrôle → permission de la
    // cible (relevée sur les gardes serveur), pour chaque rôle seul.
    "%s seul : correspondance contrôle → permission de la cible inchangée",
    (role) => {
      const u = user([role]);
      expect(loanListControls(u)).toEqual({
        createLoan: can(u, "loan.create"),
        returnLoan: can(u, "loan.return.validate"),
        equipmentLink: can(u, "equipment.view"),
        markDrying: can(u, "equipment.status.change"),
        borrowerLink: can(u, "member.view"),
      });
    },
  );
});
