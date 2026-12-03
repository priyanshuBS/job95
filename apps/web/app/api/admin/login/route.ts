import { ADMIN_COOKIE, loginThrottled, sessionValue, tokenMatches } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin login: form POST with the ADMIN_TOKEN → httpOnly session cookie. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "0";
  const url = new URL(req.url);
  const back = (msg: string) => Response.redirect(new URL(`/admin/login?e=${msg}`, url), 303);
  if (loginThrottled(ip)) return back("wait");

  let token = "";
  try {
    const form = await req.formData();
    token = String(form.get("token") ?? "").slice(0, 200);
  } catch {
    return back("bad");
  }
  const session = sessionValue();
  if (!session) return back("off");
  if (!tokenMatches(token)) return back("bad");

  const secure = url.protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/admin",
      "Set-Cookie": `${ADMIN_COOKIE}=${session}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * 24 * 3600}${secure}`,
      "Cache-Control": "no-store",
    },
  });
}
