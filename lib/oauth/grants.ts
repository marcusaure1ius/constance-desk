import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { oauthGrants as grants } from "@/lib/db/schema";
import { boardScope, clientId, issuer } from "./config";

const accessSeconds = 3600;
const lifetime = 90 * 86400;
const after = (seconds: number) => new Date(Date.now() + seconds * 1000);
const secret = () => randomBytes(32).toString("base64url");
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");

export async function issueCode(origin: string, challenge: string, scope: string) {
  const code = secret();
  await db.delete(grants).where(lt(grants.expires, new Date()));
  await db.insert(grants).values({
    issuer: origin,
    challenge,
    scope,
    codeHash: hash(code),
    expires: after(300),
  });
  return code;
}

export async function exchange(
  origin: string,
  input: { code: string; verifier: string } | { refresh: string; scope: string | null },
) {
  const access = "ca_" + secret();
  const refresh = "cr_" + secret();
  const values = {
    accessHash: hash(access),
    accessExpires: after(accessSeconds),
    refreshHash: hash(refresh),
  };
  const active = and(eq(grants.issuer, origin), gt(grants.expires, new Date()));
  let result: { scope: string } | undefined;
  if ("code" in input) {
    const matches = and(
      active,
      eq(grants.codeHash, hash(input.code)),
      eq(grants.challenge, hash(input.verifier)),
    );
    [result] = await db
      .update(grants)
      .set({ ...values, expires: after(lifetime) })
      .where(and(matches, isNull(grants.accessHash)))
      .returning({ scope: grants.scope });
    if (!result) await db.delete(grants).where(matches);
  } else {
    const previous = hash(input.refresh);
    const needsOffline = input.scope?.split(" ").includes("offline_access");
    [result] = await db
      .update(grants)
      .set({
        ...values,
        usedRefresh: sql`array_append(${grants.usedRefresh}, ${previous})`,
      })
      .where(
        and(
          active,
          eq(grants.refreshHash, previous),
          needsOffline
            ? sql`'offline_access' = ANY(string_to_array(${grants.scope}, ' '))`
            : undefined,
        ),
      )
      .returning({ scope: grants.scope });
    // Повторное использование уже обменянного токена отзывает всю цепочку.
    if (!result)
      await db.delete(grants).where(and(active, sql`${previous} = ANY(${grants.usedRefresh})`));
  }
  if (!result) return null;
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "Bearer",
    expires_in: accessSeconds,
    scope: ("scope" in input && input.scope) || result.scope,
  };
}

export async function verifyAccess(token?: string) {
  const origin = issuer();
  if (!origin || !token?.startsWith("ca_")) return undefined;
  const now = new Date();
  const [grant] = await db
    .select({ scope: grants.scope })
    .from(grants)
    .where(
      and(
        eq(grants.issuer, origin),
        eq(grants.accessHash, hash(token)),
        gt(grants.accessExpires, now),
        gt(grants.expires, now),
      ),
    );
  if (!grant?.scope.split(" ").includes(boardScope)) return undefined;
  return { token, scopes: [boardScope], clientId };
}

export async function revoke(origin: string, token?: string) {
  const digest = token === undefined ? null : hash(token);
  await db
    .delete(grants)
    .where(
      and(
        eq(grants.issuer, origin),
        digest === null
          ? undefined
          : or(eq(grants.accessHash, digest), eq(grants.refreshHash, digest)),
      ),
    );
}
