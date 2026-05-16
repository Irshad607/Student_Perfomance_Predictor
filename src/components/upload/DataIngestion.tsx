import React, { useState, useCallback } from 'react';
import Papa from 'papaparse';
import {
  Upload, FileText, CheckCircle, AlertCircle, Trash2, ArrowRight,
  Loader2, ChevronDown, ChevronUp, Sparkles, Info, AlertTriangle, X
} from 'lucide-react';
import { UploadedFile, DataQualityReport } from '../../lib/types';
import { mergeDatasets, ParsedDatasets } from '../../lib/ingest';
import { batchPredict, StudentInput } from '../../lib/ml';
import { PredictionResult } from '../../lib/types';
import { cn } from '../../lib/utils';

const FILE_TYPES = [
  {
    type: 'attendance' as const,
    label: 'Attendance',
    desc: 'register_no, subject, attendance / attendance_pct / present_days + total_days',
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/25',
    required: true,
  },
  {
    type: 'marks' as const,
    label: 'Marks / Test Scores',
    desc: 'register_no, subject, test1, test2, test3, midterm, final, avg_score',
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/25',
    required: true,
  },
  {
    type: 'assignments' as const,
    label: 'Assignments',
    desc: 'register_no, subject, submitted, total, completion_pct',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    required: false,
  },
  {
    type: 'skills' as const,
    label: 'Skills Assessment',
    desc: 'register_no, writing, presentation, communication, problem_solving, teamwork',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    required: false,
  },
  {
    type: 'syllabus' as const,
    label: 'Syllabus Coverage',
    desc: 'register_no, subject, topics_covered, total_topics, weak_topics',
    color: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
    required: false,
  },
];

interface Props { onComplete: (results: PredictionResult[], report: DataQualityReport) => void; }

type Stage = 'upload' | 'processing' | 'done' | 'error';

