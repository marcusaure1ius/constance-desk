import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { runTool, toMcpResult } from "@/lib/agent/tool-registry";
import { toolsFor } from "@/lib/agent/tools";
import { isValidAgentKey } from "@/lib/api-auth";
import { boardScope, issuer, matchesIssuer } from "@/lib/oauth/config";
import { verifyAccess } from "@/lib/oauth/grants";

const handler = createMcpHandler(
  (server) => {
    // Инструменты берутся из общего реестра: тот же список видит телеграм-бот.
    for (const tool of toolsFor({ surface: "mcp" })) {
      server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: {
            readOnlyHint: !tool.mutation,
            destructiveHint: tool.impact === "irreversible",
            openWorldHint: false,
          },
          _meta: { securitySchemes: [{ type: "oauth2", scopes: [boardScope] }] },
        },
        async (args) => toMcpResult(await runTool(tool, args))
      );
    }
  },
  { serverInfo: { name: "constance", version: "1.0.0" }, capabilities: { tools: {} } },
  { basePath: "/api/mcp", maxDuration: 60 }
);

const verifyToken = async (
  request: Request,
  bearerToken?: string
): Promise<AuthInfo | undefined> => {
  if (bearerToken && isValidAgentKey(bearerToken)) {
    return { token: bearerToken, scopes: [boardScope], clientId: "agent" };
  }
  const origin = issuer();
  if (!origin || !matchesIssuer(request, origin) || new URL(request.url).pathname !== "/api/mcp/mcp") return undefined;
  return verifyAccess(bearerToken);
};

const authHandler = withMcpAuth(handler, verifyToken, {
  required: true,
  resourceUrl: issuer() ?? undefined,
});

export { authHandler as GET, authHandler as POST };
