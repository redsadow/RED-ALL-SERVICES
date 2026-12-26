import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceAiCheckedApplications,
  AI_CHECK_DURATION_MS,
  buildAiSupportFallbackReply,
  buildQuickRegisteredUser,
  classifyLoginIdentifier,
  diffProfileFields,
  filterApplications,
  filterUsers,
  findRegisteredUser,
  findRegisteredUsers,
  findUserByIdentityForReset,
  formatBytes,
  formatLoginDateTime,
  formatRemainingDuration,
  formatSupabaseSyncError,
  generateCaptchaCode,
  generateOtpCode,
  generateRucApplicationNumber,
  MIN_PASSWORD_LENGTH,
  getApplicationCurrentLocation,
  getApplicationProgressStep,
  getDistrictsForState,
  getEffectiveUserStatus,
  getIncompleteProfileFields,
  getPasswordStrength,
  getUserLockRemainingMs,
  INDIVIDUAL_LOCK_KEYS,
  isValidEmail,
  isValidMobile,
  isValidPhoneForCountry,
  normalizeLoginIdentifier,
  normalizeSupabaseUrl,
  otpToGrid,
  paginateItems,
  parsePageRanges,
  reorderItems,
  sanitizeExternalUrl,
  SUPPORT_PROBLEM_CATEGORIES,
  updateSecurityLocks,
  validateForgotPasswordByOld,
  validateForgotPasswordByOtp,
  validatePasswordChange,
} from './portalLogic';
import { COUNTRIES_A_TO_Z, INDIA_STATES_A_TO_Z, INDIA_STATES_DISTRICTS } from '../data/locations';
import type { ApplicationRecord, SecurityLocks, UserProfile } from '../types/portal';

test('generateOtpCode returns 6-digit numeric string', () => {
  const otp = generateOtpCode(() => 0.5);
  assert.equal(otp, '550000');
  assert.match(otp, /^\d{6}$/);
});

test('otpToGrid splits 4 digits into a 2x2 matrix', () => {
  assert.deepEqual(otpToGrid('4829'), [
    ['4', '8'],
    ['2', '9'],
  ]);
});

test('generateCaptchaCode returns 5 unambiguous uppercase chars', () => {
  const code = generateCaptchaCode(() => 0.1);
  assert.equal(code.length, 5);
  assert.doesNotMatch(code, /[0O1I]/);
});

test('getDistrictsForState returns Bihar districts including Patna', () => {
  const bihar = getDistrictsForState('Bihar');
  assert.ok(bihar.includes('Patna'));
  assert.ok(bihar.includes('Muzaffarpur'));
  assert.deepEqual(getDistrictsForState('Unknown'), ['Other District']);
});

test('isValidMobile validates 10-digit Indian mobile numbers', () => {
  assert.equal(isValidMobile('9876543210'), true);
  assert.equal(isValidMobile('12345'), false);
  assert.equal(isValidMobile('5123456789'), false);
});

