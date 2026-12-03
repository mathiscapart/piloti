"use client";

// #86 — dernier recours : erreur dans le layout racine ou dans le layout (app)
// (session, notifications). Remplace tout le document : ni globals.css, ni
// polices, ni composants de l'app — styles en ligne aux couleurs SGDF
// (sand, earth, trail, forest de globals.css) et lien <a> simple qui recharge
// la page entière. Aucun détail technique, pas de console.error (cf. error.tsx).
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#faf7f2",
          color: "#2c1810",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <title>Erreur — Piloti</title>
        <main style={{ maxWidth: "28rem", padding: "1.5rem" }}>
          <p style={{ fontSize: "1.5rem", fontWeight: 900, color: "#2d6a4f" }}>Piloti</p>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 900 }}>Une erreur est survenue</h1>
          <p style={{ color: "#6b7280" }}>
            L&apos;application n&apos;a pas pu s&apos;afficher. Réessaie dans un instant ; si le
            problème persiste, préviens un responsable.
          </p>
          <p style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                border: "none",
                borderRadius: "9999px",
                padding: "0.75rem 1.25rem",
                background: "#2d6a4f",
                color: "#ffffff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Réessayer
            </button>
            <a
              href="/dashboard"
              style={{
                borderRadius: "9999px",
                padding: "0.75rem 1.25rem",
                border: "1px solid #6b7280",
                color: "#2c1810",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Retour au tableau de bord
            </a>
          </p>
          {digest ? (
            <p style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#6b7280" }}>
              Référence : {digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
