import type { Term } from "./dictionary";

export const middleTerms: Term[] = [
  {
    lesson: 8,
    name: "Branch",
    aliases: ["branches"],
    definition:
      "One of several paths that current can take between two points in a circuit.",
    example:
      "The amber light has its own resistor and LED. Unplugging that branch leaves the blue light’s path intact.",
  },
  {
    lesson: 8,
    name: "Parallel",
    aliases: ["parallel branches", "in parallel"],
    definition:
      "Parts or branches are in parallel when they connect across the same two points. Each gets the same voltage.",
    example:
      "Two light branches share a 5 V supply. One draws 4.41 mA and the other draws 4.26 mA, so the supply delivers 8.67 mA.",
  },
  {
    lesson: 9,
    name: "Series",
    aliases: ["in series", "series circuit"],
    definition:
      "Parts are in series when current has just one path through them, one after another. The same current passes through each part.",
    example:
      "A meter bridging a gap in the LED loop reads 4.41 mA on either side of the LED.",
  },
  {
    lesson: 9,
    name: "Ammeter",
    aliases: ["mA mode", "current mode"],
    definition:
      "A meter that measures current. The current you want to measure has to pass through the meter.",
    example:
      "In mA mode, the multimeter takes the place of the blue jumper between columns 11 and 16.",
  },
  {
    lesson: 9,
    name: "Fuse",
    aliases: ["fuses"],
    definition:
      "A protective part that melts and opens a circuit if too much current flows through it for too long.",
    example:
      "In the simulation, putting the meter in mA mode straight across the supply blows its fuse. The display says FUSE.",
  },
  {
    lesson: 10,
    name: "Voltage divider",
    aliases: ["divider", "dividers", "voltage dividers"],
    definition:
      "Two resistors in series that produce a fraction of the supply voltage at their meeting point. The resistor toward 0 V sets the lower share.",
    example:
      "Two equal resistors share 5 V equally. With no other load, the middle point is 2.50 V above 0 V.",
  },
  {
    lesson: 10,
    name: "Load",
    aliases: ["loads"],
    definition:
      "The part of a circuit that draws current from a source to do a job.",
    example:
      "When you connect the music box to the divider, the music box is the load.",
  },
  {
    lesson: 10,
    name: "Loading",
    aliases: ["voltage sag", "sagged"],
    definition:
      "The change in a circuit’s output when a connected device draws current from it.",
    example:
      "Adding the 1 kΩ gadget pulls the divider’s output down from 3.44 V to 2.04 V.",
  },
  {
    lesson: 11,
    name: "Diode",
    aliases: ["diodes"],
    definition:
      "A part that lets current flow much more easily in one direction than the other. The stripe usually marks the cathode.",
    example:
      "The conducting diode in the torch drops 0.70 V. That leaves 4.30 V of the 5 V supply for the rest of the circuit.",
  },
  {
    lesson: 12,
    name: "Tolerance",
    aliases: ["within 5%", "tolerances"],
    definition:
      "How far a part’s actual value may differ from its marked value.",
    example:
      "A gold band means ±5%. A resistor marked 680 Ω can measure anywhere from 646 Ω to 714 Ω.",
  },
  {
    lesson: 12,
    name: "Worst case",
    aliases: ["worst cases", "worst-case"],
    definition:
      "The combination of allowed values that pushes a result closest to or beyond a limit.",
    example:
      "For the highest LED current, pair the highest supply voltage with the lowest resistance. Here 5.25 V and 646 Ω give 5.03 mA.",
  },
  {
    lesson: 13,
    name: "Light sensor",
    aliases: [
      "sensor",
      "light sensors",
      "photoresistor",
      "light-dependent resistor",
      "LDR",
    ],
    definition:
      "A part that turns a change in light into an electrical change. The one in this game is a photoresistor. Its resistance falls as light gets brighter.",
    example:
      "The moth’s sensor measures 1 kΩ in bright light and about 100 kΩ in the dark. Its divider turns that change into a voltage.",
  },
];
