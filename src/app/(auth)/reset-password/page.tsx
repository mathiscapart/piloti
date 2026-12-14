import type { Metadata } from "next";
import Link from "next/link";

import { auth } from "@/lib/auth";
import { isResetTokenAccepted } from "@/lib/reset-password-link";

import { InvalidResetLink } from "./invalid-link";
import { ResetPasswordForm } from "./reset-form";

// Le jeton est dans l'URL : aucun Referer, même sans la politique de Traefik.
export const metadata: Metadata = { title: "Nouveau mot de passe", referrer: "no-referrer" };

// #90 — vérifie le jeton sans le consommer, par l'endpoint public que vise déjà
// le lien de l'email (GET /api/auth/reset-password/:token) : il lit la table de
// vérification et redirige vers `?token=` ou `?error=INVALID_TOKEN`, sans rien
// supprimer. Un préchargement de la page (client mail, antivirus) ne détruit
// donc pas le lien. Seul `resetPassword`, à l'envoi du formulaire, le consomme.
// Une panne (base indisponible) est journalisée par son seul type : une erreur
// Prisma peut recopier les arguments de la requête, donc le jeton.
async function isTokenUsable(token: string): Promise<boolean> {
  let response: Response;
  try {
    response = await auth.api.requestPasswordResetCallback({
      params: { token },
      query: { callbackURL: "/reset-password" },
      asResponse: true,
    });
  } catch (e) {
    console.error("[resetPassword] vérification impossible:", e instanceof Error ? e.name : typeof e);
    throw new Error("Vérification du lien de réinitialisation impossible.");
  }
  return isResetTokenAccepted(response);
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;

  if (typeof token !== "string" || !token || !(await isTokenUsable(token))) {
    return (
      <div className="w-full max-w-md space-y-6">
        <header className="text-center">
          <h1 className="text-4xl font-black text-forest">Piloti</h1>
        </header>
        <InvalidResetLink />
      </div>
    );
  }

  return (
    <div className="w-full max-w-md space-y-6">
      <header className="text-center">
        <h1 className="text-4xl font-black text-forest">Piloti</h1>
        <p className="mt-2 text-trail">Choisissez un nouveau mot de passe.</p>
      </header>

      <ResetPasswordForm token={token} />

      <p className="text-center text-sm text-trail">
        <Link
          href="/login"
          className="font-bold text-forest underline-offset-4 hover:underline"
        >
          Retour à la connexion
        </Link>
      </p>
    </div>
  );
}
