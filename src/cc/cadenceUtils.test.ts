import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBrandMatchKey,
  buildCalendarMonthGrid,
  buildLedgerSyncPayload,
  buildPresetBrands,
  buildReelDedupeKey,
  computeStageCounts,
  countBrandReelsForMonth,
  filterReelsByStage,
  findMatchingRegisteredEditor,
  formatAuthSignInError,
  formatReadableDate,
  formatReadableSyncError,
  formatReelCountLabel,
  getCadenceTheme,
  groupReelsByDate,
  hasCustomLocalBrands,
  isCadencePath,
  isValidEntryLink,
  isValidLogoUrl,
  mergeEditorOptions,
  parseMediaEmbed,
  shiftMonth,
  shouldSyncEntryToLedger,
  validateBrandForm,
  validateReelForm,
  validateReelTitle,
} from './cadenceUtils';
import { CADENCE_THEMES, CONTENT_TYPES, PRESET_BRANDS, type CadenceReel } from './types';

test('PRESET_BRANDS has all 15 exact brands mapped to valid themes', () => {
  assert.equal(PRESET_BRANDS.length, 15);
  assert.equal(PRESET_BRANDS[0].name, 'Skin Vibes');
  assert.equal(PRESET_BRANDS[0].theme, 'blush');
  assert.equal(PRESET_BRANDS[14].name, 'Dr Anju');
  assert.equal(PRESET_BRANDS[14].theme, 'seafoam');
  const built = buildPresetBrands();
  assert.equal(built.length, 15);
  assert.equal(CADENCE_THEMES.length, 8);
  assert.equal(getCadenceTheme('ochre').accent, '#8E7524');
});

test('formatReelCountLabel handles singular and plural counts cleanly', () => {
  assert.equal(formatReelCountLabel(0), '0 reels this month');
  assert.equal(formatReelCountLabel(1), '1 reel this month');
  assert.equal(formatReelCountLabel(4), '4 reels this month');
});

test('buildCalendarMonthGrid builds full 7-column weeks and highlights today', () => {
  const grid = buildCalendarMonthGrid(2026, 11, '2026-12-19'); // Dec 2026
  assert.equal(grid.length % 7, 0);
  const inMonth = grid.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  const todayCell = grid.find((c) => c.isToday);
  assert.equal(todayCell?.dateStr, '2026-12-19');
  assert.equal(formatReadableDate('2026-12-19'), 'Sat, December 19');
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});

test('validateBrandForm and isValidLogoUrl accept blank or http(s) URLs and reject invalid ones', () => {
  assert.equal(isValidLogoUrl(''), true);
  assert.equal(isValidLogoUrl('https://cdn.example.com/logo.png'), true);
  assert.equal(isValidLogoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLogoUrl('ftp://example.com/logo.png'), false);

  const bad = validateBrandForm({ name: '   ', logoUrl: 'not-a-url', theme: 'sky' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.logoUrl);

  const ok = validateBrandForm({ name: '  Skin Vibes  ', logoUrl: '', theme: 'blush' });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized?.name, 'Skin Vibes');
});

test('validateReelTitle rejects empty or oversized titles', () => {
  assert.equal(validateReelTitle('   ').valid, false);
  assert.equal(validateReelTitle('a'.repeat(121)).valid, false);
  assert.deepEqual(validateReelTitle('  Morning Routine Cut  '), {
    valid: true,
    title: 'Morning Routine Cut',
  });
});

