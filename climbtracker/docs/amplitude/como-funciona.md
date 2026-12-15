# Cómo funciona el etiquetado de Ascendr, desde cero

Este documento explica, en orden y sin dar nada por sabido, cómo mide Ascendr lo que hace la gente. Léelo de arriba abajo una vez. Después sirve de consulta.

La guía [amplitude-guide.md](amplitude-guide.md) tiene los pasos de instalación. Este documento explica el porqué de cada pieza. Estado a 2 de diciembre de 2026.

## 0. La idea en un párrafo

Ascendr cuenta lo que hace la gente con dos herramientas. Google Analytics 4 (GA4) mide el sitio web. Amplitude mide el uso del producto una vez iniciada la sesión. Ninguna de las dos se activa hasta que la persona acepta las cookies de analítica.

La app no habla con ninguna de ellas. Deja mensajes en una lista del navegador, el dataLayer, y Google Tag Manager (GTM) los recoge y los reenvía. Gracias a eso, las claves, el consentimiento y las herramientas viven en un solo sitio y se cambian sin tocar el código.

## 1. El mapa: qué vive dónde

Hay cuatro capas, y cada una tiene un solo trabajo.

| Capa | Su trabajo | Dónde vive |
|---|---|---|
| 1. Consentimiento | Saber si la persona aceptó las cookies | `index.html`, `src/components/CookieBanner.tsx` |
| 2. dataLayer | Recibir los mensajes de la app | `src/lib/analytics.ts` y los puntos de envío (`App.tsx`, `AuthPage.tsx`, `PaymentModal.tsx`) |
| 3. GTM | Decidir qué herramienta recibe cada mensaje | Contenedor `GTM-NJBNLZ9K`, en la web de Google Tag Manager |
| 4. Herramientas | Guardar y analizar los datos | Amplitude (cuenta de la UE) y GA4 (`G-SL24MGJ1ZX`) |

Todo lo que se escribió está en la carpeta `docs`. Cada archivo tiene un uso:

- [ascendr-tracking-plan.xlsx](ascendr-tracking-plan.xlsx): el plan. Qué eventos y propiedades existen.
- [ascendr-events-import.csv](ascendr-events-import.csv): el mismo plan, en el formato que importa Amplitude.
- [ascendr-gtm-container.json](ascendr-gtm-container.json): los 3 tags de Amplitude para importar en GTM.
- [gtm-init-tag.html](gtm-init-tag.html): solo el código del tag de arranque de Amplitude, para pegarlo a mano.
- [../gtm/ascendr-ga4-container.json](../gtm/ascendr-ga4-container.json): los 6 tags de GA4 para importar en GTM.

## 2. Capa 1: el consentimiento

La normativa de privacidad de la UE exige el consentimiento de la persona antes de medirla con cookies o identificadores de analítica. Ascendr lo aplica con tres piezas.

1. **Valores por defecto.** `index.html` declara, antes de que cargue GTM, que todo está denegado. Es el "Consent Mode" de Google.
2. **Memoria.** Si la persona ya eligió en una visita anterior, `index.html` lo recupera del navegador (`localStorage`, clave `ascendr_cookie_consent`) antes de que GTM arranque.
3. **El banner.** Cuando la persona pulsa Aceptar o Rechazar, el banner guarda la decisión y avisa a GTM con un mensaje: `cookie_consent_update`, con el valor `granted` o `denied`. Lo envía también en cada carga para quien ya había elegido.

Hay dos barreras para que no salga nada sin permiso:

- **El código.** El helper `analytics.ts` no deja ningún mensaje de Amplitude en el dataLayer si no hay un consentimiento `accepted` guardado.
- **GTM.** Los tags de Amplitude y de GA4 exigen `analytics_storage` concedido. Si no, no se disparan.

Si una barrera falla, la otra protege. Y si alguien retira el consentimiento después de aceptar, un tag de GTM llamado `Amplitude - Opt out` apaga Amplitude al momento.

Una consecuencia que conviene saber: GTM no repite los mensajes que bloqueó. Por eso, si la persona inicia sesión y acepta después, el código vuelve a enviar su identidad justo al aceptar.

## 3. Capa 2: el dataLayer

El dataLayer es una lista de mensajes dentro de la página. La app añade mensajes al final, y GTM lee cada mensaje nuevo en cuanto aparece.

Hay dos tipos de mensaje en Ascendr.

