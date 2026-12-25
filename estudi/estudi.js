import { guarda, esborra, esborraVeu, preses } from './magatzem.js';
import { wav, paquet, tall, mostresWav } from './so.js';

const $ = s => document.querySelector(s);
const net = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const CLAU = 'sonamillor-estudi-v1', PROVA = 'sonamillor-veus-prova';
const llig = () => { try { return JSON.parse(localStorage.getItem(CLAU)) ?? {}; } catch { return {}; } };
let conf = {persones:{}, activa:null, espera:false, ...llig()};
const desa = () => { try { localStorage.setItem(CLAU, JSON.stringify(conf)); } catch { avisa('No es poden guardar els ajustos en este navegador.'); } };
const avisa = text => { $('#viu').textContent = text; };
const persona = () => conf.persones[conf.activa];
const AUTORITZACIÓ = 'Autoritze l’ús de la meua veu en l’app gratuïta SonaMillor, inclosa la distribució pública dels fitxers i l’ús sense connexió. Sé que, si retire el permís, la veu es llevarà de l’app, però en poden quedar còpies ja descarregades i en l’historial públic del projecte.';

let blocs = [], fetes = new Map(), roïnes = [];
/* El primer bloc curt inclou el contrast més útil per a provar-ho tot. */
const PRIMER = 'sonoritat';
async function carrega() {
  const d = await (await fetch('../contingut/llicons.json')).json();
  repetir = await fetch('../contingut/repetir.json').then(r => r.json()).catch(() => ({}));
  const vistes = new Set();
  blocs = d.lessons.map((l, i) => {
    const files = l.bank.flatMap(q => q.takes.map((p, k) => ({...p, parella:q.audio === 'contrast' ? k + 1 : 0, altra:q.audio === 'contrast' ? q.takes[1 - k] : null})));
    l.reference.forEach(r => files.push({...r, text:r.text.replace('‿',' '), note:r.id.endsWith('-frase') ? 'Frase' : ''}));
    return {id:l.id, número:i + 1, títol:l.title.va, pista:l.hint.va, files:files.filter(f => !vistes.has(f.id) && vistes.add(f.id))};
  });
}
const visibles = () => blocs.filter(b => b.id !== 'parlars' || persona()?.harmonia);
const saltada = f => persona().saltades?.includes(f.id);
const pendents = b => b.files.filter(f => !fetes.has(f.id) && !saltada(f));
const següentBloc = () => { const v = visibles().filter(b => pendents(b).length); return v.find(b => b.id === PRIMER) ?? v[0]; };
/* Preses que la revisió demana repetir. L'anterior es conserva fins que se'n grava una altra. */
let repetir = {};
const consell = id => { const r = repetir[conf.activa]; return !fetes.has(id) && r?.preses[id] || ''; };
/* Massa fluixa: menys d'una octava part del volum habitual d'esta veu. */
function fluixa(id, pic) {
  const pics = [...fetes.values()].filter(p => p.id !== id && p.pic).map(p => p.pic).sort((a, b) => a - b);
  return pics.length >= 5 && pic < pics[pics.length >> 1] * .12;
}
async function recarrega() {
  fetes = new Map((conf.activa ? await preses(conf.activa) : []).map(p => [p.id, p]));
  const r = repetir[conf.activa];
  if (r) for (const id of Object.keys(r.preses)) if (fetes.get(id)?.data < r.abans) fetes.delete(id);
  /* Les preses anteriors a esta comprovació es miren una vegada. Si tenen un tall, es tornen a demanar. */
  roïnes = [];
  for (const p of [...fetes.values()].filter(p => !p.mirada)) {
    const {x, freq} = await mostresWav(p.blob);
    if (tall(x, freq)) { await esborra(p.veu, p.id); fetes.delete(p.id); roïnes.push(p.text); }
    else await guarda({...p, mirada:true});
  }
  for (const p of [...fetes.values()].filter(p => p.pic && fluixa(p.id, p.pic))) { await esborra(p.veu, p.id); fetes.delete(p.id); roïnes.push(p.text); }
}

