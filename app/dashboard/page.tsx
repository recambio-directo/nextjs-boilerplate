"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

export default function Dashboard() {
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [facturacion, setFacturacion] = useState(0);
  const [piezasTaller, setPiezasTaller] = useState<any[]>([]);
  const [isMobile, setIsMobile] = useState(false);
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [creditoRD, setCreditoRD] = useState(0);
  const [rdPagoActivo, setRdPagoActivo] = useState(false);
  const [rdPagoSolicitado, setRdPagoSolicitado] = useState(false);
  const [fechaRegistro, setFechaRegistro] = useState<string | null>(null);
  const [solicitandoRD, setSolicitandoRD] = useState(false);
  const [rdSolicitadoOk, setRdSolicitadoOk] = useState(false);
  const [cif, setCif] = useState("");
  const [telefono, setTelefono] = useState("");
  const [iban, setIban] = useState("");
  const [slideActual, setSlideActual] = useState(0);
  const [modoVehiculo, setModoVehiculo] = useState<"mat" | "vin">("mat");
  // Banner del asistente: se muestra hasta esta fecha (cámbiala para alargarlo o quitarlo)
  const mostrarPromoAsistente = new Date() <= new Date("2026-12-31T23:59:59");
  const totalSlides = mostrarPromoAsistente ? 4 : 3;
  const abrirAsistente = (e: React.MouseEvent) => { e.preventDefault(); window.location.href = "/dashboard/asistente"; };

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => { cargarDatos(); }, []);

  // Auto-rotación del carrusel hero
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideActual((prev) => (prev + 1) % totalSlides);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  async function cargarDatos() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/"; return; }
    const { data: perfil } = await supabase.from("usuarios").select("nombre_empresa, tipo, credito_rd, rd_pago_activo, rd_pago_solicitado, fecha_registro, cif, telefono, iban").eq("id", user.id).single();
    if (!perfil || perfil.tipo !== "taller") { window.location.href = "/"; return; }
    await supabase.from("usuarios").update({ ultimo_acceso: new Date().toISOString() }).eq("id", user.id);
    if (perfil?.nombre_empresa) setNombreEmpresa(perfil.nombre_empresa);
    setUserId(user.id);
    setUserEmail(user.email || null);
    setCreditoRD(Number(perfil.credito_rd || 0));
    setRdPagoActivo(!!perfil.rd_pago_activo);
    setRdPagoSolicitado(!!perfil.rd_pago_solicitado);
    setFechaRegistro(perfil.fecha_registro || null);
    setCif(perfil.cif || "");
    setTelefono(perfil.telefono || "");
    setIban(perfil.iban || "");

    const { data } = await supabase.from("pedidos").select("*").eq("cliente_email", user.email).order("created_at", { ascending: false });
    if (data) {
      setPedidos(data);
      setFacturacion(data.reduce((acc, p) => acc + (Number(p.total) || 0), 0));
    }

    const { data: piezas } = await supabase.from("piezas_publicadas").select("*").eq("proveedor_id", user.id).eq("tipo_vendedor", "taller").order("id", { ascending: false });
    setPiezasTaller(piezas || []);
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    location.href = "/";
  }

  // Calcular requisitos RD Pago
  function calcularRequisitos() {
    const diasActivo = fechaRegistro
      ? Math.floor((new Date().getTime() - new Date(fechaRegistro).getTime()) / (1000 * 60 * 60 * 24))
      : 0;
    const pedidoConTarjeta = pedidos.some(p => !p.anulado && (p.forma_pago === "tarjeta" || p.metodo_pago === "tarjeta" || p.estado_pago === "pagado"));
    return {
      diasActivo,
      cumpleMes: diasActivo >= 30,
      cumplePedido: pedidoConTarjeta,
      cumpleTodo: diasActivo >= 30 && pedidoConTarjeta,
    };
  }

  async function solicitarRDPago() {
    if (!userId || !userEmail || !iban.trim()) return;
    setSolicitandoRD(true);
    try {
      // Guardar IBAN y marcar solicitud en Supabase
      await supabase.from("usuarios").update({ rd_pago_solicitado: true, iban: iban.trim() }).eq("id", userId);
      setRdPagoSolicitado(true);

      // Email a Vicente
      await fetch("/api/send-rd-pago-solicitud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tallerNombre: nombreEmpresa,
          tallerEmail: userEmail,
          tallerCif: cif,
          tallerTelefono: telefono,
          tallerIban: iban,
          pedidosTotales: pedidos.filter(p => !p.anulado).length,
          facturacionTotal: facturacion,
          diasActivo: calcularRequisitos().diasActivo,
        }),
      });

      setRdSolicitadoOk(true);
    } catch (e) {
      console.error("Error solicitando RD Pago:", e);
    }
    setSolicitandoRD(false);
  }

  const req = calcularRequisitos();

  // Bloque RD Pago
  // En escritorio la caja ocupa su celda del panel sin scroll
  const cajaRD: React.CSSProperties = isMobile ? {} : { height: "100%", boxSizing: "border-box", overflow: "auto" };
  function BloqueRDPago() {
    if (rdPagoActivo) {
      return (
        <div style={{ background: "linear-gradient(135deg,rgba(37,99,235,0.15),rgba(37,99,235,0.05))", border: "1px solid rgba(37,99,235,0.3)", borderRadius: isMobile ? 16 : 20, padding: isMobile ? 20 : 20, ...cajaRD }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "inline-block", background: "rgba(37,99,235,0.2)", color: "#2563EB", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>💳 RD PAGO ACTIVO</div>
              <h3 style={{ fontSize: isMobile ? 22 : 22, fontWeight: 900, marginBottom: 6 }}>Crédito disponible</h3>
              <p style={{ color: "#64748B", fontSize: 14 }}>Compra ahora y paga en 15 días sin recargos</p>
            </div>
            <div style={{ textAlign: "right" }}>
              <p style={{ fontSize: isMobile ? 36 : 38, fontWeight: 900, color: creditoRD > 0 ? "#15803D" : "#DC2626", lineHeight: 1 }}>{creditoRD.toFixed(2)}€</p>
              <p style={{ color: "#64748B", fontSize: 13, marginTop: 4 }}>disponibles</p>
            </div>
          </div>
          {creditoRD <= 0 && (
            <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 10, padding: "10px 14px", marginTop: 14 }}>
              <p style={{ color: "#DC2626", fontSize: 13, fontWeight: 700, margin: 0 }}>⚠️ Crédito agotado — contacta con Recambio Directo para renovar tu límite</p>
            </div>
          )}
        </div>
      );
    }

    if (rdPagoSolicitado || rdSolicitadoOk) {
      return (
        <div style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: isMobile ? 16 : 20, padding: isMobile ? 20 : 20, ...cajaRD }}>
          <div style={{ display: "inline-block", background: "rgba(245,158,11,0.2)", color: "#B45309", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>⏳ SOLICITUD EN REVISIÓN</div>
          <h3 style={{ fontSize: isMobile ? 20 : 20, fontWeight: 900, marginBottom: 8 }}>RD Pago — Pendiente de activación</h3>
          <p style={{ color: "#64748B", fontSize: 14, lineHeight: 1.6 }}>Tu solicitud ha sido recibida. Revisaremos tu cuenta y te notificaremos por email cuando esté activada.</p>
        </div>
      );
    }

    if (!req.cumpleTodo) {
      return (
        <div style={{ background: "#FFFFFF", border: "1px solid rgba(15,23,42,0.08)", borderRadius: isMobile ? 16 : 20, padding: isMobile ? 20 : 20, ...cajaRD }}>
          <div style={{ display: "inline-block", background: "rgba(15,23,42,0.045)", color: "#64748B", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 12 }}>💳 RD PAGO</div>
          <h3 style={{ fontSize: isMobile ? 20 : 20, fontWeight: 900, marginBottom: 8 }}>Paga en 15 días sin recargos</h3>
          <p style={{ color: "#64748B", fontSize: 14, marginBottom: isMobile ? 18 : 10 }}>Completa los siguientes requisitos para solicitar RD Pago:</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: req.cumpleMes ? "rgba(22,163,74,0.08)" : "rgba(15,23,42,0.03)", border: `1px solid ${req.cumpleMes ? "rgba(22,163,74,0.3)" : "rgba(15,23,42,0.08)"}`, borderRadius: 10, padding: isMobile ? "12px 16px" : "8px 12px" }}>
              <span style={{ fontSize: 20 }}>{req.cumpleMes ? "✅" : "⏳"}</span>
              <div>
                <p style={{ fontWeight: 700, fontSize: 14, color: req.cumpleMes ? "#16A34A" : "#0F172A" }}>1 mes activo en la plataforma</p>
                <p style={{ color: "#64748B", fontSize: 12 }}>{req.cumpleMes ? "Completado" : `${req.diasActivo} de 30 días`}</p>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: req.cumplePedido ? "rgba(22,163,74,0.08)" : "rgba(15,23,42,0.03)", border: `1px solid ${req.cumplePedido ? "rgba(22,163,74,0.3)" : "rgba(15,23,42,0.08)"}`, borderRadius: 10, padding: isMobile ? "12px 16px" : "8px 12px" }}>
              <span style={{ fontSize: 20 }}>{req.cumplePedido ? "✅" : "🛒"}</span>
              <div>
                <p style={{ fontWeight: 700, fontSize: 14, color: req.cumplePedido ? "#16A34A" : "#0F172A" }}>Al menos 1 pedido pagado con tarjeta</p>
                <p style={{ color: "#64748B", fontSize: 12 }}>{req.cumplePedido ? "Completado" : "Pendiente"}</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={{ background: "linear-gradient(135deg,rgba(22,163,74,0.1),rgba(22,163,74,0.03))", border: "1px solid rgba(22,163,74,0.3)", borderRadius: isMobile ? 16 : 20, padding: isMobile ? 20 : 20, ...cajaRD }}>
        <div style={{ display: "inline-block", background: "rgba(22,163,74,0.2)", color: "#16A34A", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 12 }}>✅ REQUISITOS CUMPLIDOS</div>
        <h3 style={{ fontSize: isMobile ? 22 : 22, fontWeight: 900, marginBottom: 8 }}>Solicitar RD Pago</h3>
        <p style={{ color: "#64748B", fontSize: 14, marginBottom: isMobile ? 20 : 12, lineHeight: 1.5 }}>Ya puedes solicitar RD Pago. Con un crédito inicial de hasta <strong style={{ color: "#0F172A" }}>200€</strong>, compra ahora y paga en 15 días sin recargos.</p>
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: "block", color: "#64748B", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>IBAN (obligatorio para domiciliación)</label>
          <input
            type="text"
            value={iban}
            onChange={(e) => setIban(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            placeholder="ES00 0000 0000 0000 0000 0000"
            maxLength={34}
            style={{ width: "100%", background: "rgba(15,23,42,0.045)", border: `1px solid ${iban.trim().length >= 20 ? "rgba(22,163,74,0.4)" : "rgba(15,23,42,0.13)"}`, borderRadius: 10, padding: "10px 14px", color: "#0F172A", fontSize: 15, fontFamily: "monospace", letterSpacing: 1, outline: "none", boxSizing: "border-box" }}
          />
          {iban.trim().length > 0 && iban.trim().length < 20 && (
            <p style={{ color: "#B45309", fontSize: 12, marginTop: 4 }}>El IBAN debe tener entre 20 y 34 caracteres</p>
          )}
        </div>
        <button onClick={solicitarRDPago} disabled={solicitandoRD || iban.trim().length < 20} style={{ background: (solicitandoRD || iban.trim().length < 20) ? "rgba(15,23,42,0.045)" : "linear-gradient(135deg,#16a34a,#15803d)", border: "none", color: "white", padding: isMobile ? "14px 24px" : "12px 22px", borderRadius: 14, fontWeight: 900, fontSize: isMobile ? 14 : 16, cursor: (solicitandoRD || iban.trim().length < 20) ? "not-allowed" : "pointer", opacity: (solicitandoRD || iban.trim().length < 20) ? 0.5 : 1 }}>
          {solicitandoRD ? "Enviando solicitud..." : "💳 Solicitar RD Pago"}
        </button>
      </div>
    );
  }

  const pedidosMes = pedidos.filter(p => {
    if (!p.created_at) return false;
    const fecha = new Date(p.created_at);
    const ahora = new Date();
    return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
  });

  const accesos = [
    { href: "/dashboard/pedidos",  icon: "📦", title: "Mis Pedidos",  text: "Estados y tracking" },
    { href: "/dashboard/mis-piezas", icon: "🔩", title: "Mis Piezas",   text: "Vende piezas sueltas" },
    { href: "/chat",               icon: "💬", title: "Chat",          text: "Mensajes con proveedores" },
    { href: "/perfil",             icon: "👤", title: "Mi Cuenta",     text: "Datos y contraseña" },
  ];

  const estadoColor = (estado?: string) => {
    if (estado === "entregado") return { bg: "rgba(22,163,74,0.18)", color: "#16A34A" };
    if (estado === "enviado")   return { bg: "rgba(139,92,246,0.18)", color: "#7C3AED" };
    if (estado === "preparando") return { bg: "rgba(37,99,235,0.18)", color: "#2563EB" };
    return { bg: "rgba(245,158,11,0.18)", color: "#f59e0b" };
  };

  // ── Barra de búsqueda fija (matrícula + referencia) ──
  // Buscador de vehículo: una sola tarjeta con pestañas Matrícula / Bastidor (mismo destino que antes: /dashboard/vehiculo?q=)
  const barraBusqueda = (
    <div style={{ position: "sticky", top: 0, zIndex: 50, background: "#EEF2F7", padding: isMobile ? "10px 12px 0" : "16px 24px 0" }}>
      <div style={{ background: "#FFFFFF", border: "1px solid #E1E7F0", borderRadius: 14, boxShadow: "0 1px 2px rgba(11,18,34,0.05)", padding: isMobile ? 10 : 12, display: "flex", flexWrap: "wrap", gap: isMobile ? 8 : 12, alignItems: "center" }}>
        <div role="tablist" aria-label="Buscar vehículo por" style={{ display: "flex", gap: 4, padding: 4, background: "#F1F4F9", borderRadius: 10, flex: isMobile ? "1 1 100%" : "0 0 auto" }}>
          {([["mat", "Matrícula"], ["vin", "Bastidor (VIN)"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={modoVehiculo === k} onClick={() => setModoVehiculo(k)} style={{
              flex: isMobile ? 1 : undefined, height: isMobile ? 36 : 38, padding: "0 16px", border: "none", borderRadius: 7, cursor: "pointer",
              fontSize: 14, fontWeight: modoVehiculo === k ? 700 : 600,
              background: modoVehiculo === k ? "#FFFFFF" : "transparent", color: modoVehiculo === k ? "#0B1222" : "#55627A",
              boxShadow: modoVehiculo === k ? "0 1px 2px rgba(11,18,34,0.12)" : "none",
            }}>{l}</button>
          ))}
        </div>
        <form key={modoVehiculo} onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem(modoVehiculo) as HTMLInputElement)?.value?.trim(); if (v) window.location.href = `/dashboard/vehiculo?q=${encodeURIComponent(v)}`; }} style={{ display: "flex", gap: isMobile ? 8 : 10, flex: "1 1 360px", minWidth: 0 }}>
          {modoVehiculo === "mat" ? (
            /* Matrícula estilo placa española */
            <div style={{ display: "flex", alignItems: "stretch", flex: 1, maxWidth: isMobile ? undefined : 360, height: isMobile ? 44 : 48, background: "#FFFFFF", border: "2px solid #1e3a5f", borderRadius: 8, overflow: "hidden" }}>
              <div style={{ width: isMobile ? 28 : 32, background: "linear-gradient(180deg,#003399,#002277)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ color: "#ffcc00", fontSize: 7, fontWeight: 900, lineHeight: 1, letterSpacing: 1 }}>★★★</span>
                <span style={{ color: "white", fontSize: isMobile ? 11 : 13, fontWeight: 900, lineHeight: 1.2 }}>E</span>
                <span style={{ color: "#ffcc00", fontSize: 7, fontWeight: 900, lineHeight: 1, letterSpacing: 1 }}>★★★</span>
              </div>
              <input name="mat" type="text" aria-label="Matrícula" placeholder="0000 BBB" autoComplete="off" style={{
                flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#0B1222",
                fontWeight: 900, fontSize: isMobile ? 17 : 20, letterSpacing: 3, padding: "0 14px",
                fontFamily: "'Arial', sans-serif", textTransform: "uppercase",
              }} />
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", flex: 1, height: isMobile ? 44 : 48, background: "#FFFFFF", border: "1px solid #D3DBE7", borderRadius: 8, overflow: "hidden" }}>
              <input name="vin" type="text" aria-label="Bastidor (VIN)" placeholder={isMobile ? "Bastidor VIN..." : "Ej: WVWZZZ3CZWE123456"} maxLength={17} autoComplete="off" style={{
                flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#0B1222",
                fontWeight: 700, fontSize: isMobile ? 14 : 16, letterSpacing: 1, padding: "0 14px", textTransform: "uppercase",
              }} />
            </div>
          )}
          <button type="submit" style={{
            height: isMobile ? 44 : 48, padding: isMobile ? "0 16px" : "0 22px", border: "none", borderRadius: 8, cursor: "pointer",
            background: "#2563EB", color: "white", fontWeight: 700, fontSize: isMobile ? 14 : 15, whiteSpace: "nowrap", flexShrink: 0,
          }}>{isMobile ? "Buscar" : "Identificar vehículo"}</button>
        </form>
      </div>
    </div>
  );

  /* ── MÓVIL ── */
  if (isMobile) return (
    <main style={{ background: "linear-gradient(180deg,#EEF2F7,#EEF2F7)", color: "#0F172A", minHeight: "100vh" }}>
      {barraBusqueda}
      {/* CARRUSEL MÓVIL */}
      <div style={{ position: "relative", height: 200, overflow: "hidden" }}>
        {[
          ...(mostrarPromoAsistente ? [{ bg: "linear-gradient(135deg,#0b1736 0%,#1d4ed8 100%)", badge: "🤖 NUEVO · ASISTENTE", badgeColor: "#86efac", titulo: "Tu recambista con IA", sub: "Matrícula → piezas en stock al momento", href: "#asistente" }] : []),
          { bg: "url('https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=800&auto=format&fit=crop') center/cover", badge: "MARKETPLACE PROFESIONAL", badgeColor: "#60a5fa", titulo: nombreEmpresa ? `Hola, ${nombreEmpresa.split(" ")[0]}` : "Bienvenido", sub: "Busca OEM, IAM y equivalencias", href: "/dashboard/buscar" },
          { bg: "url('https://images.unsplash.com/photo-1503376780353-7e6692767b70?q=80&w=800&auto=format&fit=crop') center/cover", badge: "🆕 NUEVO", badgeColor: "#4ade80", titulo: "Catálogo Vehículos", sub: "Matrícula → piezas compatibles", href: "/dashboard/vehiculo" },
          { bg: "url('https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=800&auto=format&fit=crop') center/cover", badge: "📚 CATÁLOGOS", badgeColor: "#fbbf24", titulo: "Catálogos Proveedores", sub: "Referencias y stock al instante", href: "/dashboard/catalogos" },
        ].map((s, i) => (
          <Link key={i} href={s.href} onClick={s.href === "#asistente" ? abrirAsistente : undefined} style={{
            position: "absolute", inset: 0, background: s.bg, display: "flex", alignItems: "flex-end", padding: "20px 16px",
            textDecoration: "none", color: "white",
            opacity: slideActual === i ? 1 : 0, transition: "opacity 0.8s ease-in-out",
            pointerEvents: slideActual === i ? "auto" : "none",
          }}>
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(2,6,23,0.4),rgba(2,6,23,0.92))" }} />
            <div style={{ position: "relative", zIndex: 2 }}>
              <p style={{ color: s.badgeColor, fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{s.badge}</p>
              <h1 style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.1, marginBottom: 4 }}>{s.titulo}</h1>
              <p style={{ color: "#94a3b8", fontSize: 12 }}>{s.sub}</p>
            </div>
          </Link>
        ))}
        <div style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 8, zIndex: 10 }}>
          {Array.from({ length: totalSlides }, (_, i) => i).map(i => (
            <button key={i} aria-label={`Ver banner ${i + 1}`} onClick={() => setSlideActual(i)} style={{ width: slideActual === i ? 24 : 8, height: 8, borderRadius: 4, border: "none", background: slideActual === i ? "#2563eb" : "rgba(255,255,255,0.35)", cursor: "pointer", transition: "all 0.3s" }} />
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gap: 10, padding: "16px 16px 0" }}>
        <Link href="/dashboard/vehiculo" style={{ display: "block", textDecoration: "none", color: "#0F172A", background: "linear-gradient(135deg, rgba(37,99,235,0.18) 0%, rgba(16,185,129,0.12) 100%)", border: "1px solid rgba(37,99,235,0.3)", borderRadius: 16, padding: "18px 16px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -10, right: -10, fontSize: 50, opacity: 0.1 }}>🚗</div>
          <div style={{ display: "inline-block", background: "rgba(22,163,74,0.25)", color: "#16A34A", padding: "3px 10px", borderRadius: 999, fontSize: 10, fontWeight: 800, marginBottom: 6 }}>🆕 NUEVO</div>
          <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 4 }}>Catálogo de Vehículos</h3>
          <p style={{ color: "#64748B", fontSize: 11, lineHeight: 1.4, marginBottom: 8 }}>Matrícula o VIN → piezas compatibles con stock en tiempo real</p>
          <span style={{ display: "inline-flex", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", borderRadius: 8, padding: "7px 14px", fontSize: 11, fontWeight: 800 }}>Explorar →</span>
        </Link>
        <Link href="/dashboard/catalogos" style={{ display: "block", textDecoration: "none", color: "#0F172A", background: "linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(234,88,12,0.08) 100%)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: 16, padding: "18px 16px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -10, right: -10, fontSize: 50, opacity: 0.1 }}>📚</div>
          <div style={{ display: "inline-block", background: "rgba(245,158,11,0.25)", color: "#B45309", padding: "3px 10px", borderRadius: 999, fontSize: 10, fontWeight: 800, marginBottom: 6 }}>📚 CATÁLOGOS</div>
          <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 4 }}>Catálogos de Proveedores</h3>
          <p style={{ color: "#64748B", fontSize: 11, lineHeight: 1.4, marginBottom: 8 }}>Busca referencias en catálogos y consulta stock disponible</p>
          <span style={{ display: "inline-flex", background: "linear-gradient(135deg,#d97706,#b45309)", borderRadius: 8, padding: "7px 14px", fontSize: 11, fontWeight: 800 }}>Ver catálogos →</span>
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, padding: "16px 16px 0" }}>
        {[
          { label: "Este mes", value: pedidosMes.length, unit: "pedidos" },
          { label: "Facturado", value: `${facturacion.toFixed(0)}€`, unit: "" },
          { label: "Mis piezas", value: piezasTaller.length, unit: "refs" },
        ].map(({ label, value, unit }) => (
          <div key={label} style={{ background: "#FFFFFF", borderRadius: 14, padding: "14px 12px", border: "1px solid rgba(15,23,42,0.08)", textAlign: "center" }}>
            <p style={{ color: "#64748b", fontSize: 10, fontWeight: 700, marginBottom: 4 }}>{label}</p>
            <p style={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{value}</p>
            {unit && <p style={{ color: "#64748B", fontSize: 10, marginTop: 2 }}>{unit}</p>}
          </div>
        ))}
      </div>
      <div style={{ padding: "16px 16px 0" }}><BloqueRDPago /></div>
      <div style={{ padding: "16px 16px 0" }}>
        <p style={{ color: "#64748b", fontSize: 11, fontWeight: 700, marginBottom: 10 }}>ACCESOS RÁPIDOS</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {accesos.map(({ href, icon, title, text }) => (
            <Link key={href} href={href} style={{ background: "#FFFFFF", borderRadius: 14, padding: "16px 14px", textDecoration: "none", color: "#0F172A", border: "1px solid rgba(15,23,42,0.08)", display: "block" }}>
              <span style={{ fontSize: 26, display: "block", marginBottom: 8 }}>{icon}</span>
              <p style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>{title}</p>
              <p style={{ color: "#64748B", fontSize: 11 }}>{text}</p>
            </Link>
          ))}
        </div>
      </div>
      {pedidos.length > 0 && (
        <div style={{ padding: "16px 16px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <p style={{ color: "#64748b", fontSize: 11, fontWeight: 700 }}>ACTIVIDAD RECIENTE</p>
            <Link href="/dashboard/pedidos" style={{ color: "#2563EB", fontSize: 12, fontWeight: 700, textDecoration: "none" }}>Ver todos →</Link>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {pedidos.slice(0, 4).map((pedido) => {
              const est = estadoColor(pedido.estado_envio);
              return (
                <Link key={pedido.id} href="/dashboard/pedidos" style={{ background: "#FFFFFF", borderRadius: 14, padding: "14px 16px", border: "1px solid rgba(15,23,42,0.08)", textDecoration: "none", color: "#0F172A", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ fontWeight: 800, fontSize: 14 }}>{pedido.codigo || `#${pedido.id}`}</p>
                    <p style={{ color: "#64748B", fontSize: 12, marginTop: 2 }}>{pedido.created_at ? new Date(pedido.created_at).toLocaleDateString("es-ES") : ""}</p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontWeight: 900, fontSize: 16, color: "#15803D" }}>{Number(pedido.total).toFixed(2)}€</p>
                    <span style={{ background: est.bg, color: est.color, padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{pedido.estado_envio || "pendiente"}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ padding: "16px" }}>
        <button onClick={cerrarSesion} style={{ width: "100%", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#DC2626", padding: "14px", borderRadius: 14, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>Cerrar sesión</button>
      </div>
    </main>
  );

  /* ── DESKTOP ── */
  // Todo el inicio cabe en una pantalla normal (cabecera de 90px y menú lateral del layout).
  // En pantallas bajas (<~800px de alto) se mantiene un mínimo y aparece un poco de scroll.
  const card: React.CSSProperties = { background: "#FFFFFF", border: "1px solid rgba(15,23,42,0.08)", borderRadius: 20 };
  return (
    <main style={{ display: "flex", height: "max(calc(100dvh - 90px), 700px)", background: "linear-gradient(135deg,#EEF2F7,#EEF2F7)", color: "#0F172A", overflow: "hidden" }}>
      {/* El menú lateral (con facturación y cerrar sesión) lo pinta ahora el layout común */}
      <section style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflowY: "auto" }}>
        {barraBusqueda}
        <div style={{ flex: 1, minHeight: 560, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gridTemplateRows: "minmax(230px, 1.35fr) minmax(140px, 0.8fr) minmax(170px, 1fr)", gap: 16, padding: "16px 24px 20px" }}>

          {/* ═══ FILA 1 · CARRUSEL (2 columnas) ═══ */}
          <div style={{ gridColumn: "span 2", position: "relative", overflow: "hidden", borderRadius: 20, border: "1px solid rgba(255,255,255,0.06)" }}>
            {[
              ...(mostrarPromoAsistente ? [{
                bg: "linear-gradient(120deg,#020617 0%,#0b1736 45%,#1d4ed8 100%)",
                overlay: "radial-gradient(circle at 85% 30%,rgba(34,197,94,0.18),transparent 45%)",
                badge: "🤖 NUEVO · ASISTENTE DE RECAMBIOS",
                badgeColor: "#86efac",
                badgeBg: "rgba(22,163,74,0.18)",
                badgeBorder: "rgba(22,163,74,0.35)",
                titulo: "TU RECAMBISTA\nCON IA",
                subtitulo: "Dile la matrícula y lo que necesitas: te enseña las piezas compatibles con stock y precio, listas para la cesta. También te orienta con averías y códigos de error.",
                href: "#asistente",
                boton: "Probar el asistente →",
                botonBg: "linear-gradient(135deg,#16a34a,#15803d)",
              }] : []),
              {
                bg: "url('https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=1600&auto=format&fit=crop') center/cover",
                overlay: "linear-gradient(90deg,rgba(2,6,23,0.95),rgba(2,6,23,0.65))",
                badge: "MARKETPLACE PROFESIONAL",
                badgeColor: "#60a5fa",
                badgeBg: "rgba(37,99,235,0.18)",
                badgeBorder: "rgba(37,99,235,0.3)",
                titulo: "ENCUENTRA\nRECAMBIOS",
                subtitulo: "Busca referencias OEM, IAM y equivalencias directamente entre proveedores conectados.",
                href: "/dashboard/buscar",
                boton: "Buscar ahora →",
                botonBg: "linear-gradient(135deg,#2563eb,#1d4ed8)",
              },
              {
                bg: "url('https://images.unsplash.com/photo-1503376780353-7e6692767b70?q=80&w=1600&auto=format&fit=crop') center/cover",
                overlay: "linear-gradient(90deg,rgba(2,6,23,0.95),rgba(2,6,23,0.6))",
                badge: "🆕 NUEVO SERVICIO",
                badgeColor: "#4ade80",
                badgeBg: "rgba(22,163,74,0.18)",
                badgeBorder: "rgba(22,163,74,0.3)",
                titulo: "CATÁLOGO DE\nVEHÍCULOS",
                subtitulo: "Introduce una matrícula o bastidor (VIN), identifica el vehículo exacto y navega todas las piezas compatibles.",
                href: "/dashboard/vehiculo",
                boton: "Explorar vehículos →",
                botonBg: "linear-gradient(135deg,#16a34a,#15803d)",
              },
              {
                bg: "url('https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=1600&auto=format&fit=crop') center/cover",
                overlay: "linear-gradient(90deg,rgba(2,6,23,0.95),rgba(2,6,23,0.6))",
                badge: "📚 CATÁLOGOS",
                badgeColor: "#fbbf24",
                badgeBg: "rgba(245,158,11,0.18)",
                badgeBorder: "rgba(245,158,11,0.3)",
                titulo: "CATÁLOGOS DE\nPROVEEDORES",
                subtitulo: "Consulta los catálogos completos de los proveedores conectados y encuentra stock disponible al instante.",
                href: "/dashboard/catalogos",
                boton: "Ver catálogos →",
                botonBg: "linear-gradient(135deg,#d97706,#b45309)",
              },
            ].map((slide, i) => (
              <Link
                key={i}
                href={slide.href}
                onClick={slide.href === "#asistente" ? abrirAsistente : undefined}
                style={{
                  position: "absolute", inset: 0,
                  background: slide.bg,
                  display: "flex", alignItems: "center", padding: "20px 72px",
                  textDecoration: "none", color: "white",
                  opacity: slideActual === i ? 1 : 0,
                  transition: "opacity 0.8s ease-in-out",
                  pointerEvents: slideActual === i ? "auto" : "none",
                }}
              >
                <div style={{ position: "absolute", inset: 0, background: slide.overlay }} />
                <div style={{ position: "relative", zIndex: 2 }}>
                  <div style={{ display: "inline-block", padding: "5px 12px", borderRadius: 999, background: slide.badgeBg, border: `1px solid ${slide.badgeBorder}`, color: slide.badgeColor, fontWeight: 700, marginBottom: 10, fontSize: 12 }}>{slide.badge}</div>
                  <h1 style={{ fontSize: "clamp(28px, 2.6vw, 48px)", lineHeight: 1, fontWeight: 900, marginBottom: 10, whiteSpace: "pre-line" }}>{slide.titulo}</h1>
                  <p style={{ fontSize: 15, lineHeight: 1.55, color: "#cbd5e1", maxWidth: 600, marginBottom: 14, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{slide.subtitulo}</p>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, background: slide.botonBg, borderRadius: 12, padding: "10px 20px", fontSize: 14, fontWeight: 800, boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>{slide.boton}</span>
                </div>
              </Link>
            ))}
            {/* Dots de navegación */}
            <div style={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 8, zIndex: 10 }}>
              {Array.from({ length: totalSlides }, (_, i) => i).map((i) => (
                <button
                  key={i}
                  aria-label={`Ver banner ${i + 1}`}
                  onClick={(e) => { e.preventDefault(); setSlideActual(i); }}
                  style={{
                    width: slideActual === i ? 26 : 8, height: 8, borderRadius: 4, border: "none",
                    background: slideActual === i ? "#2563eb" : "rgba(255,255,255,0.35)",
                    cursor: "pointer", transition: "all 0.3s",
                  }}
                />
              ))}
            </div>
            {/* Flechas */}
            <button aria-label="Banner anterior" onClick={(e) => { e.preventDefault(); setSlideActual((slideActual - 1 + totalSlides) % totalSlides); }} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", zIndex: 10, width: 38, height: 38, borderRadius: 19, border: "none", background: "rgba(0,0,0,0.4)", color: "white", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>‹</button>
            <button aria-label="Banner siguiente" onClick={(e) => { e.preventDefault(); setSlideActual((slideActual + 1) % totalSlides); }} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", zIndex: 10, width: 38, height: 38, borderRadius: 19, border: "none", background: "rgba(0,0,0,0.4)", color: "white", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>›</button>
          </div>

          {/* ═══ FILA 1 · RD PAGO ═══ */}
          <div style={{ minHeight: 0 }}><BloqueRDPago /></div>

          {/* ═══ FILA 2 · BANNERS VEHÍCULOS + CATÁLOGOS ═══ */}
          <Link href="/dashboard/vehiculo" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10, textDecoration: "none", color: "#0F172A", background: "linear-gradient(135deg, rgba(37,99,235,0.15) 0%, rgba(16,185,129,0.08) 100%)", border: "1px solid rgba(37,99,235,0.25)", borderRadius: 20, padding: "16px 20px", position: "relative", overflow: "hidden", minHeight: 0 }}>
            <div style={{ position: "absolute", top: -6, right: -6, fontSize: 64, opacity: 0.07 }}>🚗</div>
            <div style={{ position: "relative", zIndex: 2 }}>
              <div style={{ display: "inline-block", background: "rgba(22,163,74,0.25)", color: "#16A34A", padding: "3px 10px", borderRadius: 999, fontSize: 10, fontWeight: 800, marginBottom: 8, letterSpacing: "0.5px" }}>🆕 NUEVO</div>
              <h3 style={{ fontSize: 19, fontWeight: 900, marginBottom: 4, lineHeight: 1.2 }}>Catálogo de Vehículos</h3>
              <p style={{ color: "#64748B", fontSize: 13, lineHeight: 1.45 }}>Matrícula o VIN → piezas compatibles con stock y precio.</p>
            </div>
            <span style={{ position: "relative", zIndex: 2, display: "inline-flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg,#2563eb,#1d4ed8)", borderRadius: 10, padding: "8px 16px", fontSize: 13, fontWeight: 800, width: "fit-content", boxShadow: "0 4px 15px rgba(37,99,235,0.3)" }}>Explorar vehículos →</span>
          </Link>
          <Link href="/dashboard/catalogos" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10, textDecoration: "none", color: "#0F172A", background: "linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(234,88,12,0.08) 100%)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: 20, padding: "16px 20px", position: "relative", overflow: "hidden", minHeight: 0 }}>
            <div style={{ position: "absolute", top: -6, right: -6, fontSize: 64, opacity: 0.07 }}>📚</div>
            <div style={{ position: "relative", zIndex: 2 }}>
              <div style={{ display: "inline-block", background: "rgba(245,158,11,0.25)", color: "#B45309", padding: "3px 10px", borderRadius: 999, fontSize: 10, fontWeight: 800, marginBottom: 8, letterSpacing: "0.5px" }}>📚 CATÁLOGOS</div>
              <h3 style={{ fontSize: 19, fontWeight: 900, marginBottom: 4, lineHeight: 1.2 }}>Catálogos de Proveedores</h3>
              <p style={{ color: "#64748B", fontSize: 13, lineHeight: 1.45 }}>Referencias, catálogos PDF y stock directo.</p>
            </div>
            <span style={{ position: "relative", zIndex: 2, display: "inline-flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg,#d97706,#b45309)", borderRadius: 10, padding: "8px 16px", fontSize: 13, fontWeight: 800, width: "fit-content", boxShadow: "0 4px 15px rgba(217,119,6,0.3)" }}>Ver catálogos →</span>
          </Link>

          {/* ═══ FILA 2 · STATS ═══ */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, minHeight: 0 }}>
            {[
              { label: "PEDIDOS MES", value: pedidosMes.length },
              { label: "FACTURACIÓN", value: `${facturacion.toFixed(0)}€` },
              { label: "MIS PIEZAS", value: piezasTaller.length },
            ].map(({ label, value }) => (
              <div key={label} style={{ ...card, borderRadius: 16, padding: "12px 14px", display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0 }}>
                <p style={{ color: "#64748B", marginBottom: 4, fontSize: 11, fontWeight: 700 }}>{label}</p>
                <h2 style={{ fontSize: "clamp(22px, 1.8vw, 34px)", fontWeight: 900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</h2>
              </div>
            ))}
          </div>

          {/* ═══ FILA 3 · ACTIVIDAD RECIENTE (2 columnas) ═══ */}
          <div style={{ ...card, gridColumn: "span 2", padding: "16px 22px", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 900 }}>ACTIVIDAD RECIENTE</h2>
              <Link href="/dashboard/pedidos" style={{ color: "#2563EB", textDecoration: "none", fontWeight: 800, fontSize: 13 }}>VER TODOS →</Link>
            </div>
            {pedidos.length === 0 ? (
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: 14 }}>Todavía no tienes pedidos. Busca por matrícula o pregúntale al asistente para empezar.</div>
            ) : (
              <div style={{ overflowY: "auto", minHeight: 0 }}>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1.2fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.8fr)", gap: 12, padding: "6px 0", borderBottom: "1px solid rgba(15,23,42,0.08)", color: "#64748b", fontSize: 11, fontWeight: 700 }}>
                  <span>PEDIDO</span><span>TRANSPORTE</span><span>PAGO</span><span>ESTADO</span><span style={{ textAlign: "right" }}>TOTAL</span>
                </div>
                {pedidos.slice(0, 3).map((pedido) => {
                  const est = estadoColor(pedido.estado_envio);
                  return (
                    <Link key={pedido.id} href="/dashboard/pedidos" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1.2fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.8fr)", gap: 12, padding: "9px 0", borderBottom: "1px solid rgba(15,23,42,0.08)", alignItems: "center", fontSize: 13, textDecoration: "none", color: "#0F172A" }}>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: 14 }}>Pedido #{pedido.id}</strong>
                        <span style={{ display: "block", color: "#64748B", fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pedido.codigo}{pedido.created_at ? ` · ${new Date(pedido.created_at).toLocaleDateString("es-ES")}` : ""}</span>
                      </span>
                      <span style={{ color: "#334155", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pedido.transporte || pedido.agencia || "-"}</span>
                      <span style={{ color: "#334155", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pedido.metodo_pago || "-"}</span>
                      <span><span style={{ padding: "4px 10px", borderRadius: 999, fontWeight: 700, fontSize: 11, background: est.bg, color: est.color, whiteSpace: "nowrap" }}>{pedido.estado_envio || "pendiente"}</span></span>
                      <span style={{ textAlign: "right", fontWeight: 800, color: "#15803D" }}>{pedido.total}€</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* ═══ FILA 3 · ACCESOS RÁPIDOS ═══ */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
            {[
              { href: "/dashboard/pedidos", title: "MIS PEDIDOS", text: "Consulta pedidos, estados y tracking." },
              { href: "/dashboard/mis-piezas", title: "MIS PIEZAS", text: "Publica piezas sueltas para vender a otros talleres." },
              { href: "/perfil", title: "MI CUENTA", text: "Gestiona tus datos y empresa." },
            ].map(({ href, title, text }) => (
              <Link key={href} href={href} style={{ ...card, borderRadius: 16, flex: 1, padding: "10px 18px", textDecoration: "none", color: "#0F172A", display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 0 }}>
                <h2 style={{ fontSize: 15, fontWeight: 900 }}>{title}</h2>
                <p style={{ color: "#64748B", fontSize: 12, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );

}