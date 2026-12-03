import { ADMIN_COOKIE } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST() {
  return new Response(null, {
    status: 303,
    headers: { Location: "/admin/login", "Set-Cookie": `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`, "Cache-Control": "no-store" },
  });
}
