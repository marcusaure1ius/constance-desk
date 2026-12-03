import { callback, error, json, resource, validScope } from "@/lib/oauth/config";
import { readClientForm } from "@/lib/oauth/form";
import { exchange } from "@/lib/oauth/grants";

export async function POST(request: Request) {
  const form = await readClientForm(request);
  if (form instanceof Response) return form;
  const { origin, params } = form;
  if (params.has("resource") && params.get("resource") !== resource(origin))
    return error("invalid_target");
  let tokens;
  switch (params.get("grant_type")) {
    case "authorization_code": {
      const code = params.get("code");
      const verifier = params.get("code_verifier") ?? "";
      if (!code || params.get("redirect_uri") !== callback || !/^[\w.~-]{43,128}$/.test(verifier)) {
        return error("invalid_grant");
      }
      tokens = await exchange(origin, { code, verifier });
      break;
    }
    case "refresh_token": {
      const scope = params.get("scope");
      if (scope !== null && !validScope(scope)) return error("invalid_scope");
      const refresh = params.get("refresh_token");
      if (!refresh) return error("invalid_grant");
      tokens = await exchange(origin, { refresh, scope });
      break;
    }
    default:
      return error("unsupported_grant_type");
  }
  return tokens ? json(tokens) : error("invalid_grant");
}
