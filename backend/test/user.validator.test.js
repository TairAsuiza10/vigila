import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseUserQuery,
  validateLogin,
  validatePasswordReset,
  validatePasswordStrength,
  validateUserCreate,
  validateUserUpdate,
} from '../src/validators/user.validator.js';

test('valida la creación de usuarios y normaliza el correo', () => {
  const { value, errors } = validateUserCreate({
    name: '  Ana Operadora ',
    email: '  ANA@Ejemplo.COM ',
    password: 'ClaveSegura123',
    role: 'operator',
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(value, {
    name: 'Ana Operadora',
    email: 'ana@ejemplo.com',
    password: 'ClaveSegura123',
    role: 'operator',
    active: true,
  });
});

test('rechaza correo inválido, rol desconocido y contraseña débil', () => {
  const { value, errors } = validateUserCreate({
    name: 'A',
    email: 'sin-arroba',
    password: 'corta',
    role: 'superadmin',
    active: 'si',
  });

  assert.equal(value, null);
  assert.deepEqual(errors.map((error) => error.field).sort(), [
    'active',
    'email',
    'name',
    'password',
    'role',
  ]);
});

test('la contraseña exige longitud, letras y números', () => {
  assert.match(validatePasswordStrength('corta'), /al menos/);
  assert.match(validatePasswordStrength('sololetraslargas'), /letra y un número/);
  assert.match(validatePasswordStrength('1234567890123'), /letra y un número/);
  assert.equal(validatePasswordStrength('ClaveSegura123'), null);
  assert.match(validatePasswordStrength(`Clave1${'á'.repeat(34)}`), /72 bytes/);
  assert.equal(validatePasswordStrength(`Clave1${'a'.repeat(66)}`), null);
});

test('valida la edición parcial y exige al menos un campo', () => {
  const valid = validateUserUpdate({ role: 'observer', active: false });
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.value, { role: 'observer', active: false });

  const empty = validateUserUpdate({});
  assert.equal(empty.value, null);
  assert.equal(empty.errors[0].field, 'body');

  const invalid = validateUserUpdate({ email: 'no', role: 'root', active: 'no' });
  assert.deepEqual(invalid.errors.map((error) => error.field).sort(), [
    'active',
    'email',
    'role',
  ]);
});

test('valida el restablecimiento de contraseña y el inicio de sesión', () => {
  assert.equal(validatePasswordReset({ password: 'OtraClave1234' }).errors.length, 0);
  assert.equal(validatePasswordReset({ password: '123' }).errors[0].field, 'password');

  const login = validateLogin({ email: ' USER@EXAMPLE.COM ', password: 'ClaveSegura123' });
  assert.deepEqual(login.errors, []);
  assert.equal(login.value.email, 'user@example.com');

  const badLogin = validateLogin({ email: 'x', password: '' });
  assert.deepEqual(badLogin.errors.map((error) => error.field).sort(), ['email', 'password']);
});

test('parseUserQuery valida búsqueda, rol, estado y paginación', () => {
  const defaults = parseUserQuery({});
  assert.deepEqual(defaults.errors, []);
  assert.deepEqual(defaults.value, {
    search: '',
    role: null,
    active: null,
    limit: 25,
    offset: 0,
  });

  const valid = parseUserQuery({ search: ' ana ', role: 'admin', active: 'true', limit: '10' });
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.search, 'ana');
  assert.equal(valid.value.active, true);

  const invalid = parseUserQuery({ role: 'root', active: 'yes', limit: '500', offset: '-1' });
  assert.equal(invalid.value, null);
  assert.deepEqual(invalid.errors.map((error) => error.field).sort(), [
    'active',
    'limit',
    'offset',
    'role',
  ]);
});
