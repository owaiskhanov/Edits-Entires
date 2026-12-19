import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLineItemsCsv,
  buildPayrollSummaryCsv,
  canEditorDeleteSubmission,
  canEditorEditSubmission,
  computeEditorPayrollRows,
  computeMonthlyEditorBreakdown,
  computeSheetTotals,
  deriveMonthKey,
  escapeCsvCell,
  filterSubmissions,
  formatDuration,
  isAdminEmail,
  sanitizeRate,
  sortSubmissions,
  validateSubmissionInput,
} from './ledger';
import type { UserProfile, VideoSubmission } from '../types/ledger';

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
    title: 'Launch Teaser Reel v2',
    clientOrBrand: 'Nora Studio',
    format: 'Reel',
    videoUrl: 'https://drive.google.com/file/d/abc123',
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
    title: 'Founder Q&A Short',
    clientOrBrand: 'Nora Studio',
    format: 'Short',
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
    clientOrBrand: 'Velo Coffee',
    format: 'Ad Cut',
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
    title: 'Morning Espresso TikTok',
    clientOrBrand: 'Velo Coffee',
    format: 'TikTok',
    videoUrl: 'https://drive.google.com/file/d/xyz789',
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
    title: 'November Recap Reel',
    clientOrBrand: 'Kite Labs',
    format: 'Reel',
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

test('isAdminEmail matches Stalitemedia@gmail.com case-insensitively and rejects others', () => {
  assert.equal(isAdminEmail('Stalitemedia@gmail.com'), true);
  assert.equal(isAdminEmail('stalitemedia@gmail.com'), true);
  assert.equal(isAdminEmail('  STALITEMEDIA@GMAIL.COM  '), true);
  assert.equal(isAdminEmail('owaiskhan722@gmail.com'), true);
  assert.equal(isAdminEmail('editor@example.com'), false);
  assert.equal(isAdminEmail(null), false);
});

test('deriveMonthKey and formatDuration work accurately', () => {
  assert.equal(deriveMonthKey('2026-12-19'), '2026-12');
  assert.equal(deriveMonthKey('bad-date'), '');
  assert.equal(formatDuration(42), '0:42');
  assert.equal(formatDuration(95), '1:35');
  assert.equal(formatDuration(0), '—');
});

test('validateSubmissionInput blocks bad URLs, short titles, and invalid dates', () => {
  const bad = validateSubmissionInput({
    title: 'A',
    clientOrBrand: 'Brand',
    format: 'Reel',
    videoUrl: 'javascript:alert(1)',
    durationSec: '4000',
    deliveredDate: '12/19/2026',
    editorNote: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.videoUrl);
  assert.ok(bad.errors.durationSec);
  assert.ok(bad.errors.deliveredDate);

  const ok = validateSubmissionInput({
    title: '  Hook Cut #4  ',
    clientOrBrand: '  Kite  ',
    format: 'Short',
    videoUrl: 'https://drive.google.com/file/d/123',
    durationSec: '48',
    deliveredDate: '2026-12-19',
    editorNote: 'Final audio pass',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized?.monthKey, '2026-12');
  assert.equal(ok.sanitized?.durationSec, 48);
  assert.equal(ok.sanitized?.title, 'Hook Cut #4');
});

test('sanitizeRate rejects negative, NaN, and oversized values', () => {
  assert.equal(sanitizeRate('35.50'), 35.5);
  assert.equal(sanitizeRate(0), 0);
  assert.equal(sanitizeRate(-10), null);
  assert.equal(sanitizeRate('abc'), null);
  assert.equal(sanitizeRate(200000), null);
});

test('canEditorEditSubmission and canEditorDeleteSubmission enforce terminal locking', () => {
  assert.equal(canEditorEditSubmission(sampleSubmissions[0], 'ed_1'), false); // Approved
  assert.equal(canEditorEditSubmission(sampleSubmissions[2], 'ed_1'), true); // Changes Requested
  assert.equal(canEditorEditSubmission(sampleSubmissions[3], 'ed_1'), false); // Wrong editor
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[3], 'ed_2'), true); // Pending & owner
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[2], 'ed_1'), false); // Changes Requested
  assert.equal(canEditorDeleteSubmission(sampleSubmissions[0], 'ed_1'), false); // Approved
});

