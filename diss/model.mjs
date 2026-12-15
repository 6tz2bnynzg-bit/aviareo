export const beams = [
  {id:'b1', name:'Вперёд-вправо', bearing:35},
  {id:'b2', name:'Назад-вправо', bearing:145},
  {id:'b3', name:'Назад-влево', bearing:-145},
  {id:'b4', name:'Вперёд-влево', bearing:-35}
];
export const carrierHz = 13.3e9;
export const wavelength = 299792458 / carrierHz;
export const tilt = 40;
export const rad = Math.PI / 180;
const shifts = {land:.004,sea:.017};
const correction = 1.013;
export const surfaceScale = surface => 1 - shifts[surface];

export function doppler(speed, drift, bearing) {
  return 2 * (speed / 3.6) * Math.cos(tilt*rad) * Math.cos((bearing-drift)*rad) / wavelength;
}

export function simulate({speed,drift,count,surface,correct}) {
  const scale = 2 * Math.cos(tilt*rad) / wavelength;
  const readings = beams.slice(0,count).map(beam => {
    const nominal = doppler(speed,drift,beam.bearing);
    const peak = nominal * surfaceScale(surface);
    const measured = peak * (correct && surface === 'sea' ? correction : 1);
    return {...beam, nominal, peak, measured};
  });
  let xx=0, xy=0, yy=0, xz=0, yz=0;
  for (const {bearing,measured} of readings) {
    const x = Math.cos(bearing*rad);
    const y = Math.sin(bearing*rad);
    const z = measured/scale;
    xx += x*x;
    xy += x*y;
    yy += y*y;
    xz += x*z;
    yz += y*z;
  }
  const determinant = xx*yy-xy*xy;
  const vx = (xz*yy-yz*xy)/determinant;
  const vy = (yz*xx-xz*xy)/determinant;
  return {readings, speed:3.6*Math.hypot(vx,vy), drift:speed === 0 ? null : Math.atan2(vy,vx)/rad};
}
