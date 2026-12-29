# TAP — Análisis crítico, propuesta de producto y plan

> Documento de trabajo · 29 dic 2026
> Convención: **[DATO]** = verificable / hecho técnico conocido · **[HIPÓTESIS]** = estimación que hay que validar · **[PROTOTIPO]** = solo se resuelve con pruebas físicas.

---

## 0. Resumen en una página

**Veredicto:** el concepto tiene potencial, pero **no por el NFC** (es una commodity de céntimos) ni por el perfil web (Linktree, Popl, Linq, Blinq y HiHello ya existen). El potencial está en la combinación de tres cosas que nadie junta bien:

1. **Un objeto que llevas siempre** (la funda) frente a tarjetas NFC que se olvidan en casa.
2. **Una identidad con modos** (Social / Business) que el servidor resuelve, sin reprogramar nada.
3. **Una memoria de con quién te cruzas**: guardar a alguien en 5 segundos con *dónde, cuándo y de qué hablasteis*, y que TAP te lo devuelva cuando lo necesites.

El punto 3 es el que genera uso recurrente. Los puntos 1 y 2 consiguen el primer uso y la venta.

**Decisiones clave que propongo (y que cambian tu planteamiento):**

| # | Decisión | Por qué |
|---|---|---|
| 1 | **Guardar contactos con nota y categoría entra en el MVP 1**, no en el MVP 2 | Sin ello no hay retención que medir; el MVP 1 sería solo un "qué curioso". |
| 2 | **2 modos al lanzar (Social y Business)**. Night es un *preset* de Social. Day y Personal desaparecen como modos | 4 modos confunden; casi nadie mantiene 4 perfiles. La arquitectura admite N modos (más en Plus). |
| 3 | **"Social Dating" no existe como sección**. Se integra en Social como "Qué busco" opcional + rompehielos | La palabra "dating" hunde la marca y asusta a la mitad del público. TAP ayuda a conocerse; no es una app de ligar. |
| 4 | **El chip NFC guarda un ID de funda opaco, no tu @usuario** (`tap.xx/c/8F3K2Q` → redirige a tu perfil) | Permite cambiar de usuario, desactivar una funda perdida, regalar o vender la funda y activarla de forma segura. |
| 5 | **El chip se bloquea contra escritura en fábrica** | Una etiqueta NTAG sin bloquear puede reescribirla cualquiera con una app gratuita. En una fiesta, alguien podría redirigir tu funda a una web maliciosa. |
| 6 | **Intercambio para quien no tiene TAP**: tarjeta exprés de 10 segundos (nombre + Instagram o teléfono) sin crear cuenta | Es el bucle viral. Si para devolver el contacto hay que registrarse, la reciprocidad muere. |
| 7 | **"Estoy en…" (sesiones de evento)**: activas un evento y todo lo que guardes queda etiquetado con lugar y fecha | Es lo que más mejora el "después" y es barato de construir. |
| 8 | **Validar antes de fabricar moldes**: 100 unidades con funda comercial + etiqueta con ferrita + inserto impreso | El molde cuesta miles de euros. Primero hay que demostrar el uso. |
| 9 | **El negocio real probablemente sea hardware + skins + equipos (B2B)**, no la suscripción B2C | La conversión a pago en apps de contactos es baja; las skins tienen recompra y los equipos compran por volumen. |
| 10 | **Riesgo de marca "TAP" a revisar antes de invertir en branding** | "TAP" es genérico y existe TAP Air Portugal. Hay que consultar EUIPO/OEPM en las clases 9, 18 y 42. El dominio tap.com no es realista. |

---

## 1. Análisis crítico

### 1.1 Lo que tiene verdadero potencial
- **Fricción real en entornos ruidosos.** Dictar un @usuario en una discoteca falla de verdad. Este es el caso de uso más fuerte para enseñar en vídeo (TikTok/Reels).
- **La funda como accesorio de moda.** Si la funda gusta sin el NFC (principio 9), cada venta es un cartel andante. Las skins aportan recompra y conversación ("¿y eso?").
- **Contexto tras el encuentro.** LinkedIn guarda a quién conoces, pero no dónde ni por qué. La agenda del móvil no guarda nada de eso. "Conocí a Marta en la Startup Night; quiere un diseñador" es información valiosa que hoy se pierde.
- **Una sola identidad para la vida social y la profesional, con modos.** Los competidores se centran en la tarjeta de visita para empresas. TAP puede ser la primera marca *lifestyle* de la categoría.

### 1.2 Lo que sobra (o se retrasa)
| Funcionalidad | Decisión | Motivo |
|---|---|---|
| 4 modos (Day/Night/Business/Personal) | **Fusionar en 2 + presets** | Mantenimiento mental alto; Day ≈ Personal. |
| Sección "Social Dating" | **Eliminar como sección** | Riesgo de marca y de seguridad; queda como campo opcional en Social. |
| Galería de fotos, libros, viajes, música por separado | **Fusionar en "Sobre mí" con chips de intereses + 1–3 fotos** | El perfil se vuelve un cuestionario; nadie lee 8 secciones en una fiesta. |
| Embeds de Spotify/YouTube | **Solo enlaces en MVP** | Cargan lento en móvil tras escanear, que es el peor momento para esperar. |
| Notificaciones push | **Email + "bandeja" web** en MVP | Sin app nativa el push web en iOS exige instalar la PWA: es fricción. |
| CRM con pipeline | **No** | Basta con tener estado de seguimiento + recordatorio. |
| Descubrimiento público / directorio de usuarios | **Nunca** | Convertiría TAP en una red social (principio 6) y en un riesgo de acoso. |
| Biblioteca de frases "descaradas" | **Sí, pero curada** | Gustan, pero pueden ser desagradables. Ninguna frase sexual explícita. |

