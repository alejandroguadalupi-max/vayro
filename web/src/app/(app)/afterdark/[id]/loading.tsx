/** Mientras se abre la partida: se ve que está cargando (nunca una pantalla en negro). */
export default function Loading() {
  return (
    <div className="adwrap">
      <div className="ad ad-loading" role="status">
        <span className="ad-brand">VAYRO <b>AFTER DARK</b></span>
        <div className="ad-wait" aria-hidden><i /><i /><i /></div>
        <span>Abriendo la partida…</span>
      </div>
    </div>
  );
}
