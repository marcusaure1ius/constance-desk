import { error } from "@/lib/oauth/config";
import { readClientForm } from "@/lib/oauth/form";
import { revoke } from "@/lib/oauth/grants";

export async function POST(request: Request) {
  const form = await readClientForm(request);
  if (form instanceof Response) return form;
  const token = form.params.get("token");
  if (!token) return error("invalid_request");
  await revoke(form.origin, token);
  return new Response(null, { headers: { "Cache-Control": "no-store" } });
}