### 1.3 Problemas de adopción (los serios)
1. **Gesto socialmente raro.** "¿Me acercas tu móvil a mi funda?" hay que enseñarlo. **Mitigación:** marca visible "toca aquí" en la skin, QR de respaldo siempre visible en la pantalla del dueño y contenido en redes que normalice el gesto.
2. **El receptor no conoce TAP.** La buena noticia: el NFC funciona sin app en iPhone (lectura en segundo plano desde iPhone XS **[DATO]**) y en la mayoría de Android con NFC activado. La mala: **el iPhone muestra una notificación que hay que tocar**, no abre la web directamente **[DATO]**. Hay que diseñar para ese segundo de duda.
3. **El dueño está con su propio móvil en la mano.** Escanear es pasivo para él. El intercambio de vuelta debe pasar en el móvil del *visitante*.
4. **Efecto novedad.** Si TAP solo sirve en el momento del toque, el uso cae en semanas. **La retención depende de la agenda, no del toque.** Por eso la agenda debe servir también para gente que no tiene TAP (alta manual rápida, pegar un enlace de Instagram o LinkedIn).
5. **Ciclo anual de iPhone.** Cada modelo cambia de dimensiones; el stock de fundas caduca. **Mitigación:** tiradas cortas, preventa y, más adelante, un accesorio universal (ver §3.7).
6. **Valor de red bajo al principio.** El intercambio mutuo entre dos usuarios TAP es mágico, pero raro durante el primer año. Todo debe funcionar bien cuando solo una de las dos personas tiene TAP.

### 1.4 Qué haría que la gente vuelva
- **Recordatorios de seguimiento** ("Escribe a Pablo — dijo que te pasaba el contacto del inversor").
- **Resumen semanal** por email: *"Esta semana conociste a 6 personas. 2 tienen seguimiento pendiente."*
- **Búsqueda por contexto**: "la chica del Bonsái que hacía cerámica", con texto libre sobre notas, lugar y evento.
- **Cambio de modo al salir** (programado o en un toque desde el icono en pantalla de inicio).
- **Drops de skins** (recompra estacional, ediciones limitadas con locales/artistas).

### 1.5 Qué puede copiar un competidor en semanas
Perfil web, NFC en funda, modos, QR, exportar vCard. **Todo lo técnico es copiable.**

### 1.6 Qué es realmente diferencial (y defendible a medio plazo)
1. **Marca y diseño del objeto**: posicionamiento lifestyle premium, unisex, colecciones. Es difícil de copiar *bien*.
2. **Los datos de contexto que acumula cada usuario** (notas, eventos, historial). Generan coste de cambio: si te vas, pierdes tu memoria.
3. **Intercambio con consentimiento sin obligar a registrarse**, bien resuelto en UX.
4. **Comunidad local**: locales y eventos "TAP friendly" en Madrid/Barcelona.
5. Opcional: **"Conexión verificada en persona"** con chips NTAG 424 DNA (cada toque genera una firma única que el servidor verifica). Así se demuestra que el contacto se hizo cara a cara, lo que sirve contra el spam y aporta confianza. Requiere prototipo y cuesta más por chip.

### 1.7 Qué construir primero
1. Web: perfil público rápidísimo en móvil + guardar contacto (vCard) + guardar en TAP con nota + tarjeta exprés de vuelta.
2. Prueba física con funda comercial + etiqueta con ferrita (sin molde propio).
3. Medición: toques/semana, tasa de intercambio de vuelta, contactos con nota, retención a 30 días.
4. Solo si los números pasan los umbrales (§14.4): diseño industrial propio y moldes.

---

## 2. Propuesta final de producto

**TAP es una identidad que se comparte con un toque y una memoria de las personas que conoces.**

- **Hardware:** TAP Case (base protectora con NFC fijo y MagSafe) + TAP Skins (placas intercambiables, sin electrónica).
- **Software (web, sin app):**
  - **TAP Profile** — una URL permanente con dos modos (Social, Business) y visibilidad por bloque.
  - **TAP Connect** — intercambio con consentimiento: guardar, devolver el tuyo (con o sin cuenta) y aceptar.
  - **TAP Contacts** — agenda con contexto: categoría, evento, lugar, nota, recordatorio, estado.
  - **TAP Opportunities** — qué ofreces / qué buscas (en Business) y coincidencias dentro de *tus* contactos.
- **Funciona sin la funda:** QR, enlace, tarjeta de Wallet (fase 2) y alta manual de contactos.

**Propuesta de valor**
- Social: *"Deja de deletrear tu Instagram."*
- Business: *"Cada persona que conoces, con su contexto, en un sitio."*
- Paraguas: *"Your identity. Your connections."*

