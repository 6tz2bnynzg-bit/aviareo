import {signalPaths} from '../signal-paths.mjs';
import {setupPlotFocus} from '../plot-focus.mjs';
import {doppler,rad,simulate,surfaceScale,tilt} from './model.mjs';

const $ = id => document.getElementById(id);
const paintPaths = signalPaths($('scheme'));
const query = selector => [...document.querySelectorAll(selector)];
const format = digits => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits});
const whole = format(0);
const decimal = format(2);
const number = n => decimal.format(n);
const signed = n => Math.abs(n) < .005 ? '0' : (n < 0 ? '−' : '+')+number(Math.abs(n));
const initial = {speed:650,drift:0,count:3,surface:'land',correct:false};
let state = {...initial};
let activeBeam = 'b1';
let activeBlock = null;

const blockNotes = {
  tx:[['rf'],'ГВЧ формирует сигнал постоянной частоты f₀. Он поступает на передающую антенну и служит опорой для смесителя.'],
  txa:[['rf'],'Передающая антенна излучает сигнал ГВЧ в сторону земли. Частота f₀ не зависит от скорости и угла сноса.'],
  rxa:[['rf'],'Приёмная антенна принимает отражённый от земли сигнал. Его частота f₁ = f₀ + Fд зависит от проекции скорости на выбранный луч.'],
  mix:[['rf','mix'],'В смесителе отражённый сигнал сравнивается с опорным. После удаления высокочастотной составляющей остаётся полоса вокруг |f₁ − f₀|.'],
  filter:[['spectrum','filtered'],'УПФ ищет доплеровский сигнал и пропускает узкую полосу вокруг наблюдаемого максимума.'],
  meter:[['filtered','beams'],'Измеритель оценивает частоту в каждом выбранном луче и выдаёт пропорциональный сигнал или код.'],
  compute:[['beams','drift','speed'],'Вычислитель восстанавливает продольную и поперечную скорости по проекциям. Из них получает путевую скорость Wп и угол сноса α.'],
  output:[['beams','drift'],'На индикатор выводятся путевая скорость и угол сноса. При остановке угол сноса не определён.']
};

function controls() {
  return [
    ['speed','Путевая скорость',0,1000,5,'0 км/ч','1 000 км/ч'],
    ['drift','Угол сноса',-25,25,.5,'Влево','Вправо']
  ].map(([key,title,min,max,step,left,right]) =>
    '<label><span>'+title+'</span><output data-value="'+key+'"></output>'
    +'<input aria-label="'+title+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-input="'+key+'">'
    +'<span class="scale"><span>'+left+'</span><span>'+right+'</span></span></label>'
  ).join('');
}

function syncControls() {
  for (const input of query('[data-input]')) input.value = state[input.dataset.input];
  for (const output of query('[data-value]')) output.textContent = output.dataset.value === 'speed'
    ? whole.format(state.speed)+' км/ч' : signed(state.drift)+'°';
  $('beam-count').value = state.count;
  $('surface').value = state.surface;
  $('correction').checked = state.correct;
  $('correction').disabled = state.surface !== 'sea';
}

const planeTop = 'M0 -17L3 -12 4 -5 16 6V10L4 6 3 12 8 15V17L0 15 -8 17V15L-3 12 -4 6 -16 10V6L-4 -5 -3 -12Z';
const planeSide = 'M-17 1L-14 -7 -12 -7 -8 -2H8Q17 -2 17 2 17 4 11 4H4L-1 8H-4L-3 4H-13Z';

