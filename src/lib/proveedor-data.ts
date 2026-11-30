import type { SupabaseClient } from "@supabase/supabase-js";

export type MinutoEquipo = {
  interprete_id: string;
  periodo: string;
  plataforma: string;
  minutos: number;
  tarifa: number;
};

// Minutos de todo el equipo del proveedor, sin los que ya se cobraron con un
// recibo individual (ej. Jacob genero sus propios recibos de julio a septiembre,
// antes de ser proveedor: esos meses no deben volver a entrar al consolidado).
export async function cargarEquipo(supabase: SupabaseClient, proveedorId: string) {
  const { data: equipo } = await supabase
    .from("interpretes")
    .select("id, nombre")
    .eq("proveedor_id", proveedorId)
    .order("nombre", { ascending: true });

  const ids = (equipo ?? []).map((i) => i.id as string);
  if (ids.length === 0) return { equipo: [], minutos: [] as MinutoEquipo[] };

  const [{ data: minutos }, { data: individuales }] = await Promise.all([
    supabase
      .from("minutos_periodo")
      .select("interprete_id, periodo, plataforma, minutos, tarifa")
      .in("interprete_id", ids),
    supabase
      .from("recibos")
      .select("interprete_id, periodo")
      .eq("tipo", "interprete")
      .in("interprete_id", ids),
  ]);

  const yaCobrado = new Set((individuales ?? []).map((r) => `${r.interprete_id}|${r.periodo}`));

  return {
    equipo: (equipo ?? []) as { id: string; nombre: string }[],
    minutos: (minutos ?? [])
      .filter((m) => !yaCobrado.has(`${m.interprete_id}|${m.periodo}`))
      .map((m) => ({ ...m, tarifa: Number(m.tarifa) })) as MinutoEquipo[],
  };
}
