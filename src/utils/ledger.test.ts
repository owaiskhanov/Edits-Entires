import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLineItemsCsv,
  buildPayrollSummaryCsv,
  canEditorDeleteSubmission,
  canEditorEditSubmission,
  collectAvailableBrands,
  computeEditorPayrollRows,
  computeMonthlyEditorBreakdown,
  computeSheetTotals,
  deriveMonthKey,
  escapeCsvCell,
  filterSubmissions,
  formatDuration,
  getBrandStyle,
  groupSubmissionsByBrand,
  groupSubmissionsByEditor,
  isAdminEmail,
  sanitizeRate,
  sortSubmissions,
  validateSubmissionInput,
} from './ledger';
import { BRANDS, type UserProfile, type VideoSubmission } from '../types/ledger';

const sampleUsers: UserProfile[] = [
  {
    uid: 'ed_1',
    displayName: 'Maya Chen',
    email: 'maya@example.com',
    photoURL: '',
    role: 'editor',
    payRatePerVideo: 35,
    currency: 'USD',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  {
    uid: 'ed_2',
    displayName: 'Rohan Patel',
    email: 'rohan@example.com',
    photoURL: '',
    role: 'editor',
    payRatePerVideo: 40,
    currency: 'USD',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

const sampleSubmissions: VideoSubmission[] = [
  {
    submissionId: 'sub_1',
    editorUid: 'ed_1',
    editorName: 'Maya Chen',
    title: 'Launch Teaser v2',
    clientOrBrand: 'Skin Vibes',
    format: 'Video',
    videoUrl: '',
    durationSec: 42,
    deliveredDate: '2026-12-03',
    monthKey: '2026-12',
    status: 'Approved',
    payrollStatus: 'Unpaid',
    paidDate: '',
    editorNote: 'Tightened intro hook',
    adminNote: 'Looks crisp',
    approvedByUid: 'admin_1',
    createdAtMs: 100,
    updatedAtMs: 120,
  },
  {
    submissionId: 'sub_2',
    editorUid: 'ed_1',
    editorName: 'Maya Chen',
    title: 'Founder Q&A Cut',
    clientOrBrand: 'CPLSS',
    format: 'Video',
    videoUrl: 'https://frame.io/reviews/qna',
    durationSec: 58,
    deliveredDate: '2026-12-08',
    monthKey: '2026-12',
    status: 'Approved',
    payrollStatus: 'Paid',
    paidDate: '2026-12-10',
    editorNote: '',
    adminNote: '',
    approvedByUid: 'admin_1',
    createdAtMs: 200,
    updatedAtMs: 220,
  },
  {
    submissionId: 'sub_3',
    editorUid: 'ed_1',
    editorName: 'Maya Chen',
    title: 'Holiday Promo Cut',
    clientOrBrand: 'Skin Vibes',
    format: 'Video',
    videoUrl: 'https://dropbox.com/s/holiday',
    durationSec: 30,
    deliveredDate: '2026-12-12',
    monthKey: '2026-12',
    status: 'Changes Requested',
    payrollStatus: 'Unpaid',
    paidDate: '',
    editorNote: '',
    adminNote: 'Swap end card logo',
    approvedByUid: '',
    createdAtMs: 300,
    updatedAtMs: 320,
  },
  {
    submissionId: 'sub_4',
    editorUid: 'ed_2',
    editorName: 'Rohan Patel',
    title: 'Clinic Walkthrough',
    clientOrBrand: 'Dr Anju',
    format: 'Video',
    videoUrl: '',
    durationSec: 27,
    deliveredDate: '2026-12-14',
    monthKey: '2026-12',
    status: 'Pending',
    payrollStatus: 'Unpaid',
    paidDate: '',
    editorNote: 'Audio normalized',
    adminNote: '',
    approvedByUid: '',
    createdAtMs: 400,
    updatedAtMs: 400,
  },
  {
    submissionId: 'sub_5',
    editorUid: 'ed_2',
    editorName: 'Rohan Patel',
    title: 'November Recap',
    clientOrBrand: 'KRC',
    format: 'Video',
    videoUrl: 'https://drive.google.com/file/d/nov01',
    durationSec: 65,
    deliveredDate: '2026-11-28',
    monthKey: '2026-11',
    status: 'Approved',
    payrollStatus: 'Paid',
    paidDate: '2026-12-01',
    editorNote: '',
    adminNote: '',
    approvedByUid: 'admin_1',
    createdAtMs: 50,
    updatedAtMs: 60,
  },
];

test('BRANDS contains all 15 brands sorted alphabetically with unique pastel backgrounds', () => {
  assert.equal(BRANDS.length, 15);
  const names = BRANDS.map((b) => b.name);
  const sorted = [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  assert.deepEqual(names, sorted);
  const uniqueBgs = new Set(BRANDS.map((b) => b.bg));
  assert.equal(uniqueBgs.size, 15);
  assert.equal(getBrandStyle('Skin Vibes').name, 'Skin Vibes');
  assert.equal(getBrandStyle('Unknown Brand').bg, '#F1F5F9');
});

test('isAdminEmail matches Stalitemedia@gmail.com case-insensitively and rejects others', () => {
  assert.equal(isAdminEmail('Stalitemedia@gmail.com'), true);
  assert.equal(isAdminEmail('stalitemedia@gmail.com'), true);
  assert.equal(isAdminEmail('owaiskhan722@gmail.com'), true);
  assert.equal(isAdminEmail('editor@example.com'), false);
  assert.equal(isAdminEmail(null), false);
});

test('deriveMonthKey and formatDuration work accurately', () => {
  assert.equal(deriveMonthKey('2026-12-19'), '2026-12');
  assert.equal(deriveMonthKey('bad-date'), '');
  assert.equal(formatDuration(42), '0:42');
  assert.equal(formatDuration(95), '1:35');
  assert.equal(formatDuration(0), '-');
});

test('validateSubmissionInput allows optional blank link and requires Brand', () => {
  const noLinkOk = validateSubmissionInput({
    title: 'Clinic Intro Cut',
    clientOrBrand: 'Dr Urusa',
    videoUrl: '',
    durationSec: '45',
    deliveredDate: '2026-12-19',
    editorNote: '',
  });
  assert.equal(noLinkOk.valid, true);
  assert.equal(noLinkOk.sanitized?.videoUrl, '');
  assert.equal(noLinkOk.sanitized?.format, 'Video');

  const bad = validateSubmissionInput({
    title: 'A',
    clientOrBrand: '',
    videoUrl: 'javascript:alert(1)',
    durationSec: '4000',
    deliveredDate: '12/19/2026',
    editorNote: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.clientOrBrand);
  assert.ok(bad.errors.videoUrl);
  assert.ok(bad.errors.durationSec);
  assert.ok(bad.errors.deliveredDate);
});

test('sanitizeRate rejects negative, NaN, and oversized values', () => {
  assert.equal(sanitizeRate('35.50'), 35.5);
  assert.equal(sanitizeRate(0), 0);
  assert.equal(sanitizeRate(-10), null);
  assert.equal(sanitizeRate('abc'), null);
  assert.equal(sanitizeRate(200000), null);
});

test('canEditorEditSubmission and canEditorDeleteSubmission enforce terminal locking', () => {
  assert.equal(canEditorEditSubmission(sampleSubmissions[0], 'ed_1'), false);
  assert.equal(canEditorEditSubmission(sampleSubmissions[2], 'ed_1'), true);
  assert.equal(canEditorEditSubmission(sampleSubmissions[3], 'ed_1'), false);
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[3], 'ed_2'), true);
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[2], 'ed_1'), false);
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[0], 'ed_1'), false);
});

