import {captureBeat,maximumHeight,minimumHeight,observe,referenceBeat,searchMin,span} from './model.mjs';

export const walkthroughs = {
  blocks:[
    {
      label:'Передача',title:'Формирование зондирующего сигнала',phase:'send',
      nodes:['mod','rf','tx','mix'],routes:['mod rf','rf tx','rf mix','tx ground'],
      copy:[
        'ЧМ формирует несимметричную пилу. Длительность её прямого хода задаёт период Tм.',
        'ГВЧ перестраивает частоту СВЧ-сигнала f₁ по этому закону. Передающая антенна излучает f₁ вниз, а его ослабленная копия идёт напрямую в смеситель.'
      ],
      charts:['modulation','txwave']
    },
    {
      label:'Приём',title:'Приём эха и выделение Fр',phase:'receive',
      nodes:['tx','rx','mix','amp'],routes:['tx ground','ground rx','rf mix','rx mix','mix amp'],
      copy:[
        'Отражение от земли приходит с задержкой Δt = 2H/c. Это сигнал f₂.',
        'Смеситель сравнивает f₁ и f₂. На линейном участке пилы Fр = |f₁ − f₂| пропорциональна задержке при заданном наклоне.',
        'УРЧ выделяет и усиливает сигнал в узкой полосе вокруг 30 кГц. Частота остаётся прежней, амплитуда растёт.'
      ],
      charts:['sweeps','rfpair','beatwave','strong']
    },
    {
      label:'Детектор',title:'Контроль разностной частоты',phase:'detector',
      nodes:['mix','amp','detector','sum'],routes:['mix amp','amp detector','detector sum'],
      copy:[
        'ЧД сравнивает Fр с частотой настройки f₀. В РВ-5М f₀ = 30 кГц.',
        'Выходное напряжение Uд показывает знак и величину отклонения. При Fр = f₀ сигнал ошибки равен нулю.'
      ],
      charts:['strong','detector']
    },
    {
      label:'Захват',title:'Поиск и захват сигнала',phase:'capture',
      nodes:['amp','seek','sum','mod'],routes:['amp seek','seek sum','sum mod'],
      copy:[
        'УПЗ следит за выходом УРЧ. Пока полезного сигнала нет, Uп растёт и прямой ход пилы удлиняется.',
        'Когда Fр входит в полосу УРЧ и ЧД, УПЗ фиксирует напряжение Uп. Дальше работает контур подстройки.'
      ],
      charts:['guide-search','guide-hold']
    },
    {
      label:'Обратная связь',title:'Как контур возвращает Fр к 30 кГц',phase:'feedback',
      nodes:['mod','rf','mix','amp','detector','seek','sum'],
      routes:['sum mod','mod rf','rf mix','mix amp','amp detector','detector sum','seek sum'],
      copy:[
        'СУ складывает Uд и Uп. Полученное Uу меняет период Tм, а с ним наклон пилы и разностную частоту.',
        'После изменения высоты сначала меняется Fр, затем обратная связь подстраивает Tм. При Fр = 30 кГц остаточная ошибка исчезает.'
      ],
      charts:['guide-tune-f','guide-tune-error','guide-tune-period']
    },
    {
      label:'Индикация',title:'Измерение периода и индикация',phase:'read',
      nodes:['mod','period','indicator'],routes:['mod period','period indicator'],
      copy:[
        'В режиме слежения период пропорционален высоте: Tм = K₁·H.',
        'ПМ считает опорные импульсы за один Tм. По этому числу индикатор показывает высоту в метрах.'
      ],
      charts:['gate','count','tracking_height']
    }
  ],
  startup:[
    {
      label:'Питание',title:'После включения',phase:'power',
      nodes:['mod','rf','amp','seek'],routes:['mod rf','amp seek'],
      copy:['Передатчик начинает работу. На выходе УРЧ полезного сигнала ещё нет, и показание высоты пока недостоверно.'],
      charts:['guide-no-signal']
    },
    {
      label:'Поиск',title:'УПЗ меняет период развёртки',phase:'search',
      nodes:['seek','sum','mod','rf','mix','amp'],routes:['amp seek','seek sum','sum mod','mod rf','rf mix','mix amp'],
      copy:['УПЗ наращивает Uп. Период Tм растёт от минимума к максимуму, пока Fр не войдёт в узкую полосу приёмного тракта. По мере роста периода Fр уменьшается.'],
      charts:['guide-search','guide-period-search']
    },
    {
      label:'Захват',title:'Сигнал вошёл в полосу',phase:'capture',
      nodes:['rx','mix','amp','seek'],routes:['rx mix','mix amp','amp seek'],
      copy:['На выходе УРЧ появляется сигнал. УПЗ фиксирует базовое напряжение Uп. Захват показан на верхней границе полосы, около 35 кГц.'],
      charts:['guide-search','guide-hold']
    },
    {
      label:'Слежение',title:'ЧД и СУ устраняют остаточную ошибку',phase:'lock',
      nodes:['mod','rf','mix','amp','detector','seek','sum'],
      routes:['sum mod','mod rf','rf mix','mix amp','amp detector','detector sum','seek sum'],
      copy:['Обратная связь изменяет Tм от значения захвата до того, при котором Fр равна 30 кГц. В установившемся состоянии Uд = 0 в принятой учебной модели.'],
      charts:['guide-tune-f','guide-tune-error','guide-tune-period']
    },
    {
      label:'Высота',title:'ПМ и индикатор выдают высоту',phase:'read',
      nodes:['mod','period','indicator'],routes:['mod period','period indicator'],
      copy:['ПМ измеряет Tм по числу счётных импульсов. Индикатор переводит результат в метры.'],
      charts:['gate','count','tracking_height']
    },
    {
      label:'Потеря эха',title:'Потеря сигнала и возврат к поиску',phase:'lost',
      nodes:['rx','amp','seek','sum','mod','indicator'],routes:['amp seek','seek sum','sum mod'],
      copy:['Полезный сигнал на выходе УРЧ исчезает. На указателе появляется красный бленкер, показание высоты теряет достоверность. УПЗ возвращается к поиску.'],
      charts:['guide-loss','guide-rescan']
    }
  ]
};