---

## 3. Producto físico: TAP Case

### 3.1 Arquitectura (vista en capas, de dentro hacia fuera)
```
[ iPhone ]
  └─ Forro interior microfibra (0,3 mm)
  └─ BASE: carcasa PC rígida + bumper TPU/TPE (protección de esquinas, borde elevado cámara/pantalla)
       ├─ Anillo magnético MagSafe (zona central, alineado con la bobina del iPhone)
       ├─ Lámina de ferrita + etiqueta NFC (tercio inferior, FUERA del anillo y de la bobina)
       └─ Bandeja rebajada para la skin + 4 pestañas de retención
  └─ SKIN: placa decorativa 0,8–1,2 mm, NO metálica, con ventana circular sobre el anillo MagSafe
```

### 3.2 Decisiones técnicas y por qué
| Requisito | Solución propuesta | Estado |
|---|---|---|
| NFC legible con la funda montada | Etiqueta NTAG21x con **respaldo de ferrita** (tipo "on-metal") en la base, tercio inferior. La skin queda encima (≤1,2 mm, no metálica) | **[PROTOTIPO]** medir distancia de lectura con iPhone y 5+ Android con skin montada |
| Que la skin no bloquee la antena | Prohibir skins metálicas o de fibra de carbono conductora en la colección inicial. Materiales: PC/PMMA lacado, cuero vegano sobre PC, madera laminada ≤0,6 mm, textil | Metal = bloqueo **[DATO]**; resto **[PROTOTIPO]** |
| Compatibilidad MagSafe y carga inalámbrica | Anillo magnético en la base; **ventana circular en la skin** sobre el anillo para no añadir distancia; NFC fuera de la zona de la bobina | Objetos metálicos/NFC sobre la bobina pueden activar la detección de objetos extraños o calentarse **[DATO general Qi]**; posición exacta **[PROTOTIPO]** |
| Que tu propio iPhone no lea tu funda | Antena NFC del iPhone en la parte superior trasera **[DATO]**; etiqueta abajo + ferrita entre teléfono y etiqueta | **[PROTOTIPO]** verificar que no aparecen notificaciones al dueño |
| Interferencia con Apple Pay del dueño | El terminal de pago lee por la parte superior; etiqueta abajo + ferrita | **[PROTOTIPO]** probar en 3 tipos de TPV |
| La skin no se desprende | Retención **mecánica** principal (labio perimetral + 4 pestañas a presión) + 2 imanes pequeños de esquina solo como "clic" de guiado, lejos del anillo | Imanes de esquina podrían desalinear MagSafe **[PROTOTIPO]**; alternativa: sin imanes, solo pestañas |
| Que no la reprogramen | Bloqueo permanente (lock bits) tras escribir la URL en fábrica, o NTAG 424 DNA | **[DATO]** NTAG sin bloquear es reescribible |
| Grosor total | Objetivo ≤ 2,6 mm en la trasera con skin | **[HIPÓTESIS]** con fuerza MagSafe aceptable |

> **No afirmo** compatibilidad certificada con MagSafe (el programa "Made for MagSafe" de Apple tiene su propio proceso de certificación). Hasta tenerla, la comunicación debe decir *"con imanes compatibles con accesorios MagSafe"* tras pruebas propias.

### 3.3 Modelo inicial
Un solo modelo: **el iPhone Pro de la generación actual con más cuota en España** (verificar datos de cuota antes de decidir; los Pro concentran el público premium). La variante Pro Max sale en la segunda tirada.

### 3.4 Identidad visual de la funda
- **Logotipo:** palabra "TAP" en grotesca condensada, con la A sin travesaño sustituida por un punto. El punto es el "toque" y es también el símbolo.
- **Marca de toque:** un punto de 6 mm grabado en el mismo sitio en todas las skins (tercio inferior), que señala dónde acercar el móvil. La marca indica dónde tocar sin necesidad de explicarlo.
- **Ventana MagSafe:** el anillo de la base se ve a través de la skin. Es la firma visual de TAP, reconocible a distancia.

### 3.5 Colección inicial "Serie 01"
| Skin | Material | Precio objetivo |
|---|---|---|
| Grafito | PC lacado mate soft-touch | incluida con la base |
| Hueso | PC lacado mate | 19 € |
| Salvia | PC lacado mate | 19 € |
| Cobalto | PC brillo profundo | 19 € |
| Noche | Cuero vegano negro sobre PC | 29 € |
| Edición local (limitada, 300 u.) | Impresión UV de artista/local | 25 € |

Base en 2 colores (Negro, Blanco roto) para que cualquier skin combine.

### 3.6 Packaging y apertura
1. Caja rígida estrecha y mate con faja de papel. Al abrirla, la funda aparece sola sobre un hueco.
2. Bajo la funda: tarjeta **"Antes de ponértela"** → *"Acerca tu iPhone a la funda."* El primer toque abre la activación de **esa** funda.
3. La tarjeta lleva un **código de activación de 6 caracteres** (evita que alguien active una funda ajena en tienda).
4. Segunda capa: skin incluida + mini-guía de cambio de skin (3 viñetas).
5. Sin plástico; papel FSC.

