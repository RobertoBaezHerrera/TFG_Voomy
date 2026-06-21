-- Required catalog seed for Voomy.
-- Email domain lists are prototype data and must be verified before production.

insert into public.universities (id, name, email_domains)
values
  ('uam', U&'Universidad Aut\00F3noma de Madrid', array['uam.es', 'estudiante.uam.es']),
  ('uc3m', 'Universidad Carlos III de Madrid', array['uc3m.es', 'alumnos.uc3m.es']),
  ('ucm', 'Universidad Complutense de Madrid', array['ucm.es']),
  ('upm', U&'Universidad Polit\00E9cnica de Madrid', array['upm.es', 'alumnos.upm.es']),
  ('urjc', 'Universidad Rey Juan Carlos', array['urjc.es', 'alumnos.urjc.es']),
  ('ull', 'Universidad de La Laguna', array['ull.es', 'ull.edu.es']),
  ('ulpgc', 'Universidad de Las Palmas de Gran Canaria', array['ulpgc.es'])
on conflict (id) do update
set
  name = excluded.name,
  email_domains = excluded.email_domains;

insert into public.campuses (id, university_id, name)
values
  ('uam_cantoblanco', 'uam', 'Cantoblanco'),
  ('uam_medicina', 'uam', 'Medicina (La Paz)'),
  ('uc3m_getafe', 'uc3m', 'Getafe'),
  ('uc3m_leganes', 'uc3m', U&'Legan\00E9s'),
  ('uc3m_colmenarejo', 'uc3m', 'Colmenarejo'),
  ('uc3m_puertadetoledo', 'uc3m', 'Madrid-Puerta de Toledo'),
  ('ucm_moncloa', 'ucm', 'Moncloa'),
  ('ucm_somosaguas', 'ucm', 'Somosaguas'),
  ('ucm_centro', 'ucm', 'Madrid-Centro'),
  ('upm_moncloa', 'upm', 'Moncloa (Ciudad Universitaria)'),
  ('upm_montegancedo', 'upm', 'Montegancedo'),
  ('upm_campussur', 'upm', 'Campus Sur (Vallecas)'),
  ('upm_madridciudad', 'upm', 'Madrid Ciudad'),
  ('urjc_mostoles', 'urjc', U&'M\00F3stoles'),
  ('urjc_alcorcon', 'urjc', U&'Alcorc\00F3n'),
  ('urjc_fuenlabrada', 'urjc', 'Fuenlabrada'),
  ('urjc_madrid', 'urjc', U&'Madrid (Vic\00E1lvaro / Quintana)'),
  ('urjc_aranjuez', 'urjc', 'Aranjuez'),
  ('ull_central', 'ull', 'Central'),
  ('ull_anchieta', 'ull', 'Anchieta'),
  ('ull_guajara', 'ull', 'Guajara'),
  ('ull_ofra', 'ull', 'Ofra'),
  ('ull_santacruz', 'ull', 'Santa Cruz'),
  ('ull_campussur', 'ull', 'Campus del Sur'),
  ('ulpgc_tafira', 'ulpgc', 'Tafira'),
  ('ulpgc_obelisco', 'ulpgc', 'Obelisco'),
  ('ulpgc_sancristobal', 'ulpgc', U&'San Crist\00F3bal (Ciencias de la Salud)'),
  ('ulpgc_montanacardones', 'ulpgc', U&'Monta\00F1a Cardones (Arucas)'),
  ('ulpgc_sanroque', 'ulpgc', 'San Roque'),
  ('ulpgc_lanzarote', 'ulpgc', 'Lanzarote'),
  ('ulpgc_fuerteventura', 'ulpgc', 'Fuerteventura')
on conflict (id) do update
set
  university_id = excluded.university_id,
  name = excluded.name;