/* ---------- Pantalles ---------- */
function pinta(html, focus = '#main') { $('#main').innerHTML = html; $(focus)?.focus({preventScroll:true}); scrollTo(0,0); }
function alta() {
  document.body.dataset.vista = 'alta';
  pinta(`<h1>Estudi de gravació</h1>
  <p>Tu lliges i l’estudi fa la resta: grava, retalla, posa els noms i ho guarda.</p>
  <form id="alta" class="targeta">
    <label>Nom o pseudònim que es pot mostrar<input name="nom" required maxlength="40" autocomplete="name"></label>
    <label>D’on és la teua parla<input name="localitat" required maxlength="60" placeholder="Per exemple, Benidorm"></label>
    <fieldset><legend>En la teua parla de cada dia, la a final canvia en paraules com terra (terrɛ) o pilota (pilotɔ)?</legend>
      <label class="tria"><input type="radio" name="harmonia" value="si" required> Sí</label>
      <label class="tria"><input type="radio" name="harmonia" value="no"> No, o no ho sé</label></fieldset>
    <label class="tria permís"><input type="checkbox" name="permis" required> <span>${AUTORITZACIÓ}</span></label>
    <button class="gran">Comença</button>
  </form>
  ${Object.keys(conf.persones).length ? `<button class="enllaç" data-fes="inici">Torna</button>` : '<a class="enllaç" href="../">Torna a l’app</a>'}`);
}
function inici() {
  tanca();
  if (!persona()) return alta();
  document.body.dataset.vista = 'inici';
  const v = visibles(), total = v.reduce((s,b) => s + b.files.filter(f => !saltada(f)).length, 0), n = v.reduce((s,b) => s + b.files.filter(f => fetes.has(f.id)).length, 0);
  const revisio = v.flatMap(x => pendents(x)).filter(f => consell(f.id)), b = següentBloc(), altres = Object.entries(conf.persones).filter(([k]) => k !== conf.activa);
  pinta(`<h1>Hola, ${net(persona().nom)}</h1>
  <p class="compte"><progress max="${total}" value="${n}" aria-label="Gravacions fetes"></progress><span>${n} de ${total}</span></p>
  ${roïnes.length ? `<p class="targeta" role="status"><strong>Cal repetir ${roïnes.map(x => '«' + net(x) + '»').join(', ')}.</strong> No es ${roïnes.length > 1 ? 'van' : 'va'} gravar bé.</p>` : ''}
  ${revisio.length ? `<p class="targeta" role="status"><strong>La revisió demana repetir ${revisio.map(f => '«' + net(f.text) + '»').join(', ')}.</strong> En cada una voràs un consell.</p>` : ''}
  ${b ? `<button class="gran" data-fes="grava" data-bloc="${b.id}">${n ? 'Continua' : 'Comença'}<small>Bloc ${b.número}. ${net(b.títol)}: ${pendents(b).length === 1 ? 'en falta 1' : 'en falten ' + pendents(b).length}</small></button>`
    : '<p class="targeta èxit"><strong>Ja ho tens tot gravat.</strong> Prova-ho en l’app i envia-ho.</p>'}
  ${n ? `<div class="dos"><button data-fes="prova">Escolta’t en l’app</button><button data-fes="envia">Envia les gravacions</button></div>` : ''}
  <h2>Blocs</h2>
  <ol class="blocs">${v.map(x => { const f = x.files.filter(y => fetes.has(y.id)).length, t = x.files.filter(y => !saltada(y)).length;
    return `<li><button data-fes="${f ? 'revisa' : 'grava'}" data-bloc="${x.id}" class="${pendents(x).length ? '' : 'fet'}"><span class="num">${x.número}</span><span>${net(x.títol)}</span><span class="estat">${pendents(x).length ? `${f}/${t}` : 'Fet'}</span></button></li>`; }).join('')}</ol>
  <details><summary>Ajustos</summary>
    <label class="tria"><input type="checkbox" id="espera" ${conf.espera ? 'checked' : ''}> <span>Espera que jo confirme cada gravació</span></label>
    ${altres.map(([k,p]) => `<button data-fes="canvia" data-veu="${k}">Grava com a ${net(p.nom)}</button>`).join('')}
    <button data-fes="nova">Afig una altra persona</button>
    <button data-fes="esborra-tot" class="perill">Esborra les meues gravacions</button>
  </details>
  <p class="nota">Tot es queda en este dispositiu fins que ho envies. <a href="../">Torna a l’app</a></p>`);
}
function revisa(id) {
  const b = blocs.find(x => x.id === id);
  document.body.dataset.vista = 'revisa';
  pinta(`<button class="enrere" data-fes="inici">Torna</button><h1>Bloc ${b.número}. ${net(b.títol)}</h1>
  ${pendents(b).length ? `<button class="gran" data-fes="grava" data-bloc="${b.id}">Continua<small>${pendents(b).length === 1 ? 'En falta 1' : 'En falten ' + pendents(b).length}</small></button>` : ''}
  <ul class="files">${b.files.map(f => `<li><span><strong>${net(f.text)}</strong>${f.note ? `<small>${net(f.note)}</small>` : ''}</span>
    ${fetes.has(f.id) ? `<button data-fes="sona" data-id="${f.id}" aria-label="Escolta ${net(f.text)}">Escolta</button>` : '<span class="estat">Falta</span>'}
    <button data-fes="una" data-bloc="${b.id}" data-id="${f.id}" aria-label="Grava ${net(f.text)}">${fetes.has(f.id) ? 'Repetix' : 'Grava'}</button></li>`).join('')}</ul>`);
}
function final(b) {
  tanca();
  document.body.dataset.vista = 'final';
  const n = següentBloc();
  pinta(`<img class="gat" src="../imatges/gat.webp" alt=""><h1>Bloc ${b.número} fet</h1>
  <p>Està guardat. Pots parar ací o continuar un altre dia.</p>
  <button class="gran" data-fes="prova" data-bloc="${b.id}">Escolta’t en l’app<small>Els exercicis d’este bloc ja tenen la teua veu</small></button>
  ${n ? `<button data-fes="grava" data-bloc="${n.id}">Grava el bloc ${n.número}: ${net(n.títol)} (${pendents(n).length})</button>` : ''}
  <button data-fes="revisa" data-bloc="${b.id}">Repassa este bloc</button>
  <button data-fes="inici">Ja està per hui</button>`);
}