### 3.7 Diferenciación frente a otras fundas premium
- Funcionalidad útil sin app; las fundas premium son solo estética y protección.
- Sistema de skins: cambiar de estilo cuesta 19 €, no 59 €.
- Identidad de marca con la ventana MagSafe visible y el punto de toque.
- **Fase 2:** "TAP Disc", un accesorio magnético universal con NFC para Android y otros iPhone. Reduce el riesgo del ciclo anual.

### 3.8 Plan de pruebas físicas (antes de fabricar)
1. Banco de lectura: distancia y tasa de éxito en 20 toques × 8 teléfonos × 4 materiales de skin.
2. Carga: MagSafe y Qi con skin. Temperatura de etiqueta tras 30 min de carga.
3. Autolectura: 1 semana de uso diario por 10 personas; registrar notificaciones fantasma.
4. Apple Pay del dueño en 3 TPV.
5. Retención de skin: caídas desde 1,2 m (6 caras), 500 ciclos de quitar y poner.
6. Envejecimiento: lacas y cuero vegano (abrasión, amarilleo).

---

## 4. TAP Profile

### 4.1 Bloques del perfil (simplificados)
| Bloque | Contenido | Por defecto en Social | Por defecto en Business |
|---|---|---|---|
| Cabecera | Foto, nombre, frase, ciudad (opcional), portada/color | ✔ | ✔ |
| Redes sociales | Instagram, TikTok, Spotify, YouTube, X, otras | ✔ | — |
| Sobre mí | Descripción, intereses (chips), 1–3 fotos | ✔ | — |
| Rompehielos | 1–3 preguntas o frases | ✔ | — |
| Qué busco (social) | Amistad, plan, conocer gente, algo más… (opcional, 18+) | — (opt-in) | — |
| Profesional | Empresa, cargo, qué hago, servicios, web, LinkedIn | — | ✔ |
| Proyectos | 1–4 tarjetas con enlace | — | ✔ |
| Oportunidades | Ofrezco / Busco (chips) | — | ✔ |
| Contacto | Email, WhatsApp, teléfono. **Nunca visible por defecto** | — | Email profesional |

Edad: campo opcional, oculto por defecto. Apellido: opcional en Social.

### 4.2 Edición
- Editor "lo que ves es lo que hay": tocas un bloque y lo editas en el sitio.
- Cada bloque tiene un interruptor por modo (matriz de visibilidad).
- Onboarding en 3 pantallas con un perfil útil en < 2 minutos: foto+nombre+frase → redes → modo.

---

## 5. TAP Modes

- **Social** (preset "Night": fondo oscuro, sin apellido ni ciudad, solo Instagram + rompehielos).
- **Business**.
- Plus: hasta 4 modos personalizados.
- **Programación:** reglas simples del tipo "Business L–V 9:00–19:00; resto Social". Zona horaria del dueño.
- **Cambio manual que manda**: cambiar a mano anula la programación hasta la siguiente franja (mostrado en el panel).
- **Indicador permanente** en el panel: "Si alguien toca tu funda ahora verá: SOCIAL".
- Atajo PWA "Cambiar modo" en la pantalla de inicio.
- Resolución en servidor: `GET /c/{caseId}` → busca el dueño → calcula el modo activo → 302 a `/@usuario` (que renderiza ese modo). El chip nunca cambia.

---

## 6. TAP Connect: flujo de intercambio

```
Visitante acerca su móvil
   → (iPhone) notificación "Abrir tap.xx" → toca
   → Perfil público del dueño (sin cuenta, sin cookies de seguimiento)
        ├─ [Guardar contacto]  → descarga .vcf (va a la agenda del móvil)
        ├─ [Guardar en TAP]    → si tiene cuenta: se guarda + hoja rápida de contexto
        │                        si no: "Crea tu TAP gratis" (magic link) o solo vCard
        └─ [Enviarle el mío]
              ├─ con cuenta TAP: elige qué modo enviar → solicitud al dueño
              └─ sin cuenta: tarjeta exprés (nombre + IG o teléfono + casilla de consentimiento
                 + anti-bot) → solicitud al dueño
   → Dueño recibe en su bandeja: "Lucía te ha enviado su perfil" → [Guardar] [Ignorar] [Bloquear]
   → Si acepta y ambos son TAP: conexión mutua (cada uno ve lo que el otro eligió compartir)
```

Reglas:
- Escanear **no** da ningún dato del visitante al dueño. Solo cuenta un contador agregado ("12 visitas esta semana"), que se puede desactivar.
- No existe "quién ha visto tu perfil".
- El dueño puede limitar las solicitudes: *cualquiera / solo en las 2 h siguientes a un toque de mi funda / nadie*.
- Límite de solicitudes por IP/dispositivo y anti-bot (Cloudflare Turnstile).

---

## 7. TAP Contacts

Ficha: nombre, foto (si comparte), enlace TAP vivo, redes, **cuándo**, **dónde**, **evento**, categoría, etiquetas, nota privada, recordatorio, estado (*Nuevo → Hablando → Seguimiento → Hecho*).

