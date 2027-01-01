/** Quita emojis de un texto de aviso (los avisos se ven más limpios sin ellos). */
export const cleanNotice = (s: string) =>
  s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').replace(/\s+([.,:])/g, '$1').trim();
