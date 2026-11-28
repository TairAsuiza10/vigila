import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAuditQuery } from '../src/services/auditService.js';
import { buildEventsQuery } from '../src/services/eventService.js';
import { buildUsersQuery } from '../src/services/userService.js';
import {
  createEventForm,
  describeEventSeverity,
  describeEventStatus,
  eventTypeLabel,
  validateEventForm,
} from '../src/utils/events.js';
import {
  describeUserStatus,
  userRoleLabel,
  utf8ByteLength,
  validatePasswordStrength,
  validateUserForm,
} from '../src/utils/users.js';

const CAMERA_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

test('las etiquetas y estados de eventos son legibles', () => {
  assert.equal(eventTypeLabel('intrusion'), 'Intrusión');
  assert.equal(eventTypeLabel('desconocido'), 'Desconocido');
  assert.equal(describeEventStatus('pending').tone, 'warning');
  assert.equal(describeEventStatus('resolved').tone, 'success');
  assert.equal(describeEventSeverity('critical').label, 'Crítica');
  assert.equal(describeEventSeverity('low').tone, 'neutral');
});

test('el formulario de eventos exige cámara, título y fecha', () => {
  const form = createEventForm();
  const invalid = validateEventForm(form);

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.cameraId);
  assert.ok(invalid.errors.title);

  const valid = validateEventForm({
    ...form,
    cameraId: CAMERA_ID,
    title: '  Intrusión en el patio ',
    occurredAt: '2026-11-20T10:30',
  });

  assert.equal(valid.valid, true);
  assert.equal(valid.values.title, 'Intrusión en el patio');
  assert.equal(valid.values.recordingId, null);
});

test('la validación de usuarios exige contraseña solo al crear', () => {
  const base = {
    name: 'Ana Operadora',
    email: 'ANA@EJEMPLO.COM',
    password: 'ClaveSegura123',
    role: 'operator',
    active: true,
  };

  const created = validateUserForm(base, { requirePassword: true });
  assert.equal(created.valid, true);
  assert.equal(created.values.email, 'ana@ejemplo.com');
  assert.equal(created.values.password, 'ClaveSegura123');

  const edited = validateUserForm({ ...base, password: 'corta' }, { requirePassword: false });
  assert.equal(edited.valid, true);
  assert.equal('password' in edited.values, false);

  const invalid = validateUserForm({ ...base, email: 'no', role: 'root' }, { requirePassword: true });
  assert.equal(invalid.valid, false);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['email', 'role']);
});

test('la contraseña y los roles de usuario se describen correctamente', () => {
  assert.match(validatePasswordStrength('corta'), /al menos/);
  assert.match(validatePasswordStrength('sololetras'), /al menos/);
  assert.match(validatePasswordStrength('sololetraslargas'), /letra y un número/);
  assert.equal(validatePasswordStrength('ClaveSegura123'), null);
  assert.equal(utf8ByteLength('á'), 2);
  assert.match(validatePasswordStrength(`Clave1${'á'.repeat(34)}`), /72 bytes/);
  assert.equal(userRoleLabel('admin'), 'Administrador');
  assert.equal(describeUserStatus(true).tone, 'success');
  assert.equal(describeUserStatus(false).label, 'Desactivada');
});

test('las consultas de eventos, usuarios y auditoría omiten filtros vacíos', () => {
  assert.equal(
    buildEventsQuery({ search: ' patio ', cameraId: CAMERA_ID, severity: 'high', limit: 10, offset: 5 }),
    `/api/events?search=patio&cameraId=${CAMERA_ID}&severity=high&limit=10&offset=5`,
  );
  assert.equal(buildUsersQuery({}), '/api/users?limit=25');
  assert.equal(
    buildUsersQuery({ role: 'admin', active: true, limit: 10 }),
    '/api/users?role=admin&active=true&limit=10',
  );
  assert.equal(buildAuditQuery({ action: 'auth.login' }), '/api/audit?action=auth.login&limit=50');
});
