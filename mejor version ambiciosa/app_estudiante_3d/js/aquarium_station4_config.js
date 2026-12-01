/**
 * Neuroaventura — Estación 4: Parque Acuario Marino
 * Archivo: codigo/aquarium_station4_config.js
 *
 * Fuente única de verdad para:
 * 1. Definición de acciones, herramientas, iconos y notificaciones compactas (`AQUARIUM_ACTIONS_CATALOG`).
 * 2. Perfiles de cuidado biológicamente coherentes por hábitat (`AQUARIUM_HABITAT_PROFILES`).
 * 3. Tres niveles pedagógicos (`AQUARIUM_PEDAGOGICAL_LEVELS`: 1 Guiado, 2 Autónomo, 3 Flexible)
 *    y su mapeo bidireccional con las 4 fases heredadas (`AQUARIUM_PHASES`).
 * 4. Estrategias de actualización de prioridad (`PRIORITY_CHANGE_STRATEGIES`).
 * 5. Configuración de penalizaciones suaves sobre puntuación (desacopladas del bienestar ecológico).
 * 6. Modos de entrenamiento vs evaluación (`TRAINING_EVALUATION_MODES`) y validador del Panel de Ajustes.
 */

export const INTERACTION_MODES = Object.freeze({
  FREE_CARE: 'FREE_CARE',
  COGNITIVE_TASK: 'COGNITIVE_TASK'
});

export const TRAINING_EVALUATION_MODES = Object.freeze({
  TRAINING: 'training',
  EVALUATION: 'evaluation'
});

export const INSTRUCTION_VISIBILITY_MODES = Object.freeze({
  FULL: 'FULL',
  PARTIAL: 'PARTIAL',
  MINIMAL: 'MINIMAL'
});

export const PRIORITY_CHANGE_STRATEGIES = Object.freeze({
  MOVE_TO_FRONT: 'MOVE_TO_FRONT',
  NEW_PRIORITY: 'NEW_PRIORITY',
  REORDER: 'REORDER',
  REPLACE_PENDING_TASK: 'REPLACE_PENDING_TASK',
  REVERSE: 'REVERSE'
});

export const ACTION_CLASSIFICATIONS = Object.freeze({
  CORRECT: 'CORRECT',
  INCORRECT: 'INCORRECT',
  IRRELEVANT: 'IRRELEVANT',
  OMISSION: 'OMISSION',
  REPETITION: 'REPETITION',
  UPDATING_ERROR: 'UPDATING_ERROR'
});

export const ERROR_SUBTYPES = Object.freeze({
  NONE: null,
  WRONG_TOOL: 'WRONG_TOOL',
  WRONG_HABITAT: 'WRONG_HABITAT',
  WRONG_TOOL_AND_HABITAT: 'WRONG_TOOL_AND_HABITAT',
  DISTRACTOR_SPECIES: 'DISTRACTOR_SPECIES',
  DISTRACTOR_HABITAT: 'DISTRACTOR_SPECIES',
  PREREQUISITE_LOCKED: 'PREREQUISITE_LOCKED',
  REPETITION: 'REPETITION',
  UPDATING_PERSEVERATION: 'UPDATING_PERSEVERATION',
  STEP_TIMEOUT: 'STEP_TIMEOUT',
  NO_TOOL_SELECTED: 'NO_TOOL_SELECTED',
  GROUND_OR_DECORATION: 'GROUND_OR_DECORATION',
  GROUND_TOUCH: 'GROUND_OR_DECORATION',
  DECORATION_TOUCH: 'GROUND_OR_DECORATION',
  KEEPER_MOVEMENT: 'KEEPER_MOVEMENT',
  AVATAR_MOVE: 'KEEPER_MOVEMENT',
  OUTSIDE_TARGET: 'OUTSIDE_TARGET',
  TOOL_SELECT_ONLY: 'TOOL_SELECT_ONLY'
});

