import type { Term } from "./dictionary";
export const laterTerms: Term[] = [
  {
    lesson: 14,
    name: "Signal",
    aliases: ["chime signal", "turn signal", "signals"],
    definition:
      "A voltage or current that carries information or controls another part.",
    example: "The chime signal turns the lamp on through a transistor.",
  },
  {
    lesson: 14,
    name: "Transistor",
    aliases: ["transistors"],
    definition:
      "A part that lets a small electrical signal control a larger current.",
    example: "The clock uses a transistor to switch a 40 mA lamp.",
  },
  {
    lesson: 14,
    name: "Base",
    definition: "The control leg of the three-legged transistor used here.",
    example: "The chime signal reaches the base through a resistor.",
  },
  {
    lesson: 14,
    name: "Collector",
    definition:
      "The leg that carries the load current. In these circuits, current enters the collector of an NPN transistor and leaves the collector of a PNP.",
    example: "The collector connects to the lamp on the side away from +5 V.",
  },
  {
    lesson: 14,
    name: "Emitter",
    definition:
      "The leg that carries the combined base and collector currents. In these circuits, current leaves the emitter of an NPN transistor and enters the emitter of a PNP.",
    example: "The clock’s emitter connects to 0 V.",
  },
  {
    lesson: 14,
    name: "Base current",
    aliases: ["current into the base"],
    definition:
      "The small current through the base that controls the transistor.",
    example: "With a 10 kΩ resistor, about 0.43 mA flows into the base.",
  },
  {
    lesson: 14,
    name: "Base resistor",
    definition:
      "A resistor that limits the current through a transistor’s base.",
    example:
      "Replacing 10 kΩ with 2.2 kΩ raises the base current to about 1.95 mA.",
  },
  {
    lesson: 14,
    name: "Current gain",
    definition:
      "How many times larger the collector current is than the base current while a transistor is amplifying.",
    example:
      "With a gain of 50, 0.43 mA at the base gives 21.5 mA at the collector.",
  },
  {
    lesson: 14,
    name: "Saturation",
    aliases: ["fully on"],
    definition:
      "The fully switched-on state where more base current barely increases the current through the load.",
    example: "The lamp takes 40 mA and the transistor drops only 0.2 V.",
  },
  {
    lesson: 14,
    name: "Collector-to-emitter voltage",
    aliases: ["from collector to emitter"],
    definition:
      "The voltage measured between the two legs that carry the load current.",
    example:
      "The clock transistor drops 2.4 V when partly on and about 0.2 V when fully on.",
  },
  {
    lesson: 15,
    name: "Capacitor",
    aliases: ["capacitors"],
    definition:
      "A part that stores electric charge on two surfaces separated by an insulator.",
    example: "The alarm uses a 100 µF capacitor to delay its start.",
  },
  {
    lesson: 15,
    name: "Charging",
    aliases: ["fills the capacitor"],
    definition:
      "Current adds charge to a capacitor and raises the voltage across it.",
    example: "The empty capacitor fills quickly at first, then more slowly.",
  },
  {
    lesson: 15,
    name: "Discharging",
    aliases: ["empty the capacitor", "emptying the capacitor"],
    definition:
      "Stored charge flows out through a circuit and the capacitor voltage falls.",
    example:
      "Emptying the alarm capacitor before a second test restores the full delay.",
  },
  {
    lesson: 15,
    name: "Capacitance",
    definition: "How much charge a capacitor stores for each volt across it.",
    example:
      "At 5 V, a 10 µF capacitor stores ten times as much charge as a 1 µF capacitor.",
  },
  {
    lesson: 15,
    name: "Farad",
    aliases: ["farads", "F"],
    definition: "The unit of capacitance, written F.",
    example: "The alarm’s 100 µF is 0.0001 farads.",
  },
  {
    lesson: 15,
    name: "Microfarad",
    searchOnly: ["uF"],
    aliases: ["microfarads", "µF"],
    definition: "One millionth of a farad, written µF.",
    example: "The lighthouse flashes faster with 1 µF than with 10 µF.",
  },
  {
    lesson: 15,
    name: "Second (unit)",
    aliases: ["seconds", "1 second"],
    definition: "A unit of time used to measure delays and repeating beats.",
    example: "The alarm takes about 4.8 seconds to reach 3.2 V with 47 kΩ.",
  },
  {
    lesson: 15,
    name: "Time constant",
    definition:
      "The time it takes a charging capacitor to cover about 63% of the remaining voltage rise through a resistor.",
    example: "Multiplying 10 kΩ by 100 µF gives a time constant of 1 second.",
  },
  {
    lesson: 15,
    name: "Delay",
    definition: "The wait between a trigger and the circuit’s response.",
    example:
      "A partly charged capacitor shortens the delay before the alarm wakes up.",
  },
  {
    lesson: 15,
    name: "Polarized capacitor",
    definition:
      "A capacitor that must be connected with the correct end toward the higher voltage.",
    example:
      "On the alarm’s real electrolytic capacitor, the negative stripe would face 0 V.",
  },
  {
    lesson: 15,
    name: "Voltage chart",
    aliases: ["chart"],
    definition: "A graph showing how voltage changes over time.",
    example:
      "The alarm’s chart shows the rising voltage crossing the dashed line at 3.2 V.",
  },
  {
    lesson: 16,
    name: "Power rail",
    aliases: ["power rails", "rails", "rail", "top rail", "bottom rail"],
    definition:
      "A long connected strip that distributes one supply voltage across a breadboard.",
    example: "All 17 holes on the top rail share +5 V.",
  },
  {
    lesson: 16,
    name: "Chip",
    aliases: ["chips", "integrated circuit"],
    definition:
      "A small electronic circuit packaged as one part with connections called pins.",
    example: "The timer chip sits across the breadboard gap.",
  },
  {
    lesson: 16,
    name: "Pin",
    aliases: ["pins"],
    definition: "A numbered electrical connection on a chip.",
    example: "Pin 8 of the 555 connects to +5 V.",
  },
  {
    lesson: 16,
    name: "Notch",
    definition:
      "A cutout that shows which end of a chip to use when numbering its pins.",
    example: "With the 555’s notch on the left, pin 1 is at the bottom left.",
  },
  {
    lesson: 16,
    name: "Power pins",
    aliases: ["power pin"],
    definition:
      "The connections that supply a chip with power and a return path.",
    example: "On the 555, pin 8 takes +5 V and pin 1 goes to 0 V.",
  },
  {
    lesson: 16,
    name: "555 timer",
    aliases: ["555", "timer"],
    definition: "A timer chip that can make a delay or a repeating signal.",
    example:
      "The lighthouse’s 555 repeatedly charges and discharges a capacitor to flash an LED.",
  },
  {
    lesson: 16,
    name: "Timing capacitor",
    definition:
      "A capacitor whose charging and discharging help set a circuit’s timing.",
    example:
      "Changing the timing capacitor from 10 µF to 1 µF makes each flash cycle ten times shorter.",
  },
  {
    lesson: 16,
    name: "Period",
    aliases: ["one full beat", "each beat"],
    definition: "The time taken by one complete cycle of a repeating signal.",
    example: "One full beat of the lighthouse takes about 1.01 seconds.",
  },
  {
    lesson: 16,
    name: "Frequency",
    searchOnly: ["Hz", "hertz"],
    aliases: ["flashes a second"],
    definition:
      "The number of complete cycles per second, measured in hertz (Hz).",
    example: "Ten flashes a second means a frequency of ten cycles per second.",
  },
  {
    lesson: 16,
    name: "Timing resistors",
    aliases: ["R1", "R2"],
    definition:
      "The resistors that set how quickly current can charge or discharge the timing capacitor.",
    example: "In the lighthouse, R1 is 10 kΩ and R2 is 68 kΩ.",
  },
  {
    lesson: 17,
    name: "Logic level",
    aliases: ["logic levels"],
    definition: "A voltage range that a circuit reads as one of two answers.",
    example: "The jar treats near 5 V as yes and near 0 V as no.",
  },
  {
    lesson: 17,
    name: "Logic chip",
    aliases: ["logic"],
    definition:
      "A chip that applies rules to electrical signals representing yes or no.",
    example: "The jar’s logic chip checks whether both keys are held.",
  },
  {
    lesson: 17,
    name: "Logic gate",
    aliases: ["gate", "gates"],
    definition:
      "A circuit that combines inputs according to a rule to give one answer.",
    example: "The jar uses a gate that needs two yes signals.",
  },
  {
    lesson: 17,
    name: "Input",
    aliases: ["inputs"],
    definition: "A connection where a circuit receives a signal.",
    example: "Each key controls one input of the jar’s gate.",
  },
  {
    lesson: 17,
    name: "Output",
    aliases: ["outputs"],
    definition:
      "A connection where a circuit sends its result to another part.",
    example: "The gate’s output tells the jar when to unlock.",
  },
  {
    lesson: 17,
    name: "AND gate",
    definition: "A gate that gives a yes only when every input says yes.",
    example: "Holding key A alone leaves the jar locked.",
  },
  {
    lesson: 17,
    name: "Pull-down resistor",
    aliases: ["pull-down"],
    searchOnly: [
      "pull down",
      "pulldown",
      "pull down resistor",
      "pulldown resistor",
    ],
    definition:
      "A resistor that keeps an input near 0 V when nothing else drives it.",
    example: "The 10 kΩ pull-down gives key B a reliable no when released.",
  },
  {
    lesson: 17,
    name: "Floating input",
    aliases: ["floating", "inputs left floating"],
    definition:
      "An input with no reliable voltage because nothing holds it high or low.",
    example:
      "Without the pull-down, releasing key B can make the lock flicker.",
  },
  {
    lesson: 18,
    name: "NOR gate",
    aliases: ["NOR"],
    definition: "A gate that gives a yes only when all its inputs say no.",
    example:
      "Pressing the bell forces the NOR gate connected to that button to say no.",
  },
  {
    lesson: 18,
    name: "Feedback",
    aliases: ["feeding back"],
    definition:
      "A circuit sends an output back to an input so it can affect what happens next.",
    example: "Each bell gate feeds its answer back to the other gate.",
  },
  {
    lesson: 18,
    name: "Latch",
    aliases: ["two gates in a ring"],
    definition:
      "A circuit that holds one of two states after the signal that selected it ends.",
    example:
      "Two NOR gates keep the bell light on after the button is released.",
  },
  {
    lesson: 18,
    name: "Memory",
    aliases: ["remembers"],
    definition:
      "The ability to keep information about something that happened earlier.",
    example:
      "The light remembers that someone pressed the bell since the last clear.",
  },
  {
    lesson: 18,
    name: "Bit",
    aliases: ["bit of memory"],
    definition: "One piece of information with just two possible values.",
    example: "The doorbell stores one bit, either someone rang or nobody rang.",
  },
  {
    lesson: 18,
    name: "Reset input",
    aliases: ["clear button"],
    definition:
      "A signal connection that returns a memory circuit to its starting state.",
    example:
      "Pressing the clear button turns the bell light off and leaves it off.",
  },
  {
    lesson: 19,
    name: "Binary search",
    aliases: ["halving"],
    definition:
      "A way to narrow down a fault by testing the middle of the remaining section each time.",
    example:
      "Testing columns 9, 13 and 11 finds the bad jumper in three readings.",
  },
  {
    lesson: 19,
    name: "Floating strip",
    definition:
      "A connected group of holes whose voltage is not fixed by the circuit.",
    example:
      "The misplaced sixth jumper leaves column 13 without a path to +5 V or 0 V.",
  },
  {
    lesson: 20,
    name: "Circuit block",
    aliases: ["block", "blocks", "sensor block"],
    definition:
      "A group of parts that performs one job within a larger circuit.",
    example:
      "The sensor block turns a change in light into a change in voltage.",
  },
  {
    lesson: 20,
    name: "Input limits",
    definition:
      "The voltages that mark where a chip promises to recognize a low or high signal.",
    example:
      "The night watch chip needs under 1.5 V for no and over 3.5 V for yes.",
  },
  {
    lesson: 20,
    name: "Voltage compatibility",
    definition:
      "One circuit’s output voltages fall within the ranges the next circuit can read reliably.",
    example:
      "With 22 kΩ, the sensor gives a clear low at 0.93 V and a clear high at 4.10 V.",
  },
  {
    lesson: 20,
    name: "Output current",
    aliases: ["chip’s output"],
    definition: "The current an output supplies to the next part.",
    example:
      "The chip can supply only a few milliamps, so a transistor handles the 40 mA lamp.",
  },
  {
    lesson: 21,
    name: "Motor",
    aliases: ["motors"],
    definition: "A part that uses electrical energy to produce motion.",
    example:
      "The dancer’s motor spins when the transistor lets current through it.",
  },
  {
    lesson: 21,
    name: "Coil",
    aliases: ["coils"],
    definition:
      "Wire wound into loops so that current produces a concentrated magnetic field.",
    example: "The wire in the dancer’s coil has a resistance of 100 Ω.",
  },
  {
    lesson: 21,
    name: "Electromagnet",
    aliases: ["magnet"],
    definition: "A magnet made by running current through a coil of wire.",
    example: "The relay’s electromagnet pulls a switch shut.",
  },
  {
    lesson: 21,
    name: "Shaft",
    definition: "The rotating rod that carries motion out of a motor.",
    example: "The dancer turns as the motor shaft spins.",
  },
  {
    lesson: 21,
    name: "Inductance",
    aliases: ["coil’s size"],
    definition: "A measure of how strongly a coil opposes a change in current.",
    example: "The dancer’s coil has an inductance of 0.1 henries.",
  },
  {
    lesson: 21,
    name: "Henry",
    searchOnly: ["H"],
    aliases: ["henries"],
    definition: "The unit of inductance, written H.",
    example:
      "A one-henry coil develops 1 V when its current changes at 1 amp per second.",
  },
  {
    lesson: 21,
    name: "Inductive kick",
    aliases: ["kick", "kick back"],
    definition:
      "A sudden voltage rise or drop as a coil tries to keep current flowing when a switch opens.",
    example:
      "Without protection, the dancer’s coil can push the collector above the transistor’s 40 V limit.",
  },
  {
    lesson: 21,
    name: "Flyback diode",
    aliases: ["diode beside the motor"],
    definition:
      "A diode across a coil that gives current a path to follow when the switch turns off.",
    example:
      "With the stripe toward +5 V, the diode keeps the collector near 5.7 V at switch-off.",
  },
  {
    lesson: 21,
    name: "Relay",
    aliases: ["relays"],
    definition:
      "An electrically controlled switch that can use a coil to move its contacts.",
    example:
      "A relay coil needs a path for its current when the transistor switches off.",
  },
  {
    lesson: 22,
    name: "Pulse",
    aliases: ["pulses"],
    definition:
      "A brief change in a signal before it returns to its previous level.",
    example:
      "The timer first sends a pulse that runs the motor for 0.3 seconds.",
  },
  {
    lesson: 22,
    name: "Pulse width",
    definition: "The length of time a pulse stays active.",
    example:
      "The smaller capacitor shortens each motor pulse from 0.3 seconds to about 0.03 seconds.",
  },
  {
    lesson: 22,
    name: "Duty cycle",
    aliases: ["share spent on"],
    definition:
      "The percentage of each repeating cycle that the signal spends on.",
    example:
      "Being on for 0.3 seconds and off for 0.15 seconds gives about 67% duty cycle.",
  },
  {
    lesson: 22,
    name: "Average voltage",
    aliases: ["the average"],
    definition:
      "The voltage you get by accounting for how long a signal spends at each level.",
    example:
      "At 4.9 V for two thirds of each cycle and 0 V for the rest, the average is about 3.3 V. The simulated meter settles near 3.2 V.",
  },
  {
    lesson: 22,
    name: "Pulse-width modulation",
    aliases: ["PWM", "pulsing"],
    definition:
      "A way to adjust average power by changing how much of each cycle a switch stays on.",
    example:
      "Changing R1 to 68 kΩ raises the train’s duty cycle to about 80% and speeds it up.",
  },
  {
    lesson: 23,
    name: "Motor reversal",
    aliases: ["reverse a motor"],
    definition:
      "Changing the direction of a motor’s rotation by reversing the current in this type of motor.",
    example:
      "Swapping the curtain motor’s two leads makes it close the curtain.",
  },
  {
    lesson: 23,
    name: "H-bridge",
    definition:
      "Four switches arranged to send current through a motor in either direction.",
    example:
      "Closing the top left and bottom right switches sends current from Motor 1 to Motor 2.",
  },
  {
    lesson: 23,
    name: "Shoot-through",
    definition:
      "A short circuit through both switches on the same side of a bridge.",
    example:
      "Closing both left switches connects +5 V straight to 0 V and trips the simulated supply.",
  },
  {
    lesson: 23,
    name: "NPN",
    aliases: ["NPN transistor"],
    definition:
      "A transistor that turns on when current flows into its base and out of its emitter.",
    example: "The bottom NPN switches have their emitters at 0 V.",
  },
  {
    lesson: 23,
    name: "PNP",
    aliases: ["PNP transistor"],
    definition:
      "A transistor that turns on when current flows into its emitter and out of its base.",
    example:
      "With its emitter at +5 V, the top PNP switches on when a resistor draws its base down to about 4.3 V.",
  },
];