test('groupSubmissionsByEditor and groupSubmissionsByBrand group and count cleanly', () => {
  const byEditor = groupSubmissionsByEditor(sampleSubmissions);
  assert.equal(byEditor.length, 2);
  assert.equal(byEditor[0].label, 'Maya Chen');
  assert.equal(byEditor[0].totals.rowCount, 3);
  assert.equal(byEditor[0].totals.approvedCount, 2);

  const byBrand = groupSubmissionsByBrand(sampleSubmissions);
  assert.equal(byBrand.length, 4);
  const skinVibes = byBrand.find((g) => g.label === 'Skin Vibes');
  assert.ok(skinVibes);
  assert.equal(skinVibes.rows.length, 2);
  assert.equal(skinVibes.brandStyle?.bg, '#F5E6E1');
});

test('computeEditorPayrollRows computes monthly approved counts and unpaid payout due', () => {
  const rows = computeEditorPayrollRows(sampleSubmissions, sampleUsers, '2026-12');
  const maya = rows.find((r) => r.editorUid === 'ed_1');
  assert.ok(maya);
  assert.equal(maya.submittedCount, 3);
  assert.equal(maya.approvedCount, 2);
  assert.equal(maya.unpaidApprovedCount, 1);
  assert.equal(maya.paidApprovedCount, 1);
  assert.equal(maya.payoutDue, 35);
});

test('computeSheetTotals, computeMonthlyEditorBreakdown, and collectAvailableBrands', () => {
  const dec = sampleSubmissions.filter((s) => s.monthKey === '2026-12');
  const totals = computeSheetTotals(dec);
  assert.equal(totals.rowCount, 4);
  assert.equal(totals.approvedCount, 2);
  assert.equal(totals.totalDurationSec, 157);

  const brands = collectAvailableBrands(sampleSubmissions);
  assert.equal(brands.length, 15);
  assert.equal(brands[0], 'CPLSS');

  const rohanMonthly = computeMonthlyEditorBreakdown(
    sampleSubmissions.filter((s) => s.editorUid === 'ed_2')
  );
  assert.equal(rohanMonthly.length, 2);
});

test('filterSubmissions and sortSubmissions work by brand and search', () => {
  const filtered = filterSubmissions(sampleSubmissions, {
    search: 'clinic',
    monthKey: '2026-12',
    status: 'Pending',
    brand: 'Dr Anju',
    editorUid: 'ALL',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].submissionId, 'sub_4');

  const sortedByBrand = sortSubmissions(sampleSubmissions, 'clientOrBrand', 'asc');
  assert.equal(sortedByBrand[0].clientOrBrand, 'CPLSS');
});

test('escapeCsvCell and CSV builders omit Format column and include Brand', () => {
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(escapeCsvCell('Hook, "Final"'), '"Hook, ""Final"""');

  const rows = computeEditorPayrollRows(sampleSubmissions, sampleUsers, '2026-12');
  const summaryCsv = buildPayrollSummaryCsv(rows, '2026-12');
  assert.ok(summaryCsv.startsWith('Period,Editor Name,Editor Email'));

  const lineCsv = buildLineItemsCsv(sampleSubmissions.slice(0, 2), sampleUsers, '2026-12');
  assert.ok(lineCsv.includes(',Brand,Video Title,'));
  assert.ok(!lineCsv.includes(',Format,'));
  assert.ok(lineCsv.includes('Skin Vibes'));
});
