import { error, issuer, json, resource, scopes } from "@/lib/oauth/config";

export function GET() {
  const origin = issuer();
  if (!origin) return error("not_configured", 404);
  return json({
    resource: resource(origin),
    authorization_servers: [origin],
    scopes_supported: scopes,
    bearer_methods_supported: ["header"],
  });
}
