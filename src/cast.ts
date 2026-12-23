/**
 * Everything a player can repair, plus the holders used in lessons. The winch is
 * the stage curtain with nothing seated on its board.
 */
export const cast = [
  "practice",
  "pair",
  "robot",
  "radio",
  "owl",
  "lantern",
  "music",
  "torch",
  "badge",
  "moth",
  "clock",
  "alarm",
  "lighthouse",
  "jar",
  "doorbell",
  "jukebox",
  "watch",
  "dancer",
  "train",
  "curtain",
  "winch",
] as const;
export type Kind = (typeof cast)[number];

/**
 * The leads each gadget plugs into the board, left to right. The + and − supply
 * terminals sit outside them.
 */
export const leads: Record<Kind, string[]> = {
  practice: ["anode", "cathode"],
  pair: ["amberA", "amberK", "blueA", "blueK"],
  robot: ["anode", "cathode"],
  radio: ["anode", "cathode"],
  owl: ["amberA", "amberK", "blueA", "blueK"],
  lantern: ["anode", "cathode"],
  music: ["boxA", "boxK"],
  torch: ["anode", "cathode"],
  badge: ["anode", "cathode"],
  moth: ["sensorA", "sensorK", "moth"],
  clock: ["signal", "lampA", "lampK"],
  alarm: ["start", "wake"],
  lighthouse: ["anode", "cathode"],
  jar: ["keyA", "keyB", "latch"],
  doorbell: ["bell", "clear", "light"],
  jukebox: ["coin", "anode", "cathode"],
  watch: ["sensor", "set", "lampK"],
  dancer: ["turn", "motorA", "motorK"],
  train: ["motorA", "motorK"],
  curtain: ["close", "motorL", "motorR", "open"],
  winch: ["motorL", "motorR"],
};
