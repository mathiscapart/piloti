// Shared types used across modules and components.

/** Standard return type for all Server Actions in this project. */
export interface ActionResult {
  error: string | null;
  /** #108 — saisie renvoyée sur refus pour la réafficher (voir `src/lib/form-values.ts`). */
  values?: FormValues;
}

/** Saisie texte d'un formulaire, champ par champ (jamais de fichier ni de secret). */
export type FormValues = Record<string, string>;

/** Enregistrement d'un paiement : trop-perçu à confirmer explicitement (#121). */
export interface PaymentActionResult extends ActionResult {
  overpaymentCents?: number;
}
