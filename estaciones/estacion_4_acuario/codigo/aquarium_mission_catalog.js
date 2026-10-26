/**
 * Neuroaventura — Estación 4: Parque Acuario Marino
 * Archivo: codigo/aquarium_mission_catalog.js
 *
 * Catálogo declarativo de misiones jerárquicas con estructura:
 *   Mission
 *    └── Objective (`objectives[]`)
 *         └── Task (`tasks[]`)
 *              └── Microstep (`microsteps[]` / `microSteps[]`)
 */

import {
  AQUARIUM_ACTIONS_CATALOG,
  AQUARIUM_HABITAT_PROFILES,
  PRIORITY_CHANGE_STRATEGIES
} from './aquarium_station4_config.js';

export const AQUARIUM_MISSIONS_CATALOG = Object.freeze({
  /**
   * Nivel 1 — Guiado (Misión Piloto): Preparar y alimentar el Arrecife de Peces Payaso
   */
  mission_lvl1_clownfish_reef: Object.freeze({
    id: 'mission_lvl1_clownfish_reef',
    pedagogicalLevel: 1,
    level: 1,
    phase: 1,
    title: 'Preparar y alimentar el Arrecife de Peces Payaso',
    badge: '🎯 Misión Nivel 1',
    objective: 'Inspecciona el Arrecife Payaso, limpia las algas del cristal coralino, alimenta a los peces payaso y verifica su bienestar.',
    narrativeIntro: '¡Bienvenido al Parque Acuario Marino! Los peces payaso acaban de despertar en el Tanque Coralino.',
    activeSpecies: Object.freeze(['turtle', 'clownfish']),
    activeTools: Object.freeze(['scan', 'brush', 'feed']),
    previewDurationMs: 2200,
    stepDurationMs: 16000,
    priorityChangeEnabled: false,
    initialEnclosureConditions: Object.freeze({
      clownfish: Object.freeze({
        algaeLevel: 1,
        hungerLevel: 1,
        inspected: false,
        verified: false
      }),
      turtle: Object.freeze({
        algaeLevel: 0,
        hungerLevel: 0,
        inspected: true,
        verified: true
      })
    }),
    objectives: Object.freeze([
      Object.freeze({
        id: 'obj_1_clownfish_care',
        order: 1,
        title: 'Atender a los peces payaso en el Tanque Coralino',
        targetHabitat: 'clownfish',
        tasks: Object.freeze([
          Object.freeze({
            id: 'task_1_diagnose',
            order: 1,
            title: '1. Observar el estado del recinto',
            description: 'Diagnostica qué necesita el Arrecife de Peces Payaso antes de intervenir.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_1_inspect_reef',
                order: 1,
                type: 'INSPECTION',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'scan',
                tool: 'scan',
                needId: 'INSPECTION',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'scan',
                  expectedStateChange: Object.freeze({ inspected: true })
                }),
                title: 'Revisar el Arrecife Payaso',
                instruction: 'Elige la Libreta de Biólogo (📋) y toca el Arrecife Payaso (🐠) para observar su estado.',
                hint: 'Elige la Libreta de Biólogo (📋) en la bandeja inferior y toca el Arrecife Payaso (🐠).',
                successFeedback: '📋 ¡Observación lista! Detectaste algas en el cristal y a los peces payaso con apetito.',
                failureFeedback: 'Antes de intervenir en el arrecife, usa la Libreta de Biólogo (📋) sobre los Peces Payaso (🐠).'
              })
            ])
          }),
          Object.freeze({
            id: 'task_2_prepare_habitat',
            order: 2,
            title: '2. Acondicionar y preparar el hábitat',
            description: 'Deja el cristal libre de algas para que el alimento se mantenga limpio en el agua.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_2_clean_reef',
                order: 2,
                type: 'CLEANING',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'brush',
                tool: 'brush',
                needId: 'CLEANING',
                prerequisites: Object.freeze(['ms_1_inspect_reef']),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'brush',
                  expectedStateChange: Object.freeze({ algaeLevel: 0 })
                }),
                title: 'Limpiar el cristal del arrecife',
                instruction: 'Selecciona el Cepillo de Estanque (🧽) y limpia las algas del Arrecife Payaso (🐠).',
                hint: 'Selecciona el Cepillo de Estanque (🧽) y pásalo por el Arrecife Payaso (🐠) para quitar las algas.',
                successFeedback: '🧽 ¡Cristal impecable! El agua coralina quedó clara y lista para la comida.',
                failureFeedback: 'El cristal aún tiene algas. Usa primero el Cepillo de Estanque (🧽) en el Arrecife Payaso (🐠).'
              })
            ])
          }),
          Object.freeze({
            id: 'task_3_feed_and_verify',
            order: 3,
            title: '3. Alimentar y verificar el bienestar',
            description: 'Entrega la ración fresca a los peces payaso y confirma que el arrecife quede en calma.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_3_feed_clownfish',
                order: 3,
                type: 'FEEDING',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'feed',
                tool: 'feed',
                needId: 'FEEDING',
                prerequisites: Object.freeze(['ms_2_clean_reef']),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'feed',
                  expectedStateChange: Object.freeze({ hungerLevel: 0 })
                }),
                title: 'Alimentar a los peces payaso',
                instruction: 'Selecciona el Pescado Fresco (🐟) y alimenta al Arrecife Payaso (🐠).',
                hint: 'Selecciona el Pescado Fresco (🐟) y toca el Arrecife Payaso (🐠).',
                successFeedback: '🐟 ¡Peces payaso alimentados! Se acercan al alimento y sueltan burbujas alegres.',
                failureFeedback: 'Para alimentar al arrecife necesitas elegir Pescado Fresco (🐟) y tocar Peces Payaso (🐠).'
              }),
              Object.freeze({
                id: 'ms_4_verify_reef',
                order: 4,
                type: 'INSPECTION',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'scan',
                tool: 'scan',
                needId: 'INSPECTION',
                prerequisites: Object.freeze(['ms_3_feed_clownfish']),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'scan',
                  expectedStateChange: Object.freeze({ verified: true })
                }),
                title: 'Verificar el resultado en la libreta',
                instruction: 'Usa la Libreta de Biólogo (📋) en el Arrecife Payaso (🐠) para confirmar que todo quedó en orden.',
                hint: 'Usa de nuevo la Libreta de Biólogo (📋) en el Arrecife Payaso (🐠) para confirmar el cuidado.',
                successFeedback: '🌟 ¡Verificación completa! El Arrecife de Peces Payaso quedó limpio, nutrido y verificado.',
                failureFeedback: 'Confirma el estado final usando la Libreta de Biólogo (📋) sobre Peces Payaso (🐠).'
              })
            ])
          })
        ])
      })
    ])
  }),

  /**
   * Nivel 2 — Autónomo: Coordinación Multi-Hábitat en Laguna Costera y Arrecife Payaso
   */
  mission_lvl2_coastal_lagoon: Object.freeze({
    id: 'mission_lvl2_coastal_lagoon',
    pedagogicalLevel: 2,
    level: 2,
    phase: 2,
    title: 'Coordinación Multi-Hábitat en la Laguna Costera',
    badge: '🧭 Misión Nivel 2',
    objective: 'Revisa y acondiciona la Laguna de Tortugas y luego alimenta también al Arrecife de Peces Payaso.',
    narrativeIntro: '¡Avanzamos al Nivel Autónomo! Atiende la Laguna de Tortugas y el Arrecife Payaso en secuencia.',
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin']),
    activeTools: Object.freeze(['feed', 'brush', 'scan', 'medicine']),
    previewDurationMs: 2800,
    stepDurationMs: 12000,
    priorityChangeEnabled: false,
    initialEnclosureConditions: Object.freeze({
      turtle: Object.freeze({ algaeLevel: 1, hungerLevel: 1, inspected: false, verified: false }),
      clownfish: Object.freeze({ algaeLevel: 0, hungerLevel: 1, inspected: true, verified: false }),
      dolphin: Object.freeze({ algaeLevel: 0, hungerLevel: 0, inspected: true, verified: true })
    }),
    objectives: Object.freeze([
      Object.freeze({
        id: 'obj_lvl2_turtle',
        order: 1,
        title: 'Acondicionar y nutrir la Laguna de Tortugas',
        targetHabitat: 'turtle',
        tasks: Object.freeze([
          Object.freeze({
            id: 'task_lvl2_turtle_care',
            order: 1,
            title: '1. Revisar, limpiar y alimentar a la Tortuga Verde',
            description: 'Observa el estanque costero, limpia las algas y alimenta a la tortuga.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_lvl2_1_scan_turtle',
                order: 1,
                type: 'INSPECTION',
                target: 'turtle',
                species: 'turtle',
                requiredAction: 'scan',
                tool: 'scan',
                needId: 'INSPECTION',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'turtle',
                  requiredAction: 'scan',
                  expectedStateChange: Object.freeze({ inspected: true })
                }),
                title: 'Revisar Laguna de Tortugas',
                instruction: 'Usa la Libreta de Biólogo (📋) para revisar la Laguna de Tortugas (🐢).',
                hint: 'Usa la Libreta de Biólogo (📋) en la Laguna de Tortugas (🐢).',
                successFeedback: '📋 ¡Revisión completada! El estanque de la tortuga necesita limpieza y comida.',
                failureFeedback: 'Usa primero la Libreta de Biólogo (📋) en la Laguna de Tortugas (🐢).'
              }),
              Object.freeze({
                id: 'ms_lvl2_2_clean_turtle',
                order: 2,
                type: 'CLEANING',
                target: 'turtle',
                species: 'turtle',
                requiredAction: 'brush',
                tool: 'brush',
                needId: 'CLEANING',
                prerequisites: Object.freeze(['ms_lvl2_1_scan_turtle']),
                completionCondition: Object.freeze({
                  target: 'turtle',
                  requiredAction: 'brush',
                  expectedStateChange: Object.freeze({ algaeLevel: 0 })
                }),
                title: 'Limpiar la Laguna de Tortugas',
                instruction: 'Usa el Cepillo de Estanque (🧽) en la Laguna de Tortugas (🐢).',
                hint: 'Usa el Cepillo de Estanque (🧽) en la Laguna de Tortugas (🐢).',
                successFeedback: '🧽 ¡Laguna de Tortugas limpia y clara!',
                failureFeedback: 'Aplica el Cepillo de Estanque (🧽) en la Laguna de Tortugas (🐢).'
              }),
              Object.freeze({
                id: 'ms_lvl2_3_feed_turtle',
                order: 3,
                type: 'FEEDING',
                target: 'turtle',
                species: 'turtle',
                requiredAction: 'feed',
                tool: 'feed',
                needId: 'FEEDING',
                prerequisites: Object.freeze(['ms_lvl2_2_clean_turtle']),
                completionCondition: Object.freeze({
                  target: 'turtle',
                  requiredAction: 'feed',
                  expectedStateChange: Object.freeze({ hungerLevel: 0, verified: true })
                }),
                title: 'Alimentar a la Tortuga Verde',
                instruction: 'Usa Pescado Fresco (🐟) en la Laguna de Tortugas (🐢).',
                hint: 'Usa Pescado Fresco (🐟) en la Laguna de Tortugas (🐢).',
                successFeedback: '🐟 ¡La Tortuga Verde se acerca nadando y come con gusto!',
                failureFeedback: 'Usa Pescado Fresco (🐟) en la Laguna de Tortugas (🐢).'
              })
            ])
          })
        ])
      }),
      Object.freeze({
        id: 'obj_lvl2_clownfish',
        order: 2,
        title: 'Nutrir el Arrecife de Peces Payaso',
        targetHabitat: 'clownfish',
        tasks: Object.freeze([
          Object.freeze({
            id: 'task_lvl2_clownfish_feed',
            order: 2,
            title: '2. Alimentar a los Peces Payaso',
            description: 'Completa la nutrición matutina en el Tanque Coralino.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_lvl2_4_feed_clownfish',
                order: 4,
                type: 'FEEDING',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'feed',
                tool: 'feed',
                needId: 'FEEDING',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'feed',
                  expectedStateChange: Object.freeze({ hungerLevel: 0, verified: true })
                }),
                title: 'Alimentar al Arrecife Payaso',
                instruction: 'Usa Pescado Fresco (🐟) en el Arrecife Payaso (🐠).',
                hint: 'Usa Pescado Fresco (🐟) en el Arrecife Payaso (🐠).',
                successFeedback: '🐠 ¡Arrecife Payaso nutrido y verificado!',
                failureFeedback: 'Usa Pescado Fresco (🐟) en el Arrecife Payaso (🐠).'
              })
            ])
          })
        ])
      })
    ])
  }),

  /**
   * Nivel 3 — Flexible: Operativo Pelágico y Cambio de Prioridad en Ejecución
   */
  mission_lvl3_pelagic_updating: Object.freeze({
    id: 'mission_lvl3_pelagic_updating',
    pedagogicalLevel: 3,
    level: 3,
    phase: 3,
    title: 'Operativo Pelágico y Actualización de Prioridad',
    badge: '⚡ Misión Nivel 3',
    objective: 'Atiende la Bahía de Delfines y adapta tu orden de cuidado si megafonía anuncia una urgencia en otro recinto.',
    narrativeIntro: '¡Nivel Flexible! Atiende los hábitats activos y reorganiza tu secuencia cuando suene la alerta de prioridad.',
    activeSpecies: Object.freeze(['turtle', 'clownfish', 'dolphin', 'octopus', 'crab', 'jellyfish']),
    activeTools: Object.freeze(['feed', 'brush', 'medicine', 'scan', 'net']),
    previewDurationMs: 3200,
    stepDurationMs: 11000,
    priorityChangeEnabled: true,
    priorityChangeAfterStep: 1,
    priorityChangeStrategy: PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT,
    priorityChangeConfig: Object.freeze({
      id: 'pc_lvl3_turtle_urgent',
      enabled: true,
      afterStep: 1,
      strategy: PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT,
      targetSpecies: 'turtle',
      message: '🚨 ¡PRIORIDAD! La Laguna de Tortugas requiere sus vitaminas (🩺) de inmediato antes de limpiar el Arrecife Payaso.'
    }),
    initialEnclosureConditions: Object.freeze({
      dolphin: Object.freeze({ algaeLevel: 0, hungerLevel: 0, inspected: false, verified: false }),
      clownfish: Object.freeze({ algaeLevel: 1, hungerLevel: 0, inspected: true, verified: false }),
      turtle: Object.freeze({ algaeLevel: 0, hungerLevel: 0, inspected: true, verified: false })
    }),
    objectives: Object.freeze([
      Object.freeze({
        id: 'obj_lvl3_dolphin',
        order: 1,
        title: 'Chequeo de la Bahía de Delfines',
        targetHabitat: 'dolphin',
        tasks: Object.freeze([
          Object.freeze({
            id: 'task_lvl3_dolphin_scan',
            order: 1,
            title: '1. Revisar la Bahía de Delfines',
            description: 'Inspecciona el estado inicial del Delfín Saltarín.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_lvl3_1_scan_dolphin',
                order: 1,
                type: 'INSPECTION',
                target: 'dolphin',
                species: 'dolphin',
                requiredAction: 'scan',
                tool: 'scan',
                needId: 'INSPECTION',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'dolphin',
                  requiredAction: 'scan',
                  expectedStateChange: Object.freeze({ inspected: true, verified: true })
                }),
                title: 'Revisar Bahía de Delfines',
                instruction: 'Usa la Libreta de Biólogo (📋) en la Bahía de Delfines (🐬).',
                hint: 'Usa la Libreta de Biólogo (📋) en la Bahía de Delfines (🐬).',
                successFeedback: '🐬 ¡Chequeo de la Bahía de Delfines completado!',
                failureFeedback: 'Usa la Libreta de Biólogo (📋) en la Bahía de Delfines (🐬).'
              })
            ])
          })
        ])
      }),
      Object.freeze({
        id: 'obj_lvl3_flexible_care',
        order: 2,
        title: 'Mantenimiento flexible de Arrecife y Laguna',
        targetHabitat: 'turtle',
        tasks: Object.freeze([
          Object.freeze({
            id: 'task_lvl3_flexible_steps',
            order: 2,
            title: '2. Atender recintos según la prioridad vigente',
            description: 'Limpia el Arrecife Payaso y aplica vitaminas en la Laguna de Tortugas.',
            microsteps: Object.freeze([
              Object.freeze({
                id: 'ms_lvl3_2_clean_clownfish',
                order: 2,
                type: 'CLEANING',
                target: 'clownfish',
                species: 'clownfish',
                requiredAction: 'brush',
                tool: 'brush',
                needId: 'CLEANING',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'clownfish',
                  requiredAction: 'brush',
                  expectedStateChange: Object.freeze({ algaeLevel: 0, verified: true })
                }),
                title: 'Limpiar Arrecife Payaso',
                instruction: 'Usa el Cepillo de Estanque (🧽) en el Arrecife Payaso (🐠).',
                hint: 'Usa el Cepillo de Estanque (🧽) en el Arrecife Payaso (🐠).',
                successFeedback: '🐠 ¡Arrecife Payaso limpio y reluciente!',
                failureFeedback: 'Usa el Cepillo de Estanque (🧽) en el Arrecife Payaso (🐠).'
              }),
              Object.freeze({
                id: 'ms_lvl3_3_medicine_turtle',
                order: 3,
                type: 'MEDICAL',
                target: 'turtle',
                species: 'turtle',
                requiredAction: 'medicine',
                tool: 'medicine',
                needId: 'MEDICAL',
                prerequisites: Object.freeze([]),
                completionCondition: Object.freeze({
                  target: 'turtle',
                  requiredAction: 'medicine',
                  expectedStateChange: Object.freeze({ vitalityBoost: true, verified: true })
                }),
                title: 'Aplicar vitaminas en Laguna de Tortugas',
                instruction: 'Usa el Kit de Vitaminas (🩺) en la Laguna de Tortugas (🐢).',
                hint: 'Usa el Kit de Vitaminas (🩺) en la Laguna de Tortugas (🐢).',
                successFeedback: '🐢 ¡La Tortuga Verde recibió sus vitaminas a tiempo!',
                failureFeedback: 'Usa el Kit de Vitaminas (🩺) en la Laguna de Tortugas (🐢).'
              })
            ])
          })
        ])
      })
    ])
  })
});