test('computeEditorPayrollRows computes monthly approved counts and unpaid payout due', () => {
  const rows = computeEditorPayrollRows(sampleSubmissions, sampleUsers, '2026-12');
  assert.equal(rows.length, 2);

  const maya = rows.find((r) => r.editorUid === 'ed_1');
  assert.ok(maya);
  assert.equal(maya.submittedCount, 3);
  assert.equal(maya.approvedCount, 2);
  assert.equal(maya.unpaidApprovedCount, 1);
  assert.equal(maya.paidApprovedCount, 1);
  assert.equal(maya.changesCount, 1);
  assert.equal(maya.payoutDue, 35);
  assert.equal(maya.paidAmount, 35);
  assert.equal(maya.totalApprovedValue, 70);

  const rohan = rows.find((r) => r.editorUid === 'ed_2');
  assert.ok(rohan);
  assert.equal(rohan.submittedCount, 1);
  assert.equal(rohan.pendingCount, 1);
  assert.equal(rohan.approvedCount, 0);
  assert.equal(rohan.payoutDue, 0);
});

test('computeSheetTotals and computeMonthlyEditorBreakdown aggregate cleanly', () => {
  const dec = sampleSubmissions.filter((s) => s.monthKey === '2026-12');
  const totals = computeSheetTotals(dec);
  assert.equal(totals.rowCount, 4);
  assert.equal(totals.approvedCount, 2);
  assert.equal(totals.unpaidApprovedCount, 1);
  assert.equal(totals.paidApprovedCount, 1);
  assert.equal(totals.pendingCount, 1);
  assert.equal(totals.changesCount, 1);
  assert.equal(totals.totalDurationSec, 157);

  const rohanMonthly = computeMonthlyEditorBreakdown(
    sampleSubmissions.filter((s) => s.editorUid === 'ed_2')
  );
  assert.equal(rohanMonthly.length, 2);
  assert.equal(rohanMonthly[0].monthKey, '2026-12');
  assert.equal(rohanMonthly[1].monthKey, '2026-11');
  assert.equal(rohanMonthly[1].paidCount, 1);
});

test('filterSubmissions and sortSubmissions work accurately', () => {
  const filtered = filterSubmissions(sampleSubmissions, {
    search: 'espresso',
    monthKey: '2026-12',
    status: 'Pending',
    format: 'ALL',
    editorUid: 'ALL',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].submissionId, 'sub_4');

  const sortedByDur = sortSubmissions(sampleSubmissions, 'durationSec', 'desc');
  assert.equal(sortedByDur[0].submissionId, 'sub_5');
  assert.equal(sortedByDur[sortedByDur.length - 1].submissionId, 'sub_4');
});

test('escapeCsvCell neutralizes spreadsheet formula injection and handles commas/quotes', () => {
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell('Hook, "Final"'), '"Hook, ""Final"""');

  const rows = computeEditorPayrollRows(sampleSubmissions, sampleUsers, '2026-12');
  const summaryCsv = buildPayrollSummaryCsv(rows, '2026-12');
  assert.ok(summaryCsv.startsWith('Period,Editor Name,Editor Email'));
  assert.ok(summaryCsv.includes('Maya Chen,maya@example.com,3,0,1,2,1,1,35.00,USD,35.00,35.00,70.00'));

  const lineCsv = buildLineItemsCsv(sampleSubmissions.slice(0, 2), sampleUsers, '2026-12');
  assert.ok(lineCsv.startsWith('Period,Delivered Date,Editor Name'));
  assert.ok(lineCsv.includes('Launch Teaser Reel v2'));
});
