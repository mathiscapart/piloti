import { CheckCircle2, Gift } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requireCan } from "@/lib/require-can";

export const metadata: Metadata = { title: "Don envoyé" };

// #60 — fin du parcours « Proposer un don ». Il n'existe aucune page de dons
// côté donateur : sans cet écran, il retombait sur le formulaire vide.
// Page purement informative, sans identifiant ni donnée du don : l'atteindre en
// tapant l'URL ne révèle rien.
export default async function DonationSentPage() {
  await requireCan("donation.create");

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:px-8 md:py-16">
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-forest-soft/50 px-6 py-10 text-center">
        <CheckCircle2 className="size-12 text-forest" />
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-earth md:text-3xl">
            Merci, votre proposition est envoyée !
          </h1>
          <p className="text-trail">
            Elle part en validation auprès d&apos;un responsable. Elle
            n&apos;entre dans le stock qu&apos;une fois acceptée.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 pt-2 sm:w-auto sm:flex-row">
          <Button asChild size="lg">
            <Link href="/dashboard">Retour à l&apos;accueil</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/dons/nouveau">
              <Gift />
              Proposer un autre don
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
