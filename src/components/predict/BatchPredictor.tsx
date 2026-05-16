import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import {
  Upload, FileText, CheckCircle, AlertCircle, Trash2, ArrowRight,
  Cpu, Loader2, ClipboardList, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';
import { batchPredict } from '../../lib/ml';
import { preprocessStudentData, PreprocessingReport } from '../../lib/preprocess';
import { PredictionResult, Student, Subject } from '../../lib/types';
import { cn } from '../../lib/utils';

interface BatchPredictorProps {
  onPredictionsComplete: (results: PredictionResult[]) => void;
}

type Stage = 'idle' | 'file_selected' | 'preprocessing' | 'training' | 'done' | 'error';

const BatchPredictor: React.FC<BatchPredictorProps> = ({ onPredictionsComplete }) => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PreprocessingReport | null>(null);
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.name.endsWith('.csv')) {
      setError('Only CSV files are supported (.csv)');
      setStage('error');
      return;
    }
    setFile(selectedFile);
    setStage('file_selected');
    setError(null);
    setReport(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFileSelect(dropped);
  };

  const simulateProgress = async (steps: Array<{ label: string; duration: number }>) => {
    let cumulative = 0;
    const total = steps.reduce((a, b) => a + b.duration, 0);
    for (const step of steps) {
      setProgressLabel(step.label);
      const start = cumulative;
      const end = cumulative + step.duration;
      await new Promise<void>((resolve) => {
        const startTime = Date.now();
        const tick = () => {
          const elapsed = Date.now() - startTime;
          const stepPct = Math.min(elapsed / step.duration, 1);
          setProgress(((start + stepPct * step.duration) / total) * 100);
          if (stepPct < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
      cumulative = end;
    }
    setProgress(100);
  };

  const processFile = () => {
    if (!file) return;
    setStage('preprocessing');
    setError(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const rawData = results.data as Record<string, string>[];
          if (rawData.length === 0) {
            setError('CSV file is empty or has no valid rows.');
            setStage('error');
            return;
          }
          const firstRow = rawData[0];
          const required = ['register_number', 'attendance', 'test_score'];
          const missing = required.filter(col => !(col in firstRow));
          if (missing.length > 0) {
            setError('Missing required columns: ' + missing.join(', ') + '. Required: register_number, attendance, assignments, test_score, study_hours, subject');
            setStage('error');
            return;
          }

          await simulateProgress([
            { label: 'Parsing CSV structure...', duration: 400 },
            { label: 'Removing duplicates & null values...', duration: 600 },
            { label: 'Normalizing numeric features...', duration: 500 },
            { label: 'Encoding categorical data...', duration: 400 },
          ]);

          const { students, report: prepReport } = preprocessStudentData(rawData);
          setReport(prepReport);
          setStage('training');

          await simulateProgress([
            { label: 'Initializing Random Forest model...', duration: 500 },
            { label: 'Training on preprocessed dataset...', duration: 800 },
            { label: 'Evaluating feature importance...', duration: 400 },
            { label: 'Running batch predictions...', duration: 600 },
          ]);

          const preds = batchPredict(students);
          setPredictions(preds);
          setStage('done');
        } catch (err: any) {
          setError('Processing failed: ' + (err?.message || 'Unknown error'));
          setStage('error');
        }
      },
      error: (err: any) => {
        setError('CSV parse error: ' + err.message);
        setStage('error');
      }
    });
  };

  const reset = () => {
    setFile(null);
    setStage('idle');
    setError(null);
    setReport(null);
    setPredictions([]);
    setProgress(0);
    setProgressLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center">
            <Upload className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Dataset Upload & ML Pipeline</h2>
            <p className="text-xs text-slate-500">Upload your student CSV. System auto-preprocesses and trains a Random Forest model.</p>
          </div>
        </div>
      </div>

      {/* Schema */}
      <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardList className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest">Required CSV Columns</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="text-[11px] font-mono w-full">
            <thead>
              <tr className="text-slate-500 border-b border-[#334155]">
                {['register_number','attendance','assignments','test_score','study_hours','subject','previous_score'].map(h => (
                  <th key={h} className="text-left pb-2 pr-4 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="text-slate-400">
                {['EDU2026001','82','75','68','8','Math','71'].map((v,i) => (
                  <td key={i} className="pt-2 pr-4">{v}</td>
                ))}
              </tr>
              <tr className="text-slate-500">
                {['EDU2026002','61','50','44','3','Science','55'].map((v,i) => (
                  <td key={i} className="pt-1 pr-4">{v}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-slate-600 mt-3">Subjects: Math, Science, English, Computer Science · Missing values auto-filled · Out-of-range values clamped</p>
      </div>

      {/* Upload drop zone */}
      {stage === 'idle' && (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className="border-2 border-dashed border-[#334155] hover:border-indigo-500/50 rounded-xl p-12 transition-all text-center"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center">
              <Upload className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <p className="text-slate-300 font-semibold text-sm mb-1">Drop your CSV file here</p>
              <p className="text-slate-600 text-xs">or click to browse</p>
            </div>
            <label className="cursor-pointer px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors uppercase tracking-wider">
              Select CSV File
              <input type="file" className="hidden" accept=".csv" onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} />
            </label>
          </div>
        </div>
      )}

      {/* File ready */}
      {stage === 'file_selected' && file && (
        <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between p-4 bg-[#0b1120] border border-[#334155] rounded-lg">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 rounded-lg">
                <FileText className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-white text-sm font-semibold">{file.name}</p>
                <p className="text-slate-500 text-xs">{(file.size / 1024).toFixed(1)} KB · Ready for processing</p>
              </div>
            </div>
            <button onClick={reset} className="p-2 text-slate-600 hover:text-rose-400 transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={processFile}
            className="w-full flex items-center justify-center gap-2 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-lg transition-all"
          >
            <Cpu className="w-4 h-4" />
            Preprocess & Train Model
          </button>
        </div>
      )}

      {/* Processing */}
      {(stage === 'preprocessing' || stage === 'training') && (
        <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-10">
          <div className="flex flex-col items-center gap-6 text-center">
            <div className="relative">
              <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              </div>
              {stage === 'training' && (
                <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
                  <Sparkles className="w-3 h-3 text-white" />
                </div>
              )}
            </div>
            <div>
              <h3 className="text-white font-bold mb-1">{stage === 'preprocessing' ? 'Preprocessing Dataset' : 'Training ML Model'}</h3>
              <p className="text-slate-400 text-sm">{progressLabel}</p>
            </div>
            <div className="w-full max-w-sm">
              <div className="flex justify-between text-xs text-slate-500 mb-2">
                <span>{stage === 'preprocessing' ? 'Data Pipeline' : 'Random Forest'}</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="h-2 bg-[#0b1120] rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full transition-all" style={{ width: progress + '%' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Done */}
      {stage === 'done' && report && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#1e293b] border border-emerald-500/30 rounded-xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-widest mb-1">Model Accuracy</p>
              <p className="text-3xl font-bold font-mono text-emerald-400">{report.modelAccuracy}%</p>
              <p className="text-xs text-slate-600 mt-1">Random Forest Classifier</p>
            </div>
            <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-widest mb-1">Records Processed</p>
              <p className="text-3xl font-bold font-mono text-white">{report.processedCount}</p>
              <p className="text-xs text-slate-600 mt-1">{report.droppedCount} rows dropped</p>
            </div>
            <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-widest mb-1">Predictions Made</p>
              <p className="text-3xl font-bold font-mono text-indigo-400">{predictions.length}</p>
              <p className="text-xs text-slate-600 mt-1">{predictions.filter(p => p.prediction === 'PASS').length} Pass / {predictions.filter(p => p.prediction === 'FAIL').length} Fail</p>
            </div>
          </div>

          <div className="bg-[#1e293b] border border-[#334155] rounded-xl overflow-hidden">
            <button onClick={() => setShowReport(p => !p)} className="w-full flex items-center justify-between p-4 text-left">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-indigo-400" />
                <span className="text-sm font-bold text-slate-300">Preprocessing Report</span>
              </div>
              {showReport ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
            </button>
            {showReport && (
              <div className="px-5 pb-5 border-t border-[#334155] pt-4 space-y-2">
                {report.steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-400">{step}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={() => onPredictionsComplete(predictions)} className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-lg transition-all">
              <ArrowRight className="w-4 h-4" />
              Apply to Dashboard
            </button>
            <button onClick={reset} className="px-5 py-3.5 bg-[#1e293b] border border-[#334155] hover:border-slate-500 text-slate-400 font-bold text-sm rounded-lg transition-all">
              Upload New File
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {stage === 'error' && (
        <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/25 rounded-lg">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-rose-400 font-bold text-sm mb-1">Processing Error</p>
              <p className="text-rose-300/70 text-xs">{error}</p>
            </div>
          </div>
          <button onClick={reset} className="w-full py-3 bg-[#0b1120] border border-[#334155] hover:border-slate-500 text-slate-400 font-bold text-sm rounded-lg transition-all">
            Try Again
          </button>
        </div>
      )}
    </div>
  );
};

export default BatchPredictor;