export const AQUARIUM_ACTIONS_CATALOG = Object.freeze({
  feed: Object.freeze({
    id: 'feed',
    toolId: 'feed',
    needId: 'FEEDING',
    name: 'Pescado Fresco 🐟',
    action: 'Alimentar',
    actionName: 'Alimentar',
    compactBadge: '[🐟]',
    compactLabel: 'Alimentar',
    pillText: '🐟 / Alimentar',
    badgeText: '🐟 Alimentar',
    icon: '🐟',
    emoji: '🐟',
    timerKey: 'feedingTimer',
    defaultCooldownSec: 35,
    visualEffect: 'feeding',
    animalResponse: 'approach_and_bubbles',
    description: 'Ración de pescado y krill fresco para nutrir a la especie marina'
  }),
  brush: Object.freeze({
    id: 'brush',
    toolId: 'brush',
    needId: 'CLEANING',
    name: 'Cepillo de Estanque 🧽',
    action: 'Limpiar',
    actionName: 'Limpiar',
    compactBadge: '[🧽]',
    compactLabel: 'Limpiar',
    pillText: '🧽 / Limpiar',
    badgeText: '🧽 Limpiar',
    icon: '🧽',
    emoji: '🧽',
    timerKey: 'cleaningTimer',
    defaultCooldownSec: 50,
    visualEffect: 'brushing',
    animalResponse: 'clear_water_swim',
    description: 'Limpia algas del cristal y deja el agua del recinto más clara'
  }),
  medicine: Object.freeze({
    id: 'medicine',
    toolId: 'medicine',
    needId: 'MEDICAL',
    name: 'Kit de Vitaminas 🩺',
    action: 'Medicar',
    actionName: 'Medicar',
    compactBadge: '[🩺]',
    compactLabel: 'Medicar',
    pillText: '🩺 / Medicar',
    badgeText: '🩺 Medicar',
    icon: '🩺',
    emoji: '🩺',
    timerKey: 'healthTimer',
    defaultCooldownSec: 70,
    visualEffect: 'medicating',
    animalResponse: 'vitality_glow',
    description: 'Aplica suplemento vitamínico y cuidado veterinario preventivo'
  }),
  scan: Object.freeze({
    id: 'scan',
    toolId: 'scan',
    needId: 'INSPECTION',
    name: 'Libreta de Biólogo 📋',
    action: 'Revisar',
    actionName: 'Revisar',
    compactBadge: '[📋]',
    compactLabel: 'Revisar',
    pillText: '📋 / Revisar',
    badgeText: '📋 Revisar',
    icon: '📋',
    emoji: '📋',
    timerKey: 'inspectionTimer',
    defaultCooldownSec: 65,
    visualEffect: 'scanning',
    animalResponse: 'inspection_ack',
    description: 'Observa el recinto y registra el estado de la especie en la libreta'
  }),
  net: Object.freeze({
    id: 'net',
    toolId: 'net',
    needId: 'ENRICHMENT',
    name: 'Aro de Entrenamiento 🎯',
    action: 'Entrenar',
    actionName: 'Entrenar',
    compactBadge: '[🎯]',
    compactLabel: 'Entrenar',
    pillText: '🎯 / Entrenar',
    badgeText: '🎯 Entrenar',
    icon: '🎯',
    emoji: '🎯',
    timerKey: 'enrichmentTimer',
    defaultCooldownSec: 80,
    visualEffect: 'training',
    animalResponse: 'acrobatic_enrichment',
    description: 'Realiza enriquecimiento ambiental y juego guiado con la especie'
  })
});

export const AQUARIUM_TOOLS = AQUARIUM_ACTIONS_CATALOG;
export const AQUARIUM_TOOL_KEYS = Object.freeze(Object.keys(AQUARIUM_ACTIONS_CATALOG));
export const AQUARIUM_NEED_TYPES = AQUARIUM_ACTIONS_CATALOG;

/**
 * Perfiles coherentes por hábitat marino (orden canónico: turtle, clownfish, dolphin, octopus, crab, jellyfish).
 */