**Mensajes para GA4.** Son planos, y ya existían: `purchase`, `begin_checkout`, `boulder_scored`, `settings_saved` y `page_view`. Cada uno lleva sus parámetros al lado, por ejemplo `{ event: 'begin_checkout', tier: 'standard' }`.

**Mensajes para Amplitude.** Hay tres, y los datos van dentro de una sola cadena de texto en JSON:

```js
{ event: 'amplitude_event',    amp_payload: '{"name":"Competition Created","props":{"competition id":"comp-1"}}' }
{ event: 'amplitude_identify', amp_payload: '{"userId":"<id de Supabase>","props":{"app language":"es"}}' }
{ event: 'amplitude_reset' }
```

La razón de usar una cadena es una trampa de GTM. GTM fusiona los objetos que se dejan en el dataLayer y recuerda los valores anteriores. Con objetos normales, las propiedades de un evento aparecían en el evento siguiente (un `Logged In` con `topped: true`), y un identificador de deduplicación viejo hacía que Amplitude descartara eventos válidos. Una cadena se sustituye entera cada vez, y eso evita el problema.

## 4. Capa 3: GTM

GTM tiene tres tipos de pieza:

- **Variable:** un dato que otras piezas leen.
- **Trigger:** la condición que dice cuándo.
- **Tag:** lo que se ejecuta.

El contenedor publicado tiene 9 tags: 3 de Amplitude y 6 de GA4. Todos exigen consentimiento, salvo el que apaga Amplitude.

### Amplitude (3 tags)

| Tag | Cuándo se dispara | Qué hace |
|---|---|---|
| `Amplitude - Init` | Cuando el banner informa de `granted`, una vez por página | Descarga la librería de Amplitude y la arranca |
| `Amplitude - Dispatcher` | Con cualquiera de los tres mensajes `amplitude_*` | Es el único que envía datos. Lee el mensaje y llama a Amplitude |
| `Amplitude - Opt out` | Cuando el banner informa de `denied` | Apaga Amplitude. No exige consentimiento, porque solo detiene |

La clave de Amplitude no está en el código. Está en una variable de GTM llamada `Amplitude API key`, que elige la clave según el dominio.

El tag `Amplitude - Init` hace cuatro cosas que importan:

1. Carga solo la librería de analítica, con la versión fijada (2.42.4), desde el servidor de la UE.
2. Comprueba un hash de integridad. Si el archivo cambiara, el navegador lo bloquea y no se mide nada, que es lo seguro.
3. La arranca con `serverZone: 'EU'`, sin autocapture y sin ajustes remotos.
4. No hace nada si la clave de la variable no tiene 32 caracteres. Así, un olvido no envía datos a ningún lado.

Hay una razón por la que no se usa el snippet de instalación que muestra Amplitude. Ese snippet, que apunta a `cdn.amplitude.com/script/CLAVE.js`, carga también Session Replay (la grabación de pantalla) y pide ajustes remotos a Amplitude. Además, con una clave de la UE ese servidor responde 401.

### GA4 (6 tags)

Un tag de Google arranca GA4 cuando se concede el consentimiento. Con el `page_view` automático apagado, porque la app envía el suyo en cada cambio de pantalla. Hay cinco tags de evento: `page_view`, `purchase`, `begin_checkout`, `boulder_scored` y `settings_saved`.

El `page_view` envía una ruta real (`/ca/competitions`), no la URL con `#`. La app usa rutas con `#` y GA4 ignora todo lo que va después, así que antes todas las páginas salían como "/".

### Reglas para tocar GTM sin romper nada

- **Importar siempre con "Combinar" y "Cambiar el nombre de los elementos en conflicto".** Nunca "Sobrescribir": borra todo lo que ya había. Así se perdió GA4 una vez.
- **No pegues nunca un archivo `.json` dentro de un tag.** Los `.json` son para importar. Dentro de un tag solo va HTML.
- **Nada llega a producción hasta que publicas.** Guardar un cambio en el espacio de trabajo no basta. Hay que enviar y publicar una versión.
- **Prueba antes con la Vista previa de GTM.**

## 5. Capa 4: Amplitude

### La cuenta y los proyectos

La cuenta está en la región de la UE. Para estar de verdad en la UE hacen falta dos cosas a la vez: la clave de un proyecto de la UE y `serverZone: 'EU'` al arrancar el SDK. Con una clave de EE. UU. contra el servidor de la UE, Amplitude responde `Invalid API key`.

