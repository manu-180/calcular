insert into public.ca_ingreso_fuentes (slug, nombre, detalle, modelo, estado, falta, producto_re, socio, orden) values
  ('afiliado-mercadopago', 'Mercado Pago', 'Comisión por cuentas abiertas desde plazo fijo y aguinaldo', 'unica', 'espera_alta', 'Que Manuel cargue su link de Invitá y ganá de Mercado Pago', '^afiliado-mercadopago$', 'mercadopago', 82),
  ('afiliado-cocos', 'Cocos', 'Comisión por cuentas abiertas desde plazo fijo y aguinaldo', 'unica', 'espera_alta', 'Que Manuel cargue su link de referidos de Cocos', '^afiliado-cocos$', 'cocos', 84)
on conflict (slug) do nothing;