test('isValidEmail validates basic email addresses', () => {
  assert.equal(isValidEmail('rohit@gmail.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('parsePageRanges handles single pages, ranges, duplicates, and bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5, 3, 99', 6), [0, 1, 2, 4]);
  assert.deepEqual(parsePageRanges('', 6), []);
});

test('filterUsers matches name, mobile, email, or district', () => {
  const sample: UserProfile[] = [
    {
      id: '1',
      fullName: 'Rohit Kumar',
      dob: '1998-01-01',
      gender: 'Male',
      mobile: '9876543210',
      email: 'rohit@gmail.com',
      state: 'Bihar',
      district: 'Patna',
      username: 'rohit1',
      password: 'secret',
      avatarType: 'emoji',
      avatarValue: '😎',
      status: 'Active',
      registeredAt: '2026-12-20',
    },
    {
      id: '2',
      fullName: 'Pooja Singh',
      dob: '1999-02-02',
      gender: 'Female',
      mobile: '9123456789',
      email: 'pooja@gmail.com',
      state: 'Bihar',
      district: 'Gaya',
      username: 'pooja2',
      password: 'secret',
      avatarType: 'emoji',
      avatarValue: '😊',
      status: 'Active',
      registeredAt: '2026-12-21',
    },
  ];
  assert.equal(filterUsers(sample, '91234').length, 1);
  assert.equal(filterUsers(sample, 'gaya')[0].fullName, 'Pooja Singh');
  assert.equal(filterUsers(sample, '').length, 2);
});

test('paginateItems slices cleanly and reports 1-based range', () => {
  const res = paginateItems([1, 2, 3, 4, 5, 6, 7], 2, 5);
  assert.deepEqual(res.slice, [6, 7]);
  assert.equal(res.currentPage, 2);
  assert.equal(res.totalPages, 2);
  assert.equal(res.startIndex, 6);
  assert.equal(res.endIndex, 7);
});

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});

