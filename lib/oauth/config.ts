export const clientId = "constance-chatgpt";
export const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
export const boardScope = "board:write";
export const scopes = [boardScope, "offline_access"];

export function issuer() {
  // У всех сборок production один публичный адрес, включая релизы с новым URL.
  const value = process.env.MCP_OAUTH_ISSUER ??
    (process.env.VERCEL_ENV === "production" ? "https://constance-desk.vercel.app" : undefined);
  if (!value) return null;
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (value !== url.origin || (url.protocol !== "https:" && !(local && url.protocol === "http:"))) {
    throw new Error("MCP_OAUTH_ISSUER must be an HTTPS origin without a trailing slash");
  }
  return value;
}

export function resource(origin: string) {
  return origin + "/api/mcp/mcp";
}

// Next.js может нормализовать 127.0.0.1 в localhost во внутреннем URL.
// Внешний адрес всегда берём из конфигурации, Host только сверяем.
export function matchesIssuer(request: Request, origin: string) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return host === new URL(origin).host;
}

export function json(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  });
}

export function error(code: string, status = 400) {
  return json({ error: code }, status);
}

export function uniqueParams(params: URLSearchParams) {
  return new Set(params.keys()).size === params.size;
}

export function validScope(scope: string) {
  const requested = scope.split(" ");
  return requested.includes(boardScope) && requested.every((s) => scopes.includes(s));
}

export function authorization(params: URLSearchParams, origin: string) {
  const challenge = params.get("code_challenge") ?? "";
  const scope = params.get("scope") || boardScope;
  const target = params.get("resource");
  if (
    !uniqueParams(params) ||
    params.get("client_id") !== clientId ||
    params.get("redirect_uri") !== callback ||
    params.get("response_type") !== "code" ||
    params.get("code_challenge_method") !== "S256" ||
    !/^[\w-]{43}$/.test(challenge) ||
    (target !== null && target !== resource(origin)) ||
    !validScope(scope)
  )
    return null;
  return { challenge, scope, state: params.get("state") };
}
