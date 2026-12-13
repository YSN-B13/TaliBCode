import { cookies } from "next/headers";
import { Suspense } from "react";
import { LOCALE_COOKIE, parseLanguage } from "@/lib/i18n";
import Notebook from "./Notebook";

export default function ChatPage() {
  return (
    <Suspense fallback={<p className="wrap">Opening your exercise…</p>}>
      <ChatWorkspace />
    </Suspense>
  );
}

async function ChatWorkspace() {
  const cookieStore = await cookies();
  const language = parseLanguage(cookieStore.get(LOCALE_COOKIE)?.value);
  return <Notebook initialLanguage={language} />;
}
