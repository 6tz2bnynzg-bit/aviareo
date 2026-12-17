import {signalPaths} from '../signal-paths.mjs';
import {initialHeight,maximumHeight,minimumHeight,observe} from './model.mjs';
import {modulationInput,charts,drawGraph,guideCharts,sweepReadings} from './plots.mjs?v=75';
import {blocks,schematic} from './schemes.mjs?v=75';
import {tourSnapshot,walkthroughs} from './tour.mjs';

const $ = id => document.getElementById(id);
const paintPaths = signalPaths($('scheme-svg'));
const query = selector => [...document.querySelectorAll(selector)];
const format = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const n = value => format.format(value);
let mode = 'direct';
let height = initialHeight;
const selected = {direct:'mod',tracking:'mod'};
let series = [];
let sweepRunning = false;
let sweepPosition = 0;
let lastFrame = 0;
let frameId = 0;
let guided = false;
let guideFlow = 'blocks';
let guideStep = 0;
let guideReference = null;

const sweepTools = '<button type="button" data-sweep-play aria-pressed="false">Пустить время</button>';

function updateSweepTools() {
  for (const button of query('[data-sweep-play]')) {
    button.textContent = sweepRunning ? 'Пауза' : 'Пустить время';
    button.setAttribute('aria-pressed',sweepRunning);
  }
}

function stopSweep() {
  if (sweepRunning) cancelAnimationFrame(frameId);
  sweepRunning=false;
  sweepPosition=0;
  lastFrame=0;
  updateSweepTools();
}

function paintSweep() {
  const view=series[0];
  if (!view?.sweep) return;
  const x=57+sweepPosition*390;
  const time=sweepPosition*view.window;
  const y=frequency=>112-(frequency-view.range[0])/(view.range[1]-view.range[0])*100;
  const tx=y(view.sweep.tx(time));
  const echo=y(view.sweep.echo(time));
  const readings=sweepReadings(view.sweep,time);
  for (const chart of query('[data-chart="sweeps"]')) {
    for (const [id,value] of Object.entries(readings)) {
      chart.querySelector('[data-measure="'+id+'"]').textContent=value;
    }
    const cursor=chart.querySelector('[data-sweep-time]');
    cursor.setAttribute('x1',x);
    cursor.setAttribute('x2',x);
    const txDot=chart.querySelector('[data-sweep-tx]');
    txDot.setAttribute('cx',x);
    txDot.setAttribute('cy',tx);
    const echoDot=chart.querySelector('[data-sweep-echo]');
    echoDot.setAttribute('cx',x);
    echoDot.setAttribute('cy',echo);
  }
}

function advanceSweep(now) {
  if (lastFrame) sweepPosition=(sweepPosition+Math.min(now-lastFrame,100)/6200)%1;
  lastFrame=now;
  paintSweep();
  frameId=requestAnimationFrame(advanceSweep);
}

function heightControl(id) {
  return '<label class="control" for="'+id+'-height"><span>Высота над поверхностью</span><output for="'+id+'-height"></output>'
    +'<input type="range" id="'+id+'-height" min="'+minimumHeight+'" max="'+maximumHeight+'" step="1" value="'+height+'">'
    +'<span class="scale"><span>'+minimumHeight+' м</span><span>'+maximumHeight+' м</span></span></label>';
}

function updateScene() {
  const y = 116-(height-minimumHeight)/(maximumHeight-minimumHeight)*91;
  $('plane').setAttribute('transform','translate(247 '+y+')');
  $('tx-ray').setAttribute('y1',y+13);
  $('echo-ray').setAttribute('y2',y+13);
  $('height-line').setAttribute('d','M329 '+(y+8)+'V145m-5 0h10M324 '+(y+8)+'h10');
  $('height-mark').setAttribute('y',(y+147)/2+4);
  $('height-mark').textContent = n(height)+' м';
}

