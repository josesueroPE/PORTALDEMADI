-- Alba Arostegui pasa a ser proveedora, con su equipo (ella incluida), igual que Jacob.
-- Correr DESPUES de seed_noviembre_2026.sql (ahí se crea Jason Arguello), una sola vez.

-- 1) Alba como proveedora, con el mismo usuario del portal si ya tiene uno.
--    Su numeracion de recibos sigue donde iba (sus recibos individuales).
--    Se paga a si misma por Payoneer (albaarostegui8@gmail.com), incluido lo de Jason.
insert into proveedores (user_id, nombre, email, cedula, direccion, pais, paga_a_si_mismo,
                         beneficiario_default_nombre, beneficiario_default_metodo, beneficiario_default_detalle,
                         ultimo_recibo)
select i.user_id, i.nombre, i.email, i.cedula, i.direccion, i.pais, true,
       i.nombre, 'Payoneer', coalesce(i.datos_pago, i.email),
       i.ultimo_recibo
from interpretes i
where i.nombre = 'Alba Lucia Arostegui Rizo';

-- 2) Su equipo: la misma Alba + Jason Arguello.
update interpretes
set proveedor_id = (select id from proveedores where nombre = 'Alba Lucia Arostegui Rizo')
where nombre in (
  'Alba Lucia Arostegui Rizo',
  'Jason Steven Arguello Blandon'
);

-- 3) Comprobar: deben salir 2 filas con el equipo de Alba.
select i.nombre, p.nombre as proveedor
from interpretes i
join proveedores p on p.id = i.proveedor_id
where p.nombre = 'Alba Lucia Arostegui Rizo'
order by i.nombre;
