import { error, issuer, json, scopes } from "@/lib/oauth/config";

export function GET() {
  const origin = issuer();
  if (!origin) return error("not_configured", 404);
  return json({
    issuer: origin,
    authorization_endpoint: origin + "/oauth/authorize",
    token_endpoint: origin + "/api/oauth/token",
    revocation_endpoint: origin + "/api/oauth/revoke",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    authorization_response_iss_parameter_supported: true,
    scopes_supported: scopes,
  });
}
