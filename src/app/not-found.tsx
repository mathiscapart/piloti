import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page introuvable",
};

// #86 — 404 hors du cadre de l'app : URL qui ne correspond à aucune route, ou
// `notFound()` hors du groupe (app). Rendue dans le seul layout racine, sans
// session lue ici. Le lien vise « / », que le proxy envoie vers /login sans
// session et que src/app/page.tsx redirige vers /dashboard avec.
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <p className="text-2xl font-black text-forest">Piloti</p>
      <div className="rounded-full bg-forest-soft p-4 text-forest-ink">
        <SearchX className="size-8" />
      </div>
      <h1 className="text-2xl font-black text-earth">Page introuvable</h1>
      <p className="max-w-md text-trail">Cette page n&apos;existe pas ou a été supprimée.</p>
      <Button asChild>
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
