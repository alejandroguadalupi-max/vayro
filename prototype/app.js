/* TAP — prototipo navegable. Todo el estado vive en el navegador (localStorage).
   Nada de lo que hay aquí se envía a ningún servidor. */
{
const VER = 1, KEY = 'tap-proto-v1';
const BASE = 'tap.example', CHIP = 't.tap.example/c/';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addDays = n => { const d = new Date(); d.setDate(d.getDate()+n); return ymd(d); };
const parseD = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const dayDiff = s => Math.round((parseD(s) - parseD(ymd(new Date()))) / 864e5);
const fmtD = s => { if (!s) return ''; const d = parseD(s); return d.toLocaleDateString('es-ES', {day:'numeric', month:'short', ...(d.getFullYear() !== new Date().getFullYear() ? {year:'numeric'} : {})}); };
const rel = s => { if (!s) return ''; const n = dayDiff(s); return n === 0 ? 'hoy' : n === -1 ? 'ayer' : n === 1 ? 'mañana' : n < 0 && n > -31 ? `hace ${-n} días` : n > 0 && n < 31 ? `en ${n} días` : fmtD(s); };
const hm = t => `${pad(t.getHours())}:${pad(t.getMinutes())}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const toMin = s => { const [h,m] = s.split(':').map(Number); return h*60 + m; };
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------- iconos ---------- */
const P = {
  ig:'<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/>',
  tt:'<path d="M14 4v10.5a3.5 3.5 0 11-3.5-3.5"/><path d="M14 4c.4 2.4 2 4 4.5 4.3"/>',
  sp:'<circle cx="12" cy="12" r="8.5"/><path d="M8 10c2.8-.9 5.6-.6 8 .8M8.5 13c2.2-.6 4.4-.4 6.4.7M9 15.8c1.6-.4 3.2-.3 4.6.4"/>',
  yt:'<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/>',
  x:'<path d="M5 5l14 14M19 5L5 19"/>',
  in:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 10.5V16M8.5 7.8v.1M12 16v-5.5M12 13c0-1.6 1-2.6 2.3-2.6S16 11.2 16 13v3"/>',
  web:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.4 5.2 3.4 8.5S14.4 18.1 12 20.5M12 3.5C9.6 5.9 8.6 8.7 8.6 12s1 6.1 3.4 8.5"/>',
  mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
  wa:'<path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-3.9-1z"/>',
  ph:'<path d="M6.5 3.5h3l1.5 4-2 1.3a10 10 0 005.2 5.2l1.3-2 4 1.5v3a2 2 0 01-2.2 2A16 16 0 014.5 5.7a2 2 0 012-2.2z"/>',
  chev:'<path d="M9.5 6l6 6-6 6"/>', back:'<path d="M14.5 6l-6 6 6 6"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', close:'<path d="M6 6l12 12M18 6L6 18"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  dl:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pin:'<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  bell:'<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15zM10 20.5h4"/>',
  card:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.4 1.8-2.2 3.2-2.2s2.6.8 3.2 2.2M15 10h3M15 13.5h3"/>',
  send:'<path d="M4 12l16-8-6 17-3-7z"/><path d="M11 14l9-10"/>',
  shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/>',
  badge:'<path d="M12 2.8l2.3 1.7 2.9-.1.9 2.7 2.3 1.7-.9 2.7.9 2.7-2.3 1.7-.9 2.7-2.9-.1L12 21.2l-2.3-1.7-2.9.1-.9-2.7-2.3-1.7.9-2.7-.9-2.7 2.3-1.7.9-2.7 2.9.1z" fill="currentColor" stroke="none"/><path d="M8.6 12.2l2.3 2.3 4.6-4.8" stroke="#fff"/>'
};
const I = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || ''}</svg>`;

/* ---------- catálogo ---------- */
const SOC = [
  {k:'instagram', n:'Instagram', ic:'ig', u:h => 'instagram.com/'+h},
  {k:'tiktok', n:'TikTok', ic:'tt', u:h => 'tiktok.com/@'+h},
  {k:'spotify', n:'Spotify', ic:'sp', u:h => 'open.spotify.com/user/'+h},
  {k:'youtube', n:'YouTube', ic:'yt', u:h => 'youtube.com/@'+h},
  {k:'x', n:'X', ic:'x', u:h => 'x.com/'+h}
];
const BLOCKS = [
  {k:'social', n:'Redes sociales'}, {k:'about', n:'Sobre mí'}, {k:'ice', n:'Rompehielos'}, {k:'seeking', n:'Qué busco'},
  {k:'pro', n:'Profesional'}, {k:'projects', n:'Proyectos'}, {k:'opps', n:'Oportunidades'}, {k:'contact', n:'Contacto directo'}
];
const NIGHT_OFF = ['pro','projects','opps','contact'];
const VIEWS = {social:{n:'Social', col:'#2F45FF'}, night:{n:'Night', col:'#FF8FA3'}, business:{n:'Business', col:'#0E0F12'}};
const STATUS = {nuevo:'Nuevo', hablando:'Hablando', seguimiento:'Seguimiento', hecho:'Hecho'};
const DAYS = [[1,'L'],[2,'M'],[3,'X'],[4,'J'],[5,'V'],[6,'S'],[0,'D']];
const SEEKING = ['', 'Conocer gente nueva', 'Hacer amigos', 'Un plan para esta noche', 'Ver qué surge', 'Algo serio'];
const COLORS = ['#2F45FF','#0E0F12','#FF8FA3','#0B7A75','#C2410C','#A9B5A0','#7C5CFF'];
const AVC = ['#2F45FF','#0E0F12','#0B7A75','#C2410C','#475467','#A3245A','#1F6FEB','#5B6B2F'];
const PHRASES = {
  Coquetas:['Te aviso: sonrío más de lo que contesto.','Si me invitas a bailar, prometo no pisarte. Mucho.','Tengo buena memoria para las caras. La tuya ya está guardada.','Soy mejor en persona que en foto. Compruébalo.'],
  Divertidas:['Bailo fatal pero con muchísima convicción.','Cocino una tortilla que ha terminado amistades.','Mi superpoder: encontrar el único bar abierto a las 3.','Experta en llegar tarde con buena excusa.'],
  Descaradas:['Si has llegado hasta aquí, ya me debes una conversación.','No pido el número. Lo consigo con un toque.','Te reto a que me hagas una pregunta mejor que esta.'],
  Irónicas:['Perfil verificado por mi madre.','Leo los términos y condiciones. Por diversión.','Mi plan de cinco años es encontrar mis llaves.'],
  Románticas:['Sigo creyendo en las conversaciones que se alargan hasta que cierran el bar.','Me gustan las canciones que suenan mejor a dos.','Coleccionar atardeceres cuenta como hobby, ¿no?'],
  Absurdas:['Tengo una teoría sobre las palomas y necesito público.','Una vez gané a un pato al ajedrez. El pato no sabía jugar.','Estoy entrenando para unas olimpiadas de siestas.'],
  Preguntas:['¿Cuál es la canción que nunca te saltas?','¿Plan perfecto de domingo?','¿Qué es lo último que te hizo reír de verdad?','¿Montaña o mar, y por qué te equivocas?']
};
const TAKEN = ['lucia','marcos','admin','tap','soporte','help','api','www','apple','instagram','root','null'];

/* ---------- perfiles de demostración ajenos ---------- */
const blankP = () => ({handle:'', name:'', tagline:'', city:'', color:'#2F45FF', photo:null, verified:false,
  social:{instagram:'', tiktok:'', spotify:'', youtube:'', x:''}, about:'', interests:[], icebreakers:[], seeking:'',
  pro:{company:'', role:'', what:'', services:[], web:'', linkedin:'', email:''}, projects:[], offers:[], seeks:[],
  contact:{email:'', whatsapp:'', phone:''},
  vis:{social:{social:true, about:true, ice:true, seeking:false, pro:false, projects:false, opps:false, contact:false},
       business:{social:false, about:false, ice:false, seeking:false, pro:true, projects:true, opps:true, contact:true}}});
const mk = o => { const b = blankP(); return {...b, ...o, social:{...b.social, ...o.social}, pro:{...b.pro, ...o.pro}, contact:{...b.contact, ...o.contact}, vis:{social:{...b.vis.social, ...(o.vis?.social || {})}, business:{...b.vis.business, ...(o.vis?.business || {})}}}; };
const PEOPLE = {
  lucia: mk({handle:'lucia', name:'Lucía Ortega', tagline:'Cerámica de día, pista de baile de noche.', city:'Madrid', color:'#FF8FA3', verified:true,
    social:{instagram:'lucia.ortg', spotify:'luciaortg'}, about:'Tengo un taller pequeño en Lavapiés. Si me hablas de cerámica japonesa te quedas sin plan para el resto de la noche.',
    interests:['Cerámica','House','Vermut','Japón'], icebreakers:['¿Cuál es la canción que nunca te saltas?','Tengo una teoría sobre las palomas y necesito público.'], seeking:'Conocer gente nueva',
    pro:{company:'Taller Barro', role:'Ceramista', what:'Piezas por encargo y talleres para grupos.', services:['Talleres','Encargos'], web:'tallerbarro.example'},
    offers:['Talleres de cerámica'], vis:{social:{seeking:true}}, view:'night', req:'anyone'}),
  marcos: mk({handle:'marcos', name:'Marcos Ibáñez', tagline:'Construyendo pagos B2B que no den miedo.', city:'Madrid', color:'#0E0F12',
    social:{instagram:'marcos.ib'}, icebreakers:['Pregúntame por qué dejé la banca.'],
    pro:{company:'Pagora', role:'Cofundador y CEO', what:'Plataforma de cobros recurrentes para pymes. Ahora mismo en fase pre-seed.', services:['Pagos B2B','Fintech'], web:'pagora.example', linkedin:'marcos-ibanez-demo', email:'marcos@pagora.example'},
    projects:[{t:'Pagora', d:'Cobros recurrentes para pymes', u:'pagora.example'}], offers:['Contactos con inversores pre-seed','Experiencia en pagos B2B'], seeks:['Diseño de producto','Branding','Clientes piloto'],
    contact:{email:'marcos@pagora.example'}, view:'business', req:'anyone'})
};

/* ---------- estado ---------- */
function seed() {
  const me = mk({handle:'alexgarcia', name:'Alex García', tagline:'Diseño cosas que se entienden a la primera.', city:'Madrid', color:'#2F45FF', verified:true,
    social:{instagram:'alex.garcia.demo', spotify:'alexg.vinilos'},
    about:'Product designer en Madrid. Escalo los domingos, colecciono vinilos de soul y cocino ramen mejor de lo que debería.',
    interests:['Escalada','Vinilos','Ramen','Running'], icebreakers:['¿Cuál es la canción que nunca te saltas?','Bailo fatal pero con muchísima convicción.'],
    pro:{company:'Norte Studio', role:'Cofundador · Product designer', what:'Ayudamos a startups B2B a diseñar productos que se entienden sin manual.', services:['Diseño de producto','UX research','Design systems'], web:'nortestudio.example', linkedin:'alexgarcia-demo', email:'alex@nortestudio.example'},
    projects:[{t:'Rediseño del alta de clientes', d:'Flujo de registro para una fintech B2B', u:'nortestudio.example/alta'},{t:'Design system de una app de salud', d:'Componentes y guía de uso para 3 equipos', u:'nortestudio.example/salud'}],
    offers:['Diseño de producto','UX research','Branding','Design systems'], seeks:['Clientes SaaS B2B','Desarrollador/a front-end','Inversión pre-seed'],
    contact:{email:'alex@nortestudio.example', whatsapp:'+34 600 000 000'}});
  const C = (o) => ({id:uid(), link:null, photo:null, cat:'Social', status:'nuevo', met:ymd(new Date()), place:'', event:'', tags:[], note:'', rem:null,
    links:{}, role:'', company:'', offers:[], seeks:[], source:'nfc', created:Date.now(), ...o});
  return {
    v:VER, onboarded:true, email:'alex@nortestudio.example', me,
    mode:{def:'social', schedOn:true, ovr:null, rules:[
      {id:uid(), view:'business', days:[1,2,3,4,5], from:'09:00', to:'19:00'},
      {id:uid(), view:'night', days:[5,6], from:'22:00', to:'05:00'}]},
    cats:['Social','Citas','Amigos','Business','Clientes','Colaboradores'],
    contacts:[
      C({name:'Marcos Ibáñez', link:'marcos', cat:'Business', status:'seguimiento', met:addDays(-5), place:'Espacio de coworking, Chamberí', event:'Startup Night Madrid', tags:['fintech','posible cliente'], note:'Busca diseñador para rehacer el onboarding de Pagora. Enviarle portfolio y caso de la fintech.', rem:{date:addDays(1), text:'Enviar portfolio a Marcos', done:false}, links:{linkedin:'marcos-ibanez-demo', email:'marcos@pagora.example'}, role:'Cofundador y CEO', company:'Pagora', offers:['Contactos con inversores pre-seed','Experiencia en pagos B2B'], seeks:['Diseño de producto','Branding','Clientes piloto']}),
      C({name:'Diego Ruiz', cat:'Colaboradores', status:'nuevo', met:addDays(-5), place:'Espacio de coworking, Chamberí', event:'Startup Night Madrid', tags:['front-end'], note:'Freelance de front. Libre a partir de febrero.', links:{linkedin:'diego-ruiz-demo'}, role:'Desarrollador front-end freelance', offers:['Desarrollo front-end','React y Next.js'], seeks:['Proyectos freelance'], source:'qr'}),
      C({name:'Tomás Vidal', cat:'Citas', status:'hablando', met:addDays(-3), place:'Cumpleaños de Sara', tags:[], note:'Le encanta el jazz. Proponer un concierto el jueves.', rem:{date:addDays(0), text:'Escribir a Tomás por lo del concierto', done:false}, links:{instagram:'tomas.vdl'}}),
      C({name:'Carla Méndez', cat:'Social', status:'nuevo', met:addDays(-9), place:'Azotea en Gran Vía', tags:['dj'], note:'Amiga de Lucía. Pincha los jueves.', links:{instagram:'carla.mnz'}, source:'exchange'}),
      C({name:'Irene Calvo', cat:'Clientes', status:'seguimiento', met:addDays(-12), place:'Café en Chamberí', tags:['web','febrero'], note:'Directora de marketing de una cadena de clínicas. Quiere renovar la web en febrero.', rem:{date:addDays(-1), text:'Mandar propuesta a Irene', done:false}, links:{email:'irene@clinicas.example'}, role:'Directora de marketing', company:'Clínicas Sonrisa', seeks:['Rediseño web'], source:'manual'}),
      C({name:'Pablo Serrano', cat:'Amigos', status:'hecho', met:addDays(-30), place:'Rocódromo en Delicias', tags:['escalada'], note:'Compañero de escalada. Domingos por la mañana.', links:{whatsapp:'+34 611 111 111'}, source:'nfc'}),
      C({name:'Nerea Castillo', cat:'Business', status:'hecho', met:addDays(-40), place:'Feria de diseño', event:'Feria de diseño', tags:['mentoría'], note:'Head of Design en una scale-up de movilidad. Se ofreció a revisar mi portfolio.', links:{linkedin:'nerea-castillo-demo'}, role:'Head of Design', company:'Movo', offers:['Mentoría de diseño'], seeks:['Diseñadores senior']}),
      C({name:'Ana Beltrán', cat:'Business', status:'nuevo', met:addDays(-60), place:'Meetup de producto', event:'Meetup de producto', tags:['inversión'], note:'Invierte en seed. Pedir intro cuando tengamos tracción.', links:{linkedin:'ana-beltran-demo'}, role:'Asociada de inversión', company:'Fondo Semilla', offers:['Inversión seed'], seeks:['Startups SaaS B2B']})
    ],
    requests:[
      {id:uid(), kind:'lite', name:'Sara', ig:'sara.lm', phone:'', msg:'La del abrigo amarillo. Hablamos de Japón.', at:Date.now()-36e5, via:'toque'},
      {id:uid(), kind:'tap', name:'Hugo Martín', handle:'hugomartin', mode:'business', role:'Growth en una startup de logística', msg:'Nos vimos en la Startup Night, me interesa lo del design system.', at:Date.now()-864e5, via:'toque'}
    ],
    collabs:[{id:uid(), name:'Elena Prieto', reason:'Cliente', msg:'Abrimos un estudio de arquitectura y necesitamos identidad de marca y web.', reach:'elena@estudio.example', at:Date.now()-2*864e5}],
    event:null,
    events:['Startup Night Madrid','Viernes en Malasaña','Feria de diseño','Meetup de producto'],
    devices:[{code:'8F3K2Q', model:'iPhone Pro (modelo inicial)', skin:'Grafito', status:'active', since:addDays(-45)}],
    priv:{req:'aftertap', counter:true, digest:true, remMail:true},
    blocked:[], visits:23
  };
}
function blankState() {
  const s = seed(); const me = blankP();
  return {...s, onboarded:false, email:'', me, contacts:[], requests:[], collabs:[], events:[], devices:[], blocked:[], visits:0, event:null};
}
let S, saveWarned = false;
function load(hotData) {
  try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw); if (d && d.v === VER) return d; } }
  catch (e) { if (hotData && hotData.v === VER) return hotData; }
  return seed();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (!saveWarned) { saveWarned = true; toast('No se pudo guardar en este navegador. Los cambios se perderán al recargar.'); } }
}
const UI = {pv:null, as:'tap', open:new Set(['header']), cq:'', ccat:'Todas', cst:'all', cev:'all', sort:'recent', icecat:'Preguntas', plan:'year', scanT:'lucia', ob:1, reg:null, sends:[], cfn:null, qs:null};

