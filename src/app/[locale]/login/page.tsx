import { notFound } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  return (
    <main>
      <div className="card auth-wrap">
        <h1>{dict.auth.loginTitle}</h1>
        <LoginForm dict={dict.auth} locale={locale} />
      </div>
    </main>
  );
}
