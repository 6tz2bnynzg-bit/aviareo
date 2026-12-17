import {captureBeat,carrier,counterHz,maximumHeight,referenceBeat,searchMax,searchMin,span,transmitterCycle} from './model.mjs';

const format = digits => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits});
const number = format(2);
const mhz = format(3);
const colors = {tx:'Передача f₁',echo:'Эхо f₂',ink:'Сигнал',guide:'Опора'};
const ticks = (max,divisions=4) => Array.from({length:divisions+1},(_,i)=>max*i/divisions);
const line = (kind,fn,count=250) => ({kind,fn,count});
const legend = (kind,label=colors[kind]) => [kind,label];
const tone = (khz,ms) => Math.sin(2*Math.PI*khz*ms);
const volts = n => number.format(n)+' В';

function plot(id,title,window,range,{xt=ticks(window),yt=range[0]===0?[0,range[1]/2,range[1]]:[range[0],0,range[1]],curves,labels=[],xUnit='',yUnit='',point}={}) {
  return {id,title,window,range,xt,yt,curves,labels,xUnit,yUnit,point};
}

const sweepWindow = 20;
const delayMagnification = 500;
const maxVisibleRfDelay = .04;

// Integrate the normalized frequency law so the carrier phase stays continuous.
function illustrativeWave(time,tracking,amplitude) {
  const phase=time-Math.floor(time);
  const integratedSweep=tracking
    ? phase*(phase-1)
    : phase<.5 ? phase*(2*phase-1) : phase*(3-2*phase)-1;
  return amplitude*Math.sin(2*Math.PI*(12*time+8*integratedSweep));
}

export function modulationInput(model) {
  const tracking = model.tracking;
  const voltage = t => (transmitterCycle(t,tracking)+1)/2;
  return plot('modulation',tracking?'НЧ-сигнал от ЧМ · пила':'НЧ-сигнал от ГНЧ · треугольник',2,[0,1],{
    xUnit:' Tм',curves:[{kind:'tx',vertices:sweepVertices(2,1,0,tracking,voltage,[0,1])}],
    labels:[legend('tx','Период Tм = '+number.format(model.period*1000)+' мс')]
  });
}

function sweepVertices(window,period,shift,tracking,frequency,[bottom,top]) {
  const vertices = [[0,frequency(0)]];
  const edges = tracking
    ? [[0,top],[0,bottom]]
    : [[0,bottom],[.5,top]];
  for (let cycle=Math.floor(-shift/period);cycle*period+shift<window;cycle++) {
    for (const [phase,level] of edges) {
      const ms=(cycle+phase)*period+shift;
      if (ms>0 && ms<window) vertices.push([ms,level]);
    }
  }
  vertices.push([window,frequency(window)]);
  return vertices;
}

export function sweepGraph(model) {
  const delayUs=model.delay*1e6;
  const period=model.period*1000;
  const delayMs=model.delay*1000;
  const shift=delayMs*delayMagnification;
  // Start on a rising segment common to both traces, even at the largest illustrated delay.
  const origin=.42*period;
  const base=carrier/1e6;
  const yHalf=span/2e6;
  const range=[base-yHalf,base+yHalf];
  const frequency=(ms,offset=0)=>carrier/1e6+span/2e6*transmitterCycle((origin+ms-offset)/period,model.tracking);
  const tx=ms=>frequency(ms);
  const echo=ms=>frequency(ms,shift);
  const actualEcho=ms=>frequency(ms,delayMs);
  const pair=[
    {kind:'tx',vertices:sweepVertices(sweepWindow,period,-origin,model.tracking,tx,range)},
    {kind:'echo',vertices:sweepVertices(sweepWindow,period,shift-origin,model.tracking,echo,range)}
  ];
  return {
    ...plot('sweeps',model.tracking?'Переданная и отражённая пилы':'Переданная и отражённая треугольные развёртки',sweepWindow,range,{
      yt:[base-yHalf,base,base+yHalf],curves:pair,labels:[
        legend('tx','f₁ · передача'),legend('echo','f₂ · эхо'),
        legend('guide','Частота, МГц · период '+number.format(period)+' мс · задержка '+number.format(delayUs)+' мкс'),
        legend('guide','Горизонтальный сдвиг эха на рисунке увеличен в '+delayMagnification+' раз')
      ],xUnit:' мс'}),
    sweep:{tx,echo,actualEcho,period}
  };
}