- **Hoja rápida tras guardar** (5 s): categoría (chips), "dónde" prerellenado con el evento activo y una nota de una línea.
- **"Estoy en…"**: activas una sesión ("Startup Night · Espacio X") y todo lo que guardes ese día queda agrupado. Caduca a las 12 h.
- Búsqueda de texto libre sobre nombre, nota, lugar, evento y etiquetas. Filtros por categoría, estado y fecha.
- Alta manual: nombre + pegar enlace (Instagram/LinkedIn/TAP) → ficha con el mismo contexto. **Así la agenda es útil sin NFC.**
- Exportar CSV y vCard (todas o filtradas). Eliminación individual y masiva.
- Datos vivos frente a copia: si el contacto es usuario TAP, su ficha muestra su perfil *actual* (lo que comparte contigo). Si borra su cuenta, desaparecen sus datos y solo quedan tus notas.

---

## 8. TAP Social

- Preset Night, rompehielos y "Qué busco" opcional (18+).
- **Biblioteca de frases** (ejemplos, en la app hay más):
  - Coquetas: *"Te aviso: sonrío más de lo que contesto."*
  - Divertidas: *"Bailo fatal pero con muchísima convicción."*
  - Descaradas: *"Si has llegado hasta aquí, ya me debes una conversación."*
  - Irónicas: *"Perfil verificado por mi madre."*
  - Románticas: *"Sigo creyendo en las conversaciones que se alargan hasta que cierran el bar."*
  - Absurdas: *"Tengo una teoría sobre las palomas y necesito público."*
- Rompehielos tipo pregunta: *"¿Cuál es la canción que nunca te saltas?"*
- Prohibido por diseño: puntuaciones, swipes, ubicación en tiempo real, ver quién te escaneó, directorio.
- Seguridad: Night oculta apellido, ciudad y contacto directo por defecto. Botón "Bloquear y denunciar" en cada solicitud.

---

## 9. TAP Business y Opportunities

- Perfil profesional + **Oportunidades**: chips "Ofrezco" (p. ej. *Diseño de producto, Inversión pre-seed*) y "Busco" (*Clientes B2B, Cofundador técnico*).
- **Coincidencias dentro de tu agenda**: "3 de tus contactos ofrecen algo que buscas". Solo con datos que esas personas hacen públicos en su modo Business. No existe un buscador global.
- **Solicitud de colaboración**: formulario corto en el perfil público (motivo + mensaje + cómo contactarte), con anti-spam.
- No hay pipeline ni CRM. Se puede exportar a CSV para quien use HubSpot y similares.
- Fase 3: **TAP Teams** (empresas): fundas con la marca del cliente, perfiles gestionados, plantilla de empresa y exportación al CRM. Es la línea con más ticket.

---

## 10. Recorrido completo

| Fase | Qué hace el usuario | Qué hace TAP |
|---|---|---|
| Antes | Crea perfil, elige modo, activa "Estoy en…" | Sugiere preset según hora/día; muestra qué verá quien toque |
| Durante | Toque o QR; el otro guarda o devuelve | Perfil en < 1 s (SSR + caché), vCard, tarjeta exprés |
| Justo después | Hoja rápida de contexto | Prerellena evento, lugar y fecha |
| Días después | Busca, recuerda, escribe | Recordatorio, resumen semanal, enlaces directos a DM/WhatsApp/email |
| Semanas después | Organiza | Estados, etiquetas, exportación, limpieza ("¿borrar contactos sin nota de hace 6 meses?") |

Mejoras propuestas evaluadas:

| Propuesta | Utilidad | Frecuencia | Diferenciación | Facilidad | Monetización | Riesgo privacidad | Decisión |
|---|---|---|---|---|---|---|---|
| "Estoy en…" (sesión de evento) | Alta | Media | Alta | Alta | Media | Bajo | **MVP 2** |
| Resumen semanal por email | Alta | Semanal | Media | Alta | Baja | Bajo | **MVP 2** |
| Tarjeta exprés sin cuenta | Muy alta | Por toque | Alta | Media | Indirecta (viral) | Medio (consentimiento) | **MVP 1** |
| Tarjeta en Apple/Google Wallet con QR | Alta | Alta | Media | Media | Baja | Bajo | **MVP 2** |
| Conexión verificada (NTAG 424) | Media | Por toque | Alta | Baja | Media | Bajo | Investigar |
| Escaneo de tarjetas de visita (OCR) | Media | Baja | Baja | Media | Plus | Medio | Fase 3 |
| Nota de voz transcrita | Alta | Media | Media | Media | Plus | Medio | Fase 3 |
| Ubicación GPS automática | Media | — | Baja | Alta | — | **Alto** | **No** (solo lugar escrito o elegido) |
| Ver quién te escaneó | — | — | — | — | — | **Inaceptable** | **No** |

---

## 11. Diseño (resumen; el detalle visual está en el prototipo)

- **Identidad:** tinta casi negra `#0E0F12`, blanco `#FFFFFF`, gris piedra `#E9E8E4` y un único acento **Cobalto TAP** `#2F45FF`. Night usa fondo `#0E0F12` con acento rosa `#FF8FA3`.
- **Tipografía:** Inter Tight (titulares, peso 600, tracking negativo) + Inter (texto).
- **Forma:** radios 14–22 px, superficies planas, sin sombras duras; animación 150–220 ms con `ease-out` y sin movimiento si el usuario lo prefiere.
- **Componentes:** botón primario/secundario/fantasma, chips de selección, interruptor, hoja inferior (bottom sheet), tarjeta de contacto, píldora de modo, toast, estado vacío con acción.
- **Pantallas en el prototipo:** landing, registro, onboarding, panel, editor, modos, perfil público (3 modos), simulación de escaneo, guardar conexión, agenda, Business, ajustes, privacidad y precios. Incluye estados vacíos, errores (usuario ocupado, archivo grande, campos), confirmaciones y casos límite (funda desactivada, perfil inexistente).

