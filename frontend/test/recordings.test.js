import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRecordingsQuery } from '../src/services/recordingService.js';
import {
  clearChannelAssignment,
  createDefaultChannels,
  parseChannelAssignments,
  serializeChannelAssignments,
  updateChannelAssignment,
} from '../src/utils/channelAssignments.js';
import {
  describeRecordingStatus,
  formatDuration,
  formatFileSize,
  formatResolution,
  toDateTimeLocalValue,
  fromDateTimeLocalValue,
  validateRecordingForm,
} from '../src/utils/recordings.js';

const CAMERA_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const RECORDING_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

test('formatDuration y formatResolution presentan valores legibles', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(75), '1:15');
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(null), '—');
  assert.equal(formatResolution(1920, 1080), '1920 × 1080');
  assert.equal(formatResolution(0, 1080), '—');
});

test('formatFileSize usa unidades binarias y descarta valores inválidos', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1024), '1.00 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.00 MB');
  assert.equal(formatFileSize(-1), '—');
});

test('describeRecordingStatus traduce los tres estados del backend', () => {
  assert.deepEqual(describeRecordingStatus('ready'), {
    label: 'Disponible',
    tone: 'success',
  });
  assert.equal(describeRecordingStatus('processing').tone, 'warning');
  assert.equal(describeRecordingStatus('failed').tone, 'danger');
  assert.equal(describeRecordingStatus('otro').tone, 'neutral');
});

test('toDateTimeLocalValue y fromDateTimeLocalValue convierten sin perder la fecha', () => {
  const local = toDateTimeLocalValue(new Date(2026, 10, 20, 10, 30));
  assert.equal(local, '2026-11-20T10:30');

  const iso = fromDateTimeLocalValue(local);
  assert.equal(new Date(iso).getTime(), new Date(2026, 10, 20, 10, 30).getTime());
  assert.equal(fromDateTimeLocalValue(''), null);
  assert.equal(fromDateTimeLocalValue('no-es-fecha'), null);
});

test('validateRecordingForm exige título, cámara y fecha válidos', () => {
  const valid = validateRecordingForm({
    title: '  Patio  ',
    cameraId: CAMERA_ID,
    recordedAt: '2026-11-20T10:30',
  });

  assert.equal(valid.valid, true);
  assert.equal(valid.values.title, 'Patio');

  const invalid = validateRecordingForm({
    title: '',
    cameraId: 'x',
    recordedAt: '',
  });

  assert.equal(invalid.valid, false);
  assert.deepEqual(Object.keys(invalid.errors).sort(), [
    'cameraId',
    'recordedAt',
    'title',
  ]);
});

test('las asignaciones de canales ignoran datos corruptos y se serializan', () => {
  const channels = createDefaultChannels();
  assert.equal(channels.length, 4);
  assert.deepEqual(channels[0], { channelId: 1, cameraId: '', recordingId: '' });

  const parsed = parseChannelAssignments(
    JSON.stringify([
      { channelId: 1, cameraId: CAMERA_ID, recordingId: RECORDING_ID },
      { channelId: 9, cameraId: CAMERA_ID, recordingId: RECORDING_ID },
      { channelId: 2, cameraId: 'no-uuid', recordingId: RECORDING_ID },
    ]),
  );

  assert.equal(parsed[0].cameraId, CAMERA_ID);
  assert.equal(parsed[1].cameraId, '');
  assert.equal(parsed[1].recordingId, RECORDING_ID);

  const serialized = serializeChannelAssignments(parsed);
  assert.deepEqual(JSON.parse(serialized), parsed);
  assert.deepEqual(parseChannelAssignments('{roto'), createDefaultChannels());
});

test('updateChannelAssignment y clearChannelAssignment no mutan el arreglo original', () => {
  const original = createDefaultChannels();
  const assigned = updateChannelAssignment(original, 2, {
    cameraId: CAMERA_ID,
    recordingId: RECORDING_ID,
  });

  assert.equal(original[1].cameraId, '');
  assert.equal(assigned[1].cameraId, CAMERA_ID);

  const cleared = clearChannelAssignment(assigned, 2);
  assert.deepEqual(cleared[1], { channelId: 2, cameraId: '', recordingId: '' });
});

test('buildRecordingsQuery omite filtros vacíos y conserva la paginación', () => {
  assert.equal(
    buildRecordingsQuery({ search: ' patio ', cameraId: CAMERA_ID, limit: 10, offset: 20 }),
    `/api/recordings?search=patio&cameraId=${CAMERA_ID}&limit=10&offset=20`,
  );

  assert.equal(buildRecordingsQuery({}), '/api/recordings?limit=24');
});
