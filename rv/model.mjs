export const minimumHeight = 5;
export const maximumHeight = 750;
export const initialHeight = 120;
export const carrier = 4.3e9;
export const span = 100e6;
export const speedOfLight = 3e8;
export const referenceBeat = 30e3;
export const directPeriod = 1/150;
export const counterHz = 200e3;
export const searchMin = .075;
export const searchMax = 20;
export const captureBeat = 35;

const clamp = (n,min,max) => Math.min(max,Math.max(min,n));

export function observe(height,mode) {
  const tracking = mode === 'tracking';
  const delay = 2*height/speedOfLight;
  const period = tracking ? span*delay/referenceBeat : directPeriod;
  const slope = span*(tracking ? 1 : 2)/period;
  const beat = tracking ? referenceBeat : slope*delay;
  const ticks = Math.floor(period*counterHz+1e-9);
  const measuredHeight = tracking ? ticks/counterHz*speedOfLight*referenceBeat/(2*span) : height;
  const captureMs = clamp(span*delay/captureBeat,searchMin,searchMax);
  return {height,tracking,delay,period,slope,beat,ticks,measuredHeight,captureMs};
}

export function triangle(cycles) {
  const phase = ((cycles%1)+1)%1;
  return 1-4*Math.abs(phase-.5);
}

export function transmitterCycle(cycles,tracking) {
  return tracking ? 2*(((cycles%1)+1)%1)-1 : triangle(cycles);
}