function updateReadouts(model) {
  const rows = [['Задержка эха',n(model.delay*1e6)+' мкс'],['Разность Fр',n(model.beat/1000)+' кГц'],
    ['Период Tм',n(model.period*1000)+' мс'],['Индикатор',n(model.measuredHeight)+' м']];
  showReadouts('readouts',rows);
  $('effect').textContent = model.tracking
    ? 'Поднимите самолёт. Период развёртки увеличится, а после настройки Fр останется 30 кГц.'
    : 'Поднимите самолёт. Эхо придёт позже, а разность частот Fр вырастет при том же периоде развёртки.';
}

function showReadouts(id,rows) {
  $(id).innerHTML = rows.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
}

function drawSchematic() {
  const {diagram,source} = schematic(mode);
  $('scheme-svg').innerHTML = diagram;
  $('scheme-source').textContent = source;
  for (const button of query('[data-mode]')) button.setAttribute('aria-pressed',button.dataset.mode===mode);
}


// Piecewise scale traced from the UV-5M dial, clockwise from vertical.
function uvAngle(m) {
  return m <= 100 ? m * 1.5 : 150 + (Math.min(m,750)-100)*.24;
}

function renderUV5M(m, plot) {
  const box = $('block-output');
  if (!box.querySelector('#uv5m')) {
    let ticks = '';
    for (let h=0; h<=750; h+= h<20 ? 2 : h<40 ? 5 : h<100 ? 10 : 50) {
      const a = uvAngle(h);
      const labelled = h<=100 ? h%20===0 : h%200===100;
      const major = labelled || h>=100 && h%100===0;
      ticks += `<g transform="rotate(${a})">
        <path d="M0 -137v${major?26:15}" stroke="#f8f6e9" stroke-width="${major?3:1.6}"/>
        ${labelled? `<text transform="translate(0 -94) rotate(${-a})" y="7">${h}</text>`:''}</g>`;
    }
    const screws = [[-128,-126],[128,-126],[-90,156],[90,156]].map(([x,y])=>
      `<g transform="translate(${x} ${y})"><circle r="10" fill="url(#uvMetal)"/><circle r="7" fill="#141518"/><path d="M-5 3L5 -3" stroke="#626569" stroke-width="2"/></g>`).join('');
    box.innerHTML = `<svg id="uv5m" role="img" viewBox="-180 -175 360 355" style="display:block;width:100%;max-width:340px;height:auto;margin:auto">
      <defs>
        <linearGradient id="uvMetal" x2=".7" y2="1"><stop stop-color="#aaaeb2"/><stop offset=".23" stop-color="#484b50"/><stop offset=".58" stop-color="#111217"/><stop offset="1" stop-color="#77797b"/></linearGradient>
        <radialGradient id="uvDial"><stop stop-color="#303137"/><stop offset=".87" stop-color="#1b1c20"/><stop offset="1" stop-color="#090a0d"/></radialGradient>
        <radialGradient id="uvLight" cx=".35" cy=".32" r=".7"><stop stop-color="#fffad2"/><stop offset=".6" stop-color="#ffce39"/><stop offset="1" stop-color="#cc7100"/></radialGradient>
      </defs>
      <path d="M-96 -161H96Q116 -161 130 -142L164 -98Q169 -91 169 -74V141Q169 171 139 171H-139Q-169 171 -169 141V-74Q-169 -91 -164 -98L-130 -142Q-116 -161 -96 -161Z" fill="#34363b" stroke="#16171a" stroke-width="4"/>
      <circle r="166" fill="url(#uvMetal)" stroke="#25262a" stroke-width="3"/>
      <circle r="154" fill="#303136" stroke="#101115" stroke-width="4"/>
      <circle r="141" fill="url(#uvDial)" stroke="#58595a" stroke-width="2"/>
      <path d="M-116 -78A140 140 0 0 1 -11 -139L-8 -104A104 104 0 0 0 -86 -58Z" fill="#08090b"/>
      <g fill="#f8f6e9" text-anchor="middle" font-family="Arial,sans-serif" font-size="21">${ticks}
        <text y="67" font-size="16" letter-spacing="2">МЕТРЫ</text>
      </g>
      <path d="M36 -101L54 -93L68 -117" fill="none" stroke="#f8f6e9" stroke-width="3"/>
      <path d="M138 -13L121 0L138 13Z" stroke="#ffda75" stroke-width="3" fill="none"/>
      <rect x="-24" y="-75" width="48" height="24" rx="3" fill="#48494b" stroke="#111216" stroke-width="3"/>
      <g id="uvNeedle" style="transition:transform 100ms linear"><path d="M-6 10L-4 -99L0 -137L4 -99L6 10Z" fill="#fffdf0" stroke="#131416"/></g>
      <circle r="31" fill="#090a0c"/><circle r="27" fill="#141519"/>
      ${screws}
      <g transform="translate(-130 135)"><circle r="26" fill="url(#uvMetal)"/><circle r="19" fill="#191a1d" stroke="#55565a" stroke-width="4" stroke-dasharray="2 2"/><circle r="13" fill="#36373a"/></g>
      <g transform="translate(131 135)"><circle r="27" fill="url(#uvMetal)" stroke="#17181a" stroke-width="4" stroke-dasharray="3 2"/><circle id="uvLamp" r="19" stroke="#141414" stroke-width="3"/></g>
    </svg><details><summary>График показаний</summary><div></div></details>`;
  }
  $('uv5m').setAttribute('aria-label','УВ-5М, '+n(m)+' м, заданная высота 60 м');
  $('uvNeedle').style.transform = 'rotate('+uvAngle(m)+'deg)';
  $('uvLamp').setAttribute('fill',m<=60?'url(#uvLight)':'#756341');
  box.querySelector('details div').innerHTML = plot;
}