test('validateReelForm validates contentType, title, link, editor, and date', () => {
  assert.deepEqual([...CONTENT_TYPES], [
    'Reel',
    'Carousel',
    'Story',
    'Static Post',
    'Short',
    'Other',
  ]);
  assert.equal(isValidEntryLink(''), true);
  assert.equal(isValidEntryLink('https://drive.google.com/file/d/abc'), true);
  assert.equal(isValidEntryLink('javascript:alert(1)'), false);

  const bad = validateReelForm({
    contentType: 'Reel',
    title: '  ',
    link: 'not-a-link',
    editorName: 'A'.repeat(85),
    editorUid: '',
    date: '19-12-2026',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.link);
  assert.ok(bad.errors.editorName);
  assert.ok(bad.errors.date);

  const ok = validateReelForm({
    contentType: 'Short',
    title: '  Skincare Myths  ',
    link: 'https://example.com/post',
    editorName: '  Aryan  ',
    editorUid: 'uid_aryan_1',
    date: '2026-12-25',
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.sanitized, {
    contentType: 'Short',
    title: 'Skincare Myths',
    link: 'https://example.com/post',
    editorName: 'Aryan',
    editorUid: 'uid_aryan_1',
    date: '2026-12-25',
    monthKey: '2026-12',
  });

  assert.deepEqual(mergeEditorOptions(['Zara', 'Aryan'], ['aryan', '  ', 'Kabir']), [
    'Aryan',
    'Kabir',
    'Zara',
  ]);
});

test('shouldSyncEntryToLedger and buildLedgerSyncPayload prevent duplicates and gate on admin + link + registered uid', () => {
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: false,
      link: 'https://example.com/v',
      editorUid: 'u1',
    }),
    'none'
  );
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: true,
      link: '',
      editorUid: 'u1',
    }),
    'create'
  );
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: true,
      link: 'not-a-valid-url',
      editorUid: 'u1',
    }),
    'none'
  );
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: true,
      link: 'https://example.com/v',
      editorUid: '',
    }),
    'none'
  );
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: true,
      link: 'https://example.com/v',
      editorUid: 'u1',
    }),
    'create'
  );
  assert.equal(
    shouldSyncEntryToLedger({
      isAdmin: true,
      link: 'https://example.com/v2',
      editorUid: 'u1',
      existingLinkedSubmissionId: 'vid_123',
    }),
    'update'
  );

  assert.deepEqual(
    buildLedgerSyncPayload({
      brandName: 'Skin Vibes',
      contentType: 'Carousel',
      title: 'Winter Routine',
      link: 'https://example.com/v2',
      date: '2026-12-22',
    }),
    {
      title: 'Winter Routine',
      clientOrBrand: 'Skin Vibes',
      format: 'Carousel',
      videoUrl: 'https://example.com/v2',
      deliveredDate: '2026-12-22',
      monthKey: '2026-12',
    }
  );
});

