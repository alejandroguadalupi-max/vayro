import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';

const FEATURES = [
  { icon: 'phone', t: 'Guardan tu número en un toque', d: 'Quien toca tu funda pulsa «Guardar contacto» y tu teléfono, tu foto y tus redes entran en su agenda del móvil.' },
  { icon: 'scan', t: 'Os guardáis los dos', d: 'Escanea su tarjeta o deja que escanee la tuya: quedáis conectados al momento, sin pasaros el número.' },
  { icon: 'pin', t: '¿Dónde salís esta noche?', d: 'El mapa de las discotecas de Gran Canaria con cuánta gente va a cada una. Apúntate y mira quién más va.' },
  { icon: 'camera', t: 'Estados de fiesta', d: 'Sube fotos de tu noche. Los demás las ven 24 horas y tú las guardas siempre, ordenadas por noche.' },
  { icon: 'chat', t: 'La ruleta del chat', d: 'Al abrir el chat giráis la ruleta: os da de 2 a 5 horas para hablar esa noche. Después se borra todo.' },
  { icon: 'heart', t: 'Os gustáis', d: 'Dale ❤️ a quien te guste. Es secreto: solo se entera si también te lo da. Así sabéis si hay match aunque no hayáis hablado mucho.' },
  { icon: 'people', t: 'Tu grupo de fiesta', d: 'Los que salís juntos: quién sale y a dónde, vuestro chat y las fotos de la noche, y una foto de grupo sorpresa que queda de recuerdo.' },
  { icon: 'card', t: 'Una tarjeta que es solo tuya', d: 'Elige tema, fondo, letra y pegatina. Ninguna tarjeta se parece a otra.' },
  { icon: 'pause', t: 'Pausa cuando quieras', d: 'Un botón y tu funda, tu QR y tu enlace dejan de mostrar nada. Solo un aviso de que estás en pausa.' },
] as const;

export default function Home() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Logo />
          <span style={{ flex: 1 }} />
          <Link className="btn sec sm" href="/login">Entrar</Link>
          <Link className="btn sm acc" href="/login">Crear mi tarjeta</Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap" style={{ gridTemplateColumns: 'minmax(0,1fr)', minHeight: 'min(560px,70vh)' }}>
            <div>
              <p className="tagline">La funda que se presenta por ti</p>
              <h1 style={{ marginTop: 12 }}>Acerca el móvil.<br />Ya tienen tu contacto.</h1>
              <p className="lead">
                Vayro es una funda para el móvil con un chip NFC dentro. Cuando otro móvil la toca, se abre tu tarjeta: tu teléfono, tus redes y lo que quieras enseñar en ese momento. Nadie instala nada.
              </p>
              <div className="row">
                <Link className="btn acc" href="/login">Crear mi tarjeta gratis</Link>
                <Link className="btn sec" href="/login?next=/ajustes%23fundas">Ya tengo funda: activarla</Link>
              </div>
              <p className="small mute" style={{ marginTop: 14 }}>La tarjeta y la agenda son gratis y funcionan también con QR. La funda hace que baste con un toque.</p>
            </div>
          </div>
        </section>
        <section className="band">
          <div className="wrap">
            <h2>Tres gestos. Ninguna app que instalar.</h2>
            <div className="steps">
              <div className="step"><div className="n">1</div><h3>Acerca</h3><p className="mute">El otro móvil toca tu funda (o escanea tu QR) y abre tu tarjeta en el navegador.</p></div>
              <div className="step"><div className="n">2</div><h3>Guarda</h3><p className="mute">Con un botón guarda tu número en su agenda. Si tiene Vayro, guarda tu tarjeta entera.</p></div>
              <div className="step"><div className="n">3</div><h3>Recuerda</h3><p className="mute">Dónde os conocisteis, de qué hablasteis y qué día. Todo en tu agenda.</p></div>
            </div>
          </div>
        </section>
        <section className="band" style={{ background: 'var(--stone)' }}>
          <div className="wrap">
            <h2>Todo lo que hace tu Vayro</h2>
            <div className="feat">
              {FEATURES.map((f) => (
                <div className="step" key={f.t}><Icon name={f.icon} /><h3>{f.t}</h3><p className="mute">{f.d}</p></div>
              ))}
            </div>
          </div>
        </section>
        <section className="band dark">
          <div className="wrap">
            <h2>El chip no cambia nunca. Tú sí.</h2>
            <p className="lead mute">Cada funda lleva grabado un enlace fijo. Lo que se ve al tocarla lo decides desde la app, en cada momento: otro modo, otros datos o nada, si la pausas. Si la pierdes, la desactivas en un segundo.</p>
            <div className="row" style={{ marginTop: 24 }}>
              <Link className="btn acc" href="/login">Empezar gratis</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="foot">
        <div className="wrap row between">
          <Logo small />
          <span>Ver una tarjeta no comparte nada tuyo. Tú decides qué se ve, en cada modo.</span>
        </div>
      </footer>
    </>
  );
}
