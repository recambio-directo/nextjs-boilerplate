"use client";

import { Suspense } from "react";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Oferta = {
  id: number;
  referencia: string;
  descripcion: string;
  nombre?: string;
  proveedor_nombre: string;
  proveedor?: string;
  proveedor_id: string;
  provincia: string;
  poblacion?: string;
  precio: number;
  stock: number;
  marca?: string;
  tipo?: string;
  foto_url?: string;
  impuesto?: number;
  marca_iam?: string;
  descripcion_iam?: string;
  imagenes_tecdoc?: string[];
  imagenes?: string[];
};

type PestañaKey = "OEM" | "IAM" | "CATV";

// ── Utilidades de presentación (no cambian datos ni flujos) ──
const PROVINCIAS_CP: Record<string, string[]> = {
  "01": ["ALAVA", "ARABA"], "02": ["ALBACETE"], "03": ["ALICANTE", "ALACANT"], "04": ["ALMERIA"], "05": ["AVILA"], "06": ["BADAJOZ"],
  "07": ["BALEARES", "ILLES BALEARS", "ISLAS BALEARES"], "08": ["BARCELONA"], "09": ["BURGOS"], "10": ["CACERES"], "11": ["CADIZ"],
  "12": ["CASTELLON", "CASTELLO"], "13": ["CIUDAD REAL"], "14": ["CORDOBA"], "15": ["A CORUNA", "LA CORUNA", "CORUNA"], "16": ["CUENCA"],
  "17": ["GIRONA", "GERONA"], "18": ["GRANADA"], "19": ["GUADALAJARA"], "20": ["GUIPUZCOA", "GIPUZKOA"], "21": ["HUELVA"], "22": ["HUESCA"],
  "23": ["JAEN"], "24": ["LEON"], "25": ["LLEIDA", "LERIDA"], "26": ["LA RIOJA", "RIOJA"], "27": ["LUGO"], "28": ["MADRID"], "29": ["MALAGA"],
  "30": ["MURCIA"], "31": ["NAVARRA", "NAFARROA"], "32": ["OURENSE", "ORENSE"], "33": ["ASTURIAS"], "34": ["PALENCIA"], "35": ["LAS PALMAS"],
  "36": ["PONTEVEDRA"], "37": ["SALAMANCA"], "38": ["SANTA CRUZ DE TENERIFE", "TENERIFE"], "39": ["CANTABRIA"], "40": ["SEGOVIA"],
  "41": ["SEVILLA"], "42": ["SORIA"], "43": ["TARRAGONA"], "44": ["TERUEL"], "45": ["TOLEDO"], "46": ["VALENCIA"], "47": ["VALLADOLID"],
  "48": ["VIZCAYA", "BIZKAIA"], "49": ["ZAMORA"], "50": ["ZARAGOZA"], "51": ["CEUTA"], "52": ["MELILLA"],
};
function normalizarTexto(t?: string | null) {
  return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
}
function esMismaProvincia(provinciaOferta: string | undefined, cpTaller: string | null) {
  if (!cpTaller) return false;
  const nombres = PROVINCIAS_CP[String(cpTaller).trim().padStart(5, "0").slice(0, 2)];
  if (!nombres) return false;
  const p = normalizarTexto(provinciaOferta);
  return !!p && nombres.some((n) => p === n || p.endsWith(", " + n) || p.startsWith(n + ","));
}
// "FILTRO DE ACEITE CITROEN" → "Filtro de aceite citroen" (solo para mostrar)
function aFrase(t: string) {
  const s = (t || "").trim();
  if (!s || s === "-") return s;
  const tieneMinusculas = /[a-zà-ÿ]/.test(s);
  if (tieneMinusculas) return s;
  const l = s.toLocaleLowerCase("es-ES");
  return l.charAt(0).toLocaleUpperCase("es-ES") + l.slice(1);
}
function euros(n: number | string | undefined) {
  return (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
function marcaDe(o: { marca_iam?: string; marca?: string }) {
  return (o.marca_iam || o.marca || "").trim().toUpperCase();
}

function BuscarPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") || "";
  const exactMode = searchParams.get("exact") === "1";
  const qSinEspacios = q.replace(/\s+/g, "");
  const [stockOEM, setStockOEM] = useState<Oferta[]>([]);
  const [stockIAM, setStockIAM] = useState<Oferta[]>([]);
  const [stockCATV, setStockCATV] = useState<Oferta[]>([]);
  const [loadingCruce, setLoadingCruce] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [cestaMensaje, setCestaMensaje] = useState<number | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  const [fotoVisor, setFotoVisor] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [contactoModal, setContactoModal] = useState<{ nombre: string; telefono: string; email: string } | null>(null);
  const [pestañaActiva, setPestañaActiva] = useState<PestañaKey>("IAM");
  const [imagenesExpandidas, setImagenesExpandidas] = useState<Set<number>>(new Set());
  const [cpTaller, setCpTaller] = useState<string | null>(null);
  const [filtroMarca, setFiltroMarca] = useState<string | null>(null);
  const [orden, setOrden] = useState<"precio" | "stock" | "provincia">("precio");

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    cargarStockOEMeIAM();
    setPestañaActiva("IAM");
    setImagenesExpandidas(new Set());
    setFiltroMarca(null);
  }, [q, searchParams.get("t")]);

  useEffect(() => { setFiltroMarca(null); }, [pestañaActiva]);

  useEffect(() => {
    if (!loadingCruce && stockIAM.length === 0 && stockOEM.length > 0) {
      setPestañaActiva("OEM");
    }
  }, [loadingCruce, stockIAM, stockOEM]);

  useEffect(() => {
    function cerrar(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-menu]")) setMenuAbierto(null);
    }
    document.addEventListener("click", cerrar);
    return () => document.removeEventListener("click", cerrar);
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setFotoVisor(null); setMenuAbierto(null); }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  async function cargarStockOEMeIAM() {
    if (!qSinEspacios) { setStockOEM([]); setStockIAM([]); setStockCATV([]); setLoadingCruce(false); return; }
    setLoadingCruce(true);
    try {
      const { data: { user: userBuscar } } = await supabase.auth.getUser();
      const { data: perfilBuscar } = userBuscar ? await supabase.from("usuarios").select("codigo_postal, email").eq("id", userBuscar.id).single() : { data: null };
      setCpTaller(perfilBuscar?.codigo_postal ? String(perfilBuscar.codigo_postal) : null);
      const cpParam = perfilBuscar?.codigo_postal ? `&cp=${encodeURIComponent(perfilBuscar.codigo_postal)}` : "";
      const emailParam = perfilBuscar?.email ? `&email=${encodeURIComponent(perfilBuscar.email)}` : "";
      const exactParam = exactMode ? "&exact=1" : "";
      const res = await fetch(`/api/buscar-pieza?referencia=${encodeURIComponent(qSinEspacios)}${cpParam}${emailParam}${exactParam}`);
      if (!res.ok) {
        setStockOEM([]); setStockIAM([]); setStockCATV([]);
        setLoadingCruce(false);
        return;
      }
      const data = await res.json();
      const resultadoOEM: Oferta[] = data?.stock_oem?.proveedores || [];
      const resultadoIAMRaw: Oferta[] = data?.stock_iam?.proveedores || [];
      const resultadoCATVRaw: Oferta[] = data?.stock_catv?.proveedores || [];

      // Las exclusiones del proveedor (provincia, CP, taller, CIF) ya las aplica /api/buscar-pieza en el servidor

      const resultadoIAM = resultadoIAMRaw;

      setStockOEM(resultadoOEM);
      setStockIAM(resultadoIAM);
      setStockCATV(resultadoCATVRaw);
    } catch (err) {
      console.error("Error de red llamando a /api/buscar-pieza:", err);
      setStockOEM([]); setStockIAM([]); setStockCATV([]);
    } finally {
      setLoadingCruce(false);
    }
  }

  async function pedirOferta(oferta: Oferta) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { alert("Inicia sesion para anadir a la cesta"); return; }
    if (oferta.proveedor_id === user.id) { alert("No puedes anadir tus propias piezas"); return; }
    const descripcion = oferta.descripcion || oferta.nombre || oferta.referencia;
    const { error } = await supabase.from("cesta").insert({
      user_id: user.id,
      referencia: oferta.referencia,
      descripcion,
      precio: oferta.precio,
      impuesto: oferta.impuesto || 0,
      cantidad: 1,
      stock: oferta.stock || 99,
      proveedor_id: oferta.proveedor_id,
      proveedor_nombre: oferta.proveedor_nombre,
    });
    if (error) { alert("Error al anadir a la cesta"); return; }
    setCestaMensaje(oferta.id);
    setTimeout(() => setCestaMensaje(null), 2000);
  }

  async function abrirChatConProveedor(ofertaId: number) {
    setMenuAbierto(null);
    setAbriendo(true);
    const todasLasOfertas = [...stockOEM, ...stockIAM, ...stockCATV];
    const oferta = todasLasOfertas.find(o => o.id === ofertaId);
    if (!oferta?.proveedor_id) { setAbriendo(false); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setAbriendo(false); return; }
    const { data: conv1 } = await supabase.from("conversaciones").select("id").eq("user1_id", user.id).eq("user2_id", oferta.proveedor_id).maybeSingle();
    const { data: conv2 } = await supabase.from("conversaciones").select("id").eq("user1_id", oferta.proveedor_id).eq("user2_id", user.id).maybeSingle();
    const convExistente = conv1 || conv2;
    if (convExistente) { setAbriendo(false); router.push(`/chat?conv=${convExistente.id}`); return; }
    const { data: nuevaConv, error } = await supabase.from("conversaciones").insert({
      user1_id: user.id, user2_id: oferta.proveedor_id,
      referencia: oferta.referencia, ultimo_mensaje: "", updated_at: new Date().toISOString(),
    }).select("id").single();
    setAbriendo(false);
    if (!error && nuevaConv) router.push(`/chat?conv=${nuevaConv.id}`);
  }

  async function verTelefono(ofertaId: number) {
    setMenuAbierto(null);
    const todasLasOfertas = [...stockOEM, ...stockIAM, ...stockCATV];
    const oferta = todasLasOfertas.find(o => o.id === ofertaId);
    if (!oferta?.proveedor_id) return;
    const { data } = await supabase.from("usuarios").select("telefono, nombre_empresa, email").eq("id", oferta.proveedor_id).single();
    if (data) setContactoModal({ nombre: data.nombre_empresa || "-", telefono: data.telefono || "No disponible", email: data.email || "-" });
  }

  function toggleMenu(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (menuAbierto === id) { setMenuAbierto(null); return; }
    setMenuPos({ top: rect.bottom + 8, left: Math.min(rect.right - 210, window.innerWidth - 220) });
    setTimeout(() => setMenuAbierto(id), 0);
  }

  function getTipoBadge(tipo?: string) {
    const t = (tipo || "").toUpperCase();
    if (t === "OEM")       return { bg: "rgba(37,99,235,0.2)",   color: "#2563EB" };
    if (t === "IAM")       return { bg: "rgba(139,92,246,0.2)",  color: "#7C3AED" };
    if (t === "CATV")      return { bg: "rgba(217,119,6,0.2)",   color: "#B45309" };
    if (t === "UNIVERSAL") return { bg: "rgba(22,163,74,0.2)",   color: "#16A34A" };
    return                        { bg: "rgba(37,99,235,0.2)",   color: "#2563EB" };
  }

  function getFirstImage(oferta: Oferta): string | null {
    if (oferta.imagenes && oferta.imagenes.length > 0) return oferta.imagenes[0];
    if (oferta.imagenes_tecdoc && oferta.imagenes_tecdoc.length > 0) return oferta.imagenes_tecdoc[0];
    if (oferta.foto_url) return oferta.foto_url;
    return null;
  }

  function getAllImages(oferta: Oferta): string[] {
    if (oferta.imagenes && oferta.imagenes.length > 0) return oferta.imagenes;
    if (oferta.imagenes_tecdoc && oferta.imagenes_tecdoc.length > 0) return oferta.imagenes_tecdoc;
    return [];
  }

  function renderOfertaMobile(oferta: Oferta) {
    const descripcion = oferta.descripcion || oferta.descripcion_iam || oferta.nombre || "-";
    const proveedor = (oferta.proveedor_nombre || oferta.proveedor || "-").toUpperCase();
    const enCesta = cestaMensaje === oferta.id;
    const tipoUp = (oferta.tipo || "").toUpperCase();
    const badge = getTipoBadge(oferta.tipo);
    const todasImagenes = getAllImages(oferta);
    const tieneImagenes = todasImagenes.length > 0;
    const expandida = imagenesExpandidas.has(oferta.id);
    const primeraImg = getFirstImage(oferta);
    return (
      <div key={oferta.id} style={{ background: "#FFFFFF", borderRadius: 12, padding: 12, border: "1px solid rgba(15,23,42,0.091)" }}>
        <div style={{ display: "flex", gap: 10, marginBottom: 6 }}>
          {primeraImg && (
            <img src={primeraImg} alt={oferta.referencia} onClick={() => setFotoVisor(primeraImg)} style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 10, background: "rgba(15,23,42,0.054)", border: "1px solid rgba(15,23,42,0.13)", cursor: "zoom-in", padding: 3, flexShrink: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <p style={{ fontWeight: 900, fontSize: 15, marginBottom: 3 }}>{oferta.referencia}</p>
                <span style={{ background: badge.bg, color: badge.color, padding: "2px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>{tipoUp || "OEM"}</span>
                {oferta.marca_iam && <span style={{ marginLeft: 6, color: "#64748B", fontSize: 11, fontWeight: 700 }}>{oferta.marca_iam}</span>}
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ fontSize: 18, fontWeight: 900, color: "#15803D", lineHeight: 1 }}>{Number(oferta.precio).toFixed(2)}€</p>
                {Number(oferta.impuesto) > 0 && (
                  <p style={{ fontSize: 10, color: "#B45309", fontWeight: 700 }}>+{Number(oferta.impuesto).toFixed(2)}€</p>
                )}
              </div>
            </div>
          </div>
        </div>
        <p style={{ fontSize: 12, color: "#334155", marginBottom: 6 }}>{descripcion}{oferta.marca ? ` · ${oferta.marca}` : ""}</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10, fontSize: 11 }}>
          <span style={{ color: "#64748B" }}>🏭 {proveedor}</span>
          {(oferta.poblacion || oferta.provincia) && <span style={{ color: "#64748B" }}>📍 {[oferta.poblacion, oferta.provincia].filter(Boolean).join(", ").toUpperCase()}</span>}
          <span style={{ background: "rgba(22,163,74,0.15)", color: "#16A34A", padding: "1px 6px", borderRadius: 999, fontWeight: 700 }}>{oferta.stock} uds</span>
        </div>
        {tieneImagenes && todasImagenes.length > 1 && (
          <button onClick={() => toggleImagenes(oferta.id)} style={{ background: "none", border: "none", color: expandida ? "#DC2626" : "#2563EB", cursor: "pointer", fontWeight: 700, fontSize: 12, padding: "4px 0", textDecoration: "underline", marginBottom: 6 }}>
            {expandida ? "Ocultar imágenes" : `📷 Ver ${todasImagenes.length} fotos`}
          </button>
        )}
        {expandida && tieneImagenes && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            {todasImagenes.map((url, i) => (
              <img key={i} src={url} alt={`${oferta.referencia} imagen ${i + 1}`} onClick={() => setFotoVisor(url)} style={{ width: 80, height: 80, objectFit: "contain", borderRadius: 8, background: "rgba(15,23,42,0.054)", border: "1px solid rgba(15,23,42,0.13)", cursor: "zoom-in", padding: 3 }} />
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => pedirOferta(oferta)} style={{ flex: 1, border: "none", color: "white", padding: "10px", borderRadius: 10, fontWeight: 800, cursor: "pointer", fontSize: 13, background: enCesta ? "linear-gradient(135deg,#16a34a,#15803d)" : "linear-gradient(135deg,#2563eb,#1d4ed8)" }}>{enCesta ? "✓ Añadido" : "🛒 Pedir"}</button>
          <button data-menu="true" onClick={(e) => toggleMenu(e, oferta.id)} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid rgba(15,23,42,0.13)", background: menuAbierto === oferta.id ? "rgba(37,99,235,0.3)" : "rgba(15,23,42,0.045)", color: "#0F172A", fontSize: 18, cursor: "pointer", flexShrink: 0 }}>⋮</button>
        </div>
      </div>
    );
  }

  function toggleImagenes(id: number) {
    setImagenesExpandidas(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function renderOfertaDesktopRow(oferta: Oferta, idx: number = 0, marcas?: { barato?: number; stock?: number }) {
    const descripcion = aFrase(oferta.descripcion || oferta.descripcion_iam || oferta.nombre || "-");
    const proveedor = oferta.proveedor_nombre || oferta.proveedor || "-";
    const enCesta = cestaMensaje === oferta.id;
    const tipoUp = (oferta.tipo || "").toUpperCase();
    const badge = getTipoBadge(oferta.tipo);
    const marca = marcaDe(oferta);
    const todasImagenes = getAllImages(oferta);
    const tieneImagenes = todasImagenes.length > 0;
    const expandida = imagenesExpandidas.has(oferta.id);
    const primeraImg = getFirstImage(oferta);
    const enMiProvincia = esMismaProvincia(oferta.provincia, cpTaller);
    const stock = Number(oferta.stock) || 0;
    const pocas = stock > 0 && stock < 5;
    const lugar = [oferta.poblacion, oferta.provincia].filter(Boolean).join(", ");
    const etiquetas: { t: string; bg: string; fg: string }[] = [];
    if (marcas?.barato === oferta.id) etiquetas.push({ t: "💶 Más barato", bg: "#DCFCE7", fg: "#166534" });
    if (enMiProvincia) etiquetas.push({ t: "📍 Tu provincia", bg: "#DBEAFE", fg: "#1E40AF" });
    if (marcas?.stock === oferta.id) etiquetas.push({ t: "📦 Más stock", bg: "#FEF3C7", fg: "#92400E" });
    return (
      <div key={oferta.id}>
        <div style={{ display: "grid", gridTemplateColumns: "64px minmax(0,2.3fr) minmax(0,1.6fr) 150px 120px 150px", gap: 18, padding: "14px 18px", alignItems: "center", borderTop: "1px solid #E3E8F0", background: idx % 2 ? "#F8FAFC" : "#FFFFFF" }}>
          <div>
            {primeraImg ? (
              <img src={primeraImg} alt={oferta.referencia} onClick={() => setFotoVisor(primeraImg)} style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 10, background: "#FFFFFF", border: "1px solid #D8E0EB", cursor: "zoom-in", padding: 3, display: "block" }} />
            ) : (
              <div style={{ width: 64, height: 64, borderRadius: 10, background: "#F1F4F9", border: "1px solid #D8E0EB", display: "flex", alignItems: "center", justifyContent: "center", color: "#94A3B8", fontSize: 22 }}>📷</div>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontWeight: 900, fontSize: 17, color: "#0B1222", letterSpacing: "-0.01em" }}>{oferta.referencia}</span>
              {marca && <span style={{ background: badge.bg, color: badge.color, padding: "2px 8px", borderRadius: 6, fontSize: 12, fontWeight: 800 }}>{marca}</span>}
              {!marca && <span style={{ background: badge.bg, color: badge.color, padding: "2px 8px", borderRadius: 6, fontSize: 12, fontWeight: 800 }}>{tipoUp || "OEM"}</span>}
            </div>
            <div style={{ fontSize: 14, color: "#334155", marginTop: 3 }}>{descripcion}</div>
            {(etiquetas.length > 0 || (tieneImagenes && todasImagenes.length > 1)) && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 7, alignItems: "center" }}>
                {etiquetas.map((e) => <span key={e.t} style={{ background: e.bg, color: e.fg, padding: "3px 8px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>{e.t}</span>)}
                {tieneImagenes && todasImagenes.length > 1 && (
                  <button onClick={() => toggleImagenes(oferta.id)} style={{ background: "none", border: "none", color: expandida ? "#DC2626" : "#2563EB", cursor: "pointer", fontWeight: 700, fontSize: 12, padding: "2px 0", textDecoration: "underline" }}>
                    {expandida ? "Ocultar fotos" : `Ver ${todasImagenes.length} fotos`}
                  </button>
                )}
              </div>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#0B1222" }}>{proveedor}</div>
            {lugar && <div style={{ fontSize: 13, marginTop: 3, color: enMiProvincia ? "#1D4ED8" : "#55627A", fontWeight: enMiProvincia ? 700 : 500 }}>📍 {lugar}</div>}
          </div>
          <div>
            <span title={pocas ? "Quedan pocas unidades" : "Unidades disponibles"} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 999, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", background: stock === 0 ? "#F1F5F9" : pocas ? "#FEF3C7" : "#DCFCE7", color: stock === 0 ? "#64748B" : pocas ? "#92400E" : "#166534", border: `1px solid ${stock === 0 ? "#E2E8F0" : pocas ? "#FDE68A" : "#BBF7D0"}` }}>
              <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: stock === 0 ? "#94A3B8" : pocas ? "#D97706" : "#16A34A" }} />
              {stock === 0 ? "Consultar" : `${stock} uds${pocas ? " · últimas" : ""}`}
            </span>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: "#0B1222", letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{euros(oferta.precio)}</div>
            {Number(oferta.impuesto) > 0
              ? <div style={{ fontSize: 12, color: "#B45309", fontWeight: 700 }}>+{euros(oferta.impuesto)} imp.</div>
              : <div style={{ fontSize: 12, color: "#64748B" }}>sin IVA</div>}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
            <button onClick={() => pedirOferta(oferta)} style={{ height: 44, padding: "0 18px", border: "none", color: "white", borderRadius: 10, fontWeight: 800, cursor: "pointer", fontSize: 14, background: enCesta ? "#16A34A" : "#2563EB", whiteSpace: "nowrap" }}>
              {enCesta ? "✓ Añadido" : "Pedir"}
            </button>
            <button data-menu="true" aria-label="Más opciones" onClick={(e) => toggleMenu(e, oferta.id)} style={{ width: 40, height: 44, borderRadius: 10, border: "1px solid #C9D3E0", background: menuAbierto === oferta.id ? "rgba(37,99,235,0.15)" : "#FFFFFF", color: "#0F172A", fontSize: 16, cursor: "pointer" }}>⋮</button>
          </div>
        </div>
        {expandida && tieneImagenes && (
          <div style={{ padding: "12px 18px", background: "#F1F4F9", borderTop: "1px solid #E3E8F0", display: "flex", gap: 12, flexWrap: "wrap" }}>
            {todasImagenes.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`${oferta.referencia} imagen ${i + 1}`}
                onClick={() => setFotoVisor(url)}
                style={{ width: 120, height: 120, objectFit: "contain", borderRadius: 8, background: "#FFFFFF", border: "1px solid #D8E0EB", cursor: "zoom-in", padding: 4 }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  function renderTabs() {
    const tabs: { key: PestañaKey; titulo: string; icono: string; lista: Oferta[]; colorActivo: string }[] = [
      { key: "OEM", titulo: "Stock OEM", icono: "🔧", lista: stockOEM, colorActivo: "linear-gradient(135deg,#2563eb,#1d4ed8)" },
      { key: "IAM", titulo: "Stock IAM", icono: "⚙️", lista: stockIAM, colorActivo: "linear-gradient(135deg,#7c3aed,#6d28d9)" },
      { key: "CATV", titulo: "Desguace CATV", icono: "♻️", lista: stockCATV, colorActivo: "linear-gradient(135deg,#d97706,#b45309)" },
    ];
    const tabActiva = tabs.find((t) => t.key === pestañaActiva)!;
    const lista = tabActiva.lista;

    // ── MÓVIL: exactamente como estaba ──
    if (isMobile) {
      return (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "nowrap" }}>
            {tabs.map((tab) => {
              const activa = pestañaActiva === tab.key;
              return (
                <button key={tab.key} onClick={() => setPestañaActiva(tab.key)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "14px 10px", borderRadius: 12, border: activa ? "none" : "1px solid #C2CCDA", background: activa ? tab.colorActivo : "#DCE3ED", color: activa ? "white" : "#1E293B", fontWeight: 900, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  <span>{tab.icono}</span>
                  <span>{tab.titulo}</span>
                  <span style={{ opacity: 0.85, fontSize: 11 }}>{loadingCruce ? "(...)" : `(${tab.lista.length})`}</span>
                </button>
              );
            })}
          </div>
          {loadingCruce
            ? <div style={{ padding: "30px", textAlign: "center", color: "#64748B", background: "#FFFFFF", borderRadius: 14 }}>Buscando...</div>
            : lista.length === 0
              ? <div style={{ padding: "20px", textAlign: "center", color: "#64748b", background: "#FFFFFF", borderRadius: 14, fontSize: 13 }}>Sin proveedores disponibles</div>
              : <div style={{ display: "grid", gap: 8 }}>{lista.map(renderOfertaMobile)}</div>}
        </div>
      );
    }

    // ── ESCRITORIO ──
    const proveedoresDistintos = new Set(lista.map((o) => o.proveedor_id || o.proveedor_nombre)).size;
    const conPrecio = lista.filter((o) => Number(o.precio) > 0);
    const masBarato = conPrecio.length ? conPrecio.reduce((a, b) => (Number(b.precio) < Number(a.precio) ? b : a)) : undefined;
    const masStock = lista.length ? lista.reduce((a, b) => ((Number(b.stock) || 0) > (Number(a.stock) || 0) ? b : a)) : undefined;
    const enProvincia = conPrecio.filter((o) => esMismaProvincia(o.provincia, cpTaller));
    const masBaratoProvincia = enProvincia.length ? enProvincia.reduce((a, b) => (Number(b.precio) < Number(a.precio) ? b : a)) : undefined;

    const conteoMarcas = new Map<string, number>();
    lista.forEach((o) => { const m = marcaDe(o); if (m) conteoMarcas.set(m, (conteoMarcas.get(m) || 0) + 1); });
    const marcasOrdenadas = [...conteoMarcas.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    const visibles = lista
      .filter((o) => !filtroMarca || marcaDe(o) === filtroMarca)
      .slice()
      .sort((a, b) => {
        if (orden === "stock") return (Number(b.stock) || 0) - (Number(a.stock) || 0);
        if (orden === "provincia") {
          const pa = esMismaProvincia(a.provincia, cpTaller) ? 0 : 1, pb = esMismaProvincia(b.provincia, cpTaller) ? 0 : 1;
          if (pa !== pb) return pa - pb;
        }
        return Number(a.precio) - Number(b.precio);
      });

    const tarjeta = (titulo: string, color: string, botonBg: string, o?: Oferta) => o && (
      <div style={{ background: "#FFFFFF", border: "1px solid #C9D3E0", borderTop: `4px solid ${color}`, borderRadius: 14, boxShadow: "0 1px 3px rgba(11,18,34,0.07)", padding: "14px 18px", display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color }}>{titulo}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: "#0B1222", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.referencia}{marcaDe(o) ? <span style={{ fontSize: 13, color: "#55627A", fontWeight: 700 }}> · {marcaDe(o)}</span> : null}</span>
          <span style={{ fontSize: 22, fontWeight: 900, color: "#0B1222", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{euros(o.precio)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, color: "#475569", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.proveedor_nombre || o.proveedor} · {o.poblacion || o.provincia} · {Number(o.stock) || 0} uds</span>
          <button onClick={() => pedirOferta(o)} style={{ height: 38, padding: "0 16px", border: "none", borderRadius: 8, background: cestaMensaje === o.id ? "#16A34A" : botonBg, color: "white", fontWeight: 800, fontSize: 14, cursor: "pointer", flexShrink: 0 }}>{cestaMensaje === o.id ? "✓ Añadido" : "Pedir"}</button>
        </div>
      </div>
    );

    return (
      <div style={{ marginBottom: 20 }}>
        {/* Título + pestañas */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 16, marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, color: "#55627A" }}>Resultados para</div>
            <h1 style={{ margin: "2px 0 0", fontSize: 26, fontWeight: 900, color: "#0B1222", letterSpacing: "-0.02em", lineHeight: 1.15 }}>
              {(q || "BUSCAR").toUpperCase()}
              {!loadingCruce && lista.length > 0 && <span style={{ fontSize: 15, fontWeight: 600, color: "#55627A" }}> · {lista.length} {lista.length === 1 ? "oferta" : "ofertas"} de {proveedoresDistintos} {proveedoresDistintos === 1 ? "proveedor" : "proveedores"} · precios sin IVA</span>}
            </h1>
          </div>
          <div role="tablist" style={{ display: "flex", gap: 4, padding: 4, background: "#D5DDE8", borderRadius: 12 }}>
            {tabs.map((tab) => {
              const activa = pestañaActiva === tab.key;
              return (
                <button key={tab.key} role="tab" aria-selected={activa} onClick={() => setPestañaActiva(tab.key)} style={{ height: 42, padding: "0 16px", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 14, fontWeight: activa ? 800 : 700, background: activa ? tab.colorActivo : "transparent", color: activa ? "white" : "#1E293B", whiteSpace: "nowrap", boxShadow: activa ? "0 1px 3px rgba(11,18,34,0.25)" : "none" }}>
                  {tab.icono} {tab.titulo} · {loadingCruce ? "…" : tab.lista.length}
                </button>
              );
            })}
          </div>
        </div>

        {loadingCruce && <div style={{ padding: "30px", textAlign: "center", color: "#64748B", background: "#FFFFFF", borderRadius: 14, border: "1px solid #C9D3E0" }}>Buscando...</div>}
        {!loadingCruce && lista.length === 0 && <div style={{ padding: "20px", textAlign: "center", color: "#64748b", background: "#FFFFFF", borderRadius: 14, fontSize: 13, border: "1px solid #C9D3E0" }}>Sin proveedores disponibles</div>}

        {!loadingCruce && lista.length > 1 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14, marginBottom: 16 }}>
            {tarjeta("💶 El más barato", "#15803D", "#16A34A", masBarato)}
            {masBaratoProvincia
              ? tarjeta("📍 El más barato en tu provincia", "#1D4ED8", "#2563EB", masBaratoProvincia)
              : <div style={{ background: "#F1F4F9", border: "1px dashed #C9D3E0", borderRadius: 14, padding: "14px 18px", display: "flex", alignItems: "center", color: "#55627A", fontSize: 13 }}>📍 No hay ofertas de proveedores de tu provincia para esta referencia.</div>}
            {tarjeta("📦 El que más stock tiene", "#B45309", "#D97706", masStock)}
          </div>
        )}

        {!loadingCruce && lista.length > 0 && (
          <div style={{ width: "100%", borderRadius: 14, overflow: "hidden", border: "1px solid #C2CCDA", background: "#FFFFFF", boxShadow: "0 1px 3px rgba(11,18,34,0.08)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "12px 18px", background: "#DCE3ED", borderBottom: "1px solid #C2CCDA" }}>
              {marcasOrdenadas.length > 1 && <>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#1E293B", marginRight: 2 }}>Marca:</span>
                {[[null, lista.length] as [string | null, number], ...marcasOrdenadas].map(([m, n]) => {
                  const activa = filtroMarca === m;
                  return (
                    <button key={m || "todas"} onClick={() => setFiltroMarca(m)} style={{ height: 34, padding: "0 12px", borderRadius: 999, border: `1px solid ${activa ? "#2563EB" : "#C2CCDA"}`, background: activa ? "#EFF6FF" : "#FFFFFF", color: activa ? "#1D4ED8" : "#1E293B", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                      {m || "Todas"} · {n}
                    </button>
                  );
                })}
              </>}
              <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "#1E293B" }}>
                Ordenar
                <select value={orden} onChange={(e) => setOrden(e.target.value as "precio" | "stock" | "provincia")} style={{ height: 34, border: "1px solid #C2CCDA", borderRadius: 8, padding: "0 8px", fontSize: 13, background: "#FFFFFF", color: "#0F172A" }}>
                  <option value="precio">Precio más bajo</option>
                  <option value="provincia">Mi provincia primero</option>
                  <option value="stock">Más stock</option>
                </select>
              </label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "64px minmax(0,2.3fr) minmax(0,1.6fr) 150px 120px 150px", gap: 18, padding: "10px 18px", background: "#F1F4F9", borderBottom: "1px solid #D8E0EB", fontWeight: 800, color: "#475569", fontSize: 12 }}>
              <span></span><span>Pieza</span><span>Proveedor</span><span>Stock</span><span style={{ textAlign: "right" }}>Precio</span><span></span>
            </div>
            {visibles.map((o, i) => renderOfertaDesktopRow(o, i, { barato: masBarato?.id, stock: lista.length > 1 ? masStock?.id : undefined }))}
          </div>
        )}
      </div>
    );
  }

  return (
    <main style={{ minHeight: isMobile ? "100vh" : "calc(100dvh - 90px)", background: isMobile ? "#EEF2F7" : "#E8EDF4", color: "#0F172A", padding: isMobile ? "16px 12px" : "20px 28px" }}>

      {contactoModal && (
        <div onClick={() => setContactoModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 999999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#FFFFFF", borderRadius: 24, padding: 28, width: "100%", maxWidth: 400, border: "1px solid rgba(15,23,42,0.13)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontWeight: 900, fontSize: 18, margin: 0 }}>Datos de contacto</h3>
              <button onClick={() => setContactoModal(null)} style={{ background: "rgba(15,23,42,0.054)", border: "none", color: "#64748B", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>
            <p style={{ fontWeight: 800, fontSize: 16, marginBottom: 16 }}>🏭 {contactoModal.nombre}</p>
            <a href={`tel:${contactoModal.telefono}`} style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.15)", borderRadius: 12, padding: "14px 16px", marginBottom: 10, textDecoration: "none" }}>
              <span style={{ fontSize: 20 }}>📞</span>
              <div>
                <p style={{ color: "#64748B", fontSize: 10, fontWeight: 700, margin: 0 }}>TELÉFONO</p>
                <p style={{ color: "#2563EB", fontWeight: 800, fontSize: 16, margin: 0 }}>{contactoModal.telefono}</p>
              </div>
            </a>
            <a href={`mailto:${contactoModal.email}`} style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.15)", borderRadius: 12, padding: "14px 16px", textDecoration: "none" }}>
              <span style={{ fontSize: 20 }}>✉️</span>
              <div>
                <p style={{ color: "#64748B", fontSize: 10, fontWeight: 700, margin: 0 }}>EMAIL</p>
                <p style={{ color: "#7C3AED", fontWeight: 800, fontSize: 14, margin: 0 }}>{contactoModal.email}</p>
              </div>
            </a>
            <button onClick={() => setContactoModal(null)} style={{ width: "100%", background: "rgba(15,23,42,0.045)", border: "1px solid rgba(15,23,42,0.13)", color: "#64748B", padding: "12px", borderRadius: 12, cursor: "pointer", fontWeight: 700, marginTop: 16 }}>Cerrar</button>
          </div>
        </div>
      )}

      {fotoVisor && (
        <div onClick={() => setFotoVisor(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 999999, display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out" }}>
          <div onClick={e => e.stopPropagation()} style={{ position: "relative", maxWidth: "90vw", maxHeight: "90vh" }}>
            <img src={fotoVisor} alt="Foto pieza" style={{ maxWidth: "90vw", maxHeight: "85vh", objectFit: "contain", borderRadius: 16 }} />
            <button onClick={() => setFotoVisor(null)} style={{ position: "absolute", top: -16, right: -16, width: 36, height: 36, borderRadius: "50%", background: "rgba(239,68,68,0.9)", border: "none", color: "white", fontSize: 18, fontWeight: 900, cursor: "pointer" }}>✕</button>
          </div>
        </div>
      )}

      {abriendo && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 99998, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#FFFFFF", borderRadius: 20, padding: "32px 48px", textAlign: "center", border: "1px solid rgba(15,23,42,0.13)" }}>
            <p style={{ fontSize: 32, marginBottom: 12 }}>💬</p>
            <p style={{ fontWeight: 700 }}>Abriendo chat...</p>
          </div>
        </div>
      )}

      <div style={{ maxWidth: 1700, margin: "0 auto" }}>
        {isMobile && <div style={{ marginBottom: 14 }}>
          <div style={{ display: "inline-block", padding: isMobile ? "6px 14px" : "4px 12px", borderRadius: 999, background: "rgba(37,99,235,0.15)", color: "#2563EB", fontWeight: 700, marginBottom: 8, fontSize: isMobile ? 11 : 11 }}>MARKETPLACE B2B</div>
          <h1 style={{ fontSize: isMobile ? "18px" : 34, fontWeight: 900, marginBottom: 4, lineHeight: 1 }}>{q || "BUSCAR"}</h1>
        </div>}

        {renderTabs()}

        {!loadingCruce && stockOEM.length === 0 && stockIAM.length === 0 && stockCATV.length === 0 && (
          <div style={{ padding: "60px", textAlign: "center", color: "#64748B", fontSize: 16 }}>
            No hay resultados para <strong style={{ color: "#0F172A" }}>"{q}"</strong>
          </div>
        )}
      </div>

      {menuAbierto !== null && (
        <div data-menu="true" style={{ position: "fixed", top: menuPos.top, left: menuPos.left, width: 210, background: "#FFFFFF", borderRadius: 14, overflow: "hidden", border: "1px solid rgba(15,23,42,0.16)", zIndex: 99999, boxShadow: "0 20px 50px rgba(15,23,42,0.15)" }}>
          <button data-menu="true" style={{ width: "100%", border: "none", background: "transparent", color: "#0F172A", padding: "14px 18px", textAlign: "left", cursor: "pointer", fontWeight: 700, borderBottom: "1px solid rgba(15,23,42,0.08)", fontSize: 14 }} onClick={() => abrirChatConProveedor(menuAbierto!)}>💬 Abrir chat</button>
          <button data-menu="true" style={{ width: "100%", border: "none", background: "transparent", color: "#0F172A", padding: "14px 18px", textAlign: "left", cursor: "pointer", fontWeight: 700, fontSize: 14 }} onClick={() => verTelefono(menuAbierto!)}>📞 Ver contacto</button>
        </div>
      )}
    </main>
  );
}

export default function BuscarPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#EEF2F7,#EEF2F7)", display: "flex", alignItems: "center", justifyContent: "center", color: "#0F172A" }}><p>Cargando...</p></div>}>
      <BuscarPageInner />
    </Suspense>
  );
}