function geometry(readings) {
  const x = 132;
  const y = 112;
  const speedLength = state.speed ? 34 + state.speed*.044 : 0;
  const xEnd = x + speedLength * Math.sin(state.drift*rad);
  const yEnd = y - speedLength * Math.cos(state.drift*rad);
  const groundY = 163;
  const aircraftY = 57;
  const footprintDelta = 103;
  const selected = readings.find(item=>item.id===activeBeam);
  const beams = readings.map((item,index) => {
    const angle = item.bearing*rad;
    const endX = x + 89*Math.sin(angle);
    const endY = y - 89*Math.cos(angle);
    const textX = endX + 9*Math.sign(endX-x);
    const textY = endY + (endY<y ? -10 : 16);
    const active = item.id === activeBeam ? ' is-selected' : '';
    return '<path class="beam'+active+'" data-color="'+item.id+'" d="M'+x+' '+y+'L'+endX+' '+endY+'"/>'
      + '<ellipse class="spot'+active+'" data-color="'+item.id+'" cx="'+endX+'" cy="'+endY+'" rx="8" ry="5"/>'
      + '<text class="beam-name" data-color="'+item.id+'" x="'+textX+'" y="'+textY+'" text-anchor="middle">'+(index+1)+'</text>';
  }).join('');
  const sideX=381;
  const sideEnd=sideX+(Math.abs(selected.bearing)<90 ? footprintDelta : -footprintDelta);
  $('geometry').innerHTML = '<title id="geometry-title">Вид сверху и профиль луча '+(readings.indexOf(selected)+1)+'</title>'
    + '<defs><marker id="track-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4 0 8Z" fill="#203d52"/></marker></defs>'
    + '<text class="view-label" x="12" y="21">Вид сверху</text><text class="view-label" x="276" y="21">Вид сбоку</text>'
    + '<path d="M255 10V208" stroke="#dbe3eb"/><path class="reference" d="M132 28V203"/>'
    + '<text x="132" y="219" text-anchor="middle">Продольная ось</text>'+beams
    + '<path class="plane" d="'+planeTop+'" transform="translate('+x+' '+y+')"/>'
    + (speedLength ? '<path class="track" d="M'+x+' '+y+'L'+xEnd+' '+yEnd+'" marker-end="url(#track-arrow)"/><text class="view-label" x="'+(xEnd+8)+'" y="'+(yEnd-4)+'">Wп</text>' : '')
    + '<path class="reference" d="M276 '+aircraftY+'H493"/><path d="M276 '+groundY+'H493" stroke="#647889"/>'
    + '<path class="beam is-selected" data-color="'+selected.id+'" d="M'+sideX+' '+aircraftY+'L'+sideEnd+' '+groundY+'"/>'
    + '<path class="plane" d="'+planeSide+'" transform="translate('+sideX+' '+aircraftY+')"/>'
    + '<ellipse class="spot is-selected" data-color="'+selected.id+'" cx="'+sideEnd+'" cy="'+groundY+'" rx="14" ry="5"/>'
    + '<text x="485" y="197" text-anchor="end">Поверхность</text>'
    + '<text class="beam-name" data-color="'+selected.id+'" x="383" y="112" text-anchor="middle">Луч '+(readings.indexOf(selected)+1)+'</text>';
}

function beamPicker(readings) {
  if ($('beams').children.length !== readings.length) {
    $('beams').innerHTML = readings.map((beam,i)=>
      '<button data-beam="'+beam.id+'" data-color="'+beam.id+'" aria-label="Луч '+(i+1)+' · '+beam.name+'">Луч '+(i+1)+'</button>'
    ).join('');
    $('plot-beam').replaceChildren(...readings.map((item,i)=>new Option('Луч '+(i+1),item.id)));
  }
  $('plot-beam').value = activeBeam;
  for (const button of query('[data-beam]')) button.setAttribute('aria-pressed',button.dataset.beam===activeBeam);
}

const bounds = {l:45,r:407,t:12,b:112};
const xTicksTime = [0,.15,.3,.45,.6];
const xTicksRF = [0,.10,.20,.30,.40];
const gauss = (x,center,width) => Math.exp(-.5*((x-center)/width)**2);
const wave = (f,t,phase=0) => Math.sin(2*Math.PI*f*t+phase);
const percent = n => signed(n)+'%';

function tracePath(fn,x,X,Y,count) {
  return Array.from({length:count+1},(_,i)=>{
    const t=x[0]+(x[1]-x[0])*i/count;
    return (i===0 ? 'M' : 'L')+X(t).toFixed(2)+' '+Y(fn(t)).toFixed(2);
  }).join('');
}