export function charts(model) {
  const {height,tracking,delay,period,slope,beat,ticks:pulses} = model;
  const tau = delay*1e6;
  const tm = period*1e3;
  const b = beat/1000;
  const slopeMicro = slope/1e12;
  const fm = t => transmitterCycle(t/tm,tracking);
  const mod = t => (fm(t)+1)/2;
  const frequency = t => 50*fm(t);
  const linearRx = t => slopeMicro*(t-tau);
  const rampRange = [-.25,8];
  const rampTicks = [0,2,4,6,8];
  const dcRaw = 4*height/maximumHeight;
  const dcHeight = 10*height/maximumHeight;
  const uy = tm/2;
  const beatRange = [0,160];
  const beatTicks = [0,40,80,120,160];
  const beatTrace = (t,a) => a*tone(b,t);
  const impulse = t => ((t*b)%1)<.16 ? .86 : 0;
  const carrierLabels = [legend('tx','Отстройка от '+number.format(carrier/1e9)+' ГГц')];
  const illustrativeAxes = {xUnit:' Tм'};
  const illustrativeNote = legend('guide','Условная несущая. Перепад частоты усилен для наглядности.');
  // A fixed, height-proportional illustration avoids carrier-phase wraps on small slider moves.
  const echoShift = maxVisibleRfDelay*height/maximumHeight;
  const txWave = line('tx',t=>illustrativeWave(t,tracking,.88),900);
  const echoWave = line('echo',t=>illustrativeWave(t-echoShift,tracking,.52),900);
  const echoScale = legend('guide','Горизонтальный сдвиг СВЧ-эха показан условно.');
  const delayLabel = [legend('echo','Задержка эха τ = '+number.format(tau)+' мкс')];
  const bridgeLabel = [legend('ink','Разностная частота '+number.format(b)+' кГц')];
  const timeAxes = {xt:[0,.03,.06,.09,.12],yt:[-1,0,1],xUnit:' мс'};
  const periodicAxes = {xUnit:' мс'};
  const foundAt = (tm-searchMin)/(searchMax-searchMin);
  const searchPeriod = pct => searchMin+(searchMax-searchMin)*Math.min(pct/100,foundAt);
  const scanBeat = pct => Math.min(120,span*delay/searchPeriod(pct));
  const history = pct => Math.min(tm,searchPeriod(pct));
  const output = [
    sweepGraph(model),
    plot('modulation',tracking?'Управляющая пила':'Напряжение ГНЧ · треугольник',sweepWindow,[0,1],{
      ...periodicAxes,curves:[{kind:'tx',vertices:sweepVertices(sweepWindow,tm,0,tracking,mod,[0,1])}],labels:[legend('tx','Период Tм = '+number.format(tm)+' мс')]}),
    plot('carrier','Частота передатчика f₁',sweepWindow,[-50,50],{
      ...periodicAxes,curves:[{kind:'tx',vertices:sweepVertices(sweepWindow,tm,0,tracking,frequency,[-50,50])}],labels:carrierLabels,yUnit:' МГц'}),
    plot('txwave','Высокочастотный сигнал с частотной модуляцией',2,[-1,1],{
      ...illustrativeAxes,curves:[txWave],
      labels:[legend('tx','Чем выше частота, тем ближе гребни'),illustrativeNote]}),
    plot('incoming','Эхо от поверхности · задержанная частота',8,rampRange,{
      yt:rampTicks,curves:[line('echo',linearRx)],labels:delayLabel,xUnit:' мкс',yUnit:' МГц'}),
    plot('echo','СВЧ-эхо на выходе антенны',2,[-1,1],{
      ...illustrativeAxes,curves:[echoWave],labels:[...delayLabel,echoScale,illustrativeNote]}),
    plot('rfpair','СВЧ-волны передатчика и эха',2,[-1,1],{
      ...illustrativeAxes,curves:[txWave,echoWave],
      labels:[legend('tx','Опорная СВЧ-волна'),legend('echo','СВЧ-эхо'),...delayLabel,echoScale,illustrativeNote]}),
    plot('phase-rate','Как нарастает разность фаз входных сигналов',50,[0,8],{
      xt:[0,10,20,30,40,50],yt:[0,2,4,6,8],curves:[line('ink',us=>beat*us*1e-6,32)],xUnit:' мкс',
      labels:[legend('ink','Прирост разности фаз φ₁ − φ₂ от начала окна, в оборотах'),
        legend('guide','Один оборот за '+number.format(1e6/beat)+' мкс')]}),
    plot('beat','Разностная частота Fр на линейном участке',.12,beatRange,{
      xt:timeAxes.xt,yt:beatTicks,curves:[line('ink',()=>b,8)],labels:bridgeLabel,xUnit:' мс',yUnit:' кГц'}),
    plot('beatwave','Сигнал после смесителя',.12,[-1,1],{
      ...timeAxes,curves:[line('ink',t=>beatTrace(t,.27),500)],labels:bridgeLabel}),
    plot('strong','Сигнал после УРЧ',.12,[-1,1],{
      ...timeAxes,curves:[line('ink',t=>beatTrace(t,.83),500)],labels:bridgeLabel})
  ];
  if (!tracking) {
    const turnWindow=14;
    const beatAtTurn = t => {
      const t0 = (t-5)*1e-6;
      return Math.abs(Math.abs(t0)-Math.abs(t0-delay))*slope/1000;
    };
    return output.concat([
      plot('turn','Fр вблизи вершины треугольной развёртки',turnWindow,beatRange,{
        yt:beatTicks,curves:[line('ink',beatAtTurn,420)],labels:[legend('guide','Передача меняет наклон на 5 мкс, эхо — через τ')],xUnit:' мкс',yUnit:' кГц'}),
      plot('power','Питание ГНЧ · условный уровень',.12,[0,1],{
        curves:[line('guide',()=>.72,8)],labels:[legend('guide','Нормированный постоянный уровень')],xUnit:' мс'}),
      plot('pulses','Импульсы после амплитудного ограничителя',.12,[0,1],{
        xt:timeAxes.xt,curves:[line('ink',impulse,700)],labels:bridgeLabel,xUnit:' мс'}),
      plot('rawdc','Постоянное напряжение счётчика',.12,[0,5],{
        curves:[line('ink',()=>dcRaw,8)],labels:[legend('ink','U = '+volts(dcRaw)+' · учебная шкала')],xUnit:' мс',yUnit:' В'}),
      plot('heightdc','Напряжение на входе индикатора',.12,[0,10],{
        curves:[line('ink',()=>dcHeight,8)],labels:[legend('ink','U(H) = '+volts(dcHeight)+' · учебная шкала')],xUnit:' мс',yUnit:' В'}),
      plot('direct_height','Показание индикатора от Fр',150,[0,maximumHeight],{
        xt:[0,37.5,75,112.5,150],curves:[line('ink',khz=>5*khz,12)],point:[b,height],
        labels:[legend('ink','На шкале '+number.format(height)+' м')],xUnit:' кГц',yUnit:' м'})
    ]);
  }
  return output.concat([
    plot('search','Поиск · изменение Fр при росте периода',100,[0,60],{
      curves:[line('ink',scanBeat,500),line('guide',()=>35,8),line('guide',()=>25,8)],point:[foundAt*100,30],
      labels:[legend('ink','После захвата Fр стремится к 30 кГц'),legend('guide','Вход в полосу при Tм ≈ '+number.format(model.captureMs)+' мс')],xUnit:'%',yUnit:' кГц'}),
    plot('capture_signal','На входе УПЗ · признак сигнала от УРЧ',100,[0,1.1],{
      curves:[line('ink',pct=>searchPeriod(pct)>=model.captureMs ? 1 : 0,500)],
      labels:[legend('ink','1 — разностная частота вошла в рабочую полосу')],xUnit:'%'}),
    plot('seekvolt','Управление в поиске и после захвата',100,[0,10],{
      curves:[line('tx',pct=>history(pct)/2,400)],labels:[legend('tx','Рост периода показан в масштабе управляющего напряжения')],xUnit:'%',yUnit:' В'}),
    plot('detector','Характеристика частотного детектора',40,[-1,1],{
      xt:[0,10,20,25,30,35,40],curves:[line('ink',f=>Math.abs(f-30)<=7 ? Math.sin((f-30)*Math.PI/14)*.9 : NaN,400)],point:[30,0],
      labels:[legend('ink','Нуль при Fр = '+number.format(referenceBeat/1000)+' кГц')],xUnit:' кГц',yUnit:' усл.'}),
    plot('feedback','Напряжение ошибки Uд после настройки',.12,[-1,1],{
      curves:[line('ink',()=>0,8)],labels:[legend('ink','Fр = 30 кГц, ошибка в учебной модели нулевая')],xUnit:' мс',yUnit:' усл.'}),
    plot('control','Управляющее напряжение Uу в установившемся режиме',.12,[0,10],{
      curves:[line('ink',()=>uy,8)],labels:[legend('ink','Uу = '+volts(uy)+' · учебная шкала')],xUnit:' мс',yUnit:' В'}),
    plot('gate','Импульсы опорной частоты · начало отсчёта',.05,[0,1],{
      curves:[line('ink',t=>(t*counterHz/1000)%1<.35?.85:0,700)],labels:[legend('ink','200 кГц; счёт продолжается весь период Tм')],xUnit:' мс'}),
    plot('count','Счёт импульсов за период Tм',sweepWindow,[0,4000],{
      yt:[0,1000,2000,3000,4000],curves:[line('ink',t=>Math.min(pulses,Math.floor(t*counterHz/1000+1e-9)),420)],point:[tm,pulses],
      labels:[legend('ink',number.format(pulses)+' имп. за '+number.format(tm)+' мс')],xUnit:' мс'}),
    plot('tracking_height','Показание индикатора от периода Tм',18,[0,810],{
      xt:[0,4.5,9,13.5,18],curves:[line('ink',t=>45*t,20)],point:[tm,model.measuredHeight],
      labels:[legend('ink','На шкале '+number.format(model.measuredHeight)+' м')],xUnit:' мс',yUnit:' м'})
  ]);
}

