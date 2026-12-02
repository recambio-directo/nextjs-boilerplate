import { soloInternoOAdmin } from "@/app/lib/seguridad";
import { textoEsEntregado, type EstadoRD } from "@/app/lib/estadoEnvio";
// app/api/nacex/tracking/route.ts
// Consulta el estado de un envío NACEX usando getEstadoExpedicion3
// (origen + albarán + código postal destino). Documentación:
// https://pda.nacex.com/nacex_ws

export async function POST(request: Request) {
  { const sinAcceso = await soloInternoOAdmin(request); if (sinAcceso) return sinAcceso; }
  try {
    const { localizador, codigoPostalDestino } = await request.json();

    if (!localizador || !localizador.includes("/")) {
      return Response.json({ ok: false, error: "Falta localizador válido (formato agencia/albaran)" }, { status: 400 });
    }
    if (!codigoPostalDestino) {
      return Response.json({ ok: false, error: "Falta codigoPostalDestino" }, { status: 400 });
    }

    const [origen, albaran] = localizador.split("/");

    const baseUrl = "https://pda.nacex.com/nacex_ws/ws";
    const user = process.env.NACEX_USER || "";
    const pass = process.env.NACEX_PASS || "";

    const dataString = [
      `origen=${origen}`,
      `albaran=${albaran}`,
      `codigo_postal_destino=${codigoPostalDestino}`,
    ].join("|");

    const url = `${baseUrl}?method=getEstadoExpedicion3&user=${encodeURIComponent(user)}&pass=${encodeURIComponent(pass)}&data=${encodeURIComponent(dataString)}`;

    const response = await fetch(url, { method: "GET", cache: "no-store" });
    const rawText = await response.text();

    // Formato esperado:
    // 0: identificador único expedición
    // 1: fecha del estado (dd/mm/yyyy)
    // 2: hora del estado (hh:mm)
    // 3: observaciones del estado
    // 4: estado (OK, RECOGIDO, TRANSITO, REPARTO, INCIDENCIA)
    // 5: código del estado/incidencia
    // 6: código agencia origen
    // 7: número albarán
    // 8: horario concertado / última incidencia / fecha-hora objetivo entrega

    const partes = rawText.split("|");
    const estadoNacex = partes[4] || "";

    if (!estadoNacex) {
      console.error("NACEX getEstadoExpedicion3 sin estado reconocible:", rawText);
      return Response.json({
        ok: false,
        error: "NACEX no devolvió un estado reconocible",
        rawResponse: rawText,
      }, { status: 400 });
    }

    // Mapear estado NACEX -> estado interno RD (preparando / enviado / entregado)
    //   OK = entregado · RECOGIDO, TRANSITO, REPARTO, INCIDENCIA = en manos de NACEX · resto = pendiente de recogida
    //   ANULADA → null (no se toca el pedido)
    function mapearEstado(estado: string, observaciones: string): EstadoRD | null {
      const e = estado.toUpperCase().trim();
      if (e === "OK") return "entregado";
      if (e.includes("ANUL")) return null;
      if (["RECOGIDO", "TRANSITO", "REPARTO", "INCIDENCIA"].includes(e)) return "enviado";
      if (textoEsEntregado(observaciones)) return "entregado";
      return "preparando";
    }

    const estadoRD = mapearEstado(estadoNacex, partes[3] || "");
    if (!estadoRD) {
      return Response.json({ ok: false, error: `NACEX: expedición en estado ${estadoNacex}`, rawResponse: rawText });
    }

    return Response.json({
      ok: true,
      localizador,
      estadoNacex,
      estadoRD,
      texto: [estadoNacex, partes[3]].filter(Boolean).join(" — "),
      fechaEntrega: estadoRD === "entregado" ? (partes[1] || null) : null,
      observaciones: partes[3] || "",
      fecha: partes[1] || "",
      hora: partes[2] || "",
      infoAdicional: partes[8] || "", // horario concertado / incidencia / fecha-hora objetivo
      esIncidencia: estadoNacex.toUpperCase() === "INCIDENCIA",
      rawResponse: rawText,
    });

  } catch (error) {
    console.error("Error NACEX tracking:", error);
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
}