export const AQUARIUM_HABITAT_PROFILES = Object.freeze({
  turtle: Object.freeze({
    id: 'turtle',
    name: 'Laguna de Tortugas',
    shortName: 'Tortugas',
    species: 'Tortuga Verde',
    enclosure: 'Estanque Costero',
    icon: '🐢',
    emoji: '🐢',
    isDistractor: false,
    xRatio: 0.18,
    yRatio: 0.44,
    waterColor: '#06b6d4',
    deckColor: '#0284c7',
    notificationAnchor: 'top-left',
    validCares: Object.freeze(['feed', 'brush', 'scan', 'medicine']),
    environmentalNeeds: Object.freeze({
      feed: Object.freeze({ durationSec: 42, priorityWeight: 3, educationalTask: 'Alimentación con hojas marinas frescas' }),
      brush: Object.freeze({ durationSec: 55, priorityWeight: 2, educationalTask: 'Limpieza del estanque costero' }),
      scan: Object.freeze({ durationSec: 65, priorityWeight: 1, educationalTask: 'Revisión de caparazón y flotación' }),
      medicine: Object.freeze({ durationSec: 75, priorityWeight: 2, educationalTask: 'Suplemento de calcio y vitaminas marinas' })
    })
  }),
  clownfish: Object.freeze({
    id: 'clownfish',
    name: 'Arrecife Payaso',
    shortName: 'Peces Payaso',
    species: 'Peces Payaso',
    enclosure: 'Tanque Coralino',
    icon: '🐠',
    emoji: '🐠',
    isDistractor: false,
    xRatio: 0.42,
    yRatio: 0.54,
    waterColor: '#38bdf8',
    deckColor: '#0369a1',
    notificationAnchor: 'top-right',
    validCares: Object.freeze(['scan', 'brush', 'feed']),
    environmentalNeeds: Object.freeze({
      feed: Object.freeze({ durationSec: 40, priorityWeight: 3, educationalTask: 'Alimentación con krill en anémonas' }),
      brush: Object.freeze({ durationSec: 50, priorityWeight: 2, educationalTask: 'Limpieza de algas en el cristal coralino' }),
      scan: Object.freeze({ durationSec: 60, priorityWeight: 1, educationalTask: 'Observación de simbiosis con anémonas' })
    })
  }),
  dolphin: Object.freeze({
    id: 'dolphin',
    name: 'Bahía de Delfines',
    shortName: 'Delfines',
    species: 'Delfín Saltarín',
    enclosure: 'Laguna Marina',
    icon: '🐬',
    emoji: '🐬',
    isDistractor: false,
    xRatio: 0.65,
    yRatio: 0.40,
    waterColor: '#0ea5e9',
    deckColor: '#0284c7',
    notificationAnchor: 'top-right',
    validCares: Object.freeze(['feed', 'scan', 'net', 'medicine']),
    environmentalNeeds: Object.freeze({
      feed: Object.freeze({ durationSec: 45, priorityWeight: 3, educationalTask: 'Ración energética de pescado azul' }),
      scan: Object.freeze({ durationSec: 60, priorityWeight: 2, educationalTask: 'Chequeo de respiración y ecolocalización' }),
      net: Object.freeze({ durationSec: 70, priorityWeight: 3, educationalTask: 'Enriquecimiento acrobático con aro' }),
      medicine: Object.freeze({ durationSec: 80, priorityWeight: 1, educationalTask: 'Hidratación y vitaminas veterinarias' })
    })
  }),
  octopus: Object.freeze({
    id: 'octopus',
    name: 'Gruta del Pulpo',
    shortName: 'Pulpo',
    species: 'Pulpo de Arrecife',
    enclosure: 'Cueva Rocosa',
    icon: '🐙',
    emoji: '🐙',
    isDistractor: false,
    xRatio: 0.84,
    yRatio: 0.54,
    waterColor: '#6366f1',
    deckColor: '#4338ca',
    notificationAnchor: 'top-right',
    validCares: Object.freeze(['feed', 'brush', 'scan', 'net']),
    environmentalNeeds: Object.freeze({
      feed: Object.freeze({ durationSec: 48, priorityWeight: 2, educationalTask: 'Alimentación en cueva rocosa' }),
      brush: Object.freeze({ durationSec: 58, priorityWeight: 2, educationalTask: 'Renovación y claridad del agua de la gruta' }),
      scan: Object.freeze({ durationSec: 65, priorityWeight: 2, educationalTask: 'Observación de camuflaje y tentáculos' }),
      net: Object.freeze({ durationSec: 75, priorityWeight: 3, educationalTask: 'Enriquecimiento cognitivo de destreza' })
    })
  }),
  crab: Object.freeze({
    id: 'crab',
    name: 'Roca de Cangrejos',
    shortName: 'Cangrejos',
    species: 'Cangrejo Ermitaño',
    enclosure: 'Orilla Rocosa',
    icon: '🦀',
    emoji: '🦀',
    isDistractor: true,
    xRatio: 0.26,
    yRatio: 0.77,
    waterColor: '#0d9488',
    deckColor: '#0f766e',
    notificationAnchor: 'top-left',
    validCares: Object.freeze([]),
    environmentalNeeds: Object.freeze({})
  }),
  jellyfish: Object.freeze({
    id: 'jellyfish',
    name: 'Torre de Medusas',
    shortName: 'Medusas',
    species: 'Medusas de Cristal',
    enclosure: 'Cilindro Abisal',
    icon: '🪼',
    emoji: '🪼',
    isDistractor: true,
    xRatio: 0.72,
    yRatio: 0.77,
    waterColor: '#8b5cf6',
    deckColor: '#6d28d9',
    notificationAnchor: 'top-right',
    validCares: Object.freeze([]),
    environmentalNeeds: Object.freeze({})
  })
});

