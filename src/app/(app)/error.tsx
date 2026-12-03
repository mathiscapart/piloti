"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

// #86 — erreur de rendu dans une page du groupe (app), affichée dans le cadre
// de l'app. Aucun détail technique : seul le `digest` (identifiant généré par
// Next pour les erreurs serveur, sans contenu) est montré, comme référence à
// donner au support pour retrouver l'erreur dans les journaux du serveur.
// Pas de <title> : il doublerait celui de la page (deux <title> dans <head>),
// l'onglet garde donc le titre fixe de la page (#81).
// Pas de console.error : le serveur journalise déjà, et le message d'une
// erreur levée côté client peut contenir des données personnelles.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
      <div className="rounded-full bg-brick-soft p-4 text-brick-ink">
        <TriangleAlert className="size-8" />
      </div>
      <h1 className="text-2xl font-black text-earth">Une erreur est survenue</h1>
      <p className="text-trail">
        La page n&apos;a pas pu s&apos;afficher. Réessaie dans un instant ; si le problème
        persiste, préviens un responsable.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {/* retry() recharge les données du segment puis le réaffiche ; reset()
            réafficherait sans recharger, donc la même erreur serveur. */}
        <Button onClick={() => retry()}>Réessayer</Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Retour au tableau de bord</Link>
        </Button>
      </div>
      {digest ? (
        <p className="font-mono text-xs text-trail">Référence : {digest}</p>
      ) : null}
    </div>
  );
}
