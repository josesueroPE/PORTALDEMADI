-- Portal de proveedor ("Mi equipo"): el proveedor entra con su usuario, ve los
-- minutos de cada locador de su equipo y genera UN recibo consolidado.
-- Primer caso: Jacob Condori, que ademas esta en su propio equipo (sus minutos
-- personales van dentro del consolidado, no en un recibo aparte).

-- 1) El proveedor puede ver los nombres de los locadores de su equipo
--    (antes solo veia sus minutos, sin poder saber de quien eran).
drop policy if exists interpretes_proveedor on interpretes;
create policy interpretes_proveedor on interpretes for select using (
  proveedor_id in (select id from proveedores where user_id = auth.uid())
);

-- 2) Nunca dos recibos consolidados con el mismo numero para el mismo proveedor,
--    ni dos consolidados del mismo periodo.
create unique index if not exists recibos_proveedor_numero_unico
  on recibos (proveedor_id, numero)
  where tipo = 'proveedor';
create unique index if not exists recibos_proveedor_periodo_unico
  on recibos (proveedor_id, periodo)
  where tipo = 'proveedor';

-- 3) Reservar el siguiente numero de recibo del proveedor de forma atomica
--    (igual que reservar_mi_numero_recibo para los interpretes).
create or replace function reservar_numero_recibo_proveedor()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_numero integer;
begin
  update proveedores p
  set ultimo_recibo = greatest(
        p.ultimo_recibo,
        coalesce((select max(numero) from recibos r
                  where r.proveedor_id = p.id and r.tipo = 'proveedor'), 0)
      ) + 1
  where p.user_id = auth.uid()
  returning p.ultimo_recibo into v_numero;

  if v_numero is null then
    raise exception 'No se encontró tu file de proveedor';
  end if;
  return v_numero;
end;
$$;

grant execute on function reservar_numero_recibo_proveedor() to authenticated;
