import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Button } from "@/components/ui/button";
import { authorization, issuer } from "@/lib/oauth/config";
import { isSessionValid, SESSION_COOKIE } from "@/lib/session";

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const origin = issuer();
  if (!origin) notFound();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value !== "string") notFound();
    params.set(key, value);
  }
  if (!(await isSessionValid((await cookies()).get(SESSION_COOKIE)?.value))) {
    redirect("/login?oauth=" + encodeURIComponent(params.toString()));
  }
  const manage = !params.size || params.toString() === "revoked=1";
  if (!manage && !authorization(params, origin)) {
    return (
      <main className="mx-auto max-w-md p-8">
        Запрос подключения недействителен. Начните подключение заново в ChatGPT.
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <p className="text-sm text-muted-foreground">Constance</p>
      <h1 className="text-2xl font-semibold">
        {manage ? "Доступ ChatGPT" : "Разрешить ChatGPT доступ к доске?"}
      </h1>
      <form action="/api/oauth/consent" method="post" className="space-y-5">
        {manage ? (
          <>
            {params.has("revoked") && <p role="status">Доступ отозван.</p>}
            <p>
              Здесь можно отключить все подключения ChatGPT через OAuth. Для повторного доступа
              потребуется ваше согласие.
            </p>
            <Button type="submit" name="decision" value="revoke" variant="destructive">
              Отозвать доступ
            </Button>
          </>
        ) : (
          <>
            <p>
              ChatGPT и подключённые агенты смогут читать, создавать, менять и удалять задачи и
              заметки во всех ваших проектах.
            </p>
            <p>
              Доступ действует до 90 дней, в том числе когда доска закрыта. Отозвать его можно на
              странице /oauth/authorize.
            </p>
            <input type="hidden" name="request" value={params.toString()} />
            <div className="flex gap-3">
              <Button type="submit" name="decision" value="deny" variant="outline">
                Отмена
              </Button>
              <Button type="submit" name="decision" value="allow">
                Разрешить доступ
              </Button>
            </div>
          </>
        )}
      </form>
      <Link href="/" className="text-sm underline">
        К доске
      </Link>
    </main>
  );
}