export const AQUARIUM_HABITAT_LEVELS_BLUEPRINT = Object.freeze([
  Object.freeze({
    level: 1,
    pedagogicalLevel: 1,
    name: 'Nivel 1: Cuidado Guiado del Arrecife',
    status: 'IMPLEMENTED',
    defaultMissionId: 'mission_lvl1_clownfish_reef',
    legacyPhases: Object.freeze([1]),
    hasAlarmUpdating: false,
    hasDistractors: false
  }),
  Object.freeze({
    level: 2,
    pedagogicalLevel: 2,
    name: 'Nivel 2: Rutina Multi-Hábitat y Coordinación',
    status: 'IMPLEMENTED',
    defaultMissionId: 'mission_lvl2_coastal_lagoon',
    legacyPhases: Object.freeze([2]),
    hasAlarmUpdating: false,
    hasDistractors: false
  }),
  Object.freeze({
    level: 3,
    pedagogicalLevel: 3,
    name: 'Nivel 3: Emergencias de Megafonía y Control de Interferencia',
    status: 'IMPLEMENTED',
    defaultMissionId: 'mission_lvl3_pelagic_updating',
    legacyPhases: Object.freeze([3, 4]),
    hasAlarmUpdating: true,
    hasDistractors: true
  })
]);

export function getDefaultMissionForPedagogicalLevel(pedagogicalLevel = 1) {
  const lvl = Math.max(1, Math.min(3, Math.round(Number(pedagogicalLevel) || 1)));
  if (lvl === 1) return AQUARIUM_MISSIONS_CATALOG.mission_lvl1_clownfish_reef;
  if (lvl === 2) return AQUARIUM_MISSIONS_CATALOG.mission_lvl2_coastal_lagoon;
  return AQUARIUM_MISSIONS_CATALOG.mission_lvl3_pelagic_updating;
}

