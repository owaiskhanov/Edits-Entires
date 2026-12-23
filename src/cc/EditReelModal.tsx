import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, ExternalLink, Plus, X } from 'lucide-react';
import {
  CADENCE_LIMITS,
  findMatchingRegisteredEditor,
  formatReadableSyncError,
  isValidEntryLink,
  mergeEditorOptions,
  validateReelForm,
} from './cadenceUtils';
import { LinkMiniPlayer } from './LinkMiniPlayer';
import {
  CONTENT_TYPES,
  REEL_STAGE_STYLES,
  REEL_STAGES,
  type CadenceReel,
  type CadenceReelFormInput,
  type ContentType,
  type ReelStage,
  type RegisteredEditorOption,
} from './types';

interface EditReelModalProps {
  reel: CadenceReel | null;
  isAdmin: boolean;
  registeredEditors: RegisteredEditorOption[];
  manualEditors: string[];
  saving?: boolean;
  onAddManualEditor: (name: string) => void;
  onClose: () => void;
  onSave: (
    reel: CadenceReel,
    updates: CadenceReelFormInput & { stage: ReelStage }
  ) => Promise<void> | void;
  onDelete: (reel: CadenceReel) => Promise<void> | void;
}

export function EditReelModal({
  reel,
  isAdmin,
  registeredEditors,
  manualEditors,
  saving = false,
  onAddManualEditor,
  onClose,
  onSave,
  onDelete,
}: EditReelModalProps) {
  const [contentType, setContentType] = useState<ContentType>('Reel');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [editorChoice, setEditorChoice] = useState('');
  const [date, setDate] = useState('');
  const [stage, setStage] = useState<ReelStage>('Planned');
  const [addingEditor, setAddingEditor] = useState(false);
  const [newEditorDraft, setNewEditorDraft] = useState('');
  const [errors, setErrors] = useState<{
    title?: string;
    link?: string;
    date?: string;
    editorName?: string;
    general?: string;
  }>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!reel) return;
    setContentType(reel.contentType);
    setTitle(reel.title);
    setLink(reel.link);
    setDate(reel.date);
    setStage(reel.stage);
    if (reel.editorUid) {
      setEditorChoice(`uid:${reel.editorUid}`);
    } else if (reel.editorName) {
      const matched = findMatchingRegisteredEditor(reel.editorName, registeredEditors);
      setEditorChoice(matched ? `uid:${matched.uid}` : `manual:${reel.editorName}`);
    } else {
      setEditorChoice('');
    }
    setAddingEditor(false);
    setNewEditorDraft('');
    setErrors({});
    setConfirmingDelete(false);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
    // Intentionally initialize only when opening a different reel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reel]);

  useEffect(() => {
    if (!reel || !editorChoice.startsWith('manual:')) return;
    const matched = findMatchingRegisteredEditor(editorChoice.slice(7), registeredEditors);
    if (matched) {
      setEditorChoice(`uid:${matched.uid}`);
    }
  }, [reel, editorChoice, registeredEditors]);

  useEffect(() => {
    if (!reel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reel, saving, onClose]);

  if (!reel) return null;

  const isLinkedToLedger = Boolean(reel.linkedSubmissionId);
  const registeredNamesLower = new Set(
    registeredEditors.map((e) => e.displayName.trim().toLowerCase())
  );
  const allManual = reel.editorName && !reel.editorUid
    ? [...manualEditors, reel.editorName]
    : manualEditors;
  const uniqueManualEditors = mergeEditorOptions(allManual).filter(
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

  const resolvedEditorName =
    resolvedRegistered?.displayName ??
    (editorChoice.startsWith('uid:') ? reel.editorName : selectedManualName);
  const resolvedEditorUid = resolvedRegistered?.uid ?? (
    editorChoice.startsWith('uid:') ? editorChoice.slice(4) : ''
  );

  const canOpenLink = Boolean(link.trim() && isValidEntryLink(link));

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
      if (check.errors.title) inputRef.current?.focus();
      return;
    }
    setErrors({});
    try {
      await onSave(reel!, { ...check.sanitized, stage });
    } catch (err) {
      setErrors({
        general: formatReadableSyncError(err, 'Could not update entry.'),
      });
    }
  }

  async function handleDeleteClick() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    try {
      await onDelete(reel!);
    } catch (err) {
      setErrors({
        general: formatReadableSyncError(err, 'Could not delete entry.'),
      });
      setConfirmingDelete(false);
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
      aria-labelledby="cadence-edit-entry-title"
    >
      <div className="max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-4">
          <h2
            id="cadence-edit-entry-title"
            className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
          >
            Edit Entry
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
                htmlFor="cadence-edit-type"
                className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
              >
                Content Type
              </label>
              <select
                id="cadence-edit-type"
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
                htmlFor="cadence-edit-date"
                className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
              >
                Date
              </label>
              <input
                id="cadence-edit-date"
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
              htmlFor="cadence-edit-title"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Title
            </label>
            <input
              ref={inputRef}
              id="cadence-edit-title"
              type="text"
              value={title}
              maxLength={CADENCE_LIMITS.reelTitleMax}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              className="min-h-[42px] w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2 text-[14px] text-[#1F2421] focus:border-[#4A7859] focus:outline-none"
            />
            {errors.title && (
              <p className="mt-1 text-[12px] text-[#A35864]" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="cadence-edit-link"
                className="block text-[13px] font-medium text-[#1F2421]"
              >
                Link <span className="font-normal text-[#737C76]">(optional)</span>
              </label>
              {canOpenLink && (
                <a
                  href={link.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4A7859] hover:text-[#355A41]"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              id="cadence-edit-link"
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
                htmlFor="cadence-edit-editor"
                className="block text-[13px] font-medium text-[#1F2421]"
              >
                Editor
              </label>
              {!isLinkedToLedger && (
                <button
                  type="button"
                  onClick={() => setAddingEditor((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4A7859] hover:text-[#355A41]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{addingEditor ? 'Cancel' : 'Add editor'}</span>
                </button>
              )}
            </div>

            {isLinkedToLedger ? (
              <div className="rounded-lg border border-[#D5E3D8] bg-[#F1F6F2] px-3.5 py-2.5 text-[13px] text-[#1F2421]">
                <span className="font-medium">{reel.editorName || 'Editor'}</span>
                <span className="mx-1.5 text-[#7A847D]" aria-hidden="true">·</span>
                <span className="text-[#2E7D52]">Synced to Ledger</span>
              </div>
            ) : (
              <>
                <select
                  id="cadence-edit-editor"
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
                    Will automatically sync to {resolvedRegistered.displayName}&apos;s Ledger as Pending when saved.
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
              </>
            )}
          </div>

          <div>
            <span className="mb-2 block text-[13px] font-medium text-[#1F2421]">
              Stage
            </span>
            <div className="grid grid-cols-3 gap-2">
              {REEL_STAGES.map((option) => {
                const style = REEL_STAGE_STYLES[option];
                const selected = stage === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setStage(option)}
                    aria-pressed={selected}
                    className="flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                    style={{
                      backgroundColor: selected ? style.bg : '#FFFFFF',
                      borderColor: selected ? style.indicator : '#E2E6E2',
                      color: selected ? style.text : '#525B55',
                    }}
                  >
                    {option === 'Posted' ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: style.indicator }}
                        strokeWidth={2.4}
                      />
                    ) : (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: style.indicator }}
                      />
                    )}
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {canOpenLink && <LinkMiniPlayer url={link} />}

          {errors.general && (
            <p
              className="rounded-lg border border-[#EBD3D7] bg-[#F9F1F2] px-3 py-2 text-[13px] text-[#7F3844]"
              role="alert"
            >
              {errors.general}
            </p>
          )}

          <div className="sticky -bottom-6 -mx-6 flex items-center justify-between gap-3 border-t border-[#ECEFEC] bg-white px-6 py-4">
            <button
              type="button"
              onClick={handleDeleteClick}
              disabled={saving}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 disabled:opacity-50 ${
                confirmingDelete
                  ? 'bg-[#A35864] text-white hover:bg-[#8E4A55]'
                  : 'text-[#A35864] hover:bg-[#F9F1F2]'
              }`}
            >
              {confirmingDelete
                ? reel?.linkedSubmissionId
                  ? 'Delete from both'
                  : 'Confirm delete'
                : 'Delete'}
            </button>

            <div className="flex items-center gap-2">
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
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