export const AQUARIUM_SPECIES = AQUARIUM_HABITAT_PROFILES;
export const AQUARIUM_SPECIES_KEYS = Object.freeze(Object.keys(AQUARIUM_HABITAT_PROFILES));

export const DEFAULT_AQUARIUM_PENALTIES = Object.freeze({
  incorrect: 5,
  repetition: 4,
  updatingError: 5,
  omission: 4
});

export const AQUARIUM_PEDAGOGICAL_LEVELS = Object.freeze({
  1: Object.freeze({
    pedagogicalLevel: 1,
    id: 'level_1_guided',
    name: 'Nivel 1 — Guiado',
    badge: '🌱 Nivel 1 (Guiado)',
    description: '1–2 recintos activos, secuencias cortas, instrucciones visibles, ayudas disponibles y sin cambio de prioridad.',
    legacyPhase: 1,
    mappedLegacyPhases: Object.freeze([1]),
    defaultMissionId: 'mission_lvl1_clownfish_reef',
    activeHabitatsCount: 2,
    activeSpecies: Object.freeze(['turtle', 'clownfish']),
    activeTools: Object.freeze(['scan', 'brush', 'feed']),
    objectivesCount: 1,
    stepsPerTask: 2,
    microstepsPerStep: 1,
    microstepsCount: 4,
    roundsGoal: 2,
    hasDistractors: false,
    distractorsEnabled: false,
    simultaneousNeeds: 1,
    simultaneityEnabled: false,
    priorityChangeEnabled: false,
    priorityChangeAfterStep: 1,
    priorityChangeStrategy: PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT,
    instructionVisibility: INSTRUCTION_VISIBILITY_MODES.FULL,
    helpEnabled: true,
    previewDurationMs: 2600,
    stepDurationMs: 12000,
    baseCareTimeSec: 5,
    welfareDecayPerSec: 4,
    penalties: DEFAULT_AQUARIUM_PENALTIES,
    trainingEvaluationMode: TRAINING_EVALUATION_MODES.TRAINING
  }),
  2: Object.freeze({
    pedagogicalLevel: 2,
    id: 'level_2_autonomous',
    name: 'Nivel 2 — Autónomo',
    badge: '🧭 Nivel 2 (Autónomo)',
    description: '2–3 recintos activos, secuencias mayores, instrucciones parcialmente reducidas, menor ayuda y mayor autonomía.',
    legacyPhase: 2,
    mappedLegacyPhases: Object.freeze([2]),
    defaultMissionId: 'mission_lvl2_coastal_lagoon',
    activeHabitatsCount: 3,
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin']),
    activeTools: Object.freeze(['feed', 'brush', 'scan', 'medicine']),
    objectivesCount: 2,
    stepsPerTask: 3,
    microstepsPerStep: 1,
    microstepsCount: 4,
    roundsGoal: 3,
    hasDistractors: false,
    distractorsEnabled: false,
    simultaneousNeeds: 2,
    simultaneityEnabled: true,
    priorityChangeEnabled: false,
    priorityChangeAfterStep: 1,
    priorityChangeStrategy: PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT,
    instructionVisibility: INSTRUCTION_VISIBILITY_MODES.PARTIAL,
    helpEnabled: true,
    previewDurationMs: 3200,
    stepDurationMs: 9500,
    baseCareTimeSec: 4,
    welfareDecayPerSec: 6,
    penalties: DEFAULT_AQUARIUM_PENALTIES,
    trainingEvaluationMode: TRAINING_EVALUATION_MODES.TRAINING
  }),
  3: Object.freeze({
    pedagogicalLevel: 3,
    id: 'level_3_flexible',
    name: 'Nivel 3 — Flexible',
    badge: '⚡ Nivel 3 (Flexible)',
    description: '3–4 recintos más distractores, simultaneidad, cambios de prioridad durante la ejecución y mayor exigencia de actualización.',
    legacyPhase: 3,
    mappedLegacyPhases: Object.freeze([3, 4]),
    defaultMissionId: 'mission_lvl3_pelagic_updating',
    activeHabitatsCount: 4,
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin', 'octopus', 'crab', 'jellyfish']),
    activeTools: Object.freeze(['feed', 'brush', 'medicine', 'scan', 'net']),
    objectivesCount: 2,
    stepsPerTask: 3,
    microstepsPerStep: 1,
    microstepsCount: 4,
    roundsGoal: 3,
    hasDistractors: true,
    distractorsEnabled: true,
    simultaneousNeeds: 2,
    simultaneityEnabled: true,
    priorityChangeEnabled: true,
    priorityChangeAfterStep: 1,
    priorityChangeStrategy: PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT,
    instructionVisibility: INSTRUCTION_VISIBILITY_MODES.MINIMAL,
    helpEnabled: false,
    previewDurationMs: 3600,
    stepDurationMs: 8500,
    baseCareTimeSec: 3,
    welfareDecayPerSec: 8,
    penalties: DEFAULT_AQUARIUM_PENALTIES,
    trainingEvaluationMode: TRAINING_EVALUATION_MODES.TRAINING
  })
});

