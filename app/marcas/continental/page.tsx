import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recambios Continental — Comprar Online B2B",
  description: "Compra recambios Continental al mejor precio en nuestro marketplace B2B. Continental, gigante alemán especializado en distribución, correas y sensores. distribución Continental, correa Continental, ContiTech. Entrega en 24h.",
  alternates: { canonical: "https://www.recambio-directo.com/marcas/continental" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "name": "Recambios Continental",
  "description": "Continental: gigante alemán especializado en distribución, correas y sensores. Compra kits de distribución, correas, tensores y sensores en Recambio Directo.",
  "url": "https://www.recambio-directo.com/marcas/continental",
  "about": {
    "@type": "Brand",
    "name": "Continental"
  },
  "isPartOf": { "@id": "https://www.recambio-directo.com/#website" },
  "breadcrumb": {
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Inicio", "item": "https://www.recambio-directo.com" },
      { "@type": "ListItem", "position": 2, "name": "Marcas", "item": "https://www.recambio-directo.com/marcas" },
      { "@type": "ListItem", "position": 3, "name": "Continental" }
    ]
  }
};

const badge: React.CSSProperties = { display: "inline-block", background: "#DBEAFE", color: "#1D4ED8", padding: "8px 18px", borderRadius: 999, fontWeight: 700, marginBottom: 20, fontSize: 13, letterSpacing: "0.05em" };
const card: React.CSSProperties = { background: "#FFFFFF", borderRadius: 24, padding: 32, border: "1px solid #D5DCE7" };

export default function RecambiosContinentalPage() {
  return (
    <main style={ { minHeight: "100vh", background: "#F2F4F8", color: "#0B1222", padding: "60px 20px" } }>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div style={ { maxWidth: 900, margin: "0 auto" } }>

        <nav aria-label="Migas de pan" style={{ marginBottom: 32, fontSize: 13, color: "#64748b" }}>
          <a href="/" style={{ color: "#1D4ED8", textDecoration: "none" }}>Inicio</a>
          {" › "}
          <a href="/marcas" style={{ color: "#1D4ED8", textDecoration: "none" }}>Marcas</a>
          {" › "}
          <span style={{ color: "#55627A" }}>Continental</span>
        </nav>


        <div style={ { textAlign: "center", marginBottom: 48 } }>
          <div style={badge}>RECAMBIOS CONTINENTAL</div>
          <h1 style={ { fontSize: "clamp(36px, 5vw, 56px)", fontWeight: 900, marginBottom: 16, lineHeight: 1.1 } }>
            Recambios Continental al mejor precio
          </h1>
          <p style={ { color: "#55627A", fontSize: 18, maxWidth: 650, margin: "0 auto", lineHeight: 1.7 } }>
            Continental, gigante alemán especializado en distribución, correas y sensores. Compara precios entre proveedores verificados y recibe en 24 horas.
          </p>
        </div>

        <div style={card}>
          <h2 style={ { fontSize: 28, fontWeight: 900, marginBottom: 16 } }>¿Por qué elegir Continental?</h2>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8, marginBottom: 16 } }>
            Continental es gigante alemán especializado en distribución, correas y sensores, con origen en Alemania. Su especialidad son kits de distribución, correas, tensores y sensores.
          </p>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8, marginBottom: 16 } }>
            Continental fabrica las correas de distribución originales de la mayoría de motores europeos (VW, Audi, Seat, BMW, Fiat) bajo su marca ContiTech.
          </p>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8 } }>
            En Recambio Directo puedes encontrar kits de distribución, correas de accesorios, tensores, bombas de agua, sensores ABS y sensores de velocidad de Continental entre múltiples proveedores verificados, comparar precios en tiempo real y hacer el pedido en menos de un minuto.
          </p>
        </div>

        <div style={ { ...card, marginTop: 24 } }>
          <h2 style={ { fontSize: 24, fontWeight: 900, marginBottom: 16 } }>Ventajas de comprar Continental en Recambio Directo</h2>
          <ul style={ { listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 12 } }>
            {["Compara precios de Continental entre varios proveedores a la vez", "Piezas originales y equivalentes con garantía del proveedor", "Entrega en 24-48h en toda España peninsular", "Gestión de pedidos, albaranes y facturas desde un único panel", "Chat en tiempo real con el proveedor vinculado a cada pedido", "RD Pago: compra ahora, paga en 15 días"].map((item, i) => (
              <li key={i} style={ { display: "flex", gap: 10, alignItems: "flex-start" } }>
                <span style={ { color: "#16A34A", fontWeight: 900, fontSize: 18, flexShrink: 0 } }>✓</span>
                <span style={ { color: "#334155", fontSize: 15, lineHeight: 1.6 } }>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div style={ { ...card, marginTop: 24, textAlign: "center" } }>
          <h2 style={ { fontSize: 24, fontWeight: 900, marginBottom: 12 } }>Referencias Continental con stock</h2>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.7, marginBottom: 16 } }>Consulta cada referencia Continental disponible en nuestros proveedores y sus equivalencias OEM e IAM.</p>
          <a href="/referencia/continental" style={ { color: "#1D4ED8", textDecoration: "none", fontWeight: 800, fontSize: 16 } }>Ver todas las referencias Continental →</a>
        </div>

        <div style={ { textAlign: "center", marginTop: 48 } }>
          <h2 style={ { fontSize: 28, fontWeight: 900, marginBottom: 16 } }>Empieza a comprar Continental hoy</h2>
          <p style={ { color: "#55627A", marginBottom: 24, fontSize: 16 } }>Gratis para talleres, sin límites. Proveedores: 25 €/mes sin comisiones, primer mes gratis.</p>
          <a href="/registro" style={ { display: "inline-block", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "white", padding: "18px 48px", borderRadius: 14, fontWeight: 800, textDecoration: "none", fontSize: 17 } }>
            REGISTRARME GRATIS →
          </a>
        </div>

        <div style={ { textAlign: "center", marginTop: 48, color: "#64748b", fontSize: 13 } }>
          <a href="/" style={ { color: "#1D4ED8", textDecoration: "none" } }>← Volver a Recambio Directo</a>
        </div>
      </div>
    </main>
  );
}
