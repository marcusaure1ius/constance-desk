import { NextRequest } from "next/server";
import { isSessionValid, SESSION_COOKIE } from "@/lib/session";
import { authorization, callback, error, issuer, matchesIssuer } from "@/lib/oauth/config";
import { issueCode, revoke } from "@/lib/oauth/grants";

export async function POST(request: NextRequest) {
  const origin = issuer();
  if (
    !origin ||
    !matchesIssuer(request, origin) ||
    request.headers.get("origin") !== origin ||
    !(await isSessionValid(request.cookies.get(SESSION_COOKIE)?.value))
  ) {
    return error("access_denied", 403);
  }
  const form = await request.formData();
  const decision = form.get("decision");
  if (decision === "revoke") {
    await revoke(origin);
    return Response.redirect(origin + "/oauth/authorize?revoked=1", 303);
  }
  const params = new URLSearchParams(String(form.get("request")));
  const grant = authorization(params, origin);
  if (!grant || (decision !== "allow" && decision !== "deny")) return error("invalid_request");
  const redirect = new URL(callback);
  redirect.searchParams.set("iss", origin);
  if (grant.state !== null) redirect.searchParams.set("state", grant.state);
  if (decision === "allow") {
    redirect.searchParams.set("code", await issueCode(origin, grant.challenge, grant.scope));
  } else {
    redirect.searchParams.set("error", "access_denied");
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: redirect.href,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
