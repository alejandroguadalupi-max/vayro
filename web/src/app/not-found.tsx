import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="ppwrap" style={{ paddingTop: 40 }}>
      <div className="pp" style={{ padding: '40px 24px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 28 }}>Esto no existe</h1>
        <p className="mute" style={{ marginTop: 10 }}>
          Puede que el perfil se haya eliminado o haya cambiado de nombre. Si tocaste una funda, pide a su dueño que la revise.
        </p>
        <Link className="btn acc" style={{ marginTop: 20 }} href="/">Qué es Vayro</Link>
      </div>
    </main>
  );
}
