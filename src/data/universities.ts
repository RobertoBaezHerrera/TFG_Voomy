export interface Campus {
  id: string;
  name: string;
}

export interface University {
  id: string;
  name: string;
  campuses: Campus[];
}

export const universities: University[] = [
  {
    id: "uam",
    name: "Universidad Aut\u00f3noma de Madrid",
    campuses: [
      { id: "uam_cantoblanco", name: "Cantoblanco" },
      { id: "uam_medicina", name: "Medicina (La Paz)" },
    ],
  },
  {
    id: "uc3m",
    name: "Universidad Carlos III de Madrid",
    campuses: [
      { id: "uc3m_getafe", name: "Getafe" },
      { id: "uc3m_leganes", name: "Legan\u00e9s" },
      { id: "uc3m_colmenarejo", name: "Colmenarejo" },
      { id: "uc3m_puertadetoledo", name: "Madrid-Puerta de Toledo" },
    ],
  },
  {
    id: "ucm",
    name: "Universidad Complutense de Madrid",
    campuses: [
      { id: "ucm_moncloa", name: "Moncloa" },
      { id: "ucm_somosaguas", name: "Somosaguas" },
      { id: "ucm_centro", name: "Madrid-Centro" },
    ],
  },
  {
    id: "upm",
    name: "Universidad Polit\u00e9cnica de Madrid",
    campuses: [
      { id: "upm_moncloa", name: "Moncloa (Ciudad Universitaria)" },
      { id: "upm_montegancedo", name: "Montegancedo" },
      { id: "upm_campussur", name: "Campus Sur (Vallecas)" },
      { id: "upm_madridciudad", name: "Madrid Ciudad" },
    ],
  },
  {
    id: "urjc",
    name: "Universidad Rey Juan Carlos",
    campuses: [
      { id: "urjc_mostoles", name: "M\u00f3stoles" },
      { id: "urjc_alcorcon", name: "Alcorc\u00f3n" },
      { id: "urjc_fuenlabrada", name: "Fuenlabrada" },
      { id: "urjc_madrid", name: "Madrid (Vic\u00e1lvaro / Quintana)" },
      { id: "urjc_aranjuez", name: "Aranjuez" },
    ],
  },
  {
    id: "ull",
    name: "Universidad de La Laguna",
    campuses: [
      { id: "ull_central", name: "Central" },
      { id: "ull_anchieta", name: "Anchieta" },
      { id: "ull_guajara", name: "Guajara" },
      { id: "ull_ofra", name: "Ofra" },
      { id: "ull_santacruz", name: "Santa Cruz" },
      { id: "ull_campussur", name: "Campus del Sur" },
    ],
  },
  {
    id: "ulpgc",
    name: "Universidad de Las Palmas de Gran Canaria",
    campuses: [
      { id: "ulpgc_tafira", name: "Tafira" },
      { id: "ulpgc_obelisco", name: "Obelisco" },
      {
        id: "ulpgc_sancristobal",
        name: "San Crist\u00f3bal (Ciencias de la Salud)",
      },
      {
        id: "ulpgc_montanacardones",
        name: "Monta\u00f1a Cardones (Arucas)",
      },
      { id: "ulpgc_sanroque", name: "San Roque" },
      { id: "ulpgc_lanzarote", name: "Lanzarote" },
      { id: "ulpgc_fuerteventura", name: "Fuerteventura" },
    ],
  },
];
