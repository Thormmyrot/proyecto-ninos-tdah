import test from 'node:test';
import assert from 'node:assert/strict';

import { TeacherRepository } from '../app_docente/js/teacher_repository.js';
import {
  getIsoWeekKey,
  getWeekRange,
  getPreviousWeekKey,
  buildChildReport,
  buildCohortOverview,
  buildWeeklyReportModel
} from '../app_docente/js/clinical_analytics.js';
import {
  renderWeeklyReportHtml,
  buildWeeklyPdfBytes
} from '../app_docente/js/pdf_report_generator.js';
import { renderBarChartSvg, renderLineChartSvg } from '../app_docente/js/charts_svg.js';

function createSampleBundle({ childId, childName, sessionId, dateIso, hits = 4, commissions = 1, rt = 450 }) {
  const events = [];
  for (let i = 0; i < hits; i++) {
    events.push({
      eventId: `${sessionId}_HIT_${i}`,
      sessionId,
      anonChildId: childId,
      timestampIso: dateIso,
      recordedAt: dateIso,
      game: 'BALLENAS_CPT',
      level: 1,
      isTarget: true,
      outcome: 'HIT',
      rawReactionTimeMs: rt + i * 20,
      context: { difficultyMode: 'normal' }
    });
  }
  for (let j = 0; j < commissions; j++) {
    events.push({
      eventId: `${sessionId}_COM_${j}`,
      sessionId,
      anonChildId: childId,
      timestampIso: dateIso,
      recordedAt: dateIso,
      game: 'RESCUE_SST',
      level: 1,
      signalType: 'STOP',
      isTarget: true,
      outcome: 'COMMISSION',
      context: { difficultyMode: 'avanzada', ssdMs: 320 }
    });
  }

  return {
    schemaVersion: 'neuroaventura.export.v1',
    syncProtocolVersion: 'neuroaventura.companion.sync.v2',
    exportedAtIso: dateIso,
    sourceApp: { appId: 'neuroaventura.app_estudiante', deviceId: `Tablet_${childId}` },
    sessions: [
      {
        sessionId,
        anonChildId: childId,
        startedAt: dateIso,
        updatedAt: dateIso,
        totalStars: 9,
        studentProfile: { name: childName, avatar: '🐢' }
      }
    ],
    events,
    organizedByChild: {
      [childId]: {
        profile: { id: childId, alias: childName, avatar: '🐢' },
        sessions: [],
        eventsByStation: {}
      }
    }
  };
}

test('App Docente: cálculo de semanas ISO y rangos Lun-Dom', () => {
  const wk = getIsoWeekKey('2026-11-17T15:00:00Z');
  assert.equal(wk, '2026-W47');
  const range = getWeekRange(wk);
  assert.equal(range.startDate, '2026-11-16');
  assert.equal(range.endDate, '2026-11-22');
  assert.equal(getPreviousWeekKey('2026-W47'), '2026-W46');
});

test('App Docente: ingesta multi-tablet y deduplicación de eventos/sesiones', async () => {
  const repo = new TeacherRepository({ disableIndexedDB: true });
  const b1 = createSampleBundle({
    childId: 'USR_101',
    childName: 'Explorador Sol',
    sessionId: 'SES_USR_101_2026-11-17',
    dateIso: '2026-11-17T10:00:00.000Z',
    hits: 5,
    commissions: 1
  });
  const b2 = createSampleBundle({
    childId: 'NINO_02',
    childName: 'Guardiana Tucán',
    sessionId: 'SES_NINO_02_2026-11-17',
    dateIso: '2026-11-17T11:00:00.000Z',
    hits: 4,
    commissions: 0
  });

  const res1 = await repo.ingestStudentBundle(b1);
  assert.equal(res1.ok, true);
  assert.equal(res1.sessionsAdded, 1);
  assert.equal(res1.eventsAdded, 6);

  // Reimportar mismo paquete no debe duplicar eventos
  const res1Dup = await repo.ingestStudentBundle(b1);
  assert.equal(res1Dup.ok, true);
  assert.equal(res1Dup.eventsAdded, 0);
  assert.equal(res1Dup.eventsSkipped, 6);

  const res2 = await repo.ingestStudentBundle(b2);
  assert.equal(res2.ok, true);

  const students = await repo.getAllStudents();
  assert.equal(students.length, 2);
  assert.ok(students.some((s) => s.id === 'USR_101' && s.name === 'Explorador Sol'));
});

test('App Docente: CRUD de anotaciones por sesión y preservación en respaldo', async () => {
  const repo = new TeacherRepository({ disableIndexedDB: true });
  await repo.saveStudent({ id: 'NINO_01', name: 'Guardián Ballena' });

  const created = await repo.saveAnnotation({
    childId: 'NINO_01',
    sessionId: 'SES_01',
    sessionDate: '2026-11-17',
    category: 'ATENCION',
    author: 'Lic. Diana',
    text: 'Excelente foco durante los primeros 10 minutos; requirió pausa breve.',
    tags: ['foco', 'pausa']
  });

  assert.equal(created.ok, true);
  assert.equal(created.annotation.weekKey, '2026-W47');

  const updated = await repo.saveAnnotation({
    annotationId: created.annotation.annotationId,
    childId: 'NINO_01',
    sessionId: 'SES_01',
    sessionDate: '2026-11-17',
    category: 'LOGRO',
    author: 'Lic. Diana',
    text: 'Texto actualizado tras revisión.',
    tags: ['logro']
  });
  assert.equal(updated.ok, true);

  const notes = await repo.getAllAnnotations();
  assert.equal(notes.length, 1);
  assert.equal(notes[0].text, 'Texto actualizado tras revisión.');

  const backup = await repo.exportTeacherBackup();
  const repo2 = new TeacherRepository({ disableIndexedDB: true });
  const restored = await repo2.importTeacherBackup(JSON.stringify(backup));
  assert.equal(restored.ok, true);
  assert.equal(restored.annotations, 1);

  await repo.deleteAnnotation(created.annotation.annotationId);
  assert.equal((await repo.getAllAnnotations()).length, 0);
});

