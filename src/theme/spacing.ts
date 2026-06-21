// 8px base grid. Existing xs..xxl preserved; named tokens follow docs/DESIGN.md.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 56,

  // Semantic aliases
  gutter: 12,       // gap dentro de filas densas (chips, metadata)
  screen: 20,       // margen horizontal de pantalla (mobile)
  screenWide: 40,   // margen en tablet / desktop
  section: 32,      // separación entre secciones lógicas
  cardPadding: 16,  // padding interno de card
} as const;
