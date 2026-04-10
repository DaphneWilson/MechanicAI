export interface DiagnosticNode {
  id: string;
  question: string;
  options: {
    label: string;
    nextId?: string; // ID of the next node
    result?: {
      cause: string;
      procedure: string;
      searchQuery: string; // Query to send to Gemini for manual links
    };
  }[];
}

export interface DiagnosticTree {
  id: string;
  title: string;
  description: string;
  startNodeId: string;
  nodes: Record<string, DiagnosticNode>;
}

export const DIAGNOSTIC_TREES: Record<string, DiagnosticTree> = {
  "engine-no-start": {
    id: "engine-no-start",
    title: "Engine Won't Start",
    description: "Diagnostic path for a vehicle that fails to start.",
    startNodeId: "crank-check",
    nodes: {
      "crank-check": {
        id: "crank-check",
        question: "Does the engine crank (turn over) when you try to start it?",
        options: [
          { label: "Yes, it cranks normally", nextId: "fuel-spark-check" },
          { label: "It cranks slowly", nextId: "battery-check" },
          { label: "No, it just clicks or does nothing", nextId: "starter-check" }
        ]
      },
      "fuel-spark-check": {
        id: "fuel-spark-check",
        question: "Have you checked for fuel and spark?",
        options: [
          { 
            label: "No fuel reaching engine", 
            result: {
              cause: "Fuel Pump or Fuel Filter Failure",
              procedure: "Check fuel pump relay and fuse. Test fuel pressure at the rail. Replace fuel pump if pressure is below spec.",
              searchQuery: "fuel pump replacement service manual procedure"
            }
          },
          { 
            label: "No spark at plugs", 
            result: {
              cause: "Ignition Coil or Crankshaft Position Sensor Failure",
              procedure: "Test ignition coils for resistance. Check crankshaft sensor signal with a multimeter or scan tool.",
              searchQuery: "ignition system diagnostic service manual"
            }
          },
          { label: "Both present, still won't start", nextId: "compression-check" }
        ]
      },
      "battery-check": {
        id: "battery-check",
        question: "What is the battery voltage?",
        options: [
          { 
            label: "Below 12.0V", 
            result: {
              cause: "Discharged or Dead Battery",
              procedure: "Charge the battery and perform a load test. Check the alternator charging rate (should be 13.5V-14.5V).",
              searchQuery: "car battery testing and charging service manual"
            }
          },
          { 
            label: "12.6V (Full), but still slow crank", 
            result: {
              cause: "High Resistance in Battery Cables or Starter",
              procedure: "Clean battery terminals. Perform a voltage drop test on positive and negative battery cables.",
              searchQuery: "starter motor voltage drop test procedure"
            }
          }
        ]
      },
      "starter-check": {
        id: "starter-check",
        question: "Do the lights dim when you try to start?",
        options: [
          { 
            label: "Yes, lights dim significantly", 
            result: {
              cause: "Internal Starter Short or Seized Engine",
              procedure: "Attempt to rotate the engine manually at the crankshaft. If engine turns, replace the starter motor.",
              searchQuery: "starter motor replacement service manual"
            }
          },
          { 
            label: "No, lights stay bright", 
            result: {
              cause: "Neutral Safety Switch or Ignition Switch Failure",
              procedure: "Check if the car starts in Neutral (for automatics). Test for 12V signal at the starter solenoid 'S' terminal.",
              searchQuery: "neutral safety switch adjustment service manual"
            }
          }
        ]
      },
      "compression-check": {
        id: "compression-check",
        question: "Is the cranking sound 'even' or does it sound 'fast' and 'hollow'?",
        options: [
          { 
            label: "Fast and hollow sound", 
            result: {
              cause: "Timing Belt/Chain Failure or Internal Engine Damage",
              procedure: "Perform a compression test on all cylinders. Check timing marks alignment.",
              searchQuery: "engine compression test and timing belt inspection manual"
            }
          },
          { 
            label: "Normal cranking sound", 
            result: {
              cause: "Security/Immobilizer System or Flooded Engine",
              procedure: "Check for security light on dash. Try starting with a different key. Check for leaking fuel injectors.",
              searchQuery: "anti-theft system reset procedure service manual"
            }
          }
        ]
      }
    }
  },
  "overheating": {
    id: "overheating",
    title: "Engine Overheating",
    description: "Diagnostic path for an engine running above normal temperature.",
    startNodeId: "coolant-level",
    nodes: {
      "coolant-level": {
        id: "coolant-level",
        question: "Is the coolant level low in the reservoir or radiator?",
        options: [
          { label: "Yes, it is low", nextId: "leak-check" },
          { label: "No, level is normal", nextId: "fan-check" }
        ]
      },
      "leak-check": {
        id: "leak-check",
        question: "Can you see any visible leaks or white smoke from the exhaust?",
        options: [
          { 
            label: "External leak visible", 
            result: {
              cause: "Radiator, Hose, or Water Pump Leak",
              procedure: "Pressure test the cooling system to locate the exact leak point. Replace the leaking component.",
              searchQuery: "cooling system pressure test service manual"
            }
          },
          { 
            label: "White smoke / Milky oil", 
            result: {
              cause: "Head Gasket Failure",
              procedure: "Perform a combustion leak test (block test). Check for coolant in the oil or oil in the coolant.",
              searchQuery: "head gasket replacement service manual procedure"
            }
          }
        ]
      },
      "fan-check": {
        id: "fan-check",
        question: "Are the cooling fans spinning when the engine is hot?",
        options: [
          { label: "Yes, fans are spinning", nextId: "thermostat-check" },
          { 
            label: "No, fans are stationary", 
            result: {
              cause: "Cooling Fan Motor, Relay, or Temp Sensor Failure",
              procedure: "Check fan fuse and relay. Jump the fan motor to 12V to test. Check coolant temperature sensor reading.",
              searchQuery: "radiator fan motor diagnostic service manual"
            }
          }
        ]
      },
      "thermostat-check": {
        id: "thermostat-check",
        question: "Is the upper radiator hose hot while the lower hose is cold?",
        options: [
          { 
            label: "Yes (One hot, one cold)", 
            result: {
              cause: "Stuck Closed Thermostat",
              procedure: "Replace the thermostat. Ensure the cooling system is properly bled of air after replacement.",
              searchQuery: "thermostat replacement and cooling system bleeding manual"
            }
          },
          { 
            label: "Both hoses are hot", 
            result: {
              cause: "Radiator Clog or Water Pump Impeller Failure",
              procedure: "Check for debris in front of the radiator. Flush the radiator. If flow is still poor, inspect water pump.",
              searchQuery: "radiator flush and water pump inspection manual"
            }
          }
        ]
      }
    }
  },
  "brake-noise": {
    id: "brake-noise",
    title: "Brake Noise & Vibration",
    description: "Diagnostic path for squealing, grinding, or pulsating brakes.",
    startNodeId: "noise-type",
    nodes: {
      "noise-type": {
        id: "noise-type",
        question: "What type of noise or sensation are you experiencing?",
        options: [
          { label: "High-pitched squeal", nextId: "squeal-check" },
          { label: "Metal-on-metal grinding", nextId: "grind-check" },
          { label: "Pulsation in the pedal", nextId: "pulsation-check" }
        ]
      },
      "squeal-check": {
        id: "squeal-check",
        question: "Does the squeal happen only when braking, or all the time?",
        options: [
          { 
            label: "Only when braking", 
            result: {
              cause: "Worn Brake Pads or Glazed Rotors",
              procedure: "Inspect pad thickness. If below 3mm, replace pads. Apply anti-squeal compound to the back of the pads.",
              searchQuery: "brake pad replacement and rotor resurfacing manual"
            }
          },
          { 
            label: "All the time (stops when braking)", 
            result: {
              cause: "Brake Wear Indicators Touching",
              procedure: "The wear indicators are designed to squeal when pads are low. Replace brake pads immediately.",
              searchQuery: "brake wear indicator inspection service manual"
            }
          }
        ]
      },
      "grind-check": {
        id: "grind-check",
        question: "Is the grinding coming from the front or rear?",
        options: [
          { 
            label: "Front or Rear", 
            result: {
              cause: "Brake Pads Worn to Metal",
              procedure: "The friction material is gone. Replace pads AND rotors. Inspect calipers for damage from excessive heat.",
              searchQuery: "brake rotor and pad replacement service manual"
            }
          }
        ]
      },
      "pulsation-check": {
        id: "pulsation-check",
        question: "Do you feel the pulsation in the steering wheel or just the pedal?",
        options: [
          { 
            label: "Steering wheel shakes", 
            result: {
              cause: "Warped Front Brake Rotors",
              procedure: "Measure rotor runout with a dial indicator. Replace or resurface front rotors. Check for sticking calipers.",
              searchQuery: "brake rotor runout measurement service manual"
            }
          },
          { 
            label: "Just the pedal", 
            result: {
              cause: "Warped Rear Rotors or Drums",
              procedure: "Inspect rear brake components. Replace or resurface rear rotors/drums.",
              searchQuery: "rear brake drum and shoe service manual"
            }
          }
        ]
      }
    }
  },
  "check-engine": {
    id: "check-engine",
    title: "Check Engine Light (OBD-II)",
    description: "Diagnostic path for active MIL/Check Engine Light and common codes.",
    startNodeId: "code-type",
    nodes: {
      "code-type": {
        id: "code-type",
        question: "What type of code or symptom are you seeing?",
        options: [
          { label: "Misfire (P0300-P0308)", nextId: "misfire-check" },
          { label: "Oxygen Sensor / Lean (P0171, P0174)", nextId: "lean-check" },
          { label: "Evap System (P0440, P0442, P0455)", nextId: "evap-check" }
        ]
      },
      "misfire-check": {
        id: "misfire-check",
        question: "Is the misfire on a specific cylinder or random?",
        options: [
          { 
            label: "Specific cylinder", 
            result: {
              cause: "Faulty Spark Plug, Ignition Coil, or Fuel Injector",
              procedure: "Swap the ignition coil with a known good cylinder. If the misfire moves, replace the coil. If not, inspect spark plug and injector.",
              searchQuery: "ignition coil and spark plug diagnostic service manual"
            }
          },
          { 
            label: "Random/Multiple (P0300)", 
            result: {
              cause: "Vacuum Leak, Fuel Pressure Issue, or EGR Fault",
              procedure: "Check for vacuum leaks using a smoke machine. Test fuel pressure. Inspect EGR valve for carbon buildup.",
              searchQuery: "P0300 random misfire diagnostic procedure manual"
            }
          }
        ]
      },
      "lean-check": {
        id: "lean-check",
        question: "Does the engine run better at higher RPMs?",
        options: [
          { 
            label: "Yes, runs better at speed", 
            result: {
              cause: "Vacuum Leak (After Mass Air Flow Sensor)",
              procedure: "Inspect intake boot and vacuum lines for cracks. A vacuum leak has more impact at idle than at high RPM.",
              searchQuery: "intake vacuum leak diagnostic service manual"
            }
          },
          { 
            label: "No, runs poorly at all speeds", 
            result: {
              cause: "Weak Fuel Pump or Dirty MAF Sensor",
              procedure: "Clean the Mass Air Flow (MAF) sensor with specialized cleaner. Perform a fuel volume and pressure test.",
              searchQuery: "MAF sensor cleaning and fuel pressure test manual"
            }
          }
        ]
      },
      "evap-check": {
        id: "evap-check",
        question: "Did the light come on shortly after refueling?",
        options: [
          { 
            label: "Yes, just refueled", 
            result: {
              cause: "Loose or Faulty Gas Cap",
              procedure: "Tighten the gas cap. If the seal is cracked, replace the cap. Clear the code and see if it returns.",
              searchQuery: "EVAP system gas cap test service manual"
            }
          },
          { 
            label: "No, unrelated to refueling", 
            result: {
              cause: "Purge Valve or Vent Solenoid Failure",
              procedure: "Test the purge valve for vacuum hold. Check the vent solenoid for proper operation and blockage.",
              searchQuery: "EVAP purge valve and vent solenoid diagnostic manual"
            }
          }
        ]
      }
    }
  },
  "transmission-issues": {
    id: "transmission-issues",
    title: "Transmission Problems",
    description: "Diagnostic path for slipping, harsh shifting, or fluid leaks.",
    startNodeId: "symptom-type",
    nodes: {
      "symptom-type": {
        id: "symptom-type",
        question: "What is the primary transmission symptom?",
        options: [
          { label: "Slipping or high RPM between gears", nextId: "fluid-check" },
          { label: "Harsh or delayed shifting", nextId: "solenoid-check" },
          { label: "Visible red fluid leak", nextId: "leak-location" }
        ]
      },
      "fluid-check": {
        id: "fluid-check",
        question: "Check the transmission fluid level and color. What do you see?",
        options: [
          { 
            label: "Low fluid level", 
            result: {
              cause: "Transmission Fluid Leak",
              procedure: "Top up with the correct ATF. Inspect pan gasket, cooler lines, and seals for leaks.",
              searchQuery: "transmission fluid leak diagnostic service manual"
            }
          },
          { 
            label: "Dark/Burnt smelling fluid", 
            result: {
              cause: "Internal Clutch Wear or Overheating",
              procedure: "Perform a fluid and filter change. If slipping persists, internal repair or replacement is likely needed.",
              searchQuery: "transmission fluid flush and filter change manual"
            }
          }
        ]
      },
      "solenoid-check": {
        id: "solenoid-check",
        question: "Does the check engine or transmission light come on during the shift?",
        options: [
          { 
            label: "Yes, light is on", 
            result: {
              cause: "Faulty Shift Solenoid or Speed Sensor",
              procedure: "Scan for codes (P0700 series). Test shift solenoids for resistance and operation.",
              searchQuery: "transmission shift solenoid diagnostic service manual"
            }
          },
          { 
            label: "No light, just harsh shifts", 
            result: {
              cause: "Dirty Fluid or Accumulator Issue",
              procedure: "Check fluid condition. Consider a transmission software update (reflash) if applicable to your vehicle.",
              searchQuery: "transmission harsh shift diagnostic manual"
            }
          }
        ]
      },
      "leak-location": {
        id: "leak-location",
        question: "Where is the leak coming from?",
        options: [
          { 
            label: "Front of transmission (near engine)", 
            result: {
              cause: "Torque Converter Seal or Pump Seal",
              procedure: "Requires transmission removal to replace the front pump seal. Inspect torque converter hub for wear.",
              searchQuery: "transmission front pump seal replacement manual"
            }
          },
          { 
            label: "Rear of transmission (near driveshaft)", 
            result: {
              cause: "Extension Housing / Output Shaft Seal",
              procedure: "Remove driveshaft and replace the output shaft seal. Inspect yoke for grooving.",
              searchQuery: "transmission output shaft seal replacement manual"
            }
          }
        ]
      }
    }
  },
  "suspension-steering": {
    id: "suspension-steering",
    title: "Suspension & Steering",
    description: "Diagnostic path for clunks, vibrations, or pulling.",
    startNodeId: "issue-type",
    nodes: {
      "issue-type": {
        id: "issue-type",
        question: "What is the main handling or noise issue?",
        options: [
          { label: "Clunking noise over bumps", nextId: "clunk-check" },
          { label: "Vibration in steering wheel at speed", nextId: "vibration-check" },
          { label: "Vehicle pulls to one side", nextId: "pull-check" }
        ]
      },
      "clunk-check": {
        id: "clunk-check",
        question: "Where does the clunk seem to originate?",
        options: [
          { 
            label: "Front suspension area", 
            result: {
              cause: "Worn Ball Joints, Control Arm Bushings, or Struts",
              procedure: "Perform a 'shake test' on the front wheels. Inspect bushings for tears and struts for oil leaks.",
              searchQuery: "front suspension component inspection service manual"
            }
          },
          { 
            label: "Sharp rattle over small bumps", 
            result: {
              cause: "Sway Bar Links or Bushings",
              procedure: "Disconnect sway bar links and test drive. If noise stops, replace links and inspect bushings.",
              searchQuery: "sway bar link replacement service manual"
            }
          }
        ]
      },
      "vibration-check": {
        id: "vibration-check",
        question: "Does the vibration change when you apply the brakes?",
        options: [
          { 
            label: "Yes, worse when braking", 
            result: {
              cause: "Warped Brake Rotors",
              procedure: "Refer to Brake Noise & Vibration diagnostic path. Inspect front rotors for runout.",
              searchQuery: "brake rotor runout diagnostic manual"
            }
          },
          { 
            label: "No, constant at certain speeds", 
            result: {
              cause: "Wheel Imbalance or Flat-Spotted Tire",
              procedure: "Balance the wheels. Inspect tires for uneven wear or internal belt separation.",
              searchQuery: "wheel balancing and tire inspection service manual"
            }
          }
        ]
      },
      "pull-check": {
        id: "pull-check",
        question: "Is the steering wheel centered when the car pulls?",
        options: [
          { 
            label: "Wheel is centered, car drifts", 
            result: {
              cause: "Uneven Tire Pressure or Radial Pull",
              procedure: "Check and adjust all tire pressures. Swap front tires left-to-right to see if pull changes direction.",
              searchQuery: "tire radial pull diagnostic procedure"
            }
          },
          { 
            label: "Wheel is crooked, car pulls", 
            result: {
              cause: "Wheel Alignment Out of Spec",
              procedure: "Perform a 4-wheel alignment. Inspect for bent suspension components if alignment cannot be set.",
              searchQuery: "wheel alignment specifications and adjustment manual"
            }
          }
        ]
      }
    }
  }
};
