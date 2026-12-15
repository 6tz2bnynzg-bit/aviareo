const systems=[
 ['ark','АРК','Автоматический радиокомпас','Определение направления на приводную радиостанцию и измерение курсового угла радиостанции.','#733bd1','#f4f0ff'],
 ['ils','ILS','Инструментальная система посадки','Определение отклонения воздушного судна от линии курса и глиссады при заходе на посадку.','#1c63d5','#edf5ff'],
 ['diss','ДИСС','Доплеровский измеритель скорости и сноса','Измерение путевой скорости и угла сноса воздушного судна с использованием эффекта Доплера.','#087f80','#e8f9f8'],
 ['rv','РВ','Радиовысотомер малых высот','Измерение истинной высоты полёта воздушного судна относительно подстилающей поверхности.','#b9500a','#fff4e8'],
 ['sro','СРО','Самолётный радиолокационный ответчик','Взаимодействие бортового ответчика с наземными средствами вторичной радиолокации и передача информации о воздушном судне.','#128147','#ecfaf1']
];
const plane=`<path fill="#213959" d="M0 -51Q6 -50 6 -33V-15L46 8V15L5 6 4 33 16 42V47L0 43 -16 47V42L-4 33 -5 6 -46 15V8L-6 -15V-33Q-6 -50 0 -51Z"/>`;
const radio=`<g stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M-11 38L0 0 11 38M-7 26H7"/><circle r="4" fill="currentColor"/><g class="radio"><path d="M9 -9Q17 0 9 9M-9 -9Q-17 0 -9 9M16 -16Q31 0 16 16M-16 -16Q-31 0 -16 16"/></g></g>`;
const side=`<path fill="#213959" d="M-78 -5L-86 -28H-76L-54 -5H53Q65 -5 73 4Q93 10 75 13H-38L-86 2V-5Z"/><path fill="currentColor" d="M-12 5H17L-34 25H-45Z"/>`;
const art={
 ark:`<g transform="translate(151 89)">
 <circle r="76" stroke="currentColor" stroke-opacity=".28" stroke-width="2" stroke-dasharray="2 7"/>
 <g transform="rotate(-17)"><g class="lobes" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".09">
 <circle cx="-48" r="48"/><circle cx="48" r="48"/><path d="M-96 0H96"/></g></g>
 <path d="M0 0L150 -24" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6"/>
 <g class="bank">${plane}</g></g>
 <g transform="translate(301 65)">${radio}</g>`,
 ils:`<g stroke="currentColor" stroke-width="1.6"><path d="M250 89L28 25V153Z" fill="currentColor" fill-opacity=".08" stroke-opacity=".45"/>
 <path d="M22 89H230" stroke-dasharray="7 6"/></g>
 <rect x="221" y="68" width="130" height="42" rx="3" fill="#284467"/>
 <path d="M242 89H330" stroke="#fff" stroke-width="2" stroke-dasharray="9 7"/>
 <path d="M233 75V104M339 75V104" stroke="white" stroke-width="10" stroke-dasharray="3 3"/>
 <g transform="translate(116 89)"><g class="approach"><g transform="rotate(90) scale(.87)">${plane}</g></g></g>`,
 diss:`<g transform="translate(177 93)">
 <g stroke="currentColor" stroke-width="2" stroke-linecap="round">
 <path d="M-109 -55L109 55M-109 55L109 -55" stroke-dasharray="4 6" opacity=".8"/>
 <g fill="currentColor" class="spots"><circle cx="-109" cy="-55" r="5"/><circle cx="109" cy="55" r="5"/><circle cx="109" cy="-55" r="5"/><circle cx="-109" cy="55" r="5"/></g>
 <path d="M-139 0H147" stroke="#526982" stroke-dasharray="7 6" opacity=".55"/>
 <g class="vector" transform="rotate(-13)"><path d="M0 0H146" stroke-width="3"/><path d="M149 0L137 -5V5Z" fill="currentColor"/><text x="129" y="-11" fill="currentColor" stroke="none">W</text></g></g>
 <g transform="rotate(90)">${plane}</g></g>`,
 rv:`<path class="terrain" d="M-100 156L0 125 50 145 116 122 173 141 227 131 280 150 377 119 490 142" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/>
 <g stroke="currentColor" stroke-width="2"><path d="M136 68V130M157 135V68" stroke-dasharray="6 4" class="echo"/><path d="M130 102l6 8 6 -8M151 89l6 -8 6 8"/></g>
 <g transform="translate(150 39)">${side}</g>
 <path id="dimension" d="M259 52h12m-6 0V141m-6 0h12" stroke="currentColor" stroke-width="1.8"/><text x="276" y="101" id="height" fill="currentColor">120 м</text>`,
 sro:`<g transform="translate(74 101)">${radio}</g>
 <path d="M104 93L234 58" stroke="currentColor" stroke-opacity=".3" stroke-width="2"/>
 <g transform="translate(74 101) rotate(-15)"><g class="request" transform="translate(55 0)" stroke="currentColor" stroke-width="3"><path d="M0 -9Q7 0 0 9M8 -9Q15 0 8 9"/></g><g class="reply" transform="translate(125 0)" stroke="currentColor" stroke-width="3"><path d="M0 -9Q-7 0 0 9M8 -9Q1 0 8 9"/></g></g>
 <g transform="translate(271 49) rotate(65) scale(.78)">${plane}</g><g class="flightTag"><path d="M267 84V106H287" stroke="currentColor" stroke-width="1.5"/><text x="233" y="128" fill="currentColor">Рейс 014</text></g>`
};
document.getElementById('systems').innerHTML=systems.map(([id,name,full,description,color,tint])=>`
<a class="tile" href="./${id}/" data-id="${id}" style="--accent:${color};--tint:${tint}">
<div class="scene" aria-hidden="true"><svg fill="none" viewBox="0 0 380 178" xmlns="http://www.w3.org/2000/svg">${art[id]}</svg></div>
<div class="description"><div class="title">${name}<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></div><h3>${full}</h3><p>${description}</p></div></a>`).join('');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),touch=matchMedia('(hover: none), (pointer: coarse)');
const cards=[...document.querySelectorAll('.tile')], visible=new Set();
let frame;
function terrain(t){
 const offset=76*Math.sin(t/1800);
 const profile=[[50,145],[116,122],[173,141],[227,131],[280,150]];
 profile.push([377,119]);
 const groundAt=pos=>{
  const x=pos+offset,i=profile.findIndex(([end])=>end>=x),[x1,h1]=profile[i-1],[x2,h2]=profile[i];
  return h1+(h2-h1)*(x-x1)/(x2-x1);
 };
 const y=groundAt(146);
 document.querySelector('.terrain').setAttribute('transform','translate('+-offset+' 0)');
 document.querySelector('.echo').setAttribute('d','M136 65V'+groundAt(136)+'M157 '+groundAt(157)+'V65');
 document.querySelector('#dimension').setAttribute('d','M259 52h12m-6 0V'+groundAt(265)+'m-6 0h12');
 document.querySelector('#height').textContent=Math.round((y-52)*1.5)+' м';
 if(t!==0)frame=requestAnimationFrame(terrain);
}
function refresh(){
 for(const tile of cards){
  const active=!reduce.matches&&(touch.matches?visible.has(tile):tile.matches(':hover,:focus-visible'));
  if(tile.classList.contains('active')===active)continue;
  tile.classList.toggle('active',active);
  if(tile.dataset.id==='rv'){
   cancelAnimationFrame(frame);
   if(active)frame=requestAnimationFrame(terrain);else terrain(0);
  }
 }
}
const observer=new IntersectionObserver(entries=>{
 for(const item of entries)item.isIntersecting?visible.add(item.target):visible.delete(item.target);
 refresh();
},{threshold:.2});
for(const tile of cards){
 observer.observe(tile);
 for(const type of ['pointerenter','pointerleave','focus','blur'])tile.addEventListener(type,refresh);
}
for(const pref of [reduce,touch])pref.addEventListener('change',refresh);
terrain(0);
