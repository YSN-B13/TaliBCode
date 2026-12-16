import { cookies } from "next/headers";
import { Suspense } from "react";
import { LOCALE_COOKIE, parseLanguage } from "@/lib/i18n";
import ProviderManager from "./ProviderManager";

export const metadata = {
  title: "Provider manager",
};

export default function ProviderPage() {
  return (
    <Suspense fallback={<p className="wrap">Opening provider settings…</p>}>
      <ProviderWorkspace />
    </Suspense>
  );
}

async function ProviderWorkspace() {
  const cookieStore = await cookies();
  const language = parseLanguage(cookieStore.get(LOCALE_COOKIE)?.value);
  return <ProviderManager initialLanguage={language} />;
}
