import test from 'node:test';
import assert from 'node:assert/strict';
import { INDIA_LOCATIONS } from '../data/indiaLocations';
import { emptyParticipantProfile, validateParticipantProfile, validateParticipantProfiles, normalizeParticipantProfile, ACADEMIC_PROGRAMS } from './participantProfile';
const profile = () => ({ ...emptyParticipantProfile(), contactPhone: '9876543210', whatsappPhone: '9876543210', email: 'member@example.test', gender: 'Prefer not to say', department: 'MCA', yearSemester: '2', state: 'Odisha', city: 'Bhubaneswar', tshirtSize: 'M' });
test('every member needs contact, WhatsApp, email, and personal details', () => {
  assert.deepEqual(validateParticipantProfile(profile()), {});
  for (const key of ['contactPhone','whatsappPhone','email','gender','department','yearSemester','state','city']) assert.ok(Object.keys(validateParticipantProfile({ ...profile(), [key]: '' })).length);
  assert.deepEqual(validateParticipantProfile({ ...profile(), tshirtSize: '' }), {});
  assert.equal(normalizeParticipantProfile({ ...profile(), tshirtSize: undefined as never }).tshirtSize, '');
  assert.ok(validateParticipantProfiles([{slotRole:'M2'}]).member_M2_contactPhone);
  assert.ok(validateParticipantProfile({...profile(), whatsappPhone:'9876543211'}).whatsappPhone);
  assert.deepEqual(validateParticipantProfile({...profile(), whatsappSame:false, whatsappPhone:'9876543211'}),{});
});
test('state-dependent cities, custom towns, options and URL validation', () => {
  assert.equal(INDIA_LOCATIONS.length,36);
  assert.ok(INDIA_LOCATIONS.every(state => state.cities.length));
  assert.ok(validateParticipantProfile({...profile(), city:'Mumbai'}).city);
  assert.deepEqual(validateParticipantProfile({...profile(), city:'My village', otherCity:true}),{});
  assert.ok(validateParticipantProfile({...profile(), tshirtSize:'bad'}).tshirtSize);
  assert.ok(validateParticipantProfile({...profile(), profileUrl:'javascript:alert(1)'}).profileUrl);
  assert.equal(normalizeParticipantProfile({...profile(),email:' Member@Example.Test '}).email,'member@example.test');
  assert.deepEqual(ACADEMIC_PROGRAMS,['MCA','B.Tech / B.E.','BCA','Others']);
});