export function guideCharts(model,snapshot) {
  const {capture,scale,periodAt} = snapshot;
  const reference = referenceBeat/1000;
  const lowerBand = 2*reference-captureBeat;
  const captureMs = capture*1000;
  const searchEnd = 35+40*captureMs/searchMax;
  const lossAt = 42;
  const timeAxes = {xt:[0,25,50,75,100],xUnit:'%'};
  const timeNote = legend('guide','По горизонтали — условное время');
  const searchPeriod = pct => searchMin+(captureMs-searchMin)*Math.min(pct/searchEnd,1);
  const searchFrequency = pct => Math.min(120,scale/searchPeriod(pct));
  const tunedFrequency = pct => scale/periodAt(pct)/1000;
  const lossTrace = {kind:'ink',vertices:[[0,1],[lossAt,1],[lossAt,0],[100,0]]};
  const rescanTrace = {kind:'tx',vertices:[[0,model.period*1000],[lossAt,model.period*1000],[lossAt,searchMin],[100,searchMax]]};
  return [
    plot('guide-no-signal','Выход УРЧ при включении',100,[0,1.1],{
      ...timeAxes,yt:[0,1],curves:[line('ink',()=>0,8)],labels:[legend('ink','0 — полезного сигнала нет'),timeNote]}),
    plot('guide-search','Как Fр входит в полосу УРЧ',100,[0,60],{
      ...timeAxes,yt:[0,15,30,45,60],yUnit:' кГц',
      curves:[line('ink',searchFrequency,400),line('guide',()=>lowerBand,8),line('guide',()=>captureBeat,8)],
      point:[searchEnd,scale/capture/1000],
      labels:[legend('ink','Захват при Tм ≈ '+number.format(captureMs)+' мс'),
        legend('guide','Полоса учебной модели: '+lowerBand+'–'+captureBeat+' кГц'),timeNote]}),
    plot('guide-hold','Uп растёт и фиксируется при захвате',100,[0,10],{
      ...timeAxes,yUnit:' В',curves:[line('tx',pct=>searchPeriod(pct)/2,200)],point:[searchEnd,captureMs/2],
      labels:[legend('tx','Uп · учебная шкала напряжения'),timeNote]}),
    plot('guide-period-search','Период Tм во время поиска',100,[0,searchMax],{
      ...timeAxes,yUnit:' мс',curves:[line('tx',searchPeriod,200)],point:[searchEnd,captureMs],
      labels:[legend('tx','Поиск завершён при захвате'),timeNote]}),
    plot('guide-tune-f','Fр возвращается на 30 кГц',100,[20,40],{
      ...timeAxes,yt:[20,25,30,35,40],yUnit:' кГц',
      curves:[line('ink',tunedFrequency),line('guide',()=>reference,8)],point:[100,reference],
      labels:[legend('ink','Fр · выход смесителя'),legend('guide','f₀ = '+reference+' кГц'),timeNote]}),
    plot('guide-tune-error','Ошибка Uд уменьшается до нуля',100,[-1,1],{
      ...timeAxes,yUnit:' усл.',curves:[line('ink',pct=>Math.sin((tunedFrequency(pct)-reference)*Math.PI/14)*.9)],point:[100,0],
      labels:[legend('ink','Uд · выход ЧД'),timeNote]}),
    plot('guide-tune-period','Как меняется период Tм',100,[0,searchMax],{
      ...timeAxes,yUnit:' мс',curves:[line('tx',pct=>periodAt(pct)*1000)],point:[100,model.period*1000],
      labels:[legend('tx','Tм = '+number.format(periodAt(0)*1000)+' → '+number.format(model.period*1000)+' мс'),timeNote]}),
    plot('guide-loss','Полезный сигнал на выходе УРЧ',100,[0,1.1],{
      ...timeAxes,yt:[0,1],curves:[lossTrace],labels:[legend('ink','1 — сигнал есть, 0 — сигнал потерян'),timeNote]}),
    plot('guide-rescan','Tм после потери эха',100,[0,searchMax],{
      ...timeAxes,yUnit:' мс',curves:[rescanTrace],labels:[legend('tx','УПЗ начинает новый поиск с минимального периода'),timeNote]})
  ];
}

