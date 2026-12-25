# SonaMillor · prototip

## Obri l’app

Descomprimix el ZIP, obri un terminal a la carpeta del projecte i executa:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Obri [el prototip local](http://127.0.0.1:8765/). El servidor només escolta en este ordinador. Per a usar l’app en un altre dispositiu, servix la carpeta en un allotjament estàtic amb HTTPS. En un navegador compatible, usa l’opció d’instal·lació del menú del navegador. La primera visita necessita accés al servidor. En acabar la sessió local, pots parar-lo amb **Control+C**.

Entra a **Perfil** per a canviar la llengua de la interfície i la de les ajudes. La portada tria un paisatge en obrir-se i **Descobrix les terres valencianes** arreplega les quatre vistes. Les fitxes de mostra permeten practicar els textos, veure pistes i provar la gravació. El diagnòstic actual comença amb una pregunta voluntària sobre les teues dificultats.

## Pantalles de la maqueta mòbil

Inici, Itinerari, Exercici, Practica i compara i Progrés seguixen la maqueta mòbil aprovada. En pantalles amples, la portada usa la composició panoràmica amb Pau, Laia i Mèu. La fitxa anterior, amb totes les paraules, la prova de dos àudios locals i la descàrrega, s’obri des de **Obri la fitxa completa**.

- **Estrelles i percentatge.** Cada mòdul té tres estrelles. Una per resoldre les preguntes, una per practicar en veu alta i una per acabar el mòdul. No puntuen la pronunciació.
- **Veu en els exercicis.** Cada pregunta porta `takes`, amb el text i el nom de cada gravació. Si `audio` és `contrast`, la persona escolta i tria què ha sentit. Si és `model`, escolta la forma bona després de respondre. `eines/incorpora_veus.py` comprova els noms, convertix els fitxers i omple `samples`. Les veus sonen quan la lliçó està aprovada.
- **Estudi.** `estudi/` guia la gravació de les veus, les retalla, les anomena i les guarda en IndexedDB. L’app les pot reproduir en el mateix dispositiu abans de la revisió. **Envia les gravacions** crea un únic paquet per a `eines/incorpora_veus.py`.
- **Lletra.** Fredoka per a la interfície i Noto Sans per a les transcripcions fonètiques, servides des de `lletra/` amb llicència OFL.

## Inventari de contingut

| Mòdul | Lliçons |
|---|---|
| Vocals obertes i tancades | E oberta i tancada · O oberta i tancada |
| Consonants sonores i sordes | S sorda i sonora · V i B |
| TJ/TG, LL i I | TJ/TG, TX i X · LL i I · La ela i els grups TL, TLL i L·L |
| Parla enllaçada | S, X i -IG enllaçades · Paraules que es toquen |
| Parla local | Dubtes freqüents · Harmonies i parlars |

Cada pregunta porta `avl` i `ref`. `p` indica propi de l’estàndard, `a` acceptable on és natural, `n` que l’altra opció no és recomanable, `e` recomanat pel *Llibre d’estil* i buit, sense suport normatiu localitzat. `EOV` remet a *L’estàndard oral valencià* i al número d’apartat. `itineraries` ordena les lliçons segons la llengua de partida.

Les onze lliçons tenen les 88 gravacions d’una veu de Benidorm. Una professora de Valencià les ha escoltades i revisades amb les explicacions el 25 de desembre de 2026. Les 37 explicacions teòriques de `theory` es van afegir després. El text valencià l’ha revisat l’autor del projecte, no la professora. Les versions en castellà i anglés estan pendents de revisió. L’inventari editable és `contingut/llicons.json`. La font normativa de consulta és la *Gramàtica normativa valenciana*, especialment els capítols 1–3. La gramàtica orienta les fitxes i cada realització concreta requereix contrast amb la presa. [Gramàtica normativa valenciana](https://www.avl.gva.es/gnv/) · [Acord 34/2021, DOGV 9216](https://dogv.gva.es/datos/2021/11/16/pdf/2021_11215.pdf)

## Incorpora una lliçó amb gravacions i variants

1. **Prepara els guions.** Definix l’objectiu observable, el segment o la síl·laba diana i el nivell. Reserva paraules i veus diferents per al diagnòstic, la pràctica, la transferència i el pilot. En una activitat de reconeixement de variants, pregunta què s’ha sentit i vincula les respostes a les preses.
2. **Documenta les veus.** Guarda els permisos fora del web públic. Anota un identificador de veu, la varietat o la localitat consentida, la data, el context, la font i els drets de distribució i de descàrrega offline. En parla enllaçada, grava cada presa lenta, natural i amb pausa per separat. Publica únicament les metadades consentides.
3. **Revisa.** Una persona revisora ha d’escoltar i contrastar cada presa amb el text, l’AFI i l’explicació. Documenta el criteri d’acceptació i la font dialectal quan pertoque. Posa `review.status: "approved"` només després de registrar `review.reviewer`, `review.date` i `review.ipa`.
4. **Incorpora els arxius.** Servix cada presa en `./audio/<lliçó>/<presa>.mp3` o un altre format admés. En `samples`, assigna `id`, `file`, `role` (`quiz` o `reference`), `transcript`, `rights`, `locality` o `variety`. Pots afegir `source`, `speakerId`, `ipa` i `pace` (`slow`, `natural` o `pauseTake`). Els noms de fitxer admeten lletres ASCII, números, guionet i guió baix.
5. **Configura les preguntes.** Cada element de `questions` porta un `id` estable, `mode` (`ab` o `abx`), `clips` amb els identificadors en orde A/B[/X], `options` amb `id` i `label` traduïda, `answerIds`, i `explanation` en `va`, `es` i `en`. Pots incorporar `prompt` traduït, `diagnostic: true` i `novel: true`. `answerIds` permet més d’una resposta documentada. Usa `acceptedVariants` per a registrar-ne la justificació lingüística i `kind: "variants"` per a identificar l’activitat de reconeixement.
6. **Publica i comprova.** Valida el catàleg, la reproducció, el retorn i la descàrrega. Prepara una versió del *service worker* actualitzant el nom de les memòries cau de `sw.js` quan canvies el contingut o els fitxers. En una actualització amb canvi de memòria cau, cal tornar a descarregar els paquets.

## Dades i funcionament offline

- Els ajustos, les respostes, els repassos i l’autoavaluació s’emmagatzemen en `localStorage`. En casos de canvi de navegador, perfil o origen web, estes dades queden en el lloc on es van crear.
- La presa activa és un `Blob` en memòria. En eixir de la pràctica es descarta. **Guarda la presa** l’escriu en IndexedDB, amb una presa guardada per fitxa. **Esborra les dades locals** buida les preses guardades i reinicia progrés i ajustos. Els actius públics de la memòria cau offline es gestionen amb les dades del lloc del navegador.
- La descàrrega guarda al dispositiu els fitxers d’àudio d’una lliçó, quan n’hi ha. Les fitxes de mostra només guarden els recursos textuals i l’aplicació. El navegador pot expulsar memòries cau si necessita espai.
- El prototip funciona amb fitxers estàtics. Usa tipografia inclosa en el projecte i només demana recursos del seu origen. Els enllaços a les fonts s’obrin per acció de la persona usuària.

## Drets i sostenibilitat

El lliurament conté codi web sense dependències d’execució, textos de mostra originals, personatges i paisatges il·lustrats amb IA, i la gràfica vectorial de SonaMillor. La gramàtica i les fonts turístiques enllaçades són referències externes de consulta. Les vistes són interpretacions artístiques de Benidorm, Peníscola, Morella i Calp. Cal triar i documentar les llicències de distribució del codi i dels materials amb la titularitat abans d’una publicació pública. Cada presa necessita el seu permís de reutilització documentat. L’accés al prototip és gratuït.

Estimació preliminar de feina per al pilot, sense pressupost de proveïdor:

- **Veu.** Preveu 2–3 hores de sessió per veu, amb guió, repeticions i descansos. Afig 4–8 hores d’edició i documentació per lot, més una revisió lingüística separada. El cost depén del nombre de veus, de la tarifa acordada i dels drets.
- **Allotjament.** Es pot provar en local sense cost d’allotjament. Per a dimensionar un pilot, 100 preses de 15 s a 64 kbit/s ocupen uns 12 MB d’àudio. 1.000 descàrregues del paquet complet representarien uns 12 GB de transferència, més la pàgina i la resta d’actius.
- **Manteniment.** Reserva 2–4 hores al mes durant el pilot per a incidències, comprovació de paquets i navegadors i seguiment de permisos. La producció de noves lliçons es pressuposta separadament.
