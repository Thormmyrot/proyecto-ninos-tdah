/**
 * Runner local de pruebas para Estación 4: Hospital de Fauna Marina / Acuario (N-Back / Updating)
 * Ejecuta la suite determinista en Node.js
 */

console.log('🐠 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 4 (Acuario Marino)...\n');

await import('./aquarium_model_deterministic.test.js');