export const AQUARIUM_PHASES = Object.freeze([
  Object.freeze({
    phase: 1,
    level: 1,
    pedagogicalLevel: 1,
    name: 'Primeros Cuidados del Acuario',
    badge: '🐠 Fase 1',
    description: 'Secuencia de 2 pasos. Selecciona la herramienta y cuida el hábitat de la especie indicada.',
    stepsCount: 2,
    roundsGoal: 3,
    hasAlarm: false,
    hasDistractors: false,
    activeSpecies: Object.freeze(['turtle', 'clownfish']),
    activeTools: Object.freeze(['feed', 'brush']),
    previewDurationMs: 3000,
    stepDurationMs: 9000
  }),
  Object.freeze({
    phase: 2,
    level: 2,
    pedagogicalLevel: 2,
    name: 'Recorrido del Acuarista',
    badge: '🐠 Fase 2',
    description: 'Secuencia de 3 pasos. Memoriza y ejecuta las órdenes de cuidado de los hábitats en orden.',
    stepsCount: 3,
    roundsGoal: 3,
    hasAlarm: false,
    hasDistractors: false,
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin']),
    activeTools: Object.freeze(['feed', 'brush', 'medicine']),
    previewDurationMs: 3500,
    stepDurationMs: 8500
  }),
  Object.freeze({
    phase: 3,
    level: 3,
    pedagogicalLevel: 3,
    name: 'Llegada de Visitantes / Actualización',
    badge: '🐠 Fase 3',
    description: 'Llegan visitantes al acuario. Memoriza 3 cuidados; si suena la alarma de megafonía, actualiza el orden de atención.',
    stepsCount: 3,
    roundsGoal: 3,
    hasAlarm: true,
    hasDistractors: false,
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin']),
    activeTools: Object.freeze(['feed', 'brush', 'medicine', 'scan']),
    previewDurationMs: 3500,
    stepDurationMs: 8500
  }),
  Object.freeze({
    phase: 4,
    level: 4,
    pedagogicalLevel: 3,
    name: 'Parque Marino Completo',
    badge: '🐠 Fase 4',
    description: 'Cuida 4 hábitats del parque marino entre especies distractoras y alarmas de megafonía para recibir a los visitantes.',
    stepsCount: 4,
    roundsGoal: 4,
    hasAlarm: true,
    hasDistractors: true,
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin', 'octopus', 'crab', 'jellyfish']),
    activeTools: Object.freeze(['feed', 'brush', 'medicine', 'scan', 'net']),
    previewDurationMs: 4000,
    stepDurationMs: 8000
  })
]);

export const AQUARIUM_PHASES_CONFIG = AQUARIUM_PHASES;
export const AQUARIUM_LEVELS = AQUARIUM_PHASES;

