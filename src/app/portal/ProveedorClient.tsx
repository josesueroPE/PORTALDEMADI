"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { generarReciboProveedor, logout } from "./actions";
import { PLAT_LABEL, periodoLabel, money, agruparLineas, redondear } from "@/lib/recibo-utils";
import type { MinutoEquipo } from "@/lib/proveedor-data";

type ReciboHist = { id: string; numero: number; periodo: string; total: number; fecha: string; consolidado: boolean };

export default function ProveedorClient({
  proveedor,
  periodo,
  alDia,
  equipo,
  minutos,
  historial,
}: {
  proveedor: { nombre: string; ultimo_recibo: number };
  periodo: string | null;
  alDia: boolean;
  equipo: { id: string; nombre: string }[];
  minutos: MinutoEquipo[];
  historial: ReciboHist[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const porLocador = equipo
    .map((i) => {
      const lineas = minutos.filter((m) => m.interprete_id === i.id);
      return {
        ...i,
        lineas,
        minutos: lineas.reduce((s, l) => s + l.minutos, 0),
        total: redondear(lineas.reduce((s, l) => s + l.minutos * l.tarifa, 0)),
      };
    })
    .filter((i) => i.lineas.length > 0)
    .sort((a, b) => b.total - a.total);

  const lineasRecibo = agruparLineas(minutos);
  const total = redondear(lineasRecibo.reduce((s, l) => s + l.subtotal, 0));
  const totalMinutos = minutos.reduce((s, l) => s + l.minutos, 0);

  function onGenerar() {
    if (!periodo) return;
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const id = await generarReciboProveedor(periodo);
        router.push(`/portal/recibo/${id}`);
      } catch (e) {
        setErrorMsg(e instanceof Error ? e.message : "Error al generar el recibo");
      }
    });
  }

  const historialBloque = (
    <>
      <h2 className="mt-8 mb-3 font-serif text-base font-bold text-ink">Historial de recibos</h2>
      <div className="flex flex-col gap-2">
        {historial.length === 0 && <p className="text-[13px] text-ink-faint">Todavía no tienes recibos.</p>}
        {historial.map((h) => (
          <a
            key={h.id}
            href={`/portal/recibo/${h.id}`}
            target="_blank"
            className="flex items-center justify-between rounded-lg border border-border bg-surface px-3.5 py-3 hover:bg-surface-2"
          >
            <div>
              <p className="text-[13px] font-semibold text-ink">
                Recibo N° {h.numero} · {periodoLabel(h.periodo)}
                <span className="ml-2 text-[11px] font-normal text-ink-faint">
                  {h.consolidado ? "consolidado" : "individual"}
                </span>
              </p>
              <p className="font-mono text-[11.5px] text-ink-faint">{h.fecha}</p>
            </div>
            <p className="font-mono text-[13.5px] font-bold text-ink">{money(h.total)}</p>
          </a>
        ))}
      </div>
    </>
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-7 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold font-serif text-sm font-bold text-ink">
              M
            </div>
            <div>
              <p className="font-serif text-sm font-bold text-ink">Portal del proveedor</p>
              <p className="text-[11.5px] text-ink-soft">{proveedor.nombre}</p>
            </div>
          </div>
          <form action={logout}>
            <button className="rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink">
              Cerrar sesión
            </button>
          </form>
        </div>

        <div className="px-7 py-6">
          {!periodo && !alDia && <p className="text-sm text-ink-soft">Todavía no hay minutos publicados para tu equipo.</p>}

          {!periodo && alDia && (
            <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-accent bg-accent-light px-4 py-3.5">
              <span className="text-base text-accent-text">✓</span>
              <p className="text-[13px] font-medium text-accent-text">
                Estás al día: ya generaste el recibo consolidado de todos los periodos publicados.
              </p>
            </div>
          )}

          {periodo && (
            <>
              <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-accent bg-accent-light px-4 py-3.5">
                <span className="text-base text-accent-text">✓</span>
                <p className="text-[13px] font-medium text-accent-text">
                  Los minutos de {periodoLabel(periodo)} de tu equipo ya están publicados. Revisa el detalle y genera tu
                  recibo consolidado cuando estés listo.
                </p>
              </div>

              <h2 className="font-serif text-lg font-bold text-ink">Mi equipo · {periodoLabel(periodo)}</h2>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  ["Locadores", String(porLocador.length)],
                  ["Minutos", totalMinutos.toLocaleString("en-US")],
                  ["Total", money(total)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-border bg-surface-2 px-3 py-2.5">
                    <p className="text-[11px] text-ink-soft">{k}</p>
                    <p className="font-mono text-[15px] font-bold text-ink">{v}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {porLocador.map((i) => (
                  <div key={i.id} className="overflow-hidden rounded-lg border border-border">
                    <div className="flex items-center justify-between bg-surface-2 px-4 py-2.5">
                      <p className="text-[13.5px] font-semibold text-ink">{i.nombre}</p>
                      <p className="font-mono text-[13.5px] font-bold text-ink">{money(i.total)}</p>
                    </div>
                    {i.lineas.map((l, k) => (
                      <div key={k} className="flex items-center justify-between px-4 py-1.5 text-[12.5px]">
                        <p className="text-ink-soft">{PLAT_LABEL[l.plataforma] ?? l.plataforma}</p>
                        <p className="font-mono text-ink-soft">
                          {l.minutos} min × ${l.tarifa.toFixed(2)} = {money(redondear(l.minutos * l.tarifa))}
                        </p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <h2 className="mt-8 font-serif text-base font-bold text-ink">Recibo consolidado</h2>
              <div className="mt-3 overflow-hidden rounded-lg border border-border">
                {lineasRecibo.map((l, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-border px-4 py-3 last:border-b-0">
                    <div>
                      <p className="text-[13.5px] font-semibold text-ink">{PLAT_LABEL[l.plataforma] ?? l.plataforma}</p>
                      <p className="font-mono text-xs text-ink-soft">
                        {l.minutos} min × ${l.tarifa.toFixed(2)}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-bold text-ink">{money(l.subtotal)}</p>
                  </div>
                ))}
                <div className="flex items-center justify-between bg-surface-2 px-4 py-3.5">
                  <p className="text-[15px] font-bold text-ink">Total</p>
                  <p className="font-mono text-[15px] font-bold text-ink">{money(total)}</p>
                </div>
              </div>

              {errorMsg && <p className="mt-3 text-[13px] text-danger">{errorMsg}</p>}
              <button
                onClick={onGenerar}
                disabled={pending}
                className="mt-4 w-full rounded-lg bg-accent py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
              >
                {pending ? "Generando…" : `Generar recibo consolidado N° ${proveedor.ultimo_recibo + 1}`}
              </button>
            </>
          )}

          {historialBloque}
        </div>
      </div>
    </main>
  );
}