function graph({id,title,x,y,xt,yt,series=[],bars=[],points=[],cursor,legend=[],xLabel=number,yLabel=number},instance='detail') {
  const {l,r,t,b} = bounds;
  const key = instance+'-'+id;
  const X = p => l+(p-x[0])/(x[1]-x[0])*(r-l);
  const Y = p => b-(p-y[0])/(y[1]-y[0])*(b-t);
  const xAxis = xt.map(n=>'<path class="gridline" d="M'+X(n)+' '+t+'V'+b+'"/><text class="axis-label" x="'+X(n)+'" y="133" text-anchor="middle">'+xLabel(n)+'</text>').join('');
  const yAxis = yt.map(n=>'<path class="gridline '+(n===0?'zero':'')+'" d="M'+l+' '+Y(n)+'H'+r+'"/><text class="axis-label" x="39" y="'+(Y(n)+4)+'" text-anchor="end">'+yLabel(n)+'</text>').join('');
  const cursorPath = cursor === undefined ? '' : '<path class="axis-cursor" d="M'+X(cursor)+' '+t+'V'+b+'"/>';
  const curves = series.map(({color,fn,n=300})=>'<path class="trace '+(color==='ink'||color==='guide'?color:'')+'" data-color="'+color+'" d="'+tracePath(fn,x,X,Y,n)+'"/>').join('');
  const columns = bars.map(({at,value,color})=>{
    const yy = Y(value);
    const zero = Y(0);
    return '<rect class="bar" data-color="'+color+'" x="'+(X(at)-16)+'" y="'+Math.min(yy,zero)+'" width="32" height="'+Math.max(1,Math.abs(yy-zero))+'" rx="2"/>';
  }).join('');
  const dots = points.map(({at,value,color})=>'<circle class="dot" data-color="'+color+'" cx="'+X(at)+'" cy="'+Y(value)+'" r="3.3"/>').join('');
  const labels = legend.map(([color,label])=>'<span'+(color ? ' data-color="'+color+'"' : '')+'>'+label+'</span>').join('');
  return '<figure class="chart" data-plot="'+id+'"><figcaption id="title-'+key+'">'+title+'</figcaption>'
    + '<svg viewBox="0 0 435 140" role="img" aria-labelledby="title-'+key+'"><defs><clipPath id="clip-'+key+'"><rect x="'+(l-2)+'" y="'+(t-2)+'" width="'+(r-l+4)+'" height="'+(b-t+4)+'"/></clipPath></defs>'
    + xAxis+yAxis+'<g clip-path="url(#clip-'+key+')">'+cursorPath+columns+curves+dots+'</g></svg><div class="legend">'+labels+'</div></figure>';
}

