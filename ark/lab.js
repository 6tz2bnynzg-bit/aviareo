'use strict';
const rad=Math.PI/180, wrap=x=>((x+180)%360+360)%360-180, bearing=x=>(x%360+360)%360;
const fmt=x=>Number(x.toFixed(1)).toString().replace('.',','), deg=x=>fmt(x)+'°';
const blue='#496f94',orange='#a56536',teal='#397e77';
const labels=['Поле ПРС','U₁ · после сдвига','U₂ · опора','U₃ · модуляция','U₄ · несущая','U₅ · сумма','U₆ · управление','Огибающая','ЭДС рамки','После УсР','Питание','Позывной АР','Звук','θ, °','Скорость, °/с','Момент, отн. ед.','Стрелка, °'];
const cards={
 rotor:[[0],[8],'','Эквивалентная рамка преобразует поле ПРС в ЭДС.'],
 rf:[[8],[9],'Uус = 2Е','Усилитель рамки удваивает амплитуду, сохраняя частоту.'],
 shift:[[9],[1],'','Фазовращатель сдвигает колебание на четверть периода.'],
 modulator:[[1,2],[3],'','Балансный модулятор перемножает сигнал рамки и опорное колебание.'],
 sense:[[0],[4],'','Ненаправленная антенна с усилителем даёт опорную несущую при любом курсе.'],
 sum:[[3,4],[5],'U₅ = U₃ + U₄','Сумматор формирует амплитудно-модулированное колебание.'],
 receiver:[[5],[7],'','Детектор выделяет огибающую высокочастотного сигнала.'],
 oscillator:[[10],[2],'','Звуковой генератор питает модулятор и обмотку возбуждения двигателя.'],
 compass:[[7],[6],'','Компасный канал удаляет постоянную составляющую и усиливает сигнал ошибки.'],
 phone:[[7],[11],'','Телефонный канал выделяет звуковую информацию ПРС. Для демонстрации к огибающей добавлен отдельный учебный позывной АР.'],
 phones:[[11],[12],'АР ·−  ·−·','Телефоны преобразуют сигнал в звук. Показан учебный пример кода Морзе, независимый от курса.'],
 motor:[[2,6],[14],'','Фаза U₆ относительно U₂ определяет направление вращения, амплитуда — момент.'],
 dial:[[],[],'','Треугольник показывает курс самолёта. Жёлтая стрелка связана с ротором.']
};
const titles={rf:'Усилитель рамочной антенны',sense:'Ненаправленная антенна и усилитель',compass:'Компасный канал и усилитель',dial:'Курсовой индикатор КИ-227',phones:'На телефоны',rotor:'Рамочная антенна и ротор гониометра'};
const title=id=>titles[id]||blocks[id][4].join(' ');
const initial=()=>({psi:0,target:0,theta:0,time:0,phase:0,auto:false,paused:true,kick:false,history:[]});
let s=initial(),plots=[],single=null;
const error=()=>wrap(-s.psi-s.theta), amplitude=()=>Math.abs(error())===180?0:Math.sin(error()*rad);
const rate=()=>s.auto?Math.max(-95,Math.min(95,140*amplitude())):0;
const code='101110001011101000000';
function signals(t,a){
 // При ω/Ω = 8 оба множителя меняют знак в каждом нуле огибающей.
 const node=Number.isInteger(2*t);
 const l=node?0:Math.sin(2*Math.PI*t),c=node?0:Math.sin(16*Math.PI*t),h=-Math.cos(16*Math.PI*t),m=.67*a*l;
 const audio=+code[Math.floor(t*12)%code.length]*Math.sin(40*Math.PI*t);
 return [c,a*c,l,m*c,c,(1+m)*c,a*l,1+m,.5*a*h,a*h,1,audio,audio];
}
function advance(dt){
 if(s.paused)return;
 s.time+=dt;
 s.phase+=dt*.32;
 const turn=wrap(s.target-s.psi);
 s.psi=Math.abs(turn)<=dt*280?s.target:wrap(s.psi+Math.sign(turn===-180&&s.target>0?180:turn)*280*dt);
 if(s.auto){
  if(Math.abs(error())===180&&s.psi===s.target){s.theta+=.8;s.kick=true}
  s.theta=wrap(s.theta+rate()*dt);
  if(Math.abs(error())<.18)s.theta=wrap(-s.psi);
 }
 const hist=s.history;
 if(!hist.length||s.time-hist.at(-1)[0]>.025){
  hist.push([s.time,s.theta,rate(),s.auto?amplitude():0,bearing(s.theta)]);
  while(hist[0][0]<s.time-5)hist.shift();
 }
}
function highlight(id){
 all('.edge').forEach(e=>{
  const color=e.dataset.to===id?blue:e.dataset.from===id?orange:'';
  e.style.stroke=color;e.style.opacity=color?1:.48;e.style.strokeWidth=color?2.5:1.55;
 });
}
let heading=0,lastCourse=null;
function setHeading(value){
 heading=bearing(Math.round(value));
 $('kiScale').setAttribute('transform','rotate('+-heading+')');
}
function updateDial(){
 if(lastCourse!==s.psi){
  lastCourse=s.psi;
  setHeading(s.psi);
 }
 $('kiNeedle').setAttribute('transform','rotate('+s.theta+')');
}
$('kiScale').innerHTML=Array.from({length:72},(_,i)=>{
 const angle=i*5, major=i%6===0;
 const label=({0:'N',90:'E',180:'S',270:'W'})[angle]||angle/10;
 return '<g transform="rotate('+angle+')"><path stroke="'+(major?'#ca9736':'#f1f3f4')+'" stroke-width="'+(major?1.8:1.3)+'" d="M0 -116V-'+(i%2?109:103)+'"/>'+(major?'<text y="-85">'+label+'</text>':'')+'</g>';
}).join('');

