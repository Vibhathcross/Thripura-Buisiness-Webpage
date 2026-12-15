import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { requirePageAdmin } from "@/lib/auth/guards";
import { SkeletonCard } from "@/components/ui/skeleton";

async function AdminInboxRedirect({ locale }: { locale: AppLocale }) {
  await requirePageAdmin(locale);
  return redirect(`/${locale}/admin?tab=inbox`);
}

export default async function AdminInboxPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <SkeletonCard />
        </div>
      }
    >
      <AdminInboxRedirect locale={locale} />
    </Suspense>
  );
}
