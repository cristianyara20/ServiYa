import { NextRequest, NextResponse } from "next/server";
import { createMiddlewareSupabaseClient } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const supabase = createMiddlewareSupabaseClient(request, response);

  const { data: { session } } = await supabase.auth.getSession();

  const isAuthPage = request.nextUrl.pathname.startsWith("/auth");
  const isDashboard = request.nextUrl.pathname.startsWith("/dashboard");
  const isAdminPage = request.nextUrl.pathname.startsWith("/dashboard/admin");

  // Si no hay sesión y trata de entrar al dashboard → redirige al login
  if (!session && isDashboard) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  // Protección del panel admin
  if (session && isAdminPage && session.user.user_metadata?.rol !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Si hay sesión y trata de entrar al login o register → redirige al dashboard
  // IMPORTANTE: Permitir /auth/actualizar-clave y /auth/confirmar para que no bloquee la recuperación
  const isActualizarClave = request.nextUrl.pathname.startsWith("/auth/actualizar-clave");
  const isConfirmar = request.nextUrl.pathname.startsWith("/auth/confirmar");

  if (session && isAuthPage && !isActualizarClave && !isConfirmar) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/auth/:path*"],
};
