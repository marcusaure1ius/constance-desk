import { clientId, error, issuer, matchesIssuer, uniqueParams } from "./config";

export async function readClientForm(request: Request) {
  const origin = issuer();
  if (!origin || !matchesIssuer(request, origin)) return error("not_configured", 404);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return error("invalid_request");
  }
  const params = new URLSearchParams(await request.text());
  if (!uniqueParams(params)) return error("invalid_request");
  if (params.get("client_id") !== clientId || request.headers.has("authorization"))
    return error("invalid_client");
  return { origin, params };
}