function sampled(trace,window,X,Y) {
  if (trace.vertices) {
    return trace.vertices.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join('');
  }
  let segment = false;
  return Array.from({length:trace.count+1},(_,i)=>{
    const t=window*i/trace.count;
    const point=trace.fn(t);
    if (!Number.isFinite(point)) {segment=false;return '';}
    const join=segment?'L':'M';
    segment=true;
    return join+X(t).toFixed(2)+' '+Y(point).toFixed(2);
  }).join('');
}

export function sweepReadings(sweep,time) {
  const tx=sweep.tx(time);
  const echo=sweep.actualEcho(time);
  return {
    time:number.format(time)+' мс',
    tx:mhz.format(tx)+' МГц',
    echo:mhz.format(echo)+' МГц',
    difference:number.format(Math.abs(tx-echo)*1000)+' кГц'
  };
}

function sweepReadoutMarkup(sweep) {
  const readings=sweepReadings(sweep,0);
  const fields=[['tx','Передача f₁'],['echo','Эхо f₂'],['difference','Разность |f₁ − f₂|']];
  return '<div class="sweep-measure"><div class="sweep-measure-head">Замер с реальной задержкой <span data-measure="time">'+readings.time+'</span></div>'
    +'<dl>'+fields.map(([id,label])=>'<div class="'+id+'"><dt>'+label+'</dt><dd data-measure="'+id+'">'+readings[id]+'</dd></div>').join('')+'</dl></div>';
}