const highBand = captureBeat*1000;
const lowBand = 2*referenceBeat-highBand;
const startPeriod = searchMin/1000;

export function tourSnapshot(model,phase,referenceHeight) {
  const scale = span*model.delay;
  const capture = model.captureMs/1000;
  let previous = referenceHeight ?? model.height/1.125;
  if (previous === model.height) previous = model.height/1.125;
  if (previous < minimumHeight) previous = Math.min(maximumHeight,model.height*1.12);
  const oldPeriod = observe(previous,'tracking').period;
  const before = scale/oldPeriod;
  const searchPeriod = startPeriod+.7*(capture-startPeriod);
  const reacquire = before<lowBand-1e-6 || before>highBand+1e-6;
  const tuneFrom = phase==='feedback' && !reacquire ? oldPeriod : capture;
  const periodAt = pct => tuneFrom+(model.period-tuneFrom)*(1-(1-pct/100)**3);
  const stages = {
    send:{status:'Передача',period:model.period,beat:null},
    receive:{status:'Эхо принято',period:model.period,beat:referenceBeat},
    detector:{status:'Частота настроена',period:model.period,beat:referenceBeat},
    power:{status:'Нет сигнала УРЧ',period:startPeriod,beat:null},
    search:{status:'Поиск · сигнал ещё вне полосы',period:searchPeriod,beat:scale/searchPeriod},
    capture:{status:'Захват',period:capture,beat:scale/capture},
    lock:{status:'Слежение',period:model.period,beat:referenceBeat},
    feedback:{status:reacquire?'Поиск и подстройка':'Подстройка',period:model.period,beat:referenceBeat},
    read:{status:'Высота достоверна',period:model.period,beat:referenceBeat,valid:true},
    lost:{status:'Потеря сигнала · бленкер',period:startPeriod,beat:null,warning:true}
  };
  return {...stages[phase],scale,capture,periodAt,previous,initialBeat:before,reacquire};
}
