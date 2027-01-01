import { createClient } from "@/lib/supabase/server";
import { rotinaMarkup } from "./markup";
import { preferencesMarkup } from "./preferences-markup";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return new Response(null, { status: 401 });
  return new Response(new URL(request.url).searchParams.get("preferencias")==="1" ? preferencesMarkup : rotinaMarkup.replace("</body>", '<script type="module" src="/rotina-ui/personal-plan.mjs?v=1"></script></body>'), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; object-src 'none'; form-action 'none'",
    },
  });
}
