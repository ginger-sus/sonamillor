#!/usr/bin/env python3
"""Incorpora gravacions a SonaMillor a partir del nom dels fitxers.

  python3 eines/incorpora_veus.py SonaMillor_nom.zip        (paquet de l’estudi)
  python3 eines/incorpora_veus.py CARPETA --veu veu1 --localitat Benidorm --drets "Autorització signada, 2027-01-15"

Comprova els noms amb el guió, convertix a MP3 (cal ffmpeg) i omple «samples».
No aprova cap lliçó: les veus sonen quan una persona revisora posa review.status = "approved".
"""
import argparse, json, pathlib, re, subprocess, sys, tempfile, zipfile
arrel = pathlib.Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser()
a.add_argument('carpeta'); a.add_argument('--veu'); a.add_argument('--localitat'); a.add_argument('--drets')
o = a.parse_args()
if o.carpeta.endswith('.zip'):
    temporal = tempfile.TemporaryDirectory()
    with zipfile.ZipFile(o.carpeta) as z:
        noms = [n for n in z.namelist() if re.fullmatch(r'[A-Za-z0-9_-]+\.wav|fitxa\.json', n)]
        for n in noms: z.extract(n, temporal.name)
    o.carpeta = temporal.name
    fitxa = json.loads((pathlib.Path(o.carpeta) / 'fitxa.json').read_text(encoding='utf-8'))
    for camp in ('veu', 'localitat', 'drets'): setattr(o, camp, getattr(o, camp) or fitxa[camp])
if not (o.veu and o.localitat and o.drets): sys.exit('Falten --veu, --localitat i --drets')
if not re.fullmatch(r'[a-z0-9_-]+', o.veu): sys.exit('--veu: usa minúscules sense accents, números i guionets')
cataleg = arrel / 'contingut/llicons.json'
d = json.loads(cataleg.read_text(encoding='utf-8'))
fitxers = {f.stem.lower(): f for f in pathlib.Path(o.carpeta).iterdir() if f.suffix.lower() in ('.wav', '.m4a', '.mp3', '.ogg', '.webm')}
esperats = {p['id'].lower() for l in d['lessons'] for q in l['bank'] for p in q['takes']} | {r['id'].lower() for l in d['lessons'] for r in l['reference']}
sobren = sorted(set(fitxers) - esperats)
if sobren: sys.exit('Noms que no són al guió: ' + ', '.join(sobren))
desti = arrel / 'audio' / o.veu; desti.mkdir(parents=True, exist_ok=True)
for nom, f in fitxers.items():
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(f), '-ac', '1', '-ar', '44100', '-af', 'loudnorm=I=-18:TP=-2', '-b:a', '96k', str(desti / (nom + '.mp3'))], check=True)
def mostra(nom, text, **mes):
    return dict(file=f'./audio/{o.veu}/{nom.lower()}.mp3', transcript=text, locality=o.localitat, rights=o.drets, speakerId=o.veu, **mes)
for l in d['lessons']:
    noves = [mostra(p['id'], p['text'], id=f"{o.veu}-{p['id']}", role='quiz', bank=p['id'], ipa=p['ipa']) for q in l['bank'] for p in q['takes'] if p['id'].lower() in fitxers]
    noves += [mostra(r['id'], r['text'], id=f"{o.veu}-ref-{i}", role='reference') for i, r in enumerate(l['reference']) if r['id'].lower() in fitxers]
    ids = {m['id'] for m in noves}
    l['samples'] = [m for m in l['samples'] if m['id'] not in ids] + noves
cataleg.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'{len(fitxers)} de {len(esperats)} gravacions incorporades.')
falten = sorted(esperats - set(fitxers))
if falten: print('Falten: ' + ', '.join(falten))
