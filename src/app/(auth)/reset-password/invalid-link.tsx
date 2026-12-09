import Link from "next/link";

// #90 — un seul écran pour tout lien refusé (absent, inconnu, expiré, déjà
// utilisé) : la raison n'est jamais révélée.
export function InvalidResetLink() {
  return (
    <div className="space-y-3 rounded-2xl bg-snow p-6 shadow-card">
      <p className="font-bold text-brick">Lien invalide ou expiré.</p>
      <p className="text-sm text-trail">
        <Link
          href="/forgot-password"
          className="font-bold text-forest underline-offset-4 hover:underline"
        >
          Demandez un nouveau lien
        </Link>
      </p>
    </div>
  );
}