export function mapLegacyPhaseToPedagogicalLevel(legacyPhase) {
  const p = Math.max(1, Math.min(4, Number(legacyPhase) || 1));
  if (p === 1) return 1;
  if (p === 2) return 2;
  return 3;
}

export function mapPedagogicalLevelToLegacyPhase(pedagogicalLevel, distractorsEnabled = false) {
  const lvl = Math.max(1, Math.min(3, Number(pedagogicalLevel) || 1));
  if (lvl === 1) return 1;
  if (lvl === 2) return 2;
  return distractorsEnabled ? 4 : 3;
}

export function isActionValidForHabitat(speciesId, toolId) {
  const profile = AQUARIUM_HABITAT_PROFILES[speciesId];
  if (!profile || profile.isDistractor) return false;
  if (!AQUARIUM_ACTIONS_CATALOG[toolId]) return false;
  return profile.validCares.includes(toolId);
}

export function selectCoherentToolForSpecies(speciesId, allowedTools = AQUARIUM_TOOL_KEYS, randomFn = Math.random) {
  const profile = AQUARIUM_HABITAT_PROFILES[speciesId];
  const validForHabitat = profile && Array.isArray(profile.validCares) && profile.validCares.length > 0
    ? profile.validCares
    : ['feed', 'brush', 'scan'];

  const activeSet = Array.isArray(allowedTools) && allowedTools.length > 0
    ? allowedTools.filter((t) => Boolean(AQUARIUM_ACTIONS_CATALOG[t]))
    : validForHabitat;

  const coherentCandidates = validForHabitat.filter((t) => activeSet.includes(t));
  const pool = coherentCandidates.length > 0 ? coherentCandidates : validForHabitat;
  const idx = Math.floor(randomFn() * pool.length);
  return pool[idx] || pool[0] || 'feed';
}

export const STATION4_SETTINGS_BOUNDS = Object.freeze({
  pedagogicalLevel: Object.freeze({ min: 1, max: 3, default: 1 }),
  activeHabitatsCount: Object.freeze({ min: 1, max: 4, default: 2 }),
  objectivesCount: Object.freeze({ min: 1, max: 4, default: 1 }),
  stepsPerTask: Object.freeze({ min: 1, max: 5, default: 2 }),
  microstepsPerStep: Object.freeze({ min: 1, max: 4, default: 1 }),
  microstepsCount: Object.freeze({ min: 1, max: 8, default: 4 }),
  simultaneousNeeds: Object.freeze({ min: 1, max: 4, default: 1 }),
  priorityChangeAfterStep: Object.freeze({ min: 1, max: 3, default: 1 }),
  stepDurationMs: Object.freeze({ min: 3000, max: 60000, default: 12000 }),
  baseCareTimeSec: Object.freeze({ min: 2, max: 60, default: 12 }),
  welfareDecayPerSec: Object.freeze({ min: 0, max: 25, default: 3 }),
  previewDurationMs: Object.freeze({ min: 500, max: 15000, default: 2600 }),
  penaltyValue: Object.freeze({ min: 0, max: 30, default: 5 })
});

const NON_DISTRACTOR_HABITATS = Object.freeze(['turtle', 'clownfish', 'dolphin', 'octopus']);
const DISTRACTOR_HABITATS = Object.freeze(['crab', 'jellyfish']);