test('sanitizeExternalUrl validates http/https URLs and blocks unsafe schemes', () => {
  assert.equal(sanitizeExternalUrl('https://serviceonline.bihar.gov.in'), 'https://serviceonline.bihar.gov.in/');
  assert.equal(sanitizeExternalUrl('uidai.gov.in'), 'https://uidai.gov.in/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl(''), null);
  assert.equal(sanitizeExternalUrl('not-a-domain'), null);
});

test('getPasswordStrength scores weak, medium, and strong passwords', () => {
  assert.equal(getPasswordStrength('').label, 'Empty');
  assert.equal(getPasswordStrength('abc').label, 'Weak');
  assert.equal(getPasswordStrength('Abcdefgh').label, 'Medium');
  assert.equal(getPasswordStrength('Strong@123').label, 'Strong');
});

test('validatePasswordChange enforces match, length, and current password rules', () => {
  assert.equal(
    validatePasswordChange({
      actualCurrent: 'oldpass1',
      enteredCurrent: 'wrong',
      newPassword: 'newpassword1',
      confirmPassword: 'newpassword1',
    }),
    'Current password is incorrect.'
  );
  assert.equal(
    validatePasswordChange({
      actualCurrent: 'oldpass1',
      enteredCurrent: 'oldpass1',
      newPassword: '123',
      confirmPassword: '123',
    }),
    'New password must be at least 6 characters long.'
  );
  assert.equal(
    validatePasswordChange({
      actualCurrent: 'oldpass1',
      enteredCurrent: 'oldpass1',
      newPassword: 'newpassword1',
      confirmPassword: 'mismatch',
    }),
    'New password and confirm password do not match.'
  );
  assert.equal(
    validatePasswordChange({
      actualCurrent: 'oldpass1',
      enteredCurrent: 'oldpass1',
      newPassword: 'newpassword1',
      confirmPassword: 'newpassword1',
    }),
    null
  );
  assert.equal(
    validatePasswordChange({
      actualCurrent: '',
      enteredCurrent: '',
      newPassword: 'demoPassword1',
      confirmPassword: 'demoPassword1',
      isDemo: true,
    }),
    null
  );
});

test('getApplicationProgressStep maps each status correctly', () => {
  assert.deepEqual(getApplicationProgressStep('Pending'), { step: 2, rejected: false, percent: 35 });
  assert.deepEqual(getApplicationProgressStep('In Review'), { step: 3, rejected: false, percent: 70 });
  assert.deepEqual(getApplicationProgressStep('Approved'), { step: 4, rejected: false, percent: 100 });
  assert.deepEqual(getApplicationProgressStep('Rejected'), { step: 3, rejected: true, percent: 100 });
});

test('filterApplications matches ID, service, mobile, and status', () => {
  const sample = [
    { id: '#RED-1', serviceType: 'Income Cert', category: 'RTPS', status: 'Pending', mobile: '9876543210', applicantName: 'A' },
    { id: '#RED-2', serviceType: 'PAN Update', category: 'PAN', status: 'Approved', mobile: '9123456789', applicantName: 'B' },
  ];
  assert.equal(filterApplications(sample, 'income').length, 1);
  assert.equal(filterApplications(sample, '', 'Approved')[0].id, '#RED-2');
  assert.equal(filterApplications(sample, '9123').length, 1);
});

test('isValidPhoneForCountry enforces Indian 10-digit rule and international 7-15 digits', () => {
  assert.equal(isValidPhoneForCountry('9876543210', 'India'), true);
  assert.equal(isValidPhoneForCountry('1234567890', 'India'), false);
  assert.equal(isValidPhoneForCountry('+1 415 555 2671', 'United States'), true);
  assert.equal(isValidPhoneForCountry('1234', 'United States'), false);
});

test('findRegisteredUser matches username, email, or mobile case-insensitively', () => {
  const sample: UserProfile[] = [
    {
      id: 'u-1',
      fullName: 'Test Citizen',
      dob: '2000-01-01',
      gender: 'Male',
      mobile: '9876543210',
      email: 'citizen@example.com',
      country: 'India',
      state: 'Bihar',
      district: 'Patna',
      username: 'citizen_01',
      password: 'password123',
      avatarType: 'emoji',
      avatarValue: '😊',
      status: 'Active',
      registeredAt: '2026-12-22',
    },
  ];
  assert.equal(findRegisteredUser(sample, 'CITIZEN_01')?.id, 'u-1');
  assert.equal(findRegisteredUser(sample, 'citizen@example.com')?.id, 'u-1');
  assert.equal(findRegisteredUser(sample, '9876543210')?.id, 'u-1');
  assert.equal(findRegisteredUser(sample, 'unregistered_user'), undefined);
});

test('COUNTRIES_A_TO_Z is sorted alphabetically and includes India', () => {
  assert.ok(COUNTRIES_A_TO_Z.includes('India'));
  assert.ok(COUNTRIES_A_TO_Z.includes('United States'));
  for (let i = 1; i < COUNTRIES_A_TO_Z.length; i++) {
    assert.ok(
      COUNTRIES_A_TO_Z[i - 1].localeCompare(COUNTRIES_A_TO_Z[i]) <= 0,
      `Countries out of order: ${COUNTRIES_A_TO_Z[i - 1]} before ${COUNTRIES_A_TO_Z[i]}`
    );
  }
});

test('INDIA_STATES_A_TO_Z contains all 28 states + 8 union territories (36 total) with districts', () => {
  assert.equal(INDIA_STATES_A_TO_Z.length, 36);
  for (const state of INDIA_STATES_A_TO_Z) {
    assert.ok(INDIA_STATES_DISTRICTS[state]?.length > 0, `Missing districts for ${state}`);
  }
  assert.ok(INDIA_STATES_DISTRICTS['Bihar'].includes('Patna'));
  assert.ok(INDIA_STATES_DISTRICTS['Uttar Pradesh'].includes('Lucknow'));
  assert.ok(INDIA_STATES_DISTRICTS['Delhi'].includes('New Delhi'));
});

test('getUserLockRemainingMs returns remaining ms or 0 when expired', () => {
  assert.equal(getUserLockRemainingMs({ lockedUntil: null }, 1000), 0);
  assert.equal(getUserLockRemainingMs({ lockedUntil: 500 }, 1000), 0);
  assert.equal(getUserLockRemainingMs({ lockedUntil: 16000 }, 1000), 15000);
});

test('getEffectiveUserStatus transitions between Active and Timer Pending cleanly', () => {
  assert.equal(getEffectiveUserStatus({ status: 'Active', lockedUntil: null }, 1000), 'Active');
  assert.equal(
    getEffectiveUserStatus({ status: 'Active', lockedUntil: 20000 }, 1000),
    'Timer Pending'
  );
  assert.equal(
    getEffectiveUserStatus({ status: 'Timer Pending', lockedUntil: 500 }, 1000),
    'Active'
  );
  assert.equal(getEffectiveUserStatus({ status: 'Blocked', lockedUntil: null }, 1000), 'Blocked');
});

test('formatRemainingDuration formats minutes/seconds and hours/minutes/seconds', () => {
  assert.equal(formatRemainingDuration(0), '00m 00s');
  assert.equal(formatRemainingDuration(15000), '00m 15s');
  assert.equal(formatRemainingDuration(95000), '01m 35s');
  assert.equal(formatRemainingDuration(3665000), '01h 01m 05s');
});

test('buildQuickRegisteredUser auto-fills ONLY photo & address and leaves personal fields blank', () => {
  const created = buildQuickRegisteredUser({
    username: 'raju_kumar',
    mobile: '9876543210',
    password: 'password123',
    now: new Date('2026-12-22T10:00:00Z'),
  });
  assert.equal(created.username, 'raju_kumar');
  assert.equal(created.mobile, '9876543210');
  assert.equal(created.password, 'password123');
  assert.equal(created.fullName, '');
  assert.equal(created.dob, '');
  assert.equal(created.gender, '');
  assert.equal(created.email, '');
  assert.equal(created.profileEmailMissing, true);
  assert.equal(created.createdByAdmin, true);
  assert.equal(created.isDemo, false);
  assert.equal(created.status, 'Active');
  assert.equal(created.lockedUntil, null);
  assert.equal(created.otpVerified, false);
  assert.ok(created.avatarValue.length > 0);
  assert.equal(created.country, 'India');
  assert.equal(created.state, 'Bihar');
  assert.equal(created.district, 'Patna');
  const missing = getIncompleteProfileFields(created);
  assert.deepEqual(missing, ['fullName', 'dob', 'gender', 'email']);
});

test('findUserByIdentityForReset requires matching username, full name, and mobile', () => {
  const sample: UserProfile[] = [
    {
      id: 'u-1',
      fullName: 'Rohit Kumar',
      dob: '1997-04-12',
      gender: 'Male',
      mobile: '9876543210',
      email: 'rohit@gmail.com',
      country: 'India',
      state: 'Bihar',
      district: 'Patna',
      username: 'rohit_kumar',
      password: 'password123',
      avatarType: 'emoji',
      avatarValue: '😊',
      status: 'Active',
      registeredAt: '22 Dec 2026',
    },
  ];
  assert.equal(findUserByIdentityForReset(sample, 'ROHIT_KUMAR', 'rohit  kumar', '9876543210')?.id, 'u-1');
  assert.equal(findUserByIdentityForReset(sample, 'rohit_kumar', 'Wrong Name', '9876543210'), undefined);
  assert.equal(findUserByIdentityForReset(sample, 'rohit_kumar', 'Rohit Kumar', '9999999999'), undefined);
});

test('validateForgotPasswordByOld enforces old password, lock, and match rules', () => {
  const user: UserProfile = {
    id: 'u-1',
    fullName: 'Rohit Kumar',
    dob: '1997-04-12',
    gender: 'Male',
    mobile: '9876543210',
    email: 'rohit@gmail.com',
    country: 'India',
    state: 'Bihar',
    district: 'Patna',
    username: 'rohit_kumar',
    password: 'oldPassword1',
    avatarType: 'emoji',
    avatarValue: '😊',
    status: 'Active',
    registeredAt: '22 Dec 2026',
  };
  assert.ok(validateForgotPasswordByOld({ user, oldPassword: 'oldPassword1', newPassword: 'newPassword2', confirmPassword: 'newPassword2', locked: true }));
  assert.ok(validateForgotPasswordByOld({ user, oldPassword: 'wrong', newPassword: 'newPassword2', confirmPassword: 'newPassword2' }));
  assert.ok(validateForgotPasswordByOld({ user, oldPassword: 'oldPassword1', newPassword: '123', confirmPassword: '123' }));
  assert.ok(validateForgotPasswordByOld({ user, oldPassword: 'oldPassword1', newPassword: 'oldPassword1', confirmPassword: 'oldPassword1' }));
  assert.equal(validateForgotPasswordByOld({ user, oldPassword: 'oldPassword1', newPassword: 'newPassword2', confirmPassword: 'newPassword2' }), null);
});

test('validateForgotPasswordByOtp enforces identity match and OTP verification', () => {
  const user: UserProfile = {
    id: 'u-1',
    fullName: 'Rohit Kumar',
    dob: '1997-04-12',
    gender: 'Male',
    mobile: '9876543210',
    email: 'rohit@gmail.com',
    country: 'India',
    state: 'Bihar',
    district: 'Patna',
    username: 'rohit_kumar',
    password: 'oldPassword1',
    avatarType: 'emoji',
    avatarValue: '😊',
    status: 'Active',
    registeredAt: '22 Dec 2026',
  };
  assert.ok(validateForgotPasswordByOtp({ user: undefined, otpGenerated: '123456', otpInput: '123456', otpVerified: true, newPassword: 'newPassword2', confirmPassword: 'newPassword2' }));
  assert.ok(validateForgotPasswordByOtp({ user, otpGenerated: null, otpInput: '', otpVerified: false, newPassword: 'newPassword2', confirmPassword: 'newPassword2' }));
  assert.ok(validateForgotPasswordByOtp({ user, otpGenerated: '123456', otpInput: '654321', otpVerified: false, newPassword: 'newPassword2', confirmPassword: 'newPassword2' }));
  assert.equal(validateForgotPasswordByOtp({ user, otpGenerated: '123456', otpInput: '123456', otpVerified: true, newPassword: 'newPassword2', confirmPassword: 'newPassword2' }), null);
});

test('normalizeSupabaseUrl converts dashboard URLs and validates project URLs', () => {
  assert.equal(
    normalizeSupabaseUrl('https://supabase.com/dashboard/project/pgrzlmofushaagvujglb/settings/api-keys'),
    'https://pgrzlmofushaagvujglb.supabase.co'
  );
  assert.equal(
    normalizeSupabaseUrl('https://pgrzlmofushaagvujglb.supabase.co/rest/v1'),
    'https://pgrzlmofushaagvujglb.supabase.co'
  );
  assert.equal(normalizeSupabaseUrl('javascript:alert(1)'), null);
  assert.equal(normalizeSupabaseUrl(''), null);
  assert.equal(normalizeSupabaseUrl('https://supabase.com/dashboard'), null);
});

test('formatLoginDateTime formats date into readable non-empty timestamp', () => {
  const formatted = formatLoginDateTime(new Date('2026-12-23T08:15:00Z'));
  assert.ok(formatted.includes('2026'));
  assert.ok(formatted.includes('Dec'));
});

test('reorderItems moves elements immutably and guards out-of-bounds indices', () => {
  const input = ['a', 'b', 'c', 'd'];
  assert.deepEqual(reorderItems(input, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(reorderItems(input, 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(input, ['a', 'b', 'c', 'd']);
  assert.deepEqual(reorderItems(input, -1, 2), input);
  assert.deepEqual(reorderItems(input, 1, 9), input);
});

test('SUPPORT_PROBLEM_CATEGORIES includes Other and Login Problem', () => {
  assert.ok(SUPPORT_PROBLEM_CATEGORIES.includes('Login Problem'));
  assert.ok(SUPPORT_PROBLEM_CATEGORIES.includes('Other'));
});

test('buildAiSupportFallbackReply surfaces active admin restrictions clearly', () => {
  const reply = buildAiSupportFallbackReply({
    category: 'Registration Closed / Issue',
    userMessage: 'Register nahi ho raha',
    userName: 'Amit',
    allowRegistrations: false,
    maintenanceMode: true,
    otpRequiredForLogin: true,
    passwordLocked: true,
    accountStatus: 'Timer Pending',
  });
  assert.ok(reply.includes('Amit'));
  assert.ok(reply.includes('Maintenance Mode'));
  assert.ok(reply.includes('Registration बंद'));
  assert.ok(reply.includes('OTP verification'));
  assert.ok(reply.includes('Password Change'));
  assert.ok(reply.includes('Timer Lock'));
});

test('MIN_PASSWORD_LENGTH matches Supabase Auth minimum (6 characters)', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 6);
});

test('formatSupabaseSyncError formats missing table, missing column, RLS blocked, confirm email, and generic errors', () => {
  assert.ok(formatSupabaseSyncError({ missingTable: true }).includes('tables missing'));
  assert.ok(formatSupabaseSyncError({ missingColumn: true }).includes('columns missing'));
  assert.ok(formatSupabaseSyncError({ rlsBlocked: true }).includes('RLS policy'));
  assert.ok(formatSupabaseSyncError({ needsEmailConfirm: true }).includes('Email confirmation'));
  assert.ok(formatSupabaseSyncError({ error: 'Network down' }).includes('Network down'));
  assert.ok(formatSupabaseSyncError({}).includes('Supabase save failed'));
});

test('classifyLoginIdentifier detects email, mobile, username, @handle, and invalid strings', () => {
  assert.equal(classifyLoginIdentifier('user@gmail.com'), 'email');
  assert.equal(classifyLoginIdentifier('bad@email'), 'username');
  assert.equal(classifyLoginIdentifier('@ravi_patna'), 'username');
  assert.equal(normalizeLoginIdentifier('@ravi_patna'), 'ravi_patna');
  assert.equal(normalizeLoginIdentifier('user@gmail.com'), 'user@gmail.com');
  assert.equal(classifyLoginIdentifier('9876543210'), 'mobile');
  assert.equal(classifyLoginIdentifier('+91 98765-43210'), 'mobile');
  assert.equal(classifyLoginIdentifier('raju_patna'), 'username');
  assert.equal(classifyLoginIdentifier('12345'), 'username');
  assert.equal(classifyLoginIdentifier('@a'), 'invalid');
  assert.equal(classifyLoginIdentifier('ab'), 'invalid');
  assert.equal(classifyLoginIdentifier('   '), 'invalid');
});

test('findRegisteredUsers allows multiple User IDs with the same mobile number', () => {
  const users: UserProfile[] = [
    {
      id: '1', fullName: 'User One', dob: '1999-01-01', gender: 'Male', mobile: '9876543210',
      email: 'one@example.com', country: 'India', state: 'Bihar', district: 'Patna',
      username: 'user_one', password: '', avatarType: 'emoji', avatarValue: '😊', status: 'Active', registeredAt: 'Today',
    },
    {
      id: '2', fullName: 'User Two', dob: '2000-01-01', gender: 'Female', mobile: '9876543210',
      email: 'two@example.com', country: 'India', state: 'Bihar', district: 'Gaya',
      username: 'user_two', password: '', avatarType: 'emoji', avatarValue: '😎', status: 'Active', registeredAt: 'Today',
    },
  ];
  assert.equal(findRegisteredUsers(users, '9876543210').length, 2);
  assert.equal(findRegisteredUsers(users, 'user_two').length, 1);
  assert.equal(findRegisteredUsers(users, 'one@example.com').length, 1);
});

test('updateSecurityLocks keeps master lockEntireProfile synced with all individual locks including lockAddress', () => {
  const base: SecurityLocks = {
    lockProfilePhoto: false,
    lockFullName: false,
    lockUsername: false,
    lockMobile: false,
    lockDob: false,
    lockEmail: false,
    lockGender: false,
    lockAddress: false,
    lockPassword: false,
    lockEntireProfile: false,
  };
  const allOn = updateSecurityLocks(base, 'lockEntireProfile', true);
  assert.equal(allOn.lockEntireProfile, true);
  for (const k of INDIVIDUAL_LOCK_KEYS) {
    assert.equal(allOn[k], true, `Expected ${k} to turn ON with lockEntireProfile`);
  }
  // Turning any single item OFF turns master OFF
  const oneOff = updateSecurityLocks(allOn, 'lockAddress', false);
  assert.equal(oneOff.lockAddress, false);
  assert.equal(oneOff.lockEntireProfile, false);
  // Turning that last item back ON turns master back ON automatically
  const backOn = updateSecurityLocks(oneOff, 'lockAddress', true);
  assert.equal(backOn.lockAddress, true);
  assert.equal(backOn.lockEntireProfile, true);
  // Turning master OFF turns every item OFF
  const allOff = updateSecurityLocks(backOn, 'lockEntireProfile', false);
  assert.equal(allOff.lockEntireProfile, false);
  for (const k of INDIVIDUAL_LOCK_KEYS) {
    assert.equal(allOff[k], false);
  }
});

test('diffProfileFields detects personal changes and ignores photo/password', () => {
  const prev: UserProfile = {
    id: '1', fullName: 'Amit Kumar', dob: '1998-05-10', gender: 'Male', mobile: '9876543210',
    email: 'amit@example.com', country: 'India', state: 'Bihar', district: 'Patna',
    username: 'amit_01', password: 'old', avatarType: 'emoji', avatarValue: '😊', status: 'Active', registeredAt: 'Today',
  };
  const next: UserProfile = {
    ...prev,
    fullName: 'Amit Singh',
    district: 'Gaya',
    password: 'new',
    avatarValue: '😎',
  };
  const changes = diffProfileFields(prev, next);
  assert.deepEqual(changes, [
    { field: 'fullName', label: 'Full Name', oldValue: 'Amit Kumar', newValue: 'Amit Singh' },
    { field: 'district', label: 'District', oldValue: 'Patna', newValue: 'Gaya' },
  ]);
});

test('generateRucApplicationNumber increments RUC/2027/xxxx sequentially', () => {
  assert.equal(generateRucApplicationNumber([]), 'RUC/2027/0001');
  assert.equal(
    generateRucApplicationNumber([{ id: 'RUC/2027/0001' }, { id: 'RUC/2027/0009' }]),
    'RUC/2027/0010'
  );
});

test('advanceAiCheckedApplications promotes apps to Admin Review after 2 minutes', () => {
  const start = 1_700_000_000_000;
  const app: ApplicationRecord = {
    id: 'RUC/2027/0001',
    applicantName: 'Amit',
    mobile: '9876543210',
    serviceType: 'Profile Update Request',
    category: 'Profile Update',
    date: '25 Dec 2026',
    fee: 0,
    status: 'AI Check',
    kind: 'profile_change',
    submittedAtMs: start,
    aiCheckCompletesAtMs: start + AI_CHECK_DURATION_MS,
    stageHistory: [{ stage: 'Submitted', atMs: start, atLabel: '25 Dec 2026' }],
  };
  const before = advanceAiCheckedApplications([app], start + 60_000);
  assert.equal(before.changed, false);
  assert.equal(before.apps[0].status, 'AI Check');
  assert.ok(getApplicationCurrentLocation(app, start + 60_000).includes('AI Check Desk'));

  const after = advanceAiCheckedApplications([app], start + AI_CHECK_DURATION_MS);
  assert.equal(after.changed, true);
  assert.deepEqual(after.promotedIds, ['RUC/2027/0001']);
  assert.equal(after.apps[0].status, 'Admin Review');
  assert.ok((after.apps[0].stageHistory || []).length >= 3);
  assert.ok(getApplicationCurrentLocation(after.apps[0]).includes('Pending Review'));
});
