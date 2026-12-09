"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { rateLimitMessage } from "@/lib/auth-rate-limit";
import { passwordSchema } from "@/lib/password-policy";

export interface ResetPasswordResult {
  error: string | null;
}

const schema = z
  .object({
    // #90 — better-auth refuse au-delà de 128 caractères (maxPasswordLength par
    // défaut) avant même de lire le jeton : borné ici, le refus reste dans le
    // formulaire au lieu de passer pour un lien invalide.
    newPassword: passwordSchema.max(128, "128 caractères maximum."),
    confirmPassword: z.string().min(1, "Confirmez le mot de passe."),
    token: z.string().min(1, "Token manquant."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Les mots de passe ne correspondent pas.",
    path: ["confirmPassword"],
  });

export async function resetPasswordAction(
  _prev: ResetPasswordResult,
  formData: FormData,
): Promise<ResetPasswordResult> {
  const parsed = schema.safeParse({
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
    token: formData.get("token"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  try {
    await auth.api.resetPassword({
      body: {
        newPassword: parsed.data.newPassword,
        token: parsed.data.token,
      },
      headers: await headers(),
    });
  } catch (e) {
    const limited = rateLimitMessage(e);
    if (limited) return { error: limited };
    // #90 — jeton expiré, déjà utilisé ou inconnu (y compris expiré depuis
    // l'affichage du formulaire) : même écran que la page, sans le jeton dans
    // l'URL, quelle que soit la raison.
    // Panne inattendue : seul le type est journalisé. Une erreur Prisma peut
    // recopier les arguments de la requête, donc le jeton.
    if (!isAPIError(e)) {
      console.error("[resetPassword] échec inattendu:", e instanceof Error ? e.name : typeof e);
    }
    redirect("/reset-password");
  }

  redirect("/login?reset=1");
}