---

## 12. Privacidad, seguridad y confianza (RGPD / LOPDGDD)

- **Base jurídica:** ejecución del contrato (perfil y cuenta) y consentimiento explícito (intercambio, "Qué busco", emails de resumen). Minimización por defecto.
- **Edad:** cuenta desde 14 años (LOPDGDD art. 7) **[DATO]**; Social con "Qué busco" y preset Night **solo 18+** (declaración + revisión de denuncias).
- **Visibilidad por bloque y por modo**; contacto directo nunca público por defecto.
- **Visitas:** sin cookies de seguimiento en perfiles públicos (analítica agregada sin cookies). IP solo con hash rotatorio diario para limitar abusos; nunca se muestra al dueño.
- **Datos de terceros en la agenda:** las notas privadas sobre otras personas son datos personales. Se cifran en reposo, solo las ve su autor y no se usan para nada más, ni para entrenar modelos. Si un usuario TAP borra su cuenta, sus datos desaparecen de las agendas ajenas (quedan las notas del autor).
- **Derechos:** exportar todo (JSON + CSV), borrar cuenta (efectivo inmediato, purga en 30 días de copias de seguridad), borrar conexiones y revocar lo compartido con alguien.
- **Anti-spam:** límites por IP/dispositivo, Turnstile, modo "solo tras toque", bloqueo y denuncia.
- **Suplantación:** usuarios reservados (marcas y famosos), verificación de email obligatoria, verificación opcional de Instagram/LinkedIn (código en la bio), insignia "verificado" y reclamación de @usuario por marca registrada.
- **Enlaces:** comprobación con Google Safe Browsing antes de publicar; bloqueo de acortadores sospechosos.
- **Funda perdida:** desactivar en un toque. Esa funda muestra "Este TAP está desactivado" sin datos del dueño.
- Pendiente con un asesor legal: términos, política de privacidad, registro de actividades, encargados de tratamiento (proveedores con región UE) y evaluación de impacto (EIPD) para Social 18+.

---

## 13. Modelo de negocio

### 13.1 Precios propuestos **[HIPÓTESIS, validar con test de precio]**
| Producto | Precio (IVA incl.) |
|---|---|
| TAP Case (base + 1 skin) | 59 € (lanzamiento/preventa 49 €) |
| TAP Skin | 19 € (cuero vegano 29 €, ediciones 25 €) |
| Pack Case + 3 skins | 89 € |
| TAP Free | 0 € — perfil, 2 modos, QR, guardar ilimitado, notas, categorías, recordatorios básicos, exportar |
| TAP Plus | 3,99 €/mes o 29 €/año — modos extra y programación avanzada, temas premium, dominio/usuario corto, Opportunities avanzado, resumen semanal avanzado, nota de voz (fase 3) |
| TAP Teams | 6–9 €/usuario/mes + fundas personalizadas por volumen |

Gratis siempre: ver perfiles, compartir redes, guardar perfiles y notas. Cobrar por eso contradice el producto.

### 13.2 Costes unitarios **[HIPÓTESIS para tirada de 1.000–3.000 u.; pedir 3 presupuestos]**
| Concepto | Estimación |
|---|---|
| Base (PC+TPU, con imanes) | 5–9 € |
| Etiqueta NFC con ferrita (NTAG21x) / NTAG 424 DNA | 0,30–0,80 € / 0,80–1,50 € |
| Skin incluida | 1,5–4 € |
| Packaging | 2–4 € |
| Montaje, codificación y bloqueo del chip, QC | 0,8–1,5 € |
| Transporte a España + aranceles | 1–2,5 € |
| **Total landed** | **~11–21 €** |
| Moldes (base + skin), una vez | **6.000–20.000 €** |

### 13.3 Economía por cliente (caso base) **[HIPÓTESIS]**
- Funda 59 € → 48,76 € sin IVA. Coste 15 € · envío/fulfillment 5 € · pasarela 1,5 € · devoluciones/garantía 2,5 € → **contribución ≈ 24,8 €**.
- Skins: 35 % compra 1,5 skins en 12 meses → 0,35 × 1,5 × (15,7 − 3 − 2,5) ≈ **5,4 €**.
- Plus: 4 % de usuarios activos × 24 € netos/año ≈ **1 €**.
- **Contribución a 12 meses ≈ 31 €.** Con un CAC de pago de 20–35 € **[HIPÓTESIS]**, el negocio **no se sostiene solo con publicidad de pago**. Necesita:
  1. Bucle orgánico: cada perfil visto lleva el pie "Crea tu TAP"; el objetivo es que más del 30 % de los clientes lleguen por recomendación o por escanear.
  2. Contenido orgánico (el gesto es muy grabable).
  3. B2B (Teams/eventos), donde el ticket por cuenta multiplica el valor.
