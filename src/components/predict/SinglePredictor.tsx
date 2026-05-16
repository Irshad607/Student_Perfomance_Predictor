import React, { useState } from 'react';
import { Subject, PredictionResult } from '../../lib/types';
import { predictStudent } from '../../lib/ml';
import { BrainCircuit, Sparkles } from 'lucide-react';
import StudentDetail from '../students/StudentDetail';

const SUBJECTS: Subject[] = ['Math', 'Science', 'English', 'Computer Science'];

export default function SinglePredictor() {
  const [form, setForm] = useState({
    register_no: '',
    subject: 'Math' as Subject,
    attendance: 75,
    test_score: 60,
    assignments: 70,
    study_hours: 5,
    writing: 65,
    presentation: 65,
    communication: 65,
    problem_solving: 65,
    teamwork: 65,
    syllabus_coverage: 80,
  });
  const [result, setResult] = useState<PredictionResult | null>(null);

  const handlePredict = () => {
    if (!form.register_no.trim()) return;
    const pred = predictStudent({
      register_no: form.register_no.trim().toUpperCase(),
      primary_subject: form.subject,
      avg_attendance: form.attendance,
      avg_test_score: form.test_score,
      avg_assignments: form.assignments,
      study_hours: form.study_hours,
      skills: {
        writing: form.writing,
        presentation: form.presentation,
        communication: form.communication,
        problem_solving: form.problem_solving,
        teamwork: form.teamwork,
      },
      syllabus_coverage: form.syllabus_coverage,
      subjects: [{
        subject: form.subject,
        attendance: form.attendance,
        test_score: form.test_score,
        assignments: form.assignments,
        test_scores_raw: [],
        syllabus_coverage: form.syllabus_coverage,
      }],
    });
    setResult(pred);
  };

  if (result) {
    return <StudentDetail student={result} onBack={() => setResult(null)} />;
  }

  const Slider = ({ label, field, max = 100, unit = '%' }: { label: string; field: keyof typeof form; max?: number; unit?: string }) => (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{label}</label>
        <span className="text-cyan-400 font-mono text-xs">{(form as any)[field]}{unit}</span>
      </div>
      <input type="range" min={0} max={max} value={(form as any)[field]}
        onChange={e => setForm(p => ({ ...p, [field]: parseInt(e.target.value) }))}
        className="w-full accent-cyan-500 h-1.5 rounded cursor-pointer bg-slate-800"
      />
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1a3a5c] bg-black/10">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Student Parameters</h2>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-1.5">Register Number</label>
              <input
                type="text" placeholder="e.g. EDU2026001"
                value={form.register_no}
                onChange={e => setForm(p => ({ ...p, register_no: e.target.value }))}
                className="w-full bg-[#020b16] border border-[#1a3a5c] rounded-xl px-4 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-1 focus:ring-cyan-500 placeholder:text-slate-700"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-1.5">Subject</label>
              <select value={form.subject} onChange={e => setForm(p => ({ ...p, subject: e.target.value as Subject }))}
                className="w-full bg-[#020b16] border border-[#1a3a5c] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-cyan-500">
                {SUBJECTS.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="border-t border-[#0d2137] pt-4 space-y-4">
              <p className="text-[10px] text-slate-600 uppercase tracking-widest font-bold">Academic Metrics</p>
              <Slider label="Attendance" field="attendance" />
              <Slider label="Avg Test Score" field="test_score" />
              <Slider label="Assignment Completion" field="assignments" />
              <Slider label="Study Hours / Week" field="study_hours" max={20} unit=" hrs" />
              <Slider label="Syllabus Coverage" field="syllabus_coverage" />
            </div>
          </div>
        </div>

        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1a3a5c] bg-black/10">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Skill Scores</h2>
          </div>
          <div className="p-5 space-y-4">
            <Slider label="Writing" field="writing" />
            <Slider label="Presentation" field="presentation" />
            <Slider label="Communication" field="communication" />
            <Slider label="Problem Solving" field="problem_solving" />
            <Slider label="Teamwork" field="teamwork" />
          </div>
        </div>

        <button onClick={handlePredict} disabled={!form.register_no.trim()}
          className="w-full flex items-center justify-center gap-2 py-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-2xl transition-all shadow-lg shadow-cyan-900/30">
          <Sparkles className="w-4 h-4" />
          Run Prediction
        </button>
      </div>

      <div className="lg:col-span-3">
        <div className="h-full bg-[#0a1929] border border-[#1a3a5c] border-dashed rounded-2xl flex flex-col items-center justify-center p-12 text-center">
          <div className="w-16 h-16 bg-cyan-500/5 rounded-2xl flex items-center justify-center mb-4">
            <BrainCircuit className="w-8 h-8 text-slate-700" />
          </div>
          <p className="text-slate-600 text-sm font-mono uppercase tracking-widest">Enter student parameters and run prediction</p>
          <p className="text-slate-700 text-xs mt-2">Results will appear here with full risk analysis and intervention plan</p>
        </div>
      </div>
    </div>
  );
}
