// One conducting LED and one series resistor share the same current.
export function resistanceFor(volts: number, milliamps: number) {
  return volts / (milliamps / 1000);
}

export function currentFor(volts: number, ohms: number) {
  return (volts / ohms) * 1000;
}

export const indicator = { supply: 5, ledDrop: 2, minMA: 4, maxMA: 5 };
export const resistorVolts = indicator.supply - indicator.ledDrop;
export const targetMA = (indicator.minMA + indicator.maxMA) / 2;
export const inRange = (ma: number) =>
  ma >= indicator.minMA && ma <= indicator.maxMA;

export function calculation(volts: number, ma: number) {
  const ohms = resistanceFor(volts, ma);
  const rounded = ohms < 10 ? Number(ohms.toPrecision(3)) : Math.round(ohms);
  return `${volts} V ÷ ${ma / 1000} A ${ohms === rounded ? "=" : "≈"} ${rounded} Ω`;
}
