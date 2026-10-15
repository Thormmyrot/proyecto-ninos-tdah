/**
 * Runner local de pruebas para Estación 3: Ambulancia Ecológica / Ruta de Rescate (Stop-Signal Task)
 * Ejecuta la suite determinista en Node.js
 */

console.log('🚑 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 3 (Ruta de Rescate)...\n');

await import('./rescue_model_deterministic.test.js');