/**
 * Valida y normaliza una configuración de misión jerárquica:
 *   Mission ➔ Objective (`objectives[]`) ➔ Task (`tasks[]`) ➔ Microstep (`microsteps[]` / `microSteps[]`)
 */
export function validateMissionConfig(missionConfig) {
  const errors = [];
  if (!missionConfig || typeof missionConfig !== 'object') {
    return { valid: false, errors: ['La configuración de misión debe ser un objeto válido.'], normalized: null };
  }

  if (typeof missionConfig.id !== 'string' || !missionConfig.id.trim()) {
    errors.push('La misión requiere un identificador "id" estable y no vacío.');
  }
  if (typeof missionConfig.title !== 'string' || !missionConfig.title.trim()) {
    errors.push('La misión requiere un título "title" no vacío.');
  }

  let rawObjectives = [];
  if (Array.isArray(missionConfig.objectives) && missionConfig.objectives.length > 0) {
    rawObjectives = missionConfig.objectives;
  } else if (Array.isArray(missionConfig.tasks) && missionConfig.tasks.length > 0) {
    rawObjectives = [
      {
        id: `${missionConfig.id || 'mission'}_obj_1`,
        order: 1,
        title: missionConfig.objective || missionConfig.title || 'Objetivo Principal',
        tasks: missionConfig.tasks
      }
    ];
  } else {
    errors.push('La misión debe definir al menos un objetivo ("objectives") o una tarea ("tasks").');
  }

  const seenMicrostepIds = new Set();
  const normalizedObjectives = [];
  const normalizedTasks = [];
  const flatMicroSteps = [];

  rawObjectives.forEach((obj, objIdx) => {
    if (!obj || typeof obj !== 'object') {
      errors.push(`El objetivo en índice ${objIdx} es inválido.`);
      return;
    }
    const objId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `obj_${objIdx + 1}`;
    const objTitle = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : `Objetivo ${objIdx + 1}`;

    if (!Array.isArray(obj.tasks) || obj.tasks.length === 0) {
      errors.push(`El objetivo "${objId}" debe incluir al menos una tarea en "tasks".`);
      return;
    }

    const objNormalizedTasks = [];

    obj.tasks.forEach((task, tIdx) => {
      if (!task || typeof task !== 'object') {
        errors.push(`La tarea en índice ${tIdx} del objetivo "${objId}" es inválida.`);
        return;
      }
      if (!task.id || typeof task.title !== 'string' || !task.title.trim()) {
        errors.push(`La tarea en índice ${tIdx} del objetivo "${objId}" requiere "id" y "title".`);
      }

      const rawMicrosteps = Array.isArray(task.microsteps)
        ? task.microsteps
        : (Array.isArray(task.microSteps) ? task.microSteps : []);

      if (rawMicrosteps.length === 0) {
        errors.push(`La tarea "${task.id || tIdx}" debe contener al menos un micropaso en "microsteps" o "microSteps".`);
        return;
      }

      const taskMicrosteps = [];

      rawMicrosteps.forEach((ms, mIdx) => {
        if (!ms || typeof ms !== 'object') {
          errors.push(`Micropaso inválido en tarea "${task.id || tIdx}" (índice ${mIdx}).`);
          return;
        }
        if (!ms.id || typeof ms.id !== 'string' || !ms.id.trim()) {
          errors.push(`El micropaso ${mIdx} de "${task.id || tIdx}" requiere un "id" válido.`);
        } else if (seenMicrostepIds.has(ms.id)) {
          errors.push(`Identificador de micropaso duplicado: "${ms.id}".`);
        } else {
          seenMicrostepIds.add(ms.id);
        }

        const targetSpecies = ms.target || ms.species;
        const rawAction = typeof ms.requiredAction === 'object' && ms.requiredAction !== null
          ? ms.requiredAction.tool
          : (ms.requiredAction || ms.tool);

        const sp = AQUARIUM_HABITAT_PROFILES[targetSpecies];
        if (!sp) {
          errors.push(`Hábitat/especie inexistente "${targetSpecies}" en micropaso "${ms.id || mIdx}".`);
        } else if (sp.isDistractor) {
          errors.push(`El hábitat "${targetSpecies}" es un distractor y no puede ser objetivo de cuidado en "${ms.id || mIdx}".`);
        }

        const actionDef = AQUARIUM_ACTIONS_CATALOG[rawAction];
        if (!actionDef) {
          errors.push(`Acción/herramienta inexistente "${rawAction}" en micropaso "${ms.id || mIdx}".`);
        } else if (ms.needId && ms.needId !== actionDef.needId) {
          errors.push(`Inconsistencia necesidad-herramienta en "${ms.id}": needId "${ms.needId}" no coincide con "${rawAction}" (${actionDef.needId}).`);
        }

        const prereqs = Array.isArray(ms.prerequisites) ? [...ms.prerequisites] : [];
        const expectedStateChange = (ms.completionCondition && ms.completionCondition.expectedStateChange)
          ? { ...ms.completionCondition.expectedStateChange }
          : (ms.expectedStateChange ? { ...ms.expectedStateChange } : {});

        const normalizedMs = {
          id: ms.id,
          order: flatMicroSteps.length + 1,
          objectiveId: objId,
          objectiveTitle: objTitle,
          taskId: task.id,
          taskTitle: task.title,
          type: ms.type || (actionDef ? actionDef.needId : 'HABITAT_CARE'),
          target: targetSpecies,
          species: targetSpecies,
          requiredAction: rawAction,
          tool: rawAction,
          needId: actionDef ? actionDef.needId : ms.needId,
          actionName: actionDef ? actionDef.actionName : (ms.actionName || ''),
          badgeText: actionDef ? actionDef.badgeText : '',
          compactBadge: actionDef ? actionDef.compactBadge : '',
          pillText: actionDef ? actionDef.pillText : '',
          compactLabel: actionDef ? actionDef.compactLabel : '',
          icon: actionDef ? actionDef.icon : '🐠',
          prerequisites: prereqs,
          completionCondition: {
            target: targetSpecies,
            requiredAction: rawAction,
            expectedStateChange
          },
          expectedStateChange,
          title: ms.title || (actionDef && sp ? `${actionDef.actionName} ${sp.name}` : ''),
          instruction: ms.instruction || (actionDef && sp ? `${actionDef.icon} ${actionDef.actionName} → ${sp.emoji} ${sp.shortName}` : ''),
          hint: ms.hint || (actionDef && sp ? `Selecciona ${actionDef.name} y toca ${sp.name}.` : ''),
          successFeedback: ms.successFeedback || (actionDef && sp ? `${actionDef.icon} ¡${sp.name} recibió ${actionDef.actionName.toLowerCase()}!` : ''),
          failureFeedback: ms.failureFeedback || (actionDef && sp ? `Usa ${actionDef.name} en ${sp.name}.` : '')
        };

        taskMicrosteps.push(normalizedMs);
        flatMicroSteps.push(normalizedMs);
      });

      const normalizedTask = {
        id: task.id,
        order: Number(task.order) || normalizedTasks.length + 1,
        objectiveId: objId,
        objectiveTitle: objTitle,
        title: task.title,
        description: task.description || '',
        microsteps: taskMicrosteps,
        microSteps: taskMicrosteps
      };

      objNormalizedTasks.push(normalizedTask);
      normalizedTasks.push(normalizedTask);
    });

    normalizedObjectives.push({
      id: objId,
      order: Number(obj.order) || objIdx + 1,
      title: objTitle,
      description: obj.description || '',
      targetHabitat: obj.targetHabitat || (objNormalizedTasks[0]?.microSteps[0]?.target || 'clownfish'),
      tasks: objNormalizedTasks
    });
  });

  const priorIds = new Set();
  for (const ms of flatMicroSteps) {
    for (const prereqId of ms.prerequisites) {
      if (!seenMicrostepIds.has(prereqId)) {
        errors.push(`El micropaso "${ms.id}" declara un prerrequisito inexistente: "${prereqId}".`);
      } else if (!priorIds.has(prereqId)) {
        errors.push(`El micropaso "${ms.id}" declara un prerrequisito posterior o cíclico: "${prereqId}".`);
      }
    }
    if (ms.id) priorIds.add(ms.id);
  }

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  const activeSpecies = Array.isArray(missionConfig.activeSpecies) && missionConfig.activeSpecies.length > 0
    ? missionConfig.activeSpecies.filter((s) => Boolean(AQUARIUM_HABITAT_PROFILES[s]))
    : Array.from(new Set(flatMicroSteps.map((m) => m.species)));

  const activeTools = Array.isArray(missionConfig.activeTools) && missionConfig.activeTools.length > 0
    ? missionConfig.activeTools.filter((t) => Boolean(AQUARIUM_ACTIONS_CATALOG[t]))
    : Array.from(new Set(flatMicroSteps.map((m) => m.tool)));

  const pedLevel = Math.max(1, Math.min(3, Number(missionConfig.pedagogicalLevel ?? missionConfig.level) || 1));
  const legPhase = Math.max(1, Math.min(4, Number(missionConfig.phase ?? missionConfig.level) || pedLevel));

  const pcEnabled = Boolean(missionConfig.priorityChangeEnabled || missionConfig.priorityChangeConfig?.enabled);
  const pcAfterStep = Math.max(1, Number(missionConfig.priorityChangeAfterStep ?? missionConfig.priorityChangeConfig?.afterStep) || 1);
  const pcStrategy = missionConfig.priorityChangeStrategy
    || missionConfig.priorityChangeConfig?.strategy
    || PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT;

  return {
    valid: true,
    errors: [],
    normalized: {
      id: missionConfig.id.trim(),
      pedagogicalLevel: pedLevel,
      level: pedLevel,
      phase: legPhase,
      title: missionConfig.title.trim(),
      badge: missionConfig.badge || `🎯 Misión Nivel ${pedLevel}`,
      objective: missionConfig.objective || normalizedObjectives[0]?.title || missionConfig.title.trim(),
      narrativeIntro: missionConfig.narrativeIntro || '',
      activeSpecies,
      activeTools,
      previewDurationMs: Math.max(200, Number(missionConfig.previewDurationMs) || 2200),
      stepDurationMs: Math.max(1000, Number(missionConfig.stepDurationMs) || 16000),
      priorityChangeEnabled: pcEnabled,
      priorityChangeAfterStep: pcAfterStep,
      priorityChangeStrategy: pcStrategy,
      priorityChangeConfig: {
        id: missionConfig.priorityChangeConfig?.id || `pc_${missionConfig.id.trim()}`,
        enabled: pcEnabled,
        afterStep: pcAfterStep,
        strategy: pcStrategy,
        targetSpecies: missionConfig.priorityChangeConfig?.targetSpecies || null,
        message: missionConfig.priorityChangeConfig?.message || null
      },
      initialEnclosureConditions: missionConfig.initialEnclosureConditions || {},
      objectives: normalizedObjectives,
      tasks: normalizedTasks,
      flatMicroSteps
    }
  };
}
