import {signalPaths} from '../signal-paths.mjs';
import {setupPlotFocus} from '../plot-focus.mjs';
import {approachViews} from './views.mjs';
import {schematic} from './schematics.mjs?v=84';

const $ = id => document.getElementById(id);
const paintPaths = signalPaths($('blocks'));
const query = selector => [...document.querySelectorAll(selector)];
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const ru = (n, digits = 1) => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: digits}).format(n);
const signed = (n, digits = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + ru(Math.abs(n), digits);
const tone = (hz, ms) => Math.sin(2 * Math.PI * hz * ms / 1000);

const modes = {
  loc: {short:'КРМ · LOC', page:5, max:4, base:.2, fullAngle:2.5, fullDDM:.155, sign:-1},
  gs: {short:'ГРМ · GS', page:7, max:1, base:.4, fullAngle:.7, fullDDM:.175, sign:1},
  mkr: {short:'МРМ · MKR', page:9}
};
const markers = [
  {id:'om', name:'Дальний маркер', km:7.2, width:.35, frequency:400, code:'Тире · 2 в секунду', gate:t => t % .5 < .3},
  {id:'mm', name:'Средний маркер', km:1.05, width:.16, frequency:1300, code:'Точка и тире · 2 пары в секунду', gate:t => t % .5 < .08 || (t % .5 >= .16 && t % .5 < .39)},
  {id:'im', name:'Ближний маркер', km:.15, width:.07, frequency:3000, code:'Точки · 6 в секунду', gate:t => t % (1/6) < .07}
];
// The plot slider copies this scale when the marker channel is selected.
const distanceInput = $('range');
const marks = document.createElement('span');
marks.className = 'beacon-ticks';
marks.setAttribute('aria-hidden','true');
for (const {id,name,km} of markers) {
  const tick = document.createElement('span');
  tick.dataset.beacon = id;
  tick.textContent = name[0];
  tick.title = name+' · '+ru(km,2)+' км';
  tick.style.left = (km-distanceInput.min)/(distanceInput.max-distanceInput.min)*100+'%';
  marks.append(tick);
}
distanceInput.nextElementSibling.prepend(marks);
const navDetails = {
  tune:[[],'На пульте выбирают частоту КРМ. Бортовая аппаратура настраивает ГРМ на сопряжённую частоту.'],
  receiver:[['rf','audio'],'Детектор снимает огибающую несущей. После удаления постоянной составляющей остаётся смесь 90 и 150 Гц.'],
  ident:[[],'Телефонный канал выделяет позывной курсового маяка. Учебный пример IPL передаётся азбукой Морзе тоном 1020 Гц.'],
  gain:[['audio'],'Усилитель основного канала передаёт смесь 90 и 150 Гц на два фильтра.'],
  'gain-check':[['audio'],'Усилитель контрольного канала передаёт ту же смесь 90 и 150 Гц в параллельный тракт.'],
  tone90:[['audio','tones'],'Фильтр выделяет тон 90 Гц. Он сильнее слева от линии курса и выше глиссады.'],
  tone150:[['audio','tones'],'Фильтр выделяет тон 150 Гц. Он сильнее справа от линии курса и ниже глиссады.'],
  compare:[['tones','ddm'],'Выпрямители выделяют уровни тонов. Разность глубин модуляции меняет знак при пересечении траектории.'],
  'monitor-input':[['ddm'],'Контрольный канал независимо измеряет отклонение и передаёт его в устройство самоконтроля.'],
  monitor:[['ddm'],'Самоконтроль сравнивает отклонения основного и контрольного каналов. При расхождении сигнал готовности снимается.'],
  ready:[[],'Этот выход показывает готовность канала. График отклонения формируется в основном канале отдельно.'],
  indicator:[['ddm'],'Выход основного канала управляет планкой. При равных глубинах модуляции планка стоит в центре.']
};
const markerDetails = {
  receiver:[['marker-rf','marker-audio'],'Приёмник выделяет прерывистый звуковой тон из амплитудно-модулированной несущей.'],
  headphones:[['marker-audio','marker-code'],'Звуковой тракт передаёт тон и ритм маркера на телефоны.']
};
for (const marker of markers) {
  markerDetails['filter-'+marker.id] = [['marker-audio','marker-filters'],'Фильтр '+marker.frequency+' Гц открывает тракт индикации: '+marker.name.toLowerCase()+'.'];
  markerDetails['light-'+marker.id] = [['marker-filters','marker-code'],marker.name+' · '+marker.frequency+' Гц. '+marker.code+'.'];
}
let mode = 'loc';
let selected = null;
const selectedByChannel = new Map();
let chartState = '';

function depths(kind, angle) {
  const {base, sign, fullDDM, fullAngle} = modes[kind];
  const ddm = clamp(sign * fullDDM * angle / fullAngle, -2*base, 2*base);
  return {m90:base + ddm/2, m150:base - ddm/2, ddm};
}

function drawBlocks() {
  $('scheme-title').textContent = 'Структурная схема';
  $('blocks').innerHTML = schematic(mode);
  $('scheme-source').href = 'lecture.pdf#page=' + modes[mode].page;
  highlight();
}



const focusPlots = setupPlotFocus($('charts'));
function highlight() {
  const block = mode === 'mkr' ? markerDetails[selected] : navDetails[selected] ?? navDetails[selected?.replace(/-check$/, '')];
  const [related,note] = block ?? [[], 'Выберите блок, чтобы увидеть его назначение и связанные графики.'];
  $('block-note').textContent = note;
  $('nav-tuner').hidden = selected !== 'tune';
  const ident = selected==='ident' && mode==='loc';
  $('ident-panel').hidden = !ident;
  if (!ident) stopIdent();
  document.querySelector('.signals').hidden = selected === 'tune' || ident;
  for (const element of query('[data-block]')) element.setAttribute('aria-pressed', element.dataset.block === selected);
  const charts = $('charts');
  const current = [...charts.children];
  const ordered = current.toSorted((a,b) => Number(related.includes(b.dataset.plot)) - Number(related.includes(a.dataset.plot))
    || Number(a.dataset.index) - Number(b.dataset.index));
  for (const element of current) element.dataset.active = related.includes(element.dataset.plot);
  if (ordered.some((element,i) => element !== current[i])) charts.append(...ordered);
  paintPaths();
  focusPlots(mode + ':' + selected);
}

function showCharts(graphs,key) {
  $('key-chart').innerHTML = chart({...key, instance:'overview'});
  $('charts').innerHTML = graphs.join('');
  for (const [index,element] of [...$('charts').children].entries()) element.dataset.index = index;
}

function markerAt(km) {
  return markers.find(marker => Math.abs(km - marker.km) <= marker.width);
}

function activeSlider() {
  return $(mode === 'mkr' ? 'range' : mode);
}

function configurePlotSlider() {
  const source = activeSlider();
  const mirror = $('plot-slider');
  const label = source.labels[0];
  mirror.min = source.min;
  mirror.max = source.max;
  mirror.step = source.step;
  $('plot-slider-label').dataset.axis = mode;
  $('plot-slider-name').textContent = label.firstElementChild.textContent;
  $('plot-slider-scale').replaceChildren(...Array.from(label.querySelector('.extents').children, tick => tick.cloneNode(true)));
}

function updateReadouts(loc, gs, km, marker) {
  $('loc-out').textContent = signed(loc,2) + '°';
  $('gs-out').textContent = signed(gs,2) + '°';
  $('range-out').textContent = ru(km,2) + ' км';
  for (const tick of query('[data-beacon]')) {
    tick.classList.toggle('receiving',tick.dataset.beacon === marker?.id);
  }
  const source = activeSlider();
  $('plot-slider').value = source.value;
  $('plot-slider-out').textContent = $(source.id+'-out').textContent;
  for (const control of query('#approach [data-axis]')) control.dataset.active = control.dataset.axis === mode;
  $('needle-loc').setAttribute('transform','translate(' + clamp(-loc / modes.loc.fullAngle,-1,1)*42 + ' 0)');
  $('needle-gs').setAttribute('transform','translate(0 ' + clamp(gs / modes.gs.fullAngle,-1,1)*42 + ')');
  $('loc-command').textContent = loc === 0 ? 'Курс по оси' : loc > 0 ? 'Курс левее' : 'Курс правее';
  $('gs-command').textContent = gs === 0 ? 'На глиссаде' : gs > 0 ? 'Глиссада ниже' : 'Глиссада выше';
  $('indicator-description').textContent = $('loc-command').textContent + '. ' + $('gs-command').textContent + '.';
  $('lamp').dataset.state = marker?.id ?? 'off';
  $('marker-name').textContent = marker?.name ?? 'Между маркерами';
  $('marker-code').textContent = marker ? marker.frequency + ' Гц · ' + marker.code : 'Сигнала нет';
  for (const button of query('[data-marker]')) button.setAttribute('aria-pressed', marker?.km === Number(button.dataset.marker));
}

const plotBox = {left:42, right:384, top:15, bottom:109};
const traces = {blue:'trace-blue', rust:'trace-rust', ink:'trace-ink', guide:'trace-guide'};
const legendTones = '<div class="legend"><span class="tone90">90 Гц</span><span class="tone150">150 Гц</span></div>';

function linePath(fn, start, end, X, Y, count) {
  return Array.from({length:count+1}, (_,i) => {
    const x = start + (end-start) * i/count;
    return (i ? 'L' : 'M') + X(x).toFixed(2) + ' ' + Y(fn(x)).toFixed(2);
  }).join('');
}

function chart({id,title,x,y,xt,yt,series,cursor,dots=[],legend='',labels={},instance='detail'}) {
  const key = instance+'-'+id;
  const {left,right,top,bottom} = plotBox;
  const X = n => left + (n-x[0])/(x[1]-x[0])*(right-left);
  const Y = n => bottom - (n-y[0])/(y[1]-y[0])*(bottom-top);
  const xticks = xt.map(n => '<path class="gridline" d="M'+X(n)+' '+top+'V'+bottom+'"/>'
    + '<text class="axis-label" x="'+X(n)+'" y="130" text-anchor="middle">'+(labels.x?.(n) ?? ru(n,2))+'</text>').join('');
  const yticks = yt.map(n => '<path class="gridline '+(n === 0 ? 'zero' : '')+'" d="M'+left+' '+Y(n)+'H'+right+'"/>'
    + '<text class="axis-label" x="35" y="'+(Y(n)+4)+'" text-anchor="end">'+(labels.y?.(n) ?? ru(n,2))+'</text>').join('');
  const cursorMark = cursor === undefined ? '' : '<path class="cursor" d="M'+X(cursor)+' '+top+'V'+bottom+'"/>';
  const curves = series.map(([color,fn,n=300]) => '<path class="trace '+traces[color]+'" d="'+linePath(fn,x[0],x[1],X,Y,n)+'"/>').join('');
  const points = dots.map(([px,py,color]) => '<circle class="dot-'+color+'" cx="'+X(px)+'" cy="'+Y(py)+'" r="3.5"/>').join('');
  return '<figure class="chart" data-plot="'+id+'"><figcaption id="caption-'+key+'">'+title+'</figcaption>'
    + '<svg viewBox="0 0 405 137" role="img" aria-labelledby="caption-'+key+'"><defs><clipPath id="clip-'+key+'"><rect x="'+(left-2)+'" y="'+(top-2)+'" width="'+(right-left+4)+'" height="'+(bottom-top+4)+'"/></clipPath></defs>'
    + xticks + yticks + '<g clip-path="url(#clip-'+key+')">' + cursorMark + curves + points + '</g></svg>' + legend + '</figure>';
}

function timeChart(id,title,series,y,legend='') {
  return chart({id,title,series,y,x:[0,34],xt:[0,10,20,30],yt:[y[0],0,y[1]],labels:{x:n=>n+' мс'},legend});
}

function navigationPlots(angle) {
  const config = modes[mode];
  const {m90,m150,ddm} = depths(mode,angle);
  const signal90 = t => m90*tone(90,t);
  const signal150 = t => m150*tone(150,t);
  const audio = t => signal90(t)+signal150(t);
  const envelope = t => 1+audio(t);
  const limits = [-config.max,config.max];
  const ticks = [-config.max,-config.max/2,0,config.max/2,config.max];
  const scaleDDM = .26;
  const labelsAngle = {x:n=>signed(n,2)+'°'};
  const sides = mode === 'loc' ? ['левее оси','правее оси'] : ['ниже глиссады','выше глиссады'];
  const side = 'самолёт '+sides[angle > 0 ? 1 : 0]+' на '+ru(Math.abs(angle),2)+'°';

  $('readings').innerHTML = '<span class="tone90">90 Гц · '+ru(m90*100,2)+' %</span><span class="tone150">150 Гц · '+ru(m150*100,2)
    +' %</span><span title="Разность глубин модуляции m₉₀ − m₁₅₀">РГМ '+signed(ddm*100,2)+' п. п.</span>';
  const move = mode === 'loc' ? (angle < 0 ? 'вправо' : 'влево') : (angle < 0 ? 'вверх' : 'вниз');
  const causal = angle === 0 ? (mode === 'loc' ? 'Самолёт на оси ВПП' : 'Самолёт на глиссаде')+'. Сигналы равны, планка по центру.'
    : (ddm > 0 ? '90 Гц сильнее 150 Гц' : '150 Гц сильнее 90 Гц')+' → '+side+' → планка указывает '+move+'.';
  setEffect(causal);
  const field = {id:'field',title:'Глубины модуляции по углу',x:limits,y:[0,mode==='loc'?.4:.6],xt:ticks,yt:mode==='loc'?[0,.2,.4]:[0,.2,.4,.6],
    labels:{...labelsAngle,y:n=>ru(n*100)+'%'}, cursor:angle,series:[['blue',a=>depths(mode,a).m90],['rust',a=>depths(mode,a).m150]],
    dots:[[angle,m90,'blue'],[angle,m150,'rust']],legend:legendTones};
  showCharts([
    chart(field),
    timeChart('rf','ВЧ на входе и огибающая',[['ink',t=>envelope(t)*tone(560,t)],['guide',envelope],['guide',t=>-envelope(t)]],[-2,2]),
    timeChart('audio','После детектора · смесь 90 + 150 Гц',[['ink',audio]],[-.85,.85]),
    timeChart('tones','Выходы фильтров',[['blue',signal90],['rust',signal150]],[-.55,.55],legendTones),
    chart({id:'ddm',title:'РГМ = m₉₀ − m₁₅₀',x:limits,y:[-scaleDDM,scaleDDM],xt:ticks,yt:[-.2,0,.2],
      labels:{...labelsAngle,y:n=>signed(n*100)},cursor:angle,series:[['ink',a=>depths(mode,a).ddm]],dots:[[angle,ddm,'ink']],
      legend:'<div class="legend">Разность в процентных пунктах. Планка насыщается у края шкалы.</div>'})
  ],field);
  $('model-note').textContent = 'Учебная модель вблизи траектории. Амплитуды нормированы, ВЧ условно замедлена. '
    + (mode==='gs' ? 'Угол глиссады в примере 2°40′.' : 'При взгляде по направлению посадки 90 Гц преобладает слева, 150 Гц справа.');
}

function markerPlots(km, marker) {
  const gate = t => marker && marker.gate(t) ? 1 : 0;
  const toneHz = marker?.frequency ?? 400;
  const audio = ms => marker ? .95*tone(toneHz,ms) : 0;
  const envelope = ms => marker ? 1+audio(ms) : 0;
  const code = {id:'marker-code',title:'Огибающая кода · точки и тире',series:[['ink',gate,700]],
    x:[0,1.5],y:[0,1.2],xt:[0,.5,1,1.5],yt:[0,1],labels:{x:n=>ru(n)+' с'}};
  const light = {om:'синяя',mm:'жёлтая',im:'белая'}[marker?.id];
  $('readings').innerHTML = marker ? '<span>Тон '+marker.frequency+' Гц</span>' : '';
  setEffect(marker ? 'Самолёт в луче, горит '+light+' лампа. На графике виден ритм сигнала.' : 'Самолёт вне лучей. Лампа погашена, огибающая равна нулю.');
  showCharts([
    chart({id:'zones',title:'Зоны действия вдоль оси ВПП',x:[0,9],y:[0,1.2],xt:[0,1,3,5,7,9],yt:[0,1],
      labels:{x:n=>n+' км'}, series:markers.map(m=>['ink',a=>Math.max(0,1-Math.abs(a-m.km)/m.width),900]),
      cursor:km,dots:[[km,marker ? Math.max(0,1-Math.abs(km-marker.km)/marker.width) : 0,'ink']],
      legend:'<div class="legend">Пример размещения. От порога: ближний, средний, дальний.</div>'}),
    chart({id:'marker-rf',title:'ВЧ внутри импульса и огибающая',x:[0,8],y:[-2,2],xt:[0,2,4,6,8],yt:[-2,0,2],labels:{x:n=>n+' мс'},
      series:[['ink',t=>envelope(t)*tone(toneHz*6,t),540],['guide',envelope],['guide',t=>-envelope(t)]]}),
    chart({id:'marker-audio',title:'Выделенный тон внутри импульса',x:[0,8],y:[-1,1],xt:[0,2,4,6,8],yt:[-1,0,1],labels:{x:n=>n+' мс'},series:[['ink',audio,520]]}),
    chart({id:'marker-filters',title:'Уровни на выходах маркерных фильтров',x:[0,2],y:[0,1.2],xt:[0,1,2],yt:[0,1],
      labels:{x:n=>[400,1300,3000][n]+' Гц'},series:[],dots:markers.map((m,i)=>[i,m===marker?1:0,'ink'])}),
    chart(code)
  ],code);
  $('model-note').textContent = 'Учебная модель трёхмаркерной конфигурации. Удаления и зоны показаны схематически. Амплитуды нормированы, ВЧ условна.';
}

const updateViews = approachViews((id,value)=>{
  $(id).value = value;
  render();
});

function describeViews(loc,gs,km,marker) {
  const isMarker = mode === 'mkr';
  $('top-caption').textContent = isMarker ? 'Вид сверху · зоны пролёта' : 'Вид сверху · КРМ';
  $('side-caption').textContent = isMarker ? 'Вид сбоку · лучи маркеров' : 'Вид сбоку · ГРМ';
  $('view-loc').dataset.active = mode === 'loc';
  $('view-gs').dataset.active = mode === 'gs';
  $('views-source').href = isMarker ? 'lecture.pdf#page=9' : 'ils-reference.pdf#page=2';
  $('top-position').textContent = isMarker ? 'До порога '+ru(km,2)+' км · по оси ВПП'
    : loc === 0 ? 'На оси ВПП · 90 и 150 Гц равны' : (loc < 0 ? 'Слева' : 'Справа')+' от оси на '+ru(Math.abs(loc),2)+'°';
  $('side-position').textContent = isMarker ? marker?.name ?? 'Между лучами' 
    : gs === 0 ? 'На глиссаде · 90 и 150 Гц равны' : (gs > 0 ? 'Выше' : 'Ниже')+' глиссады на '+ru(Math.abs(gs),2)+'°';
  $('views-note').textContent = isMarker
    ? 'Перетаскивайте самолёт вдоль оси ВПП. Лучи и высота показаны схематически.'
    : 'Перетаскивайте самолёт поперёк оси или глиссады. Лепестки показаны схематически, вертикальный масштаб увеличен.';
}

function setEffect(message) {
  if ($('effect').textContent !== message) $('effect').textContent = message;
}


function render() {
  const loc = Number($('loc').value);
  const gs = Number($('gs').value);
  const km = Number($('range').value);
  const marker = markerAt(km);
  updateReadouts(loc,gs,km,marker);
  updateViews(mode,loc,gs,km,marker,markers);
  describeViews(loc,gs,km,marker);
  const next = mode + '/' + activeSlider().value;
  if (chartState !== next) {
    chartState = next;
    if (mode === 'mkr') markerPlots(km,marker);
    else navigationPlots(mode === 'loc' ? loc : gs);
    highlight();
  }
}


function activate(channel) {
  if (channel !== mode) {
    selectedByChannel.set(mode, selected);
    mode = channel;
    selected = selectedByChannel.get(channel) ?? null;
  }
  const isMarker = channel === 'mkr';
  $('center').textContent = channel === "gs" ? "На глиссаду" : "На ось ВПП";
  $('approach').hidden = isMarker;
  $('marker-control').hidden = !isMarker;
  $('approach-indicator').hidden = isMarker;
  $('marker-indicator').hidden = !isMarker;
  for (const control of query('#approach [data-axis]')) control.hidden = control.dataset.axis !== channel;

  const topIsPrimary = channel === 'loc';
  const [primary,secondary] = topIsPrimary ? [$('view-loc'),$('view-gs')] : [$('view-gs'),$('view-loc')];
  $('active-view').append(primary);
  $('secondary-view').append(secondary);
  $('other-view-title').textContent = topIsPrimary ? 'Также вид сбоку' : 'Также вид сверху';

  for (const button of query('[data-channel]')) button.setAttribute('aria-pressed',button.dataset.channel===channel);
  configurePlotSlider();
  drawBlocks();
  render();
}

for (const button of query('[data-channel]')) button.addEventListener('click',()=>activate(button.dataset.channel));
function selectBlock(event) {
  const button = event.target.closest('[data-block]');
  if (!button) return;
  if (event.type === 'keydown') {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
  }
  selected = selected === button.dataset.block ? null : button.dataset.block;
  highlight();
  if (selected === "tune") $("nav-tuner").scrollIntoView({block:"nearest"});
}
$('blocks').addEventListener('click',selectBlock);
$('blocks').addEventListener('keydown',selectBlock);

const dialog = $('scheme-dialog');
let zoom = 100;

function changeZoom(scale) {
  zoom = clamp(scale,100,250);
  $('blocks').style.setProperty('--diagram-scale',zoom+'%');
  $('zoom-reset').textContent = zoom+'%';
  $('zoom-out').disabled = zoom === 100;
  $('zoom-in').disabled = zoom === 250;
}

function openScheme(scale = 100) {
  $('expanded-title').textContent = 'Структурная схема · ' + modes[mode].short.split(' · ')[0];
  $('dialog-scheme').append($('scheme-content'));
  changeZoom(scale);
  dialog.showModal();
  $('blocks').scrollLeft = 0;
  $('blocks').scrollTop = 0;
}

$('expand-scheme').addEventListener('click',()=>openScheme());
$('zoom-in').addEventListener('click',()=>changeZoom(zoom+25));
$('zoom-out').addEventListener('click',()=>changeZoom(zoom-25));
$('zoom-reset').addEventListener('click',()=>changeZoom(100));
dialog.addEventListener('close',()=>{
  $('scheme-slot').append($('scheme-content'));
  $('expand-scheme').focus({preventScroll:true});
});

for (const id of ['loc','gs','range']) $(id).addEventListener('input',render);
$('plot-slider').addEventListener('input',event=>{
  activeSlider().value = event.target.value;
  render();
});
$('center').addEventListener('click',()=>{
  $(mode).value = 0;
  render();
});
for (const button of query('[data-marker]')) button.addEventListener('click',()=>{
  $('range').value = button.dataset.marker;
  render();
});
const identUnit = .12;
const pulses = [];
let ticks = 0;
const pos = n => 64 + n*22;
let graphic = '<path d="M56 59H730 M56 108H730" stroke="#dbe3eb"/><g fill="#526477" font-size="13"><text x="6" y="64">Тон</text><text x="6" y="112">Пауза</text></g>';
for(const [letter,code] of [['I','..'],['P','.--.'],['L','.-..']]){
  const start = ticks;
  for(const symbol of code){
    const len = symbol==='.' ? 1 : 3;
    pulses.push([ticks,ticks+len]);
    ticks += len+1;
  }
  ticks--;
  const mid = pos((start+ticks)/2);
  graphic += '<text x="'+mid+'" y="19" text-anchor="middle" fill="#303d4d" font-size="18" font-weight="650">'+letter+'</text>';
  ticks += 3;
}
ticks -= 3;
let identPath = 'M56 108';
for(const [a,b] of pulses){
  graphic += '<rect x="'+pos(a)+'" y="59" width="'+(b-a)*22+'" height="49" fill="#e7eff6"/>'+
    '<text x="'+pos((a+b)/2)+'" y="47" text-anchor="middle" font-size="22" font-weight="bold" fill="#496f94">'+(b-a===1?'·':'−')+'</text>';
  identPath += 'H'+pos(a)+'V59H'+pos(b)+'V108';
}
for(const n of [0,5,10,15,20,25,ticks]){
  const x = pos(n);
  graphic += '<path d="M'+x+' 54V114" stroke="#b8c6d3" stroke-dasharray="3 4"/><text x="'+x+'" y="134" font-size="13" text-anchor="middle" fill="#526477">'+(n*identUnit).toFixed(1).replace('.',',')+' с</text>';
}
$('ident-chart').innerHTML = graphic+'<path d="'+identPath+'h8" stroke="#496f94" stroke-width="2.4" fill="none"/><path id="ident-playhead" d="M0 26V114" stroke="#a56536" stroke-width="2.5" visibility="hidden"/>';
const playhead = $('ident-playhead');
let identFrame;
function resetCursor(){
  cancelAnimationFrame(identFrame);
  playhead.setAttribute('visibility','hidden');
}
let identContext, identTone;
let identRequest = 0;
const playIdent = $('ident-play');
function stopIdent(){
  if (!identTone && !playIdent.disabled) return;
  identRequest++;
  resetCursor();
  if (identTone) {
    identTone.onended = null;
    identTone.stop();
    identTone.disconnect();
    identTone = null;
  }
  playIdent.disabled = false;
  playIdent.textContent = '▶ Слушать «IPL»';
}
playIdent.onclick = async () => {
  if (identTone) return stopIdent();
  const request = ++identRequest;
  playIdent.disabled = true;
  $('ident-status').textContent = '';
  try {
    const ac = identContext ??= new AudioContext();
    await ac.resume();
    if (request !== identRequest) return;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.frequency.value = 1020;
    osc.connect(gain).connect(ac.destination);
    gain.gain.value = 0;
    const start = ac.currentTime + .03;
    for(const [a,b] of pulses){
      const at = start + a*identUnit, end = start + b*identUnit;
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(.08,at+.005);
      gain.gain.setValueAtTime(.08,end-.005);
      gain.gain.linearRampToValueAtTime(0,end);
    }
    osc.start(start);
    osc.stop(start + ticks*identUnit + .01);
    identTone = osc;
    function follow(){
      const n = Math.min(ticks,Math.max(0,(ac.currentTime-start)/identUnit));
      playhead.setAttribute('transform','translate('+pos(n)+' 0)');
      identFrame = requestAnimationFrame(follow);
    }
    follow();
    playhead.setAttribute('visibility','visible');
    osc.onended = () => {
      resetCursor();
      osc.disconnect();
      identTone = null;
      playIdent.textContent = '▶ Слушать «IPL»';
    };
    playIdent.disabled = false;
    playIdent.textContent = '■ Остановить';
  } catch {
    if (request !== identRequest) return;
    stopIdent();
    $('ident-status').textContent = 'Не удалось включить звук. Проверьте разрешения браузера.';
  }
};
window.addEventListener('pagehide',stopIdent);
activate('loc');

// FAA AIM, Frequency Pairs Allocated for ILS. Values in hundredths of MHz.
const glide = [33470,33455,33410,33395,32990,32975,33050,33035,32930,32915,
 33140,33125,33200,33185,33260,33245,33320,33305,33380,33365,
 33440,33425,33500,33485,32960,32945,33020,33005,33080,33065,
 33170,33155,33230,33215,33290,33275,33350,33335,33110,33095];
const locMHz = i => (108 + Math.floor(i/10) + [10,15,30,35,50,55,70,75,90,95][i%10]/100).toFixed(2);
let act = 4, stby = 22;
function displayNav(){
  $('nav-stby').value=locMHz(stby);
  $('nav-act').value=locMHz(act);
  $('nav-pair').textContent='КРМ '+locMHz(act)+' МГц  ·  ГРМ '+(glide[act]/100).toFixed(2)+' МГц';
}
$('nav-swap').onclick=()=>{[act,stby]=[stby,act];displayNav()};
const stepButtons=query('.nav-steps button');
['nav-mhz','nav-khz'].forEach((id,i)=>{
  const knob=$(id);
  let angle=0, origin=null;
  function turn(delta){
    const digit=i ? stby%10 : Math.floor(stby/10);
    const modulo=i ? 10 : 4;
    stby+=(((digit+delta)%modulo+modulo)%modulo-digit)*(i ? 1 : 10);
    angle+=delta*24;
    knob.style.transform='rotate('+angle+'deg)';
    displayNav();
  }
  stepButtons[i*2].onclick=()=>turn(-1);
  stepButtons[i*2+1].onclick=()=>turn(1);
  knob.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();turn(['ArrowUp','ArrowRight'].includes(e.key)?1:-1);
  };
  knob.addEventListener('wheel',e=>{
    if(e.ctrlKey||!e.deltaY)return;
    e.preventDefault();turn(-Math.sign(e.deltaY));
  },{passive:false});
  knob.onpointerdown=e=>{
    if(e.button!==0)return;
    origin=e.clientY;knob.setPointerCapture(e.pointerId);
  };
  knob.onpointermove=e=>{
    if(origin===null)return;
    const steps=Math.trunc((origin-e.clientY)/12);
    if(steps){turn(steps);origin-=steps*12}
  };
  knob.onlostpointercapture=()=>{origin=null};
  knob.onclick=e=>{if(e.detail===0)turn(1)};
});
displayNav();