function showSelection() {
  const id = selected[mode];
  const entry = blocks[mode][id];
  const node = $('scheme-svg').querySelector('[data-block="'+id+'"]');
  $('block-title').textContent = node.dataset.title;
  if ($('block-description').textContent !== entry.note) $('block-description').textContent = entry.note;
  for (const item of query('#scheme-svg [data-block]')) {
    item.classList.remove('is-stage');
    item.setAttribute('aria-pressed',item.dataset.block===id);
  }
  for (const wire of query('#scheme-svg [data-for]')) wire.classList.toggle('is-active',wire.dataset.for.split(' ').includes(id));
  const more = $('more-signals');
  if (more.dataset.block !== mode+':'+id) {
    $('extra-plots').checked = false;
    more.dataset.block = mode+':'+id;
  }
  more.hidden = entry.input.length <= 1 && entry.output.length <= 1;
  paintPaths();
  $('block-sweep-tools').hidden = !entry.input.includes('sweeps');
  for (const side of ['input','output']) {
    $(side+'-plots').hidden = entry[side].length === 0;
    const markup = ($('extra-plots').checked ? entry[side] : entry[side].slice(0,1)).map(key=>{
      const plot = id==='rf' && key==='modulation'
        ? modulationInput(observe(height,mode))
        : series.find(item=>item.id===key);
      return drawGraph(plot,side);
    }).join('');
    if (id==='indicator' && side==='output') renderUV5M(observe(height,mode).measuredHeight,markup);
    else $('block-'+side).innerHTML = markup;
  }
  paintSweep();
}

