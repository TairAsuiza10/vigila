import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getAuthConfig, getMediaConfig, parsePort } from '../src/config/env.js';

test('parsePort usa 3000 cuando PORT no está definido', () => {
  assert.equal(parsePort(undefined), 3000);
  assert.equal(parsePort(''), 3000);
  assert.equal(parsePort('   '), 3000);
});

test('parsePort acepta puertos válidos', () => {
  assert.equal(parsePort('3000'), 3000);
  assert.equal(parsePort(' 8080 '), 8080);
  assert.equal(parsePort('1'), 1);
  assert.equal(parsePort('65535'), 65535);
});

test('parsePort rechaza valores no numéricos', () => {
  assert.throws(() => parsePort('abc'), /PORT inválido/);
  assert.throws(() => parsePort('30.5'), /PORT inválido/);
  assert.throws(() => parsePort('-1'), /PORT inválido/);
});

test('parsePort rechaza puertos fuera del rango 1-65535', () => {
  assert.throws(() => parsePort('0'), /rango 1-65535/);
  assert.throws(() => parsePort('65536'), /rango 1-65535/);
});

test('getAuthConfig aplica valores seguros por defecto', () => {
  const config = getAuthConfig({});

  assert.equal(config.sessionTtlSeconds, 8 * 3600);
  assert.equal(config.bcryptRounds, 12);
  assert.equal(config.secure, false);
  assert.equal(getAuthConfig({ COOKIE_SECURE: 'true' }).secure, true);
  assert.equal(getAuthConfig({ NODE_ENV: 'production' }).secure, true);
});

test('getAuthConfig valida duración de sesión y coste bcrypt', () => {
  assert.throws(() => getAuthConfig({ SESSION_TTL_HOURS: '0' }), /SESSION_TTL_HOURS/);
  assert.throws(() => getAuthConfig({ SESSION_TTL_HOURS: '169' }), /SESSION_TTL_HOURS/);
  assert.throws(() => getAuthConfig({ BCRYPT_ROUNDS: '9' }), /BCRYPT_ROUNDS/);
  assert.throws(() => getAuthConfig({ BCRYPT_ROUNDS: '15' }), /BCRYPT_ROUNDS/);
});

test('getMediaConfig valida concurrencia FFmpeg y umbral de recuperación', () => {
  const config = getMediaConfig({ FFMPEG_CONCURRENCY: '2', PROCESSING_STALE_MINUTES: '10' });
  assert.equal(config.ffmpegConcurrency, 2);
  assert.equal(config.processingStaleMinutes, 10);
  assert.throws(() => getMediaConfig({ FFMPEG_CONCURRENCY: '0' }), /FFMPEG_CONCURRENCY/);
  assert.throws(() => getMediaConfig({ FFMPEG_CONCURRENCY: '5' }), /FFMPEG_CONCURRENCY/);
  assert.throws(
    () => getMediaConfig({ PROCESSING_STALE_MINUTES: '1441' }),
    /PROCESSING_STALE_MINUTES/,
  );
});
