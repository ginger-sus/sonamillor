const labels={
 title:'Banc fonètic|Banco fonético|Phonetics bank',
 note:'AFI orientatiu del mot o del segment destacat. Pendent de revisió.|AFI orientativo de la palabra o del segmento destacado. Pendiente de revisión.|Provisional IPA for the word or target segment. Review pending.',
 pair:'Parella mínima|Par mínimo|Minimal pair',
 show:'Compara els sons|Compara los sonidos|Compare sounds',
 read:'Llig en veu alta|Lee en voz alta|Read aloud',
 yes:'Correcte!|¡Correcto!|Correct!',
 no:'Torna-ho a provar.|Vuelve a intentarlo.|Try again.',
 test:'Entrena l’oïda amb dos àudios locals|Entrena el oído con dos audios locales|Train your ear with two local clips',
 info:'Tria una presa diferent per a cada exemple. Escolta A i B i identifica quina es repetix en X. És un joc de memòria amb les teues preses, sense validació fonètica.|Elige una toma distinta para cada ejemplo. Escucha A y B e identifica cuál se repite en X. Es un juego de memoria con tus tomas, sin validación fonética.|Choose a different recording for each example. Listen to A and B and identify which one repeats as X. This memory game uses your clips without phonetic validation.',
 play:'Escolta|Escucha|Listen to',again:'Canvia X|Cambia X|Change X',error:'Comprova el format i tria dos fitxers diferents.|Comprueba el formato y elige dos archivos diferentes.|Check the format and choose two different files.'
};
export class SoundBank extends HTMLElement{
 disconnectedCallback(){this.release()}
 release(){this.player?.pause();for(const url of this.urls??[])if(url)URL.revokeObjectURL(url);this.urls=[]}
 setup(bank,lang,help){
 this.release();this.replaceChildren();
 const tr=k=>labels[k].split('|')[['va','es','en'].indexOf(lang)];
 function el(parent,tag,text,cls){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;parent.append(n);return n}
 function btn(parent,label,fn){const b=el(parent,'button',label);b.type='button';b.onclick=fn;return b}
 el(this,'h2',tr('title'));el(this,'p',tr('note'),'muted');
 const select=el(this,'select');select.setAttribute('aria-label',tr('title'));
 bank.forEach((q,i)=>select.add(new Option((i+1)+' · '+q.items.map(a=>a[2]).join(' / '),i)));
 const stage=el(this,'div');
 const draw=()=>{
 this.release();stage.replaceChildren();
 const q=bank[select.selectedIndex];
 if(q.minimal)el(stage,'p',tr('pair'),'tag');
 el(stage,'h3',q.prompt[lang]);
 const choices=el(stage,'div','','actions'),status=el(stage,'p');status.role='status';
 const detail=el(stage,'details');el(detail,'summary',tr('show'));
 q.items.forEach(([word,ipa,context],i)=>{
 const prefix='AB'[i]+' · ';
 btn(choices,prefix+context,()=>{status.textContent=tr(i===q.answer?'yes':'no');detail.open=true});
 el(detail,'p',prefix+word+'  '+ipa,'ipa').lang='ca-valencia'
 });
 el(detail,'p',q.hint[help]).lang=help==='va'?'ca-valencia':help;
 el(detail,'strong',tr('read'));el(detail,'p',q.transfer).lang='ca-valencia';
 const local=el(stage,'details');el(local,'summary',tr('test'));el(local,'p',tr('info'));
 const files=[],inputs=q.items.map((a,i)=>{
 const label=el(local,'label','AB'[i]+' · '+a[2]+' ');const input=el(label,'input');input.type='file';input.accept='audio/*';input.style.maxWidth='100%';
 input.onchange=()=>{this.player.pause();if(this.urls[i])URL.revokeObjectURL(this.urls[i]);files[i]=input.files[0];this.urls[i]=files[i]?URL.createObjectURL(files[i]):null;reset()};return input});
 const plays=el(local,'div','','actions'),answer=el(local,'div','','actions'),out=el(local,'p');out.role='status';
 const player=this.player=el(local,'audio');let x,heard,playing;
 const options=[0,1].map(i=>btn(answer,'X = '+'AB'[i],()=>{out.textContent=tr(i===x?'yes':'no')}));
 const buttons=[0,1,2].map(i=>btn(plays,tr('play')+' '+'ABX'[i],async()=>{
 playing=i;player.src=this.urls[i===2?x:i];try{await player.play()}catch(e){if(e.name!=='AbortError')out.textContent=tr('error')}}));
 const change=btn(answer,tr('again'),reset);
 player.onended=()=>{heard.add(playing);if(heard.size===3)options.forEach(b=>b.disabled=false)};
 function reset(){
 player.pause();player.removeAttribute('src');player.load();heard=new Set();x=Math.random()<.5?0:1;
 const [a,b]=files,duplicate=a&&b&&a.name===b.name&&a.size===b.size&&a.lastModified===b.lastModified;
 out.textContent=duplicate?tr('error'):'';
 for(const b of [...buttons,change])b.disabled=!files[0]||!files[1]||!!duplicate;
 options.forEach(b=>b.disabled=true)
 }
 reset()
 };
 select.onchange=draw;draw()
 }
}
customElements.define('sound-bank',SoundBank)
