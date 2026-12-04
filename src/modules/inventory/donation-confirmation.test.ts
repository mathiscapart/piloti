// #60 — invariant : après l'envoi d'une proposition de don, le parent arrive sur
// une vraie page de confirmation (/dons/nouveau/envoye), pas sur le formulaire
// surmonté d'un bandeau `?notice=…`.
//
// Pourquoi : il n'existe aucune page de dons côté donateur, et le formulaire vidé
// ressemblait à une invitation à recommencer. Le bandeau dépendait en plus de
// `?notice`, que NoticeHandler retire de l'URL au montage. La page dédiée dit ce
// qui se passe ensuite (validation par un responsable) et propose deux sorties.
//
// Le dépôt ne teste pas les Server Actions à l'exécution : on garde la
// redirection par lecture du source (comme error-screens.test.ts), et on prouve
// le contenu de la page de confirmation par rendu serveur (react-dom/server).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// next/link demande un contexte de routeur absent hors de Next : un <a> suffit.
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: unknown }) =>
    createElement("a", { href }, children as never),
}));

const requireCan = vi.fn();
vi.mock("@/lib/require-can", () => ({
  requireCan: (...args: unknown[]) => requireCan(...args),
}));

const source = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

const ACTIONS = "src/modules/inventory/donation-actions.ts";
const FORM_PAGE = "src/app/(app)/dons/nouveau/page.tsx";

// Corps de createDonation : de sa déclaration jusqu'à la fonction exportée suivante.
function createDonationBody(): string {
  const src = source(ACTIONS);
  const start = src.indexOf("export async function createDonation");
  expect(start, "createDonation introuvable").toBeGreaterThanOrEqual(0);
  const next = src.indexOf("\nexport ", start + 1);
  return src.slice(start, next === -1 ? undefined : next);
}

function listSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return listSources(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

describe("confirmation d'envoi d'un don (#60)", () => {
  describe("createDonation (gardes par source)", () => {
    it("redirige vers /dons/nouveau/envoye", () => {
      expect(createDonationBody()).toContain('redirect("/dons/nouveau/envoye")');
    });

    it("redirige après withAudit, hors de tout try", () => {
      const body = createDonationBody();
      const audit = body.indexOf("await withAudit(");
      const redir = body.indexOf('redirect("/dons/nouveau/envoye")');
      expect(audit).toBeGreaterThanOrEqual(0);
      expect(redir).toBeGreaterThan(audit);
      // redirect() lève NEXT_REDIRECT : dans un try, il serait avalé.
      expect(body).not.toMatch(/\btry\s*\{/);
    });
  });

  describe("ancien paramètre notice", () => {
    it("« donation-submitted » n'apparaît plus dans src/", () => {
      const needle = "donation-" + "submitted";
      const self = join(process.cwd(), "src/modules/inventory/donation-confirmation.test.ts");
      const hits = listSources(join(process.cwd(), "src"))
        .filter((f) => f !== self)
        .filter((f) => readFileSync(f, "utf8").includes(needle))
        .map((f) => f.replace(process.cwd() + "/", ""));
      expect(hits).toEqual([]);
    });

    it("le formulaire /dons/nouveau ne lit plus searchParams", () => {
      expect(source(FORM_PAGE)).not.toContain("searchParams");
    });
  });

  describe("page /dons/nouveau/envoye (rendu serveur)", () => {
    beforeEach(() => {
      requireCan.mockReset();
      requireCan.mockResolvedValue({ id: "u1", role: "PARENT" });
    });

    it("vérifie la permission donation.create", async () => {
      const { default: Page } = await import("@/app/(app)/dons/nouveau/envoye/page");
      await Page();
      expect(requireCan).toHaveBeenCalledWith("donation.create");
    });

    it("affiche la confirmation et les deux liens de sortie", async () => {
      const { default: Page } = await import("@/app/(app)/dons/nouveau/envoye/page");
      const html = renderToStaticMarkup(await Page());
      expect(html).toMatch(/<a href="\/dashboard"[^>]*>[^<]*Retour à l(&#x27;|')accueil<\/a>/);
      // L'icône du lien est un <svg> : on tolère des balises, sans sortir du <a>.
      expect(html).toMatch(/<a href="\/dons\/nouveau"[^>]*>(?:(?!<\/a>)[\s\S])*Proposer un autre don<\/a>/);
      expect(html).toContain("une fois acceptée");
    });

    it("ne rend rien si la permission est refusée (requireCan redirige)", async () => {
      requireCan.mockRejectedValue(new Error("NEXT_REDIRECT"));
      const { default: Page } = await import("@/app/(app)/dons/nouveau/envoye/page");
      await expect(Page()).rejects.toThrow("NEXT_REDIRECT");
    });
  });
});