function plotData(readings,selected) {
  const peak = Math.abs(selected.peak)/1000;
  const sent = {color:'b1',fn:t=>.84*wave(24,t-0.007)};
  const received = {color:'b2',fn:t=>.72*wave(24+selected.peak/6000,t),n:380};
  const rf = {
    tx: ['Выход ГВЧ · несущая f₀', [sent], [['b1','Частота постоянна']]],
    txa: ['Апрд · сигнал к земле', [sent], [['b1','Излучение на частоте f₀']]],
    rxa: ['Апрм · отражённый сигнал f₁', [received], [['b2','Fд = '+signed(selected.peak/1000)+' кГц']]]
  }[activeBlock] ?? ['ВЧ на входах смесителя',[sent,received],[['b1','Опора f₀'],['b2','Отражённый f₁']]];
  const moving = state.speed > 0;
  const scale = surfaceScale(state.surface);
  const channels = readings.map((r,i)=>[r.id,'Луч '+(i+1)]);
  const beamLegend = readings.map((r,i)=>[r.id,(i+1)+' · '+signed(r.peak/1000)+' кГц']);
  const timeAxes = {x:[0,.6],y:[-1.2,1.2],xt:xTicksTime,yt:[-1,0,1],xLabel:n=>number(n)+' мс'};
  const visibleAxis = {y:[-20,20],yt:[-20,-10,0,10,20],yLabel:n=>''+n};
  const angleCurves = readings.map(r=>({color:r.id,fn:a=>scale*doppler(state.speed,a,r.bearing)/1000,n:100}));
  const speedCurves = readings.map(r=>({color:r.id,fn:s=>scale*doppler(s,state.drift,r.bearing)/1000,n:100}));
  const channelPoints = (at)=>readings.map(r=>({at,value:r.peak/1000,color:r.id}));
  const localCenter = state.surface === 'land' ? -.4 : -1.7;
  const land = p => moving ? gauss(p,-.4,2.4) : 0;
  const sea = p => moving ? .87*gauss(p,-1.7,2.05) : 0;
  return [
    {id:'beams',title:'Доплеровский сдвиг по лучам, кГц',...visibleAxis,x:[-.55,readings.length-.45],xt:readings.map((_,i)=>i),xLabel:i=>'Луч '+(i+1),
      bars:readings.map((r,i)=>({at:i,value:r.peak/1000,color:r.id})),cursor:readings.indexOf(selected),legend:beamLegend},
    {id:'rf',title:rf[0],...timeAxes,x:[0,.4],xt:xTicksRF,
      series:rf[1],legend:[...rf[2],[null,rf[1][0]===sent && rf[1].length===1?'ВЧ показана условно':'ВЧ и сдвиг масштабированы']]},
    {id:'mix',title:'После смесителя · разностная частота',...timeAxes,
      series:[{color:'ink',fn:t=>moving ? .66*wave(peak,t)+.18*wave(peak*1.14,t,.7)+.12*wave(peak*.83,t,1.4) : 0}],
      legend:[[null,'Выбранный луч · |Fд| = '+number(peak)+' кГц']]},
    {id:'spectrum',title:'Спектр · суша и море',x:[-10,8],y:[0,1.08],xt:[-10,-5,0,5],yt:[0,.5,1],
      xLabel:percent,series:[{color:'b1',fn:land},{color:'b2',fn:sea},
      {color:'guide',fn:p=>moving ? gauss(p,localCenter,.85)*.94 : 0}],cursor:moving ? localCenter : undefined,
      legend:[['b1','Суша · −0,4%'],['b2','Море · −1,7%'],[null,'Пунктир · окно УПФ. По X — отклонение от расчётной |Fд|']]},
    {id:'filtered',title:'После УПФ · сигнал для частотомера',...timeAxes,
      series:[{color:'ink',fn:t=>moving ? .76*wave(peak,t) : 0}],
      legend:[[null,'Выбранный луч · '+number(peak)+' кГц']]},
    {id:'reflection',title:'Отражение при разных углах падения',x:[15,75],y:[0,1.08],xt:[15,30,45,60,75],yt:[0,.5,1],xLabel:n=>n+'°',
      series:[{color:'b1',fn:()=>.72,n:10},{color:'b2',fn:a=>.22+.72*Math.exp(-(a-15)/25),n:100}],cursor:tilt,
      legend:[['b1','Суша'],['b2','Море'],[null,'Коэффициент отражения показан качественно']]},
    {id:'drift',title:'Сдвиг от угла сноса, кГц',...visibleAxis,x:[-25,25],xt:[-25,-12.5,0,12.5,25],xLabel:n=>signed(n)+'°',
      series:angleCurves,points:channelPoints(state.drift),cursor:state.drift,legend:channels},
    {id:'speed',title:'Сдвиг от путевой скорости, кГц',...visibleAxis,x:[0,1000],xt:[0,250,500,750,1000],
      series:speedCurves,points:channelPoints(state.speed),cursor:state.speed,legend:[...channels,[null,'Скорость, км/ч']]}
  ];
}



const focusPlots = setupPlotFocus($('charts'));
function highlight() {
  const [related,note] = blockNotes[activeBlock] ?? [[], 'Выберите блок, чтобы увидеть его назначение и связанные графики.'];
  $('block-note').textContent = note;
  for (const node of query('[data-block]')) node.setAttribute('aria-pressed',node.dataset.block===activeBlock);
  for (const line of query('[data-for]')) line.classList.toggle('is-active',line.dataset.for.split(' ').includes(activeBlock));
  const row = $('charts');
  const current = [...row.children];
  for (const chart of current) chart.dataset.active = related.includes(chart.dataset.plot);
  const ordered = current.toSorted((a,b)=>Number(b.dataset.active==='true')-Number(a.dataset.active==='true') || Number(a.dataset.index)-Number(b.dataset.index));
  if (ordered.some((item,i)=>item!==current[i])) row.append(...ordered);
  paintPaths();
  focusPlots(activeBlock);
}

