/**
 * Runner local de pruebas para Estación 1: Ballena Jorobada (CPT Go/No-Go)
 * Ejecuta únicamente la suite de esta estación en Node.js
 */

console.log('🐋 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 1 (Ballenas)...\n');

await import('./whale_model_deterministic.test.js');
