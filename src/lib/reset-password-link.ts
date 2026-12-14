// Lit la réponse de GET /reset-password/:token (better-auth, appelé avec
// `asResponse: true`) : une 302 vers `?token=` si le jeton existe et n'a pas
// expiré, vers `?error=INVALID_TOKEN` sinon. Tout autre retour (limite, panne)
// vaut refus.
export function isResetTokenAccepted(response: Response): boolean {
  if (response.status !== 302) return false;
  const location = response.headers.get("location");
  if (!location) return false;
  let params: URLSearchParams;
  try {
    params = new URL(location, "http://localhost").searchParams;
  } catch {
    return false;
  }
  return params.has("token") && !params.has("error");
}
