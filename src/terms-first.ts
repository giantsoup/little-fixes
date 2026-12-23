import type { Term } from "./dictionary";
export const firstTerms: Term[] = [
  {
    lesson: 1,
    name: "Circuit",
    aliases: ["circuits"],
    definition:
      "A set of connected parts that can carry electric current around a loop.",
    example: "The battery, two wires and bulb form a circuit.",
  },
  {
    lesson: 1,
    name: "Closed circuit",
    aliases: ["complete loop", "complete path", "closed loop"],
    definition: "A circuit with an unbroken path out from the source and back.",
    example:
      "Connecting the loose blue plug closes the loop and lights the bulb.",
  },
  {
    lesson: 1,
    name: "Battery",
    aliases: ["batteries"],
    definition:
      "A source that uses stored chemical energy to maintain a voltage between two terminals.",
    example:
      "The battery drives current through the bulb when both wires are connected.",
  },
  {
    lesson: 1,
    name: "Terminal",
    aliases: ["terminals"],
    definition: "A point on a part where you make an electrical connection.",
    example: "The battery has one terminal marked + and another marked −.",
  },
  {
    lesson: 1,
    name: "Positive terminal",
    aliases: ["positive end", "battery’s +"],
    definition: "The end of a source at the higher voltage.",
    example:
      "The orange wire carries current from the positive terminal to the bulb.",
  },
  {
    lesson: 1,
    name: "Negative terminal",
    aliases: ["negative end", "battery’s −"],
    definition: "The end of a source at the lower voltage.",
    example: "The blue wire connects the bulb back to the negative terminal.",
  },
  {
    lesson: 1,
    name: "Wire",
    aliases: ["wires", "cable", "cables"],
    definition:
      "A strand or bundle of conducting material that carries current between points.",
    example: "An orange wire joins the battery to the bulb.",
  },
  {
    lesson: 1,
    name: "Plug",
    aliases: ["plugs"],
    definition:
      "The end of a cable that fits into a matching opening to make a connection.",
    example: "The blue plug completes the path when you push it into place.",
  },
  {
    lesson: 1,
    name: "Bulb",
    aliases: ["lamp", "light bulb", "incandescent bulb"],
    definition:
      "An incandescent bulb makes light by heating a thin wire until it glows.",
    example:
      "The bulb lights with current flowing through it in either direction.",
  },
  {
    lesson: 1,
    name: "Filament",
    aliases: ["thin wire"],
    definition: "The fine wire that glows inside an incandescent bulb.",
    example: "Current heats the filament in the first lamp.",
  },
  {
    lesson: 1,
    name: "Electric charge",
    aliases: ["charge"],
    definition:
      "A property of particles that lets them push or pull on one another electrically.",
    example: "Moving electrons carry charge through the blue wire.",
  },
  {
    lesson: 1,
    name: "Current",
    aliases: ["electric current", "conventional current"],
    definition:
      "The amount of charge passing a point each second, measured in amps.",
    example: "The arrows show current going from + through the bulb to −.",
  },
  {
    lesson: 1,
    name: "Energy",
    aliases: ["electrical energy"],
    definition:
      "What a source delivers to a circuit to produce effects such as light and heat.",
    example:
      "The bulb turns electrical energy into light and heat while all the current returns.",
  },
  {
    lesson: 1,
    name: "Return path",
    aliases: ["way back", "return wire"],
    definition: "The part of a loop that carries current back to its source.",
    example: "The blue wire is the return path from the bulb to the battery.",
  },
  {
    lesson: 1,
    name: "Open circuit",
    aliases: ["open circuits", "broken loop", "break in the circuit"],
    definition: "A circuit with a gap that stops current along that path.",
    example: "Unplugging either wire leaves the bulb dark.",
  },
  {
    lesson: 1,
    name: "Short circuit",
    aliases: ["short circuits", "simulate a short", "simulated short"],
    definition:
      "An unintended path with very little resistance that can carry excessive current.",
    example:
      "In the simulation a wire connects the battery terminals directly and the protective switch trips.",
  },
  {
    lesson: 1,
    name: "Switch",
    aliases: ["switches"],
    definition: "A device that makes or breaks a connection.",
    example: "Opening the switch stops current through the bulb.",
  },
  {
    lesson: 1,
    name: "Protective switch",
    aliases: ["tripped", "trips"],
    definition:
      "A switch that opens automatically when it detects a problem such as too much current.",
    example:
      "The simulated short makes the switch trip and disconnect the battery.",
  },
  {
    lesson: 1,
    name: "Fault",
    aliases: ["faults"],
    definition: "A problem that prevents a circuit from working as intended.",
    example: "A loose wire and a short can both leave the bulb dark.",
  },
  {
    lesson: 2,
    name: "Breadboard",
    aliases: ["breadboards", "board"],
    definition:
      "A board with holes and hidden metal contacts for connecting parts without solder.",
    example: "Push two wires into C4 and D4 to join them inside the board.",
  },
  {
    lesson: 2,
    name: "Component",
    aliases: ["components", "circuit part"],
    definition: "An individual part that does a job in a circuit.",
    example: "A bulb is a component that produces light.",
  },
  {
    lesson: 2,
    name: "Lead",
    aliases: ["leads", "metal legs"],
    definition:
      "A wire or metal leg that connects a part or instrument to a circuit.",
    example: "Each resistor lead fits into a breadboard hole.",
  },
  {
    lesson: 2,
    name: "Breadboard hole",
    aliases: ["hole", "holes"],
    definition:
      "An opening where a wire or component leg can touch a metal contact.",
    example: "C4 is the hole in row C and column 4.",
  },
  {
    lesson: 2,
    name: "Row",
    aliases: ["rows"],
    definition:
      "A horizontal line of holes marked with a letter on this board.",
    example: "C4 and C5 share row C but sit on separate strips.",
  },
  {
    lesson: 2,
    name: "Column",
    aliases: ["columns"],
    definition: "A vertical line of holes marked with a number on this board.",
    example:
      "E10 and F10 share column 10 but sit on opposite sides of the gap.",
  },
  {
    lesson: 2,
    name: "Metal strip",
    aliases: ["strip", "strips", "metal strips", "hidden strips"],
    definition:
      "A metal contact that joins a group of breadboard holes internally.",
    example: "One strip joins A10 through E10.",
  },
  {
    lesson: 2,
    name: "Center gap",
    aliases: ["centre gap", "channel"],
    definition:
      "The groove separating the two groups of strips on this breadboard.",
    example: "The center gap keeps E10 separate from F10.",
  },
  {
    lesson: 2,
    name: "Jumper",
    aliases: ["jumpers", "jumper wire", "jumper wires"],
    definition: "A short wire used to connect two points.",
    example: "A jumper from E10 to F10 bridges the center gap.",
  },
  {
    lesson: 2,
    name: "Electrical connection",
    aliases: ["connection", "connections", "electrical connections"],
    definition:
      "A link through conducting material that allows charge to move between points.",
    example: "C4 and D4 have a connection even without a visible wire.",
  },
  {
    lesson: 3,
    name: "Multimeter",
    aliases: ["meter", "multimeters"],
    definition:
      "An instrument with settings for several electrical measurements.",
    example:
      "Use the same meter to check a strip for continuity and later to measure voltage.",
  },
  {
    lesson: 3,
    name: "Meter mode",
    aliases: ["mode", "modes"],
    definition: "The setting that selects what the meter tests or measures.",
    example: "Choose continuity to check whether B6 and D6 are joined.",
  },
  {
    lesson: 3,
    name: "Continuity",
    aliases: ["continuity test", "continuity mode"],
    definition:
      "A low-resistance path between two points that a meter can check with circuit power off.",
    example: "B6 and D6 share a strip, so the meter beeps.",
  },
  {
    lesson: 3,
    name: "Test current",
    aliases: ["tiny test current"],
    definition: "A small current supplied by the meter itself to check a path.",
    example:
      "With board power off, the meter sends test current through the strip at B6.",
  },
  {
    lesson: 3,
    name: "Probe",
    aliases: ["probes", "probe tip", "probe tips", "black tip", "red tip"],
    definition: "A pointed contact on a meter lead that touches a test point.",
    example: "Put one probe on B6 and the other on D6.",
  },
  {
    lesson: 3,
    name: "COM",
    aliases: ["common jack", "COM jack"],
    definition:
      "The common socket for the black meter lead, which sets the reference for voltage readings.",
    example: "With the black lead in COM, touch its probe to the 0 V terminal.",
  },
  {
    lesson: 3,
    name: "V Ω",
    searchOnly: ["V/Ω", "V/ohm"],
    aliases: ["VΩ"],
    definition:
      "The meter socket for the red lead when checking voltage or resistance.",
    example: "The red lead uses V Ω for the continuity test between B6 and D6.",
  },
  {
    lesson: 3,
    name: "Reading",
    aliases: ["readings", "meter reading"],
    definition: "The result shown by a measuring instrument.",
    example:
      "The meter shows 0 Ω between two holes on one strip in the simulation.",
  },
  {
    lesson: 3,
    name: "Continuity beep",
    aliases: ["beep", "beeps", "connected reading"],
    definition:
      "A sound indicating that resistance between the probes is low enough for the meter to count a connection.",
    example: "The beep from F14 to J14 confirms that strip alone.",
  },
  {
    lesson: 3,
    name: "OL",
    aliases: ["open reading"],
    definition:
      "A meter display meaning the value exceeds the measuring range, often because the path is broken in a continuity test.",
    example:
      "B6 and G6 are on separate strips, so this meter shows OL and stays silent.",
  },
  {
    lesson: 3,
    name: "Resistance",
    aliases: ["electrical resistance"],
    definition: "How strongly a path opposes current, measured in ohms.",
    example: "A metal strip has so little resistance that the game shows 0 Ω.",
  },
  {
    lesson: 3,
    name: "Ohm",
    aliases: ["ohms", "Ω"],
    definition: "The unit of resistance, equal to one volt per amp of current.",
    example: "The resistor marked 680 Ω has a resistance of 680 ohms.",
  },
  {
    lesson: 4,
    name: "Power supply",
    aliases: ["supply", "5 V supply", "bench supply"],
    definition:
      "A device that provides electrical energy to a circuit at a specified voltage.",
    example: "The robot uses a 5 V supply in place of the battery.",
  },
  {
    lesson: 4,
    name: "+5 V",
    searchOnly: ["5 V", "5V", "+5V"],
    aliases: ["+5 V terminal"],
    definition: "A point five volts above the chosen zero reference.",
    example: "The red cable connects the supply to the +5 V terminal.",
  },
  {
    lesson: 4,
    name: "0 V",
    searchOnly: ["0V", "ground", "GND"],
    aliases: ["0 V terminal", "zero volts"],
    definition:
      "The point chosen as zero for comparing voltages in this circuit. It’s often called circuit ground (GND).",
    example: "The black cable returns current from 0 V to the supply.",
  },
  {
    lesson: 4,
    name: "LED",
    aliases: ["LEDs", "light-emitting diode", "light emitting diode"],
    definition:
      "A light-emitting diode. It gives off light when current flows through it in the forward direction.",
    example:
      "The robot’s eye is an LED that lights once the return path is fixed.",
  },
  {
    lesson: 4,
    name: "LED +",
    aliases: ["LED+", "anode"],
    definition: "The anode, where conventional current enters a lit LED.",
    example:
      "The resistor connects the robot’s LED + to the positive side of the supply.",
  },
  {
    lesson: 4,
    name: "LED −",
    aliases: ["LED -", "LED−", "cathode"],
    definition: "The cathode, where conventional current leaves a lit LED.",
    example:
      "Moving the blue jumper to E12 restores the path from LED − to 0 V.",
  },
  {
    lesson: 5,
    name: "Voltage",
    aliases: ["potential difference", "voltages"],
    definition:
      "The difference in electrical potential between two points. It tells you how much energy each unit of charge can gain or give up between them. We measure it in volts.",
    example:
      "The supply keeps 5 V between its terminals even with the lamp disconnected.",
  },
  {
    lesson: 5,
    name: "Volt",
    aliases: ["volts", "V"],
    definition: "The unit used to measure voltage, written V.",
    example: "A reading of 5.00 V means a difference of five volts.",
  },
  {
    lesson: 5,
    name: "Reference point",
    aliases: ["reference", "voltage reference"],
    definition: "The point you compare another voltage against.",
    example:
      "With black on 0 V, the meter uses that terminal as its reference.",
  },
  {
    lesson: 5,
    name: "Voltmeter",
    aliases: ["voltage mode", "voltage setting"],
    definition:
      "A meter or meter setting that measures the voltage between two points.",
    example:
      "In voltage mode the meter reads 5 V with red on +5 V and black on 0 V.",
  },
  {
    lesson: 5,
    name: "Negative reading",
    aliases: ["minus sign", "negative voltage"],
    definition:
      "In voltage mode, red is at a lower voltage than black. In current mode, conventional current enters the meter through black and leaves through red.",
    example: "Red on 0 V and black on +5 V gives −5 V.",
  },
  {
    lesson: 6,
    name: "Polarity",
    aliases: ["reverse polarity"],
    definition:
      "Which end of a part or source is positive and which is negative.",
    example: "Reversing the LED leads turns the eye off in the model.",
  },
  {
    lesson: 6,
    name: "Resistor",
    aliases: [
      "resistors",
      "striped part",
      "striped body",
      "LED resistor",
      "current-limiting resistor",
    ],
    definition:
      "A component that provides a chosen resistance to control current.",
    example: "A 680 Ω resistor keeps the robot’s LED current near 4.41 mA.",
  },
  {
    lesson: 6,
    name: "Color bands",
    aliases: ["stripes", "colour bands", "resistor stripes"],
    definition:
      "Colored rings that encode a resistor’s value and other details.",
    example:
      "On a four-band 680 Ω resistor, blue and gray give 68 and brown multiplies it by ten.",
  },
  {
    lesson: 6,
    name: "Kiloohm",
    searchOnly: ["kOhm", "kOhms"],
    aliases: ["kiloohms", "kΩ", "kilohm", "kilohms"],
    definition: "A unit equal to 1,000 ohms.",
    example: "The 1 kΩ resistor passes 3 mA with 3 V across it.",
  },
  {
    lesson: 6,
    name: "Ampere",
    aliases: ["amp", "amps", "amperes", "A"],
    definition: "The unit of current, written A.",
    example: "The target of 0.0045 amps equals 4.5 mA.",
  },
  {
    lesson: 6,
    name: "Milliamp",
    aliases: ["milliamps", "mA", "milliampere", "milliamperes"],
    definition: "One thousandth of an amp.",
    example:
      "The LED draws about 4.41 mA, or 0.00441 A, with the 680 Ω resistor.",
  },
  {
    lesson: 6,
    name: "Voltage drop",
    aliases: ["voltage across"],
    definition:
      "The decrease in voltage from one end of a part to the other in the direction of current.",
    example: "The resistor drops 3 V as the voltage falls from 5 V to 2 V.",
  },
  {
    lesson: 6,
    name: "Forward voltage",
    aliases: ["LED drop"],
    definition:
      "The voltage across a diode when it carries current in its forward direction.",
    example: "The game uses a forward voltage of 2 V for the lit LED.",
  },
  {
    lesson: 6,
    name: "Target current",
    aliases: ["current target"],
    definition: "The current you want a circuit to carry.",
    example:
      "A target of 4.5 mA sits halfway between the limits of 4 and 5 mA.",
  },
  {
    lesson: 6,
    name: "Ohm’s law",
    aliases: ["Ohms law"],
    definition:
      "The voltage across a resistor equals the current in amps times its resistance in ohms.",
    example: "Dividing 3 V by 0.0045 A gives about 667 Ω.",
  },
  {
    lesson: 7,
    name: "Schematic",
    aliases: ["schematics", "circuit diagram", "diagram"],
    definition:
      "A drawing that shows circuit parts and their electrical connections using symbols and lines.",
    example:
      "The same schematic fits both layouts of the 680 Ω resistor and LED.",
  },
  {
    lesson: 7,
    name: "Schematic symbol",
    aliases: ["symbol", "symbols"],
    definition: "A drawing that stands for a component in a circuit diagram.",
    example: "The zigzag stands for the 680 Ω resistor.",
  },
  {
    lesson: 7,
    name: "Supply symbol",
    aliases: ["battery symbol", "unequal lines"],
    definition:
      "A pair of unequal lines that represents a cell or supply in this drawing.",
    example: "The longer line connects to +5 V and the shorter line to 0 V.",
  },
  {
    lesson: 7,
    name: "Resistor symbol",
    aliases: ["zigzag"],
    definition: "A zigzag or rectangle that represents a resistor.",
    example:
      "The 680 Ω label beside the zigzag tells you which resistor to choose.",
  },
  {
    lesson: 7,
    name: "LED symbol",
    aliases: ["light symbol"],
    definition:
      "A diode symbol with two arrows pointing outward to show that it emits light.",
    example: "The bar on the symbol marks LED − on the robot.",
  },
  {
    lesson: 7,
    name: "Connection line",
    aliases: ["schematic line"],
    definition:
      "A line joining points that are directly connected electrically.",
    example:
      "The bottom line represents two leads, two strips and a blue jumper.",
  },
  {
    lesson: 7,
    name: "Layout",
    aliases: ["physical layout"],
    definition: "The actual positions of parts and wires on a board.",
    example:
      "Moving the resistor end to G6 and LED + to J6 keeps them on one strip.",
  },
  {
    lesson: 7,
    name: "Power indicator",
    aliases: ["indicator light"],
    definition: "A light that shows when a device has power.",
    example: "The pocket radio uses an LED as its power indicator.",
  },
];
