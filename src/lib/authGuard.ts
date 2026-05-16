import { NextResponse } from "next/server";
import { getServerSession, normalizeAppRole } from "@/lib/auth";

export async function authGuard() {
  try {
    const session = await getServerSession();

    if (!session?.user) {
      console.log("[Auth] missing session");

      if (process.env.NODE_ENV === "development") {
        console.log("[Auth] using dev fallback");
        return {
          user: { id: "dev-user", role: "SUPER_ADMIN", tenantId: "dev" },
          tenantId: "dev",
          error: null,
        };
      }

      return {
        user: null,
        tenantId: null,
        error: NextResponse.json(
          { success: false, message: "Unauthorized" },
          { status: 401 }
        ),
      };
    }

    return {
      user: {
        ...session.user,
        role: normalizeAppRole(session.user.role) ?? session.user.role ?? null,
      },
      tenantId: session.user.tenantId || null,
      error: null,
    };
  } catch (error) {
    console.error("[Auth] guard error:", error);
    return {
      user: null,
      tenantId: null,
      error: NextResponse.json(
        { success: false, message: "Internal Auth Error" },
        { status: 500 }
      ),
    };
  }
}