/* ---------- Gravació ---------- */
let ctx, flux, node, sessió = null, soroll = 0.003, pantalla = null, torn = 0;
const veuSona = new Audio();
let url;
async function obriMicro() {
  if (ctx) { await ctx.resume(); return; }
  flux = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:1}});
  ctx = new AudioContext();
  await ctx.audioWorklet.addModule('./captura.js');
  node = new AudioWorkletNode(ctx, 'captura', {numberOfOutputs:0});
  ctx.createMediaStreamSource(flux).connect(node);
  await ctx.resume();
  flux.getAudioTracks()[0].onended = () => { if (sessió) { tanca(); error('S’ha perdut el micròfon. Torna-ho a provar.'); } };
  try { pantalla = await navigator.wakeLock?.request('screen'); } catch { /* Opcional. */ }
}
function tanca() {
  torn++;
  veuSona.pause();
  sessió = null;
  flux?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  ctx?.close();
  pantalla?.release().catch(() => {});
  ctx = flux = node = pantalla = null;
}
const energia = x => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };
function mesura(ms) {
  return new Promise(bé => {
    const r = [], fi = performance.now() + ms;
    node.port.onmessage = e => { r.push(energia(e.data)); if (performance.now() > fi) { node.port.onmessage = null; r.sort((a,b) => a - b); bé(r[r.length >> 1] || 0.001); } };
  });
}
/* Espera la veu, i acaba sola quan hi ha silenci. */
function escolta(pausa, meu) {
  return new Promise(bé => {
    const llindar = Math.max(soroll * 3.5, 0.006), bloc = 1024 / ctx.sampleRate * 1000;
    const tot = []; let començ = -1, últim = -1, seguits = 0;
    const acaba = r => { node.port.onmessage = null; bé(r); };
    const resultat = () => {
      const i = Math.max(0, començ - Math.ceil(220 / bloc)), f = Math.min(tot.length, últim + 1 + Math.ceil(280 / bloc));
      const x = new Float32Array((f - i) * 1024); tot.slice(i, f).forEach((b, k) => x.set(b, k * 1024));
      /* Entrada i eixida suaus, sense clics. */
      const n = Math.min(400, x.length >> 2); for (let k = 0; k < n; k++) { x[k] *= k / n; x[x.length - 1 - k] *= k / n; }
      return {x, durada:(últim - començ + 1) * bloc, veu:energia(x)};
    };
    node.port.onmessage = e => {
      if (torn !== meu) return acaba({motiu:'eixida'});
      const b = e.data, r = energia(b); tot.push(b); nivell(r);
      if (r > llindar) { seguits++; if (seguits >= 2) { if (començ < 0) { començ = tot.length - 2; estat('gravant'); } últim = tot.length - 1; } } else seguits = 0;
      const callat = (tot.length - 1 - últim) * bloc;
      if (començ >= 0 && callat > pausa && callat > 300) return acaba(resultat());
      if (començ < 0 && tot.length * bloc > 12000) return acaba({motiu:'res'});
      if (tot.length * bloc > 20000) return acaba({motiu:'soroll'});
    };
  });
}
const nivell = r => { const n = $('#nivell'); if (n) n.style.transform = `scale(${1 + Math.min(.45, r * 5)})`; };
const TEXTOS = {prepara:'Espera…', llest:'Llig ara', gravant:'T’escolte…', sona:'Així ha quedat', bona:'Guardada'};
function estat(e) { const x = $('#estat'); if (x) { x.textContent = TEXTOS[e]; $('#micro').dataset.estat = e; } }
const toca = blob => new Promise(bé => {
  if (url) URL.revokeObjectURL(url);
  veuSona.onended = veuSona.onerror = veuSona.onpause = () => bé();
  veuSona.src = url = URL.createObjectURL(blob);
  veuSona.play().catch(() => bé());
});
const espera = ms => new Promise(r => setTimeout(r, ms));
function motiu(r, id) {
  if (r.motiu === 'res') return 'No t’he sentit. Acosta’t un poc i torna a llegir.';
  if (r.motiu === 'soroll') return 'Hi ha massa soroll i no sé quan acabes. Busca un lloc més silenciós.';
  const pic = r.x.reduce((m, v) => Math.max(m, Math.abs(v)), 0); r.pic = pic;
  if (r.durada < 120) return 'Només he sentit un colp. Torna a llegir.';
  if (tall(r.x, ctx.sampleRate)) return 'El micròfon s’ha tallat un instant. Torna a llegir.';
  if (pic > .985) return 'Ha sonat massa fort. Allunya’t un poc i repetix.';
  if (fluixa(id, pic)) return 'S’ha sentit molt fluix. Acosta’t un poc i repetix.';
  if (r.veu < soroll * 3) return 'Hi ha massa soroll de fons. Busca un lloc més silenciós i repetix.';
  return '';
}
function error(text) {
  document.body.dataset.vista = 'error';
  pinta(`<h1>No puc gravar</h1><p class="targeta">${net(text)}</p>
  <p>Mira el permís: polsa la icona que hi ha a l’esquerra de l’adreça web i activa <strong>Micròfon</strong>. Al Mac, comprova també Configuració del Sistema, Privacitat i seguretat, Micròfon.</p>
  <button class="gran" data-fes="inici">Torna-ho a provar</button>`);
}
async function grava(id, només) {
  const b = blocs.find(x => x.id === id);
  const llista = només ? b.files.filter(f => f.id === només) : pendents(b);
  if (!llista.length) return inici();
  const meu = ++torn;
  document.body.dataset.vista = 'grava';
  pinta('<h1>Preparant el micròfon…</h1><p>Accepta el permís si te’l demana i queda’t un segon en silenci.</p>');
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw Object.assign(new Error(), {text:'Este navegador no pot gravar. Obri l’estudi en Chrome.'});
    await obriMicro();
  } catch (e) { tanca(); return error(e.text ?? (e.name === 'NotAllowedError' ? 'El navegador no té permís per a usar el micròfon.' : 'No trobe cap micròfon disponible.')); }
  if (torn !== meu) return;
  sessió = {};
  soroll = await mesura(700);
  navigator.storage?.persist?.().catch(() => {});
  for (let i = 0; i < llista.length; ) {
    if (torn !== meu) return;
    const f = llista[i], ordre = await una(b, f, i, llista.length, meu);
    if (torn !== meu || ordre === 'ix') return;
    if (ordre === 'arrere') i = Math.max(0, i - 1);
    else if (ordre !== 'repetix') i++;
  }
  if (torn !== meu) return;
  if (només) { tanca(); return revisa(id); }
  final(b);
}
async function una(b, f, i, total, meu) {
  let decidix; const decisió = new Promise(r => { decidix = r; }); sessió.decidix = decidix;
  const llarg = f.text.length > 12;
  pinta(`<div class="dalt"><button class="enrere" data-fes="para">Para</button><progress max="${total}" value="${i}" aria-label="Avanç del bloc"></progress><span>${i + 1}/${total}</span></div>
  <section class="cartell">
    ${f.parella ? `<p class="parella">${f.parella === 1 ? 'Parella: ara la primera' : `Parella: abans, «${net(f.altra.text)}»${f.altra.note ? ` (${net(f.altra.note)})` : ''}`}</p>` : ''}
    <h1 class="${llarg ? 'llarg' : ''}">${net(f.text)}</h1>
    ${consell(f.id) || f.note ? `<p class="com">${net(consell(f.id) || f.note)}</p>` : ''}${f.ipa ? `<p class="afi">${net(f.ipa)}</p>` : ''}
  </section>
  <div id="micro" class="micro" data-estat="prepara"><span id="nivell"></span><svg viewBox="0 0 26 24" aria-hidden="true"><rect x="9" y="1.5" width="8" height="13" rx="4" fill="currentColor"/><path d="M5.500 10.500a7.500 7.500 0 0 0 15 0M13 18v4M9 22h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></div>
  <p id="estat" class="gros" role="status">${TEXTOS.prepara}</p>
  <p id="avís" class="avís" role="alert"></p>
  <div class="dos"><button data-fes="repetix" id="repetix">Repetix</button><button data-fes="bona" id="bona" hidden>Bona</button></div>
  <div class="baix">${i ? '<button class="enllaç" data-fes="arrere">Torna a l’anterior</button>' : ''}<button class="enllaç" data-fes="salta">Esta no la dic així</button></div>`);
  let viu = true;
  const mort = () => torn !== meu || !viu;
  const ordre = async () => {
    await espera(350);
    for (;;) {
      if (mort()) return 'ix';
      estat('llest');
      const r = await escolta(f.text.includes('…') ? 1700 : 750, meu);
      if (mort() || r.motiu === 'eixida') return 'ix';
      nivell(0);
      const mal = motiu(r, f.id);
      if (mal) { $('#avís').textContent = mal; estat('prepara'); await espera(1600); continue; }
      $('#avís').textContent = r.pic > .95 ? 'Guardada. Si pots, separa’t un poc més del micròfon.' : '';
      const presa = {veu:conf.activa, id:f.id, text:f.text, blob:wav(r.x, ctx.sampleRate), pic:r.pic, soroll, mirada:true, data:new Date().toISOString()};
      try { await guarda(presa); } catch { tanca(); error('No queda espai per a guardar en este dispositiu.'); return 'ix'; }
      if (mort()) return 'ix';
      fetes.set(f.id, presa);
      estat('sona'); $('#bona').hidden = false;
      await toca(presa.blob);
      if (mort()) return 'ix';
      if (conf.espera) { $('#estat').textContent = 'La dones per bona?'; return new Promise(() => {}); }
      estat('bona'); await espera(700);
      return 'següent';
    }
  };
  const què = await Promise.race([decisió, ordre()]);
  viu = false; if (node) node.port.onmessage = null; veuSona.pause();
  if (què === 'salta' && torn === meu) {
    persona().saltades = [...new Set([...(persona().saltades ?? []), f.id])]; desa();
    await esborra(conf.activa, f.id); fetes.delete(f.id);
  }
  return què;
}

