"use client";

import { useState, useEffect } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ActualizarClavePage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [sesionLista, setSesionLista] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });
  const supabase = createBrowserSupabaseClient();
  const router = useRouter();

  useEffect(() => {
    let authSubscription: { unsubscribe: () => void } | null = null;

    const setSessionUser = (session: any) => {
      if (session?.user) {
        setUserEmail(session.user.email ?? null);
        setSesionLista(true);
      }
    };

    const init = async () => {
      try {
        // 1. Manejar flujo PKCE / auth code (?code=...)
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get("code");
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data.session) {
            setSessionUser(data.session);
            return;
          } else if (error) {
            console.warn("Error canjeando code por sesión:", error.message);
            setMensaje({ tipo: "error", texto: `El enlace es inválido o ha expirado (${error.message}). Por favor solicita uno nuevo.` });
          }
        }

        // 2. Intentar capturar token del hash de la URL (#access_token=...)
        const hash = window.location.hash;
        if (hash && hash.includes("access_token")) {
          const params = new URLSearchParams(hash.replace("#", ""));
          const access_token = params.get("access_token");
          const refresh_token = params.get("refresh_token");

          if (access_token && refresh_token) {
            const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
            if (!error && data.session) {
              setSessionUser(data.session);
              return;
            }
          }
        }

        // 3. Verificar si ya hay una sesión activa (por ejemplo validada por cookies desde /auth/confirmar)
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setSessionUser(session);
          return;
        }

        // 4. Escuchar evento PASSWORD_RECOVERY o SIGNED_IN
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) {
            setSessionUser(session);
          }
        });
        authSubscription = subscription;
      } catch (err: any) {
        console.error("Error al inicializar sesión de recuperación:", err);
      }
    };

    void init();

    return () => {
      if (authSubscription) {
        authSubscription.unsubscribe();
      }
    };
  }, [supabase]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!sesionLista) {
      return setMensaje({ tipo: "error", texto: "Sesión no lista. Solicita un nuevo correo de recuperación." });
    }

    if (password !== confirmPassword) {
      return setMensaje({ tipo: "error", texto: "Las contraseñas no coinciden" });
    }

    if (password.length < 6) {
      return setMensaje({ tipo: "error", texto: "La contraseña debe tener al menos 6 caracteres" });
    }

    setLoading(true);
    setMensaje({ tipo: "", texto: "" });

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setMensaje({ tipo: "error", texto: error.message });
      setLoading(false);
    } else {
      setMensaje({ tipo: "success", texto: "✅ ¡Contraseña actualizada con éxito!" });
      setTimeout(() => router.push("/auth/login"), 2000);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-50 dark:bg-[#0f0f0f] flex items-center justify-center px-4 text-neutral-900 dark:text-white transition-colors duration-300">
      <form onSubmit={handleUpdate} className="bg-white dark:bg-neutral-900 p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-md space-y-6 transition-colors duration-300">
        <h1 className="text-2xl font-bold text-center">
          Nueva <span className="text-orange-500">Contraseña</span>
        </h1>

        {userEmail && (
          <div className="p-3 rounded-xl text-xs text-center bg-orange-500/10 text-orange-400 border border-orange-500/20">
            Cambiando contraseña para: <span className="font-semibold text-white">{userEmail}</span>
          </div>
        )}

        {!sesionLista && !mensaje.texto && (
          <div className="p-3 rounded text-xs text-center bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
            ⏳ Verificando sesión...
          </div>
        )}

        {mensaje.texto && (
          <div className={`p-3 rounded text-xs text-center ${mensaje.tipo === "error"
            ? "bg-red-500/10 text-red-500 border border-red-500/20"
            : "bg-green-500/10 text-green-500 border border-green-500/20"}`}>
            {mensaje.texto}
          </div>
        )}

        <div className="space-y-4">
          <input
            type="password"
            placeholder="Nueva contraseña"
            required
            disabled={!sesionLista}
            className="w-full bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 p-3 rounded-xl outline-none focus:border-orange-500 disabled:opacity-50 text-neutral-900 dark:text-white"
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            type="password"
            placeholder="Repetir contraseña"
            required
            disabled={!sesionLista}
            className="w-full bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 p-3 rounded-xl outline-none focus:border-orange-500 disabled:opacity-50 text-neutral-900 dark:text-white"
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={loading || !sesionLista}
          className="w-full bg-orange-500 py-3 rounded-full font-bold uppercase text-xs tracking-widest hover:bg-orange-400 disabled:opacity-50"
        >
          {loading ? "Procesando..." : "Actualizar ahora"}
        </button>

        {!sesionLista && (
          <p className="text-xs text-center text-neutral-500">
            Si el problema persiste,{" "}
            <a href="/auth/recuperar" className="text-orange-400 underline">
              solicita un nuevo correo
            </a>
          </p>
        )}
      </form>
    </main>
  );
}