export function normalizeStation4Config(rawConfig = {}) {
  const safeRaw = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const pedLevel = Math.max(
    STATION4_SETTINGS_BOUNDS.pedagogicalLevel.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.pedagogicalLevel.max,
      Math.round(Number(safeRaw.pedagogicalLevel ?? safeRaw.level) || 1)
    )
  );

  const basePreset = AQUARIUM_PEDAGOGICAL_LEVELS[pedLevel] || AQUARIUM_PEDAGOGICAL_LEVELS[1];

  const objectivesCount = Math.max(
    STATION4_SETTINGS_BOUNDS.objectivesCount.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.objectivesCount.max,
      Math.round(Number(safeRaw.objectivesCount ?? basePreset.objectivesCount) || basePreset.objectivesCount)
    )
  );

  const stepsPerTask = Math.max(
    STATION4_SETTINGS_BOUNDS.stepsPerTask.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.stepsPerTask.max,
      Math.round(Number(safeRaw.stepsPerTask ?? basePreset.stepsPerTask) || basePreset.stepsPerTask)
    )
  );

  const microstepsPerStep = Math.max(
    STATION4_SETTINGS_BOUNDS.microstepsPerStep.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.microstepsPerStep.max,
      Math.round(Number(safeRaw.microstepsPerStep ?? basePreset.microstepsPerStep) || 1)
    )
  );

  const requestedMicrosteps = Number(safeRaw.microstepsCount ?? safeRaw.stepsCount ?? (objectivesCount * stepsPerTask));
  const microstepsCount = Math.max(
    STATION4_SETTINGS_BOUNDS.microstepsCount.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.microstepsCount.max,
      Math.round(Number.isFinite(requestedMicrosteps) && requestedMicrosteps >= 1 ? requestedMicrosteps : basePreset.microstepsCount)
    )
  );

  const hasDistractors = safeRaw.hasDistractors !== undefined
    ? Boolean(safeRaw.hasDistractors)
    : (safeRaw.distractorsEnabled !== undefined ? Boolean(safeRaw.distractorsEnabled) : basePreset.distractorsEnabled);

  const simultaneousNeeds = Math.max(
    STATION4_SETTINGS_BOUNDS.simultaneousNeeds.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.simultaneousNeeds.max,
      Math.round(Number(safeRaw.simultaneousNeeds ?? basePreset.simultaneousNeeds) || 1)
    )
  );

  const priorityChangeEnabled = safeRaw.priorityChangeEnabled !== undefined
    ? Boolean(safeRaw.priorityChangeEnabled)
    : basePreset.priorityChangeEnabled;

  const rawAfterStep = Math.round(Number(safeRaw.priorityChangeAfterStep ?? basePreset.priorityChangeAfterStep) || 1);
  const priorityChangeAfterStep = Math.max(1, Math.min(2, rawAfterStep));

  const validStrategies = Object.values(PRIORITY_CHANGE_STRATEGIES);
  const priorityChangeStrategy = validStrategies.includes(safeRaw.priorityChangeStrategy)
    ? safeRaw.priorityChangeStrategy
    : basePreset.priorityChangeStrategy;

  const trainingEvaluationMode = safeRaw.trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION
    ? TRAINING_EVALUATION_MODES.EVALUATION
    : TRAINING_EVALUATION_MODES.TRAINING;

  const validVisibilities = Object.values(INSTRUCTION_VISIBILITY_MODES);
  let instructionVisibility = validVisibilities.includes(safeRaw.instructionVisibility)
    ? safeRaw.instructionVisibility
    : basePreset.instructionVisibility;

  if (trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION && !safeRaw.instructionVisibility) {
    instructionVisibility = INSTRUCTION_VISIBILITY_MODES.MINIMAL;
  }

  const allowHelpInEvaluation = Boolean(safeRaw.allowHelpInEvaluation);
  const helpEnabled = trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION
    ? Boolean(safeRaw.helpEnabled && allowHelpInEvaluation)
    : (safeRaw.helpEnabled !== undefined ? Boolean(safeRaw.helpEnabled) : basePreset.helpEnabled);

  const stepDurationMs = Math.max(
    STATION4_SETTINGS_BOUNDS.stepDurationMs.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.stepDurationMs.max,
      Math.round(Number(safeRaw.stepDurationMs ?? basePreset.stepDurationMs) || basePreset.stepDurationMs)
    )
  );

  const previewDurationMs = Math.max(
    STATION4_SETTINGS_BOUNDS.previewDurationMs.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.previewDurationMs.max,
      Math.round(Number(safeRaw.previewDurationMs ?? basePreset.previewDurationMs) || basePreset.previewDurationMs)
    )
  );

  const baseCareTimeSec = Math.max(
    STATION4_SETTINGS_BOUNDS.baseCareTimeSec.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.baseCareTimeSec.max,
      Math.round(Number(safeRaw.baseCareTimeSec ?? basePreset.baseCareTimeSec) || basePreset.baseCareTimeSec || 12)
    )
  );

  const rawDecayNum = Number(safeRaw.welfareDecayPerSec ?? basePreset.welfareDecayPerSec);
  const welfareDecayPerSec = Math.max(
    STATION4_SETTINGS_BOUNDS.welfareDecayPerSec.min,
    Math.min(
      STATION4_SETTINGS_BOUNDS.welfareDecayPerSec.max,
      Math.round(Number.isFinite(rawDecayNum) ? rawDecayNum : (basePreset.welfareDecayPerSec ?? 3))
    )
  );

  let selectedMainHabitats = Array.isArray(safeRaw.activeSpecies)
    ? safeRaw.activeSpecies.filter((s) => NON_DISTRACTOR_HABITATS.includes(s))
    : [];
  if (selectedMainHabitats.length === 0) {
    selectedMainHabitats = NON_DISTRACTOR_HABITATS.slice(0, basePreset.activeHabitatsCount);
  }

  const activeSpecies = hasDistractors
    ? Array.from(new Set([...selectedMainHabitats, ...DISTRACTOR_HABITATS]))
    : [...selectedMainHabitats];

  const coherentToolsSet = new Set();
  selectedMainHabitats.forEach((spId) => {
    const prof = AQUARIUM_HABITAT_PROFILES[spId];
    if (prof) prof.validCares.forEach((t) => coherentToolsSet.add(t));
  });
  let activeTools = Array.isArray(safeRaw.activeTools) && safeRaw.activeTools.length > 0
    ? safeRaw.activeTools.filter((t) => coherentToolsSet.has(t))
    : Array.from(coherentToolsSet);
  if (activeTools.length === 0) {
    activeTools = Array.from(coherentToolsSet);
  }

  const rawPenalties = safeRaw.penalties && typeof safeRaw.penalties === 'object'
    ? safeRaw.penalties
    : {};
  const scalarPenalty = safeRaw.errorPenalty !== undefined ? Number(safeRaw.errorPenalty) : undefined;

  const clampPenalty = (val, fallback) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(
      STATION4_SETTINGS_BOUNDS.penaltyValue.min,
      Math.min(STATION4_SETTINGS_BOUNDS.penaltyValue.max, Math.round(num))
    );
  };

  const penalties = Object.freeze({
    incorrect: clampPenalty(rawPenalties.incorrect ?? scalarPenalty, DEFAULT_AQUARIUM_PENALTIES.incorrect),
    repetition: clampPenalty(rawPenalties.repetition ?? scalarPenalty, DEFAULT_AQUARIUM_PENALTIES.repetition),
    updatingError: clampPenalty(rawPenalties.updatingError ?? scalarPenalty, DEFAULT_AQUARIUM_PENALTIES.updatingError),
    omission: clampPenalty(rawPenalties.omission ?? scalarPenalty, DEFAULT_AQUARIUM_PENALTIES.omission)
  });

  const legacyPhase = safeRaw.legacyPhase
    ? Math.max(1, Math.min(4, Number(safeRaw.legacyPhase)))
    : mapPedagogicalLevelToLegacyPhase(pedLevel, hasDistractors);

  return Object.freeze({
    pedagogicalLevel: pedLevel,
    legacyPhase,
    name: basePreset.name,
    badge: basePreset.badge,
    description: basePreset.description,
    defaultMissionId: safeRaw.defaultMissionId || basePreset.defaultMissionId,
    activeHabitatsCount: selectedMainHabitats.length,
    activeSpecies: Object.freeze(activeSpecies),
    activeTools: Object.freeze(activeTools),
    objectivesCount,
    stepsPerTask,
    microstepsPerStep,
    microstepsCount,
    stepsCount: microstepsCount,
    roundsGoal: Math.max(1, Math.min(6, Math.round(Number(safeRaw.roundsGoal ?? basePreset.roundsGoal) || 1))),
    hasDistractors,
    distractorsEnabled: hasDistractors,
    simultaneousNeeds,
    simultaneityEnabled: simultaneousNeeds > 1,
    priorityChangeEnabled,
    priorityChangeAfterStep,
    priorityChangeStrategy,
    priorityChangeTiming: safeRaw.priorityChangeTiming || 'PRE_EXECUTION',
    instructionVisibility,
    helpEnabled,
    allowHelpInEvaluation,
    previewDurationMs,
    stepDurationMs,
    baseCareTimeSec,
    welfareDecayPerSec,
    penalties,
    trainingEvaluationMode
  });
}

export const DEFAULT_STATION4_CONFIG = normalizeStation4Config({});
