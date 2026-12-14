import { describe, expect, it } from "vitest";

import { isResetTokenAccepted } from "./reset-password-link";

// #90 — Un lien de réinitialisation invalide doit être signalé dès l'arrivée sur
// la page, avec un lien pour en redemander un, sans révéler la raison de l'échec.

const CALLBACK = "http://localhost:3000/reset-password";

function redirect(location: string | null, status = 302) {
  return new Response(null, { status, headers: location === null ? {} : { Location: location } });
}

describe("isResetTokenAccepted", () => {
  it("accepte une 302 dont la Location porte le jeton", () => {
    expect(isResetTokenAccepted(redirect(`${CALLBACK}?token=abc123`))).toBe(true);
  });

  it("refuse une 302 vers ?error=INVALID_TOKEN", () => {
    expect(isResetTokenAccepted(redirect(`${CALLBACK}?error=INVALID_TOKEN`))).toBe(false);
  });

  it("refuse une 302 sans Location", () => {
    expect(isResetTokenAccepted(redirect(null))).toBe(false);
  });

  it("refuse une Location non parsable", () => {
    expect(isResetTokenAccepted(redirect("http://[::1"))).toBe(false);
  });

  it("refuse une 302 dont la Location n'a ni jeton ni erreur", () => {
    expect(isResetTokenAccepted(redirect(CALLBACK))).toBe(false);
  });

  it("refuse une Location qui porte le jeton ET une erreur", () => {
    expect(isResetTokenAccepted(redirect(`${CALLBACK}?token=abc123&error=INVALID_TOKEN`))).toBe(false);
  });

  it("refuse un statut autre que 302, même avec un jeton dans Location", () => {
    expect(isResetTokenAccepted(redirect(`${CALLBACK}?token=abc123`, 200))).toBe(false);
    expect(isResetTokenAccepted(redirect(`${CALLBACK}?token=abc123`, 500))).toBe(false);
  });

  it("refuse une 429 JSON (limite de débit)", () => {
    const res = Response.json({ code: "RATE_LIMITED", message: "Trop de tentatives." }, { status: 429 });
    expect(isResetTokenAccepted(res)).toBe(false);
  });
});