/* ---------- modos ---------- */
function sched(t) {
  if (!S.mode.schedOn) return null;
  const m = t.getHours()*60 + t.getMinutes(), d = t.getDay();
  for (const r of S.mode.rules) {
    const f = toMin(r.from), e = toMin(r.to);
    if (f < e) { if (r.days.includes(d) && m >= f && m < e) return r.view; }
    else if (f > e) { if ((r.days.includes(d) && m >= f) || (r.days.includes((d+6)%7) && m < e)) return r.view; }
  }
  return null;
}
const schedView = t => sched(t) || S.mode.def;
function activeView() { const o = S.mode.ovr; return o && o.until > Date.now() ? o.view : schedView(new Date()); }
function nextChange() {
  const now = new Date(), cur = schedView(now), t = new Date(now);
  t.setSeconds(0, 0); t.setMinutes(Math.ceil((t.getMinutes()+1)/15)*15);
  for (let i = 0; i < 7*96; i++) { if (schedView(t) !== cur) return new Date(t); t.setMinutes(t.getMinutes()+15); }
  return null;
}
function setView(v) {
  if (!S.mode.schedOn) { S.mode.def = v; S.mode.ovr = null; }
  else if (v === schedView(new Date())) S.mode.ovr = null;
  else { const n = nextChange(); if (n) S.mode.ovr = {view:v, until:n.getTime()}; else { S.mode.def = v; S.mode.ovr = null; } }
  save();
}
function modeReason() {
  const o = S.mode.ovr;
  if (o && o.until > Date.now()) { const u = new Date(o.until); return `Elegido a mano. Vuelve a la programación ${dayDiff(ymd(u)) === 0 ? 'hoy' : 'el ' + u.toLocaleDateString('es-ES', {weekday:'long'})} a las ${hm(u)}.`; }
  if (S.mode.schedOn && sched(new Date())) { const n = nextChange(); return `Programado${n ? `. Cambia a las ${hm(n)}${dayDiff(ymd(n)) ? ' del ' + n.toLocaleDateString('es-ES', {weekday:'long'}) : ''}` : ''}.`; }
  return S.mode.schedOn ? 'Modo por defecto: ninguna regla programada coincide ahora.' : 'Modo fijo. La programación está desactivada.';
}
function visFor(p, view) {
  const v = {...(view === 'business' ? p.vis.business : p.vis.social)};
  if (view === 'night') NIGHT_OFF.forEach(k => v[k] = false);
  return v;
}

/* ---------- piezas comunes ---------- */
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const colorFor = n => AVC[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];
const avatar = (p, size = '') => p.photo
  ? `<div class="av ${size}" style="background-image:url('${esc(p.photo)}')" role="img" aria-label="${esc(p.name)}"></div>`
  : `<div class="av ${size}" style="--c:${colorFor(p.name)}" aria-hidden="true">${esc(initials(p.name))}</div>`;