La clave de un navegador es pública por diseño: cualquiera puede verla en las peticiones. No es un secreto. Por eso no hay que protegerla. No la confundas con la clave secreta del proyecto: Amplitude tiene una, pero este montaje no la usa y no debe aparecer nunca en el código ni en GTM.

Hay dos proyectos, uno de desarrollo para pruebas y otro de producción para datos reales. El contenedor publicado (versión 11, comprobada el 11 de diciembre de 2026) usa la clave de producción para `ascendr.top` y `www.ascendr.top`, y la clave de desarrollo como valor por defecto. Así, cualquier prueba desde `localhost` o desde una preview de Vercel entra en el proyecto de desarrollo y no ensucia los datos reales.

### Cómo reconoce Amplitude a una persona

- **device_id:** un identificador aleatorio del navegador. Existe aunque nadie haya iniciado sesión.
- **user_id:** el identificador de Supabase de la persona. Lo ponemos nosotros al identificar.
- Cuando se identifica a la persona, Amplitude relaciona con ella lo que ya había hecho ese navegador.
- Amplitude cuenta usuarios mensuales únicos (MTU), anónimos incluidos. Por eso solo medimos el producto con sesión iniciada.

### Eventos y propiedades

- **Evento:** algo que hizo la persona. Ejemplo: `Competition Created`.
- **Propiedad de evento:** un dato de ese evento. Ejemplo: `competition id`.
- **Propiedad de usuario:** un dato de la persona. Se guarda en su perfil. Ejemplo: `is organizer`.

Los nombres siguen una regla: eventos en inglés, en Title Case y en pasado (`Competition Joined`), y propiedades en minúsculas con espacios (`join method`). Importa más aplicar una sola regla que cuál sea.

### Lo que Amplitude añade solo

Verás cosas que no envía Ascendr, y no son un problema:

- **Propiedades de usuario con el logo de Amplitude:** `Country`, `Device family`, `Platform`, `OS`, `Language`, `IP address`... Las deduce el SDK y la IP.
- **El evento `[AI Visibility] Brand Snapshot`** y sus propiedades (`Org ID`, `Report ID`...). Es de Amplitude, no tuyo. No lo añadas al plan ni lo borres.
- **El evento `$identify`.** Es el que guarda las propiedades de usuario.

### El estado de cada cosa: Planned, Live, Unexpected, Issue

| Estado | Significa |
|---|---|
| Planned | Está en el plan, pero todavía no ha llegado ningún dato |
| Live | Está en el plan y ya ha llegado |
| Unexpected | Ha llegado, pero no está en el plan. No es un error, solo falta decidir |
| Issue | Está en el plan, pero llegó mal (falta una propiedad obligatoria o el tipo no coincide) |

### Cómo se cargó el plan

Se importó un CSV con 8 eventos y 14 propiedades de evento. Las propiedades de usuario no entran en esa plantilla, así que se crean a mano. Dos reglas al limpiar:

- **Oculta, no borres.** Borrar una propiedad bloquea ese nombre para siempre.
- **No actives el bloqueo de lo no previsto** todavía. Marcar algo como "Unexpected" solo avisa. Un bloqueo configurado descartaría datos reales por un error de escritura.

## 6. Identidad y sesión

Estas tres reglas sostienen casi todos los eventos de cuenta.

1. **Identificar en cada carga con sesión.** Así los perfiles de quien ya tenía cuenta también se rellenan.
2. **Olvidar al cerrar sesión.** Si no, la siguiente persona que use el mismo navegador hereda la identidad.
3. **Distinguir un login de una sesión restaurada.** `Logged In` solo se envía si la persona inició sesión de forma activa. `AuthPage` deja una marca de 10 minutos en `sessionStorage` antes de entrar, y esa marca sobrevive a la redirección de Google. Sin marca, solo se identifica.

`Signed Up` se detecta como primer acceso: el último login ocurre a menos de 2 minutos de la creación de la cuenta o de la confirmación del correo. Quien confirma el correo y entra horas después cuenta como `Logged In`.

## 7. El plan de etiquetado

Hay 8 eventos P1 implementados:

