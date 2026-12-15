# Llista de verificació d'Amplitude (14 de desembre de 2026)

Tots els esdeveniments del pla (8 P1 i 6 P2) ja són al codi i desplegats. El que queda és comprovar a Amplitude que arriben bé i deixar ben definides les propietats. Fes els passos en aquest ordre: els primers no necessiten provocar res.

## 0. Abans de començar

- **Tria el projecte correcte.** Segons la configuració de GTM, les proves a `ascendr.top` van al projecte de producció. Les vistes prèvies de Vercel i `localhost` van al de desenvolupament.
- **Accepta les cookies** a la sessió de prova. Sense consentiment no s'envia res.
- **Si un esdeveniment no apareix**, segueix l'escala de diagnòstic de `como-funciona.md` (secció 8) i atura't al primer graó que falli.

## 1. Propietats d'usuari (no cal provocar res)

A Amplitude: Data > Properties > User properties. Comprova que existeixen aquestes quatre propietats, amb aquest tipus:

- [ ] `app language`: text, amb els valors permesos `ca`, `es` i `en`.
- [ ] `is organizer`: booleà.
- [ ] `competitions count`: número.
- [ ] `sign up method`: text, amb els valors permesos `email` i `google`.

## 2. Neteja de propietats (no cal provocar res)

- [ ] **`method`** (propietat d'esdeveniment): ara és text opcional. Canvia-la a llista tancada (enum) amb `email` i `google`.
- [ ] **`language` antiga**, tant la d'esdeveniment com la d'usuari: amaga-la. El SDK l'envia sol amb l'idioma del navegador (`ca-ES`) i es confon amb `app language`.

## 3. Propietats dels P2 que ja han arribat

Al Event Explorer, obre un esdeveniment de cada tipus i comprova que porta aquestes propietats, a més de `app language` i, si hi ha competició activa, `competition id` i `competition role`:

- [ ] **Page Viewed**: `page name`.
- [ ] **Competition Settings Saved**: `competition id`, `status`, `scoring type`.
- [ ] **Announcement Sent**: `competition id`, `recipients` i els quatre indicadors `uses role filter`, `uses category filter`, `uses gender filter` i `uses bib filter`. No ha de portar mai el text de l'avís.
- [ ] **Competition Cloned**: `competition id` i `source competition id`.

## 4. Provocar els esdeveniments que encara no s'han vist

Necessites dues comptes: la teva (organitzadora) i una de prova (competidora).

- [ ] **Checkout Started.** Amb la teva compta, obre el pagament d'una competició i atura't a Stripe sense pagar. Ha de portar `competition id`, `tier`, `participant count` i `currency`.
- [ ] **Competition Deleted.** Crea una competició de prova i esborra-la. Ha de portar `competition id`, `status`, `is paid`, `boulder count` i `participant count`.
- [ ] **Competition Joined.** Amb la compta de prova, entra a la competició amb el codi d'invitació. Ha de portar `competition id`, `join method` i `has categories`.
- [ ] **Boulder Scored, competidor.** En una competició amb autopuntuació, la compta de prova registra un bloc. Ha de portar `scored by: self`, `topped` i `has zone`.
- [ ] **Boulder Scored, àrbitre.** Des de la pàgina d'àrbitre, desa un resultat. Ha de portar `scored by: judge`.
- [ ] **Waitlist Joined.** Posa a una competició un límit igual al nombre d'inscrits i intenta entrar-hi amb la compta de prova. Ha de portar `competition id`.
- [ ] **Signed Up** i **Purchase Completed** arribaran amb ús real. No cal forçar-los.

## 5. GA4 després del consentiment (HAR)

L'últim HAR es va tallar al segon i mig i no va servir. Per gravar-ne un de complet:

1. Obre una finestra privada i les eines de desenvolupament, a la pestanya Network. Activa "Preserve log".
2. Carrega `ascendr.top`, accepta les cookies, inicia sessió i navega per dues pantalles.
3. Espera uns 10 segons i exporta el HAR.

- [ ] Abans d'acceptar no hi ha cap petició a Amplitude ni a Google Analytics.
- [ ] Després d'acceptar hi ha `gtag/js?id=G-SL24MGJ1ZX` i peticions `g/collect`, amb la ruta real al paràmetre `dl` i sense `#`.
- [ ] Hi ha un sol `page_view` per pantalla, no dos.

## 6. La gràfica de dev que no quadrava

Una gràfica d'Event Totals mostrava 3, 2 i 1 per a `Logged In`, `Logged Out` i `Competition Created`, mentre que l'Event Stream en mostrava 3 de cadascun.

- [ ] Revisa a la gràfica la mètrica (Uniques compta persones; Event Totals compta esdeveniments), l'interval de dates i els filtres o segments aplicats.

## 7. Tancar

- [ ] Marca com a "Live" al pla d'Amplitude cada esdeveniment que hagis vist amb les propietats correctes.
- [ ] Explica'm què ha fallat, si alguna cosa falla, i ho corregeixo al codi.

## Nota sobre una pantalla sense mesurar

La pantalla d'"Ajustes del evento" del competidor (`event-profile`) no envia `Page Viewed`, perquè no és a la llista de pantalles del pla ni del codi. Ara s'hi arriba des del botó "Info" de la barra inferior del mòbil. Si la vols mesurar, cal afegir-la a les dues llistes.
