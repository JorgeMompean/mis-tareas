/**
 * Banco de iconos SVG bicolores (duotone) adaptados al color de cada categoría.
 * Usan `currentColor`: la capa base lleva fill-opacity="0.22" y los trazos stroke="currentColor".
 */

export const ICON_BANK = [
  {
    id: 'folder',
    label: 'General',
    svg: '<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" fill-opacity="0.22"/><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
  },
  {
    id: 'briefcase',
    label: 'Trabajo',
    svg: '<rect x="3" y="7" width="18" height="13" rx="2" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18" stroke-opacity="0.65"/>',
  },
  {
    id: 'home',
    label: 'Hogar',
    svg: '<path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M9.5 20.5v-6h5v6"/>',
  },
  {
    id: 'rocket',
    label: 'Proyectos',
    svg: '<path d="M12 2.5c3.5 2 5.5 5.8 5.5 10l-3 3h-5l-3-3c0-4.2 2-8 5.5-10z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><circle cx="12" cy="9.5" r="1.5"/><path d="M9.5 18l-1.5 3M14.5 18l1.5 3M12 18.5v3" stroke-opacity="0.7"/>',
  },
  {
    id: 'dumbbell',
    label: 'Deporte',
    svg: '<rect x="3" y="8" width="3" height="8" rx="1" fill="currentColor" fill-opacity="0.28" stroke="currentColor"/><rect x="18" y="8" width="3" height="8" rx="1" fill="currentColor" fill-opacity="0.28" stroke="currentColor"/><path d="M6 12h12"/><path d="M8 9.5v5M16 9.5v5"/>',
  },
  {
    id: 'heart',
    label: 'Salud',
    svg: '<path d="M12 20s-7.5-4.8-9-9.5C1.9 7 4.4 4 7.5 4c1.9 0 3.5 1 4.5 2.4C13 5 14.6 4 16.5 4 19.6 4 22.1 7 21 10.5 19.5 15.2 12 20 12 20z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M7 12h2.5l1.5-2.5 2 5 1.5-2.5H17" stroke-opacity="0.75"/>',
  },
  {
    id: 'code',
    label: 'Código',
    svg: '<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity="0.2" stroke="currentColor"/><path d="M8.5 9.5L6 12l2.5 2.5M15.5 9.5L18 12l-2.5 2.5M13 8.5l-2 7"/>',
  },
  {
    id: 'graduation',
    label: 'Estudios',
    svg: '<path d="M2 9.5L12 5l10 4.5-10 4.5L2 9.5z" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/><path d="M6 11.5v5c0 1.6 2.7 3 6 3s6-1.4 6-3v-5"/><path d="M20 10.5v5"/>',
  },
  {
    id: 'wallet',
    label: 'Finanzas',
    svg: '<rect x="3" y="6" width="18" height="13" rx="2" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M15 12h6v3h-6a1.5 1.5 0 0 1 0-3z"/><path d="M6 6V4.5A1.5 1.5 0 0 1 7.5 3H17"/>',
  },
  {
    id: 'cart',
    label: 'Compras',
    svg: '<path d="M6 7h15l-1.5 8.5H7.5L6 7z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M3 4h2.2l1 3"/><circle cx="9" cy="19" r="1.5"/><circle cx="17.5" cy="19" r="1.5"/>',
  },
  {
    id: 'calendar',
    label: 'Eventos',
    svg: '<rect x="3" y="5" width="18" height="16" rx="2" fill="currentColor" fill-opacity="0.2" stroke="currentColor"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/>',
  },
  {
    id: 'plane',
    label: 'Viajes',
    svg: '<path d="M21 15v-2l-7-4.5V4a2 2 0 0 0-4 0v4.5L3 13v2l7-2v4.5L8 19v1.5l4-1 4 1V19l-2-1.5V13l7 2z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/>',
  },
  {
    id: 'car',
    label: 'Transporte',
    svg: '<path d="M5 11l1.8-4.5A1.5 1.5 0 0 1 8.2 5.5h7.6a1.5 1.5 0 0 1 1.4 1L19 11v6.5h-1.5a1 1 0 0 1-1-1V16h-9v.5a1 1 0 0 1-1 1H5V11z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><circle cx="7.5" cy="13.5" r="1" fill="currentColor"/><circle cx="16.5" cy="13.5" r="1" fill="currentColor"/>',
  },
  {
    id: 'wrench',
    label: 'Mantenimiento',
    svg: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.4 5.4L4 17a1.8 1.8 0 0 0 2.6 2.6l5.3-5.3a4.5 4.5 0 0 0 5.4-5.4l-2.6 2.6-2.6-2.6 2.6-2.6z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/>',
  },
  {
    id: 'book',
    label: 'Lectura',
    svg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21V5.5z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5A2.5 2.5 0 0 1 20 21V5.5z"/>',
  },
  {
    id: 'users',
    label: 'Familia',
    svg: '<circle cx="9" cy="8.5" r="3" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0" fill="currentColor" fill-opacity="0.16" stroke="currentColor"/><circle cx="16.5" cy="9.5" r="2.2"/><path d="M16 14.2a4.5 4.5 0 0 1 4.5 4.8" stroke-opacity="0.7"/>',
  },
  {
    id: 'utensils',
    label: 'Comida',
    svg: '<path d="M6 3v7a2.5 2.5 0 0 0 5 0V3M8.5 3v18" stroke="currentColor"/><path d="M15 3v8h3V21" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M15 3c2.5 0 3 2.2 3 5v3h-3V3z" fill="currentColor" fill-opacity="0.25"/>',
  },
  {
    id: 'music',
    label: 'Ocio',
    svg: '<path d="M9 17V6l10-2v11" stroke="currentColor"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" fill-opacity="0.28" stroke="currentColor"/><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" fill-opacity="0.28" stroke="currentColor"/>',
  },
  {
    id: 'camera',
    label: 'Creatividad',
    svg: '<rect x="3" y="7" width="18" height="13" rx="2" fill="currentColor" fill-opacity="0.2" stroke="currentColor"/><path d="M8 7l1.5-2.5h5L16 7"/><circle cx="12" cy="13.5" r="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor"/>',
  },
  {
    id: 'mail',
    label: 'Gestiones',
    svg: '<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M3 7l9 6 9-6"/>',
  },
  {
    id: 'phone',
    label: 'Llamadas',
    svg: '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/>',
  },
  {
    id: 'flag',
    label: 'Objetivos',
    svg: '<path d="M5 4h11l-2 4 2 4H5V4z" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/><path d="M5 4v17"/>',
  },
  {
    id: 'bolt',
    label: 'Urgente',
    svg: '<path d="M13 2L4.5 13.5H11L10 22l9.5-11.5H13L13 2z" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/>',
  },
  {
    id: 'leaf',
    label: 'Naturaleza',
    svg: '<path d="M19 4C11 4 5 9.5 5 16.5c0 .8.2 1.6.5 2.5C12.5 19 19 13 19 4z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M5 19l8-8" stroke-opacity="0.7"/>',
  },
  {
    id: 'gift',
    label: 'Regalos',
    svg: '<rect x="4" y="10" width="16" height="10" rx="1.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M3 7h18v3H3zM12 7v13"/><path d="M12 7c-1.5-3-5-2.5-4.5 0M12 7c1.5-3 5-2.5 4.5 0"/>',
  },
  {
    id: 'shield',
    label: 'Legal',
    svg: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6L12 3z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><path d="M9 12l2 2 4-4"/>',
  },
  {
    id: 'chart',
    label: 'Métricas',
    svg: '<rect x="4" y="12" width="3.5" height="8" rx="1" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/><rect x="10.2" y="8" width="3.5" height="12" rx="1" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/><rect x="16.5" y="4" width="3.5" height="16" rx="1" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/>',
  },
  {
    id: 'star',
    label: 'Destacados',
    svg: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.4l6-.9L12 3z" fill="currentColor" fill-opacity="0.25" stroke="currentColor"/>',
  },
  {
    id: 'clock',
    label: 'Rutinas',
    svg: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.2" stroke="currentColor"/><path d="M12 7v5l3.5 2"/>',
  },
  {
    id: 'palette',
    label: 'Diseño',
    svg: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.5-4-8.1-9-8.1z" fill="currentColor" fill-opacity="0.22" stroke="currentColor"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor"/><circle cx="11" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="9" r="1" fill="currentColor"/>',
  },
];

