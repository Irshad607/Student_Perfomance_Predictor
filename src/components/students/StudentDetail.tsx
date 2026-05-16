import React, { useState } from 'react';
import { PredictionResult, Intervention, InterventionStatus } from '../../lib/types';
import { cn } from '../../lib/utils';
import {
  AlertTriangle, CheckCircle2, TrendingUp, TrendingDown, Minus,
  ArrowLeft, BookOpen, Activity, Star, FileText, ClipboardCheck, Download
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid } from 'recharts';

const TP = { backgroundColor: '#020b16', border: '1px solid #1a3a5c', borderRadius: '8px', fontSize: 11 };

interface Props {
  student: PredictionResult;
  onBack: () => void;
  onUpdateIntervention?: (studentId: string, interventionId: string, status: InterventionStatus) => void;
}

const STATUS_COLORS: Record<InterventionStatus, string> = {
  'Assigned': 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  'In Progress': 'bg-cyan-500/15 text-cyan-400 border-cyan-500/25',
  'Done': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
};

const PRIORITY_COLORS: Record<string, string> = {
  High: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  Medium: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  Low: 'text-slate-400 bg-slate-500/10 border-slate-500/20',
};

export default function StudentDetail({ student, onBack, onUpdateIntervention }: Props) {
  const [interventions, setInterventions] = useState<Intervention[]>(student.interventions);
  const [activeTab, setActiveTab] = useState<'overview' | 'subjects' | 'skills' | 'interventions' | 'syllabus'>('overview');

  const updateStatus = (id: string, status: InterventionStatus) => {
    setInterventions(prev => prev.map(iv => iv.id === id ? { ...iv, status } : iv));
    onUpdateIntervention?.(student.register_no, id, status);
  };

  const testTrendData = student.test_trend.map((v, i) => ({ label: `Test ${i + 1}`, score: Math.round(v) }));
  const attTrendData = student.attendance_trend.map((v, i) => ({ label: `Period ${i + 1}`, att: Math.round(v) }));

  const exportStudentReport = () => {
    const lines = [
      `EduAlert Student Report`,
      `Generated: ${new Date().toLocaleString()}`,
      ``,
      `Student ID: ${student.register_no}`,
      `Primary Subject: ${student.primary_subject}`,
      `Prediction: ${student.prediction} (Confidence: ${Math.round(student.confidence * 100)}%)`,
      `Risk Level: ${student.risk_level}`,
      `Trend: ${student.trendLabel}`,
      ``,
      `--- PERFORMANCE ---`,
      `Avg Attendance: ${student.avg_attendance}%`,
      `Avg Test Score: ${student.avg_test_score}%`,
      `Avg Assignments: ${student.avg_assignments}%`,
      `Study Hours: ${student.study_hours} hrs/wk`,
      `Syllabus Coverage: ${student.syllabus_coverage}%`,
      ``,
      `--- RISK REASONS ---`,
      ...student.reasons.map(r => `• ${r.message}`),
      ``,
      `--- INTERVENTIONS ---`,
      ...interventions.map(iv => `[${iv.priority}] ${iv.action} — Status: ${iv.status}`),
      ``,
      `--- SUBJECT BREAKDOWN ---`,
      ...student.subjects.map(s => `${s.subject}: ${s.prediction} | Att: ${s.attendance}% | Score: ${s.test_score}%`),
      ``,
      `--- WEAK TOPICS ---`,
      student.weak_topics.length > 0 ? student.weak_topics.join(', ') : 'None identified',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student_report_${student.register_no}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'subjects', label: 'Subjects', icon: BookOpen },
    { id: 'skills', label: 'Skills', icon: Star },
    { id: 'interventions', label: 'Interventions', icon: ClipboardCheck, count: interventions.filter(i => i.status !== 'Done').length },
    { id: 'syllabus', label: 'Syllabus', icon: FileText },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-xs text-cyan-400 hover:text-white font-bold uppercase tracking-widest transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <button onClick={exportStudentReport} className="flex items-center gap-2 px-4 py-2 bg-[#0a1929] border border-[#1a3a5c] hover:border-cyan-500/40 text-slate-300 text-xs font-bold rounded-xl transition-all">
          <Download className="w-3.5 h-3.5" />
          Export Report
        </button>
      </div>

      {/* Student header card */}
      <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-cyan-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white font-black text-sm">
              {student.register_no.slice(-2)}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-white font-black text-lg font-mono">{student.register_no}</h2>
                <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                  student.risk_level === 'High' ? 'bg-rose-500/15 text-rose-400' :
                  student.risk_level === 'Medium' ? 'bg-amber-500/15 text-amber-400' :
                  'bg-emerald-500/15 text-emerald-400'
                )}>{student.risk_level} Risk</span>
                {student.multi_subject_fail && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/15 text-rose-400">Multi-Subject Fail</span>
                )}
              </div>
              <p className="text-slate-400 text-sm">Primary: {student.primary_subject}</p>
            </div>
          </div>
          <div className="flex gap-3 flex-wrap">
            <div className="text-center">
              <p className={cn('text-2xl font-bold font-mono', student.prediction === 'PASS' ? 'text-emerald-400' : 'text-rose-400')}>{student.prediction}</p>
              <p className="text-[10px] text-slate-600 uppercase">Prediction</p>
            </div>
            <div className="text-center border-l border-[#1a3a5c] pl-3">
              <p className="text-2xl font-bold font-mono text-cyan-400">{Math.round(student.confidence * 100)}%</p>
              <p className="text-[10px] text-slate-600 uppercase">Confidence</p>
            </div>
            <div className="text-center border-l border-[#1a3a5c] pl-3">
              <p className={cn('text-2xl font-bold font-mono flex items-center gap-1',
                student.trendLabel === 'Improving' ? 'text-emerald-400' :
                student.trendLabel === 'Declining' ? 'text-rose-400' : 'text-slate-400')}>
                {student.trendLabel === 'Improving' && <TrendingUp className="w-5 h-5" />}
                {student.trendLabel === 'Declining' && <TrendingDown className="w-5 h-5" />}
                {student.trendLabel === 'Stable' && <Minus className="w-5 h-5" />}
                {student.trendLabel}
              </p>
              <p className="text-[10px] text-slate-600 uppercase">Trend</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab nav */}
      <div className="flex gap-1 bg-[#020b16] border border-[#0d2137] p-1 rounded-2xl overflow-x-auto">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
            className={cn('flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all relative',
              activeTab === tab.id ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500 hover:text-slate-300'
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
            {(tab as any).count > 0 && (
              <span className="text-[9px] bg-rose-500 text-white px-1.5 py-0.5 rounded-full font-bold">{(tab as any).count}</span>
            )}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Metric bars */}
            <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Performance Metrics</h3>
              <div className="space-y-4">
                {[
                  { label: 'Attendance', value: student.avg_attendance, threshold: 75, unit: '%' },
                  { label: 'Test Score', value: student.avg_test_score, threshold: 50, unit: '%' },
                  { label: 'Assignments', value: student.avg_assignments, threshold: 60, unit: '%' },
                  { label: 'Syllabus Coverage', value: student.syllabus_coverage, threshold: 70, unit: '%' },
                  { label: 'Study Hours (normalized)', value: Math.min(100, student.study_hours * 10), threshold: 50, unit: '' },
                ].map(m => {
                  const ok = m.value >= m.threshold;
                  return (
                    <div key={m.label}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-slate-400">{m.label}</span>
                        <span className={cn('font-mono font-bold', ok ? 'text-emerald-400' : 'text-rose-400')}>
                          {m.label === 'Study Hours (normalized)' ? student.study_hours + ' hrs/wk' : m.value + m.unit}
                        </span>
                      </div>
                      <div className="h-2 bg-[#020b16] rounded-full overflow-hidden relative">
                        <div className={cn('h-full rounded-full', ok ? 'bg-emerald-500' : 'bg-rose-500')} style={{ width: m.value + '%' }} />
                        <div className="absolute top-0 h-full border-l-2 border-amber-400/60" style={{ left: m.threshold + '%' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Test trend chart */}
            <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Test Score Trend</h3>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={testTrendData}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={student.trendLabel === 'Improving' ? '#10b981' : '#ef4444'} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={student.trendLabel === 'Improving' ? '#10b981' : '#ef4444'} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#0d2137" />
                    <XAxis dataKey="label" stroke="#1a3a5c" fontSize={10} tick={{ fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} stroke="#1a3a5c" fontSize={10} tick={{ fill: '#64748b' }} />
                    <Tooltip contentStyle={TP} itemStyle={{ color: '#f8fafc' }} />
                    <Area type="monotone" dataKey="score" stroke={student.trendLabel === 'Improving' ? '#10b981' : student.trendLabel === 'Declining' ? '#ef4444' : '#6366f1'} fill="url(#scoreGrad)" strokeWidth={2} dot={{ fill: '#1a3a5c', strokeWidth: 2, r: 4 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Attendance trend */}
            <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Attendance Trend</h3>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={attTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#0d2137" />
                    <XAxis dataKey="label" stroke="#1a3a5c" fontSize={10} tick={{ fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} stroke="#1a3a5c" fontSize={10} tick={{ fill: '#64748b' }} />
                    <Tooltip contentStyle={TP} itemStyle={{ color: '#f8fafc' }} />
                    <Line type="monotone" dataKey="att" stroke="#22d3ee" strokeWidth={2} dot={{ fill: '#1a3a5c', strokeWidth: 2, r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* Risk reasons */}
            <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Risk Analysis</h3>
              {student.reasons.length > 0 ? (
                <div className="space-y-2.5">
                  {student.reasons.map((r, i) => (
                    <div key={i} className={cn('p-3 rounded-xl border text-xs',
                      r.severity === 'High' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' :
                      'bg-amber-500/10 border-amber-500/20 text-amber-400'
                    )}>
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{r.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <p className="text-xs text-emerald-400">No critical risk factors</p>
                </div>
              )}
            </div>

            {/* Failing subjects */}
            {student.failed_subjects.length > 0 && (
              <div className="bg-[#0a1929] border border-rose-500/20 rounded-2xl p-5">
                <h3 className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-3">Failing Subjects</h3>
                <div className="space-y-1.5">
                  {student.failed_subjects.map(sub => (
                    <div key={sub} className="flex items-center gap-2 text-xs text-rose-300">
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      {sub}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top intervention */}
            {interventions.length > 0 && (
              <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Priority Action</h3>
                <div className={cn('p-3 rounded-xl border text-xs', PRIORITY_COLORS[interventions[0].priority])}>
                  <p className="font-bold mb-1 uppercase text-[10px] tracking-wider">{interventions[0].priority} Priority</p>
                  <p className="leading-relaxed text-slate-300">{interventions[0].action}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBJECTS TAB */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {student.subjects.map(sub => (
              <div key={sub.subject} className={cn('bg-[#0a1929] border rounded-2xl p-5',
                sub.prediction === 'FAIL' ? 'border-rose-500/25' : 'border-[#1a3a5c]'
              )}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-white">{sub.subject}</h3>
                  <div className="flex gap-2">
                    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                      sub.prediction === 'PASS' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                    )}>{sub.prediction}</span>
                    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                      sub.risk_level === 'High' ? 'bg-rose-500/15 text-rose-400' :
                      sub.risk_level === 'Medium' ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'
                    )}>{sub.risk_level}</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[
                    { label: 'Attendance', val: sub.attendance + '%', warn: sub.attendance < 75 },
                    { label: 'Test Score', val: sub.test_score + '%', warn: sub.test_score < 50 },
                    { label: 'Assignments', val: sub.assignments + '%', warn: sub.assignments < 60 },
                  ].map(m => (
                    <div key={m.label} className="bg-[#020b16] rounded-xl p-2.5 text-center">
                      <p className={cn('text-base font-bold font-mono', m.warn ? 'text-rose-400' : 'text-emerald-400')}>{m.val}</p>
                      <p className="text-[10px] text-slate-600">{m.label}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-500">Syllabus Coverage</span>
                    <span className={cn('font-mono font-bold', sub.syllabus_coverage < 70 ? 'text-rose-400' : 'text-emerald-400')}>{sub.syllabus_coverage}%</span>
                  </div>
                  <div className="h-1.5 bg-[#020b16] rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full', sub.syllabus_coverage < 70 ? 'bg-rose-500' : 'bg-emerald-500')} style={{ width: sub.syllabus_coverage + '%' }} />
                  </div>
                </div>
                {sub.test_scores_raw.length > 1 && (
                  <div className="mt-4">
                    <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-2">Score History</p>
                    <div className="h-16">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={sub.test_scores_raw.map((v, i) => ({ t: `T${i+1}`, s: v }))}>
                          <Line type="monotone" dataKey="s" stroke="#22d3ee" strokeWidth={1.5} dot={false} />
                          <Tooltip contentStyle={TP} itemStyle={{ color: '#f8fafc' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SKILLS TAB */}
      {activeTab === 'skills' && (
        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-6">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Skill Scores</h3>
          <div className="space-y-5">
            {Object.entries(student.skills).map(([skill, score]) => (
              <div key={skill}>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-300 capitalize">{skill.replace('_', ' ')}</span>
                  <span className={cn('font-mono font-bold', score < 50 ? 'text-rose-400' : score < 70 ? 'text-amber-400' : 'text-emerald-400')}>{score}%</span>
                </div>
                <div className="h-2.5 bg-[#020b16] rounded-full overflow-hidden">
                  <div className={cn('h-full rounded-full', score < 50 ? 'bg-rose-500' : score < 70 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: score + '%' }} />
                </div>
                {score < 50 && (
                  <p className="text-[11px] text-rose-400/70 mt-1">
                    {skill === 'writing' && 'Recommend: Weekly essay practice'}
                    {skill === 'presentation' && 'Recommend: Join presentation workshop'}
                    {skill === 'communication' && 'Recommend: Group discussion sessions'}
                    {skill === 'problem_solving' && 'Recommend: Practice problem sets daily'}
                    {skill === 'teamwork' && 'Recommend: Assign collaborative projects'}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="mt-6 p-4 bg-[#020b16] border border-[#0d2137] rounded-xl">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">Overall Skill Score</p>
            <p className={cn('text-3xl font-bold font-mono', Object.values(student.skills).reduce((a,b)=>a+b,0)/5 < 50 ? 'text-rose-400' : 'text-cyan-400')}>
              {Math.round(Object.values(student.skills).reduce((a,b)=>a+b,0)/5)}%
            </p>
          </div>
        </div>
      )}

      {/* INTERVENTIONS TAB */}
      {activeTab === 'interventions' && (
        <div className="space-y-3">
          {interventions.map(iv => (
            <div key={iv.id} className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className={cn('text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase', PRIORITY_COLORS[iv.priority])}>
                      {iv.priority}
                    </span>
                    <span className="text-[10px] text-slate-500 capitalize bg-[#020b16] border border-[#0d2137] px-2 py-0.5 rounded-full">{iv.category}</span>
                    {iv.subject && <span className="text-[10px] text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">{iv.subject}</span>}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{iv.action}</p>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {(['Assigned', 'In Progress', 'Done'] as InterventionStatus[]).map(s => (
                    <button key={s} onClick={() => updateStatus(iv.id, s)}
                      className={cn('px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase border transition-all',
                        iv.status === s ? STATUS_COLORS[s] : 'border-[#1a3a5c] text-slate-600 hover:text-slate-400'
                      )}>{s}</button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SYLLABUS TAB */}
      {activeTab === 'syllabus' && (
        <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Syllabus Gap Analysis</h3>
            <span className={cn('text-sm font-bold font-mono px-3 py-1 rounded-xl',
              student.syllabus_coverage < 70 ? 'bg-rose-500/15 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'
            )}>
              {student.syllabus_coverage}% covered
            </span>
          </div>
          <div className="h-4 bg-[#020b16] rounded-full overflow-hidden mb-6">
            <div className={cn('h-full rounded-full', student.syllabus_coverage < 70 ? 'bg-rose-500' : 'bg-emerald-500')} style={{ width: student.syllabus_coverage + '%' }} />
          </div>
          {student.weak_topics.length > 0 ? (
            <div>
              <p className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-3">Weak / Uncovered Topics</p>
              <div className="flex flex-wrap gap-2">
                {student.weak_topics.map((t, i) => (
                  <span key={i} className="px-3 py-1.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg">{t}</span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 italic">No specific weak topics identified from uploaded syllabus data.</p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-4">
            {student.subjects.map(s => (
              <div key={s.subject} className="bg-[#020b16] border border-[#0d2137] rounded-xl p-4">
                <div className="flex justify-between mb-2">
                  <p className="text-xs font-bold text-slate-300">{s.subject}</p>
                  <p className={cn('text-xs font-mono font-bold', s.syllabus_coverage < 70 ? 'text-rose-400' : 'text-emerald-400')}>{s.syllabus_coverage}%</p>
                </div>
                <div className="h-1.5 bg-[#0d2137] rounded-full overflow-hidden">
                  <div className={cn('h-full rounded-full', s.syllabus_coverage < 70 ? 'bg-rose-500' : 'bg-emerald-500')} style={{ width: s.syllabus_coverage + '%' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
