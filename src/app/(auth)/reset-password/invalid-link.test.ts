import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InvalidResetLink } from "./invalid-link";

// #90 — Le message d'un lien invalide s'affiche à l'arrivée sur la page, avec un
// lien vers /forgot-password (et non plus un renvoi vers la page de connexion).

describe("InvalidResetLink", () => {
  const html = renderToStaticMarkup(createElement(InvalidResetLink));

  it("affiche le message d'invalidité", () => {
    expect(html).toContain("Lien invalide ou expiré.");
  });

  it("propose un lien vers /forgot-password pour en redemander un", () => {
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain("Demandez un nouveau lien");
  });

  it("ne renvoie plus vers la page de connexion", () => {
    expect(html).not.toContain("Recommencez depuis la page de connexion");
  });
});