const chipsStatic = arr => arr.length ? `<div class="chips" style="margin-top:12px">${arr.map(t => `<span class="chip static">${esc(t)}</span>`).join('')}</div>` : '';
const lnk = (ic, title, sub, url) => `<button type="button" class="lnk" data-act="ext" data-u="${esc(url)}"><span class="ic">${I(ic)}</span><span class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></span>${I('chev')}</button>`;
const blk = (t, html) => `<section class="blk"><h4>${esc(t)}</h4>${html}</section>`;
const tg = (attrs, on, label) => `<span class="tg"><input type="checkbox" ${attrs} ${on ? 'checked' : ''} aria-label="${esc(label)}"><i></i></span>`;
const sh = t => `<div class="sh"><h3>${esc(t)}</h3><button type="button" class="icobtn" data-act="close" aria-label="Cerrar">${I('close')}</button></div>`;
const meUrl = () => `${BASE}/@${S.me.handle || 'tu-usuario'}`;
const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; };
function toast(m) { document.querySelectorAll('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2800); }

function openSheet(html) {
  $('#layer').innerHTML = `<div class="ov" data-ov><div class="sheet" role="dialog" aria-modal="true">${'<div class="grab"></div>' + html}</div></div>`;
  const f = $('#layer .sheet input:not([type=checkbox]), #layer .sheet textarea'); if (f && matchMedia('(min-width:700px)').matches) f.focus();
}
function closeSheet(rerender = true) { $('#layer').innerHTML = ''; UI.cfn = null; if (rerender) render(); }
function confirmSheet(title, text, ok, fn, typed) {
  UI.cfn = fn;
  openSheet(`${sh(title)}<p class="mute">${esc(text)}</p>${typed ? `<label class="f" style="margin-top:16px"><span>Escribe ${esc(typed)} para confirmar</span><input class="in" id="cfTyped" autocomplete="off"></label>` : ''}
  <div class="row" style="margin-top:20px;justify-content:flex-end"><button class="btn sec" data-act="close">Cancelar</button><button class="btn bad" data-act="cok" data-typed="${esc(typed || '')}">${esc(ok)}</button></div>`);
}
function exportSheet(title, text, file, mime) {
  UI.exp = {text, file, mime};
  openSheet(`${sh(title)}<textarea class="in" readonly rows="10" style="font:13px/1.5 ui-monospace,Consolas,monospace;min-height:220px" aria-label="Contenido exportado">${esc(text)}</textarea>
  <p class="hint">Si tu navegador no permite descargas aquí, usa Copiar y pégalo en un archivo <b>${esc(file)}</b>.</p>
  <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn sec" data-act="dl">${I('dl')}Descargar</button><button class="btn" data-act="copyexp">${I('copy')}Copiar</button></div>`);
}
async function copyText(t, ok = 'Copiado') { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { toast('No se pudo copiar. Selecciona el texto y cópialo a mano.'); } }

/* ---------- vCard / CSV ---------- */
const vx = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
function vcardFromProfile(p, view) {
  const v = visFor(p, view), L = ['BEGIN:VCARD', 'VERSION:3.0'];
  const name = view === 'night' ? p.name.split(' ')[0] : p.name, parts = name.split(' ');
  L.push(`N:${vx(parts.slice(1).join(' '))};${vx(parts[0])};;;`, `FN:${vx(name)}`);
  if (v.pro && p.pro.company) L.push(`ORG:${vx(p.pro.company)}`);
  if (v.pro && p.pro.role) L.push(`TITLE:${vx(p.pro.role)}`);
  if (v.pro && p.pro.email) L.push(`EMAIL;TYPE=WORK:${vx(p.pro.email)}`);
  if (v.contact && p.contact.email && p.contact.email !== p.pro.email) L.push(`EMAIL:${vx(p.contact.email)}`);
  if (v.contact && p.contact.whatsapp) L.push(`TEL;TYPE=CELL:${vx(p.contact.whatsapp)}`);
  if (v.contact && p.contact.phone) L.push(`TEL:${vx(p.contact.phone)}`);
  L.push(`URL:https://${BASE}/@${p.handle}`);
  if (v.pro && p.pro.web) L.push(`URL:https://${p.pro.web}`);
  if (v.social && p.social.instagram) L.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${vx(p.social.instagram)}`);
  L.push(`NOTE:${vx('Perfil TAP: ' + BASE + '/@' + p.handle)}`, 'END:VCARD');
  return L.join('\r\n');
}
function vcardFromContact(c) {
  const parts = c.name.split(' '), L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vx(parts.slice(1).join(' '))};${vx(parts[0])};;;`, `FN:${vx(c.name)}`];
  if (c.company) L.push(`ORG:${vx(c.company)}`); if (c.role) L.push(`TITLE:${vx(c.role)}`);
  if (c.links.email) L.push(`EMAIL:${vx(c.links.email)}`); if (c.links.whatsapp) L.push(`TEL;TYPE=CELL:${vx(c.links.whatsapp)}`);
  if (c.link) L.push(`URL:https://${BASE}/@${c.link}`);
  if (c.links.instagram) L.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${vx(c.links.instagram)}`);
  if (c.links.linkedin) L.push(`URL:https://linkedin.com/in/${vx(c.links.linkedin)}`);
  L.push(`NOTE:${vx([c.place && 'Conocido en ' + c.place, c.event, c.note].filter(Boolean).join(' · '))}`, 'END:VCARD');
  return L.join('\r\n');
}
const csvq = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
const toCSV = list => ['Nombre,Categoría,Estado,Fecha,Lugar,Evento,Etiquetas,Nota,Instagram,LinkedIn,Email,Teléfono,Perfil TAP',
  ...list.map(c => [c.name, c.cat, STATUS[c.status], c.met, c.place, c.event, c.tags.join(' | '), c.note, c.links.instagram, c.links.linkedin, c.links.email, c.links.whatsapp, c.link ? BASE + '/@' + c.link : ''].map(csvq).join(','))].join('\n');

/* ---------- perfil público ---------- */
function profileHTML(p, view, o = {}) {
  const v = visFor(p, view), th = view === 'night' ? 'night' : view === 'business' ? 'business' : '';
  const name = view === 'night' ? p.name.split(' ')[0] : p.name;
  const meta = view === 'business' ? [p.pro.role, p.pro.company].filter(Boolean).join(' · ') : view === 'night' ? '' : p.city;
  let b = '';
  if (v.social) { const L = SOC.filter(s => p.social[s.k]).map(s => lnk(s.ic, s.n, '@' + p.social[s.k], s.u(p.social[s.k]))).join(''); if (L) b += blk('Redes', L); }
  if (v.about && (p.about || p.interests.length)) b += blk('Sobre mí', `${p.about ? `<p>${esc(p.about)}</p>` : ''}${chipsStatic(p.interests)}`);
  if (v.ice && p.icebreakers.length) b += blk('Para empezar a hablar', `<div class="ice" data-l="${esc(JSON.stringify(p.icebreakers))}" data-i="0"><p>${esc(p.icebreakers[0])}</p>${p.icebreakers.length > 1 ? '<button type="button" data-act="nextIce">Otra frase</button>' : ''}</div>`);
  if (v.seeking && p.seeking) b += blk('Por aquí para', `<span class="chip static">${esc(p.seeking)}</span>`);
  if (v.pro && (p.pro.company || p.pro.what || p.pro.role)) {
    b += blk('Profesional', `<p><b>${esc(p.pro.role)}</b>${p.pro.company ? (p.pro.role ? ' en ' : '') + esc(p.pro.company) : ''}</p>${p.pro.what ? `<p class="mute" style="margin-top:6px">${esc(p.pro.what)}</p>` : ''}${chipsStatic(p.pro.services)}
    ${p.pro.web ? lnk('web', 'Web', p.pro.web, p.pro.web) : ''}${p.pro.linkedin ? lnk('in', 'LinkedIn', 'in/' + p.pro.linkedin, 'linkedin.com/in/' + p.pro.linkedin) : ''}${p.pro.email ? lnk('mail', 'Email profesional', p.pro.email, 'mailto:' + p.pro.email) : ''}`);
  }
  if (v.projects && p.projects.length) b += blk('Proyectos', p.projects.map(x => `<div class="proj"><b>${esc(x.t)}</b>${x.d ? `<p class="mute small" style="margin-top:2px">${esc(x.d)}</p>` : ''}${x.u ? `<button type="button" class="btn ghost sm" style="padding:0;margin-top:6px" data-act="ext" data-u="${esc(x.u)}">${esc(x.u)} ${I('chev')}</button>` : ''}</div>`).join(''));
  if (v.opps && (p.offers.length || p.seeks.length)) b += blk('Oportunidades', `${p.offers.length ? `<p class="small mute">Ofrezco</p>${chipsStatic(p.offers).replace('margin-top:12px', 'margin:6px 0 14px')}` : ''}${p.seeks.length ? `<p class="small mute">Busco</p>${chipsStatic(p.seeks).replace('margin-top:12px', 'margin-top:6px')}` : ''}
    ${o.preview ? '' : `<button type="button" class="btn sec wide" style="margin-top:16px" data-act="collab" data-h="${esc(p.handle)}">Proponer una colaboración</button>`}`);
  if (v.contact && (p.contact.email || p.contact.whatsapp || p.contact.phone)) b += blk('Contacto', `${p.contact.whatsapp ? lnk('wa', 'WhatsApp', p.contact.whatsapp, 'wa.me/' + p.contact.whatsapp.replace(/\D/g, '')) : ''}${p.contact.email ? lnk('mail', 'Email', p.contact.email, 'mailto:' + p.contact.email) : ''}${p.contact.phone ? lnk('ph', 'Teléfono', p.contact.phone, 'tel:' + p.contact.phone) : ''}`);
  if (!b) b = `<div class="blk mute small">Este modo no muestra más información.</div>`;
  const isMe = p.handle === S.me.handle;
  const saved = S.contacts.find(c => c.link && c.link === p.handle);
  const reqOff = isMe ? S.priv.req === 'nobody' : p.req === 'nobody';
  const H = esc(p.handle), na = o.preview ? 'tabindex="-1"' : '';
  const acts = `<div class="acts">
    <button type="button" class="btn ${view === 'night' ? 'acc' : view === 'business' ? '' : 'acc'}" data-act="vcard" data-h="${H}" data-v="${view}" ${na}>${I('card')}Guardar contacto</button>
    ${reqOff ? `<button type="button" class="btn sec" disabled>No acepta solicitudes</button>` : `<button type="button" class="btn sec" data-act="sendmine" data-h="${H}" data-v="${view}" ${na}>${I('send')}Enviarle el mío</button>`}
    <button type="button" class="btn sec" style="grid-column:1/-1" data-act="${saved ? 'opencontact' : 'savetap'}" data-id="${saved ? saved.id : ''}" data-h="${H}" data-v="${view}" ${na}>${saved ? I('check') + 'Guardado en tu agenda TAP' : I('plus') + 'Guardar en TAP con una nota'}</button></div>`;
  return `<article class="pp ${th}" style="--c:${esc(p.color)}"><div class="cover"></div><div class="pin">${avatar(p, 'lg')}
    <div class="nm">${esc(name || 'Tu nombre')}${p.verified ? ` <span title="Identidad verificada" style="color:var(--acc);display:inline-block;vertical-align:middle">${I('badge')}</span>` : ''}</div>
    ${p.tagline ? `<p class="tl">${esc(p.tagline)}</p>` : ''}${meta ? `<p class="meta">${esc(meta)}</p>` : ''}${acts}${b}</div></article>`;
}
const ppFoot = () => `<div class="ppfoot"><p>Nadie sabe que has abierto este perfil. TAP no registra quién lo ve.</p><p style="margin-top:6px"><a href="#inicio">Crea tu TAP gratis</a> · <button type="button" data-act="report">Denunciar perfil</button></p></div>`;
const asSeg = () => `<div class="seg" role="group" aria-label="Ver como"><button type="button" class="${UI.as === 'tap' ? 'on' : ''}" data-act="as" data-v="tap">Visitante con TAP</button><button type="button" class="${UI.as === 'anon' ? 'on' : ''}" data-act="as" data-v="anon">Sin cuenta</button></div>`;

/* ---------- arte de la funda ---------- */
const SKINS = [{n:'Grafito', c:'#2B2C30'}, {n:'Hueso', c:'#E9E4D8'}, {n:'Salvia', c:'#A9B5A0'}, {n:'Cobalto', c:'#2F45FF'}, {n:'Noche · cuero vegano', c:'#141416'}];
function caseSVG(i) {
  const s = SKINS[i], light = ['Hueso', 'Salvia'].includes(s.n), base = light ? '#F4F3EF' : '#101114', ink = light ? '#0E0F12' : '#FFFFFF';
  return `<svg class="case" viewBox="0 0 300 600" role="img" aria-label="Funda TAP con skin ${esc(s.n)}">
  <rect x="4" y="4" width="292" height="592" rx="56" fill="${base}"/>
  <rect x="18" y="18" width="264" height="564" rx="44" fill="${s.c}"/>
  <rect x="30" y="30" width="122" height="128" rx="32" fill="${base}"/>
  <g fill="#1b1c20" stroke="#34353c" stroke-width="3"><circle cx="64" cy="66" r="21"/><circle cx="64" cy="122" r="21"/><circle cx="120" cy="94" r="21"/></g>
  <circle cx="150" cy="300" r="66" fill="${base}"/><circle cx="150" cy="300" r="54" fill="none" stroke="${ink}" stroke-opacity=".28" stroke-width="5"/>
  <circle cx="150" cy="468" r="20" fill="none" stroke="${ink}" stroke-opacity=".3" stroke-width="2"/><circle cx="150" cy="468" r="7" fill="${ink}"/>
  <text x="150" y="536" text-anchor="middle" font-family="Inter Tight,Inter,sans-serif" font-weight="700" font-size="22" letter-spacing="-.5" fill="${ink}">TAP</text></svg>`;
}

/* ---------- vistas ---------- */
const V = {};
V.inicio = () => {
  const k = UI.skin ?? 0;
  return `<section class="hero"><div class="wrap">
  <div><h1>Your identity.<br>Your connections.</h1>
    <p class="lead">Una funda premium para iPhone. Con un toque, la otra persona ve tu Instagram, tu LinkedIn o lo que tú elijas, sin instalar nada. Y tú recuerdas a quién conociste, dónde y de qué hablasteis.</p>
    <div class="row"><a class="btn acc" href="#registro">Crear mi TAP gratis</a><a class="btn sec" href="#escanear">Probar un toque</a></div>
    <p class="small mute" style="margin-top:14px">El perfil y la agenda son gratis y funcionan con QR. La funda es opcional.</p></div>
  <div><div class="heroart" id="heroArt">${caseSVG(k)}</div>
    <div class="swatches" role="group" aria-label="Elegir skin">${SKINS.map((s, i) => `<button type="button" class="sw ${i === k ? 'on' : ''}" style="background:${s.c}" data-act="skin" data-i="${i}" aria-label="${esc(s.n)}"></button>`).join('')}</div>
    <p class="small mute" style="text-align:center;margin-top:8px" id="skinName">Skin ${esc(SKINS[k].n)} · base con NFC y MagSafe</p></div>
  </div></section>

  <section class="band dark"><div class="wrap">
    <h2>Pedir un Instagram en una discoteca no debería ser una conversación aparte.</h2>
    <div class="grid2" style="margin-top:32px">
      <div class="step"><h3>Sin TAP</h3><p class="mute" style="margin-top:8px">Deletrear el usuario a gritos. Buscarlo. Elegir la cuenta equivocada. Al día siguiente, no recordar quién era ni de qué hablasteis.</p></div>
      <div class="step" style="background:#fff;color:var(--ink)"><h3>Con TAP</h3><p style="margin-top:8px;color:#3d3e44">Acerca su móvil a tu funda. Ve tu perfil. Te guarda, te devuelve el suyo si quiere, y los dos sabéis después dónde os conocisteis.</p></div>
    </div></div></section>

  <section class="band"><div class="wrap">
    <h2>Tres gestos. Ninguna app que instalar.</h2>
    <div class="steps">
      <div class="step"><div class="n">1</div><h3>Acerca</h3><p class="mute">El móvil de la otra persona lee la funda por NFC, o escanea tu QR. Se abre tu perfil en el navegador.</p></div>
      <div class="step"><div class="n">2</div><h3>Elige qué ve</h3><p class="mute">Social, Night o Business. Cambia solo según tu horario, o a mano en un toque. El chip nunca se reprograma.</p></div>
      <div class="step"><div class="n">3</div><h3>Recuerda</h3><p class="mute">Guarda a quien conoces con lugar, evento y una nota. TAP te recuerda hacer el seguimiento.</p></div>
    </div></div></section>

  <section class="band" style="background:var(--stone)"><div class="wrap">
    <h2>Una identidad, tres formas de presentarte.</h2>
    <p class="lead mute">Cada bloque se enciende o se apaga por modo. Night oculta siempre tu apellido, tu ciudad y tu contacto directo.</p>
    <div class="grid3" style="margin-top:32px">${['social', 'night', 'business'].map(v => `<div><p style="font-weight:600;margin-bottom:10px"><span class="dot ${v}"></span> ${VIEWS[v].n}</p><div class="phone"><div class="scr" style="max-height:520px">${profileHTML(S.me.name ? S.me : PEOPLE.marcos, v, {preview:true})}</div></div></div>`).join('')}</div>
  </div></section>

  <section class="band acc"><div class="wrap grid2" style="align-items:center">
    <div><h2>Tu memoria de personas.</h2><p class="lead">La agenda del móvil guarda un número. LinkedIn guarda un cargo. TAP guarda el contexto: dónde, cuándo, de qué hablasteis y qué quedó pendiente. Funciona también con gente que no tiene TAP.</p>
      <a class="btn" style="background:#fff;color:var(--ink);margin-top:24px" href="#contactos">Ver la agenda de ejemplo</a></div>
    <div class="card" style="color:var(--ink);max-width:440px;justify-self:center;width:100%">
      <div class="row">${avatar({name:'Marcos Ibáñez'}, 'md')}<div><b style="font-size:18px">Marcos Ibáñez</b><p class="mute small">Cofundador y CEO · Pagora</p></div></div>
      <div class="row" style="margin-top:14px"><span class="tag">Business</span><span class="tag acc">Startup Night Madrid</span><span class="tag warn">Seguimiento</span></div>
      <p style="margin-top:14px">“Busca diseñador para rehacer el onboarding. Enviarle portfolio.”</p>
      <p class="small mute" style="margin-top:12px">${I('bell')} Recordatorio: mañana</p></div>
  </div></section>

  <section class="band"><div class="wrap grid2">
    <div><h2>La funda, por capas.</h2><p class="lead mute">Primero tiene que ser una funda que quieras llevar. Después, todo lo demás.</p>
      <div class="layers">
        <div class="layer"><span class="k">1</span><div><b>Base protectora</b><span class="mute small">Policarbonato rígido y bumper de TPU. Borde elevado en cámara y pantalla. Anillo magnético para accesorios MagSafe.</span></div></div>
        <div class="layer"><span class="k">2</span><div><b>NFC fijo, con ferrita</b><span class="mute small">En el tercio inferior, fuera de la zona de carga. Se lee desde fuera, no desde tu propio iPhone. Bloqueado de fábrica para que nadie lo reescriba.</span></div></div>
        <div class="layer"><span class="k">3</span><div><b>Skin intercambiable</b><span class="mute small">Placa fina sin electrónica, con ventana sobre el anillo. Se fija con pestañas a presión. Cambias de estilo sin cambiar de funda.</span></div></div>
      </div>
      <p class="small mute" style="margin-top:14px">Lectura con la skin puesta, carga inalámbrica y retención: pendientes de validar con prototipos físicos.</p></div>
    <div><h2>Privacidad sin letra pequeña.</h2>
      <div class="layers">
        <div class="layer"><span class="k">${I('shield')}</span><div><b>Escanear no comparte nada tuyo</b><span class="mute small">Ver un perfil no revela quién eres. No existe “quién ha visto tu perfil”.</span></div></div>
        <div class="layer"><span class="k">${I('send')}</span><div><b>La reciprocidad es voluntaria</b><span class="mute small">Solo envías tu perfil si tú quieres, y la otra persona decide si lo guarda.</span></div></div>
        <div class="layer"><span class="k">${I('check')}</span><div><b>Tú decides cada bloque</b><span class="mute small">Visibilidad por sección y por modo. Contacto directo oculto por defecto.</span></div></div>
        <div class="layer"><span class="k">${I('dl')}</span><div><b>Tus datos son tuyos</b><span class="mute small">Exporta o borra todo en cualquier momento. Servidores en la UE y diseño según el RGPD.</span></div></div>
      </div></div>
  </div></section>

  <section class="band dark"><div class="wrap row between">
    <div><h2>Empieza gratis. La funda, cuando quieras.</h2><p class="mute" style="margin-top:10px">Perfil, QR y agenda gratis. TAP Case desde 59 €.</p></div>
    <div class="row"><a class="btn" style="background:#fff;color:var(--ink)" href="#registro">Crear mi TAP</a><a class="btn sec" style="background:transparent;color:#fff;border-color:#3a3b42" href="#precios">Ver precios</a></div>
  </div></section>
  <footer class="foot"><div class="wrap row between"><span class="logo" style="font-size:18px">TAP<i></i></span><span>Prototipo de producto · ${new Date().getFullYear()} · <a href="#privacidad">Privacidad</a> · <a href="#estado">Estado del prototipo</a></span></div></footer>`;
};

function handleCheck(h) {
  if (!h) return {ok:false, m:'Elige un nombre de usuario.'};
  if (!/^[a-z0-9._]{3,24}$/.test(h)) return {ok:false, m:'De 3 a 24 caracteres: minúsculas, números, punto o guion bajo.'};
  if (TAKEN.includes(h) && h !== S.me.handle) return {ok:false, m:`@${h} no está disponible.`};
  return {ok:true, m:`${BASE}/@${h} está libre.`};
}
V.registro = () => {
  const r = UI.reg;
  if (r && r.sent) return `<div class="wrap onb"><h1 style="font-size:36px">Revisa tu correo</h1><p class="mute" style="margin-top:10px">Te hemos enviado un enlace de acceso a <b>${esc(r.email)}</b>. Caduca en 15 minutos.</p>
    <div class="card flat" style="margin-top:24px"><p class="small mute">En el prototipo no se envía ningún email.</p><button class="btn acc wide" style="margin-top:12px" data-act="magic">Abrir el enlace (simulado)</button></div>
    <button class="btn ghost" style="margin-top:12px" data-act="regback">Usar otro email</button></div>`;
  return `<div class="wrap onb"><h1 style="font-size:40px">Crea tu TAP</h1><p class="mute" style="margin-top:10px">Sin contraseñas. Te enviamos un enlace para entrar.</p>
  <form id="regForm" class="stack" style="margin-top:28px" novalidate>
    <label class="f"><span>Email</span><input class="in" id="regEmail" type="email" autocomplete="email" placeholder="tu@email.com" value="${esc(r?.email || '')}"></label>
    <label class="f"><span>Tu enlace</span><div class="pre"><b>${BASE}/@</b><input class="in" id="regHandle" autocomplete="off" autocapitalize="none" placeholder="tunombre" value="${esc(r?.handle || '')}"></div><div id="hcMsg" class="hint">Será tu URL permanente. Podrás cambiarla una vez al mes.</div></label>
    <div id="regErr" class="errmsg" role="alert"></div>
    <button class="btn acc wide" type="submit">Enviarme el enlace de acceso</button>
  </form>
  <div class="row" style="margin:20px 0;color:var(--mute);font-size:13px"><span style="flex:1;height:1px;background:var(--line)"></span>o<span style="flex:1;height:1px;background:var(--line)"></span></div>
  <div class="stack"><button class="btn sec wide" data-act="oauth">Continuar con Apple</button><button class="btn sec wide" data-act="oauth">Continuar con Google</button></div>
  <p class="small mute" style="margin-top:20px">Al continuar aceptas los términos y la política de privacidad. Edad mínima: 14 años. Night y “Qué busco” solo para mayores de 18.</p>
  <p class="small" style="margin-top:12px"><a href="#panel">Saltar y ver la cuenta de demostración</a></p></div>`;
};

V.onboarding = () => {
  const s = UI.ob, me = S.me;
  const prog = `<div class="prog">${[1, 2, 3].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (s === 1) body = `<h1 style="font-size:34px">Así te verán al tocar tu funda</h1><p class="mute" style="margin-top:8px">Solo lo básico. Lo demás, cuando quieras.</p>
    <div class="stack" style="margin-top:24px">
      <div class="uploader">${avatar(me, 'md')}<label class="btn sec sm" for="obPhoto">Subir foto<input type="file" id="obPhoto" accept="image/*" data-photo="me.photo"></label>${me.photo ? '<button class="btn ghost sm" data-act="nophoto">Quitar</button>' : ''}</div>
      <label class="f"><span>Nombre</span><input class="in" id="obName" data-bind="me.name" value="${esc(me.name)}" placeholder="Alex García" autocomplete="name"></label>
      <label class="f"><span>Una frase que te represente</span><input class="in" id="obTag" data-bind="me.tagline" maxlength="80" value="${esc(me.tagline)}" placeholder="Diseño cosas que se entienden a la primera."></label>
      <div class="chips">${['Siempre con un plan a medias.', 'Hablo de música hasta que me paras.', 'Construyendo algo, pregúntame.'].map(t => `<button type="button" class="chip" data-act="obtag" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    </div>`;
  if (s === 2) body = `<h1 style="font-size:34px">¿Qué quieres compartir?</h1><p class="mute" style="margin-top:8px">Solo tu usuario. Puedes dejarlo vacío.</p>
    <div class="stack" style="margin-top:24px">
      <label class="f"><span>Instagram</span><div class="pre"><b>@</b><input class="in" id="obIg" data-bind="me.social.instagram" value="${esc(me.social.instagram)}" autocapitalize="none"></div></label>
      <label class="f"><span>TikTok</span><div class="pre"><b>@</b><input class="in" id="obTt" data-bind="me.social.tiktok" value="${esc(me.social.tiktok)}" autocapitalize="none"></div></label>
      <label class="f"><span>LinkedIn</span><div class="pre"><b>in/</b><input class="in" id="obIn" data-bind="me.pro.linkedin" value="${esc(me.pro.linkedin)}" autocapitalize="none"></div></label>
    </div>`;
  if (s === 3) body = `<h1 style="font-size:34px">¿Cómo te presentas por defecto?</h1><p class="mute" style="margin-top:8px">Podrás programar cambios por horario más adelante.</p>
    ${['social', 'business'].map(v => `<button type="button" class="opt ${S.mode.def === v ? 'on' : ''}" data-act="obmode" data-v="${v}"><span class="dot ${v}"></span><span><b>${VIEWS[v].n}</b><span class="mute small" style="display:block">${v === 'social' ? 'Redes, sobre mí y rompehielos.' : 'Empresa, servicios, proyectos y contacto profesional.'}</span></span></button>`).join('')}
    <label class="f" style="margin-top:22px"><span>¿Ya tienes una funda TAP? (opcional)</span><input class="in" id="obCase" placeholder="Código de la tarjeta, p. ej. K7M2QX" autocapitalize="characters"></label>
    <p class="hint">También puedes activarla después desde Ajustes.</p>`;
  return `<div class="wrap onb">${prog}${body}<div id="obErr" class="errmsg" role="alert"></div>
    <div class="row between" style="margin-top:28px">${s > 1 ? '<button class="btn ghost" data-act="obprev">Atrás</button>' : '<span></span>'}<button class="btn acc" data-act="obnext">${s === 3 ? 'Terminar' : 'Continuar'}</button></div></div>`;
};

function modeHero() {
  const v = activeView();
  return `<div class="modehero ${v === 'social' ? '' : v}"><div><p style="opacity:.8;font-size:15px">Si alguien toca tu funda ahora, verá</p><div class="big" style="margin-top:8px">${VIEWS[v].n}</div><p style="opacity:.8;font-size:14px;margin-top:10px">${esc(modeReason())}</p></div>
  <div class="row"><div class="seg" role="group" aria-label="Cambiar modo">${Object.keys(VIEWS).map(k => `<button type="button" class="${k === v ? 'on' : ''}" data-act="setview" data-v="${k}">${VIEWS[k].n}</button>`).join('')}</div>
  <a class="btn sm" style="background:rgba(255,255,255,.16)" href="#perfil" data-act="pvset" data-v="${v}">Vista previa</a><a class="btn sm" style="background:rgba(255,255,255,.16)" href="#modos">Programar</a></div></div>`;
}
function remList(limit) {
  const L = S.contacts.filter(c => c.rem && !c.rem.done && c.rem.date).sort((a, b) => a.rem.date.localeCompare(b.rem.date)).slice(0, limit || 99);
  if (!L.length) return `<div class="empty"><h3>Nada pendiente</h3><p>Cuando guardes a alguien puedes pedir que te lo recordemos.</p></div>`;
  return `<div class="list">${L.map(c => { const n = dayDiff(c.rem.date); return `<div class="li" data-act="opencontact" data-id="${c.id}" role="button" tabindex="0">${avatar(c)}<span class="t"><b>${esc(c.rem.text || 'Seguimiento con ' + c.name)}</b><span>${esc(c.name)} · ${esc(c.event || c.place || c.cat)}</span></span><span class="tag ${n < 0 ? 'bad' : n === 0 ? 'warn' : ''}">${n < 0 ? 'Vencido ' + rel(c.rem.date) : rel(c.rem.date)}</span><button type="button" class="icobtn" data-act="remdone" data-id="${c.id}" aria-label="Marcar como hecho" title="Hecho">${I('check')}</button></div>`; }).join('')}</div>`;
}
function eventCard() {
  const e = S.event;
  if (e && e.until > Date.now()) {
    const n = S.contacts.filter(c => c.event === e.name && c.created >= e.start).length;
    return `<div class="card"><div class="row between"><div><p class="small mute">Estás en</p><h3 style="margin-top:2px">${esc(e.name)}</h3><p class="mute small">${esc(e.place || 'Sin lugar')} · termina a las ${hm(new Date(e.until))}</p></div><span class="kpi">${n}</span></div>
      <p class="small mute" style="margin-top:8px">Todo lo que guardes ahora queda etiquetado con este evento y lugar.</p><button class="btn sec sm" style="margin-top:12px" data-act="evend">Terminar</button></div>`;
  }
  return `<div class="card"><h3>Estoy en…</h3><p class="mute small" style="margin-top:4px">Activa un evento y lo que guardes hoy quedará agrupado con lugar y fecha. Dura 12 horas.</p>
    <div class="grid2" style="margin-top:12px;gap:10px"><input class="in" id="evName" placeholder="Startup Night Madrid" aria-label="Nombre del evento"><input class="in" id="evPlace" placeholder="Lugar (opcional)" aria-label="Lugar"></div>
    <div class="row" style="margin-top:10px">${S.events.slice(0, 3).map(x => `<button type="button" class="chip" data-act="evpick" data-t="${esc(x)}">${esc(x)}</button>`).join('')}<span class="grow" style="flex:1"></span><button class="btn sm" data-act="evstart">Activar</button></div></div>`;
}
function reqList() {
  if (!S.requests.length) return `<div class="empty"><h3>Bandeja vacía</h3><p>Cuando alguien te envíe su perfil tras tocar tu funda, aparecerá aquí. Tú decides si lo guardas.</p></div>`;
  return `<div class="list">${S.requests.map(r => `<div class="li" style="cursor:default;align-items:flex-start;flex-wrap:wrap">${avatar(r)}<span class="t" style="flex:1 1 200px"><b>${esc(r.name)} <span class="tag ${r.kind === 'tap' ? 'acc' : ''}" style="margin-left:4px">${r.kind === 'tap' ? 'Perfil TAP · ' + VIEWS[r.mode].n : 'Tarjeta exprés'}</span></b>
    <span style="white-space:normal">${esc([r.ig && '@' + r.ig, r.phone, r.role].filter(Boolean).join(' · '))}</span>${r.msg ? `<span style="white-space:normal;color:var(--ink);margin-top:4px">“${esc(r.msg)}”</span>` : ''}<span class="small">${esc(r.via === 'toque' ? 'Tras un toque a tu funda' : 'Desde tu QR')} · ${new Date(r.at).toLocaleString('es-ES', {weekday:'short', hour:'2-digit', minute:'2-digit'})}</span></span>
    <span class="row" style="flex:1 1 100%;justify-content:flex-end"><button class="btn ghost sm" data-act="reqblock" data-id="${r.id}">Bloquear</button><button class="btn sec sm" data-act="reqignore" data-id="${r.id}">Ignorar</button><button class="btn sm" data-act="reqok" data-id="${r.id}">Guardar</button></span></div>`).join('')}</div>`;
}
V.panel = () => {
  const wk = S.contacts.filter(c => dayDiff(c.met) >= -7).length, pend = S.contacts.filter(c => c.rem && !c.rem.done).length;
  const dev = S.devices[0];
  return `<div class="wrap page"><div class="ph"><div><h1>Hola${S.me.name ? ', ' + esc(S.me.name.split(' ')[0]) : ''}</h1><p>${new Date().toLocaleDateString('es-ES', {weekday:'long', day:'numeric', month:'long'})}</p></div><a class="btn sec" href="#perfil">Ver mi perfil público</a></div>
  <div class="dgrid"><div class="stack">${modeHero()}${eventCard()}
    <p class="sec-t">Te han enviado su perfil · ${S.requests.length}</p>${reqList()}
    <p class="sec-t">Seguimientos</p>${remList(5)}
  </div>
  <div class="stack">
    <div class="card"><h3>Tu enlace</h3><p class="mute small" style="margin-top:4px;word-break:break-all">${esc(meUrl())}</p>
      <div class="row" style="margin-top:14px;align-items:flex-start"><div class="qr" data-qr="https://${esc(meUrl())}" aria-label="Código QR de tu perfil"></div>
      <div class="stack" style="flex:1;min-width:140px"><button class="btn sec sm wide" data-act="copylink">${I('copy')}Copiar enlace</button><button class="btn sec sm wide" data-act="vcard" data-h="${esc(S.me.handle)}" data-v="${activeView()}">${I('card')}Mi vCard</button></div></div>
      <p class="small mute" style="margin-top:12px">${dev ? `Tu funda apunta a <b>${CHIP}${esc(dev.code)}</b>. Esa dirección no cambia nunca; el servidor decide qué modo mostrar.` : 'Aún no has activado ninguna funda. El QR funciona igual.'}</p></div>
    <div class="card"><h3>Últimos 7 días</h3><div class="grid3" style="margin-top:14px;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))">
      <div><div class="kpi">${wk}</div><p class="small mute">personas nuevas</p></div><div><div class="kpi">${pend}</div><p class="small mute">seguimientos</p></div>
      <div><div class="kpi">${S.priv.counter ? S.visits : '—'}</div><p class="small mute">${S.priv.counter ? 'visitas al perfil' : 'contador apagado'}</p></div></div>
      <p class="small mute" style="margin-top:12px">Las visitas son un total anónimo. TAP no guarda quién te ha visto.</p>
      <button class="btn ghost sm" style="margin-top:6px;padding:0" data-act="digest">Ver el resumen semanal por email ${I('chev')}</button></div>
    <div><p class="sec-t" style="margin-top:4px">Recientes</p><div class="list">${[...S.contacts].sort((a, b) => b.met.localeCompare(a.met)).slice(0, 4).map(cItem).join('') || '<div class="li">Aún no has guardado a nadie.</div>'}</div><a class="btn ghost sm" href="#contactos" style="margin-top:8px">Ver todos ${I('chev')}</a></div>
  </div></div></div>`;
};

function chipEd(path, items, ph) {
  return `<div class="chips">${items.map((t, i) => `<span class="chip static">${esc(t)}<button type="button" class="x" data-act="chipdel" data-p="${path}" data-i="${i}" aria-label="Quitar ${esc(t)}">×</button></span>`).join('')}</div>
  <input class="in" data-chipin="${path}" id="ci-${path.replace(/\./g, '-')}" placeholder="${esc(ph)}" aria-label="${esc(ph)}"><p class="hint" style="margin-top:-8px">Escribe y pulsa Intro.</p>`;
}
function visRow(k) {
  return `<div class="vrow"><label>${tg(`data-bind="me.vis.social.${k}" data-pv="1"`, S.me.vis.social[k], 'Visible en Social')} Visible en Social${NIGHT_OFF.includes(k) ? '' : ' y Night'}</label><label>${tg(`data-bind="me.vis.business.${k}" data-pv="1"`, S.me.vis.business[k], 'Visible en Business')} Visible en Business</label></div>`;
}
function edSec(k, title, body) {
  const vs = k === 'header' ? '<span class="vmini on">Siempre</span>' : `<span class="vmini ${S.me.vis.social[k] ? 'on' : ''}">S</span><span class="vmini ${S.me.vis.business[k] ? 'on' : ''}">B</span>`;
  return `<details class="ed" data-sec="${k}" ${UI.open.has(k) ? 'open' : ''}><summary>${esc(title)}<span class="vis">${vs}</span></summary><div class="body">${k === 'header' ? '' : visRow(k)}${body}</div></details>`;
}
const inp = (path, label, o = {}) => `<label class="f"><span>${esc(label)}</span>${o.pre ? `<div class="pre"><b>${esc(o.pre)}</b>` : ''}<input class="in" id="f-${path.replace(/\./g, '-')}" data-bind="${path}" data-pv="1" value="${esc(getPath(S, path))}" placeholder="${esc(o.ph || '')}" ${o.max ? `maxlength="${o.max}"` : ''} autocapitalize="${o.pre ? 'none' : 'sentences'}">${o.pre ? '</div>' : ''}${o.hint ? `<p class="hint">${esc(o.hint)}</p>` : ''}</label>`;
V.editor = () => {
  const me = S.me, pv = UI.pv || activeView();
  const lib = PHRASES[UI.icecat] || [];
  return `<div class="wrap page"><div class="ph"><div><h1>Tu perfil</h1><p>Edita cada bloque y decide en qué modo aparece. Los cambios se guardan solos.</p></div><a class="btn sec" href="#modos">Modos y horario</a></div>
  <div class="editor"><div>
    ${edSec('header', 'Cabecera', `<div class="uploader">${avatar(me, 'md')}<label class="btn sec sm" for="edPhoto">${me.photo ? 'Cambiar foto' : 'Subir foto'}<input type="file" id="edPhoto" accept="image/*" data-photo="me.photo"></label>${me.photo ? '<button class="btn ghost sm" data-act="nophoto">Quitar</button>' : ''}</div>
      ${inp('me.name', 'Nombre', {ph:'Tu nombre', max:40, hint:'En Night solo se muestra tu nombre de pila.'})}${inp('me.tagline', 'Frase personal', {ph:'Una línea sobre ti', max:80})}${inp('me.city', 'Ciudad (opcional)', {ph:'Madrid', hint:'Nunca se muestra en Night.'})}
      <div><span style="font-size:14px;font-weight:500">Color de portada</span><div class="swatches" style="justify-content:flex-start;margin-top:8px">${COLORS.map(c => `<button type="button" class="sw ${me.color === c ? 'on' : ''}" style="background:${c}" data-act="color" data-c="${c}" aria-label="Color ${c}"></button>`).join('')}</div></div>`)}
    ${edSec('social', 'Redes sociales', SOC.map(s => inp('me.social.' + s.k, s.n, {pre:'@'})).join(''))}
    ${edSec('about', 'Sobre mí', `<label class="f"><span>Descripción</span><textarea class="in" id="f-about" data-bind="me.about" data-pv="1" maxlength="280" placeholder="Dos o tres frases bastan.">${esc(me.about)}</textarea></label><div><span style="font-size:14px;font-weight:500;display:block;margin-bottom:8px">Intereses</span>${chipEd('me.interests', me.interests, 'Añadir interés')}</div>`)}
    ${edSec('ice', 'Rompehielos', `<div class="list">${me.icebreakers.map((t, i) => `<div class="li" style="cursor:default"><span class="t"><b style="font-weight:500">${esc(t)}</b></span><button type="button" class="icobtn" data-act="chipdel" data-p="me.icebreakers" data-i="${i}" aria-label="Quitar">${I('close')}</button></div>`).join('') || '<div class="li" style="cursor:default"><span class="mute">Aún no tienes frases. Elige de la biblioteca o escribe la tuya.</span></div>'}</div>
      <div class="scroll"><div class="chips">${Object.keys(PHRASES).map(c => `<button type="button" class="chip ${UI.icecat === c ? 'on' : ''}" data-act="icecat" data-c="${c}">${c}</button>`).join('')}</div></div>
      <div class="list">${lib.map(t => `<button type="button" class="li" data-act="iceadd" data-t="${esc(t)}" ${me.icebreakers.includes(t) ? 'disabled style="opacity:.45"' : ''}><span class="t"><b style="font-weight:500">${esc(t)}</b></span>${I('plus')}</button>`).join('')}</div>
      <input class="in" data-chipin="me.icebreakers" id="ci-ice" maxlength="120" placeholder="Escribe tu propia frase y pulsa Intro"><p class="hint" style="margin-top:-8px">Máximo 3 frases visibles. Se muestran de una en una.</p>`)}
    ${edSec('seeking', 'Qué busco (opcional, 18+)', `<label class="f"><span>Por aquí para…</span><select class="in" id="f-seeking" data-bind="me.seeking" data-pv="1">${SEEKING.map(o => `<option value="${esc(o)}" ${me.seeking === o ? 'selected' : ''}>${o || 'Prefiero no decirlo'}</option>`).join('')}</select><p class="hint">Desactivado por defecto. TAP no es una app de citas: esto solo da pistas para empezar a hablar.</p></label>`)}
    ${edSec('pro', 'Profesional', `${inp('me.pro.company', 'Empresa')}${inp('me.pro.role', 'Cargo o profesión')}<label class="f"><span>Qué haces</span><textarea class="in" id="f-what" data-bind="me.pro.what" data-pv="1" maxlength="200">${esc(me.pro.what)}</textarea></label>
      <div><span style="font-size:14px;font-weight:500;display:block;margin-bottom:8px">Servicios</span>${chipEd('me.pro.services', me.pro.services, 'Añadir servicio')}</div>${inp('me.pro.web', 'Web', {pre:'https://'})}${inp('me.pro.linkedin', 'LinkedIn', {pre:'in/'})}${inp('me.pro.email', 'Email profesional', {ph:'tu@empresa.com'})}`)}
    ${edSec('projects', 'Proyectos', `${me.projects.map((p, i) => `<div class="card flat" style="padding:14px;display:grid;gap:10px">${inp(`me.projects.${i}.t`, 'Título')}${inp(`me.projects.${i}.d`, 'Descripción corta')}${inp(`me.projects.${i}.u`, 'Enlace', {pre:'https://'})}<button type="button" class="btn ghost sm" data-act="projdel" data-i="${i}" style="justify-self:start">Quitar proyecto</button></div>`).join('')}
      ${me.projects.length < 4 ? '<button type="button" class="btn sec sm" data-act="projadd" style="justify-self:start">' + I('plus') + 'Añadir proyecto</button>' : '<p class="hint">Máximo 4 proyectos.</p>'}`)}
    ${edSec('opps', 'Oportunidades', `<div><span style="font-size:14px;font-weight:500;display:block;margin-bottom:8px">Ofrezco</span>${chipEd('me.offers', me.offers, 'Añadir lo que ofreces')}</div><div><span style="font-size:14px;font-weight:500;display:block;margin-bottom:8px">Busco</span>${chipEd('me.seeks', me.seeks, 'Añadir lo que buscas')}</div>`)}
    ${edSec('contact', 'Contacto directo', `<p class="small" style="padding:10px 12px;border-radius:10px;background:#FEF0C7;color:var(--warn)">Cualquiera que toque tu funda podrá verlo en los modos donde lo actives. En Night está siempre oculto.</p>${inp('me.contact.whatsapp', 'WhatsApp', {ph:'+34 …'})}${inp('me.contact.email', 'Email', {ph:'tu@email.com'})}${inp('me.contact.phone', 'Teléfono', {ph:'+34 …'})}`)}
  </div>
  <div class="pv"><div class="row between" style="margin-bottom:12px"><div class="seg" role="group" aria-label="Vista previa">${Object.keys(VIEWS).map(k => `<button type="button" class="${k === pv ? 'on' : ''}" data-act="pv" data-v="${k}">${VIEWS[k].n}</button>`).join('')}</div><a class="btn ghost sm" href="#perfil">Abrir ${I('chev')}</a></div>
    <div class="phone"><div class="scr"><div class="ppwrap ${pv === 'night' ? 'night' : ''}" id="pv">${profileHTML(me, pv, {preview:true})}</div></div></div></div>
  </div></div>`;
};
function refreshPv() { const el = $('#pv'); if (!el) return; const pv = UI.pv || activeView(); el.className = 'ppwrap ' + (pv === 'night' ? 'night' : ''); el.innerHTML = profileHTML(S.me, pv, {preview:true}); }

function weekBars() {
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  return DAYS.map(([d, l], i) => {
    const runs = []; const t = new Date(mon); t.setDate(mon.getDate() + i);
    for (let s = 0; s < 96; s++) { const x = new Date(t); x.setMinutes(s * 15); const v = schedView(x); const last = runs[runs.length - 1]; if (last && last.v === v) last.n++; else runs.push({v, n:1}); }
    return `<div class="wk"><span>${l}</span><div class="trk">${runs.map(r => `<i style="width:${r.n / 96 * 100}%;background:${VIEWS[r.v].col}" title="${VIEWS[r.v].n}"></i>`).join('')}</div></div>`;
  }).join('') + `<div class="wk ax"><span></span><div class="trk" style="background:none"><b style="left:0">0h</b><b style="left:25%">6h</b><b style="left:50%">12h</b><b style="left:75%">18h</b><b style="left:100%">24h</b></div></div>`;
}
V.modos = () => {
  const m = S.mode;
  return `<div class="wrap page"><div class="ph"><div><h1>Modos</h1><p>Una sola URL en tu funda. El servidor decide qué perfil enseñar según el modo activo.</p></div></div>
  <div class="dgrid"><div class="stack">${modeHero()}
    <div class="card"><div class="row between"><div><h3>Programación</h3><p class="mute small" style="margin-top:4px">Si cambias de modo a mano, se respeta hasta el siguiente cambio programado.</p></div>${tg('data-bind="me-sched" id="schedOn"', m.schedOn, 'Programación activa')}</div>
      <div class="${m.schedOn ? '' : 'hide'}" style="margin-top:16px">
        ${m.rules.map(r => `<div class="card flat" style="padding:14px;margin-top:10px"><div class="row between"><select class="in" style="width:auto" data-rule="${r.id}" data-f="view" aria-label="Modo">${['social', 'night', 'business'].map(v => `<option value="${v}" ${r.view === v ? 'selected' : ''}>${VIEWS[v].n}</option>`).join('')}</select>
          <span class="row" style="gap:6px"><input class="in" type="time" style="width:auto" value="${r.from}" data-rule="${r.id}" data-f="from" aria-label="Desde"> a <input class="in" type="time" style="width:auto" value="${r.to}" data-rule="${r.id}" data-f="to" aria-label="Hasta"></span>
          <button type="button" class="icobtn" data-act="ruledel" data-id="${r.id}" aria-label="Borrar regla">${I('close')}</button></div>
          <div class="chips" style="margin-top:10px">${DAYS.map(([d, l]) => `<button type="button" class="chip ${r.days.includes(d) ? 'on' : ''}" style="min-width:40px;justify-content:center" data-act="ruleday" data-id="${r.id}" data-d="${d}" aria-pressed="${r.days.includes(d)}">${l}</button>`).join('')}</div>
          ${toMin(r.from) > toMin(r.to) ? '<p class="hint">Cruza la medianoche: termina al día siguiente.</p>' : ''}${r.from === r.to ? '<p class="errmsg">Inicio y fin iguales: esta regla no se aplica nunca.</p>' : ''}${!r.days.length ? '<p class="errmsg">Elige al menos un día.</p>' : ''}</div>`).join('')}
        <div class="row" style="margin-top:12px"><button class="btn sec sm" data-act="ruleadd">${I('plus')}Añadir franja</button><span class="grow" style="flex:1"></span><label class="row small" style="gap:8px">Resto del tiempo <select class="in" style="width:auto" id="defMode" data-bind="mode.def" aria-label="Modo por defecto">${['social', 'night', 'business'].map(v => `<option value="${v}" ${m.def === v ? 'selected' : ''}>${VIEWS[v].n}</option>`).join('')}</select></label></div>
        <p class="sec-t">Tu semana</p><div class="week">${weekBars()}</div>
        <div class="row small mute" style="margin-top:10px">${Object.keys(VIEWS).map(k => `<span><span class="dot" style="background:${VIEWS[k].col}"></span> ${VIEWS[k].n}</span>`).join('')}</div>
      </div></div>
  </div><div class="stack">
    <div class="card"><h3>Qué ve cada modo</h3><p class="mute small" style="margin-top:4px">Night hereda Social, pero oculta siempre apellido, ciudad, datos profesionales y contacto.</p>
      <div style="overflow-x:auto;margin-top:10px"><table><thead><tr><th>Bloque</th><th class="c">Social</th><th class="c">Night</th><th class="c">Business</th></tr></thead><tbody>
      ${BLOCKS.map(b => `<tr><td>${esc(b.n)}</td><td class="c">${tg(`data-bind="me.vis.social.${b.k}"`, S.me.vis.social[b.k], b.n + ' en Social')}</td><td class="c">${NIGHT_OFF.includes(b.k) ? '<span class="mute small">Oculto</span>' : S.me.vis.social[b.k] ? I('check') : '<span class="mute">—</span>'}</td><td class="c">${tg(`data-bind="me.vis.business.${b.k}"`, S.me.vis.business[b.k], b.n + ' en Business')}</td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="card flat"><h3>Atajo en tu iPhone</h3><p class="mute small" style="margin-top:6px">En producción: añade “Cambiar modo” a tu pantalla de inicio desde Safari (Compartir → Añadir a pantalla de inicio) y cambia de modo en un toque.</p></div>
  </div></div></div>`;
};

V.perfil = () => {
  const v = UI.pv || activeView();
  return `<div class="ppwrap ${v === 'night' ? 'night' : ''}"><div class="ppbar"><a class="btn ghost sm" href="#panel" style="${v === 'night' ? 'color:#fff' : ''}">${I('back')}Panel</a>
    <div class="seg" role="group" aria-label="Modo">${Object.keys(VIEWS).map(k => `<button type="button" class="${k === v ? 'on' : ''}" data-act="pv" data-v="${k}">${VIEWS[k].n}</button>`).join('')}</div></div>
    <div class="ppbar" style="padding-top:0"><span>${v === activeView() ? 'Esto es lo que verá quien toque tu funda ahora.' : 'Vista previa de un modo que no está activo.'}</span>${asSeg()}</div>
    ${profileHTML(S.me, v)}${ppFoot()}</div>`;
};
V.other = h => {
  const p = PEOPLE[h];
  if (!p) return `<div class="ppwrap"><div class="ppbar"><a class="btn ghost sm" href="#escanear">${I('back')}Escanear otra</a></div><div class="pp" style="padding:40px 24px;text-align:center"><h2 style="font-size:28px">Este perfil no existe</h2><p class="mute" style="margin-top:10px">Puede que su dueño lo haya eliminado o cambiado de nombre. Si tocaste una funda, el chip sigue funcionando: pídele que la vuelva a activar.</p><a class="btn acc" style="margin-top:20px" href="#inicio">Conocer TAP</a></div></div>`;
  const v = p.view;
  return `<div class="ppwrap ${v === 'night' ? 'night' : ''}"><div class="ppbar"><a class="btn ghost sm" href="#escanear" style="${v === 'night' ? 'color:#fff' : ''}">${I('back')}Escanear otra</a>${asSeg()}</div>
    <div class="ppbar" style="padding-top:0"><span>Vista de visitante · ${esc(p.name.split(' ')[0])} tiene activo el modo ${VIEWS[v].n}</span></div>${profileHTML(p, v)}${ppFoot()}</div>`;
};
V['sin-activar'] = () => `<div class="ppwrap"><div class="ppbar"><a class="btn ghost sm" href="#escanear">${I('back')}Volver</a></div><div class="pp" style="padding:36px 24px"><span class="logo" style="font-size:28px">TAP<i></i></span><h2 style="font-size:28px;margin-top:20px">Esta funda aún no tiene dueño</h2><p class="mute" style="margin-top:10px">¿Es tuya? Introduce el código de la tarjeta que venía en la caja para activarla. Sin ese código nadie puede reclamarla.</p>
  <a class="btn acc wide" style="margin-top:20px" href="#ajustes">Activar con mi código</a><p class="small mute" style="margin-top:14px">¿No es tuya? Puedes cerrar esta página. No se ha compartido nada.</p></div></div>`;
V.desactivada = () => `<div class="ppwrap"><div class="ppbar"><a class="btn ghost sm" href="#escanear">${I('back')}Volver</a></div><div class="pp" style="padding:36px 24px"><span class="logo" style="font-size:28px">TAP<i></i></span><h2 style="font-size:28px;margin-top:20px">Este TAP está desactivado</h2><p class="mute" style="margin-top:10px">Su dueño lo ha desactivado, por ejemplo por pérdida. No se muestra ningún dato.</p><a class="btn sec wide" style="margin-top:20px" href="#inicio">Qué es TAP</a></div></div>`;

V.escanear = () => {
  const T = [
    ['lucia', 'Lucía', 'Fiesta · tiene activo Night'], ['marcos', 'Marcos', 'Evento profesional · Business'], ['me', 'Tu propia funda', 'Lo que verían de ti ahora'],
    ['off', 'Funda desactivada', 'Caso límite: funda perdida'], ['new', 'Funda sin activar', 'Caso límite: recién salida de la caja'], ['gone', 'Perfil eliminado', 'Caso límite: cuenta borrada']];
  return `<div class="wrap page"><div class="ph"><div><h1>Simular un toque</h1><p>Así se vive desde el móvil de quien escanea. En el prototipo no se lee NFC real.</p></div></div>
  <div class="scan"><div><div class="stage" id="stage"><div class="ph1"></div><div class="ph2"></div><div class="wave"></div>
    <button type="button" class="notif" id="notif" data-act="opennotif"><span class="ap">NFC</span><span><b style="display:block;font-size:14px">Etiqueta NFC</b><span style="font-size:13px">Abrir “${BASE}” en Safari</span></span></button></div>
    <p class="small mute" style="margin-top:10px">En iPhone (XS o posterior) la lectura funciona sin app, pero aparece una notificación que hay que tocar. En Android con NFC activado se abre directamente. Si falla, el dueño enseña su QR.</p></div>
  <div><p class="sec-t" style="margin-top:0">¿Qué funda tocas?</p>${T.map(([k, n, d]) => `<button type="button" class="opt ${UI.scanT === k ? 'on' : ''}" data-act="scant" data-v="${k}"><span class="t" style="flex:1"><b>${esc(n)}</b><span class="mute small" style="display:block">${esc(d)}</span></span>${UI.scanT === k ? I('check') : ''}</button>`).join('')}
    <p class="sec-t">Quien escanea…</p>${asSeg()}
    <button class="btn acc wide" style="margin-top:20px" data-act="tap">Acercar los teléfonos</button></div></div></div>`;
};

function cItem(c) {
  const due = c.rem && !c.rem.done && dayDiff(c.rem.date) <= 0;
  return `<div class="li" data-act="opencontact" data-id="${c.id}" role="button" tabindex="0">${avatar(c)}<span class="t"><b>${esc(c.name)}</b><span>${esc([c.cat, c.event || c.place, rel(c.met)].filter(Boolean).join(' · '))}</span></span>${due ? `<span class="tag warn">${I('bell')}</span>` : ''}<span class="tag ${c.status === 'seguimiento' ? 'warn' : c.status === 'hecho' ? 'ok' : c.status === 'hablando' ? 'acc' : ''}">${STATUS[c.status]}</span></div>`;
}
function filtered() {
  const q = norm(UI.cq.trim());
  let L = S.contacts.filter(c => (UI.ccat === 'Todas' || c.cat === UI.ccat) && (UI.cst === 'all' || c.status === UI.cst) && (UI.cev === 'all' || c.event === UI.cev)
    && (!q || norm([c.name, c.note, c.place, c.event, c.tags.join(' '), c.company, c.role, c.cat].join(' ')).includes(q)));
  return L.sort((a, b) => UI.sort === 'name' ? a.name.localeCompare(b.name, 'es') : b.met.localeCompare(a.met) || b.created - a.created);
}
function contactList() {
  if (!S.contacts.length) return `<div class="empty"><h3>Tu agenda está vacía</h3><p>Guarda a alguien después de un toque, acepta un perfil de tu bandeja o añádelo a mano.</p><div class="row" style="justify-content:center"><button class="btn" data-act="cadd">${I('plus')}Añadir a mano</button><a class="btn sec" href="#escanear" style="margin-top:16px">Simular un toque</a></div></div>`;
  const L = filtered();
  if (!L.length) return `<div class="empty"><h3>Nadie coincide${UI.cq ? ` con «${esc(UI.cq)}»` : ''}</h3><p>Prueba con una palabra de la nota, el lugar o el evento.</p><button class="btn sec" data-act="cclear">Quitar filtros</button></div>`;
  if (UI.sort === 'name') return `<p class="small mute">${L.length} contactos</p><div class="list" style="margin-top:8px">${L.map(cItem).join('')}</div>`;
  const G = [['Esta semana', c => dayDiff(c.met) >= -7], ['Este mes', c => dayDiff(c.met) >= -31], ['Antes', () => true]], used = new Set();
  return `<p class="small mute">${L.length} contacto${L.length === 1 ? '' : 's'}</p>` + G.map(([n, f]) => { const g = L.filter(c => !used.has(c.id) && f(c)); g.forEach(c => used.add(c.id)); return g.length ? `<p class="grp">${n}</p><div class="list">${g.map(cItem).join('')}</div>` : ''; }).join('');
}
V.contactos = () => {
  const evs = [...new Set(S.contacts.map(c => c.event).filter(Boolean))];
  return `<div class="wrap page"><div class="ph"><div><h1>Contactos</h1><p>Quién, dónde, cuándo y qué quedó pendiente.</p></div><div class="row"><button class="btn sec" data-act="cexport">${I('dl')}Exportar</button><button class="btn" data-act="cadd">${I('plus')}Añadir</button></div></div>
  <div class="cbar"><div class="search">${I('search')}<input class="in" id="cq" type="search" data-ui="cq" value="${esc(UI.cq)}" placeholder="Buscar en nombres, notas, lugares, eventos…" aria-label="Buscar contactos"></div>
    <div class="scroll"><div class="chips">${['Todas', ...S.cats].map(c => `<button type="button" class="chip ${UI.ccat === c ? 'on' : ''}" data-act="ccat" data-c="${esc(c)}">${esc(c)}${c === 'Todas' ? '' : ` <span style="opacity:.6">${S.contacts.filter(x => x.cat === c).length}</span>`}</button>`).join('')}<button type="button" class="chip" data-act="catadd">${I('plus')}Categoría</button></div></div>
    <div class="row"><select class="in" style="width:auto" id="cst" data-ui="cst" aria-label="Estado"><option value="all">Todos los estados</option>${Object.entries(STATUS).map(([k, n]) => `<option value="${k}" ${UI.cst === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="in" style="width:auto" id="cev" data-ui="cev" aria-label="Evento"><option value="all">Todos los eventos</option>${evs.map(e => `<option ${UI.cev === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>
      <span style="flex:1"></span><div class="seg" role="group" aria-label="Orden"><button type="button" class="${UI.sort === 'recent' ? 'on' : ''}" data-act="sort" data-v="recent">Recientes</button><button type="button" class="${UI.sort === 'name' ? 'on' : ''}" data-act="sort" data-v="name">A–Z</button></div></div></div>
  <div id="clist">${contactList()}</div></div>`;
};

function linkRows(c) {
  const L = c.links, r = [];
  if (c.link) r.push(`<a class="lnk" href="#u-${esc(c.link)}" data-act="close-nav"><span class="ic"><span class="logo" style="font-size:12px">TAP</span></span><span class="t"><b>Perfil TAP</b><span>Siempre actualizado · ${BASE}/@${esc(c.link)}</span></span>${I('chev')}</a>`);
  if (L.instagram) r.push(lnk('ig', 'Instagram', '@' + L.instagram, 'instagram.com/' + L.instagram));
  if (L.whatsapp) r.push(lnk('wa', 'WhatsApp', L.whatsapp, 'wa.me/' + L.whatsapp.replace(/\D/g, '')));
  if (L.email) r.push(lnk('mail', 'Email', L.email, 'mailto:' + L.email));
  if (L.linkedin) r.push(lnk('in', 'LinkedIn', 'in/' + L.linkedin, 'linkedin.com/in/' + L.linkedin));
  if (L.web) r.push(lnk('web', 'Web', L.web, L.web));
  return r.join('');
}
function openContact(id) {
  const c = S.contacts.find(x => x.id === id); if (!c) return toast('Ese contacto ya no existe.');
  const f = (k, label, type = 'text', ph = '') => `<label class="f"><span>${label}</span><input class="in" type="${type}" id="cf-${k.replace('.', '-')}" data-cf="${k}" data-id="${c.id}" value="${esc(getPath(c, k) || '')}" placeholder="${esc(ph)}"></label>`;
  openSheet(`${sh('Contacto')}<div class="row">${avatar(c, 'md')}<div style="flex:1"><input class="in" style="font-weight:600;font-size:19px;border-color:transparent;padding-left:6px" data-cf="name" data-id="${c.id}" id="cf-name" value="${esc(c.name)}" aria-label="Nombre"><p class="small mute" style="padding-left:8px">${esc([c.role, c.company].filter(Boolean).join(' · ') || 'Guardado ' + rel(c.met))} · <span class="tag">${{nfc:'Toque NFC', qr:'QR', manual:'Añadido a mano', exchange:'Te envió su perfil'}[c.source] || ''}</span></p></div></div>
    <div style="margin-top:12px">${linkRows(c) || '<p class="small mute">Sin redes guardadas.</p>'}</div>
    <p class="sec-t">Estado</p><div class="seg" role="group" aria-label="Estado">${Object.entries(STATUS).map(([k, n]) => `<button type="button" class="${c.status === k ? 'on' : ''}" data-act="cstatus" data-id="${c.id}" data-v="${k}">${n}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:16px;gap:12px"><label class="f"><span>Categoría</span><select class="in" id="cf-cat" data-cf="cat" data-id="${c.id}">${S.cats.map(x => `<option ${c.cat === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>${f('met', 'Cuándo os conocisteis', 'date')}${f('place', 'Dónde', 'text', 'Bar, evento, ciudad…')}${f('event', 'Evento', 'text', 'Opcional')}</div>
    <label class="f" style="margin-top:12px"><span>Nota privada</span><textarea class="in" id="cf-note" data-cf="note" data-id="${c.id}" placeholder="¿De qué hablasteis? ¿Qué quedó pendiente?">${esc(c.note)}</textarea><p class="hint">Solo la ves tú. Cifrada en producción.</p></label>
    <div style="margin-top:12px"><span style="font-size:14px;font-weight:500">Etiquetas</span><div class="chips" style="margin-top:8px">${c.tags.map((t, i) => `<span class="chip static">${esc(t)}<button type="button" class="x" data-act="ctagdel" data-id="${c.id}" data-i="${i}" aria-label="Quitar ${esc(t)}">×</button></span>`).join('')}</div><input class="in" style="margin-top:8px" data-ctag="${c.id}" id="ctag" placeholder="Añadir etiqueta y pulsar Intro"></div>
    <p class="sec-t">Recordatorio</p><div class="card flat" style="padding:14px">${c.rem ? `<div class="grid2" style="gap:10px">${f('rem.date', 'Fecha', 'date')}${f('rem.text', 'Qué hacer', 'text', 'Escribirle, enviar propuesta…')}</div><div class="row" style="margin-top:10px"><label class="row small" style="gap:10px">${tg(`data-cf="rem.done" data-id="${c.id}"`, c.rem.done, 'Hecho')} Hecho</label><span style="flex:1"></span><button class="btn ghost sm" data-act="remdel" data-id="${c.id}">Quitar</button></div><p class="hint">En producción te llega por email ese día por la mañana.</p>`
      : `<div class="chips">${[['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7], ['En 1 mes', 30]].map(([n, d]) => `<button type="button" class="chip" data-act="remset" data-id="${c.id}" data-d="${d}">${n}</button>`).join('')}</div>`}</div>
    <div class="row" style="margin-top:22px;justify-content:space-between"><button class="btn ghost" style="color:var(--bad)" data-act="cdel" data-id="${c.id}">Eliminar</button><button class="btn sec" data-act="cvcf" data-id="${c.id}">${I('card')}vCard</button></div>`);
}
function quickSave(src) {
  UI.qs = {cat: src.cat || 'Social', rem:0, ...src};
  const e = S.event && S.event.until > Date.now() ? S.event : null;
  openSheet(`${sh('Guardar en TAP')}<div class="row">${avatar(src, 'md')}<div><b style="font-size:18px">${esc(src.name)}</b><p class="small mute">${esc(src.sub || '')}</p></div></div>
    <p class="sec-t">Categoría</p><div class="chips" id="qsCat">${S.cats.map(c => `<button type="button" class="chip ${UI.qs.cat === c ? 'on' : ''}" data-act="qscat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    ${e ? `<p class="small" style="margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--acc2);color:#1b2bc2">Se guardará en <b>${esc(e.name)}</b>${e.place ? ' · ' + esc(e.place) : ''}</p>` : ''}
    <label class="f" style="margin-top:14px"><span>Dónde</span><input class="in" id="qsPlace" value="${esc(e?.place || '')}" placeholder="Bar, evento, ciudad…"></label>
    <label class="f" style="margin-top:12px"><span>Nota rápida</span><textarea class="in" id="qsNote" placeholder="¿De qué hablasteis?" style="min-height:70px"></textarea></label>
    <p class="sec-t">¿Te lo recordamos?</p><div class="chips" id="qsRem">${[['No', 0], ['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7]].map(([n, d]) => `<button type="button" class="chip ${UI.qs.rem === d ? 'on' : ''}" data-act="qsrem" data-d="${d}">${n}</button>`).join('')}</div>
    <button class="btn acc wide" style="margin-top:22px" data-act="qssave">Guardar</button><p class="small mute" style="margin-top:10px;text-align:center">${src.link ? 'Su perfil se mantiene vivo: verás lo que decida compartir contigo.' : 'Solo guardas lo que te ha compartido.'}</p>`);
}
function sendMine(h, view) {
  const target = h === S.me.handle ? S.me : PEOPLE[h]; if (!target) return;
  const first = target.name.split(' ')[0];
  if (UI.as === 'tap') {
    if (h === S.me.handle) return toast('Es tu propio perfil. Cambia a “Sin cuenta” para probar el envío como visitante.');
    UI.sendMode = UI.sendMode || 'social';
    const vis = visFor(S.me, UI.sendMode), names = BLOCKS.filter(b => vis[b.k]).map(b => b.n);
    return openSheet(`${sh('Enviar tu perfil a ' + first)}<p class="mute">Elige qué versión de ti le llega. No se comparte nada más.</p>
      ${['social', 'business'].map(v => `<button type="button" class="opt ${UI.sendMode === v ? 'on' : ''}" data-act="sendmode" data-h="${esc(h)}" data-v="${v}"><span class="dot ${v}"></span><b>${VIEWS[v].n}</b></button>`).join('')}
      <p class="small mute" style="margin-top:14px">${esc(first)} verá: cabecera${names.length ? ', ' + esc(names.join(', ').toLowerCase()) : ''}.</p>
      <button class="btn acc wide" style="margin-top:18px" data-act="sendtap" data-h="${esc(h)}">Enviar</button><p class="small mute" style="margin-top:10px;text-align:center">${esc(first)} decidirá si te guarda. Si no lo hace, no recibirás ningún aviso.</p>`);
  }
  openSheet(`${sh('Envía tu contacto a ' + first)}<p class="mute">Sin crear cuenta. Tarda 10 segundos.</p>
    <form id="liteForm" class="stack" style="margin-top:16px" novalidate>
      <label class="f"><span>Tu nombre</span><input class="in" id="ltName" autocomplete="given-name" maxlength="40"></label>
      <label class="f"><span>Instagram</span><div class="pre"><b>@</b><input class="in" id="ltIg" autocapitalize="none" maxlength="30"></div></label>
      <label class="f"><span>o teléfono</span><input class="in" id="ltPh" type="tel" autocomplete="tel" maxlength="20"></label>
      <label class="f"><span>Mensaje (opcional)</span><input class="in" id="ltMsg" maxlength="140" placeholder="Para que se acuerde de ti"></label>
      <label class="row small" style="gap:10px;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" id="ltOk" style="width:20px;height:20px;margin-top:2px"> <span>Doy mi consentimiento para enviar estos datos a ${esc(first)}. TAP los guarda solo para entregárselos y los borra a los 30 días si no los acepta.</span></label>
      <p class="small mute">Verificación anti-bots: Cloudflare Turnstile en producción.</p>
      <div id="ltErr" class="errmsg" role="alert"></div>
      <button class="btn acc wide" type="submit" data-h="${esc(h)}" id="ltBtn">Enviar</button></form>
    <p class="small" style="margin-top:14px;text-align:center"><a href="#registro" data-act="close-nav">O crea tu TAP gratis y envía tu perfil completo</a></p>`);
}

V.negocio = () => {
  const words = s => norm(s).split(/[^a-z0-9ñ]+/).filter(w => w.length >= 4 && !['para', 'como', 'sobre', 'desde', 'entre', 'experiencia', 'contactos'].includes(w));
  const hit = (a, b) => { const B = new Set(b.flatMap(words)); return a.filter(x => words(x).some(w => B.has(w))); };
  const give = S.contacts.map(c => ({c, m:hit(c.offers || [], S.me.seeks)})).filter(x => x.m.length);
  const want = S.contacts.map(c => ({c, m:hit(c.seeks || [], S.me.offers)})).filter(x => x.m.length);
  const row = (x, lbl) => `<div class="li" data-act="opencontact" data-id="${x.c.id}" role="button" tabindex="0">${avatar(x.c)}<span class="t"><b>${esc(x.c.name)}</b><span>${lbl}: ${esc(x.m.join(', '))}</span></span>${I('chev')}</div>`;
  return `<div class="wrap page"><div class="ph"><div><h1>Business</h1><p>Networking ligero: qué ofreces, qué buscas y con quién de tu agenda encaja.</p></div><a class="btn sec" href="#perfil" data-act="pvset" data-v="business">Ver mi perfil Business</a></div>
  <div class="grid2"><div class="card"><h3>Ofrezco</h3><div class="stack" style="margin-top:12px">${chipEd('me.offers', S.me.offers, 'Ej.: Diseño de producto')}</div></div><div class="card"><h3>Busco</h3><div class="stack" style="margin-top:12px">${chipEd('me.seeks', S.me.seeks, 'Ej.: Clientes SaaS B2B')}</div><div class="chips" style="margin-top:4px">${['Clientes', 'Socios', 'Proveedores', 'Inversores', 'Colaboradores', 'Empleo'].filter(x => !S.me.seeks.includes(x)).map(x => `<button type="button" class="chip" data-act="seekadd" data-t="${x}">${I('plus')}${x}</button>`).join('')}</div></div></div>
  <p class="sec-t">Coincidencias en tu agenda</p>
  <div class="grid2"><div><p class="small mute" style="margin-bottom:8px">Ofrecen lo que buscas</p>${give.length ? `<div class="list">${give.map(x => row(x, 'Ofrece')).join('')}</div>` : '<div class="empty"><p>Ningún contacto ofrece aún lo que buscas.</p></div>'}</div>
    <div><p class="small mute" style="margin-bottom:8px">Buscan lo que ofreces</p>${want.length ? `<div class="list">${want.map(x => row(x, 'Busca')).join('')}</div>` : '<div class="empty"><p>Ningún contacto busca aún lo que ofreces.</p></div>'}</div></div>
  <p class="small mute" style="margin-top:10px">Solo se cruza lo que tus contactos hacen público en su modo Business. No existe un buscador de personas.</p>
  <p class="sec-t">Propuestas de colaboración · ${S.collabs.length}</p>
  ${S.collabs.length ? `<div class="list">${S.collabs.map(r => `<div class="li" style="cursor:default;flex-wrap:wrap;align-items:flex-start">${avatar(r)}<span class="t" style="flex:1 1 220px"><b>${esc(r.name)} <span class="tag acc">${esc(r.reason)}</span></b><span style="white-space:normal;color:var(--ink)">${esc(r.msg)}</span><span>${esc(r.reach)} · ${rel(ymd(new Date(r.at)))}</span></span><span class="row" style="flex:1 1 100%;justify-content:flex-end"><button class="btn sec sm" data-act="colarch" data-id="${r.id}">Archivar</button><button class="btn sm" data-act="colsave" data-id="${r.id}">Guardar como contacto</button></span></div>`).join('')}</div>` : '<div class="empty"><h3>Sin propuestas</h3><p>Cuando alguien use “Proponer una colaboración” en tu perfil Business, llegará aquí.</p></div>'}
  </div>`;
};

V.ajustes = () => {
  const d = S.devices;
  return `<div class="wrap page"><div class="ph"><div><h1>Ajustes</h1><p>Cuenta, fundas y notificaciones.</p></div><a class="btn sec" href="#privacidad">Privacidad y datos</a></div>
  <div class="grid2" style="align-items:start"><div class="stack">
    <div class="card"><h3>Cuenta</h3><div class="stack" style="margin-top:14px">
      <label class="f"><span>Email de acceso</span><input class="in" id="stEmail" type="email" data-bind="email" value="${esc(S.email)}"></label>
      <label class="f"><span>Tu enlace</span><div class="pre"><b>${BASE}/@</b><input class="in" id="stHandle" value="${esc(S.me.handle)}" autocapitalize="none"></div><div id="stHmsg" class="hint">Si lo cambias, el antiguo redirige al nuevo durante 90 días. Tu funda no se ve afectada.</div></label>
      <button class="btn sec sm" style="justify-self:start" data-act="handlesave">Guardar enlace</button></div></div>
    <div class="card"><h3>Notificaciones</h3>
      <div class="row between" style="margin-top:14px;flex-wrap:nowrap"><span><b style="font-weight:500">Resumen semanal por email</b><span class="small mute" style="display:block">Personas nuevas y seguimientos pendientes, cada lunes.</span></span>${tg('data-bind="priv.digest"', S.priv.digest, 'Resumen semanal')}</div>
      <div class="row between" style="margin-top:14px;flex-wrap:nowrap"><span><b style="font-weight:500">Recordatorios por email</b><span class="small mute" style="display:block">El día que toca, a las 9:00.</span></span>${tg('data-bind="priv.remMail"', S.priv.remMail, 'Recordatorios por email')}</div></div>
    <div class="card flat"><h3>Plan</h3><p class="mute small" style="margin-top:4px">TAP Free. Todo lo esencial es gratis para siempre.</p><a class="btn sm" style="margin-top:12px" href="#precios">Ver TAP Plus</a></div>
  </div><div class="stack">
    <div class="card"><h3>Tus fundas</h3>
      ${d.length ? d.map((x, i) => `<div class="card flat" style="margin-top:12px;padding:14px"><div class="row between"><b>${esc(x.model)}</b><span class="tag ${x.status === 'active' ? 'ok' : 'bad'}">${x.status === 'active' ? 'Activa' : 'Desactivada'}</span></div>
        <p class="small mute" style="margin-top:4px">Skin ${esc(x.skin)} · desde ${fmtD(x.since)}</p><p class="small" style="margin-top:8px">Chip: <b>${CHIP}${esc(x.code)}</b> · bloqueado contra escritura</p>
        <button class="btn ${x.status === 'active' ? 'sec' : ''} sm" style="margin-top:10px" data-act="devtoggle" data-i="${i}">${x.status === 'active' ? 'Desactivar (la he perdido)' : 'Reactivar'}</button></div>`).join('') : '<p class="mute small" style="margin-top:6px">No tienes fundas activadas.</p>'}
      <p class="sec-t">Activar una funda nueva</p>
      <div class="grid2" style="gap:10px"><input class="in" id="dvCode" placeholder="Código de la funda" autocapitalize="characters" aria-label="Código de la funda"><input class="in" id="dvAct" placeholder="Código de activación" autocapitalize="characters" aria-label="Código de activación"></div>
      <div id="dvMsg" class="hint">Ambos códigos vienen en la tarjeta de la caja. Para la demo: 4H9JD2 y K7M2QX.</div><button class="btn sm" style="margin-top:10px" data-act="devadd">Activar</button></div>
    <div class="card flat"><h3>Datos de demostración</h3><p class="small mute" style="margin-top:4px">Vuelve al estado inicial del prototipo con el usuario Alex y sus contactos.</p><button class="btn sec sm" style="margin-top:12px" data-act="reset">Restablecer demo</button></div>
  </div></div></div>`;
};

V.privacidad = () => {
  const R = [['anyone', 'Cualquiera que vea mi perfil', 'Más fácil de recibir, más riesgo de spam.'], ['aftertap', 'Solo quien toque mi funda o escanee mi QR (2 h)', 'Recomendado. El enlace incluye un código temporal.'], ['nobody', 'Nadie', 'El botón “Enviarle el mío” desaparece de tu perfil.']];
  return `<div class="wrap page"><div class="ph"><div><h1>Privacidad y datos</h1><p>Escanear no es consentir. Tú decides qué se ve, quién te escribe y qué se borra.</p></div></div>
  <div class="grid2" style="align-items:start"><div class="stack">
    <div class="card"><h3>¿Quién puede enviarte su perfil?</h3>${R.map(([k, n, d]) => `<button type="button" class="opt ${S.priv.req === k ? 'on' : ''}" data-act="privreq" data-v="${k}"><span class="t" style="flex:1"><b>${n}</b><span class="mute small" style="display:block">${d}</span></span>${S.priv.req === k ? I('check') : ''}</button>`).join('')}</div>
    <div class="card"><div class="row between" style="flex-wrap:nowrap"><span><h3>Contador de visitas</h3><span class="small mute" style="display:block;margin-top:4px">Solo un total por semana. Nunca quién, cuándo ni desde dónde.</span></span>${tg('data-bind="priv.counter"', S.priv.counter, 'Contador de visitas')}</div></div>
    <div class="card flat"><h3>Siempre así, sin ajustes</h3><ul class="small" style="margin:10px 0 0;padding-left:18px;display:grid;gap:6px"><li>Ver un perfil no comparte nada del visitante.</li><li>No existe “quién ha visto tu perfil”.</li><li>Night oculta apellido, ciudad, datos profesionales y contacto.</li><li>Sin ubicación GPS: el lugar lo escribes tú.</li><li>Sin cookies de seguimiento en perfiles públicos.</li><li>Las notas privadas solo las ve su autor.</li></ul></div>
  </div><div class="stack">
    <div class="card"><h3>Bloqueados</h3>${S.blocked.length ? `<div class="list" style="margin-top:12px">${S.blocked.map((b, i) => `<div class="li" style="cursor:default">${avatar(b)}<span class="t"><b>${esc(b.name)}</b><span>Bloqueado ${rel(ymd(new Date(b.at)))}</span></span><button class="btn sec sm" data-act="unblock" data-i="${i}">Desbloquear</button></div>`).join('')}</div>` : '<p class="small mute" style="margin-top:6px">No has bloqueado a nadie. Puedes hacerlo desde cualquier solicitud.</p>'}</div>
    <div class="card"><h3>Tus datos</h3><p class="small mute" style="margin-top:4px">Derechos RGPD: acceso, rectificación, portabilidad y supresión.</p>
      <div class="stack" style="margin-top:14px"><button class="btn sec" data-act="expall">${I('dl')}Exportar todos mis datos (JSON)</button><button class="btn sec" data-act="delconns">Borrar todas mis conexiones</button><button class="btn bad" data-act="delacc">Eliminar mi cuenta</button></div>
      <p class="small mute" style="margin-top:12px">Al eliminar la cuenta, tu perfil deja de verse al instante, tu funda muestra “desactivado” y tus datos desaparecen de las agendas de otros usuarios (sus notas sobre ti se quedan, porque son suyas). Las copias de seguridad se purgan en 30 días.</p></div>
  </div></div></div>`;
};

V.precios = () => {
  const y = UI.plan === 'year';
  return `<div class="wrap page"><div class="ph"><div><h1>Precios</h1><p>Compartir, ver perfiles y guardar contactos es gratis. Siempre.</p></div><div class="seg" role="group" aria-label="Facturación"><button type="button" class="${y ? '' : 'on'}" data-act="plan" data-v="month">Mensual</button><button type="button" class="${y ? 'on' : ''}" data-act="plan" data-v="year">Anual</button></div></div>
  <div class="grid3">
    <div class="card plan"><h3>TAP Free</h3><div class="price">0 €</div><ul><li>Perfil con modos Social, Night y Business</li><li>QR y enlace permanente</li><li>Agenda ilimitada con notas y categorías</li><li>Recordatorios y eventos</li><li>Exportar CSV y vCard</li></ul><a class="btn sec" href="#registro">Empezar</a></div>
    <div class="card plan hl"><h3>TAP Plus</h3><div class="price">${y ? '29 €<span class="small mute" style="font-size:16px"> /año</span>' : '3,99 €<span class="small mute" style="font-size:16px"> /mes</span>'}</div><ul><li>Hasta 4 modos propios y reglas avanzadas</li><li>Temas y portadas premium</li><li>Usuario corto y dominio propio</li><li>Coincidencias Business avanzadas</li><li>Notas de voz transcritas (próximamente)</li></ul><button class="btn acc" data-act="checkout">Probar 14 días</button></div>
    <div class="card plan"><h3>TAP Teams</h3><div class="price">6 €<span class="small mute" style="font-size:16px"> /usuario/mes</span></div><ul><li>Fundas con la marca de tu empresa</li><li>Perfiles gestionados y plantilla común</li><li>Contactos de equipo y exportación a CRM</li><li>Activación y bajas centralizadas</li></ul><button class="btn sec" data-act="checkout">Hablar con ventas</button></div>
  </div>
  <p class="sec-t">Hardware</p>
  <div class="grid3">${[['TAP Case', '59 €', 'Base protectora con NFC y MagSafe + 1 skin. Primer modelo: iPhone Pro.', 0], ['TAP Skin', '19 €', 'Grafito, Hueso, Salvia, Cobalto. Cuero vegano Noche: 29 €.', 2], ['Pack Case + 3 skins', '89 €', 'Para cambiar de estilo según el día.', 3]].map(([n, p, d, k]) => `<div class="card plan"><div style="height:150px;display:grid;place-items:center;background:var(--stone);border-radius:12px;overflow:hidden"><div style="width:70px">${caseSVG(k).replace('class="case"', 'style="width:70px;height:auto"')}</div></div><h3>${n}</h3><div class="price" style="font-size:32px">${p}</div><p class="mute small">${d}</p><button class="btn sec" data-act="checkout">Reservar</button></div>`).join('')}</div>
  <p class="small mute" style="margin-top:16px">Precios propuestos, pendientes de validar con pruebas de precio. IVA incluido.</p></div>`;
};

V.estado = () => `<div class="wrap page"><div class="ph"><div><h1>Estado del prototipo</h1><p>Qué funciona de verdad, qué es de demostración y qué necesita backend.</p></div></div>
  <div class="grid3">
    <div class="card"><h3><span class="tag ok">Funciona</span></h3><ul class="small" style="padding-left:18px;display:grid;gap:6px;margin:12px 0 0"><li>Editor de perfil, foto, bloques y visibilidad por modo</li><li>Modos y programación horaria calculados en tu navegador</li><li>Perfil público en los 3 modos</li><li>Guardar, editar, buscar, filtrar y borrar contactos</li><li>Notas, etiquetas, recordatorios, eventos “Estoy en…”</li><li>Bandeja: aceptar, ignorar, bloquear</li><li>Coincidencias Business</li><li>vCard, CSV y JSON reales (copiar o descargar)</li><li>QR real de tu enlace</li><li>Validaciones y casos límite</li></ul></div>
    <div class="card"><h3><span class="tag warn">Datos de prueba</span></h3><ul class="small" style="padding-left:18px;display:grid;gap:6px;margin:12px 0 0"><li>Usuario Alex García y 8 contactos ficticios</li><li>Perfiles de Lucía y Marcos</li><li>Solicitudes y propuestas recibidas</li><li>Contador de visitas</li><li>Escaneo NFC (animación)</li><li>Email de acceso y Apple/Google</li><li>Códigos de funda</li></ul></div>
    <div class="card"><h3><span class="tag bad">Necesita backend</span></h3><ul class="small" style="padding-left:18px;display:grid;gap:6px;margin:12px 0 0"><li>Cuentas, sesiones y magic link</li><li>URL pública real y redirección del chip</li><li>Entrega de solicitudes entre personas</li><li>Emails de recordatorio y resumen</li><li>Anti-spam (Turnstile, límites por IP)</li><li>Verificación de identidad</li><li>Pagos y checkout</li><li>Almacenamiento de fotos y cifrado de notas</li></ul></div>
  </div><p class="small mute" style="margin-top:16px">Todo se guarda en el almacenamiento local de este navegador. Ningún dato sale de tu dispositivo.</p></div>`;

/* ---------- router ---------- */
const APP = ['panel', 'editor', 'modos', 'contactos', 'negocio', 'ajustes', 'privacidad', 'precios', 'escanear', 'estado'];
let cur = null;
function render() {
  const h = (location.hash.slice(1) || 'inicio').toLowerCase();
  let html;
  if (h.startsWith('u-')) html = V.other(h.slice(2));
  else html = (V[h] || V.inicio)();
  const pub = h === 'perfil' || h.startsWith('u-') || h === 'sin-activar' || h === 'desactivada';
  document.body.classList.toggle('app', APP.includes(h));
  document.body.classList.toggle('pub', pub);
  $('#app').innerHTML = html;
  document.querySelectorAll('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === h));
  const v = activeView(); $('#hdrMode').innerHTML = `<span class="dot ${v}"></span>${VIEWS[v].n}`;
  document.querySelectorAll('[data-qr]').forEach(el => {
    if (window.QRCode) { try { new QRCode(el, {text:el.dataset.qr, width:150, height:150, colorDark:'#0E0F12', colorLight:'#ffffff', correctLevel:QRCode.CorrectLevel.M}); } catch (e) { el.textContent = 'QR no disponible'; } }
    else { el.style.cssText = 'width:150px;height:150px;display:grid;place-items:center;font-size:13px;color:var(--mute);line-height:1.3;text-align:center;padding:10px'; el.textContent = 'El QR necesita conexión para cargar'; }
  });
  if (h !== cur) { window.scrollTo(0, 0); cur = h; document.title = 'TAP — ' + ({inicio:'Your identity. Your connections.', perfil:'@' + S.me.handle}[h] || h.replace(/^u-/, '@').replace(/^\w/, c => c.toUpperCase())); }
}

/* ---------- acciones ---------- */
const findC = id => S.contacts.find(x => x.id === id);
function newContact(o) { const c = {id:uid(), link:null, photo:null, cat:'Social', status:'nuevo', met:ymd(new Date()), place:'', event:'', tags:[], note:'', rem:null, links:{}, role:'', company:'', offers:[], seeks:[], source:'nfc', created:Date.now(), ...o}; S.contacts.unshift(c); return c; }
function activeEvent() { return S.event && S.event.until > Date.now() ? S.event : null; }
function snapshotOf(p, view) {
  const v = visFor(p, view), L = {};
  if (v.social && p.social.instagram) L.instagram = p.social.instagram;
  if (v.pro && p.pro.linkedin) L.linkedin = p.pro.linkedin;
  if (v.pro && p.pro.email) L.email = p.pro.email; else if (v.contact && p.contact.email) L.email = p.contact.email;
  if (v.contact && p.contact.whatsapp) L.whatsapp = p.contact.whatsapp;
  if (v.pro && p.pro.web) L.web = p.pro.web;
  return {links:L, role:v.pro ? p.pro.role : '', company:v.pro ? p.pro.company : '', offers:v.opps ? p.offers : [], seeks:v.opps ? p.seeks : []};
}
function rerenderSheetContact(id) { const y = $('#layer .sheet')?.scrollTop || 0; openContact(id); const s = $('#layer .sheet'); if (s) s.scrollTop = y; }

const A = {
  status: () => { location.hash = 'estado'; },
  close: () => closeSheet(),
  'close-nav': () => closeSheet(false),
  ext: el => toast(`En producción abriría ${el.dataset.u}`),
  skin: el => { UI.skin = +el.dataset.i; $('#heroArt').innerHTML = caseSVG(UI.skin); $('#skinName').textContent = `Skin ${SKINS[UI.skin].n} · base con NFC y MagSafe`; document.querySelectorAll('.sw[data-act=skin]').forEach(b => b.classList.toggle('on', b === el)); },
  nextIce: el => { const box = el.closest('.ice'), L = JSON.parse(box.dataset.l), i = (+box.dataset.i + 1) % L.length; box.dataset.i = i; box.querySelector('p').textContent = L[i]; },
  setview: el => { setView(el.dataset.v); render(); toast(`Modo ${VIEWS[el.dataset.v].n} activo`); },
  pvset: el => { UI.pv = el.dataset.v; },
  pv: el => { UI.pv = el.dataset.v; if (cur === 'editor') { document.querySelectorAll('[data-act=pv]').forEach(b => b.classList.toggle('on', b === el)); refreshPv(); } else render(); },
  as: el => { UI.as = el.dataset.v; render(); },
  vcard: el => { const h = el.dataset.h, p = h === S.me.handle ? S.me : PEOPLE[h]; if (!p) return; exportSheet('Guardar contacto', vcardFromProfile(p, el.dataset.v), (p.handle || 'contacto') + '.vcf', 'text/vcard'); },
  savetap: el => {
    const h = el.dataset.h, p = h === S.me.handle ? S.me : PEOPLE[h];
    if (h === S.me.handle) return toast('Es tu propio perfil.');
    if (UI.as === 'anon') return openSheet(`${sh('Guarda a ' + p.name.split(' ')[0] + ' en tu agenda')}<p class="mute">Para guardar con nota, lugar y recordatorio necesitas una cuenta TAP gratuita. Tarda 30 segundos y no necesitas funda.</p><div class="stack" style="margin-top:18px"><a class="btn acc wide" href="#registro" data-act="close-nav">Crear mi TAP gratis</a><button class="btn sec wide" data-act="vcard" data-h="${esc(h)}" data-v="${el.dataset.v}">Solo guardar en los contactos del móvil</button></div>`);
    quickSave({name:p.name, photo:p.photo, link:h, view:el.dataset.v, cat:el.dataset.v === 'business' ? 'Business' : 'Social', sub:el.dataset.v === 'business' ? [p.pro.role, p.pro.company].filter(Boolean).join(' · ') : 'Perfil ' + VIEWS[el.dataset.v].n, source:'nfc'});
  },
  qscat: el => { UI.qs.cat = el.dataset.c; document.querySelectorAll('#qsCat .chip').forEach(b => b.classList.toggle('on', b === el)); },
  qsrem: el => { UI.qs.rem = +el.dataset.d; document.querySelectorAll('#qsRem .chip').forEach(b => b.classList.toggle('on', b === el)); },
  qssave: () => {
    const q = UI.qs, e = activeEvent(), p = q.link ? PEOPLE[q.link] : null, snap = p ? snapshotOf(p, q.view) : {};
    if (q.reqId) S.requests = S.requests.filter(r => r.id !== q.reqId);
    const c = newContact({name:q.name, photo:q.photo || null, link:q.link || null, cat:q.cat, place:$('#qsPlace').value.trim(), note:$('#qsNote').value.trim(), event:e ? e.name : '', source:q.source || 'nfc',
      rem:q.rem ? {date:addDays(q.rem), text:'Seguimiento con ' + q.name.split(' ')[0], done:false} : null, ...snap, ...(q.extra || {})});
    save(); closeSheet(); toast(`${c.name.split(' ')[0]} guardado en ${c.cat}`);
  },
  sendmine: el => sendMine(el.dataset.h, el.dataset.v),
  sendmode: el => { UI.sendMode = el.dataset.v; sendMine(el.dataset.h); },
  sendtap: el => { const p = PEOPLE[el.dataset.h]; closeSheet(false); toast(`Enviado. ${p.name.split(' ')[0]} decidirá si te guarda (simulado).`); },
  collab: el => { UI.colH = el.dataset.h; const p = el.dataset.h === S.me.handle ? S.me : PEOPLE[el.dataset.h];
    openSheet(`${sh('Proponer una colaboración')}<p class="mute">A ${esc(p.name)}. Breve y concreto funciona mejor.</p><form id="colForm" class="stack" style="margin-top:14px" novalidate>
      <label class="f"><span>Tipo</span><select class="in" id="coReason">${['Cliente', 'Socio', 'Proveedor', 'Inversión', 'Colaboración', 'Empleo'].map(x => `<option>${x}</option>`).join('')}</select></label>
      <label class="f"><span>Tu nombre</span><input class="in" id="coName" value="${esc(UI.as === 'tap' && p !== S.me ? S.me.name : '')}"></label>
      <label class="f"><span>Mensaje</span><textarea class="in" id="coMsg" maxlength="400" placeholder="Qué propones y por qué a esta persona"></textarea></label>
      <label class="f"><span>Cómo contactarte</span><input class="in" id="coReach" placeholder="Email, LinkedIn o teléfono" value="${esc(UI.as === 'tap' && p !== S.me ? S.me.pro.email : '')}"></label>
      <div id="coErr" class="errmsg" role="alert"></div><button class="btn acc wide" type="submit">Enviar propuesta</button></form>`); },
  report: () => openSheet(`${sh('Denunciar perfil')}<p class="mute">Revisamos cada denuncia. El dueño no sabrá quién la envió.</p>${['Suplanta a otra persona', 'Contenido inapropiado', 'Spam o estafa', 'Es menor de edad', 'Otro motivo'].map((r, i) => `<button type="button" class="opt" data-act="reppick" data-i="${i}">${esc(r)}</button>`).join('')}<button class="btn bad wide" style="margin-top:16px" data-act="repsend" disabled id="repBtn">Enviar denuncia</button>`),
  reppick: el => { document.querySelectorAll('[data-act=reppick]').forEach(b => b.classList.toggle('on', b === el)); $('#repBtn').disabled = false; },
  repsend: () => { closeSheet(false); toast('Denuncia enviada (simulado). Se revisa en menos de 24 h.'); },
  opencontact: el => openContact(el.dataset.id),
  cstatus: el => { findC(el.dataset.id).status = el.dataset.v; save(); rerenderSheetContact(el.dataset.id); },
  ctagdel: el => { findC(el.dataset.id).tags.splice(+el.dataset.i, 1); save(); rerenderSheetContact(el.dataset.id); },
  remset: el => { const c = findC(el.dataset.id); c.rem = {date:addDays(+el.dataset.d), text:'Seguimiento con ' + c.name.split(' ')[0], done:false}; save(); rerenderSheetContact(c.id); },
  remdel: el => { findC(el.dataset.id).rem = null; save(); rerenderSheetContact(el.dataset.id); },
  remdone: (el, e) => { e.stopPropagation(); const c = findC(el.dataset.id); c.rem.done = true; save(); render(); toast('Seguimiento hecho'); },
  cvcf: el => { const c = findC(el.dataset.id); exportSheet('vCard de ' + c.name, vcardFromContact(c), c.name.replace(/\s+/g, '_') + '.vcf', 'text/vcard'); },
  cdel: el => { const c = findC(el.dataset.id); confirmSheet('¿Eliminar a ' + c.name + '?', 'Se borran tu nota, etiquetas y recordatorio. La otra persona no recibe ningún aviso.', 'Eliminar', () => { S.contacts = S.contacts.filter(x => x.id !== c.id); save(); toast('Contacto eliminado'); }); },
  cok: el => { if (el.dataset.typed && $('#cfTyped').value.trim().toUpperCase() !== el.dataset.typed) { $('#cfTyped').classList.add('in', 'err'); return toast('Escribe ' + el.dataset.typed + ' para confirmar'); } const f = UI.cfn; closeSheet(false); f && f(); render(); },
  ccat: el => { UI.ccat = el.dataset.c; render(); },
  sort: el => { UI.sort = el.dataset.v; render(); },
  cclear: () => { UI.cq = ''; UI.ccat = 'Todas'; UI.cst = 'all'; UI.cev = 'all'; render(); },
  catadd: () => openSheet(`${sh('Nueva categoría')}<form id="catForm" novalidate><input class="in" id="catName" maxlength="20" placeholder="Ej.: Escalada, Inversores…"><div id="catErr" class="errmsg" role="alert"></div><button class="btn wide" style="margin-top:14px" type="submit">Crear</button></form>`),
  cadd: () => openSheet(`${sh('Añadir contacto')}<p class="mute">Para gente sin TAP: pega su enlace y guarda el contexto.</p><form id="addForm" class="stack" style="margin-top:14px" novalidate>
    <label class="f"><span>Nombre</span><input class="in" id="adName" maxlength="40"></label>
    <label class="f"><span>Enlace o usuario (opcional)</span><input class="in" id="adLink" autocapitalize="none" placeholder="instagram.com/usuario, linkedin.com/in/…, @usuario"><p class="hint">Reconocemos Instagram, LinkedIn, perfiles TAP y webs.</p></label>
    <label class="f"><span>Categoría</span><select class="in" id="adCat">${S.cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
    <label class="f"><span>Dónde</span><input class="in" id="adPlace" value="${esc(activeEvent()?.place || '')}"></label>
    <label class="f"><span>Nota</span><textarea class="in" id="adNote" style="min-height:70px"></textarea></label>
    <div id="adErr" class="errmsg" role="alert"></div><button class="btn acc wide" type="submit">Guardar</button></form>`),
  cexport: () => { const L = filtered(); if (!L.length) return toast('No hay contactos que exportar con estos filtros.'); exportSheet(`Exportar ${L.length} contacto${L.length === 1 ? '' : 's'} (CSV)`, toCSV(L), 'tap-contactos.csv', 'text/csv'); },
  copyexp: () => copyText(UI.exp.text),
  dl: () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([UI.exp.text], {type:UI.exp.mime})); a.download = UI.exp.file; document.body.append(a); a.click(); a.remove(); toast('Descarga iniciada. Si no aparece, usa Copiar.'); } catch (e) { toast('Este navegador no permite descargas aquí. Usa Copiar.'); } },
  copylink: () => copyText('https://' + meUrl(), 'Enlace copiado'),
  reqok: el => { const r = S.requests.find(x => x.id === el.dataset.id); if (!r) return;
    quickSave({name:r.name, sub:r.kind === 'tap' ? 'Perfil TAP · ' + VIEWS[r.mode].n : 'Tarjeta exprés', cat:r.kind === 'tap' && r.mode === 'business' ? 'Business' : 'Social', source:'exchange', reqId:r.id,
      extra:{links:{instagram:r.ig || undefined, whatsapp:r.phone || undefined}, role:r.role || ''}}); if (r.msg) $('#qsNote').value = r.msg; },
  reqignore: el => { S.requests = S.requests.filter(x => x.id !== el.dataset.id); save(); render(); toast('Ignorada. No se avisa a nadie.'); },
  reqblock: el => { const r = S.requests.find(x => x.id === el.dataset.id); confirmSheet('¿Bloquear a ' + r.name + '?', 'No podrá volver a enviarte su perfil ni proponerte colaboraciones. No se le notifica.', 'Bloquear', () => { S.blocked.push({name:r.name, at:Date.now()}); S.requests = S.requests.filter(x => x.id !== r.id); save(); toast('Bloqueado'); }); },
  evpick: el => { $('#evName').value = el.dataset.t; },
  evstart: () => { const n = $('#evName').value.trim(); if (!n) { $('#evName').classList.add('err'); return toast('Pon un nombre al evento'); } S.event = {name:n, place:$('#evPlace').value.trim(), start:Date.now(), until:Date.now() + 12 * 36e5}; if (!S.events.includes(n)) S.events.unshift(n); save(); render(); toast('Evento activo durante 12 horas'); },
  evend: () => { S.event = null; save(); render(); },
  digest: () => { const wk = S.contacts.filter(c => dayDiff(c.met) >= -7), pend = S.contacts.filter(c => c.rem && !c.rem.done);
    openSheet(`${sh('Resumen semanal')}<p class="small mute">Vista previa del email de los lunes${S.priv.digest ? '' : ' (desactivado en Ajustes)'}.</p><div class="card" style="margin-top:12px"><span class="logo" style="font-size:18px">TAP<i></i></span><h3 style="margin-top:14px;font-size:24px">Esta semana conociste a ${wk.length} persona${wk.length === 1 ? '' : 's'}.</h3>
      <div class="list" style="margin-top:14px">${wk.map(c => `<div class="li" style="cursor:default">${avatar(c)}<span class="t"><b>${esc(c.name)}</b><span>${esc([c.event || c.place, c.note].filter(Boolean).join(' · '))}</span></span></div>`).join('') || '<div class="li">Nadie nuevo esta semana.</div>'}</div>
      ${pend.length ? `<p style="margin-top:14px"><b>${pend.length} seguimiento${pend.length === 1 ? '' : 's'} pendiente${pend.length === 1 ? '' : 's'}:</b> ${esc(pend.map(c => c.name.split(' ')[0]).join(', '))}.</p>` : ''}<p class="small mute" style="margin-top:14px">Darse de baja en un clic.</p></div>`); },
  chipdel: el => { const arr = getPath(S, el.dataset.p); arr.splice(+el.dataset.i, 1); save(); render(); },
  iceadd: el => { if (S.me.icebreakers.length >= 3) return toast('Máximo 3 frases. Quita una para añadir otra.'); S.me.icebreakers.push(el.dataset.t); save(); render(); },
  icecat: el => { UI.icecat = el.dataset.c; render(); },
  color: el => { S.me.color = el.dataset.c; save(); render(); },
  nophoto: () => { S.me.photo = null; save(); render(); },
  projadd: () => { S.me.projects.push({t:'', d:'', u:''}); save(); render(); },
  projdel: el => { S.me.projects.splice(+el.dataset.i, 1); save(); render(); },
  seekadd: el => { S.me.seeks.push(el.dataset.t); save(); render(); },
  ruleadd: () => { S.mode.rules.push({id:uid(), view:'business', days:[1, 2, 3, 4, 5], from:'09:00', to:'14:00'}); save(); render(); },
  ruledel: el => { S.mode.rules = S.mode.rules.filter(r => r.id !== el.dataset.id); save(); render(); },
  ruleday: el => { const r = S.mode.rules.find(x => x.id === el.dataset.id), d = +el.dataset.d; r.days = r.days.includes(d) ? r.days.filter(x => x !== d) : [...r.days, d]; save(); render(); },
  scant: el => { UI.scanT = el.dataset.v; render(); },
  tap: () => { const st = $('#stage'); st.classList.remove('go'); void st.offsetWidth; st.classList.add('go'); $('#notif').classList.remove('show'); setTimeout(() => $('#notif')?.classList.add('show'), 1300); },
  opennotif: () => { const t = UI.scanT, dev = S.devices[0];
    if (t === 'me') { if (!dev || dev.status !== 'active') { location.hash = 'desactivada'; return; } UI.pv = activeView(); location.hash = 'perfil'; }
    else location.hash = {lucia:'u-lucia', marcos:'u-marcos', off:'desactivada', new:'sin-activar', gone:'u-borrado'}[t]; },
  obtag: el => { S.me.tagline = el.dataset.t; save(); render(); },
  obmode: el => { S.mode.def = el.dataset.v; S.mode.ovr = null; save(); render(); },
  obprev: () => { UI.ob--; render(); },
  obnext: () => {
    if (UI.ob === 1 && !S.me.name.trim()) { $('#obErr').textContent = 'Escribe tu nombre para continuar.'; $('#obName').classList.add('err'); return; }
    if (UI.ob < 3) { UI.ob++; return render(); }
    const code = $('#obCase').value.trim().toUpperCase();
    if (code && code !== 'K7M2QX') { $('#obErr').textContent = 'Ese código no corresponde a ninguna funda. Revisa la tarjeta o déjalo vacío.'; return; }
    if (code && !S.devices.some(d => d.code === '4H9JD2')) S.devices.push({code:'4H9JD2', model:'iPhone Pro (modelo inicial)', skin:'Grafito', status:'active', since:ymd(new Date())});
    S.onboarded = true; S.me.verified = false; save(); location.hash = 'panel'; toast('Tu TAP está listo');
  },
  magic: () => { const r = UI.reg; S.email = r.email; S.me = {...blankP(), handle:r.handle}; S.mode.ovr = null; save(); UI.ob = 1; UI.reg = null; location.hash = 'onboarding'; },
  regback: () => { UI.reg.sent = false; render(); },
  oauth: () => toast('Inicio con Apple o Google no está conectado en el prototipo. Usa el email.'),
  handlesave: () => { const h = $('#stHandle').value.trim().toLowerCase(), r = handleCheck(h), m = $('#stHmsg'); m.className = r.ok ? 'okmsg' : 'errmsg'; m.textContent = r.m;
    if (r.ok && h !== S.me.handle) { const old = S.me.handle; S.me.handle = h; save(); toast(`Enlace cambiado. ${BASE}/@${old} redirige al nuevo.`); } },
  devtoggle: el => { const d = S.devices[+el.dataset.i]; if (d.status === 'active') confirmSheet('¿Desactivar esta funda?', 'Quien la toque verá “Este TAP está desactivado”, sin ningún dato tuyo. Puedes reactivarla cuando quieras.', 'Desactivar', () => { d.status = 'disabled'; save(); toast('Funda desactivada'); }); else { d.status = 'active'; save(); render(); toast('Funda reactivada'); } },
  devadd: () => { const c = $('#dvCode').value.trim().toUpperCase(), a = $('#dvAct').value.trim().toUpperCase(), m = $('#dvMsg');
    if (!c || !a) { m.className = 'errmsg'; m.textContent = 'Introduce los dos códigos.'; return; }
    if (S.devices.some(d => d.code === c)) { m.className = 'errmsg'; m.textContent = 'Esa funda ya está en tu cuenta.'; return; }
    if (c !== '4H9JD2' || a !== 'K7M2QX') { m.className = 'errmsg'; m.textContent = 'Los códigos no coinciden. Tras 5 intentos fallidos se bloquea la activación 1 hora.'; return; }
    S.devices.push({code:c, model:'iPhone Pro (modelo inicial)', skin:'Hueso', status:'active', since:ymd(new Date())}); save(); render(); toast('Funda activada. Ya apunta a tu perfil.'); },
  reset: () => confirmSheet('¿Restablecer la demo?', 'Se pierden los cambios que hayas hecho en este navegador.', 'Restablecer', () => { S = seed(); save(); toast('Demo restablecida'); }),
  privreq: el => { S.priv.req = el.dataset.v; save(); render(); },
  unblock: el => { S.blocked.splice(+el.dataset.i, 1); save(); render(); },
  expall: () => exportSheet('Todos tus datos (JSON)', JSON.stringify({cuenta:{email:S.email}, perfil:S.me, modos:S.mode, contactos:S.contacts, categorias:S.cats, fundas:S.devices, privacidad:S.priv, bloqueados:S.blocked, exportado:new Date().toString()}, null, 2), 'tap-mis-datos.json', 'application/json'),
  delconns: () => confirmSheet('¿Borrar todas tus conexiones?', `Se eliminan ${S.contacts.length} contactos con sus notas y recordatorios. No se puede deshacer.`, 'Borrar todo', () => { S.contacts = []; save(); toast('Conexiones borradas'); }),
  delacc: () => confirmSheet('¿Eliminar tu cuenta?', 'Tu perfil deja de verse al instante y tus fundas quedan desactivadas. No se puede deshacer.', 'Eliminar cuenta', () => { S = blankState(); save(); location.hash = 'inicio'; toast('Cuenta eliminada (simulado)'); }, 'ELIMINAR'),
  plan: el => { UI.plan = el.dataset.v; render(); },
  checkout: () => toast('El pago no está conectado en el prototipo.'),
  colarch: el => { S.collabs = S.collabs.filter(x => x.id !== el.dataset.id); save(); render(); toast('Archivada'); },
  colsave: el => { const r = S.collabs.find(x => x.id === el.dataset.id); S.collabs = S.collabs.filter(x => x.id !== r.id);
    const c = newContact({name:r.name, cat:'Business', status:'nuevo', note:r.reason + ': ' + r.msg, source:'exchange', links:/@/.test(r.reach) ? {email:r.reach} : {}}); save(); render(); openContact(c.id); }
};

/* ---------- formularios ---------- */
const F = {
  regForm: () => { const em = $('#regEmail').value.trim(), h = $('#regHandle').value.trim().toLowerCase(), err = $('#regErr');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { err.textContent = 'Revisa el email.'; $('#regEmail').classList.add('err'); return; }
    const c = handleCheck(h); if (!c.ok) { err.textContent = c.m; $('#regHandle').classList.add('err'); return; }
    UI.reg = {email:em, handle:h, sent:true}; render(); },
  liteForm: () => { const n = $('#ltName').value.trim(), ig = $('#ltIg').value.trim().replace(/^@/, ''), ph = $('#ltPh').value.trim(), msg = $('#ltMsg').value.trim(), ok = $('#ltOk').checked, err = $('#ltErr'), h = $('#ltBtn').dataset.h;
    if (!n) return err.textContent = 'Escribe tu nombre.';
    if (!ig && !ph) return err.textContent = 'Deja tu Instagram o tu teléfono para que pueda escribirte.';
    if (ig && !/^[a-zA-Z0-9._]{1,30}$/.test(ig)) return err.textContent = 'Ese usuario de Instagram no es válido.';
    if (ph && !/^[+\d][\d\s]{6,18}$/.test(ph)) return err.textContent = 'Revisa el teléfono.';
    if (!ok) return err.textContent = 'Necesitamos tu consentimiento para enviar los datos.';
    const now = Date.now(); UI.sends = UI.sends.filter(t => now - t < 6e5);
    if (UI.sends.length >= 3) return err.textContent = 'Has enviado varios contactos seguidos. Espera unos minutos (protección anti-spam).';
    UI.sends.push(now);
    if (h === S.me.handle) { S.requests.unshift({id:uid(), kind:'lite', name:n, ig, phone:ph, msg, at:now, via:'toque'}); save(); }
    const first = (h === S.me.handle ? S.me : PEOPLE[h]).name.split(' ')[0];
    $('#layer .sheet').innerHTML = `<div class="grab"></div>${sh('Enviado')}<p style="font-size:18px">${esc(first)} decidirá si te guarda.</p><p class="mute" style="margin-top:8px">No verá nada más de ti. Si no lo acepta en 30 días, se borra.</p>${h === S.me.handle ? '<a class="btn acc wide" style="margin-top:20px" href="#panel" data-act="close-nav">Verlo en mi bandeja (Panel)</a>' : '<button class="btn sec wide" style="margin-top:20px" data-act="close">Cerrar</button>'}`; },
  colForm: () => { const n = $('#coName').value.trim(), m = $('#coMsg').value.trim(), r = $('#coReach').value.trim(), err = $('#coErr');
    if (!n || !m || !r) return err.textContent = 'Completa nombre, mensaje y cómo contactarte.';
    if (m.length < 20) return err.textContent = 'Cuenta un poco más (mínimo 20 caracteres).';
    if (UI.colH === S.me.handle) { S.collabs.unshift({id:uid(), name:n, reason:$('#coReason').value, msg:m, reach:r, at:Date.now()}); save(); }
    closeSheet(UI.colH === S.me.handle); toast(UI.colH === S.me.handle ? 'Propuesta recibida en tu panel Business' : 'Propuesta enviada (simulado)'); },
  catForm: () => { const n = $('#catName').value.trim(); if (!n) return $('#catErr').textContent = 'Escribe un nombre.'; if (S.cats.some(c => norm(c) === norm(n))) return $('#catErr').textContent = 'Ya existe esa categoría.'; S.cats.push(n); save(); closeSheet(); toast('Categoría creada'); },
  addForm: () => { const n = $('#adName').value.trim(), raw = $('#adLink').value.trim(), err = $('#adErr'); if (!n) return err.textContent = 'El nombre es obligatorio.';
    const links = {}; let link = null;
    if (raw) { const u = raw.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, ''); let m;
      if ((m = u.match(/^instagram\.com\/([\w.]+)/i))) links.instagram = m[1];
      else if ((m = u.match(/^linkedin\.com\/in\/([\w-]+)/i))) links.linkedin = m[1];
      else if ((m = u.match(/^tap\.example\/@([\w.]+)/i))) { link = PEOPLE[m[1]] ? m[1] : null; if (!link) links.web = u; }
      else if ((m = u.match(/^@([\w.]+)$/))) links.instagram = m[1];
      else if (/^[\w-]+(\.[\w-]+)+/.test(u)) links.web = u;
      else return err.textContent = 'No reconocemos ese enlace. Prueba con la URL completa.'; }
    const e = activeEvent(); const c = newContact({name:n, cat:$('#adCat').value, place:$('#adPlace').value.trim(), note:$('#adNote').value.trim(), links, link, source:'manual', event:e ? e.name : ''});
    save(); closeSheet(); toast(`${c.name} añadido`); }
};

/* ---------- eventos globales ---------- */
document.addEventListener('click', e => {
  if (e.target.matches('[data-ov]')) return closeSheet();
  const a = e.target.closest('[data-act]');
  if (a && A[a.dataset.act] && !a.disabled) { if (a.tagName === 'A' && !a.getAttribute('href')?.startsWith('#')) e.preventDefault(); if (a.tagName !== 'A') e.preventDefault(); A[a.dataset.act](a, e); return; }
  const g = e.target.closest('[data-go]'); if (g) location.hash = g.dataset.go;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#layer').innerHTML) closeSheet();
  if (e.key === 'Enter' && e.target.matches('.li[role=button]')) e.target.click();
  if (e.key === 'Enter' && e.target.dataset.chipin) { e.preventDefault(); const v = e.target.value.trim(), arr = getPath(S, e.target.dataset.chipin); if (!v) return;
    if (e.target.dataset.chipin === 'me.icebreakers' && arr.length >= 3) return toast('Máximo 3 frases.');
    if (arr.some(x => norm(x) === norm(v))) return toast('Ya está en la lista.'); arr.push(v); save(); const id = e.target.id; render(); $('#' + id)?.focus(); }
  if (e.key === 'Enter' && e.target.dataset.ctag) { e.preventDefault(); const v = e.target.value.trim(), c = findC(e.target.dataset.ctag); if (v && !c.tags.includes(v)) { c.tags.push(v); save(); } rerenderSheetContact(c.id); $('#ctag')?.focus(); }
});
document.addEventListener('submit', e => { e.preventDefault(); F[e.target.id]?.(); });
function onField(e) {
  const el = e.target, val = el.type === 'checkbox' ? el.checked : el.value;
  if (el.id === 'schedOn') { S.mode.schedOn = val; S.mode.ovr = null; save(); return render(); }
  if (el.dataset.bind) { setPath(S, el.dataset.bind, val); save(); if (el.dataset.pv) refreshPv(); if (el.dataset.bind.startsWith('me.vis') && e.type === 'change') { const d = el.closest('details'); if (d) { const k = d.dataset.sec; d.querySelector('summary .vis').innerHTML = `<span class="vmini ${S.me.vis.social[k] ? 'on' : ''}">S</span><span class="vmini ${S.me.vis.business[k] ? 'on' : ''}">B</span>`; } else if (cur === 'modos') render(); }
    if (el.dataset.bind === 'mode.def') render(); if (el.dataset.bind === 'me.name' && cur === 'onboarding') {} return; }
  if (el.dataset.rule && e.type === 'change') { const r = S.mode.rules.find(x => x.id === el.dataset.rule); r[el.dataset.f] = val; save(); return render(); }
  if (el.dataset.cf) { const c = findC(el.dataset.id); if (el.dataset.cf === 'name' && !val.trim()) return; if (el.dataset.cf.startsWith('rem.') && !c.rem) c.rem = {date:'', text:'', done:false}; setPath(c, el.dataset.cf, val); save(); return; }
  if (el.dataset.ui) { UI[el.dataset.ui] = val; if (el.dataset.ui === 'cq') { $('#clist').innerHTML = contactList(); } else render(); return; }
  if (el.id === 'regHandle') { const r = handleCheck(el.value.trim().toLowerCase()), m = $('#hcMsg'); m.className = r.ok ? 'okmsg' : el.value ? 'errmsg' : 'hint'; m.textContent = el.value ? r.m : 'Será tu URL permanente.'; el.classList.toggle('err', !r.ok && !!el.value); }
}
document.addEventListener('input', e => { if (e.target.type === 'file') return; onField(e); });
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.photo) return readPhoto(el);
  if (el.matches('select,[type=checkbox],[type=date],[type=time]')) onField(e);
});
document.addEventListener('toggle', e => { const d = e.target; if (d.matches?.('details.ed')) d.open ? UI.open.add(d.dataset.sec) : UI.open.delete(d.dataset.sec); }, true);
function readPhoto(el) {
  const f = el.files && el.files[0]; if (!f) return;
  if (!f.type.startsWith('image/')) return toast('Ese archivo no es una imagen.');
  if (f.size > 8 * 1024 * 1024) return toast('La imagen pesa más de 8 MB. Prueba con otra.');
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { const s = 320, c = document.createElement('canvas'); c.width = c.height = s; const k = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, s, s); setPath(S, el.dataset.photo, c.toDataURL('image/jpeg', .84)); save(); render(); toast('Foto actualizada'); };
    img.onerror = () => toast('No se pudo leer la imagen.'); img.src = r.result; };
  r.readAsDataURL(f);
}
window.addEventListener('hashchange', () => { if ($('#layer').innerHTML) $('#layer').innerHTML = ''; render(); });
setInterval(() => { if (!document.hidden && ['panel', 'modos'].includes(cur) && !document.activeElement?.matches('input,textarea,select')) render(); }, 60000);

/* ---------- arranque ---------- */
const hot = window.claude?.hot;
function start(d) { S = load(d); render(); hot?.snapshot?.(() => S); }
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