- **Margen bruto de hardware** (precio sin IVA vs. landed): ~57–77 %.

### 13.4 Riesgos comerciales
Marca "TAP" registrable y dominio · stock por cambio de modelo de iPhone · Apple cambia la lectura NFC o la posición de MagSafe · competidores con capital (Popl/Linq) lanzan una funda · la percepción de "app para ligar" · baja frecuencia de uso fuera de eventos · devoluciones por expectativas técnicas (Android sin NFC activo).

---

## 14. Lanzamiento en España

### 14.1 Posicionamiento
Accesorio lifestyle con superpoder, no "tarjeta de visita digital". La marca se presenta en vídeo (el gesto), en eventos y en la calle.

### 14.2 Mensajes
- "Deja de deletrear tu Instagram."
- "Un toque. Y no se te olvida quién era."
- "De día, tu empresa. De noche, tu Instagram. La misma funda."
- "Tu funda ya no es solo una funda."

### 14.3 Canales
- **Contenido**: formato "pedir el Instagram en una discoteca: con TAP vs. sin TAP"; series en la calle en Madrid/Barcelona.
- **Microinfluencers** (10–80k) de lifestyle, ocio nocturno, tech y emprendimiento. Se les regala el producto y cobran por afiliación. Nada de grandes cuentas hasta validar la conversión.
- **Locales**: 5–10 locales piloto con "TAP Night" (código de skin exclusiva, mesa con funda demo). **Eventos de emprendimiento**: afterworks, comunidades de startups, ferias (4YFN/MWC en Barcelona, South Summit en Madrid: confirmar fechas).
- **Universidades / másteres / escuelas de negocio** (networking de alumnos).
- **Recomendación**: 3 amigos que compran = skin gratis; código personal en el pie de tu perfil.

### 14.4 Experimentos para validar la demanda (antes de los moldes)
| # | Experimento | Métrica | Umbral para seguir **[HIPÓTESIS]** |
|---|---|---|---|
| E1 | Landing con 2 propuestas (Social vs Business), tráfico de pago 600–1.000 € | Visita→lista de espera; lista→reserva con depósito de 10 € | ≥ 8 % lista; ≥ 2 % depósito |
| E2 | Test de precio 49/59/69 € en la reserva | Conversión por precio | Elegir el máximo con caída < 25 % |
| E3 | Beta concierge: 100 usuarios con funda comercial + etiqueta + web MVP (4 semanas) | % con ≥ 1 toque/semana en la semana 4; % de visitantes que devuelven perfil; % de contactos con nota; retención a 30 días | ≥ 40 %; ≥ 15 %; ≥ 30 %; ≥ 25 % |
| E4 | 2 eventos profesionales | Contactos guardados por asistente y seguimiento a 7 días | ≥ 5; ≥ 1 |
| E5 | 2 locales nocturnos | Intercambios por noche, incidencias/denuncias | ≥ 20; 0 graves |
| E6 | Preventa de skin limitada | Tasa de compra entre beta testers | ≥ 20 % |

**Criterio para parar o pivotar:** si E3 falla en uso semanal y retención, el problema no es la funda. En ese caso, pivotar a B2B (eventos/equipos) o a un accesorio universal antes de invertir en moldes.

---

## 15. Arquitectura tecnológica

### 15.1 Comparativa breve
| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| **Next.js + Supabase (Postgres)** | SSR rápido para perfiles, Postgres relacional (contactos, permisos), Auth y Storage incluidos, RLS | Dependencia de Supabase (mitigable: es Postgres estándar) | **Recomendado** |
| Next.js + Firebase | Rápido de empezar | NoSQL incómodo para relaciones y permisos por bloque; consultas de agenda complejas | No |
| Backend propio (Node/Nest + Postgres en AWS) | Control total | Más operación para un equipo de 1–3 personas | Más adelante, si hace falta |

### 15.2 Stack recomendado
- **Frontend:** Next.js (App Router, React, TypeScript), CSS con tokens propios. Perfil público renderizado en servidor y cacheado en el edge (objetivo LCP < 1 s en 4G).
- **Backend:** Route Handlers / Server Actions de Next.js + funciones de Postgres. Trabajos programados (recordatorios, resúmenes) con cron de Vercel o Supabase.
- **Base de datos:** Postgres (Supabase, región UE) con Row Level Security.
- **Autenticación:** magic link por email + Sign in with Apple + Google. Sin contraseñas.
- **Almacenamiento:** Supabase Storage (fotos redimensionadas a WebP en la subida, EXIF borrado).
- **Email:** Resend o Postmark (UE). **Pagos:** Stripe (suscripción) + Shopify o Stripe Checkout para hardware.
- **Anti-bot:** Cloudflare Turnstile. **Errores:** Sentry. **Analítica:** Plausible o similar, sin cookies.
- **Dominios:** `tap.xx` para perfiles, y un dominio corto para el chip (`t.xx/c/ID`), separado para poder cambiar la web sin tocar los chips.

