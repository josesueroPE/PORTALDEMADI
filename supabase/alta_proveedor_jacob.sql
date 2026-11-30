-- Jacob Condori pasa a ser proveedor, con su equipo (el mismo incluido).
-- Correr DESPUES de migrations/20261130000000_portal_proveedor.sql, una sola vez.

-- 1) Jacob como proveedor, con el mismo usuario con el que ya entra al portal.
--    Su numeracion de recibos sigue donde iba (sus recibos individuales de julio-septiembre).
--    Se paga a si mismo por Payoneer (sud.jacob@gmail.com).
insert into proveedores (user_id, nombre, email, cedula, direccion, pais, paga_a_si_mismo,
                         beneficiario_default_nombre, beneficiario_default_metodo, beneficiario_default_detalle,
                         ultimo_recibo)
select i.user_id, i.nombre, i.email, i.cedula, i.direccion, i.pais, true,
       i.nombre, 'Payoneer', coalesce(i.datos_pago, i.email),
       i.ultimo_recibo
from interpretes i
where i.nombre = 'Jacob Condori';

-- 2) Su equipo: el mismo Jacob + los 5 que cobran a su cuenta.
update interpretes
set proveedor_id = (select id from proveedores where nombre = 'Jacob Condori')
where nombre in (
  'Jacob Condori',
  'Belen Luz Mamani Mendoza',
  'Juan Lucas Martins Jorge da Silva',
  'Kena Amaya Martinez Toledo',
  'Mariana Nicole Maldonado Vargas',
  'Pablo Jared Guzman Garcia'
);

-- 3) Comprobar: deben salir 6 filas con el equipo de Jacob.
select i.nombre, p.nombre as proveedor
from interpretes i
join proveedores p on p.id = i.proveedor_id
where p.nombre = 'Jacob Condori'
order by i.nombre;
