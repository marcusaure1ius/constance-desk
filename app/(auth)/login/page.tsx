import { isPinSet } from "@/lib/services/auth";
import { PinForm } from "@/components/auth/pin-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ oauth?: string | string[] }>;
}) {
  const { oauth } = await searchParams;
  const returnTo =
    typeof oauth === "string" ? "/oauth/authorize?" + new URLSearchParams(oauth).toString() : "/";
  const pinExists = await isPinSet();

  return (
    <div className="flex min-h-screen items-center justify-center">
      <PinForm mode={pinExists ? "login" : "setup"} returnTo={returnTo} />
    </div>
  );
}