const LEGACY_EMOJI_MAP = {
  '📁': 'folder',
  '💼': 'briefcase',
  '🏠': 'home',
  '🚀': 'rocket',
  '🏃': 'dumbbell',
  '❤️': 'heart',
  '💻': 'code',
  '🎓': 'graduation',
  '💰': 'wallet',
  '🛒': 'cart',
  '📅': 'calendar',
  '✈️': 'plane',
  '🚗': 'car',
  '🔧': 'wrench',
  '📚': 'book',
};

const ICON_MAP = new Map(ICON_BANK.map((i) => [i.id, i]));

export function normalizeIconId(iconValue) {
  if (!iconValue) return 'folder';
  if (ICON_MAP.has(iconValue)) return iconValue;
  if (LEGACY_EMOJI_MAP[iconValue]) return LEGACY_EMOJI_MAP[iconValue];
  return 'folder';
}

export function getIconById(iconValue) {
  const id = normalizeIconId(iconValue);
  return ICON_MAP.get(id) || ICON_BANK[0];
}

/**
 * Crea un nodo SVG bicolor adaptado al color recibido (o currentColor si se omite).
 */
export function createCategoryIconNode(iconValue, color = null, size = 16) {
  const icon = getIconById(iconValue);
  const span = document.createElement('span');
  span.className = 'duotone-icon';
  if (color) {
    span.style.color = color;
  }
  span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon.svg}</svg>`;
  return span;
}