function showGuide(model) {
  const steps = walkthroughs[guideFlow];
  const stage = steps[guideStep];
  const snapshot = tourSnapshot(model,stage.phase,guideReference);
  const isFeedback = stage.phase==='feedback';
  const showSweep = stage.charts.includes('sweeps');
  const last = guideStep===steps.length-1;
  const stepList = $('guide-steps');
  if (stepList.dataset.flow!==guideFlow) {
    stepList.dataset.flow=guideFlow;
    stepList.innerHTML = steps.map(({label},index)=>'<button type="button" data-guide-step="'+index+'"><span>'+String(index+1)+'</span>'+label+'</button>').join('');
  }
  for (const button of query('[data-guide-step]')) {
    if (Number(button.dataset.guideStep)===guideStep) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  }
  for (const button of query('[data-guide-flow]')) button.setAttribute('aria-pressed',button.dataset.guideFlow===guideFlow);
  $('guide-progress').textContent = (guideStep+1)+' из '+steps.length;
  $('guide-back').disabled = guideStep===0;
  $('guide-next').disabled = last && guideFlow==='blocks';
  $('guide-next').textContent = last && guideFlow==='startup' ? 'Снова поиск' : 'Далее';

  for (const node of query('#scheme-svg [data-block]')) {
    const active = stage.nodes.includes(node.dataset.block);
    node.classList.toggle('is-stage',active);
    node.setAttribute('aria-pressed',active);
  }
  for (const wire of query('#scheme-svg [data-for]')) wire.classList.toggle('is-active',stage.routes.includes(wire.dataset.for));
  $('scheme-svg').querySelector('[data-guide-flag]')?.classList.toggle('is-shown',Boolean(snapshot.warning));
  paintPaths();
  $('guide-title').textContent = stage.title;
  $('guide-status').textContent = snapshot.status;
  $('guide-status').dataset.warning = Boolean(snapshot.warning);
  $('guide-copy').innerHTML = stage.copy.map(paragraph=>'<p>'+paragraph+'</p>').join('');
  const beat = snapshot.beat===null ? '—' : n(snapshot.beat/1000)+' кГц';
  const indication = snapshot.valid ? n(model.measuredHeight)+' м' : '—';
  showReadouts('guide-readouts',[
    ['Задержка эха',n(model.delay*1e6)+' мкс'],
    ['Период Tм',n(snapshot.period*1000)+' мс'],
    ['Разность Fр',beat],
    ['Индикатор',indication]
  ]);
  $('guide-change-height').hidden = !isFeedback;
  const remark = $('guide-remark');
  remark.hidden = !isFeedback;
  if (isFeedback) {
    const before = 'При переходе с '+n(snapshot.previous)+' на '+n(height)+' м Fр сначала меняется до '+n(snapshot.initialBeat/1000)+' кГц.';
    remark.textContent = snapshot.reacquire ? before+' Сигнал выходит из полосы. На графиках показана подстройка после повторного захвата.' : before;
  }
  $('guide-sweep-tools').hidden = !showSweep;
  const plots = [...series,...guideCharts(model,snapshot)];
  $('guide-charts').innerHTML = stage.charts.map(id=>drawGraph(plots.find(item=>item.id===id),'guide')).join('');
  if (showSweep) paintSweep();
}

function showGuideLayout() {
  for (const id of ['rv-workspace','scheme-hint','signals-block','all-plots']) $(id).hidden = guided;
  for (const id of ['guide','guide-detail']) $(id).hidden = !guided;
  $('guide-toggle').setAttribute('aria-expanded',guided);
  $('guide-toggle').textContent = guided ? 'Закрыть разбор' : 'Разбор следящего РВ';
  $('scheme-svg').dataset.guided = guided;
  if (!guided) $('scheme-svg').querySelector('[data-guide-flag]')?.classList.remove('is-shown');
}

$('extra-plots').addEventListener('change',showSelection);
const comparisons = {direct:['sweeps','beat'], tracking:['sweeps','beat']};
const selectors = [$('first-plot'),$('second-plot')];
selectors.forEach((select,index)=>{
  select.addEventListener('change',()=>{
    const pair = comparisons[mode];
    if (select.value === pair[1-index]) pair.reverse();
    else pair[index] = select.value;
    showGallery();
  });
});

function showGallery() {
  if (!$('all-plots').open) return;
  const pair = comparisons[mode];
  selectors.forEach((select,index)=>{
    if (select.dataset.mode !== mode) {
      select.replaceChildren(...series.map(plot=>new Option(plot.title,plot.id)));
      select.dataset.mode = mode;
    }
    select.value = pair[index];
  });
  $('gallery').innerHTML = pair.map(id=>drawGraph(series.find(plot=>plot.id===id),'all')).join('');
  paintSweep();
}

