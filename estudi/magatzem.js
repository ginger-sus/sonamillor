/* Les gravacions es guarden al navegador. L’app les pot llegir per a provar-les. */
let base;
function obri() {
  base ??= new Promise((bé, mal) => {
    const r = indexedDB.open('sonamillor-estudi', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('veus');
    r.onsuccess = () => bé(r.result);
    r.onerror = () => mal(r.error);
  }).catch(e => { base = null; throw e; });
  return base;
}
async function fes(mode, acció) {
  const db = await obri();
  return new Promise((bé, mal) => {
    const tx = db.transaction('veus', mode);
    const r = acció(tx.objectStore('veus'));
    tx.oncomplete = () => bé(r.result);
    tx.onabort = tx.onerror = () => mal(tx.error ?? r.error);
  });
}
const tram = veu => IDBKeyRange.bound(veu + '|', veu + '|\uffff');
export const guarda = presa => fes('readwrite', s => s.put(presa, presa.veu + '|' + presa.id));
export const esborra = (veu, id) => fes('readwrite', s => s.delete(veu + '|' + id));
export const esborraVeu = veu => fes('readwrite', s => s.delete(tram(veu)));
export const preses = veu => fes('readonly', s => s.getAll(tram(veu)));