function updateMeter(result) {
  const visible = activeBlock==='output';
  $('diss-meter').hidden = !visible;
  $('signals').classList.toggle('meter-on',visible);
  if (!visible) return;
  const speed = String(Math.round(result.speed)).padStart(3,'0');
  for(let i=0;i<3;i++) $('speed-wheel-'+i).textContent = speed[i];
  const needle = $('drift-needle');
  needle.style.visibility = result.drift===null ? 'hidden' : 'visible';
  needle.style.transform = 'rotate('+4*(result.drift ?? 0)+'deg)';
  const label = number(result.speed)+' км/ч · '+(result.drift===null ? 'Снос не определён' : 'Снос '+signed(result.drift)+'°');
  $('meter-value').textContent = label;
  $('drift-dial').setAttribute('aria-label',label);
}

function render() {
  syncControls();
  const result = simulate(state);
  updateMeter(result);
  const selected = result.readings.find(r=>r.id===activeBeam) ?? result.readings[0];
  activeBeam = selected.id;
  geometry(result.readings);
  beamPicker(result.readings);
  const error = result.speed - state.speed;
  $('result').innerHTML = '<div>Скорость Wп<strong>'+number(result.speed)+' км/ч</strong></div><div>Снос α<strong>'
    +(result.drift===null?'—':signed(result.drift)+'°')+'</strong></div><div>Ошибка Wп<strong>'+signed(error)+' км/ч</strong></div>';
  const effect = state.speed === 0 ? 'Самолёт неподвижен. Доплеровские сдвиги равны нулю, угол сноса не определён.'
    : state.drift === 0 ? 'Задние лучи дают одинаковые сдвиги. Вычислитель показывает нулевой снос.'
    : 'В задних лучах разные |Fд|. Вычислитель определяет снос '+(state.drift>0?'вправо':'влево')+'.';
  const bias = state.surface === 'sea' && state.speed > 0
    ? (state.correct ? ' Поправка «Море» уменьшает занижение скорости.' : ' Над морем максимум смещён сильнее. Сравните показание с поправкой «Море».') : '';
  if ($('effect').textContent !== effect+bias) $('effect').textContent = effect+bias;
  $('scheme-mode').textContent = state.count === 3 ? 'Показан один из трёх одинаковых каналов ДИСС‑016. Лучи обрабатываются одновременно.'
    : 'В четырёхлучевом ДИСС‑Ш013 лучи переключаются последовательно. Здесь все четыре сдвига видны одновременно для сравнения.';
  $('fourth-wire').setAttribute('visibility',state.count===4?'visible':'hidden');
  const plots = plotData(result.readings,selected);
  $('key-chart').innerHTML = graph(plots[0],'overview');
  $('charts').innerHTML = plots.map(data=>graph(data)).join('');
  for (const [index,figure] of [...$('charts').children].entries()) figure.dataset.index = index;
  highlight();
}


for (const id of ['primary-controls','plot-controls']) {
  $(id).innerHTML = controls();
  $(id).addEventListener('input',event=>{
    if (!event.target.dataset.input) return;
    state[event.target.dataset.input] = Number(event.target.value);
    render();
  });
}
$('beams').addEventListener('click',event=>{
  const button = event.target.closest('[data-beam]');
  if (!button) return;
  activeBeam = button.dataset.beam;
  render();
});
$('plot-beam').addEventListener('change',event=>{activeBeam=event.target.value;render();});
$('beam-count').addEventListener('change',event=>{state.count=Number(event.target.value);render();});
$('surface').addEventListener('change',event=>{state.surface=event.target.value;render();});
$('correction').addEventListener('change',event=>{state.correct=event.target.checked;render();});
$('reset').addEventListener('click',()=>{state={...initial};activeBeam='b1';render();});
$('blocks').addEventListener('click',event=>{
  const block = event.target.closest('[data-block]');
  if (!block) return;
  activeBlock = activeBlock===block.dataset.block ? null : block.dataset.block;
  render();
  if (activeBlock==='output') $('diss-meter').scrollIntoView({block:'nearest'});
});
$('blocks').addEventListener('keydown',event=>{
  const block = event.target.closest('[data-block]');
  if (!block || (event.key!=='Enter' && event.key!==' ')) return;
  event.preventDefault();
  block.dispatchEvent(new Event('click',{bubbles:true}));
});
render();
