import Link from "next/link";
import { ArrowLeft, Clock3, PanelsTopLeft } from "lucide-react";
import { LogoIcon } from "@/components/logo-icon";
import { Card } from "@/components/ui/card";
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
  if (manage) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
        <p className="text-sm text-muted-foreground">Constance</p>
        <h1 className="text-2xl font-semibold">Доступ ChatGPT</h1>
        <form action="/api/oauth/consent" method="post" className="space-y-5">
          {params.has("revoked") && <p role="status">Доступ отозван.</p>}
          <p>
            Здесь можно отключить все подключения ChatGPT через OAuth. Для повторного доступа
            потребуется ваше согласие.
          </p>
          <Button type="submit" name="decision" value="revoke" variant="destructive">
            Отозвать доступ
          </Button>
        </form>
        <Link href="/" className="text-sm underline">
          К доске
        </Link>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-muted/50 px-4 py-8">
      <Card className="w-full max-w-md gap-6 p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <LogoIcon size={30} />
          Constance
        </div>
        <h1 className="text-balance text-2xl font-semibold tracking-tight">
          Разрешить ChatGPT доступ к доске?
        </h1>
        <div className="space-y-5 leading-relaxed">
          <div className="flex gap-3">
            <PanelsTopLeft aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="font-semibold">Все проекты</h2>
              <p className="mt-1 text-muted-foreground">
                ChatGPT и подключённые агенты смогут читать, создавать, изменять и удалять задачи и
                заметки.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Clock3 aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="font-semibold">До 90 дней</h2>
              <p className="mt-1 text-muted-foreground">
                Доступ действует, даже когда доска закрыта. Его можно в любой момент{" "}
                <Link
                  href="/oauth/authorize"
                  className="underline underline-offset-3 hover:text-foreground"
                >
                  отозвать в настройках
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
        <form action="/api/oauth/consent" method="post" className="flex gap-3 border-t pt-5">
          <input type="hidden" name="request" value={params.toString()} />
          <Button
            type="submit"
            name="decision"
            value="deny"
            variant="outline"
            className="h-11 flex-1"
          >
            Отмена
          </Button>
          <Button type="submit" name="decision" value="allow" className="h-11 flex-[2]">
            Разрешить доступ
          </Button>
        </form>
      </Card>
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />К доске
      </Link>
    </main>
  );
}
