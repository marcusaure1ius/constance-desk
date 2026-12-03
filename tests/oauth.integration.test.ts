import { afterAll, describe, expect, it, vi } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { closeTestDb, createTestDb } from "./helpers/test-db";
import { oauthGrants } from "@/lib/db/schema";
import { GET as metadata } from "@/app/.well-known/oauth-authorization-server/route";
import { GET as protectedResource } from "@/app/.well-known/oauth-protected-resource/route";
import { POST as consent } from "@/app/api/oauth/consent/route";
import { POST as token } from "@/app/api/oauth/token/route";
import { POST as revoke } from "@/app/api/oauth/revoke/route";
import { POST as mcp } from "@/app/api/mcp/[transport]/route";
import { SESSION_COOKIE } from "@/lib/session";

vi.mock("@/lib/db", async () => ({ db: (await import("./helpers/test-db")).createTestDb() }));
vi.mock("@/lib/session", () => ({
  SESSION_COOKIE: "test-session",
  isSessionValid: async (value?: string) => value === "owner",
}));

const origin = "https://" + randomUUID() + ".example.org";
const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
const resource = origin + "/api/mcp/mcp";
const verifier = "v".repeat(64);
const params = {
  client_id: "constance-chatgpt",
  redirect_uri: callback,
  response_type: "code",
  scope: "board:write offline_access",
  resource,
  state: "a+b & c",
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
};
function approve(overrides = {}, decision = "allow", source = origin, session = "owner") {
  return consent(
    new NextRequest(origin + "/api/oauth/consent", {
      method: "POST",
      headers: { origin: source, cookie: SESSION_COOKIE + "=" + session },
      body: new URLSearchParams({
        decision,
        request: new URLSearchParams({ ...params, ...overrides }).toString(),
      }),
    }),
  );
}
function form(fields: Record<string, string>) {
  return new Request(origin + "/api/oauth/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: params.client_id, resource, ...fields }),
  });
}
async function code() {
  const response = await approve();
  expect(response.status).toBe(303);
  const location = new URL(response.headers.get("location")!);
  expect(location.origin + location.pathname).toBe(callback);
  expect(location.searchParams.get("iss")).toBe(origin);
  expect(location.searchParams.get("state")).toBe(params.state);
  return location.searchParams.get("code")!;
}
function redeem(value: string, overrides = {}) {
  return token(
    form({
      grant_type: "authorization_code",
      code: value,
      code_verifier: verifier,
      redirect_uri: callback,
      ...overrides,
    }),
  );
}
function refresh(value: string) {
  return token(form({ grant_type: "refresh_token", refresh_token: value }));
}
function list(access: string) {
  return mcp(
    new Request(resource, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + access,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    }),
  );
}

describe("OAuth ChatGPT на PostgreSQL", () => {
  vi.stubEnv("MCP_OAUTH_ISSUER", origin);
  afterAll(async () => {
    await createTestDb().delete(oauthGrants).where(eq(oauthGrants.issuer, origin));
    await closeTestDb();
    vi.unstubAllEnvs();
  });
  it("публикует единый issuer, требует согласие владельца и точный callback", async () => {
    expect(await metadata().json()).toMatchObject({
      issuer: origin,
      authorization_response_iss_parameter_supported: true,
    });
    expect(await protectedResource().json()).toMatchObject({
      resource,
      authorization_servers: [origin],
    });
    expect((await approve({}, "allow", origin, "")).status).toBe(403);
    expect((await approve({}, "allow", "https://other.example")).status).toBe(403);
    for (const invalid of [
      { redirect_uri: callback + "/other" },
      { resource: origin },
      { client_id: "other" },
      { scope: "admin" },
      { code_challenge_method: "plain" },
    ]) {
      expect((await approve(invalid)).status).toBe(400);
    }
    const denial = new URL((await approve({}, "deny")).headers.get("location")!);
    expect(denial.searchParams.get("error")).toBe("access_denied");
    expect(denial.searchParams.has("code")).toBe(false);
  });
  it("проверяет PKCE, выдаёт доступ к MCP, обновляет и отзывает его", async () => {
    const value = await code();
    expect((await redeem(value, { code_verifier: "x".repeat(64) })).status).toBe(400);
    expect((await redeem(value, { resource: origin })).status).toBe(400);
    const first = await (await redeem(value)).json();
    const tools = await list(first.access_token);
    expect(tools.status).toBe(200);
    expect(await tools.text()).toContain("list_environments");
    const next = await (await refresh(first.refresh_token)).json();
    expect((await list(first.access_token)).status).toBe(401);
    expect((await list(next.access_token)).status).toBe(200);
    expect((await revoke(form({ token: next.refresh_token }))).status).toBe(200);
    expect((await list(next.access_token)).status).toBe(401);
    expect((await refresh(next.refresh_token)).status).toBe(400);
  });
  it("однократно обменивает код и отзывает цепочку при повторном обновлении", async () => {
    const value = await code();
    const responses = await Promise.all([redeem(value), redeem(value)]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 400]);
    const first = await (await redeem(await code())).json();
    const next = await (await refresh(first.refresh_token)).json();
    expect((await refresh(first.refresh_token)).status).toBe(400);
    expect((await list(next.access_token)).status).toBe(401);
  });
});