function render() {
  const model = observe(height,mode);
  series = charts(model);
  for (const control of query('.control')) {
    const slider=control.querySelector('input');
    slider.value = height;
    slider.setAttribute('aria-valuetext',n(height)+' м');
    control.querySelector('output').textContent = n(height)+' м';
  }
  if (guided) {
    showGuide(model);
    return;
  }
  updateScene();
  updateReadouts(model);
  $('overview-chart').innerHTML = drawGraph(series[0],'overview');
  showSelection();
  showGallery();
}

for (const id of ['overview-sweep-tools','block-sweep-tools','guide-sweep-tools']) {
  $(id).innerHTML=sweepTools;
  $(id).addEventListener('click',event=>{
    if (event.target.closest('[data-sweep-play]')) {
      sweepRunning=!sweepRunning;
      lastFrame=0;
      if (sweepRunning) frameId=requestAnimationFrame(advanceSweep);
      else cancelAnimationFrame(frameId);
      updateSweepTools();
    }
  });
}

for (const id of ['primary','block','all','guide']) {
  $(id+'-control').innerHTML = heightControl(id);
  $(id+'-height').addEventListener('input',event=>{
    height=Number(event.target.value);
    render();
  });
}

$('guide-height').addEventListener('pointerdown',()=>{guideReference=height;});
$('guide-height').addEventListener('focus',()=>{guideReference=height;});
$('guide-change-height').addEventListener('click',()=>{
  guideReference=height;
  height+=height+20<=maximumHeight ? 20 : -20;
  render();
});

function setGuideStep(index) {
  if (index===guideStep) return;
  guideStep=index;
  guideReference=null;
  stopSweep();
  render();
}

$('guide-toggle').addEventListener('click',()=>{
  guided=!guided;
  if (guided && mode!=='tracking') {
    mode='tracking';
    drawSchematic();
  }
  stopSweep();
  showGuideLayout();
  render();
});

$('guide-back').addEventListener('click',()=>setGuideStep(guideStep-1));
$('guide-next').addEventListener('click',()=>{
  const next=guideStep+1;
  if (next<walkthroughs[guideFlow].length) setGuideStep(next);
  else if (guideFlow==='startup') setGuideStep(1);
});
for (const button of query('[data-guide-flow]')) button.addEventListener('click',()=>{
  if (guideFlow===button.dataset.guideFlow) return;
  guideFlow=button.dataset.guideFlow;
  guideStep=0;
  guideReference=null;
  stopSweep();
  render();
});
$('guide-steps').addEventListener('click',event=>{
  const button=event.target.closest('[data-guide-step]');
  if (button) setGuideStep(Number(button.dataset.guideStep));
});

function selectNode(event) {
  const node=event.target.closest('[data-block]');
  if (!node) return;
  if (event.type === 'keydown') {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
  }
  if (guided) {
    const steps=walkthroughs[guideFlow];
    if (!steps[guideStep].nodes.includes(node.dataset.block)) {
      const step=steps.findIndex(({nodes})=>nodes.includes(node.dataset.block));
      if (step>=0) setGuideStep(step);
    }
    return;
  }
  selected[mode]=node.dataset.block;
  showSelection();
}

for (const button of query('[data-mode]')) button.addEventListener('click',()=>{
  if (mode === button.dataset.mode) return;
  mode=button.dataset.mode;
  guided=false;
  stopSweep();
  drawSchematic();
  showGuideLayout();
  render();
});
$('scheme-svg').addEventListener('click',selectNode);
$('scheme-svg').addEventListener('keydown',selectNode);
document.querySelector('a[href="#all-plots"]').addEventListener('click',()=>{
  $('all-plots').open=true;
  showGallery();
});
$('all-plots').addEventListener('toggle',showGallery);
drawSchematic();
showGuideLayout();
render();
