import { getSessionUser } from "@/lib/auth/guards";
import type { AppLocale } from "@/i18n/routing";
import { Header, type HeaderLabels } from "@/components/layout/header";

export async function HeaderAuthWrapper({
  locale,
  labels,
}: {
  locale: AppLocale;
  labels: HeaderLabels;
}) {
  const user = await getSessionUser();
  return (
    <Header
      locale={locale}
      labels={labels}
      user={
        user
          ? {
              name: user.name,
              role: user.role,
            }
          : null
      }
    />
  );
}
