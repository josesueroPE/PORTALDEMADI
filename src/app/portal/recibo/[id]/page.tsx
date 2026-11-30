import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PLAT_LABEL, periodoLabel, money, numeroALetras, redondear } from "@/lib/recibo-utils";
import { cargarEquipo } from "@/lib/proveedor-data";
import PrintButton from "./PrintButton";

export default async function ReciboPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: recibo } = await supabase
    .from("recibos")
    .select("id, tipo, numero, periodo, fecha, total, interprete_id, proveedor_id")
    .eq("id", id)
    .maybeSingle();

  if (!recibo) notFound();

  const esConsolidado = recibo.tipo === "proveedor";

  // Quien emite: el interprete (recibo individual) o el proveedor (consolidado).
  const { data: interprete } = esConsolidado
    ? await supabase
        .from("proveedores")
        .select("nombre, pais, email, direccion, cedula")
        .eq("id", recibo.proveedor_id)
        .maybeSingle()
    : await supabase
        .from("interpretes")
        .select("nombre, pais, email, direccion, telefono, cedula, metodo_pago, datos_pago")
        .eq("id", recibo.interprete_id)
        .maybeSingle();

  const { data: lineas } = await supabase
    .from("recibo_lineas")
    .select("plataforma, minutos, tarifa, subtotal")
    .eq("recibo_id", recibo.id);

  if (!interprete || !lineas) notFound();

  const { data: beneficiarios } = esConsolidado
    ? await supabase.from("recibo_beneficiarios").select("nombre, metodo, detalle, monto").eq("recibo_id", recibo.id)
    : { data: [] };

  // Anexo del consolidado: cuanto le corresponde a cada locador del equipo.
  const anexo = esConsolidado
    ? await (async () => {
        const { equipo, minutos } = await cargarEquipo(supabase, recibo.proveedor_id);
        return equipo
          .map((i) => {
            const ls = minutos.filter((m) => m.interprete_id === i.id && m.periodo === recibo.periodo);
            return {
              nombre: i.nombre,
              minutos: ls.reduce((s, l) => s + l.minutos, 0),
              total: redondear(ls.reduce((s, l) => s + l.minutos * l.tarifa, 0)),
            };
          })
          .filter((i) => i.minutos > 0)
          .sort((a, b) => b.total - a.total);
      })()
    : [];

  const datos = interprete as {
    nombre: string;
    pais: string | null;
    email: string | null;
    direccion: string | null;
    cedula: string | null;
    telefono?: string | null;
    metodo_pago?: string | null;
    datos_pago?: string | null;
  };

  return (
    <main className="min-h-screen bg-bg px-4 py-10 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-2xl justify-end">
        <PrintButton />
      </div>

      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-white p-10 text-[#1a1a1a] shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="mb-8 flex items-center justify-between border-b border-gray-200 pb-6">
          <div>
            <p className="font-serif text-2xl font-bold">RECIBO POR SERVICIOS</p>
            <p className="mt-1 font-mono text-sm text-gray-500">N° {recibo.numero}</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold font-serif text-xl font-bold text-ink">
            M
          </div>
        </div>

        <div className="mb-6">
          <p className="text-sm text-gray-500">Emitido por</p>
          <p className="text-base font-semibold">{datos.nombre}</p>
          {datos.cedula && <p className="text-sm text-gray-600">Cédula: {datos.cedula}</p>}
          {datos.direccion && <p className="text-sm text-gray-600">{datos.direccion}</p>}
          <p className="text-sm text-gray-600">
            {[datos.pais, datos.telefono].filter(Boolean).join(" · ")}
          </p>
          {datos.email && <p className="text-sm text-gray-600">{datos.email}</p>}
        </div>

        <div className="mb-6 rounded-lg bg-gray-50 p-4 text-sm leading-relaxed">
          <p>
            He recibido de: <strong>MADI CONSULTING LS S.A.C.</strong> — RUC 20611577126
          </p>
          <p className="text-gray-600">
            Cal. German Schreiber Nro. 276 Int. 240 (Edificio Schreiber Business Center), San Isidro, Lima, Perú
          </p>
          <p className="mt-2">
            Por concepto de: Honorarios por servicios de interpretación o traducción, correspondientes al periodo de{" "}
            {periodoLabel(recibo.periodo)}, según contrato.
          </p>
        </div>

        <table className="mb-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-left text-xs uppercase tracking-wide text-gray-500">
              <th className="pb-2">Plataforma</th>
              <th className="pb-2 text-right">Minutos</th>
              <th className="pb-2 text-right">Precio unit.</th>
              <th className="pb-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((l, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="py-2">{PLAT_LABEL[l.plataforma] ?? l.plataforma}</td>
                <td className="py-2 text-right font-mono">{l.minutos}</td>
                <td className="py-2 text-right font-mono">${Number(l.tarifa).toFixed(2)}</td>
                <td className="py-2 text-right font-mono">{money(Number(l.subtotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end border-t border-gray-300 pt-3">
          <p className="font-mono text-lg font-bold">TOTAL: {money(Number(recibo.total))}</p>
        </div>
        <p className="mt-1 text-right text-sm italic text-gray-600">{numeroALetras(Number(recibo.total))}.</p>

        {datos.datos_pago && (
          <p className="mt-6 border-t border-dashed border-gray-300 pt-4 text-sm text-gray-700">
            <strong>Nota:</strong> Por favor sírvanse depositar el importe de mis honorarios a mi cuenta de{" "}
            {datos.metodo_pago}: <span className="font-mono">{datos.datos_pago}</span>
          </p>
        )}

        {esConsolidado && (beneficiarios ?? []).length > 0 && (
          <div className="mt-6 border-t border-dashed border-gray-300 pt-4 text-sm text-gray-700">
            <p>
              <strong>Nota:</strong> Por favor sírvanse depositar el importe de este recibo de la siguiente forma:
            </p>
            {(beneficiarios ?? []).map((b, i) => (
              <p key={i} className="mt-1">
                {b.nombre} · {b.metodo}
                {b.detalle && (
                  <>
                    : <span className="font-mono">{b.detalle}</span>
                  </>
                )}{" "}
                · <span className="font-mono">{money(Number(b.monto))}</span>
              </p>
            ))}
          </div>
        )}

        {esConsolidado && anexo.length > 0 && (
          <div className="mt-6 border-t border-gray-200 pt-4">
            <p className="mb-2 text-xs uppercase tracking-wide text-gray-500">Anexo · detalle por locador</p>
            <table className="w-full border-collapse text-sm">
              <tbody>
                {anexo.map((a, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-1.5">{a.nombre}</td>
                    <td className="py-1.5 text-right font-mono">{a.minutos} min</td>
                    <td className="py-1.5 text-right font-mono">{money(a.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-12 flex items-end justify-between text-sm text-gray-500">
          <p>{datos.pais ?? ""}, {recibo.fecha}</p>
          <div className="w-48 border-t border-gray-400 pt-1 text-center">Firma</div>
        </div>
      </div>
    </main>
  );
}
