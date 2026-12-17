const defs = '<defs><marker id="diagram-arrow" viewBox="0 0 10 8" refX="9" refY="4" markerWidth="8" markerHeight="8" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L10 4 0 8Z" fill="#222"/></marker></defs>';

const path = (d, arrow = false, route = '') => '<path '+(route?'data-for="'+route+'" ':'')+'class="diagram-wire'+(arrow ? ' diagram-arrow' : '')+'" d="'+d+'"/>';
const frame = (d, dash = 'dot') => '<path class="diagram-frame '+dash+'" d="'+d+'"/>';
const junction = (x,y,r=3) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#222"/>';
const text = (x,y,value,anchor='start') => '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+value+'</text>';

function target(id, label, content) {
  return '<g class="diagram-target" data-block="'+id+'" role="button" aria-label="'+label+'" tabindex="0" aria-pressed="false">'+content+'</g>';
}

function box(id,label,x,y,w,h,lines) {
  const shape = '<rect class="diagram-box" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
  const spacing = h >= 58 ? 19 : 16;
  const content = lines.map(([, ,value],i)=>text(x+w/2,y+h/2+5+(i-(lines.length-1)/2)*spacing,value,'middle')).join('');
  return target(id,label,shape+content);
}

function output(id,label,x,y,w,h,content) {
  return target(id,label,'<rect class="diagram-hit" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>'+content);
}

const course = () => [
  frame('M136 14H683V469H134V268H10V416H134M136 14V268'),
  frame('M185 44H626V191H486V241H184Z'),
  frame('M184 241V441H620V293H486V241'),
  text(191,61,'КОНТР.'), text(191,77,'КАНАЛ'),
  text(192,257,'ОСНОВ.'), text(192,274,'КАНАЛ'),
  text(14,284,'БНЧК'),
  path('M7.5 155V229H36',true,'_ receiver'), path('M2 145L7.5 156 13 145M7.5 145V159'),
  path('M72 164V212',true,'tune receiver'),
  path('M110 229H163V144H226',true,'receiver gain-check'),
  path('M163 229V342H226',true,'receiver gain'),
  path('M163 288H72V306',true,'receiver ident'),
  path('M72 357V379H111',true,'ident _'),
  path('M279 144H299V107H340',true,'gain-check tone90-check'),
  path('M299 144V188H340',true,'gain-check tone150-check'),
  path('M422 110H461V138H500',true,'tone90-check compare-check'),
  path('M422 188H457V159H500',true,'tone150-check compare-check'),
  path('M605 150H638V207H551V231',true,'compare-check monitor'),
  path('M279 342H299V305H340',true,'gain tone90'),
  path('M299 342V381H340',true,'gain tone150'),
  path('M422 307H454V337H499',true,'tone90 compare'),
  path('M422 384H455V355H499',true,'tone150 compare'),
  path('M605 348H684',true,'compare indicator'),
  path('M637 348V303H551V271',true,'compare monitor'),
  path('M605 250H686',true,'monitor ready'),
  junction(163,229), junction(299,144), junction(299,342), junction(637,348),
  box('tune','ПУ — пульт управления',34,124,76,40,[[72,149,'ПУ']]),
  box('receiver','БВЧК — приёмник курса',34,209,76,41,[[72,234,'БВЧК']]),
  box('ident','Телефонный канал',23,303,96,53,[[71,327,'ТЕЛЕФОН.'],[71,344,'КАНАЛ']]),
  text(75,374,'НА ТЛФ.'),
  box('gain-check','Усилитель контрольного канала',224,124,55,40,[[252,149,'У']]),
  box('tone90-check','Фильтр 90 Гц контрольного канала',338,85,84,44,[[380,111,'Ф 90 Гц']]),
  box('tone150-check','Фильтр 150 Гц контрольного канала',338,166,84,44,[[380,192,'Ф 150 Гц']]),
  box('compare-check','Выпрямитель контрольного канала',497,128,108,43,[[551,148,'ВЫПРЯМ.'],[551,164,'УСТР-ВО']]),
  box('gain','Усилитель основного канала',224,322,55,40,[[252,347,'У']]),
  box('tone90','Фильтр 90 Гц основного канала',338,287,84,45,[[380,313,'Ф 90 Гц']]),
  box('tone150','Фильтр 150 Гц основного канала',338,361,84,44,[[380,387,'Ф 150 Гц']]),
  box('compare','Выпрямитель основного канала',497,326,108,43,[[551,345,'ВЫПРЯМ.'],[551,361,'УСТР-ВО']]),
  box('monitor','Устройство самоконтроля',497,229,108,43,[[551,248,'УСТ-ВО'],[551,264,'САМОКОНТР.']]),
  output('ready','ГОТ. К — готовность курсового канала',628,226,56,22,text(635,243,'ГОТ. К')),
  output('indicator','Выход курсового отклонения',643,326,36,22,text(652,343,'±ε<tspan font-size="9" baseline-shift="sub">к</tspan>'))
].join('');

