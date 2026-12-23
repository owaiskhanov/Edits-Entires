import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import {
  CADENCE_LIMITS,
  findMatchingRegisteredEditor,
  formatReadableSyncError,
  getTodayStr,
  isValidEntryLink,
  mergeEditorOptions,
  validateReelForm,
} from './cadenceUtils';
import { LinkMiniPlayer } from './LinkMiniPlayer';
import {
  CONTENT_TYPES,
  type CadenceReelFormInput,
  type ContentType,
  type RegisteredEditorOption,
} from './types';

interface AddReelModalProps {
  open: boolean;
  defaultDate: string;
  isAdmin: boolean;
  registeredEditors: RegisteredEditorOption[];
  manualEditors: string[];
  saving?: boolean;
  onAddManualEditor: (name: string) => void;
  onClose: () => void;
  onSubmit: (values: CadenceReelFormInput) => Promise<void> | void;
}

export function AddReelModal({
  open,
  defaultDate,
  isAdmin,
  registeredEditors,
  manualEditors,
  saving = false,
  onAddManualEditor,
  onClose,
  onSubmit,
}: AddReelModalProps) {
  const [contentType, setContentType] = useState<ContentType>('Reel');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [editorChoice, setEditorChoice] = useState(''); // '' | 'uid:...' | 'manual:...'
  const [date, setDate] = useState(defaultDate || getTodayStr());
  const [addingEditor, setAddingEditor] = useState(false);
  const [newEditorDraft, setNewEditorDraft] = useState('');
  const [errors, setErrors] = useState<{
    title?: string;
    link?: string;
    date?: string;
    editorName?: string;
    general?: string;
  }>({});
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setContentType('Reel');
    setTitle('');
    setLink('');
    setEditorChoice('');
    setDate(defaultDate || getTodayStr());
    setAddingEditor(false);
    setNewEditorDraft('');
    setErrors({});
    const timer = window.setTimeout(() => titleRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const registeredNamesLower = new Set(
    registeredEditors.map((e) => e.displayName.trim().toLowerCase())
  );
  const uniqueManualEditors = mergeEditorOptions(manualEditors).filter(
    (name) => !registeredNamesLower.has(name.toLowerCase())
  );

  const selectedRegistered = editorChoice.startsWith('uid:')
    ? registeredEditors.find((e) => e.uid === editorChoice.slice(4)) ?? null
    : null;
  const selectedManualName = editorChoice.startsWith('manual:')
    ? editorChoice.slice(7)
    : '';

  const matchedManualToRegistered = selectedManualName
    ? findMatchingRegisteredEditor(selectedManualName, registeredEditors)
    : null;
  const resolvedRegistered = selectedRegistered ?? matchedManualToRegistered;
  const resolvedEditorName = resolvedRegistered?.displayName ?? selectedManualName;
  const resolvedEditorUid = resolvedRegistered?.uid ?? '';

  function handleConfirmNewEditor() {
    const cleaned = newEditorDraft.trim().slice(0, CADENCE_LIMITS.editorNameMax);
    if (!cleaned) return;
    const matchedReg = findMatchingRegisteredEditor(cleaned, registeredEditors);
    if (matchedReg) {
      setEditorChoice(`uid:${matchedReg.uid}`);
    } else {
      onAddManualEditor(cleaned);
      setEditorChoice(`manual:${cleaned}`);
    }
    setNewEditorDraft('');
    setAddingEditor(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const check = validateReelForm({
      contentType,
      title,
      link,
      editorName: resolvedEditorName,
      editorUid: resolvedEditorUid,
      date,
    });
    if (!check.valid || !check.sanitized) {
      setErrors(check.errors);
      if (check.errors.title) titleRef.current?.focus();
      return;
    }
    setErrors({});
    try {
      await onSubmit(check.sanitized);
    } catch (err) {
      setErrors({
        general: formatReadableSyncError(err, 'Could not save entry.'),
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/30 px-4 py-6 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadence-add-entry-title"
    >
      <div className="max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-4">
          <h2
            id="cadence-add-entry-title"
            className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
          >
            Add Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-[#5D6660] transition-colors duration-150 hover:bg-[#F3F5F3] hover:text-[#1F2421] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cadence-entry-type"
                className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
              >
                Content Type
              </label>
              <select
                id="cadence-entry-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
                className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3 py-2 text-[14px] text-[#1F2421] focus:border-[#4A7859] focus:outline-none"
              >
                {CONTENT_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cadence-entry-date"
                className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
              >
                Date
              </label>
              <input
                id="cadence-entry-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3 py-2 text-[14px] text-[#1F2421] tabular-nums focus:border-[#4A7859] focus:outline-none"
              />
              {errors.date && (
                <p className="mt-1 text-[12px] text-[#A35864]" role="alert">
                  {errors.date}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="cadence-entry-title"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Title
            </label>
            <input
              ref={titleRef}
              id="cadence-entry-title"
              type="text"
              value={title}
              maxLength={CADENCE_LIMITS.reelTitleMax}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g. Morning skincare routine hook"
              className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2 text-[14px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
            />
            {errors.title && (
              <p className="mt-1 text-[12px] text-[#A35864]" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cadence-entry-link"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Link <span className="font-normal text-[#737C76]">(optional)</span>
            </label>
            <input
              id="cadence-entry-link"
              type="url"
              value={link}
              maxLength={CADENCE_LIMITS.reelLinkMax}
              onChange={(e) => {
                setLink(e.target.value);
                if (errors.link) setErrors((prev) => ({ ...prev, link: undefined }));
              }}
              placeholder="https://www.instagram.com/reel/..."
              className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2 text-[14px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
            />
            {errors.link && (
              <p className="mt-1 text-[12px] text-[#A35864]" role="alert">
                {errors.link}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="cadence-entry-editor"
                className="block text-[13px] font-medium text-[#1F2421]"
              >
                Editor
              </label>
              <button
                type="button"
                onClick={() => setAddingEditor((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4A7859] hover:text-[#355A41]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{addingEditor ? 'Cancel' : 'Add editor'}</span>
              </button>
            </div>

            <select
              id="cadence-entry-editor"
              value={editorChoice}
              onChange={(e) => setEditorChoice(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3 py-2 text-[14px] text-[#1F2421] focus:border-[#4A7859] focus:outline-none"
            >
              <option value="">Unassigned</option>
              {registeredEditors.length > 0 && (
                <optgroup label="Registered editors (syncs to Ledger)">
                  {registeredEditors.map((editor) => (
                    <option key={editor.uid} value={`uid:${editor.uid}`}>
                      {editor.email ? `${editor.displayName} (${editor.email})` : editor.displayName}
                    </option>
                  ))}
                </optgroup>
              )}
              {uniqueManualEditors.length > 0 && (
                <optgroup label="Added manually">
                  {uniqueManualEditors.map((name) => (
                    <option key={name} value={`manual:${name}`}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {addingEditor && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={newEditorDraft}
                  maxLength={CADENCE_LIMITS.editorNameMax}
                  onChange={(e) => setNewEditorDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmNewEditor();
                    }
                  }}
                  placeholder="Type editor name"
                  className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#D4DAD5] bg-white px-3 py-1.5 text-[13px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmNewEditor}
                  className="min-h-[38px] shrink-0 rounded-lg border border-[#D4DAD5] bg-[#F4F6F4] px-3 py-1.5 text-[13px] font-medium text-[#1F2421] hover:bg-[#E9EDE9]"
                >
                  Add
                </button>
              </div>
            )}

            {isAdmin && resolvedRegistered && (
              <p className="mt-1.5 text-[12px] text-[#2E7D52]">
                Will automatically add a Pending entry in {resolvedRegistered.displayName}&apos;s Ledger.
              </p>
            )}
            {isAdmin && !editorChoice && (
              <p className="mt-1.5 text-[12px] text-[#5D6660]">
                Saved on calendar only. Pick a registered editor to also show it in Stalite Ledger.
              </p>
            )}
            {isAdmin && selectedManualName && !resolvedRegistered && (
              <p className="mt-1.5 text-[12px] text-[#7F5A20]">
                Manual editor: saved on calendar only. Have this editor sign into Stalite Ledger once, then pick their account under Registered editors to sync.
              </p>
            )}
            {!isAdmin && resolvedEditorName && (
              <p className="mt-1.5 text-[12px] text-[#7F5A20]">
                Sign in as admin to sync entries to Stalite Ledger.
              </p>
            )}
          </div>

          {Boolean(link.trim() && isValidEntryLink(link)) && <LinkMiniPlayer url={link} />}

          {errors.general && (
            <p
              className="rounded-lg border border-[#EBD3D7] bg-[#F9F1F2] px-3 py-2 text-[13px] text-[#7F3844]"
              role="alert"
            >
              {errors.general}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[40px] rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#4A534D] transition-colors duration-150 hover:bg-[#F4F6F4] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-[#1F2421] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