| Evento | Se envía cuando | Archivo del código |
|---|---|---|
| `Signed Up` | Termina el registro con una cuenta nueva | `App.tsx` |
| `Logged In` | Inicio de sesión activo | `App.tsx` |
| `Logged Out` | Cierre de sesión | `App.tsx` (`handleLogout`) |
| `Competition Created` | Se crea una competición | `App.tsx` |
| `Competition Joined` | La base de datos confirma que entra | `App.tsx` (`joinViaServer`) |
| `Checkout Started` | Se abre el pago | `PaymentModal.tsx` |
| `Purchase Completed` | El servidor confirma el pago | `App.tsx` |
| `Boulder Scored` | La base de datos confirma el resultado de un bloque | `App.tsx` (`handleLogScore`) |

Hay 6 eventos P2. Los 5 primeros están desplegados desde el 11 de diciembre. `Competition Deleted` se añadió después. En el plan figuran como "In Progress" hasta que se prueben todos con una sesión real.

| Evento | Se envía cuando | Archivo del código |
|---|---|---|
| `Page Viewed` | La persona, con sesión, entra en una pantalla del producto. Lleva `page name` (`competitions`, `boulders`, `leaderboard`, `judging`, `analytics`, `settings`, `users`, `profile` o `rules`). No se envía en landing, legales, demo, login, invitaciones ni resultados públicos | `App.tsx` (efecto sobre la ruta) |
| `Competition Settings Saved` | La base de datos acepta los ajustes | `SettingsPage.tsx` |
| `Announcement Sent` | Se envía un aviso. Lleva el número de destinatarios y cuatro indicadores de filtro, nunca el texto | `NotificationCenter.tsx` |
| `Waitlist Joined` | La persona entra en la lista de espera | `App.tsx` (`handleJoinWaitlist`) |
| `Competition Cloned` | Se duplica una competición y se guarda | `App.tsx` (`handleCloneCompetition`) |
| `Competition Deleted` | La base de datos confirma el borrado, al caducar el aviso de deshacer. Lleva `status`, `is paid`, `boulder count` y `participant count`, tomados antes de borrar. No se envía si no se borró ninguna fila | `App.tsx` (`handleDeleteCompetition`) |

Las propiedades que llevan casi todos los eventos son `app language`, `competition id` y `competition role`. `app language` se llama así a propósito: el SDK ya envía por su cuenta un `language` con el idioma del navegador (`ca-ES`), y el idioma de la interfaz de Ascendr es otra cosa.

Cuatro propiedades de usuario se envían al identificar: `app language`, `sign up method`, `is organizer` y `competitions count`.

### Cómo añadir un evento nuevo

1. Añade una fila al plan (`ascendr-tracking-plan.xlsx`) con su momento exacto de envío.
2. Llama a `track('Nombre del evento', { ... })` en el sitio del código donde ocurre, con el nombre exacto del plan.
3. Carga el evento y sus propiedades en el plan de Amplitude, y pruébalo.

No hace falta tocar GTM.

### Qué no enviar nunca

- Correo, nombre, teléfono o texto libre.
- El título ni el texto de los avisos.

Las propiedades llevan solo identificadores, categorías cerradas, números y booleanos.

## 8. Cómo se comprueba que funciona

### La escalera de diagnóstico

Si un evento no aparece en Amplitude, sube por esta escalera y para en el primer escalón que falle:

1. **Consentimiento.** ¿La clave `ascendr_cookie_consent` vale `accepted` en el navegador?
2. **dataLayer.** En la consola, escribe `dataLayer`. ¿Hay un mensaje `amplitude_event` con tu evento?
3. **GTM.** En la Vista previa, ¿se disparó `Amplitude - Dispatcher`? Si no, mira qué condición falla.
4. **Red.** En la pestaña Network, ¿hay una petición a `api.eu.amplitude.com` y responde 200?
5. **Amplitude.** En Event Explorer o User Lookup, ¿aparece? Puede tardar unos segundos.

### Cómo es un HAR sano

Un HAR es una grabación de las peticiones de red de la página. Uno sano de Ascendr, con login, muestra:

- Una descarga de `analytics-browser-2.42.4` desde `cdn.eu.amplitude.com`, y nada de `plugin-session-replay` ni de `sr-client-cfg`.
- Una o más peticiones a `api.eu.amplitude.com` con respuesta 200.
- Ninguna petición a Amplitude ni a Google Analytics antes de aceptar las cookies.
- Después de aceptar, `gtag/js?id=G-SL24MGJ1ZX` y peticiones `g/collect`, con la ruta real en `dl` y sin `#`.