test('stage counts, filtering, grouping by date, and brand month counts work accurately', () => {
  const reels: CadenceReel[] = [
    {
      reelId: 'r1',
      brandId: 'b1',
      ownerId: 'u1',
      title: 'Hook A',
      contentType: 'Reel',
      link: '',
      editorName: '',
      editorUid: '',
      linkedSubmissionId: '',
      date: '2026-12-19',
      monthKey: '2026-12',
      stage: 'Planned',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      reelId: 'r2',
      brandId: 'b1',
      ownerId: 'u1',
      title: 'Hook B',
      contentType: 'Carousel',
      link: 'https://example.com/b',
      editorName: 'Aryan',
      editorUid: 'u_aryan',
      linkedSubmissionId: 'vid_1',
      date: '2026-12-19',
      monthKey: '2026-12',
      stage: 'Posted',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
    {
      reelId: 'r3',
      brandId: 'b2',
      ownerId: 'u1',
      title: 'Teaser',
      contentType: 'Story',
      link: '',
      editorName: '',
      editorUid: '',
      linkedSubmissionId: '',
      date: '2026-12-20',
      monthKey: '2026-12',
      stage: 'Filmed',
      createdAtMs: 3,
      updatedAtMs: 3,
    },
  ];

  assert.deepEqual(computeStageCounts(reels), {
    All: 3,
    Planned: 1,
    Filmed: 1,
    Posted: 1,
  });
  assert.equal(filterReelsByStage(reels, 'Filmed').length, 1);
  assert.equal(groupReelsByDate(reels).get('2026-12-19')?.length, 2);
  const perBrand = countBrandReelsForMonth(reels, '2026-12');
  assert.equal(perBrand.get('b1'), 2);
  assert.equal(perBrand.get('b2'), 1);
});

test('isCadencePath matches /cc cleanly', () => {
  assert.equal(isCadencePath('/cc'), true);
  assert.equal(isCadencePath('/cc/'), true);
  assert.equal(isCadencePath('/CC'), true);
  assert.equal(isCadencePath('/cc/brand/1'), true);
  assert.equal(isCadencePath('/'), false);
  assert.equal(isCadencePath('/cca'), false);
});

test('hasCustomLocalBrands detects logos, renames, theme changes, and added brands', () => {
  const presets = buildPresetBrands('local');
  assert.equal(hasCustomLocalBrands(presets), false);

  const withLogo = presets.map((b, i) =>
    i === 0 ? { ...b, logoUrl: 'https://example.com/logo.png' } : b
  );
  assert.equal(hasCustomLocalBrands(withLogo), true);

  const renamed = presets.map((b, i) => (i === 1 ? { ...b, name: 'Ezzi Studio' } : b));
  assert.equal(hasCustomLocalBrands(renamed), true);

  assert.equal(hasCustomLocalBrands(presets.slice(0, 14)), true);
  assert.equal(hasCustomLocalBrands([]), false);
});

test('findMatchingRegisteredEditor matches name or email case-insensitively and formatReadableSyncError simplifies JSON errors', () => {
  const registered = [
    { uid: 'u1', displayName: 'Aryan Patel', email: 'aryan@example.com' },
    { uid: 'u2', displayName: 'Rohan', email: 'rohan@example.com' },
  ];
  assert.equal(findMatchingRegisteredEditor('  aryan patel ', registered)?.uid, 'u1');
  assert.equal(findMatchingRegisteredEditor('ROHAN@EXAMPLE.COM', registered)?.uid, 'u2');
  assert.equal(findMatchingRegisteredEditor('Unknown', registered), null);

  assert.equal(
    formatReadableSyncError(new Error('{"error":"Missing or insufficient permissions.","authInfo":{}}')),
    'Permission denied while syncing to Ledger. Make sure you are signed in as an admin and the selected editor has signed into Stalite Ledger at least once.'
  );
  assert.equal(
    formatReadableSyncError(new Error('{"error":"weird","authInfo":{}}'), 'Fallback message'),
    'Fallback message'
  );
});

test('parseMediaEmbed parses Instagram, YouTube Shorts, Google Drive, direct video, and rejects unsafe URLs', () => {
  const igReel = parseMediaEmbed('https://www.instagram.com/reel/C9xYz123AbC/?igsh=abc');
  assert.equal(igReel?.provider, 'instagram');
  assert.equal(igReel?.embedUrl, 'https://www.instagram.com/reel/C9xYz123AbC/embed/');

  const igProfileReel = parseMediaEmbed('https://instagram.com/skinvibes/reels/D123_abc/');
  assert.equal(igProfileReel?.provider, 'instagram');
  assert.equal(igProfileReel?.embedUrl, 'https://www.instagram.com/reel/D123_abc/embed/');

  const igPost = parseMediaEmbed('https://www.instagram.com/p/AbCdEf12345/');
  assert.equal(igPost?.label, 'Instagram Post');
  assert.equal(igPost?.embedUrl, 'https://www.instagram.com/p/AbCdEf12345/embed/');

  const ytShort = parseMediaEmbed('https://youtube.com/shorts/dQw4w9WgXcQ');
  assert.equal(ytShort?.provider, 'youtube');
  assert.equal(ytShort?.embedUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const gdrive = parseMediaEmbed('https://drive.google.com/file/d/1aBcDeFgHiJkLmN/view?usp=sharing');
  assert.equal(gdrive?.provider, 'gdrive');
  assert.equal(gdrive?.embedUrl, 'https://drive.google.com/file/d/1aBcDeFgHiJkLmN/preview');

  const direct = parseMediaEmbed('https://cdn.example.com/reel-cut.mp4');
  assert.equal(direct?.provider, 'video');

  assert.equal(parseMediaEmbed('javascript:alert(1)'), null);
  assert.equal(parseMediaEmbed(''), null);
});

test('buildBrandMatchKey, buildReelDedupeKey, and formatAuthSignInError behave cleanly', () => {
  assert.equal(buildBrandMatchKey('  Skin   Vibes '), 'skin vibes');
  assert.equal(
    buildReelDedupeKey('  Skin Vibes ', '2026-12-10', '  Morning   Routine '),
    buildReelDedupeKey('skin vibes', '2026-12-10', 'morning routine')
  );
  assert.equal(formatAuthSignInError({ code: 'auth/popup-closed-by-user' }), null);
  assert.ok(formatAuthSignInError({ code: 'auth/popup-blocked' })?.includes('blocked'));
  assert.ok(
    formatAuthSignInError({ code: 'auth/unauthorized-domain' })?.includes('Authorized domains')
  );
});
