"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ImportarStock from "./ImportarStock";
import SeccionDevoluciones from "./SeccionDevoluciones";
import { buscarCP } from "../../lib/codigosPostales";
import { tieneFacturacionPropia } from "../../lib/direcciones";
import { PROVINCIAS, canonProvincia, buscarProvincia, normalizarCIF, pareceCIF } from "../../lib/exclusiones";

/* ═══════════════════════════════════════════
   PROVEEDOR DASHBOARD — Recambio Directo
   Todo en viewport, sin scroll (salvo búsqueda)
   ═══════════════════════════════════════════ */

type SeccionActiva = "dashboard" | "almacen" | "publicar" | "pedidos" | "devoluciones" | "importar" | "horarios" | "exclusiones" | "cuenta";

export default function ProveedorDashboard() {
  const router = useRouter();
  const [autenticado, setAutenticado] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [alias, setAlias] = useState("");
  const [provincia, setProvincia] = useState("");
  const [direccion, setDireccion] = useState("");
  const [iban, setIban] = useState("");
  const [telefono, setTelefono] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [seccionActiva, setSeccionActiva] = useState<SeccionActiva>("dashboard");

  // Dashboard KPIs
  const [totalPiezas, setTotalPiezas] = useState(0);
  const [totalPedidos, setTotalPedidos] = useState(0);
  const [facturacion, setFacturacion] = useState(0);
  const [pedidosPendientes, setPedidosPendientes] = useState(0);

  // Almacén
  const [piezas, setPiezas] = useState<any[]>([]);
  const [busquedaAlmacen, setBusquedaAlmacen] = useState("");
  const [paginaAlmacen, setPaginaAlmacen] = useState(0);
  const PIEZAS_POR_PAGINA = 15;

  // Publicar
  const [refPublicar, setRefPublicar] = useState("");
  const [descPublicar, setDescPublicar] = useState("");
  const [marcaPublicar, setMarcaPublicar] = useState("");
  const [precioPublicar, setPrecioPublicar] = useState("");
  const [stockPublicar, setStockPublicar] = useState("");
  const [tipoPublicar, setTipoPublicar] = useState<"OEM" | "IAM">("IAM");
  const [publicando, setPublicando] = useState(false);
  const [msgPublicar, setMsgPublicar] = useState("");

  // Pedidos
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [filtroPedidos, setFiltroPedidos] = useState("todos");
  const [busquedaPedidos, setBusquedaPedidos] = useState("");
  const [pedidoExpandido, setPedidoExpandido] = useState<number | null>(null);
  const [subiendoFactura, setSubiendoFactura] = useState<number | null>(null);
  const [anulando, setAnulando] = useState<number | null>(null);
  const [modalAnular, setModalAnular] = useState<any>(null);
  const [motivoSeleccionado, setMotivoSeleccionado] = useState("");

  // Horarios
  const [horarios, setHorarios] = useState<Record<string, { abre: string; cierra: string; activo: boolean }>>({
    lunes: { abre: "08:00", cierra: "18:00", activo: true },
    martes: { abre: "08:00", cierra: "18:00", activo: true },
    miercoles: { abre: "08:00", cierra: "18:00", activo: true },
    jueves: { abre: "08:00", cierra: "18:00", activo: true },
    viernes: { abre: "08:00", cierra: "18:00", activo: true },
    sabado: { abre: "09:00", cierra: "14:00", activo: false },
    domingo: { abre: "", cierra: "", activo: false },
  });
  const [guardandoHorarios, setGuardandoHorarios] = useState(false);

  // Exclusiones
  const [exclusiones, setExclusiones] = useState<any[]>([]);
  const [tabExcl, setTabExcl] = useState<"provincia" | "cp" | "taller">("provincia");
  const [qExcl, setQExcl] = useState("");
  const [resultadosTaller, setResultadosTaller] = useState<any[]>([]);
  const [buscandoTaller, setBuscandoTaller] = useState(false);
  const [guardandoExcl, setGuardandoExcl] = useState(false);
  const [msgExcl, setMsgExcl] = useState("");
  const [filtroExcl, setFiltroExcl] = useState("");
  const busquedaTallerRef = useRef<{ timer?: ReturnType<typeof setTimeout>; n: number }>({ n: 0 });

  // Cuenta
  const [editAlias, setEditAlias] = useState("");
  // Dirección de recogida y entrega de material (columnas de siempre)
  const [recDireccion, setRecDireccion] = useState("");
  const [recCP, setRecCP] = useState("");
  const [recCiudad, setRecCiudad] = useState("");
  const [recProvincia, setRecProvincia] = useState("");
  const [recCPError, setRecCPError] = useState("");
  // Dirección de facturación (sale en los albaranes)
  const [factIgual, setFactIgual] = useState(true);
  const [factDireccion, setFactDireccion] = useState("");
  const [factCP, setFactCP] = useState("");
  const [factCiudad, setFactCiudad] = useState("");
  const [factProvincia, setFactProvincia] = useState("");
  const [factCPError, setFactCPError] = useState("");
  const [guardandoDireccion, setGuardandoDireccion] = useState<"" | "recogida" | "facturacion">("");
  const [editIban, setEditIban] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [passActual, setPassActual] = useState("");
  const [passNueva, setPassNueva] = useState("");
  const [passConfirm, setPassConfirm] = useState("");
  const [msgCuenta, setMsgCuenta] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [subiendoLogo, setSubiendoLogo] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => { iniciar(); }, []);

  async function iniciar() {
    setCargando(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/"; return; }
    const { data: perfil } = await supabase.from("usuarios").select("*").eq("id", user.id).single();
    if (!perfil || perfil.tipo !== "proveedor") { window.location.href = "/"; return; }
    await supabase.from("usuarios").update({ ultimo_acceso: new Date().toISOString() }).eq("id", user.id);
    setUserId(user.id);
    setUserEmail(user.email || null);
    setNombreEmpresa(perfil.nombre_empresa || "");
    setAlias(perfil.alias || "");
    setProvincia(perfil.provincia || "");
    setDireccion(perfil.direccion || "");
    setIban(perfil.iban || "");
    setTelefono(perfil.telefono || "");
    setEditAlias(perfil.alias || "");
    setRecDireccion(perfil.direccion || "");
    setRecCP(perfil.codigo_postal || "");
    setRecCiudad(perfil.ciudad || "");
    setRecProvincia(perfil.provincia || "");
    const conFacturacion = tieneFacturacionPropia(perfil);
    setFactIgual(!conFacturacion);
    setFactDireccion(conFacturacion ? perfil.facturacion_direccion || "" : "");
    setFactCP(conFacturacion ? perfil.facturacion_codigo_postal || "" : "");
    setFactCiudad(conFacturacion ? perfil.facturacion_ciudad || "" : "");
    setFactProvincia(conFacturacion ? perfil.facturacion_provincia || "" : "");
    setEditIban(perfil.iban || "");
    setEditEmail(user.email || "");
    setLogoUrl(perfil.logo_url || null);
    setAutenticado(true);
    setCargando(false);
    cargarDatos(user.id, user.email || "");
  }

  async function cargarDatos(uid: string, email: string) {
    // Piezas
    const { count: countPiezas } = await supabase.from("piezas_publicadas").select("*", { count: "exact", head: true }).eq("proveedor_id", uid);
    setTotalPiezas(countPiezas || 0);

    // Pedidos — los pedidos no tienen proveedor_id directo, sino dentro de productos[]
    const { data: todosPeds } = await supabase.from("pedidos").select("*").order("created_at", { ascending: false });
    const peds = (todosPeds || []).filter(p => (p.productos || []).some((prod: any) => prod.proveedor_id === uid));
    setPedidos(peds);
    setTotalPedidos(peds.filter(p => !p.anulado).length);
    setFacturacion(peds.filter(p => !p.anulado).reduce((acc, p) => acc + ((Number(p.total) || 0) - (Number(p.coste_transporte) || 0)), 0));
    setPedidosPendientes(peds.filter(p => !p.anulado && (p.estado_envio || "pendiente") === "pendiente").length);

    // Horarios
    const { data: h } = await supabase.from("usuarios").select("horarios").eq("id", uid).single();
    if (h?.horarios) setHorarios(h.horarios);

    // Exclusiones
    cargarExclusiones();
  }

  async function cargarPiezasAlmacen() {
    if (!userId) return;
    let query = supabase.from("piezas_publicadas").select("*").eq("proveedor_id", userId).order("id", { ascending: false }).range(paginaAlmacen * PIEZAS_POR_PAGINA, (paginaAlmacen + 1) * PIEZAS_POR_PAGINA - 1);
    if (busquedaAlmacen.trim()) {
      query = supabase.from("piezas_publicadas").select("*").eq("proveedor_id", userId).ilike("referencia", `%${busquedaAlmacen.trim()}%`).order("id", { ascending: false }).range(0, PIEZAS_POR_PAGINA - 1);
    }
    const { data } = await query;
    setPiezas(data || []);
  }

  useEffect(() => {
    if (seccionActiva === "almacen" && userId) cargarPiezasAlmacen();
  }, [seccionActiva, paginaAlmacen, userId]);

  async function publicarPieza() {
    if (!userId || !refPublicar.trim() || !precioPublicar.trim()) return;
    setPublicando(true);
    setMsgPublicar("");
    const provNombre = alias || nombreEmpresa;
    const { error } = await supabase.from("piezas_publicadas").insert({
      proveedor_id: userId,
      proveedor_nombre: provNombre.toUpperCase(),
      referencia: refPublicar.toUpperCase().trim(),
      descripcion: descPublicar.toUpperCase().trim() || refPublicar.toUpperCase().trim(),
      marca: marcaPublicar.toUpperCase().trim(),
      precio: parseFloat(precioPublicar.replace(",", ".")),
      stock: parseInt(stockPublicar) || 1,
      tipo: tipoPublicar,
      provincia: provincia || null,
    });
    if (error) {
      setMsgPublicar("❌ Error: " + error.message);
    } else {
      setMsgPublicar("✅ Referencia publicada");
      setRefPublicar(""); setDescPublicar(""); setMarcaPublicar(""); setPrecioPublicar(""); setStockPublicar("");
      setTotalPiezas(prev => prev + 1);
    }
    setPublicando(false);
  }

  async function eliminarPieza(id: number) {
    await supabase.from("piezas_publicadas").delete().eq("id", id);
    setPiezas(prev => prev.filter(p => p.id !== id));
    setTotalPiezas(prev => prev - 1);
  }

  async function guardarHorarios() {
    if (!userId) return;
    setGuardandoHorarios(true);
    await supabase.from("usuarios").update({ horarios }).eq("id", userId);
    setGuardandoHorarios(false);
  }

  // ── Exclusiones: todo pasa por /api/proveedor/exclusiones (valida y añade nombres)
  async function cargarExclusiones() {
    try {
      const res = await fetch("/api/proveedor/exclusiones");
      const r = await res.json().catch(() => ({}));
      if (r.ok) setExclusiones(r.exclusiones || []);
    } catch { /* sin conexión: se queda la lista anterior */ }
  }

  async function anadirExclusion(tipo: "provincia" | "cp" | "usuario" | "cif", valores: string[]) {
    if (!valores.length || guardandoExcl) return;
    setGuardandoExcl(true); setMsgExcl("");
    try {
      const res = await fetch("/api/proveedor/exclusiones", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "anadir", tipo, valores }),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok || !r.ok) { setMsgExcl("❌ " + (r.error || "No se pudo añadir")); return; }
      const nuevas = r.insertadas || [];
      if (nuevas.length) setExclusiones(prev => [...prev, ...nuevas]);
      const partes: string[] = [];
      if (nuevas.length) partes.push(nuevas.length === 1 ? `${nuevas[0].titulo} excluido` : `${nuevas.length} exclusiones añadidas`);
      if (r.repetidos) partes.push(`${r.repetidos} ya estaba${r.repetidos > 1 ? "n" : ""}`);
      if (r.rechazados?.length) partes.push(`no válido${r.rechazados.length > 1 ? "s" : ""}: ${r.rechazados.slice(0, 5).join(", ")}${r.rechazados.length > 5 ? "…" : ""}`);
      setMsgExcl((nuevas.length ? "✅ " : "❌ ") + partes.join(" · "));
      if (nuevas.length && tipo !== "usuario" && tipo !== "cif") setQExcl("");
    } catch {
      setMsgExcl("❌ Error de conexión. Inténtalo de nuevo.");
    } finally {
      setGuardandoExcl(false);
    }
  }

  async function quitarExclusiones(ids: number[], confirmar?: string) {
    if (!ids.length) return;
    if (confirmar && !window.confirm(confirmar)) return;
    setMsgExcl("");
    try {
      const res = await fetch("/api/proveedor/exclusiones", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "eliminar", ids }),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok || !r.ok) { setMsgExcl("❌ " + (r.error || "No se pudo quitar")); return; }
      const fuera = new Set(ids);
      setExclusiones(prev => prev.filter(e => !fuera.has(e.id)));
    } catch {
      setMsgExcl("❌ Error de conexión. Inténtalo de nuevo.");
    }
  }

  // Buscador de talleres: espera a que el usuario deje de escribir y descarta respuestas antiguas
  function cambiarBusquedaExcl(valor: string) {
    setQExcl(valor);
    if (tabExcl !== "taller") return;
    const ref = busquedaTallerRef.current;
    if (ref.timer) clearTimeout(ref.timer);
    const q = valor.trim();
    if (q.length < 2) { setResultadosTaller([]); setBuscandoTaller(false); return; }
    setBuscandoTaller(true);
    const n = ++ref.n;
    ref.timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/proveedor/exclusiones", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accion: "buscar", q }),
        });
        const r = await res.json().catch(() => ({}));
        if (n === busquedaTallerRef.current.n) setResultadosTaller(r.ok ? r.talleres || [] : []);
      } finally {
        if (n === busquedaTallerRef.current.n) setBuscandoTaller(false);
      }
    }, 300);
  }

  function cambiarTabExcl(tab: "provincia" | "cp" | "taller") {
    setTabExcl(tab); setQExcl(""); setResultadosTaller([]); setBuscandoTaller(false); setMsgExcl("");
  }

  async function subirLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    if (!file.type.startsWith("image/")) { setMsgCuenta("❌ Solo se permiten imágenes"); return; }
    if (file.size > 2 * 1024 * 1024) { setMsgCuenta("❌ Máximo 2MB"); return; }
    setSubiendoLogo(true);
    setMsgCuenta("");
    const ext = file.name.split(".").pop() || "png";
    const path = `logos/${userId}.${ext}`;
    const { error: upErr } = await supabase.storage.from("logos").upload(path, file, { upsert: true });
    if (upErr) { setMsgCuenta("❌ Error al subir: " + upErr.message); setSubiendoLogo(false); return; }
    const { data: urlData } = supabase.storage.from("logos").getPublicUrl(path);
    const url = urlData.publicUrl + "?t=" + Date.now();
    await supabase.from("usuarios").update({ logo_url: url }).eq("id", userId);
    setLogoUrl(url);
    setMsgCuenta("✅ Logo actualizado");
    setSubiendoLogo(false);
  }

  async function eliminarLogo() {
    if (!userId) return;
    setSubiendoLogo(true);
    await supabase.from("usuarios").update({ logo_url: null }).eq("id", userId);
    setLogoUrl(null);
    setMsgCuenta("✅ Logo eliminado");
    setSubiendoLogo(false);
  }

  // Al escribir el CP se rellenan población y provincia (misma tabla que el registro)
  async function cambiarCP(valor: string, tipo: "recogida" | "facturacion") {
    const cp = valor.replace(/\D/g, "").slice(0, 5);
    const setCP = tipo === "recogida" ? setRecCP : setFactCP;
    const setCiudad = tipo === "recogida" ? setRecCiudad : setFactCiudad;
    const setProv = tipo === "recogida" ? setRecProvincia : setFactProvincia;
    const setErr = tipo === "recogida" ? setRecCPError : setFactCPError;
    setCP(cp);
    setErr("");
    if (cp.length < 5) { setProv(""); return; }
    const datos = await buscarCP(cp);
    if (datos) { setCiudad(datos.poblacion); setProv(datos.provincia); }
    else { setProv(""); setErr("CP no encontrado — revisa el código postal"); }
  }

  async function guardarDireccion(tipo: "recogida" | "facturacion") {
    if (!userId) return;
    setMsgCuenta("");
    const igual = tipo === "facturacion" && factIgual;
    const datos = tipo === "recogida"
      ? { direccion: recDireccion, codigo_postal: recCP, ciudad: recCiudad }
      : { direccion: factDireccion, codigo_postal: factCP, ciudad: factCiudad };
    if (!igual) {
      if (datos.direccion.trim().length < 3) { setMsgCuenta("❌ Escribe la dirección (calle y número)"); return; }
      if (!/^\d{5}$/.test(datos.codigo_postal)) { setMsgCuenta("❌ El código postal debe tener 5 cifras"); return; }
    }
    if (tipo === "recogida" && recProvincia && provincia && recProvincia.toUpperCase() !== provincia.toUpperCase()) {
      const ok = window.confirm(`Vas a cambiar la provincia de recogida de ${provincia} a ${recProvincia}.\n\nLas agencias recogerán en la nueva dirección, los portes se calcularán desde ahí y tus piezas publicadas pasarán a mostrar ${recProvincia}.\n\n¿Continuar?`);
      if (!ok) return;
    }
    setGuardandoDireccion(tipo);
    try {
      const res = await fetch("/api/proveedor/direcciones", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(igual ? { tipo, igualQueRecogida: true } : { tipo, ...datos }),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok || !r.ok) { setMsgCuenta("❌ " + (r.error || "No se pudo guardar la dirección")); return; }
      if (tipo === "recogida") {
        const d = r.recogida || {};
        setRecDireccion(d.direccion || ""); setRecCP(d.codigo_postal || ""); setRecCiudad(d.ciudad || ""); setRecProvincia(d.provincia || "");
        setDireccion(d.direccion || "");
        setProvincia(d.provincia || "");
        let msg = "✅ Dirección de recogida actualizada";
        if (r.piezasActualizadas > 0) msg += ` · ${Number(r.piezasActualizadas).toLocaleString("es-ES")} piezas pasan a ${d.provincia}`;
        if (r.avisoPiezas) msg = "❌ " + r.avisoPiezas;
        setMsgCuenta(msg);
      } else if (r.igualQueRecogida) {
        setFactDireccion(""); setFactCP(""); setFactCiudad(""); setFactProvincia("");
        setMsgCuenta("✅ Los albaranes usarán la dirección de recogida");
      } else {
        const d = r.facturacion || {};
        setFactDireccion(d.direccion || ""); setFactCP(d.codigo_postal || ""); setFactCiudad(d.ciudad || ""); setFactProvincia(d.provincia || "");
        setMsgCuenta("✅ Dirección de facturación actualizada");
      }
    } catch {
      setMsgCuenta("❌ Error de conexión. Inténtalo de nuevo.");
    } finally {
      setGuardandoDireccion("");
    }
  }

  async function guardarCuenta(campo: string) {
    if (!userId) return;
    setMsgCuenta("");
    if (campo === "alias") {
      await supabase.from("usuarios").update({ alias: editAlias.trim() }).eq("id", userId);
      setAlias(editAlias.trim());
      setMsgCuenta("✅ Alias actualizado");
    } else if (campo === "iban") {
      await supabase.from("usuarios").update({ iban: editIban.trim() }).eq("id", userId);
      setIban(editIban.trim());
      setMsgCuenta("✅ IBAN actualizado");
    } else if (campo === "email") {
      const { error } = await supabase.auth.updateUser({ email: editEmail.trim() });
      if (error) { setMsgCuenta("❌ " + error.message); return; }
      setMsgCuenta("✅ Email actualizado — verifica tu correo");
    } else if (campo === "password") {
      if (passNueva.length < 6) { setMsgCuenta("❌ Mínimo 6 caracteres"); return; }
      if (passNueva !== passConfirm) { setMsgCuenta("❌ Las contraseñas no coinciden"); return; }
      const { error } = await supabase.auth.updateUser({ password: passNueva });
      if (error) { setMsgCuenta("❌ " + error.message); return; }
      setPassActual(""); setPassNueva(""); setPassConfirm("");
      setMsgCuenta("✅ Contraseña actualizada");
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    location.href = "/";
  }

  if (cargando) return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#FFFFFF", color: "#0F172A", fontSize: 18 }}>Cargando...</div>;
  if (!autenticado) return null;

  const displayName = alias || nombreEmpresa;
  const inicial = (displayName || "P")[0].toUpperCase();

  const SECCIONES: { id: SeccionActiva; label: string; icon: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: "📊" },
    { id: "almacen", label: "Almacén", icon: "📦" },
    { id: "publicar", label: "Publicar", icon: "➕" },
    { id: "pedidos", label: "Pedidos", icon: "🛒" },
    { id: "devoluciones", label: "Devoluciones", icon: "↩️" },
    { id: "importar", label: "Importar", icon: "📥" },
    { id: "horarios", label: "Horarios", icon: "🕐" },
    { id: "exclusiones", label: "Exclusiones", icon: "🚫" },
    { id: "cuenta", label: "Cuenta", icon: "⚙️" },
  ];

  /* ── HELPERS PEDIDOS ── */
  function getTrackingInfo(pedido: any) {
    // /seguimiento (app/seguimiento/route.ts) lleva a la web oficial de cada agencia con el número ya puesto
    const seg = (a: string, n: string) => `/seguimiento?a=${encodeURIComponent(a)}&n=${encodeURIComponent(n)}`;
    if (pedido.tracking_nacex) return { tracking: pedido.tracking_nacex, url: seg("nacex", pedido.tracking_nacex) };
    if (pedido.tracking_seur) return { tracking: pedido.tracking_seur, url: seg("seur", pedido.tracking_seur) };
    if (pedido.tracking_gls) return { tracking: pedido.tracking_gls, url: seg("gls", pedido.tracking_gls) };
    if (pedido.tracking_ctt) return { tracking: pedido.tracking_ctt, url: seg("ctt", pedido.tracking_ctt) };
    if (pedido.tracking_dhl) return { tracking: pedido.tracking_dhl, url: seg("dhl", pedido.tracking_dhl) };
    if (pedido.tracking) {
      const agencia = (pedido.agencia || pedido.transporte || "").toString();
      return { tracking: pedido.tracking, url: agencia ? seg(agencia, pedido.tracking) : "" };
    }
    return null;
  }

  async function subirFactura(pedidoId: number, file: File) {
    setSubiendoFactura(pedidoId);
    const path = `facturas/${pedidoId}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("FACTURAS").upload(path, file, { contentType: "application/pdf" });
    if (uploadError) { alert("Error al subir la factura: " + uploadError.message); setSubiendoFactura(null); return; }
    const { data: urlData } = supabase.storage.from("FACTURAS").getPublicUrl(path);
    await supabase.from("pedidos").update({ factura_url: urlData.publicUrl, factura_nombre: file.name }).eq("id", pedidoId);
    setSubiendoFactura(null);
    if (userId) cargarDatos(userId, userEmail || "");
  }

  async function confirmarAnulacion() {
    if (!modalAnular || !motivoSeleccionado) return;
    const pedido = modalAnular;
    setModalAnular(null);
    setAnulando(pedido.id);
    await supabase.from("pedidos").update({ anulado: true, estado_envio: "anulado", motivo_anulacion: motivoSeleccionado }).eq("id", pedido.id);
    try {
      await fetch("/api/anular-envio-agencia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedidoId: pedido.id }) });
    } catch (e) { console.error("Error anulando en agencia:", e); }
    setAnulando(null);
    // Enviar email de anulación
    try {
      await fetch("/api/send-anulacion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedidoCodigo: pedido.codigo || `#${pedido.id}`, pedidoId: pedido.id, pedidoTotal: pedido.total, pedidoFecha: pedido.created_at, anuladorTipo: "proveedor", anuladorNombre: alias || nombreEmpresa, clienteEmail: pedido.cliente_email || "", clienteNombre: pedido.cliente_nombre || "", proveedorEmail: userEmail || "", proveedorNombre: alias || nombreEmpresa, productos: pedido.productos || [], motivoAnulacion: motivoSeleccionado }) });
    } catch (e) { console.error(e); }
    if (userId) cargarDatos(userId, userEmail || "");
  }

  async function abrirChat(pedido: any) {
    if (!userId) return;
    const otroId = pedido.cliente_id;
    if (!otroId) { alert("No se puede identificar el comprador"); return; }
    const { data: convExistente } = await supabase.from("conversaciones").select("id").eq("pedido_id", pedido.id).maybeSingle();
    if (convExistente) { router.push(`/chat?conv=${convExistente.id}`); return; }
    const { data: nuevaConv, error } = await supabase.from("conversaciones").insert({ user1_id: userId, user2_id: otroId, pedido_id: pedido.id, referencia: `Pedido #${pedido.id}${pedido.codigo ? ` — ${pedido.codigo}` : ""}`, ultimo_mensaje: "", updated_at: new Date().toISOString() }).select("id").single();
    if (!error && nuevaConv) router.push(`/chat?conv=${nuevaConv.id}`);
    else alert("Error al abrir el chat");
  }


  /* ── RENDER SECCIÓN ACTIVA ── */
  function renderContenido() {
    switch (seccionActiva) {
      case "dashboard": {
        const enCamino = pedidos.filter(p => !p.anulado && ["enviado", "en_transito", "recogido"].includes(p.estado_envio || "")).length;
        const preparando = pedidos.filter(p => !p.anulado && p.estado_envio === "preparando").length;
        const tarea = (emoji: string, titulo: string, numero: number | null, texto: string, boton: string, color: string, onClick: () => void) => (
          <div style={{ background: "#FFFFFF", border: "1px solid #C9D3E0", borderTop: `4px solid ${color}`, borderRadius: 14, boxShadow: "0 1px 3px rgba(11,18,34,0.07)", padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 800, color }}>{emoji} {titulo}</span>
              {numero !== null && <span style={{ fontSize: 28, fontWeight: 900, color: "#0B1222", fontVariantNumeric: "tabular-nums" }}>{numero}</span>}
            </div>
            <span style={{ fontSize: 13, color: "#475569" }}>{texto}</span>
            <button onClick={onClick} style={{ alignSelf: "flex-start", marginTop: 4, background: color, color: "#FFFFFF", border: "none", borderRadius: 8, padding: "9px 16px", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>{boton}</button>
          </div>
        );
        const ultimos = pedidos.slice(0, 5);
        return (
          <div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h1 style={{ ...S.title, fontSize: isMobile ? 20 : 26 }}>Hola, {displayName}</h1>
                <p style={{ ...S.desc, marginBottom: 0 }}>Gestiona tu stock, pedidos y configuración desde aquí.</p>
              </div>
              <button style={S.importButton} onClick={() => setSeccionActiva("importar")}>Importar stock</button>
              <button style={S.addButton} onClick={() => setSeccionActiva("publicar")}>+ Publicar referencia</button>
            </div>

            <div style={{ fontSize: 15, fontWeight: 800, color: "#0B1222", marginBottom: 10 }}>Lo que tienes pendiente</div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 14, marginBottom: 18 }}>
              {tarea("📦", "Pedidos por preparar", pedidosPendientes + preparando, pedidosPendientes + preparando > 0 ? "Hay talleres esperando. Genera el albarán y la etiqueta." : "No tienes pedidos pendientes de preparar.", "Ver pedidos", "#D97706", () => { setFiltroPedidos(pedidosPendientes > 0 ? "pendiente" : "preparando"); setSeccionActiva("pedidos"); })}
              {tarea("🚚", "Envíos en camino", enCamino, "El seguimiento se actualiza solo con la agencia.", "Ver envíos", "#2563EB", () => { setFiltroPedidos("enviado"); setSeccionActiva("pedidos"); })}
              {tarea("↩️", "Devoluciones", null, "Revisa las solicitudes de devolución de los talleres.", "Ver devoluciones", "#DC2626", () => setSeccionActiva("devoluciones"))}
            </div>

            <div style={S.kpiGrid}>
              {[
                { label: "Referencias publicadas", value: totalPiezas.toLocaleString("es-ES"), color: "#1D4ED8" },
                { label: "Pedidos", value: totalPedidos.toLocaleString("es-ES"), color: "#15803D" },
                { label: "Facturación", value: euros(facturacion), color: "#7C3AED" },
                { label: "Pendientes", value: pedidosPendientes.toString(), color: "#B45309" },
              ].map(kpi => (
                <div key={kpi.label} style={S.kpiCard}>
                  <div style={{ ...S.kpiLabel, color: kpi.color }}>{kpi.label}</div>
                  <div style={S.kpiNumber}>{kpi.value}</div>
                </div>
              ))}
            </div>

            <div style={{ ...S.tableContainer, marginBottom: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "#DCE3ED", borderBottom: "1px solid #C2CCDA" }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: "#0B1222" }}>Últimos pedidos</span>
                <button onClick={() => { setFiltroPedidos("todos"); setSeccionActiva("pedidos"); }} style={{ background: "none", border: "none", color: "#1D4ED8", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Ver todos los pedidos</button>
              </div>
              {ultimos.length === 0 && <p style={{ color: "#64748B", fontSize: 14, textAlign: "center", padding: 24, margin: 0 }}>Todavía no has recibido pedidos.</p>}
              {ultimos.map((p, i) => {
                const est = p.anulado ? "anulado" : (p.estado_envio || "pendiente");
                const refs = (p.productos || []).map((pr: any) => pr.referencia).filter(Boolean).join(", ");
                return (
                  <div key={p.id} onClick={() => { setFiltroPedidos("todos"); setPedidoExpandido(p.id); setSeccionActiva("pedidos"); }} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr auto" : "100px minmax(0,1.4fr) minmax(0,1.2fr) 130px 110px", gap: 14, alignItems: "center", padding: "12px 16px", borderTop: i ? "1px solid #E3E8F0" : "none", background: i % 2 ? "#F8FAFC" : "#FFFFFF", cursor: "pointer" }}>
                    {!isMobile && <span style={{ fontSize: 13, color: "#55627A" }}>{new Date(p.created_at).toLocaleDateString("es-ES")}</span>}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 14, color: "#0B1222" }}>{p.codigo || `#${p.id}`}</div>
                      <div style={{ fontSize: 13, color: "#55627A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{refs || "—"}</div>
                    </div>
                    {!isMobile && <span style={{ fontSize: 14, color: "#1E293B", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.cliente_nombre || p.cliente_email || "—"}</span>}
                    {!isMobile && <EstadoPedido estado={est} />}
                    <span style={{ textAlign: "right", fontSize: 16, fontWeight: 900, color: "#0B1222", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{euros((Number(p.total) || 0) - (Number(p.coste_transporte) || 0))}</span>
                  </div>
                );
              })}
            </div>

            <div style={{ fontSize: 15, fontWeight: 800, color: "#0B1222", marginBottom: 10 }}>Accesos rápidos</div>
            <div style={{ ...S.quickGrid, gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)" }}>
              {SECCIONES.filter(s => s.id !== "dashboard").map(s => (
                <div key={s.id} style={S.quickCard} onClick={() => setSeccionActiva(s.id)}>
                  <div style={S.quickIcon}>{s.icon}</div>
                  <div style={S.quickTitle}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "almacen":
        return (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
              <div>
                <h2 style={{ ...S.title, marginBottom: 2 }}>Almacén</h2>
                <p style={{ ...S.desc, marginBottom: 0 }}>{totalPiezas.toLocaleString("es-ES")} referencias publicadas</p>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button style={S.addButton} onClick={() => setSeccionActiva("publicar")}>➕ Publicar</button>
                <button style={S.importButton} onClick={() => setSeccionActiva("importar")}>📥 Importar</button>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input style={S.searchInput} placeholder="Buscar referencia..." value={busquedaAlmacen} onChange={e => { setBusquedaAlmacen(e.target.value); setPaginaAlmacen(0); }} onKeyDown={e => e.key === "Enter" && cargarPiezasAlmacen()} />
              <button style={S.addButton} onClick={cargarPiezasAlmacen}>🔍</button>
            </div>
            <div style={S.tableContainer}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Referencia", "Descripción", "Marca", "Precio", "Stock", "Tipo", ""].map(h => (
                      <th key={h} style={{ ...S.thStyle, textAlign: h === "Precio" ? "right" : "left" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {piezas.map((p, i) => (
                    <tr key={p.id} style={{ borderTop: "1px solid #E3E8F0", background: i % 2 ? "#F8FAFC" : "#FFFFFF" }}>
                      <td style={{ ...S.tdStyle, fontWeight: 800, color: "#0B1222" }}>{p.referencia}</td>
                      <td style={S.tdStyle}>{(p.descripcion || "").substring(0, 40)}</td>
                      <td style={S.tdStyle}>{p.marca}</td>
                      <td style={{ ...S.tdStyle, textAlign: "right", fontWeight: 900, color: "#0B1222", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{euros(p.precio)}</td>
                      <td style={S.tdStyle}><StockPieza stock={p.stock} /></td>
                      <td style={S.tdStyle}><span style={{ background: p.tipo === "OEM" ? "rgba(37,99,235,0.15)" : "rgba(168,85,247,0.15)", color: p.tipo === "OEM" ? "#2563EB" : "#9333EA", padding: "2px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>{p.tipo}</span></td>
                      <td style={{ ...S.tdStyle, textAlign: "right" }}><button onClick={() => eliminarPieza(p.id)} aria-label="Eliminar referencia" title="Eliminar" style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #FECACA", background: "#FEF2F2", color: "#DC2626", cursor: "pointer", fontSize: 14 }}>🗑️</button></td>
                    </tr>
                  ))}
                  {piezas.length === 0 && <tr><td colSpan={7} style={{ ...S.tdStyle, textAlign: "center", color: "#64748b" }}>Sin resultados</td></tr>}
                </tbody>
              </table>
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
              <button style={S.addButton} onClick={() => setPaginaAlmacen(Math.max(0, paginaAlmacen - 1))} disabled={paginaAlmacen === 0}>← Anterior</button>
              <span style={{ color: "#64748B", fontSize: 12, padding: "6px 10px" }}>Pág. {paginaAlmacen + 1}</span>
              <button style={S.addButton} onClick={() => { setPaginaAlmacen(paginaAlmacen + 1); }} disabled={piezas.length < PIEZAS_POR_PAGINA}>Siguiente →</button>
            </div>
          </div>
        );

      case "publicar":
        return (
          <div style={S.formCard}>
            <h2 style={{ ...S.title, marginBottom: 4 }}>Publicar referencia</h2>
            <p style={{ ...S.desc, marginBottom: 14 }}>Añade una pieza a tu catálogo</p>
            {msgPublicar && <div style={{ background: msgPublicar.startsWith("✅") ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${msgPublicar.startsWith("✅") ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`, borderRadius: 8, padding: "6px 12px", marginBottom: 10, fontSize: 12 }}>{msgPublicar}</div>}
            <div style={S.formGrid}>
              <div>
                <label style={S.formLabel}>Referencia *</label>
                <input style={S.formInput} value={refPublicar} onChange={e => setRefPublicar(e.target.value)} placeholder="Ej: 0986494420" />
              </div>
              <div>
                <label style={S.formLabel}>Descripción</label>
                <input style={S.formInput} value={descPublicar} onChange={e => setDescPublicar(e.target.value)} placeholder="Ej: BOMBA DE COMBUSTIBLE" />
              </div>
              <div>
                <label style={S.formLabel}>Marca</label>
                <input style={S.formInput} value={marcaPublicar} onChange={e => setMarcaPublicar(e.target.value)} placeholder="Ej: BOSCH" />
              </div>
              <div>
                <label style={S.formLabel}>Precio neto (€) *</label>
                <input style={S.formInput} value={precioPublicar} onChange={e => setPrecioPublicar(e.target.value)} placeholder="Ej: 45.90" type="text" inputMode="decimal" />
              </div>
              <div>
                <label style={S.formLabel}>Stock</label>
                <input style={S.formInput} value={stockPublicar} onChange={e => setStockPublicar(e.target.value)} placeholder="1" type="number" />
              </div>
              <div>
                <label style={S.formLabel}>Tipo</label>
                <select style={S.formInput} value={tipoPublicar} onChange={e => setTipoPublicar(e.target.value as "OEM" | "IAM")}>
                  <option value="IAM">IAM</option>
                  <option value="OEM">OEM</option>
                </select>
              </div>
            </div>
            <button style={{ ...S.publishButton, opacity: publicando ? 0.5 : 1 }} onClick={publicarPieza} disabled={publicando}>
              {publicando ? "Publicando..." : "Publicar referencia"}
            </button>
          </div>
        );

      case "pedidos":
        const busqPed = busquedaPedidos.trim().toLowerCase();
        const pedsBuscados = busqPed ? pedidos.filter(p => {
          const refs = (p.productos || []).map((pr: any) => pr.referencia || "").join(" ").toLowerCase();
          return (p.codigo || "").toLowerCase().includes(busqPed) || refs.includes(busqPed) || (p.cliente_nombre || "").toLowerCase().includes(busqPed) || (p.cliente_email || "").toLowerCase().includes(busqPed) || (p.agencia || p.transporte || "").toLowerCase().includes(busqPed) || String(p.id).includes(busqPed);
        }) : pedidos;
        const pedsFiltrados = filtroPedidos === "todos" ? pedsBuscados : pedsBuscados.filter(p => {
          if (filtroPedidos === "anulado") return p.anulado;
          if (p.anulado) return false;
          const est = p.estado_envio || "pendiente";
          if (filtroPedidos === "enviado") return est === "enviado" || est === "en_transito" || est === "recogido";
          return est === filtroPedidos;
        });
        const contadores: Record<string, number> = {
          todos: pedsBuscados.length,
          pendiente: pedsBuscados.filter(p => !p.anulado && (p.estado_envio || "pendiente") === "pendiente").length,
          preparando: pedsBuscados.filter(p => !p.anulado && p.estado_envio === "preparando").length,
          enviado: pedsBuscados.filter(p => !p.anulado && (p.estado_envio === "enviado" || p.estado_envio === "en_transito" || p.estado_envio === "recogido")).length,
          entregado: pedsBuscados.filter(p => !p.anulado && p.estado_envio === "entregado").length,
          anulado: pedsBuscados.filter(p => p.anulado).length,
        };
        return (
          <div>
            <h2 style={{ ...S.title, marginBottom: 4 }}>Pedidos recibidos</h2>
            <p style={{ ...S.desc, marginBottom: 10 }}>{totalPedidos} pedidos · {euros(facturacion)} facturados</p>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input style={S.searchInput} placeholder="Buscar código, referencia, cliente..." value={busquedaPedidos} onChange={e => setBusquedaPedidos(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 4, marginBottom: 10, flexWrap: "wrap" }}>
              {[{ key: "todos", label: `Todos (${contadores.todos})` }, { key: "pendiente", label: `Pendientes (${contadores.pendiente})` }, { key: "preparando", label: `Preparando (${contadores.preparando})` }, { key: "enviado", label: `Enviados (${contadores.enviado})` }, { key: "entregado", label: `Entregados (${contadores.entregado})` }, { key: "anulado", label: `Anulados (${contadores.anulado})` }].map(({ key, label }) => (
                <button key={key} style={filtroPedidos === key ? S.tabActive : S.tabInactive} onClick={() => setFiltroPedidos(key)}>
                  {label}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {pedsFiltrados.length === 0 && <p style={{ color: "#64748b", fontSize: 13, textAlign: "center", padding: 24 }}>Sin pedidos</p>}
              {pedsFiltrados.map(p => {
                const anulado = p.anulado || false;
                const estado = anulado ? "anulado" : (p.estado_envio || "pendiente");
                const expanded = pedidoExpandido === p.id;
                const trackingInfo = getTrackingInfo(p);
                const agencia = p.agencia || p.transporte || "";
                const esNacex = agencia.toLowerCase().includes("nacex");
                const esSeur = agencia.toLowerCase().includes("seur");
                const puedeAnular = !anulado && !["enviado", "entregado"].includes(p.estado_envio || "");
                const productos = p.productos || [];
                const refs = productos.map((pr: any) => pr.referencia).filter(Boolean).join(", ");
                return (
                  <div key={p.id} style={{ background: expanded ? "#F3F7FF" : "#FFFFFF", border: `1px solid ${expanded ? "#93C5FD" : "#C9D3E0"}`, borderRadius: 12, overflow: "hidden", transition: "border-color 0.15s", boxShadow: expanded ? "inset 3px 0 0 #2563EB, 0 1px 3px rgba(11,18,34,0.08)" : "0 1px 2px rgba(11,18,34,0.05)" }}>
                    {/* Fila principal — clic para expandir */}
                    <div onClick={() => setPedidoExpandido(expanded ? null : p.id)} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr auto" : "100px minmax(0,1.4fr) minmax(0,1.2fr) 110px 130px 24px", gap: 14, alignItems: "center", padding: "13px 16px", cursor: "pointer" }}>
                      {isMobile ? (
                        <>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{p.codigo || `#${p.id}`}</div>
                            <div style={{ fontSize: 11, color: "#64748B" }}>{refs || "—"}</div>
                            <div style={{ fontSize: 11, color: "#64748B" }}>{p.cliente_nombre || p.cliente_email || "—"}</div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ color: "#0B1222", fontWeight: 900, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{euros((Number(p.total) || 0) - (Number(p.coste_transporte) || 0))}</div>
                            <EstadoPedido estado={estado} />
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ fontSize: 13, color: "#55627A" }}>{new Date(p.created_at).toLocaleDateString("es-ES")}</div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 14, color: "#0B1222" }}>{p.codigo || `#${p.id}`}</div>
                            <div style={{ fontSize: 13, color: "#55627A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{refs || "—"}</div>
                          </div>
                          <div style={{ fontSize: 14, color: "#1E293B", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.cliente_nombre || p.cliente_email || "—"}</div>
                          <div style={{ textAlign: "right", fontSize: 16, fontWeight: 900, color: "#0B1222", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{euros((Number(p.total) || 0) - (Number(p.coste_transporte) || 0))}</div>
                          <EstadoPedido estado={estado} />
                          <span style={{ color: "#64748b", fontSize: 16 }}>{expanded ? "▲" : "▼"}</span>
                        </>
                      )}
                    </div>
                    {/* Panel expandido */}
                    {expanded && (
                      <div style={{ padding: "0 16px 16px", borderTop: "1px solid rgba(15,23,42,0.08)" }}>
                        {/* Productos */}
                        <div style={{ margin: "12px 0" }}>
                          <p style={{ color: "#64748B", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>PRODUCTOS</p>
                          {productos.map((pr: any, i: number) => (
                            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 12, borderBottom: "1px solid rgba(15,23,42,0.08)" }}>
                              <span>{pr.referencia} {pr.descripcion ? `— ${pr.descripcion}` : ""} {pr.marca ? `(${pr.marca})` : ""} x{pr.cantidad || 1}</span>
                              <span style={{ color: "#0B1222", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{euros(pr.precio || 0)}</span>
                            </div>
                          ))}
                        </div>
                        {/* Dirección de envío + Agencia */}
                        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8, marginBottom: 12 }}>
                          {p.direccion && (
                            <div style={{ background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 12, padding: "10px 14px" }}>
                              <p style={{ color: "#64748B", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>📍 DIRECCIÓN DE ENVÍO</p>
                              <p style={{ color: "#0F172A", fontSize: 13, fontWeight: 600, margin: 0 }}>{p.cliente_nombre || "—"}</p>
                              <p style={{ color: "#334155", fontSize: 12, margin: "2px 0 0" }}>{p.direccion}</p>
                              {p.cliente_telefono && <p style={{ color: "#64748B", fontSize: 11, margin: "2px 0 0" }}>📞 {p.cliente_telefono}</p>}
                            </div>
                          )}
                          {agencia && (
                            <div style={{ background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.2)", borderRadius: 12, padding: "10px 14px" }}>
                              <p style={{ color: "#64748B", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>🚛 AGENCIA DE TRANSPORTE</p>
                              <p style={{ color: "#0F172A", fontSize: 14, fontWeight: 700, margin: 0 }}>{agencia.toUpperCase()}</p>
                              {p.peso_kg && <p style={{ color: "#64748B", fontSize: 11, margin: "2px 0 0" }}>Peso: {p.peso_kg} kg {p.tramo_peso ? `(${p.tramo_peso})` : ""}</p>}

                            </div>
                          )}
                        </div>
                        {/* Tracking */}
                        {trackingInfo && !anulado && (
                          <div style={{ background: "rgba(37,99,235,0.1)", border: "1px solid rgba(37,99,235,0.3)", borderRadius: 12, padding: "10px 14px", marginBottom: 12 }}>
                            <p style={{ color: "#64748B", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>🚚 SEGUIMIENTO</p>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                              <span style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, fontFamily: "monospace" }}>{trackingInfo.tracking}</span>
                              {trackingInfo.url && <a href={trackingInfo.url} target="_blank" rel="noopener noreferrer" style={{ color: "#2563EB", fontSize: 12, fontWeight: 700 }}>Rastrear →</a>}
                            </div>
                          </div>
                        )}
                        {/* Documentos */}
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                          {(p.albaran_proveedor_url || p.albaran_url) && <a href={p.albaran_proveedor_url || p.albaran_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(37,99,235,0.15)", border: "1px solid rgba(37,99,235,0.3)", color: "#2563EB", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, textDecoration: "none" }}>📄 Albarán</a>}
                          {esNacex && p.etiqueta_nacex_url && <a href={p.etiqueta_nacex_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(234,179,8,0.15)", border: "1px solid rgba(234,179,8,0.3)", color: "#A16207", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, textDecoration: "none" }}>🟡 Etiqueta NACEX</a>}
                          {esSeur && p.etiqueta_seur_url && <a href={p.etiqueta_seur_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(245,168,0,0.15)", border: "1px solid rgba(245,168,0,0.3)", color: "#F5A800", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, textDecoration: "none" }}>🟠 Etiqueta SEUR</a>}
                          {!esNacex && !esSeur && p.etiqueta_envio_url && <a href={p.etiqueta_envio_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(220,38,38,0.15)", border: "1px solid rgba(220,38,38,0.3)", color: "#DC2626", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, textDecoration: "none" }}>📦 Etiqueta envío</a>}
                          {p.factura_url && <a href={p.factura_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(22,163,74,0.15)", border: "1px solid rgba(22,163,74,0.3)", color: "#16A34A", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, textDecoration: "none" }}>🧾 Factura</a>}
                          {!p.albaran_proveedor_url && !p.albaran_url && (
                            <button
                              onClick={async () => {
                                try {
                                  const btn = document.getElementById(`regen-btn-${p.id}`) as HTMLButtonElement;
                                  if (btn) { btn.disabled = true; btn.textContent = "⏳ Generando..."; }
                                  const res = await fetch("/api/generar-albaran", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedidoId: p.id }) });
                                  const data = await res.json();
                                  if (data.ok) {
                                    alert("✅ Albarán generado correctamente. Recarga la página para verlo.");
                                    window.location.reload();
                                  } else {
                                    alert("❌ Error: " + (data.error || "No se pudo generar"));
                                    if (btn) { btn.disabled = false; btn.textContent = "🔄 Regenerar Albarán"; }
                                  }
                                } catch (err) { alert("❌ Error de conexión"); }
                              }}
                              id={`regen-btn-${p.id}`}
                              style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(251,146,60,0.15)", border: "1px solid rgba(251,146,60,0.3)", color: "#EA580C", padding: "6px 12px", borderRadius: 8, fontWeight: 700, fontSize: 11, cursor: "pointer" }}
                            >🔄 Regenerar Albarán</button>
                          )}
                        </div>
                        {/* Factura upload */}
                        {!anulado && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
                            <p style={{ color: "#64748B", fontSize: 12, fontWeight: 700, margin: 0 }}>📄 FACTURA:</p>
                            {p.factura_url ? (
                              <>
                                <span style={{ color: "#16A34A", fontSize: 12, fontWeight: 700 }}>✅ Subida</span>
                                <a href={p.factura_url} target="_blank" rel="noopener noreferrer" style={{ color: "#2563EB", fontSize: 12, fontWeight: 700 }}>Ver PDF</a>
                                <label style={{ background: "rgba(37,99,235,0.15)", color: "#2563EB", border: "1px solid rgba(37,99,235,0.3)", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontSize: 11, fontWeight: 700 }}>🔄 Reemplazar<input type="file" accept=".pdf" style={{ display: "none" }} onChange={e => { if (e.target.files?.[0]) subirFactura(p.id, e.target.files[0]); }} /></label>
                              </>
                            ) : (
                              <label style={{ background: "rgba(37,99,235,0.15)", color: "#2563EB", border: "1px solid rgba(37,99,235,0.3)", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 11, fontWeight: 700, opacity: subiendoFactura === p.id ? 0.7 : 1 }}>
                                {subiendoFactura === p.id ? "⏳ Subiendo..." : "📤 Subir factura PDF"}
                                <input type="file" accept=".pdf" style={{ display: "none" }} disabled={subiendoFactura === p.id} onChange={e => { if (e.target.files?.[0]) subirFactura(p.id, e.target.files[0]); }} />
                              </label>
                            )}
                          </div>
                        )}
                        {/* Acciones */}
                        {!anulado && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <button onClick={() => abrirChat(p)} style={{ background: "linear-gradient(135deg,#2563eb,#1d4ed8)", border: "none", color: "white", padding: "8px 14px", borderRadius: 10, fontWeight: 700, cursor: "pointer", fontSize: 12 }}>💬 Abrir chat</button>
                            {puedeAnular && (
                              <button onClick={() => { setModalAnular(p); setMotivoSeleccionado(""); }} disabled={anulando === p.id} style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#DC2626", padding: "8px 14px", borderRadius: 10, fontWeight: 700, cursor: "pointer", fontSize: 12, opacity: anulando === p.id ? 0.7 : 1 }}>
                                {anulando === p.id ? "Anulando..." : "❌ Anular"}
                              </button>
                            )}
                          </div>
                        )}
                        {anulado && p.motivo_anulacion && (
                          <p style={{ color: "#DC2626", fontSize: 12, marginTop: 8 }}>Motivo: {p.motivo_anulacion}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {/* Modal anular */}
            {modalAnular && (
              <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }} onClick={() => setModalAnular(null)}>
                <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 24, maxWidth: 400, width: "90%" }} onClick={e => e.stopPropagation()}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Anular pedido {modalAnular.codigo || `#${modalAnular.id}`}</h3>
                  <p style={{ color: "#64748B", fontSize: 13, marginBottom: 12 }}>Selecciona un motivo:</p>
                  {["Sin stock", "Precio incorrecto", "Error en el pedido", "Cliente solicita anulación", "Otro motivo"].map(m => (
                    <label key={m} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", fontSize: 13, cursor: "pointer" }}>
                      <input type="radio" name="motivo" value={m} checked={motivoSeleccionado === m} onChange={() => setMotivoSeleccionado(m)} />
                      {m}
                    </label>
                  ))}
                  <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                    <button onClick={() => setModalAnular(null)} style={{ flex: 1, background: "rgba(15,23,42,0.045)", color: "#64748B", border: "1px solid rgba(15,23,42,0.13)", borderRadius: 10, padding: "10px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Cancelar</button>
                    <button onClick={confirmarAnulacion} disabled={!motivoSeleccionado} style={{ flex: 1, background: motivoSeleccionado ? "rgba(239,68,68,0.2)" : "rgba(15,23,42,0.03)", color: motivoSeleccionado ? "#DC2626" : "#64748b", border: `1px solid ${motivoSeleccionado ? "rgba(239,68,68,0.3)" : "rgba(15,23,42,0.08)"}`, borderRadius: 10, padding: "10px", cursor: motivoSeleccionado ? "pointer" : "default", fontSize: 13, fontWeight: 700 }}>Confirmar anulación</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      case "devoluciones":
        return <SeccionDevoluciones isMobile={isMobile} />;

      case "importar":
        return userId ? (
          <ImportarStock proveedorId={userId} proveedorNombre={alias || nombreEmpresa} onImportado={() => { cargarDatos(userId!, userEmail || ""); }} />
        ) : null;

      case "horarios":
        const dias = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
        const diasLabel: Record<string, string> = { lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", sabado: "Sábado", domingo: "Domingo" };
        return (
          <div style={S.formCard}>
            <h2 style={{ ...S.title, marginBottom: 4 }}>Horarios de atención</h2>
            <p style={{ ...S.desc, marginBottom: 12 }}>Configura tu disponibilidad para envíos</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {dias.map(d => {
                const h = horarios[d];
                return (
                  <div key={d} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "rgba(15,23,42,0.03)", borderRadius: 8, border: "1px solid rgba(15,23,42,0.08)" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, width: 110, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                      <input type="checkbox" checked={h.activo} onChange={e => setHorarios({ ...horarios, [d]: { ...h, activo: e.target.checked } })} />
                      {diasLabel[d]}
                    </label>
                    {h.activo ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <input type="time" value={h.abre} onChange={e => setHorarios({ ...horarios, [d]: { ...h, abre: e.target.value } })} style={{ ...S.formInput, width: 100, padding: "4px 8px", fontSize: 12 }} />
                        <span style={{ color: "#64748b", fontSize: 11 }}>a</span>
                        <input type="time" value={h.cierra} onChange={e => setHorarios({ ...horarios, [d]: { ...h, cierra: e.target.value } })} style={{ ...S.formInput, width: 100, padding: "4px 8px", fontSize: 12 }} />
                      </div>
                    ) : (
                      <span style={{ color: "#64748b", fontSize: 11 }}>Cerrado</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button style={{ ...S.publishButton, marginTop: 12 }} onClick={guardarHorarios} disabled={guardandoHorarios}>
              {guardandoHorarios ? "Guardando..." : "Guardar horarios"}
            </button>
          </div>
        );

      case "exclusiones": {
        const yaProvincia = new Set(exclusiones.filter(e => e.tipo === "provincia").map(e => buscarProvincia(e.valor)?.pref).filter(Boolean));
        const yaUsuario = new Set(exclusiones.filter(e => e.tipo === "usuario").map(e => e.valor));
        const yaCif = new Set(exclusiones.filter(e => e.tipo === "cif").map(e => normalizarCIF(e.valor)));
        const qCanon = canonProvincia(qExcl);
        const provinciasSugeridas = qCanon ? PROVINCIAS.filter(p => canonProvincia(p.etiqueta).includes(qCanon) || canonProvincia(p.valor).includes(qCanon)).slice(0, 8) : [];
        const cpsEscritos = Array.from(new Set(qExcl.match(/\d{5}/g) || []));
        const cifEscrito = pareceCIF(qExcl) ? normalizarCIF(qExcl) : "";
        const f = filtroExcl.trim().toLowerCase();
        const visibles = f ? exclusiones.filter(e => `${e.titulo || ""} ${e.detalle || ""} ${e.valor || ""}`.toLowerCase().includes(f)) : exclusiones;
        const grupos = [
          { clave: "provincia", titulo: "Provincias", icono: "🗺️", filas: visibles.filter(e => e.tipo === "provincia") },
          { clave: "cp", titulo: "Códigos postales", icono: "📮", filas: visibles.filter(e => e.tipo === "cp") },
          { clave: "taller", titulo: "Talleres", icono: "🏢", filas: visibles.filter(e => e.tipo === "usuario" || e.tipo === "cif" || e.tipo === "cliente") },
        ];
        const tabs: { id: "provincia" | "cp" | "taller"; label: string; icono: string }[] = [
          { id: "provincia", label: "Provincia", icono: "🗺️" },
          { id: "cp", label: "Código postal", icono: "📮" },
          { id: "taller", label: "Taller o CIF", icono: "🏢" },
        ];
        const fila: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "9px 12px", borderRadius: 10, background: "rgba(15,23,42,0.03)", border: "1px solid rgba(15,23,42,0.08)" };
        const btnExcluir: React.CSSProperties = { background: "rgba(239,68,68,0.12)", color: "#DC2626", border: "1px solid rgba(239,68,68,0.25)", borderRadius: 8, padding: "5px 12px", cursor: "pointer", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" };
        const etiquetaYa: React.CSSProperties = { color: "#64748b", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" };
        return (
          <div style={{ maxWidth: 900 }}>
            <h2 style={{ ...S.title, marginBottom: 4 }}>Exclusiones</h2>
            <p style={{ ...S.desc, marginBottom: 16 }}>Los talleres que cumplan alguna de estas reglas no verán tus piezas en las búsquedas.</p>

            {/* Añadir */}
            <div style={{ ...S.cuentaCard, marginBottom: 14 }}>
              <div style={{ display: "inline-flex", background: "rgba(15,23,42,0.036)", border: "1px solid rgba(15,23,42,0.104)", borderRadius: 12, padding: 4, gap: 4, marginBottom: 14, flexWrap: "wrap" }}>
                {tabs.map(t => (
                  <button key={t.id} onClick={() => cambiarTabExcl(t.id)} style={{ border: "none", borderRadius: 9, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", background: tabExcl === t.id ? "linear-gradient(135deg,#2563eb,#1d4ed8)" : "transparent", color: tabExcl === t.id ? "white" : "#64748B" }}>
                    {t.icono} {t.label}
                  </button>
                ))}
              </div>

              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#64748b", fontSize: 14, pointerEvents: "none" }}>🔍</span>
                <input
                  style={{ ...S.formInput, paddingLeft: 40 }}
                  value={qExcl}
                  onChange={e => cambiarBusquedaExcl(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && tabExcl === "cp" && cpsEscritos.length) anadirExclusion("cp", cpsEscritos); }}
                  placeholder={tabExcl === "provincia" ? "Escribe una provincia (ej: Málaga)" : tabExcl === "cp" ? "Uno o varios códigos postales (ej: 30430, 30420 30400)" : "Busca un taller por nombre, CIF o email"}
                  autoComplete="off"
                />
              </div>

              {/* Provincia */}
              {tabExcl === "provincia" && (
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  {!qCanon && <p style={{ color: "#64748b", fontSize: 12, margin: "4px 2px 0" }}>Se excluye a todos los talleres cuyo código postal pertenezca a esa provincia.</p>}
                  {qCanon && provinciasSugeridas.length === 0 && <p style={{ color: "#DC2626", fontSize: 12, margin: "4px 2px 0" }}>No hay ninguna provincia con ese nombre.</p>}
                  {provinciasSugeridas.map(p => (
                    <div key={p.pref} style={fila}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{p.etiqueta} <span style={{ color: "#64748b", fontWeight: 500, fontSize: 12 }}>· CP {p.pref}xxx</span></span>
                      {yaProvincia.has(p.pref) ? <span style={etiquetaYa}>Ya excluida</span> : <button style={btnExcluir} disabled={guardandoExcl} onClick={() => anadirExclusion("provincia", [p.valor])}>Excluir</button>}
                    </div>
                  ))}
                </div>
              )}

              {/* Código postal */}
              {tabExcl === "cp" && (
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <p style={{ color: "#64748b", fontSize: 12, margin: "0 2px" }}>
                    {cpsEscritos.length ? `${cpsEscritos.length} código${cpsEscritos.length > 1 ? "s" : ""} postal${cpsEscritos.length > 1 ? "es" : ""} listo${cpsEscritos.length > 1 ? "s" : ""} para añadir` : "Puedes pegar varios códigos separados por comas, espacios o saltos de línea."}
                  </p>
                  <button style={{ ...S.addButton, opacity: cpsEscritos.length && !guardandoExcl ? 1 : 0.5 }} disabled={!cpsEscritos.length || guardandoExcl} onClick={() => anadirExclusion("cp", cpsEscritos)}>
                    {guardandoExcl ? "Añadiendo…" : cpsEscritos.length > 1 ? `Excluir ${cpsEscritos.length} códigos` : "Excluir código"}
                  </button>
                </div>
              )}

              {/* Taller o CIF */}
              {tabExcl === "taller" && (
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  {qExcl.trim().length < 2 && <p style={{ color: "#64748b", fontSize: 12, margin: "4px 2px 0" }}>Escribe al menos 2 letras. Si pones un CIF puedes excluir todas las cuentas de esa empresa, también las que se registren más adelante.</p>}
                  {buscandoTaller && <p style={{ color: "#64748b", fontSize: 12, margin: "4px 2px 0" }}>Buscando…</p>}
                  {!buscandoTaller && qExcl.trim().length >= 2 && resultadosTaller.length === 0 && !cifEscrito && <p style={{ color: "#64748B", fontSize: 12, margin: "4px 2px 0" }}>No hay ningún taller registrado con ese nombre, CIF o email.</p>}
                  {resultadosTaller.map(t => (
                    <div key={t.id} style={fila}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.nombre_empresa || "Sin nombre"}</div>
                        <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>{[t.cif && `CIF ${t.cif}`, [t.ciudad, t.provincia].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "—"}</div>
                      </div>
                      {yaUsuario.has(t.id) || (t.cif && yaCif.has(normalizarCIF(t.cif))) ? <span style={etiquetaYa}>Ya excluido</span> : <button style={btnExcluir} disabled={guardandoExcl} onClick={() => anadirExclusion("usuario", [t.id])}>Excluir</button>}
                    </div>
                  ))}
                  {cifEscrito && !buscandoTaller && (
                    <div style={{ ...fila, borderStyle: "dashed" }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>CIF {cifEscrito}</div>
                        <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>Todas las cuentas con este CIF, también las futuras</div>
                      </div>
                      {yaCif.has(cifEscrito) ? <span style={etiquetaYa}>Ya excluido</span> : <button style={btnExcluir} disabled={guardandoExcl} onClick={() => anadirExclusion("cif", [cifEscrito])}>Excluir CIF</button>}
                    </div>
                  )}
                </div>
              )}

              {msgExcl && <div style={{ marginTop: 10, background: msgExcl.startsWith("✅") ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${msgExcl.startsWith("✅") ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`, borderRadius: 8, padding: "6px 12px", fontSize: 12 }}>{msgExcl}</div>}
            </div>

            {/* Activas */}
            <div style={S.cuentaCard}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
                <div style={{ fontSize: 14, fontWeight: 800 }}>Exclusiones activas <span style={{ color: "#64748b", fontWeight: 600 }}>({exclusiones.length})</span></div>
                {exclusiones.length > 8 && <input style={{ ...S.formInput, width: 240, padding: "7px 12px", fontSize: 13 }} value={filtroExcl} onChange={e => setFiltroExcl(e.target.value)} placeholder="Filtrar…" />}
              </div>
              {exclusiones.length === 0 && <p style={{ color: "#64748b", fontSize: 13, textAlign: "center", padding: "18px 0", margin: 0 }}>No tienes exclusiones: todos los talleres ven tus piezas.</p>}
              {exclusiones.length > 0 && visibles.length === 0 && <p style={{ color: "#64748b", fontSize: 13, textAlign: "center", padding: "12px 0", margin: 0 }}>Nada coincide con el filtro.</p>}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {grupos.filter(g => g.filas.length).map(g => (
                  <div key={g.clave}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.06em" }}>{g.icono} {g.titulo} · {g.filas.length}</span>
                      {g.filas.length > 1 && <button onClick={() => quitarExclusiones(g.filas.map(e => e.id), `¿Quitar ${g.filas.length} exclusiones de "${g.titulo}"?`)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 11, fontWeight: 600 }}>Quitar todas</button>}
                    </div>
                    {g.clave === "cp" ? (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                        {g.filas.map(e => (
                          <span key={e.id} title={e.detalle || ""} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 6px 5px 10px", borderRadius: 999, background: e.invalida ? "rgba(239,68,68,0.08)" : "rgba(168,85,247,0.1)", border: `1px solid ${e.invalida ? "rgba(239,68,68,0.3)" : "rgba(168,85,247,0.25)"}`, fontSize: 12, fontWeight: 600, color: "#1E293B" }}>
                            {e.titulo}{e.detalle && <span style={{ color: "#64748B", fontWeight: 500, fontSize: 11 }}>{String(e.detalle).split(" · ")[0]}</span>}
                            <button onClick={() => quitarExclusiones([e.id])} aria-label="Quitar" style={{ background: "rgba(15,23,42,0.054)", border: "none", color: "#64748B", cursor: "pointer", fontSize: 10, width: 18, height: 18, borderRadius: 999, lineHeight: "18px", padding: 0 }}>✕</button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
                        {g.filas.map(e => (
                          <div key={e.id} style={{ ...fila, borderColor: e.invalida ? "rgba(239,68,68,0.3)" : "rgba(15,23,42,0.08)" }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</div>
                              {e.detalle && <div style={{ fontSize: 11, color: e.invalida ? "#DC2626" : "#64748B", marginTop: 2 }}>{e.invalida ? "⚠️ " : ""}{e.detalle}</div>}
                            </div>
                            <button onClick={() => quitarExclusiones([e.id])} style={{ background: "none", border: "1px solid rgba(15,23,42,0.13)", color: "#64748B", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>Quitar</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      }

      case "cuenta":
        return (
          <div>
            <h2 style={{ ...S.title, marginBottom: 4 }}>Mi cuenta</h2>
            <p style={{ ...S.desc, marginBottom: 12 }}>Gestiona los datos de tu empresa</p>
            {msgCuenta && <div style={{ background: msgCuenta.startsWith("✅") ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${msgCuenta.startsWith("✅") ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`, borderRadius: 8, padding: "6px 12px", marginBottom: 10, fontSize: 12 }}>{msgCuenta}</div>}
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 10 }}>
              {/* Logo */}
              <div style={{ ...S.cuentaCard, gridColumn: isMobile ? undefined : "1 / -1" }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Logo de empresa</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 10 }}>Se muestra en el panel lateral. Máx. 2MB, formato imagen.</p>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" style={{ width: 56, height: 56, borderRadius: 12, objectFit: "cover", border: "2px solid rgba(15,23,42,0.13)" }} />
                  ) : (
                    <div style={{ width: 56, height: 56, borderRadius: 12, background: "linear-gradient(135deg,#2563eb,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 24 }}>{inicial}</div>
                  )}
                  <div style={{ display: "flex", gap: 8 }}>
                    <label style={{ ...S.addButton, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, opacity: subiendoLogo ? 0.5 : 1 }}>
                      📷 {logoUrl ? "Cambiar" : "Subir logo"}
                      <input type="file" accept="image/*" onChange={subirLogo} style={{ display: "none" }} disabled={subiendoLogo} />
                    </label>
                    {logoUrl && (
                      <button onClick={eliminarLogo} disabled={subiendoLogo} style={{ background: "rgba(239,68,68,0.1)", color: "#DC2626", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12, fontWeight: 600, opacity: subiendoLogo ? 0.5 : 1 }}>Eliminar</button>
                    )}
                  </div>
                </div>
              </div>
              {/* Dirección de recogida y entrega de material */}
              <div style={S.cuentaCard}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>📦 Dirección de recogida y entrega</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 8 }}>Donde las agencias recogen tus pedidos y entregan las devoluciones. Desde aquí se calculan los portes.</p>
                <input style={S.formInput} value={recDireccion} onChange={e => setRecDireccion(e.target.value)} placeholder="Calle y número (ej: Avda. Libertad, 15)" />
                <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 6, marginTop: 6 }}>
                  <input style={{ ...S.formInput, borderColor: recCPError ? "rgba(239,68,68,0.5)" : recCP.length === 5 && recProvincia ? "rgba(22,163,74,0.4)" : "rgba(15,23,42,0.13)" }} value={recCP} onChange={e => cambiarCP(e.target.value, "recogida")} placeholder="C. postal" inputMode="numeric" maxLength={5} />
                  <input style={S.formInput} value={recCiudad} onChange={e => setRecCiudad(e.target.value)} placeholder="Población (automática con el CP)" />
                </div>
                <input style={{ ...S.formInput, marginTop: 6, color: "#64748B" }} value={recProvincia} readOnly placeholder="Provincia (automática con el CP)" />
                {recCPError && <p style={{ color: "#DC2626", fontSize: 11, margin: "4px 0 0" }}>{recCPError}</p>}
                <button style={{ ...S.addButton, marginTop: 6, width: "100%", opacity: guardandoDireccion === "recogida" ? 0.5 : 1 }} disabled={!!guardandoDireccion || !!recCPError} onClick={() => guardarDireccion("recogida")}>{guardandoDireccion === "recogida" ? "Guardando…" : "Guardar"}</button>
              </div>
              {/* Dirección de facturación */}
              <div style={S.cuentaCard}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>🧾 Dirección de facturación</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 8 }}>Es la que aparece en los albaranes de tus pedidos.</p>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#334155", cursor: "pointer", marginBottom: 6 }}>
                  <input type="checkbox" checked={factIgual} onChange={e => {
                    const igual = e.target.checked;
                    setFactIgual(igual); setFactCPError("");
                    // Al desmarcar, se parte de la dirección de recogida para no escribir todo de cero
                    if (!igual && !factDireccion && !factCP) { setFactDireccion(recDireccion); setFactCP(recCP); setFactCiudad(recCiudad); setFactProvincia(recProvincia); }
                  }} />
                  Igual que la dirección de recogida
                </label>
                {factIgual ? (
                  <div style={{ background: "rgba(15,23,42,0.03)", border: "1px dashed rgba(15,23,42,0.13)", borderRadius: 10, padding: "10px 14px", fontSize: 12, color: "#64748B" }}>
                    {recDireccion ? <>{recDireccion}<br />{[recCP, recCiudad].filter(Boolean).join(" ")}{recProvincia ? ` (${recProvincia})` : ""}</> : "Completa primero la dirección de recogida"}
                  </div>
                ) : (
                  <>
                    <input style={S.formInput} value={factDireccion} onChange={e => setFactDireccion(e.target.value)} placeholder="Calle y número de facturación" />
                    <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 6, marginTop: 6 }}>
                      <input style={{ ...S.formInput, borderColor: factCPError ? "rgba(239,68,68,0.5)" : factCP.length === 5 && factProvincia ? "rgba(22,163,74,0.4)" : "rgba(15,23,42,0.13)" }} value={factCP} onChange={e => cambiarCP(e.target.value, "facturacion")} placeholder="C. postal" inputMode="numeric" maxLength={5} />
                      <input style={S.formInput} value={factCiudad} onChange={e => setFactCiudad(e.target.value)} placeholder="Población (automática con el CP)" />
                    </div>
                    <input style={{ ...S.formInput, marginTop: 6, color: "#64748B" }} value={factProvincia} readOnly placeholder="Provincia (automática con el CP)" />
                    {factCPError && <p style={{ color: "#DC2626", fontSize: 11, margin: "4px 0 0" }}>{factCPError}</p>}
                  </>
                )}
                <button style={{ ...S.addButton, marginTop: 6, width: "100%", opacity: guardandoDireccion === "facturacion" ? 0.5 : 1 }} disabled={!!guardandoDireccion || (!factIgual && !!factCPError)} onClick={() => guardarDireccion("facturacion")}>{guardandoDireccion === "facturacion" ? "Guardando…" : "Guardar"}</button>
              </div>
              {/* Alias */}
              <div style={S.cuentaCard}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Alias (nombre visible)</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 6 }}>Se muestra EN MAYÚSCULAS en tus publicaciones</p>
                <input style={S.formInput} value={editAlias} onChange={e => setEditAlias(e.target.value)} placeholder={nombreEmpresa} />
                <button style={{ ...S.addButton, marginTop: 6, width: "100%" }} onClick={() => guardarCuenta("alias")}>Guardar</button>
              </div>
              {/* IBAN */}
              <div style={S.cuentaCard}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>IBAN</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 6 }}>Cuenta para recibir pagos</p>
                <input style={S.formInput} value={editIban} onChange={e => setEditIban(e.target.value)} placeholder="ES00 0000 0000 0000 0000 0000" />
                <button style={{ ...S.addButton, marginTop: 6, width: "100%" }} onClick={() => guardarCuenta("iban")}>Guardar</button>
              </div>
              {/* Email */}
              <div style={S.cuentaCard}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Email</div>
                <p style={{ color: "#64748b", fontSize: 11, marginBottom: 6 }}>Se enviará verificación al nuevo email</p>
                <input style={S.formInput} value={editEmail} onChange={e => setEditEmail(e.target.value)} type="email" />
                <button style={{ ...S.addButton, marginTop: 6, width: "100%" }} onClick={() => guardarCuenta("email")}>Guardar</button>
              </div>
              {/* Password */}
              <div style={{ ...S.cuentaCard, gridColumn: isMobile ? undefined : "1 / -1" }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Cambiar contraseña</div>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr 1fr", gap: 8 }}>
                  <input style={S.formInput} type="password" placeholder="Nueva contraseña" value={passNueva} onChange={e => setPassNueva(e.target.value)} />
                  <input style={S.formInput} type="password" placeholder="Confirmar contraseña" value={passConfirm} onChange={e => setPassConfirm(e.target.value)} />
                  <button style={S.addButton} onClick={() => guardarCuenta("password")}>Cambiar</button>
                </div>
              </div>
            </div>
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(15,23,42,0.08)" }}>
              <button onClick={cerrarSesion} style={{ background: "rgba(239,68,68,0.1)", color: "#DC2626", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Cerrar sesión</button>
            </div>
          </div>
        );

      default:
        return null;
    }
  }

  /* ── LAYOUT ── */
  if (isMobile) {
    return (
      <div style={{ minHeight: "100vh", background: "#EEF2F7", color: "#0F172A" }}>
        {/* Header mobile */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderBottom: "1px solid rgba(15,23,42,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "linear-gradient(135deg,#2563eb,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14 }}>{inicial}</div>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{displayName}</span>
          </div>
        </div>
        {/* Tabs mobile */}
        <div style={{ display: "flex", overflowX: "auto", gap: 2, padding: "6px 10px", borderBottom: "1px solid rgba(15,23,42,0.08)" }}>
          {SECCIONES.map(s => (
            <button key={s.id} onClick={() => setSeccionActiva(s.id)} style={{
              background: seccionActiva === s.id ? "#2563EB" : "#FFFFFF",
              color: seccionActiva === s.id ? "#FFFFFF" : "#1E293B",
              border: seccionActiva === s.id ? "1px solid #2563EB" : "1px solid #C2CCDA", borderRadius: 999, padding: "7px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0,
            }}>
              {s.icon} {s.label}
            </button>
          ))}
        </div>
        {/* Contenido */}
        <div style={{ padding: "14px" }}>
          {renderContenido()}
        </div>
      </div>
    );
  }

  /* Desktop */
  return (
    <div style={{ display: "flex", height: "calc(100dvh - 72px)", background: "#E8EDF4", color: "#0F172A", overflow: "hidden" }}>
      {/* Sidebar */}
      <aside style={S.sidebar}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 6px 14px", marginBottom: 10, borderBottom: "1px solid #1C2740" }}>
          {logoUrl ? (
            <img src={logoUrl} alt={displayName} style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
          ) : (
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#2563eb,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 16, flexShrink: 0 }}>{inicial}</div>
          )}
          <div style={{ overflow: "hidden" }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: "#FFFFFF", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{displayName}</div>
            <div style={{ fontSize: 12, color: "#8B98B0" }}>Proveedor</div>
          </div>
        </div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {SECCIONES.map(s => (
            <button key={s.id} onClick={() => setSeccionActiva(s.id)} style={{
              display: "flex", alignItems: "center", gap: 12,
              background: seccionActiva === s.id ? "#172447" : "transparent",
              color: seccionActiva === s.id ? "#FFFFFF" : "#A9B4C8",
              boxShadow: seccionActiva === s.id ? "inset 3px 0 0 #3B82F6" : "none",
              border: "none", borderRadius: 8, padding: "11px 12px", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left", width: "100%",
              transition: "background 0.15s",
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d={ICONOS_SECCION[s.id]} /></svg>
              <span style={{ flex: 1 }}>{s.label}</span>
              {s.id === "pedidos" && pedidosPendientes > 0 && <span style={{ background: "#F59E0B", color: "#0B1222", fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "1px 7px" }}>{pedidosPendientes}</span>}
            </button>
          ))}
        </nav>
        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          <button onClick={cerrarSesion} style={{ width: "100%", background: "rgba(239,68,68,0.12)", color: "#F87171", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, padding: "10px 12px", cursor: "pointer", fontSize: 14, fontWeight: 700 }}>Cerrar sesión</button>
        </div>
      </aside>
      {/* Contenido */}
      <main style={S.content}>
        {renderContenido()}
      </main>
    </div>
  );
}

/* ═══════════════════════════════════════════
   ESTILOS COMPACTOS — todo en viewport
   ═══════════════════════════════════════════ */
// ── Utilidades de presentación (solo aspecto) ──
function euros(n: number | string | undefined) {
  return (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
const ESTADO_UI: Record<string, { label: string; bg: string; fg: string; bd: string }> = {
  pendiente: { label: "Pendiente", bg: "#FEF3C7", fg: "#92400E", bd: "#FDE68A" },
  preparando: { label: "Preparando", bg: "#EDE9FE", fg: "#5B21B6", bd: "#DDD6FE" },
  recogido: { label: "Recogido", bg: "#E0E7FF", fg: "#3730A3", bd: "#C7D2FE" },
  enviado: { label: "Enviado", bg: "#DBEAFE", fg: "#1E40AF", bd: "#BFDBFE" },
  en_transito: { label: "En tránsito", bg: "#E0F2FE", fg: "#075985", bd: "#BAE6FD" },
  entregado: { label: "Entregado", bg: "#DCFCE7", fg: "#166534", bd: "#BBF7D0" },
  anulado: { label: "Anulado", bg: "#FEE2E2", fg: "#991B1B", bd: "#FECACA" },
};
function EstadoPedido({ estado }: { estado: string }) {
  const e = ESTADO_UI[estado] || { label: estado, bg: "#F1F5F9", fg: "#334155", bd: "#E2E8F0" };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 999, background: e.bg, color: e.fg, border: `1px solid ${e.bd}`, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", justifySelf: "start" }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: e.fg }} />{e.label}
    </span>
  );
}
function StockPieza({ stock }: { stock: number | string }) {
  const n = Number(stock) || 0;
  const pocas = n > 0 && n < 5;
  const c = n === 0 ? { bg: "#F1F5F9", fg: "#64748B", bd: "#E2E8F0", dot: "#94A3B8" } : pocas ? { bg: "#FEF3C7", fg: "#92400E", bd: "#FDE68A", dot: "#D97706" } : { bg: "#DCFCE7", fg: "#166534", bd: "#BBF7D0", dot: "#16A34A" };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 999, background: c.bg, color: c.fg, border: `1px solid ${c.bd}`, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: c.dot }} />{n === 0 ? "Agotado" : `${n} uds${pocas ? " · últimas" : ""}`}
    </span>
  );
}
const ICONOS_SECCION: Record<string, string> = {
  dashboard: "M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 9h8V3h-8z",
  almacen: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  publicar: "M12 5v14M5 12h14",
  pedidos: "M3 4h2l2.5 11h10L20 8H6.5M9 20h.01M17 20h.01",
  devoluciones: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
  importar: "M12 3v12M7 10l5 5 5-5M4 21h16",
  horarios: "M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z",
  exclusiones: "M5.6 5.6l12.8 12.8M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z",
  cuenta: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
};

const S: Record<string, React.CSSProperties> = {
  sidebar: { width: 230, background: "#0B1222", color: "#FFFFFF", borderRight: "1px solid #1C2740", padding: "16px 12px", display: "flex", flexDirection: "column", flexShrink: 0, overflowY: "auto" },
  content: { flex: 1, padding: "24px 28px", overflowY: "auto", background: "#E8EDF4" },
  badge: { display: "inline-block", background: "#DBEAFE", color: "#1E40AF", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 8 },
  title: { fontSize: 24, fontWeight: 900, marginBottom: 4, lineHeight: 1.2, color: "#0B1222", letterSpacing: "-0.02em" },
  desc: { color: "#55627A", fontSize: 14, marginBottom: 18 },
  kpiGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 22 },
  kpiCard: { background: "#FFFFFF", border: "1px solid #C9D3E0", borderRadius: 14, padding: "16px 20px", boxShadow: "0 1px 3px rgba(11,18,34,0.07)" },
  kpiLabel: { fontSize: 13, fontWeight: 700, marginBottom: 6 },
  kpiNumber: { fontSize: 26, fontWeight: 900, color: "#0B1222", fontVariantNumeric: "tabular-nums" },
  quickGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 },
  quickCard: { background: "#FFFFFF", border: "1px solid #C9D3E0", borderRadius: 12, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 1px 2px rgba(11,18,34,0.05)", transition: "border-color 0.15s" },
  quickIcon: { fontSize: 20 },
  quickTitle: { fontSize: 14, fontWeight: 700, color: "#0B1222" },
  addButton: { background: "#2563EB", color: "#FFFFFF", border: "1px solid #2563EB", borderRadius: 8, padding: "9px 16px", cursor: "pointer", fontSize: 14, fontWeight: 700 },
  importButton: { background: "#FFFFFF", color: "#0B1222", border: "1px solid #C2CCDA", borderRadius: 8, padding: "9px 16px", cursor: "pointer", fontSize: 14, fontWeight: 700 },
  tableContainer: { borderRadius: 14, border: "1px solid #C2CCDA", overflow: "hidden", background: "#FFFFFF", boxShadow: "0 1px 3px rgba(11,18,34,0.08)" },
  thStyle: { padding: "11px 14px", textAlign: "left" as const, fontSize: 12, fontWeight: 800, color: "#334155", background: "#DCE3ED", borderBottom: "1px solid #C2CCDA" },
  tdStyle: { padding: "11px 14px", fontSize: 14, color: "#1E293B", verticalAlign: "middle" as const },
  searchInput: { background: "#FFFFFF", border: "1px solid #C2CCDA", borderRadius: 8, padding: "10px 14px", color: "#0F172A", fontSize: 14, outline: "none", flex: 1, maxWidth: 420 },
  tabActive: { background: "#2563EB", color: "#FFFFFF", border: "1px solid #2563EB", borderRadius: 999, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" },
  tabInactive: { background: "#FFFFFF", color: "#1E293B", border: "1px solid #C2CCDA", borderRadius: 999, padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  formCard: { background: "#FFFFFF", border: "1px solid #C9D3E0", borderRadius: 14, padding: 24, maxWidth: 750, boxShadow: "0 1px 3px rgba(11,18,34,0.07)" },
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 },
  formLabel: { display: "block", fontSize: 13, fontWeight: 700, color: "#334155", marginBottom: 5 },
  formInput: { width: "100%", background: "#FFFFFF", border: "1px solid #C2CCDA", borderRadius: 8, padding: "10px 14px", color: "#0F172A", fontSize: 14, outline: "none", boxSizing: "border-box" as const },
  publishButton: { width: "100%", background: "#2563EB", color: "white", border: "none", borderRadius: 10, padding: "12px 24px", fontSize: 15, fontWeight: 800, cursor: "pointer" },
  cuentaCard: { background: "#FFFFFF", border: "1px solid #C9D3E0", borderRadius: 14, padding: 18, boxShadow: "0 1px 2px rgba(11,18,34,0.05)" },
};
