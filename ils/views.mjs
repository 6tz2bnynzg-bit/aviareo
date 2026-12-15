const threshold = 421;
const originX = 262;
const runwayY = 108;
const groundY = 163;
const lateralScale = 14;
const verticalScale = 40;
const kmScale = 40;
const profile = x => groundY - (threshold - x) * .265;
const distanceX = km => threshold - km * kmScale;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const planeTop = 'M20 0L10 3L0 3L-9 13H-13L-8 3H-15L-19 7H-22L-19 0L-22 -7H-19L-15 -3H-8L-13 -13H-9L0 -3H10Z';
const planeSide = 'M23 1C19 -3 13 -4 5 -4H-11L-18 -9H-22L-19 2L-10 5H-4L-8 9H-2L7 5H15C20 5 23 3 23 1Z';

function plane(type) {
  return '<line class="view-projection" data-projection="true"/>'
    + '<g class="view-plane" data-aircraft="true"><circle class="plane-hit" r="25"/><path d="'+(type === 'top' ? planeTop : planeSide)+'"/></g>';
}

const topRunway = '<path class="view-centerline" d="M37 108H494"/>'
  + '<rect class="view-runway" x="421" y="98" width="72" height="20" rx="1"/>'
  + '<path d="M428 108H486M428 101V115" stroke="white" stroke-width="1.5" stroke-dasharray="6 4"/>'
  + '<text class="view-ref" x="453" y="139" text-anchor="middle">ВПП</text>';
const sideRunway = '<path class="view-ground" d="M36 163H496"/><rect class="view-runway" x="421" y="159" width="72" height="5"/>'
  + '<text class="view-ref" x="453" y="185" text-anchor="middle">ВПП</text>';
const sideCenterline = '<path class="view-centerline" d="M46 '+profile(46)+'L421 163"/>';

function localizer() {
  return '<path class="view-lobe90" d="M493 108C430 101 346 61 253 38C168 17 81 25 58 46C34 69 67 103 146 112C238 123 403 118 493 108Z"/>'
    + '<path class="view-lobe150" d="M493 108C430 115 346 155 253 178C168 199 81 191 58 170C34 147 67 113 146 104C238 93 403 98 493 108Z"/>'
    + topRunway + '<text class="view-tone90" x="74" y="61">90 Гц · слева</text><text class="view-tone150" x="74" y="165">150 Гц · справа</text>'
    + '<text class="view-ref" x="340" y="132">Ось ВПП</text>' + plane('top');
}

function glideSlope() {
  return '<path class="view-lobe90" d="M421 163C360 120 222 29 141 17C76 7 36 27 47 54C65 95 161 104 246 121C328 137 381 150 421 163Z"/>'
    + '<path class="view-lobe150" d="M421 163C342 157 223 160 152 154C70 148 33 115 47 83C55 58 103 58 164 82C257 117 360 142 421 163Z"/>'
    + sideRunway + sideCenterline + '<text class="view-tone90" x="72" y="43">90 Гц · выше</text><text class="view-tone150" x="72" y="137">150 Гц · ниже</text>'
    + '<text class="view-ref" x="239" y="106" transform="rotate(15 239 106)">Глиссада</text>' + plane('side');
}

function markerBeams(markers, type) {
  const anchors = [[108,195],[300,195],[430,195]];
  const zones = markers.map((marker,i) => {
    const x = distanceX(marker.km);
    const width = marker.width * kmScale;
    const shape = type === 'top'
      ? '<ellipse class="view-marker '+marker.id+'" cx="'+x+'" cy="'+runwayY+'" rx="'+width+'" ry="'+[46,31,20][i]+'"/>'
      : '<path class="view-marker '+marker.id+'" d="M'+x+' '+groundY+'Q'+(x-width/3)+' '+(groundY-53)+' '+(x-width*1.35)+' '+[36,78,101][i]
        +'Q'+x+' '+[29,71,94][i]+' '+(x+width*1.35)+' '+[36,78,101][i]+'Q'+(x+width/3)+' '+(groundY-53)+' '+x+' '+groundY+'Z"/>';
    const [labelX,labelY] = anchors[i];
    const startY = type === 'top' ? runwayY + [46,31,20][i] : groundY;
    return '<g class="view-marker-beam" data-beam="'+marker.id+'">'+shape+'</g>'
      + '<path d="M'+x+' '+startY+'L'+labelX+' '+(labelY-14)+'" class="view-ground" fill="none"/>'
      + '<text class="view-ref" x="'+labelX+'" y="'+labelY+'" text-anchor="middle">'+marker.id.toUpperCase()+' · '+marker.frequency+' Гц</text>';
  }).join('');
  return zones + (type === 'top' ? topRunway : sideRunway.replace('y="185"','y="148"') + sideCenterline) + plane(type);
}

function place(svg, x, y, datum) {
  svg.querySelector('[data-aircraft]').setAttribute('transform','translate('+x+' '+y+')');
  const line = svg.querySelector('[data-projection]');
  for (const [attribute,value] of Object.entries({x1:x,x2:x,y1:y,y2:datum})) line.setAttribute(attribute,value);
}

export function approachViews(onChange) {
  const top = document.getElementById('top-view');
  const side = document.getElementById('side-view');
  let markerMode = null;
  let activePointer = null;

  function drag(svg, type, event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const {x,y} = point.matrixTransform(matrix.inverse());
    if (markerMode) onChange('range',clamp((threshold-x)/kmScale,0,9));
    else if (type === 'top') onChange('loc',clamp((y-runwayY)/lateralScale,-4,4));
    else onChange('gs',clamp((profile(originX)-y)/verticalScale,-1,1));
  }

  for (const [svg,type] of [[top,'top'],[side,'side']]) {
    svg.addEventListener('pointerdown',event=>{
      if (!event.target.closest('[data-aircraft]') || event.button !== 0 || activePointer !== null) return;
      activePointer = event.pointerId;
      svg.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    svg.addEventListener('pointermove',event=>{
      if (event.pointerId === activePointer && svg.hasPointerCapture(event.pointerId)) drag(svg,type,event);
    });
    svg.addEventListener('lostpointercapture',()=>{activePointer = null;});
  }

  return function update(mode,loc,gs,km,marker,markers) {
    const isMarker = mode === 'mkr';
    if (markerMode !== isMarker) {
      markerMode = isMarker;
      top.innerHTML = isMarker ? markerBeams(markers,'top') : localizer();
      side.innerHTML = isMarker ? markerBeams(markers,'side') : glideSlope();
    }
    const x = isMarker ? distanceX(km) : originX;
    place(top,x,isMarker ? runwayY : runwayY + lateralScale*loc,runwayY);
    place(side,x,profile(x) - (isMarker ? 0 : verticalScale*gs),profile(x));
    if (isMarker) {
      for (const svg of [top,side]) {
        for (const beam of svg.querySelectorAll('[data-beam]')) beam.dataset.receiving = beam.dataset.beam === marker?.id;
      }
    }
  };
}
