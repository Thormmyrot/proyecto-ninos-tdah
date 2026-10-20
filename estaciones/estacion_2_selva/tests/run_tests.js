/**
 * Runner local de pruebas para Estación 2: Selva de los Animales (Memoria Secuencial Auditiva)
 * Ejecuta la suite determinista y la prueba de flujo e2e en Node.js
 */

console.log('🦜 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 2 (Selva)...\n');

await import('./animals_model_deterministic.test.js');
await import('./animals_e2e_flow.test.js');
await import('./animals_calibration.test.js');
