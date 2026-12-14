// #108 — après un refus serveur, React 19 réinitialise le <form> : l'action
// renvoie donc la saisie (`values`) pour que le formulaire la réaffiche.
import { describe, expect, it } from "vitest";

import { formKey, formValues, withFormValues } from "./form-values";

const fd = (entries: [string, string | Blob][]) => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};

describe("formValues", () => {
  it("renvoie les champs texte tels que saisis", () => {
    expect(
      formValues(fd([["name", "Tente 4p"], ["totalQty", "0"], ["notes", ""]])),
    ).toEqual({ name: "Tente 4p", totalQty: "0", notes: "" });
  });

  it("ignore les fichiers, qui ne peuvent pas être réinjectés", () => {
    const values = formValues(
      fd([["amount", "12"], ["receipt", new File(["x"], "recu.jpg")]]),
    );
    expect(values).toEqual({ amount: "12" });
  });

  it("ne renvoie jamais un mot de passe, un jeton ni un secret", () => {
    const values = formValues(
      fd([
        ["email", "a@b.fr"],
        ["password", "s3cret"],
        ["confirmPassword", "s3cret"],
        ["currentPassword", "old"],
        ["token", "abc"],
        ["resetToken", "abc"],
        ["apiSecret", "abc"],
      ]),
    );
    expect(values).toEqual({ email: "a@b.fr" });
  });

  it("garde un champ ordinaire dont le nom contient « pass »", () => {
    expect(formValues(fd([["passengers", "4"]]))).toEqual({ passengers: "4" });
  });

  it("ignore les champs internes de Next ($ACTION_…)", () => {
    expect(formValues(fd([["$ACTION_ID_abc", ""], ["label", "Couchage"]]))).toEqual({
      label: "Couchage",
    });
  });
});

describe("withFormValues", () => {
  it("joint la saisie à une erreur", () => {
    expect(withFormValues(fd([["label", "Racine"]]), { error: "Existe déjà." })).toEqual({
      error: "Existe déjà.",
      values: { label: "Racine" },
    });
  });

  it("laisse un succès tel quel : le formulaire se vide comme avant", () => {
    expect(withFormValues(fd([["label", "Racine"]]), { error: null })).toEqual({
      error: null,
    });
  });
});

describe("formKey", () => {
  it("change quand la saisie renvoyée change, pour remonter le <form>", () => {
    expect(formKey(undefined)).toBe(formKey(undefined));
    expect(formKey({ category: "A" })).not.toBe(formKey(undefined));
    expect(formKey({ category: "A" })).not.toBe(formKey({ category: "B" }));
  });
});