test('App Docente: analítica semanal comparativa y generación de PDF binario multipágina con anotaciones', async () => {
  const repo = new TeacherRepository({ disableIndexedDB: true });
  await repo.loadDemoCohort('2026-11-17');

  // Añadir varias anotaciones adicionales para forzar paginación PDF multipágina
  for (let i = 0; i < 14; i++) {
    await repo.saveAnnotation({
      childId: 'DEMO_NINO_01',
      sessionId: 'DEMO_SES_DEMO_NINO_01_W2',
      sessionDate: '2026-11-17',
      category: 'OBSERVACION_CLINICA',
      author: 'Docente Test',
      text: `Observacion detallada #${i + 1}: el estudiante mantuvo buena autorregulacion atencional con tiempos de reaccion consistentes y sin impulsividad.`,
      isDemo: true
    });
  }

  const [students, sessions, events, annotations, settings] = await Promise.all([
    repo.getAllStudents(),
    repo.getAllSessions(),
    repo.getAllEvents(),
    repo.getAllAnnotations(),
    repo.getSettings()
  ]);

  const cohort = buildCohortOverview(students, sessions, events, annotations);
  assert.equal(cohort.totalStudents, 4);
  assert.ok(cohort.availableWeeks.includes('2026-W47'));
  assert.ok(cohort.availableWeeks.includes('2026-W46'));

  const childRep = buildChildReport(students[0], sessions, events, annotations);
  assert.ok(childRep.totalTrials > 0);
  assert.ok(childRep.weeklyTimeline.length >= 2);

  const reportModel = buildWeeklyReportModel({
    weekKey: '2026-W47',
    childId: 'ALL',
    students,
    sessions,
    events,
    annotations,
    settings
  });

  const html = renderWeeklyReportHtml(reportModel);
  assert.ok(html.includes('weekly-report-sheet'));
  assert.ok(html.includes('Observacion detallada #14'));

  const pdfBytes = buildWeeklyPdfBytes(reportModel);
  assert.ok(pdfBytes instanceof Uint8Array);
  assert.ok(pdfBytes.length > 2000);

  const pdfAscii = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfAscii.startsWith('%PDF-1.4'));
  assert.ok(pdfAscii.trim().endsWith('%%EOF'));
  assert.ok(pdfAscii.includes('REPORTE SEMANAL GRUPAL'));
  assert.ok(pdfAscii.includes('Observacion detallada #14'));
  assert.ok(pdfAscii.includes('Pagina 2 de'));
});

test('App Docente: gráficas SVG generan marcado válido con datos y vacíos', () => {
  const barSvg = renderBarChartSvg([{ label: 'Est. 1', value: 85, color: '#0284c7' }], { unit: '%' });
  assert.ok(barSvg.includes('<svg'));
  assert.ok(barSvg.includes('85%'));

  const lineSvg = renderLineChartSvg([
    { label: 'W46', value: 72 },
    { label: 'W47', value: 84 }
  ], { unit: '%' });
  assert.ok(lineSvg.includes('<polyline'));
  assert.ok(lineSvg.includes('84%'));

  const emptySvg = renderLineChartSvg([]);
  assert.ok(emptySvg.includes('empty-chart-msg'));
});

test('App Docente: aislamiento estricto entre datos Demo ON/OFF y registros reales con nombre y apellidos', async () => {
  const repo = new TeacherRepository({ disableIndexedDB: true });
  const realBundle = createSampleBundle({
    childId: 'USR_REAL_1',
    childName: 'Camila Salazar Ortiz',
    sessionId: 'SES_REAL_CAMILA_1',
    dateIso: '2026-11-17T10:30:00.000Z',
    hits: 4,
    commissions: 0
  });
  realBundle.currentStudent = {
    id: 'USR_REAL_1',
    firstName: 'Camila',
    lastName: 'Salazar Ortiz',
    fullName: 'Camila Salazar Ortiz',
    name: 'Camila Salazar Ortiz',
    avatar: '🦜'
  };
  await repo.ingestStudentBundle(realBundle, { transport: 'WIFI_HOTSPOT_HTTP' });
  await repo.saveAnnotation({
    childId: 'USR_REAL_1',
    sessionId: 'SES_REAL_CAMILA_1',
    sessionDate: '2026-11-17',
    text: 'Anotación real que nunca debe borrarse al apagar Demo.'
  });

  // Activar Demo ON
  const onRes = await repo.toggleDemoCohort('2026-11-17');
  assert.equal(onRes.active, true);
  assert.equal(await repo.hasDemoData(), true);
  assert.equal((await repo.getAllStudents()).length, 5); // 1 real + 4 demo

  // Desactivar Demo OFF -> solo deben quedar los datos reales
  const offRes = await repo.toggleDemoCohort();
  assert.equal(offRes.active, false);
  assert.equal(await repo.hasDemoData(), false);

  const remainingStudents = await repo.getAllStudents();
  assert.equal(remainingStudents.length, 1);
  assert.equal(remainingStudents[0].firstName, 'Camila');
  assert.equal(remainingStudents[0].lastName, 'Salazar Ortiz');
  assert.equal(remainingStudents[0].fullName, 'Camila Salazar Ortiz');
  assert.equal((await repo.getAllSessions()).length, 1);
  assert.equal((await repo.getAllAnnotations()).length, 1);
});
