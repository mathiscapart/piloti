// #108 — React 19 réinitialise un <form action={…}> après chaque action, même
// refusée : sans renvoi de la saisie, l'utilisateur perd tout ce qu'il a tapé.
// L'action renvoie donc `values` (via `withFormValues`), que le formulaire
// réinjecte en `defaultValue` et dans la `key` du <form> (D-053).

import type { ActionResult, FormValues } from "./types";

// Jamais renvoyés au navigateur, même saisis : mots de passe, jetons, secrets.
const SENSITIVE_KEY = /password|token|secret/i;

/** Saisie texte d'un FormData, sans fichiers, champs sensibles ni champs internes de Next. */
export function formValues(formData: FormData): FormValues {
  const values: FormValues = {};
  for (const [key, value] of formData) {
    if (typeof value !== "string") continue; // File : non réinjectable
    if (key.startsWith("$") || SENSITIVE_KEY.test(key)) continue;
    values[key] = value;
  }
  return values;
}

/** Joint la saisie à un refus ; un succès reste tel quel (le formulaire se vide). */
export function withFormValues<T extends ActionResult>(formData: FormData, result: T): T {
  return result.error ? { ...result, values: formValues(formData) } : result;
}

/** `key` du <form> : le remonte quand la saisie renvoyée change, pour que les
 * Select (Radix et natifs) reprennent bien la valeur renvoyée. */
export function formKey(values: FormValues | undefined): string {
  return JSON.stringify(values ?? null);
}