function selectBlock(id,channel=null){
 const dial=id==='dial';
 $('ki227').hidden=!dial;
 $('charts').hidden=dial;
 if(dial)updateDial();
 markBlock(id);highlight(id);single=channel;
 const [inputs,outputs,formula,purpose]=cards[id];
 $('name').textContent=channel?labels[channel]:title(id);
 $('purpose').textContent=purpose;$('formula').textContent=formula;$('formula').hidden=!formula;
 $('listen').hidden=!['phone','phones'].includes(id);
 $('mixLabel').hidden=dial||!!channel||id==='motor';
 const ids=channel?[channel]:[...inputs,...outputs];
 const groups=$('mix').checked&&!$('mixLabel').hidden?[ids]:ids.map(n=>[n]);
 plots=[];
 function chart(group,container){
  const box=document.createElement('div');box.className='chart';
  const colors=group.map(n=>inputs.includes(n)?(inputs.indexOf(n)===1?'#334c69':blue):orange);
  box.innerHTML=group.map((n,i)=>'<b style="color:'+colors[i]+'">'+(inputs.includes(n)?'Вход · ':'Выход · ')+labels[n]+'</b>').join(' / ')+'<canvas></canvas>';
  $(container).append(box);plots.push({canvas:box.lastChild,group,colors});
 }
 $('charts').replaceChildren();
 groups.forEach(g=>chart(g,'charts'));
}
function plot({canvas,group,colors},samples){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w)return;
 const d=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 function line(points,color,width=1,dash=[]){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
 }
 const mech=group[0]>=13,mid=h/2,x0=15;
 for(let i=0;i<16;i++){const x=x0+(w-x0)*i/16;line([[x,0],[x,h]],'#e1e8f1')}
 for(let y=mid;y<h;y+=h/4)for(const z of [y,h-y])line([[x0,z],[w,z]],z===mid?'#94a3b8':'#e1e8f1');
 ctx.fillStyle='#475569';ctx.font='12px system-ui';ctx.fillText(mech?'':'U',0,12);ctx.fillText('0',1,mid+4);ctx.fillText(mech?'5 с':'t',w-(mech?22:9),h-2);
 const max=Math.max(...group.map(n=>({5:1.7,7:1.8,13:180,14:95,16:360}[n]||1)));
 const Y=v=>mid-.43*h*v/max;
 group.forEach((n,j)=>{
  if(mech){line(s.history.map(row=>[x0+(w-x0)*(1+(row[0]-s.time)/5),Y(row[n-12])]),colors[j],1.8);return}
  const trace=f=>samples.map((v,i)=>[x0+(w-x0)*i/(samples.length-1),Y(f(v))]);
  if(n===3||n===5)for(const sign of [-1,1])line(trace(v=>sign*(n===3?Math.abs(v[7]-1):v[7])),teal,1,[4,3]);
  const dash=n===4&&group.includes(0)?[6,5]:j===1&&group.length===3&&!mech?[5,2]:[];
  line(trace(v=>v[n]),colors[j],1.65,dash);

 });
}
function render(){
 if(activeBlock==='dial')updateDial();
 const a=amplitude(),delta=error(),r=s.psi+s.theta,moving=!!rate(),pct=fmt(Math.abs(a)*100)+'%';
 $('plane').setAttribute('transform','rotate('+s.psi+')');
 $('loop').setAttribute('transform','rotate('+r+')');
 $('arc').setAttribute('d','M0 -88 A88 88 0 0 '+(delta<0?1:0)+' '+88*Math.sin(r*rad)+' '+(-88*Math.cos(r*rad)));
 $('scheme').classList.toggle('running',moving);
 const motor=!s.auto?'Заблокирован':!moving?'Остановлен':s.paused?'Пауза':rate()>0?'По часовой':'Против часовой';
 const stats=[['Курс',deg(bearing(s.psi))],['Истинный КУР',deg(bearing(-s.psi))],['Индикаторный КУР',deg(bearing(s.theta))],['Ошибка Δ',deg(delta)],['Амплитуда',pct],['Двигатель',motor]].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('');
 if(stats!==s.last){$('stats').innerHTML=stats;s.last=stats}
 const phase=a>0?'U₆ в фазе с U₂':a<0?'U₆ в противофазе с U₂':'U₆ = 0';
 const info={
 rotor:'Амплитуда '+pct+' от максимума. '+(a<0?'ЭДС опережает поле ПРС на 90°.':a?'ЭДС отстаёт от поля ПРС на 90°.':'ЭДС равна нулю.'),
 rf:'Амплитуда на входе '+fmt(.5*Math.abs(a))+', на выходе '+fmt(Math.abs(a))+'.',
 shift:a?'Амплитуда U₁ составляет '+pct+'. Частота сохраняется.':'При нулевой ЭДС U₁ исчезает.',
 modulator:a?('При смене знака U₂ фаза U₃ меняется на 180°.'):'U₁ = 0. Генератор работает, но U₃ отсутствует.',
 sum:a?'Чем больше амплитуда U₃, тем глубже модуляция U₅. Пунктир показывает огибающую.':'U₃ = 0. Остаётся чистая несущая U₅ = U₄.',
 sense:'U₄ совпадает по фазе с полем ПРС. Амплитуда U₄ равна 1 при Δ = '+deg(delta)+'.',
 receiver:a?'Огибающая меняется с частотой U₂.':'Амплитуда несущей постоянна.',
 oscillator:'Амплитуда U₂ равна 1 при любом положении рамки.',
 compass:phase+'. Амплитуда '+pct+'.',
 motor:phase+'. '+motor+' · '+fmt(rate())+'°/с.',
 dial:'Индикаторный КУР '+deg(bearing(s.theta))+' · Шкала HD '+deg(heading)
 };
 $('explain').textContent=info[activeBlock]||'При Δ = '+deg(delta)+' позывной сохраняется.';
 $('status').style.color=delta?'#475569':'#14783c';
 $('status').textContent=(s.kick?'При 180° модель слегка сдвинула ротор, чтобы выйти из неустойчивого нуля. ':'')+(!delta?'Рамка в положении минимального приёма. Напряжение рассогласования отсутствует. Двигатель остановлен. Ненаправленная антенна продолжает принимать сигнал ПРС.':!a?'Неустойчивый нуль. При запуске двигатель получит небольшое начальное возмущение.':s.auto?'Обратная связь уменьшает рассогласование.':'Ротор зафиксирован относительно самолёта. Электронные цепи работают.');
 // Привязка сетки к времени сохраняет точку касания при прокрутке.
 const start=Math.round(s.phase*320);
 const samples=Array.from({length:321},(_,i)=>signals((start+i)/320,a));
 plots.forEach(p=>plot(p,samples));
}
setupScheme();
for(let i=0;i<360;i+=5){
 const x=Math.sin(i*rad),y=-Math.cos(i*rad),r=i%30?144:139;
 $('ticks').innerHTML+='<path stroke="#94a3b8" d="M'+149*x+' '+149*y+'L'+r*x+' '+r*y+'"/>'+(i%30?'':'<text text-anchor="middle" fill="#475569" font-size="12" x="'+129*x+'" y="'+(129*y+4)+'">'+i+'°</text>');
}
all('.node').forEach(n=>{
 const id=n.dataset.block;
 n.insertAdjacentHTML('afterbegin','<title>'+title(id)+'</title>');
 n.onmouseenter=()=>highlight(id);n.onmouseleave=()=>highlight(activeBlock);
 n.onfocus=()=>highlight(id);n.onblur=()=>highlight(activeBlock);
});
let labelIndex=0;
all('.edge').forEach((edge,i)=>{
 const [from,to,path,label]=wires[i],num=label?'₀₁₂₃₄₅₆'.indexOf(label[1]):null;
 const hit=edge.cloneNode(false);hit.setAttribute('class','hit');hit.setAttribute('stroke','transparent');hit.setAttribute('stroke-width',13);hit.setAttribute('fill','none');
 edge.after(hit);hit.setAttribute('tabindex',0);hit.setAttribute('role','button');hit.setAttribute('aria-label',label||title(from));
 hit.onclick=()=>selectBlock(from,num);
 hit.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();hit.onclick()}};
 if(label)all('.wiretext')[labelIndex++].onclick=hit.onclick;
});
function pressed(id,on){$(id).setAttribute('aria-pressed',String(on))}
function track(on){s.auto=on;pressed('track',on);$('track').textContent='Автослежение АРК · '+(on?'вкл':'выкл')}
function turnTo(v){lastCourse=null;s.target=v;$('course').value=v;s.kick=false}
$('course').oninput=e=>{turnTo(+e.target.value);s.psi=s.target;render()};
$('track').onclick=()=>track(!s.auto);
$('mix').onchange=()=>selectBlock(activeBlock,single);
$('pattern').onchange=()=>$('lobes').style.display=$('pattern').checked?'':'none';
function setPaused(paused){
 s.paused=paused;
 $('track').disabled=paused;
 $('track').title=paused?'Для управления автослежением нажмите «Пуск»':'';
 $('pause').dataset.paused=String(paused);
 $('playLabel').textContent=paused?'Пуск':'Пауза';
 $('playIcon').setAttribute('d',paused?'M3 1L15 8L3 15Z':'M3 2H7V14H3ZM9 2H13V14H9Z');
}
$('pause').onclick=()=>setPaused(!s.paused);
function reset(){
 s=initial();turnTo(0);track(false);setPaused(true);
 $('mix').checked=false;$('pattern').checked=false;$('pattern').onchange();selectBlock('rotor');
}

let audioContext;
$('listen').onclick=async()=>{
 const ac=audioContext??=new AudioContext();await ac.resume();
 const osc=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
 osc.frequency.value=700;osc.connect(gain).connect(ac.destination);
 gain.gain.value=0;
 [...code].forEach((bit,i)=>gain.gain.setTargetAtTime(+bit*.09,now+i*.12,.003));
 osc.start();osc.stop(now+code.length*.12);$('listen').disabled=true;osc.onended=()=>$('listen').disabled=false;
};
reset();
let last=0;
function frame(now){
 if(now-last>=25){
  const dt=Math.min(.06,(now-last)/1000);
  last=now;advance(dt);render();
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