export function drawGraph(data,instance) {
  const key=instance+'-'+data.id;
  const labelKey='plot-'+key;
  const clipKey='clip-'+key;
  const X=n=>57+n/data.window*390;
  const Y=n=>112-(n-data.range[0])/(data.range[1]-data.range[0])*100;
  const axis=(value,unit)=>number.format(Math.abs(value)<1e-9?0:value)+unit;
  const xAxis=data.xt.map(n=>'<path class="grid" d="M'+X(n)+' 12V112"/><text x="'+X(n)+'" y="130" text-anchor="middle">'+axis(n,data.xUnit)+'</text>').join('');
  const yAxis=data.yt.map(n=>'<path class="grid'+(n===0?' zero':'')+'" d="M57 '+Y(n)+'H447"/><text x="50" y="'+(Y(n)+4)+'" text-anchor="end">'+axis(n,data.yUnit)+'</text>').join('');
  const curves=data.curves.map(trace=>'<path class="trace '+trace.kind+'" d="'+sampled(trace,data.window,X,Y)+'"/>').join('');
  const marker=data.point ? '<circle cx="'+X(data.point[0])+'" cy="'+Y(data.point[1])+'" r="3.6" fill="#496f94"/>' : '';
  const cursor=data.sweep ? '<g class="sweep-marker" aria-hidden="true"><line data-sweep-time x1="57" x2="57" y1="12" y2="112"/><circle data-sweep-tx r="3.7"/><circle data-sweep-echo r="3.7"/></g>' : '';
  const measure=data.sweep ? sweepReadoutMarkup(data.sweep) : '';
  return '<figure class="chart" data-chart="'+data.id+'"><figcaption id="'+labelKey+'">'+data.title+'</figcaption>'+measure+'<svg viewBox="0 0 472 140" role="img" aria-labelledby="'+labelKey+'">'
    +'<defs><clipPath id="'+clipKey+'"><rect x="55" y="10" width="394" height="104"/></clipPath></defs>'
    +xAxis+yAxis+'<g clip-path="url(#'+clipKey+')">'+curves+marker+cursor+'</g></svg>'
    +'<div class="legend">'+data.labels.map(([kind,value])=>'<span class="'+kind+'">'+value+'</span>').join('')+'</div></figure>';
}
