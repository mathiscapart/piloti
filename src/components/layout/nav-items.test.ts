import { describe, expect, it } from "vitest";
import { NAV_SECTIONS, PRIMARY_NAV } from "./nav-items";

const FULL_MENU = NAV_SECTIONS.flatMap((section) => section.items);
const inFullMenu = (href: string) => FULL_MENU.find((item) => item.href === href);

// L'accueil est volontairement hors du menu complet.
const HORS_MENU = ["/dashboard"];

describe("navigation : cohérence barre du bas / menu complet", () => {
  it("seules les entrées attendues de la barre du bas sont absentes du menu complet", () => {
    const sansEquivalent = PRIMARY_NAV.filter((item) => !inFullMenu(item.href)).map(
      (item) => item.href,
    );
    expect(sansEquivalent).toEqual(HORS_MENU);
  });

  it.each(
    PRIMARY_NAV.filter((item) => inFullMenu(item.href)).map((item) => [item.href, item] as const),
  )("%s : même permission requise dans la barre du bas et dans le menu complet", (href, primary) => {
    expect(primary.requires).toBe(inFullMenu(href)?.requires);
  });
});
