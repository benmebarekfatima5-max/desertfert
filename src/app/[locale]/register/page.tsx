import { notFound } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function RegisterPage({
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
        <h1>{dict.auth.registerTitle}</h1>
        <RegisterForm dict={dict.auth} locale={locale} />
      </div>
    </main>
  );
}
