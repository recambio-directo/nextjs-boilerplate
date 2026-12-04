"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function LoginBox() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviandoReset, setEnviandoReset] = useState(false);
  const [resetEnviado, setResetEnviado] = useState(false);
  const [mostrarReset, setMostrarReset] = useState(false);
  const [emailReset, setEmailReset] = useState("");

  useEffect(() => {
    async function checkSession() {
      if (window.location.hash.includes("type=recovery")) {
        router.push("/auth/reset-password" + window.location.hash);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: perfil } = await supabase.from("usuarios").select("tipo, activo").eq("id", user.id).single();
      if (!perfil || perfil.activo === false) return;
      if (perfil.tipo === "proveedor") { router.push("/dashboard/proveedor"); return; }
      if (perfil.tipo === "admin") { router.push("/admin"); return; }
      router.push("/dashboard");
    }
    checkSession();
  }, []);

  async function iniciarSesion() {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { alert(error.message); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const { data: perfil } = await supabase.from("usuarios").select("tipo, activo").eq("id", user!.id).single();
    if (perfil && perfil.activo === false) {
      await supabase.auth.signOut();
      alert("Tu cuenta está pendiente de verificación. Recibirás un email cuando esté activa. Si tienes dudas escríbenos a info@recambio-directo.com");
      return;
    }
    if (perfil?.tipo === "proveedor") { router.push("/dashboard/proveedor"); return; }
    if (perfil?.tipo === "admin") { router.push("/admin"); return; }
    router.push("/dashboard");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") iniciarSesion();
  }

  async function enviarResetPassword() {
    if (!emailReset) { alert("Introduce tu email"); return; }
    setEnviandoReset(true);
    const { error } = await supabase.auth.resetPasswordForEmail(emailReset, { redirectTo: `${window.location.origin}/auth/reset-password` });
    setEnviandoReset(false);
    if (error) { alert("Error: " + error.message); return; }
    setResetEnviado(true);
  }

  return (
    <div style={{ background: "#FFFFFF", border: "1px solid #D5DCE7", padding: "clamp(24px, 3vw, 34px)", borderRadius: "20px", boxShadow: "0 1px 2px rgba(11,18,34,0.04), 0 20px 50px rgba(11,18,34,0.08)", color: "#0B1222" }}>
      {!mostrarReset ? (
        <>
          <h2 style={{ fontSize: 24, fontWeight: 900, marginTop: 0, marginBottom: 6, color: "#0B1222", letterSpacing: "-0.02em" }}>Accede a tu cuenta</h2>
          <p style={{ color: "#55627A", fontSize: 14, marginBottom: 22 }}>Plataforma exclusiva para profesionales del sector</p>
          <input type="email" aria-label="Email profesional" autoComplete="email" placeholder="Email profesional" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={handleKeyDown} style={inputStyle} />
          <input type="password" aria-label="Contraseña" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={handleKeyDown} style={inputStyle} />
          <button onClick={iniciarSesion} style={loginButton}>INICIAR SESIÓN →</button>
          <a href="/registro" style={registerButton}>CREAR CUENTA GRATIS</a>
          <button onClick={() => setMostrarReset(true)} style={{ background: "none", border: "none", color: "#1D4ED8", fontWeight: 700, cursor: "pointer", fontSize: 14, marginTop: 8, padding: "12px 0", width: "100%", textAlign: "center" as const }}>¿Olvidaste tu contraseña?</button>
        </>
      ) : (
        <>
          <h2 style={{ fontSize: 24, fontWeight: 900, marginTop: 0, marginBottom: 6, color: "#0B1222", letterSpacing: "-0.02em" }}>Recuperar contraseña</h2>
          <p style={{ color: "#55627A", fontSize: 14, marginBottom: 22 }}>Te enviaremos un enlace a tu email</p>
          {resetEnviado ? (
            <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 14, padding: "20px", textAlign: "center" as const }}>
              <p style={{ fontSize: 32, marginBottom: 8 }}>📧</p>
              <p style={{ color: "#166534", fontWeight: 700, marginBottom: 6 }}>Email enviado</p>
              <p style={{ color: "#475569", fontSize: 13 }}>Revisa tu bandeja de entrada y sigue el enlace para cambiar tu contraseña.</p>
            </div>
          ) : (
            <input type="email" placeholder="Tu email" value={emailReset} onChange={e => setEmailReset(e.target.value)} onKeyDown={e => e.key === "Enter" && enviarResetPassword()} style={inputStyle} />
          )}
          {!resetEnviado && <button onClick={enviarResetPassword} disabled={enviandoReset} style={loginButton}>{enviandoReset ? "Enviando..." : "ENVIAR ENLACE"}</button>}
          <button onClick={() => { setMostrarReset(false); setResetEnviado(false); setEmailReset(""); }} style={{ background: "none", border: "none", color: "#1D4ED8", fontWeight: 700, cursor: "pointer", fontSize: 13, marginTop: 12, width: "100%", textAlign: "center" as const }}>← Volver al login</button>
        </>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = { width: "100%", padding: "16px 18px", borderRadius: "12px", border: "1px solid #C2CCDA", marginBottom: "12px", fontSize: "15px", background: "#F5F7FB", color: "#0B1222", outline: "none", boxSizing: "border-box" };
const loginButton: React.CSSProperties = { width: "100%", padding: "16px", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "white", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 800, cursor: "pointer", marginBottom: "10px", boxShadow: "0 8px 20px rgba(37,99,235,0.25)", display: "block", textAlign: "center" as const };
const registerButton: React.CSSProperties = { width: "100%", padding: "16px", background: "#FFFFFF", color: "#0B1222", border: "1px solid #C2CCDA", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: 700, cursor: "pointer", display: "block", textAlign: "center" as const, textDecoration: "none" };