### 15.3 Modelo de datos (esencial)
```
users(id, email, created_at, birth_year?, locale, tz, plan)
profiles(id, user_id, handle UNIQUE, display_name, photo_url, tagline, city, verified_at)
modes(id, profile_id, key[social|business|custom], name, theme, is_default)
blocks(id, profile_id, type, data JSONB)                 -- redes, sobre_mi, pro, proyectos, oportunidades, contacto…
block_visibility(block_id, mode_id, visible BOOL)
schedules(id, profile_id, mode_id, days INT[], start_time, end_time)
mode_override(profile_id, mode_id, until TIMESTAMPTZ)
devices(id, case_code UNIQUE, activation_code_hash, user_id?, status[unclaimed|active|disabled], chip_type, chip_uid)
contacts(id, owner_id, linked_profile_id?, name, photo_url, links JSONB, category, status,
         met_at, place, event_id?, source[nfc|qr|manual|exchange], created_at)
contact_tags(contact_id, tag)  ·  notes(id, contact_id, body_encrypted, created_at)
reminders(id, contact_id, due_at, text, done_at)
events(id, owner_id, name, place, starts_at, ends_at)
exchange_requests(id, to_profile_id, from_profile_id?, lite_payload JSONB?, consent_at, ip_hash, status, created_at)
connections(a_profile_id, b_profile_id, a_mode_shared, b_mode_shared, created_at)   -- mutuas
opportunities(profile_id, kind[offer|seek], label)
blocks_users(blocker_id, blocked_profile_id) · reports(id, reporter_id?, target_profile_id, reason, created_at)
visit_counters(profile_id, day, mode_key, count)          -- solo agregados
```

### 15.4 API (principales)
```
GET  /c/:caseCode              → 302 al perfil (o activación / desactivada)
GET  /@:handle                 → SSR del modo activo (?m= solo para el dueño en vista previa)
GET  /@:handle/vcard           → .vcf con lo visible en el modo activo
POST /api/exchange             → {to, lite|profile_mode, consent, turnstile} — rate limited
POST /api/contacts  PATCH /api/contacts/:id  DELETE …
POST /api/devices/activate     → {case_code, activation_code}
POST /api/devices/:id/disable
GET  /api/export               → ZIP JSON+CSV
```

### 15.5 Costes de infraestructura **[HIPÓTESIS; verificar precios vigentes]**
- 0–1.000 usuarios: planes gratuitos o básicos → **0–50 €/mes**.
- 10.000 usuarios: Supabase Pro + Vercel Pro + email + Sentry → **~80–200 €/mes**.
- Dominio corto: 10–100 €/año (según TLD disponible).

### 15.6 Plan de desarrollo (equipo: 1 full-stack + 1 diseñador a tiempo parcial)
| Semanas | Entrega |
|---|---|
| 1–2 | Base técnica, auth, perfil + editor, página pública SSR, QR |
| 3–4 | Modos Social/Business, vCard, guardar en TAP + hoja rápida, tarjeta exprés, bandeja |
| 5 | Dispositivos (case_code, activación, desactivar), endurecimiento anti-spam, privacidad/exportar/borrar |
| 6 | Beta concierge (E3) en paralelo con ajustes |
| 7–10 | Agenda completa (búsqueda, filtros, recordatorios, eventos), resumen semanal, programación de modos |
| 11–14 | Opportunities, Plus (Stripe), Wallet pass, Teams beta |

---

## 16. MVP reordenado

| Fase | Contenido | Motivo del cambio |
|---|---|---|
| **MVP 1** (sem. 1–6) | Registro, perfil con bloques Social + Business, página pública, enlaces, NFC (ID de funda) + QR, vCard, **guardar en TAP con categoría y nota**, **tarjeta exprés**, bandeja de solicitudes, privacidad básica | Medir retención desde el día 1 |
| **MVP 2** (sem. 7–10) | Agenda completa, recordatorios, eventos "Estoy en…", programación de modos, conexiones mutuas, resumen semanal, Wallet | Uso recurrente |
| **MVP 3** (sem. 11–14) | Opportunities + coincidencias, personalización avanzada, Plus, Teams beta | Monetización |
| **Hardware** | F0: funda comercial + etiqueta (100 u.) → F1: diseño industrial + prototipos impresos 3D/CNC → F2: pruebas §3.8 → F3: moldes + preserie 300 u. → F4: producción 1.000–3.000 u. | No invertir en moldes antes de validar el uso |

---

## 17. Estado del prototipo entregado

Ver `prototype/index.html` (y la versión publicada). **Qué funciona y qué no:**

| Funciona de verdad (en tu navegador) | Datos de demostración | Necesita backend |
|---|---|---|
| Navegación completa, editor, matriz de visibilidad, modos y programación (calculada en el navegador), guardar/editar/borrar contactos, notas, recordatorios, búsqueda y filtros, eventos "Estoy en…", Opportunities y coincidencias, exportar CSV/vCard/JSON (copiar o descargar), QR real del enlace, subida de foto (guardada en local) | Usuario Alex García, 8 contactos, solicitudes entrantes, contador de visitas, escaneo simulado | Cuentas reales y magic link, URL pública real, lectura NFC real, envío de solicitudes entre personas, emails/recordatorios, pagos, verificación de identidad, anti-spam |

Los datos se guardan solo en `localStorage` de tu navegador. "Restablecer demo" en Ajustes los devuelve al estado inicial.
