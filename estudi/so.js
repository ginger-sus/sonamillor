/* WAV mono de 16 bits. */
export function wav(mostres, freq) {
  const v = new DataView(new ArrayBuffer(44 + mostres.length * 2));
  const text = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  text(0,'RIFF'); v.setUint32(4, 36 + mostres.length * 2, true); text(8,'WAVEfmt ');
  v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,freq,true);
  v.setUint32(28,freq * 2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); text(36,'data'); v.setUint32(40,mostres.length * 2,true);
  mostres.forEach((x,i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v.buffer], {type:'audio/wav'});
}
/* Tall del micròfon: silenci absolut de més de 5 ms, amb veu forta just abans i just després. */
export function tall(x, freq) {
  const fort = (a, b) => { for (let i = Math.max(0, a); i < Math.min(x.length, b); i++) if (Math.abs(x[i]) > .1) return true; return false; };
  const veí = Math.round(freq * .004), mínim = freq * .005;
  for (let i = 0, zeros = 0; i <= x.length; i++) {
    if (i < x.length && Math.abs(x[i]) < 2e-5) { zeros++; continue; }
    if (zeros >= mínim && fort(i - zeros - veí, i - zeros) && fort(i, i + veí)) return true;
    zeros = 0;
  }
  return false;
}
export async function mostresWav(blob) {
  const b = await blob.arrayBuffer();
  return {x:Float32Array.from(new Int16Array(b, 44), v => v / 32768), freq:new DataView(b).getUint32(24, true)};
}
const taula = Uint32Array.from({length:256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = bytes => { let c = -1; for (const b of bytes) c = taula[(c ^ b) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; };
/* ZIP sense compressió: un sol fitxer amb totes les gravacions. */
export async function paquet(fitxers) {
  const parts = [], índex = [];
  let lloc = 0;
  for (const [nom, blob] of fitxers) {
    const dades = new Uint8Array(await blob.arrayBuffer()), n = new TextEncoder().encode(nom), suma = crc(dades);
    const cap = (firma, extra) => {
      const v = new DataView(new ArrayBuffer(extra ? 46 : 30));
      let p = 0;
      const u2 = x => { v.setUint16(p, x, true); p += 2; }, u4 = x => { v.setUint32(p, x, true); p += 4; };
      u4(firma); if (extra) u2(20);
      u2(20); u2(0x0800); u2(0); u2(0); u2(33); u4(suma); u4(dades.length); u4(dades.length); u2(n.length); u2(0);
      if (extra) { u2(0); u2(0); u2(0); u4(0); u4(lloc); }
      return new Uint8Array(v.buffer);
    };
    índex.push(cap(0x02014b50, true), n);
    parts.push(cap(0x04034b50, false), n, dades);
    lloc += 30 + n.length + dades.length;
  }
  const mida = índex.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, fitxers.length, true); f.setUint16(10, fitxers.length, true); f.setUint32(12, mida, true); f.setUint32(16, lloc, true);
  return new Blob([...parts, ...índex, f.buffer], {type:'application/zip'});
}