/* ---------- Entrega ---------- */
async function envia() {
  const p = persona(), llista = [...fetes.values()];
  const fitxa = {format:1, veu:conf.activa, nom:p.nom, localitat:p.localitat, drets:`${p.nom}: ${AUTORITZACIÓ} Acceptat el ${p.data.slice(0,10)}.`, harmonia:p.harmonia, saltades:p.saltades ?? [], preses:llista.map(({id,text,pic,soroll,data}) => ({id,text,pic,soroll,data}))};
  const blob = await paquet([['fitxa.json', new Blob([JSON.stringify(fitxa,null,2)])], ...llista.map(x => [x.id + '.wav', x.blob])]);
  const nom = `SonaMillor_${conf.activa}.zip`, fitxer = new File([blob], nom, {type:'application/zip'});
  if (navigator.canShare?.({files:[fitxer]})) {
    try { await navigator.share({files:[fitxer], title:'Veus de SonaMillor'}); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  document.body.dataset.vista = 'final';
  pinta(`<h1>Ja ho tens</h1><p class="targeta">Tot va en un sol fitxer, <strong>${nom}</strong>, en la carpeta de baixades. Té ${llista.length} gravacions i els noms ja estan posats.</p>
  <p>Adjunta’l en la conversa amb Claude. No cal obrir-lo ni descomprimir-lo.</p><button class="gran" data-fes="inici">Fet</button>`);
}
const nomCurt = n => (n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'veu').slice(0,30);
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = new FormData(e.target), nom = f.get('nom').trim(), localitat = f.get('localitat').trim();
  if (!nom || !localitat) return;
  let k = nomCurt(nom); for (let i = 2; conf.persones[k]; i++) k = nomCurt(nom) + '-' + i;
  conf.persones[k] = {nom, localitat, harmonia:f.get('harmonia') === 'si', data:new Date().toISOString(), saltades:[]};
  conf.activa = k; desa(); await recarrega(); inici();
});
document.addEventListener('change', e => { if (e.target.id === 'espera') { conf.espera = e.target.checked; desa(); } });
document.addEventListener('keydown', e => {
  if (document.body.dataset.vista !== 'grava' || e.target.matches('button')) return;
  if (e.key === 'Enter' && !$('#bona')?.hidden) $('#bona')?.click();
  if (e.key.toLowerCase() === 'r') $('#repetix')?.click();
});
document.addEventListener('click', async e => {
  const c = e.target.closest('[data-fes]'); if (!c) return;
  const {fes, bloc, id, veu} = c.dataset;
  if (['repetix','bona','arrere','salta'].includes(fes)) { sessió?.decidix?.(fes); return; }
  switch (fes) {
    case 'grava': grava(bloc); break;
    case 'una': grava(bloc, id); break;
    case 'para': case 'inici': inici(); break;
    case 'revisa': revisa(bloc); break;
    case 'sona': toca(fetes.get(id).blob); break;
    case 'nova': alta(); break;
    case 'canvia': conf.activa = veu; desa(); await recarrega(); inici(); break;
    case 'envia': c.disabled = true; try { await envia(); } finally { c.disabled = false; } break;
    case 'prova': try { localStorage.setItem(PROVA, conf.activa); } catch { /* Opcional. */ } location.href = '../#practice' + (bloc ? '/' + bloc : ''); break;
    case 'esborra-tot':
      if (confirm(`Vols esborrar les ${fetes.size} gravacions de ${persona().nom} en este dispositiu? No es poden recuperar.`)) { await esborraVeu(conf.activa); persona().saltades = []; desa(); await recarrega(); inici(); }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && document.body.dataset.vista === 'grava') inici(); });
try { await carrega(); await recarrega(); inici(); }
catch { pinta('<h1>No s’ha pogut obrir l’estudi</h1><p>Comprova la connexió i torna a carregar la pàgina. Si navegues en mode privat, obri-la en una finestra normal.</p>'); }
