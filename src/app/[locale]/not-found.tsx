import { Link } from "@/i18n/navigation";
import { buttonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LocaleNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>404</CardTitle>
          <CardDescription>Page not found / പേജ് കണ്ടെത്താനായില്ല</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/" className={buttonClassName({ variant: "primary" })}>
            Home / ഹോം
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
