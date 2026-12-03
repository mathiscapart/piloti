import { SearchX } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

// #86 — 404 dans le cadre de l'app (barre latérale) : rendue par le layout
// (app) quand une page du groupe appelle `notFound()`. Même message que la
// ressource soit absente ou hors de portée : la page ne doit rien révéler de
// plus que la 404 par défaut (ni l'URL demandée, ni la raison).
// Pas d'export `metadata` : Next ne le lit que sur le not-found racine ; ici
// l'onglet garde le titre fixe de la page (#81), ex. « Événement — Piloti ».
export default function AppNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
      <div className="rounded-full bg-forest-soft p-4 text-forest-ink">
        <SearchX className="size-8" />
      </div>
      <h1 className="text-2xl font-black text-earth">Page introuvable</h1>
      <p className="text-trail">Cette page n&apos;existe pas ou a été supprimée.</p>
      <Button asChild>
        <Link href="/dashboard">Retour au tableau de bord</Link>
      </Button>
    </div>
  );
}
