import type { DemoScenario, ModelPreference, SimulationParameters } from '../types/emergency';

export const DEFAULT_SIMULATION_PARAMETERS: SimulationParameters = {
  severityAssumption: 'Conservative / Unknown',
  populationDensity: 'Urban Dense',
  timeOfDay: 'Daytime',
  infrastructureResilience: 'Standard',
};

export const EMERGENCY_TYPE_OPTIONS: string[] = [
  'Earthquake',
  'Flood',
  'Cyclone / Extreme Weather',
  'Fire',
  'Heavy Rainfall',
  'Infrastructure Failure',
  'Environmental Emergency',
  'Technology Disruption',
  'Building Damage',
];

export const MODEL_PREFERENCE_OPTIONS: Array<{
  value: ModelPreference;
  label: string;
  description: string;
}> = [
  {
    value: 'auto',
    label: 'Auto Smart Routing',
    description: 'Uses Gemini 3.1 Flash Lite for fast input triage and Gemini 4 Hydrogen for deep 5-layer analysis.',
  },
  {
    value: 'fast',
    label: 'Gemini 3.1 Flash Lite (Fast)',
    description: 'Low-latency model optimized for rapid triage and concise structured guidance.',
  },
  {
    value: 'standard',
    label: 'Gemini 4 Hydrogen (Standard)',
    description: 'Balanced intelligence and speed for full multi-layer situational reasoning.',
  },
  {
    value: 'deep',
    label: 'Gemini 4 Hydrogen — Deep Reasoning',
    description: 'Extended thinking depth for complex multi-decision tradeoffs and evidence auditing.',
  },
];

export const EXHIBITION_DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'chennai-earthquake',
    title: 'Earthquake in Chennai',
    emergencyType: 'Earthquake',
    location: 'Chennai, Tamil Nadu',
    summary: 'Sudden ground shaking reported across urban residential and commercial zones.',
    input: {
      emergencyType: 'Earthquake',
      location: 'Chennai, Tamil Nadu',
      description:
        'An earthquake has occurred in Chennai. Sudden ground shaking was felt across residential apartments, schools, and commercial corridors.',
      additionalInfo: '',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
  {
    id: 'mumbai-flood',
    title: 'Flood in Mumbai',
    emergencyType: 'Flood',
    location: 'Mumbai, Maharashtra',
    summary: 'Intense monsoon downpour causing waterlogging across low-lying corridors.',
    input: {
      emergencyType: 'Flood',
      location: 'Mumbai, Maharashtra',
      description:
        'A flood has affected Mumbai following persistent heavy monsoon rainfall, submerging low-lying arterial roads, railway subways, and ground-level structures.',
      additionalInfo: 'High tide expected within the next 3 hours; drainage outflow slowed.',
      parameters: {
        severityAssumption: 'Moderate Escalation',
        populationDensity: 'Urban Dense',
        timeOfDay: 'Daytime',
        infrastructureResilience: 'Vulnerable / Aging',
      },
    },
  },
  {
    id: 'tamilnadu-cyclone',
    title: 'Cyclone approaching Tamil Nadu',
    emergencyType: 'Cyclone / Extreme Weather',
    location: 'Chennai and Coastal Tamil Nadu',
    summary: 'Severe cyclonic system nearing coastline with gale winds and storm surge.',
    input: {
      emergencyType: 'Cyclone / Extreme Weather',
      location: 'Chennai and Coastal Tamil Nadu',
      description:
        'A cyclone is approaching Tamil Nadu with strengthening outer rainbands, gusty winds, and projected coastal storm surge along low-lying shoreline settlements.',
      additionalInfo: 'Wind gusts escalating along the Bay of Bengal coast; power grid precautions advised.',
      parameters: {
        severityAssumption: 'Severe Escalation',
        populationDensity: 'Urban Dense',
        timeOfDay: 'Nighttime',
        infrastructureResilience: 'Standard',
      },
    },
  },
  {
    id: 'residential-fire',
    title: 'Fire emergency in a residential area',
    emergencyType: 'Fire',
    location: 'Bengaluru, Karnataka',
    summary: 'Active fire reported near multi-storey residential housing with smoke.',
    input: {
      emergencyType: 'Fire',
      location: 'Bengaluru, Karnataka',
      description:
        'A fire has been reported near a densely populated residential area, producing thick smoke drifting toward neighboring apartment blocks.',
      additionalInfo: 'Narrow residential access road; electrical transformers located near perimeter.',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
  {
    id: 'grid-telecom-disruption',
    title: 'Grid & Telecom Infrastructure Failure',
    emergencyType: 'Infrastructure Failure',
    location: 'Hyderabad, Telangana',
    summary: 'Regional substation trip causing cascading power, water pump, and cellular outage.',
    input: {
      emergencyType: 'Infrastructure Failure',
      location: 'Hyderabad, Telangana',
      description:
        'A major electrical substation outage has disrupted power, traffic signals, municipal water pumping, and cellular tower battery reserves across several urban districts.',
      additionalInfo: 'Backup hospital generators active; restoration timeline not yet confirmed.',
      parameters: {
        severityAssumption: 'Moderate Escalation',
        populationDensity: 'Urban Dense',
        timeOfDay: 'Nighttime',
        infrastructureResilience: 'Standard',
      },
    },
  },
];
