import Link from 'next/link';
import { Logo } from '@/components/Logo';

export default function Home() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Logo />
          <span style={{ flex: 1 }} />
          <Link className="btn sec sm" href="/login">Entrar</Link>
          <Link className="btn sm acc" href="/login">Crear mi TAP</Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap" style={{ gridTemplateColumns: 'minmax(0,1fr)', minHeight: 'min(560px,70vh)' }}>
            <div>
              <h1>Your identity.<br />Your connections.</h1>
              <p className="lead">
                Un perfil que compartes con un toque o un QR, sin que nadie instale nada. Y una agenda que recuerda a quién conociste, dónde y de qué hablasteis.
              </p>
              <div className="row">
                <Link className="btn acc" href="/login">Crear mi TAP gratis</Link>
              </div>
              <p className="small mute" style={{ marginTop: 14 }}>El perfil y la agenda son gratis y funcionan con QR. La funda TAP es opcional.</p>
            </div>
          </div>
        </section>
        <section className="band">
          <div className="wrap">
            <h2>Tres gestos. Ninguna app que instalar.</h2>
            <div className="steps">
              <div className="step"><div className="n">1</div><h3>Acerca</h3><p className="mute">El móvil de la otra persona lee tu funda o tu QR y abre tu perfil en el navegador.</p></div>
              <div className="step"><div className="n">2</div><h3>Elige qué ve</h3><p className="mute">Social, Night o Business, según tu horario o en un toque. El chip no se reprograma nunca.</p></div>
              <div className="step"><div className="n">3</div><h3>Recuerda</h3><p className="mute">Guarda a quien conoces con lugar, nota y recordatorio. Funciona también con quien no tiene TAP.</p></div>
            </div>
          </div>
        </section>
      </main>
      <footer className="foot">
        <div className="wrap row between">
          <Logo small />
          <span>Escanear un perfil no comparte nada tuyo. Tú decides qué se ve, en cada modo.</span>
        </div>
      </footer>
    </>
  );
}