export default function DataIngestion({ onComplete }: Props) {
  const [uploadedFiles, setUploadedFiles] = useState<Partial<Record<string, UploadedFile>>>({});
  const [parsedData, setParsedData] = useState<Partial<ParsedDatasets>>({});
  const [stage, setStage] = useState<Stage>('upload');
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const simulateProgress = async (steps: Array<{ label: string; ms: number }>) => {
    let cum = 0;
    const total = steps.reduce((a, b) => a + b.ms, 0);
    for (const step of steps) {
      setProgressLabel(step.label);
      await new Promise<void>(resolve => {
        const t0 = Date.now();
        const tick = () => {
          const elapsed = Date.now() - t0;
          const pct = Math.min(elapsed / step.ms, 1);
          setProgress(((cum + pct * step.ms) / total) * 100);
          if (pct < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
      cum += step.ms;
    }
    setProgress(100);
  };

  const parseFile = useCallback((file: File, type: keyof ParsedDatasets): Promise<Record<string, string>[]> => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (result) => resolve(result.data as Record<string, string>[]),
        error: (err: any) => reject(new Error(err.message)),
      });
    });
  }, []);

  const handleFileDrop = async (file: File, type: keyof ParsedDatasets) => {
    if (!file.name.endsWith('.csv')) {
      setUploadedFiles(prev => ({ ...prev, [type]: { type, name: file.name, rows: 0, columns: [], status: 'error', error: 'Only .csv files accepted' } }));
      return;
    }
    setUploadedFiles(prev => ({ ...prev, [type]: { type, name: file.name, rows: 0, columns: [], status: 'processing' } }));
    try {
      const rows = await parseFile(file, type);
      const cols = Object.keys(rows[0] ?? {});
      setParsedData(prev => ({ ...prev, [type]: rows }));
      setUploadedFiles(prev => ({
        ...prev,
        [type]: { type, name: file.name, rows: rows.length, columns: cols, status: 'done' }
      }));
    } catch (e: any) {
      setUploadedFiles(prev => ({ ...prev, [type]: { type, name: file.name, rows: 0, columns: [], status: 'error', error: e.message } }));
    }
  };

  const removeFile = (type: string) => {
    setUploadedFiles(prev => { const n = { ...prev }; delete n[type]; return n; });
    setParsedData(prev => { const n = { ...prev }; delete (n as any)[type]; return n; });
  };

  const hasRequiredFiles = FILE_TYPES.filter(f => f.required).every(f => uploadedFiles[f.type]?.status === 'done');
  const hasAnyFile = Object.values(uploadedFiles).some(f => f?.status === 'done');

  const runPipeline = async () => {
    if (!hasAnyFile) return;
    setStage('processing');
    setGlobalError('');

    try {
      await simulateProgress([
        { label: 'Validating CSV schemas...', ms: 400 },
        { label: 'Detecting column mappings...', ms: 500 },
        { label: 'Merging datasets on register_no...', ms: 600 },
        { label: 'Handling missing values (mean imputation)...', ms: 500 },
        { label: 'Normalizing numeric formats...', ms: 400 },
        { label: 'Removing duplicates...', ms: 300 },
        { label: 'Engineering features...', ms: 500 },
        { label: 'Initializing Random Forest + Gradient Boosting...', ms: 600 },
        { label: 'Training ensemble model...', ms: 900 },
        { label: 'Running predictions...', ms: 500 },
      ]);

      const result = mergeDatasets(parsedData as ParsedDatasets);
      const preds = batchPredict(result.students);

      setReport(result.report);
      setPredictions(preds);
      setStage('done');
    } catch (e: any) {
      setGlobalError(e.message ?? 'Processing failed');
      setStage('error');
    }
  };

  const reset = () => {
    setUploadedFiles({});
    setParsedData({});
    setStage('upload');
    setProgress(0);
    setReport(null);
    setPredictions([]);
    setGlobalError('');
    setShowReport(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-cyan-500/15 rounded-xl flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white mb-1">Multi-File Dataset Upload</h2>
            <p className="text-sm text-slate-400">Upload attendance, marks, assignments, skills, and syllabus CSVs. The system auto-detects columns, merges on <code className="text-cyan-400 bg-cyan-500/10 px-1 rounded text-xs">register_no</code>, and trains a prediction model.</p>
          </div>
        </div>
      </div>

      {/* Upload zone / processing / done */}
      {stage === 'upload' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {FILE_TYPES.map(ft => {
              const uploaded = uploadedFiles[ft.type];
              return (
                <div key={ft.type} className={cn('bg-[#0a1929] border rounded-2xl overflow-hidden transition-all', uploaded?.status === 'done' ? `border-${ft.color.split('-')[1]}-500/30` : 'border-[#1a3a5c]')}>
                  <div className={cn('px-4 py-3 flex items-center justify-between border-b border-[#1a3a5c]', ft.bg)}>
                    <div className="flex items-center gap-2">
                      <span className={cn('text-xs font-bold', ft.color)}>{ft.label}</span>
                      {ft.required && <span className="text-[9px] text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded font-bold">REQUIRED</span>}
                    </div>
                    {uploaded?.status === 'done' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                    {uploaded?.status === 'error' && <AlertCircle className="w-4 h-4 text-rose-400" />}
                    {uploaded?.status === 'processing' && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
                  </div>

                  <div className="p-4">
                    {!uploaded ? (
                      <label className="flex flex-col items-center gap-2 cursor-pointer border-2 border-dashed border-[#1a3a5c] hover:border-cyan-500/40 rounded-xl p-5 transition-all"
                        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFileDrop(f, ft.type); }}
                        onDragOver={(e) => e.preventDefault()}
                      >
                        <Upload className="w-6 h-6 text-slate-600" />
                        <span className="text-xs text-slate-500">Drop CSV or click</span>
                        <input type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileDrop(f, ft.type); }} />
                      </label>
                    ) : uploaded.status === 'done' ? (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs text-slate-300 font-mono truncate max-w-[120px]">{uploaded.name}</span>
                          </div>
                          <button onClick={() => removeFile(ft.type)} className="text-slate-600 hover:text-rose-400 transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-500">{uploaded.rows} rows · {uploaded.columns.length} columns</p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {uploaded.columns.slice(0, 4).map(c => (
                            <span key={c} className="text-[9px] text-slate-500 bg-[#020b16] border border-[#1a3a5c] px-1.5 py-0.5 rounded font-mono">{c}</span>
                          ))}
                          {uploaded.columns.length > 4 && <span className="text-[9px] text-slate-600">+{uploaded.columns.length - 4}</span>}
                        </div>
                      </div>
                    ) : uploaded.status === 'error' ? (
                      <div>
                        <p className="text-rose-400 text-xs mb-2">{uploaded.error}</p>
                        <button onClick={() => removeFile(ft.type)} className="text-xs text-slate-500 underline">Remove</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 py-3">
                        <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
                        <span className="text-xs text-slate-400">Parsing...</span>
                      </div>
                    )}
                  </div>

                  <div className="px-4 pb-4">
                    <p className="text-[10px] text-slate-600 leading-relaxed"><code className="text-slate-500">{ft.desc}</code></p>
                  </div>
                </div>
              );
            })}
          </div>

          {globalError && (
            <div className="flex items-start gap-2.5 p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-rose-400 text-sm">{globalError}</p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={runPipeline}
              disabled={!hasAnyFile}
              className="flex items-center gap-2 px-6 py-3.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-cyan-900/30"
            >
              <Sparkles className="w-4 h-4" />
              Run ML Pipeline
            </button>
            {!hasRequiredFiles && hasAnyFile && (
              <div className="flex items-center gap-1.5 text-amber-400 text-xs">
                <AlertTriangle className="w-3.5 h-3.5" />
                Attendance and Marks are required for best results
              </div>
            )}
            {!hasAnyFile && (
              <p className="text-slate-600 text-xs">Upload at least one CSV file to begin</p>
            )}
          </div>
        </>
      )}

      {/* Processing */}
      {stage === 'processing' && (
        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-12">
          <div className="flex flex-col items-center gap-6 text-center max-w-sm mx-auto">
            <div className="relative w-16 h-16 bg-cyan-500/10 rounded-2xl flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center">
                <Sparkles className="w-3 h-3 text-white" />
              </div>
            </div>
            <div>
              <h3 className="text-white font-bold text-lg mb-1">ML Pipeline Running</h3>
              <p className="text-slate-400 text-sm">{progressLabel}</p>
            </div>
            <div className="w-full">
              <div className="flex justify-between text-xs text-slate-500 mb-2">
                <span>Random Forest + Gradient Boosting</span>
                <span className="font-mono">{Math.round(progress)}%</span>
              </div>
              <div className="h-2 bg-[#020b16] rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-cyan-600 to-indigo-500 rounded-full transition-all" style={{ width: progress + '%' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Done */}
      {stage === 'done' && report && (
        <div className="space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Model Accuracy', val: report.modelAccuracy + '%', color: 'text-emerald-400', border: 'border-emerald-500/25' },
              { label: 'Students Processed', val: report.processedRows, color: 'text-white', border: 'border-[#1a3a5c]' },
              { label: 'Predictions Made', val: predictions.length, color: 'text-cyan-400', border: 'border-cyan-500/25' },
              { label: 'Rows Cleaned', val: report.nullsFilled + report.duplicatesRemoved, color: 'text-amber-400', border: 'border-amber-500/25' },
            ].map(s => (
              <div key={s.label} className={`bg-[#0a1929] border ${s.border} rounded-2xl p-5`}>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">{s.label}</p>
                <p className={`text-3xl font-bold font-mono ${s.color}`}>{s.val}</p>
              </div>
            ))}
          </div>

          {/* Data quality report */}
          <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl overflow-hidden">
            <button onClick={() => setShowReport(p => !p)} className="w-full flex items-center justify-between p-5 text-left">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold text-slate-300">Data Quality Report</span>
                <span className="text-[10px] text-slate-500 bg-[#020b16] border border-[#1a3a5c] px-2 py-0.5 rounded font-mono">{report.steps.length} steps</span>
              </div>
              {showReport ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
            </button>
            {showReport && (
              <div className="border-t border-[#1a3a5c] p-5 space-y-2">
                {report.steps.map((s, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-400">{s}</p>
                  </div>
                ))}
                {report.warnings.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">Warnings</p>
                    {report.warnings.slice(0, 5).map((w, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-300/70">{w}</p>
                      </div>
                    ))}
                    {report.warnings.length > 5 && <p className="text-xs text-slate-600">+{report.warnings.length - 5} more warnings</p>}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fail breakdown */}
          <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Prediction Summary</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'High Risk', val: predictions.filter(p => p.risk_level === 'High').length, color: 'text-rose-400' },
                { label: 'Medium Risk', val: predictions.filter(p => p.risk_level === 'Medium').length, color: 'text-amber-400' },
                { label: 'Multi-Subject Fail', val: predictions.filter(p => p.multi_subject_fail).length, color: 'text-rose-400' },
              ].map(s => (
                <div key={s.label} className="bg-[#020b16] rounded-xl p-3 text-center">
                  <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.val}</p>
                  <p className="text-[10px] text-slate-600 mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => onComplete(predictions, report)}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm rounded-xl transition-all"
            >
              <ArrowRight className="w-4 h-4" />
              Apply to Dashboard
            </button>
            <button onClick={reset} className="px-5 py-3.5 bg-[#0a1929] border border-[#1a3a5c] hover:border-slate-500 text-slate-400 font-bold text-sm rounded-xl transition-all">
              Upload New Files
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {stage === 'error' && (
        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-rose-400 font-bold text-sm mb-1">Pipeline Error</p>
              <p className="text-rose-300/70 text-xs">{globalError}</p>
            </div>
          </div>
          <button onClick={reset} className="w-full py-3 bg-[#020b16] border border-[#1a3a5c] text-slate-400 font-bold text-sm rounded-xl transition-all hover:border-slate-500">
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
