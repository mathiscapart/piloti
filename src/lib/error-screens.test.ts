// #86 — invariant : les écrans 404 et d'erreur sont en français, sans détail
// technique, et ne dépendent ni de l'URL demandée ni du message de l'erreur.
//
// Sans ces fichiers, Next affiche ses écrans anglais par défaut (« This page
// could not be found », « Something went wrong »). Et un écran d'erreur qui
// affiche `error.message` ou l'URL peut exposer des données personnelles
// (mineurs) à l'écran d'un poste partagé ou dans une capture envoyée au support.
// Seul le `digest` (identifiant opaque généré par Next) est montré.
//
// Deux niveaux : gardes par lecture du source (comme page-titles.test.ts), et
// rendu serveur (react-dom/server, comme NextEventCard.test.ts) des quatre
// écrans, afin de prouver ce que le HTML contient réellement.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/link demande un contexte de routeur absent hors de Next : un <a> suffit.
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: unknown }) =>
    createElement("a", { href }, children as never),
}));

const FILES = {
  notFound: "src/app/not-found.tsx",
  appNotFound: "src/app/(app)/not-found.tsx",
  error: "src/app/(app)/error.tsx",
  globalError: "src/app/global-error.tsx",
} as const;

const source = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
// Code sans commentaires : les commentaires expliquent justement pourquoi on
// n'appelle pas console.error ou n'affiche pas le message.
const code = (f: string) => source(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const ALL = Object.values(FILES);

describe("écrans 404 et erreur (#86)", () => {
  describe("textes", () => {
    it.each(ALL)("%s ne contient aucun texte anglais par défaut de Next", (f) => {
      const src = source(f);
      for (const en of [
        "This page could not be found",
        "Something went wrong",
        "Try again",
        "Not Found",
        "Return Home",
      ]) {
        expect(src).not.toContain(en);
      }
    });
  });

  describe("structure", () => {
    it.each([FILES.notFound])(
      "%s exporte un title littéral non vide, sans « Piloti »",
      (f) => {
        const m = source(f).match(/export const metadata[^=]*=\s*\{[^}]*?title:\s*"([^"]*)"/);
        expect(m, "export const metadata avec title littéral").not.toBeNull();
        expect(m![1].trim()).not.toBe("");
        expect(m![1]).not.toContain("Piloti");
      },
    );

    it.each([FILES.error, FILES.globalError])("%s commence par \"use client\"", (f) => {
      expect(source(f).trimStart()).toMatch(/^["']use client["']/);
    });
  });

  describe("sécurité (gardes par source)", () => {
    it.each([FILES.error, FILES.globalError])(
      // Le message n'apparaît pas à l'écran : prouvé au rendu ci-dessous.
      "%s n'écrit rien dans la console du navigateur",
      (f) => {
        expect(code(f)).not.toMatch(/console\./);
      },
    );

    it.each(ALL)("%s ne lit pas l'URL demandée", (f) => {
      const src = code(f);
      expect(src).not.toMatch(/usePathname|useSearchParams|useParams/);
      expect(src).not.toMatch(/\bheaders\s*\(/);
      expect(src).not.toMatch(/\bparams\b/);
    });
  });

  describe("rendu serveur", () => {
    it("la 404 racine renvoie vers l'accueil", async () => {
      const { default: C } = await import("@/app/not-found");
      const html = renderToStaticMarkup(createElement(C));
      expect(html).toContain("Page introuvable");
      expect(html).toMatch(/<a href="\/">Retour à l(&#x27;|')accueil<\/a>/);
    });

    it("la 404 de l'app renvoie vers le tableau de bord", async () => {
      const { default: C } = await import("@/app/(app)/not-found");
      const html = renderToStaticMarkup(createElement(C));
      expect(html).toContain("Page introuvable");
      expect(html).toContain('<a href="/dashboard">Retour au tableau de bord</a>');
    });

    const secret = Object.assign(new Error("secret-perso@exemple.fr"), { digest: "abc123" });
    const noop = () => {};

    const renders = {
      "error.tsx": async (error: unknown) => {
        const { default: C } = await import("@/app/(app)/error");
        return renderToStaticMarkup(createElement(C, { error, retry: noop }));
      },
      "global-error.tsx": async (error: unknown) => {
        const { default: C } = await import("@/app/global-error");
        return renderToStaticMarkup(createElement(C, { error, retry: noop }));
      },
    };

    describe.each(Object.entries(renders))("%s", (_name, render) => {
      it("montre la référence (digest) mais jamais le message de l'erreur", async () => {
        const html = await render(secret);
        expect(html).toContain("Référence : abc123");
        expect(html).not.toContain("secret-perso");
        expect(html).toContain("Une erreur est survenue");
        expect(html).toContain("Réessayer");
      });

      it("sans digest, aucune référence", async () => {
        const html = await render(new Error("secret-perso@exemple.fr"));
        expect(html).not.toContain("Référence");
        expect(html).not.toContain("secret-perso");
      });

      it("tolère une erreur qui n'est pas une Error", async () => {
        const html = await render("secret-perso@exemple.fr");
        expect(html).not.toContain("Référence");
        expect(html).not.toContain("secret-perso");
      });
    });

    it("global-error rend <html lang=\"fr\">", async () => {
      const html = await renders["global-error.tsx"](secret);
      expect(html).toContain('<html lang="fr">');
    });
  });
});
