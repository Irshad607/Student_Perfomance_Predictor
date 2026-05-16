import React, { useState, useRef, useCallback } from 'react';
import {
  ImageIcon, Upload, CheckCircle, AlertCircle, AlertTriangle,
  Loader2, Eye, Edit3, Trash2, ArrowRight, RefreshCw, Info, X
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { batchPredict, StudentInput } from '../../lib/ml';
import { PredictionResult, Subject } from '../../lib/types';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ExtractedRow {
  register_no: string;
  attendance: number | null;
  test_score: number | null;
  assignments: number | null;
  subject: string;
  notes: string;
}

interface OcrResult {
  rows: ExtractedRow[];
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
  warning?: string;
}

interface Props {
  onComplete: (results: PredictionResult[]) => void;
}

type Stage = 'idle' | 'preview' | 'extracting' | 'review' | 'done' | 'error';

const VALID_SUBJECTS: Subject[] = ['Math', 'Science', 'English', 'Computer Science'];
const CONFIDENCE_CONFIG = {
  high:   { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/25', label: 'High confidence — data looks clear' },
  medium: { color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/25',   label: 'Medium confidence — some fields may need review' },
  low:    { color: 'text-rose-400',    bg: 'bg-rose-500/10',    border: 'border-rose-500/25',     label: 'Low confidence — please review all extracted values' },
};

// Convert file to base64
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the data URL prefix: "data:image/jpeg;base64,"
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Clamp a value to 0-100
function clamp(v: number | null): number {
  if (v === null || isNaN(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

// Convert extracted rows → StudentInput for ML
function rowsToStudentInputs(rows: ExtractedRow[]): StudentInput[] {
  return rows.map(row => ({
    register_no: (row.register_no || 'UNKNOWN').toUpperCase(),
    primary_subject: (VALID_SUBJECTS.includes(row.subject as Subject)
      ? row.subject
      : 'Math') as Subject,
    avg_attendance: clamp(row.attendance),
    avg_test_score: clamp(row.test_score),
    avg_assignments: clamp(row.assignments),
    study_hours: 5, // default
    skills: { writing: 65, presentation: 65, communication: 65, problem_solving: 65, teamwork: 65 },
    syllabus_coverage: 75,
    weak_topics: [],
    subjects: [{
      subject: (VALID_SUBJECTS.includes(row.subject as Subject) ? row.subject : 'Math') as Subject,
      attendance: clamp(row.attendance),
      test_score: clamp(row.test_score),
      assignments: clamp(row.assignments),
      test_scores_raw: [],
      syllabus_coverage: 75,
    }],
  }));
}

// ─── Editable cell ────────────────────────────────────────────────────────────
interface EditableCellProps {
  value: string | number | null;
  type?: 'text' | 'number';
  onChange: (val: string) => void;
  warn?: boolean;
}
function EditableCell({ value, type = 'text', onChange, warn }: EditableCellProps) {
  return (
    <input
      type={type}
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      className={cn(
        'w-full bg-transparent border-b text-xs py-0.5 focus:outline-none transition-colors',
        warn
          ? 'border-amber-500/50 text-amber-400 focus:border-amber-400'
          : 'border-transparent text-slate-300 focus:border-cyan-500/50',
      )}
    />
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function ImageIngestion({ onComplete }: Props) {
  const [stage, setStage]           = useState<Stage>('idle');
  const [file, setFile]             = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrResult, setOcrResult]   = useState<OcrResult | null>(null);
  const [editedRows, setEditedRows] = useState<ExtractedRow[]>([]);
  const [error, setError]           = useState<string | null>(null);
  const [progress, setProgress]     = useState('');
  const [showRaw, setShowRaw]       = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStage('idle');
    setFile(null);
    setPreviewUrl(null);
    setOcrResult(null);
    setEditedRows([]);
    setError(null);
    setProgress('');
    setShowRaw(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = useCallback((selected: File) => {
    if (!selected.type.startsWith('image/')) {
      setError('Only image files are supported (JPG, PNG, WEBP).');
      return;
    }
    if (selected.size > 8 * 1024 * 1024) {
      setError('Image is too large. Please use an image under 8 MB.');
      return;
    }
    setError(null);
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
    setStage('preview');
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const runOcr = async () => {
    if (!file) return;
    setStage('extracting');
    setError(null);

    try {
      setProgress('Reading image...');
      const base64 = await fileToBase64(file);

      setProgress('Extracting data with AI...');
      const res = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type,
        }),
      });

      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data: OcrResult = await res.json();

      setProgress('Processing extracted data...');
      await new Promise(r => setTimeout(r, 400));

      setOcrResult(data);

      // If no rows extracted
      if (!data.rows || data.rows.length === 0) {
        setError(
          data.warning ||
          'Unable to read image clearly. No tabular data was found. Please upload a clearer image or use CSV upload.'
        );
        setStage('error');
        return;
      }

      setEditedRows(data.rows.map(r => ({ ...r })));
      setStage('review');
    } catch (err: any) {
      setError('Unable to read image clearly. Please upload a clearer image or use CSV upload instead.');
      setStage('error');
    }
  };

  const updateCell = (rowIdx: number, field: keyof ExtractedRow, val: string) => {
    setEditedRows(prev =>
      prev.map((r, i) =>
        i === rowIdx
          ? {
              ...r,
              [field]: ['attendance', 'test_score', 'assignments'].includes(field)
                ? val === '' ? null : parseFloat(val)
                : val,
            }
          : r
      )
    );
  };

  const removeRow = (idx: number) => {
    setEditedRows(prev => prev.filter((_, i) => i !== idx));
  };

  const addRow = () => {
    setEditedRows(prev => [
      ...prev,
      { register_no: '', attendance: null, test_score: null, assignments: null, subject: 'Math', notes: '' },
    ]);
  };

  const confirmAndAdd = () => {
    const valid = editedRows.filter(r => r.register_no.trim());
    if (!valid.length) {
      setError('No valid rows to add. Please fill in at least the register number.');
      return;
    }
    const inputs = rowsToStudentInputs(valid);
    const predictions = batchPredict(inputs);
    setStage('done');
    setTimeout(() => onComplete(predictions), 500);
  };

  const conf = ocrResult ? CONFIDENCE_CONFIG[ocrResult.confidence] : null;

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1a3a5c] flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-500/15 rounded-xl border border-indigo-500/25 flex items-center justify-center shrink-0">
          <ImageIcon className="w-4 h-4 text-indigo-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Image Upload — Handwritten / Notebook Data</h3>
          <p className="text-xs text-slate-500">Upload a photo of a handwritten mark sheet. AI extracts the data automatically.</p>
        </div>
      </div>

      <div className="p-5 space-y-5">

        {/* ── IDLE: Drop zone ─────────────────────────────────────────────── */}
        {stage === 'idle' && (
          <div
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            className="border-2 border-dashed border-[#1a3a5c] hover:border-indigo-500/50 rounded-2xl p-10 text-center transition-all cursor-pointer group"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 bg-indigo-500/10 rounded-2xl flex items-center justify-center group-hover:bg-indigo-500/15 transition-colors">
                <ImageIcon className="w-7 h-7 text-indigo-400" />
              </div>
              <div>
                <p className="text-slate-300 font-semibold text-sm mb-1">Drop image here or click to browse</p>
                <p className="text-slate-600 text-xs">Supports JPG, PNG, WEBP · Max 8 MB</p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                {['Handwritten mark sheets', 'Printed attendance registers', 'Notebook tables', 'Whiteboard data'].map(hint => (
                  <span key={hint} className="text-[10px] text-slate-600 bg-[#020b16] border border-[#0d2137] px-2.5 py-1 rounded-full">{hint}</span>
                ))}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </div>
        )}

        {/* Error message */}
        {error && stage !== 'review' && (
          <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-rose-400 font-bold text-xs mb-1">Extraction Failed</p>
              <p className="text-rose-300/70 text-xs leading-relaxed">{error}</p>
            </div>
            <button onClick={reset} className="text-slate-600 hover:text-rose-400 transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ── PREVIEW: Show image + extract button ──────────────────────── */}
        {(stage === 'preview' || stage === 'error') && previewUrl && (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden border border-[#1a3a5c] bg-[#020b16]">
              <img
                src={previewUrl}
                alt="Uploaded"
                className="w-full max-h-64 object-contain"
              />
              <div className="absolute top-2 right-2 flex gap-1.5">
                <span className="text-[10px] bg-[#020b16]/90 border border-[#1a3a5c] text-slate-400 px-2 py-1 rounded-lg font-mono">
                  {file?.name}
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={runOcr}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-all"
              >
                <Eye className="w-4 h-4" />
                Extract Data with AI
              </button>
              <button onClick={reset} className="px-4 py-3 bg-[#020b16] border border-[#1a3a5c] hover:border-slate-500 text-slate-400 font-bold text-sm rounded-xl transition-all">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── EXTRACTING: Progress indicator ────────────────────────────── */}
        {stage === 'extracting' && (
          <div className="flex flex-col items-center gap-5 py-10">
            <div className="relative w-14 h-14 bg-indigo-500/10 rounded-2xl flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
            </div>
            <div className="text-center">
              <p className="text-white font-bold text-sm mb-1">Reading Image...</p>
              <p className="text-slate-400 text-xs">{progress}</p>
            </div>
            <div className="w-48 h-1.5 bg-[#020b16] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full animate-pulse w-3/4" />
            </div>
          </div>
        )}

        {/* ── REVIEW: Editable extracted table ──────────────────────────── */}
        {stage === 'review' && ocrResult && (
          <div className="space-y-4">
            {/* Image + confidence side by side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {previewUrl && (
                <div className="rounded-xl overflow-hidden border border-[#1a3a5c] bg-[#020b16]">
                  <img src={previewUrl} alt="Source" className="w-full max-h-48 object-contain" />
                </div>
              )}
              <div className="space-y-3">
                {/* Confidence badge */}
                {conf && (
                  <div className={cn('p-3 rounded-xl border text-xs', conf.bg, conf.border)}>
                    <div className="flex items-center gap-2 mb-1">
                      <CheckCircle className={cn('w-3.5 h-3.5', conf.color)} />
                      <span className={cn('font-bold uppercase tracking-wider text-[10px]', conf.color)}>
                        {ocrResult.confidence} confidence
                      </span>
                    </div>
                    <p className={cn('', conf.color)}>{conf.label}</p>
                  </div>
                )}

                {/* Warning */}
                {ocrResult.warning && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-amber-400 text-xs">{ocrResult.warning}</p>
                  </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-[#020b16] rounded-xl p-3 text-center">
                    <p className="text-2xl font-bold font-mono text-white">{editedRows.length}</p>
                    <p className="text-[10px] text-slate-600">Rows Extracted</p>
                  </div>
                  <div className="bg-[#020b16] rounded-xl p-3 text-center">
                    <p className="text-2xl font-bold font-mono text-indigo-400">
                      {editedRows.filter(r => r.attendance !== null && r.test_score !== null).length}
                    </p>
                    <p className="text-[10px] text-slate-600">Complete Rows</p>
                  </div>
                </div>

                {/* Tip */}
                <div className="flex items-start gap-2 p-2.5 bg-[#020b16] border border-[#0d2137] rounded-xl">
                  <Info className="w-3 h-3 text-slate-600 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-600">Click any cell to edit. Add or remove rows as needed.</p>
                </div>
              </div>
            </div>

            {/* Raw text toggle */}
            {ocrResult.rawText && (
              <button
                onClick={() => setShowRaw(p => !p)}
                className="text-[10px] text-slate-600 hover:text-slate-400 underline transition-colors"
              >
                {showRaw ? 'Hide' : 'Show'} raw OCR text
              </button>
            )}
            {showRaw && ocrResult.rawText && (
              <pre className="text-[10px] text-slate-600 bg-[#020b16] border border-[#0d2137] rounded-xl p-3 overflow-auto max-h-32 font-mono whitespace-pre-wrap">
                {ocrResult.rawText}
              </pre>
            )}

            {/* Editable table */}
            <div className="overflow-x-auto rounded-xl border border-[#1a3a5c]">
              <table className="w-full text-left border-collapse" style={{ minWidth: 560 }}>
                <thead>
                  <tr className="bg-black/20 border-b border-[#1a3a5c]">
                    {['Register No', 'Attendance %', 'Test Score %', 'Assignments %', 'Subject', 'Notes', ''].map(h => (
                      <th key={h} className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {editedRows.map((row, i) => {
                    const missingKey = !row.register_no.trim();
                    const missingData = row.attendance === null || row.test_score === null;
                    return (
                      <tr
                        key={i}
                        className={cn(
                          'border-b border-[#0d2137]',
                          (missingKey || missingData) ? 'bg-amber-500/5' : ''
                        )}
                      >
                        <td className="px-3 py-2">
                          <EditableCell
                            value={row.register_no}
                            onChange={v => updateCell(i, 'register_no', v)}
                            warn={missingKey}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <EditableCell
                            value={row.attendance}
                            type="number"
                            onChange={v => updateCell(i, 'attendance', v)}
                            warn={row.attendance === null}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <EditableCell
                            value={row.test_score}
                            type="number"
                            onChange={v => updateCell(i, 'test_score', v)}
                            warn={row.test_score === null}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <EditableCell
                            value={row.assignments}
                            type="number"
                            onChange={v => updateCell(i, 'assignments', v)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={VALID_SUBJECTS.includes(row.subject as Subject) ? row.subject : 'Math'}
                            onChange={e => updateCell(i, 'subject', e.target.value)}
                            className="bg-transparent text-xs text-slate-300 focus:outline-none border-b border-transparent focus:border-cyan-500/50 transition-colors"
                          >
                            {VALID_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <EditableCell
                            value={row.notes}
                            onChange={v => updateCell(i, 'notes', v)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() => removeRow(i)}
                            className="text-slate-700 hover:text-rose-400 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Validation error */}
            {error && (
              <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl">
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <p className="text-rose-400 text-xs">{error}</p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3 flex-wrap">
              <button
                onClick={addRow}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#020b16] border border-[#1a3a5c] hover:border-cyan-500/40 text-slate-400 hover:text-cyan-400 font-bold text-xs rounded-xl transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Add Row
              </button>
              <button
                onClick={() => { setStage('preview'); setError(null); }}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#020b16] border border-[#1a3a5c] hover:border-slate-500 text-slate-400 font-bold text-xs rounded-xl transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-extract
              </button>
              <button
                onClick={confirmAndAdd}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-all"
              >
                <ArrowRight className="w-4 h-4" />
                Confirm & Add to Dashboard
              </button>
              <button
                onClick={reset}
                className="px-4 py-2.5 bg-[#020b16] border border-[#1a3a5c] hover:border-rose-500/30 text-slate-500 hover:text-rose-400 font-bold text-xs rounded-xl transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── DONE ─────────────────────────────────────────────────────── */}
        {stage === 'done' && (
          <div className="flex flex-col items-center gap-4 py-8">
            <div className="w-12 h-12 bg-emerald-500/15 rounded-2xl border border-emerald-500/25 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-emerald-400" />
            </div>
            <div className="text-center">
              <p className="text-white font-bold text-sm mb-1">Data Added Successfully</p>
              <p className="text-slate-500 text-xs">Extracted students have been merged into the dashboard.</p>
            </div>
            <button onClick={reset} className="px-5 py-2.5 bg-[#020b16] border border-[#1a3a5c] hover:border-slate-500 text-slate-400 font-bold text-xs rounded-xl transition-all">
              Upload Another Image
            </button>
          </div>
        )}

        {/* ── Info footer ──────────────────────────────────────────────── */}
        {stage === 'idle' && (
          <div className="flex items-start gap-2.5 p-3.5 bg-[#020b16] border border-[#0d2137] rounded-xl">
            <Info className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-600 leading-relaxed">
              <span className="text-slate-500 font-semibold">Tip:</span> For best results, ensure the image is well-lit, text is horizontal, and all columns (register no, attendance, marks) are visible. You can edit any extracted values before confirming.
              {!process.env.GEMINI_API_KEY && ' Requires GEMINI_API_KEY to be configured for image extraction.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
