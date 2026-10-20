/**
 * Neuroaventura: Test Suite Runner
 * Ejecuta todas las suites unitarias de forma ordenada en un solo proceso Node.
 */

console.log('🌊 [TEST RUNNER] Iniciando Batería de Pruebas Unitarias de Neuroaventura...\n');

await import('./telemetry_engine.test.js');
await import('./storage_repository.test.js');
await import('./session_state.test.js');
await import('./app_modules.test.js');
await import('./whale_model_deterministic.test.js');
await import('./animals_model_deterministic.test.js');
await import('./animals_e2e_flow.test.js');
await import('../estaciones/estacion_2_selva/tests/animals_calibration.test.js');
await import('./rescue_model_deterministic.test.js');
await import('./aquarium_model_deterministic.test.js');
await import('./platform_adapter.test.js');
