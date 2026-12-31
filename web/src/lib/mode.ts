import type { View } from '@/lib/profile';

/** Script que se ejecuta antes de pintar: Night oscuro, Business claro, sin parpadeo al cargar. */
export const modeScript = (v: View) =>
  `(function(){var r=document.documentElement;r.setAttribute('data-mode','${v}');r.setAttribute('data-theme','${v === 'night' ? 'dark' : 'light'}')})()`;