## 9. Lo que salió mal en el camino, y lo que enseñó

| Qué pasó | Por qué | Qué aprendimos |
|---|---|---|
| GA4 desapareció de GTM | Un import con "Sobrescribir" borró lo anterior | Importar siempre con "Combinar" |
| Amplitude descartaba todos los eventos | La clave era de una cuenta de EE. UU. y el servidor de eventos era el de la UE | La clave y el servidor deben ser de la misma región |
| Se cargaba Session Replay sin quererlo | El snippet de instalación de Amplitude lo incluye | Cargar solo la librería de analítica, con versión y hash |
| No se podía publicar un tag | Se pegó el `.json` entero dentro del campo HTML | Dentro de un tag solo va HTML |
| Propiedades que se colaban de un evento a otro | GTM fusiona los objetos del dataLayer | Mensajes en una sola cadena de texto |
| Dos propiedades `language` con significados distintos | El SDK ya envía `language` con el idioma del navegador | Propiedad propia: `app language` |
| Una marca de login guardada sin consentimiento | Se escribía en `sessionStorage` siempre | Solo se guarda si hay consentimiento |

## 10. Estado actual

Esto es lo último que sé, a 11 de diciembre de 2026, por la tarde. He visto capturas de tu Amplitude de dev del 10 de diciembre, pero no el proyecto de producción desde el 24 de noviembre. Comprueba allí lo que figura como pendiente.

**Hecho**
- Contenedor de GTM publicado con Amplitude y GA4.
- Los 8 eventos P1 en el código y desplegados. Se han visto `Logged In`, `Logged Out` y `Competition Created` en Amplitude.
- Plan cargado en Amplitude por CSV.
- Política de privacidad actualizada en los tres idiomas.
- Session Replay apagado en Amplitude, y sin carga en el navegador.
- Dos proyectos separados, con la clave de desarrollo como valor por defecto en GTM. Probado el 10 de diciembre con una simulación: los eventos llegaron al proyecto de desarrollo y no al de producción.
- Texto estático para buscadores y asistentes de IA en `index.html`, desplegado (nada que ver con Amplitude).
- Los 5 primeros eventos P2 desplegados el 11 de diciembre. En el Event Explorer de Amplitude se han visto `Page Viewed`, `Competition Settings Saved`, `Announcement Sent` y `Competition Cloned`, con respuesta 200.
- `Competition Deleted` escrito en el código, en el plan y en el CSV (pendiente de desplegar).

**Pendiente**
- Terminar de crear en Amplitude las 4 propiedades de usuario, con su tipo (booleano para `is organizer`, número para `competitions count`).
- Corregir `method` en Amplitude: sigue como texto opcional y debe ser enum con `email` y `google`.
- Ocultar el `language` antiguo, de evento y de usuario.
- Provocar los eventos que aún no han llegado: `Competition Joined`, `Checkout Started` y `Boulder Scored`. `Signed Up` y `Purchase Completed` llegarán con gente real.
- Comprobar en un HAR que GA4 envía después de aceptar, sin duplicar el `page_view`. El HAR del 11 de diciembre llegó cortado al segundo y medio de carga y no sirvió: se ve GTM, `gtag/js` y la librería `analytics-browser-2.42.4` desde el servidor de la UE, pero ninguna petición de eventos.
- Provocar `Waitlist Joined`: necesita una competición llena y una segunda cuenta.
- Desplegar `Competition Deleted`, crearlo en Amplitude (o importar el CSV) y provocarlo.
- Revisar las propiedades de los eventos P2 en Amplitude. La captura del 11 de diciembre solo mostraba la cabecera.
- Aclarar por qué una gráfica de Event Totals en dev mostró 3, 2 y 1 para `Logged In`, `Logged Out` y `Competition Created`, cuando el Event Stream mostraba 3 de cada. Falta mirar los filtros de la gráfica.

**Decisiones abiertas**
- Resultados públicos: fuera por ahora, porque cada visitante anónimo gasta usuarios mensuales de Amplitude.
- Importe en `Purchase Completed`: resuelto. El servidor devuelve el importe y la moneda, y el evento lleva `amount` (en unidades, no en céntimos) y `currency`.
- Dirección IP: Amplitude la recibe por defecto y la usa para la ubicación. La política lo dice así.
