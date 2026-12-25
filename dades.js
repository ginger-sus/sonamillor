const key = 'pronunciacio-local-v1';
export const defaults = () => ({
  lang:'va', help:'va', first:'', path:'solo', theme:'studio',
  ipa:false, hidden:true, rewards:true, motion:true, reminders:true,
  last:null, preferred:null, checkpoints:{}, completed:{}, answers:{}, self:{}, due:{}, solved:{}, voice:{}
});
export function read() {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(key)) }; }
  catch { return defaults(); }
}
export const write = state => localStorage.setItem(key, JSON.stringify(state));
export const reset = () => localStorage.removeItem(key);

let database;
function open() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('pronunciacio-preses-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('takes');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { database = null; throw error; });
  return database;
}
export async function takes(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('takes', mode);
    const request = action(tx.objectStore('takes'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
  });
}
const allowedAudio = /^\.\/audio\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:mp3|wav|ogg|m4a|webm)$/;
export const usableSample = s => s?.local ? s.file.startsWith('blob:') : allowedAudio.test(s?.file ?? '') &&
  Boolean(s.rights?.trim() && s.transcript?.trim() && (s.locality?.trim() || s.variety?.trim()));
export function approved(lesson) {
  const { review, samples, questions } = lesson;
  if (review.status !== 'approved' || !review.reviewer || !review.date || !review.ipa ||
      !samples.length || !samples.every(usableSample)) return false;
  if (lesson.bank) return lesson.bank.every(q => q.takes.every(take => samples.some(s => s.bank === take.id)));
  if (!questions.length) return false;
  const ids = new Set(samples.map(s => s.id));
  const options = q => new Set(q.options.map(o => o.id));
  return ids.size === samples.length && questions.every(q =>
    ['ab', 'abx'].includes(q.mode) && q.clips.length === (q.mode === 'abx' ? 3 : 2) &&
    q.clips.every(id => ids.has(id)) && q.answerIds.length > 0 &&
    q.answerIds.every(id => options(q).has(id)) && ['va','es','en'].every(lang => q.explanation[lang]));
}
