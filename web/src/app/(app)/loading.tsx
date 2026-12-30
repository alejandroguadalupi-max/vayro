export default function Loading() {
  return (
    <div className="wrap page" aria-busy="true" aria-label="Cargando">
      <div className="sk sk-h1" />
      <div className="sk sk-p" />
      <div className="sk sk-card" />
      <div className="sk sk-card" style={{ opacity: 0.6 }} />
    </div>
  );
}
