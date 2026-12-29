-- Datos locales de desarrollo: dos fundas sin activar.
-- Código de funda / código de activación:
--   4H9JD2 / K7M2QX
--   8F3K2Q / T4P7WN
insert into public.devices (code, activation_hash, model, skin) values
  ('4H9JD2', extensions.crypt('K7M2QX', extensions.gen_salt('bf')), 'iPhone Pro', 'Grafito'),
  ('8F3K2Q', extensions.crypt('T4P7WN', extensions.gen_salt('bf')), 'iPhone Pro', 'Hueso')
on conflict (code) do nothing;