const descent = () => [
  frame('M220 14H884V461H220Z'),
  frame('M250 38H700V116H250Z','dash'),
  frame('M250 116V419H839V223H700V116','dash'),
  text(258,63,'Контрольный'),text(258,90,'канал'),
  text(261,158,'Основной'),text(261,185,'канал'),text(833,53,'БП'),
  path('M103 109V180',false,'tune receiver'),path('M165 210H190V77H248',true,'receiver monitor-input'),
  path('M190 210V297H281',true,'receiver gain'),junction(190,210,1.8),
  path('M400 291H433V207H478',true,'gain tone90'),path('M433 291V364H485',true,'gain tone150'),
  path('M636 207H654V270H703',true,'tone90 compare'),path('M641 363H657V305H703',true,'tone150 compare'),
  path('M700 62H795V105',true,'monitor-input monitor'),
  path('M824 283H853V210H1003',true,'compare indicator'),
  path('M853 210H796V166',true,'compare monitor'),
  path('M857 136H1002',true,'monitor ready'),
  box('tune','ПУ — пульт управления',42,49,121,59,[[102,79,'ПУ']]),
  box('receiver','БВЧГ — приёмник глиссады',44,180,121,60,[[95,222,'БВЧГ']]),
  output('monitor-input','Контрольный канал',252,40,446,74,''),
  target('gain','Усилитель основного канала','<rect class="diagram-box" x="279" y="261" width="121" height="60"/><path class="diagram-wire" d="M319 276V306L360 291Z"/>'),
  box('tone90','Фильтр 90 Гц',479,177,157,60,[[557,213,'Ф 90 Гц']]),
  box('tone150','Фильтр 150 Гц',485,333,156,60,[[563,371,'Ф 150 Гц']]),
  box('compare','Выпрямительное устройство',703,253,121,60,[[768,277,'Выпрям.'],[768,306,'устр-во']]),
  box('monitor','Устройство самоконтроля',736,106,121,60,[[796,131,'Устр-во'],[796,156,'самоконтр.']]),
  text(707,78,'±ε<tspan font-size="11" baseline-shift="sub">г. контр.</tspan>'),
  output('ready','Готовность глиссадного канала',897,102,90,31,text(902,127,'“Гот. Г”')),
  output('indicator','Выход глиссадного отклонения',915,212,80,30,text(922,228,'±ε<tspan font-size="11" baseline-shift="sub">г. осн.</tspan>'))
].join('');

function lamp(id,label,x,y,endX) {
  return target('light-'+id,label,
    '<circle class="diagram-box" cx="'+x+'" cy="'+y+'" r="24"/>'
    +path('M'+(x-17)+' '+(y-17)+'l34 34m-34 0l34 -34')
    +path('M'+(x+24)+' '+y+'H'+endX)
    +'<path d="M'+endX+' '+(y-13)+'v26" stroke="#171717" stroke-width="3"/>');
}

const marker = () => [
  frame('M355 6H589V407H355Z','dash'),
  path('M7 85L18 112 28 85M18 85V113M18 112V191H45',false,'_ receiver'),
  path('M180 189H243',true,'receiver filter-mm'),path('M199 189V65H243',true,'receiver filter-om'),
  path('M199 189V319H245',true,'receiver filter-im'),path('M199 319H154',true,'receiver headphones'),
  path('M337 45H407',false,'filter-om light-om'),path('M337 171H410',false,'filter-mm light-mm'),path('M338 298H410',false,'filter-im light-im'),
  path('M105 354V400H214M203 388L214 400 203 412',false,'headphones _'),
  junction(199,189,2.7),junction(199,319,2.7),
  box('receiver','Приёмник маркерного канала',45,144,135,95,[[112,199,'ПРИЕМНИК']]),
  box('filter-om','Фильтр 400 Гц',243,30,94,72,[[290,71,'Ф 400 Гц']]),
  box('filter-mm','Фильтр 1300 Гц',243,155,94,72,[[290,193,'Ф 1300 Гц']]),
  box('filter-im','Фильтр 3000 Гц',244,282,94,72,[[291,320,'Ф 3000 Гц']]),
  target('headphones','Усилитель и выход на телефоны','<rect class="diagram-box" x="57" y="282" width="97" height="72"/>'+path('M117 308L87 320 117 332Z')),
  text(225,406,'на ТЛФ'),
  lamp('om','Дальний маркер, синяя лампа',431,45,479),
  lamp('mm','Средний маркер, жёлтая лампа',434,171,480),
  lamp('im','Ближний маркер, белая лампа',434,301,485),
  text(506,26,'Outer'),text(493,48,'(дальний)'),text(502,72,'Синий'),
  text(363,116,'Middle (средний)'),text(401,140,'Желтый'),
  text(372,247,'Inner (ближний)'),text(411,270,'Белый'),
  '<text x="480" y="399" font-size="20">Кабина ВС</text>'
].join('');

const sources = {
  loc:[695,478,'Рисунок 3. Структурная схема канала курса бортовой аппаратуры',course],
  gs:[1018,466,'Рисунок 5. Структурная схема глиссадного канала',descent],
  mkr:[597,418,'Рисунок 7. Структурная схема маркерного канала',marker]
};

export function schematic(mode) {
  const [width,height,title,draw] = sources[mode];
  return '<svg class="diagram diagram-'+mode+'" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height
    +'" role="group" aria-labelledby="diagram-title"><title id="diagram-title">'+title+'</title>'+defs+draw()+'</svg>';
}
