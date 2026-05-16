import React, { useState } from 'react';
import { PredictionResult } from '../../lib/types';
import { cn } from '../../lib/utils';
import {
  AlertTriangle, TrendingUp, TrendingDown, Minus,
  ExternalLink, ChevronLeft, ChevronRight
} from 'lucide-react';

interface Props {
  students: PredictionResult[];
  title?: string;
  onSelect?: (s: PredictionResult) => void;
  pageSize?: number;
  compact?: boolean;
}

// Features 1,2,3,4,5,6 all visible in table columns
export default function RiskTable({
  students, title = 'Student Risk Overview', onSelect, pageSize = 15, compact = false,
}: Props) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const sliced = students.slice(page * pageSize, (page + 1) * pageSize);

  // Reset to page 0 when students list changes
  React.useEffect(() => { setPage(0); }, [students.length]);

  // Feature 1: compact reason string "Low attendance + Low marks"
  function reasonSummary(s: PredictionResult): string {
    if (!s.reasons.length) return '—';
    const labels: Record<string, string> = {
      attendance: 'Low attendance',
      test_score: 'Low marks',
      assignments: 'Missing assignments',
      skills: 'Weak skills',
      syllabus: 'Syllabus gap',
      multi_fail: 'Multi-subject fail',
      trend: 'Declining trend',
    };
    return s.reasons
      .slice(0, 3)
      .map(r => labels[r.category] ?? r.category)
      .join(' + ');
  }

  // Feature 2: top recommended action
  function topAction(s: PredictionResult): string {
    if (!s.interventions.length) return '—';
    const iv = s.interventions[0];
    const act = iv.action.length > 38 ? iv.action.slice(0, 35) + '…' : iv.action;
    return act;
  }

  // Feature 4: weak skills summary
  function weakSkills(s: PredictionResult): string {
    const threshold = 50;
    const weak = Object.entries(s.skills)
      .filter(([, v]) => v < threshold)
      .map(([k]) => k.replace('_', ' '));
    return weak.length ? weak.join(', ') : '—';
  }

  // Feature 5: weak topics from syllabus
  function weakTopics(s: PredictionResult): string {
    if (!s.weak_topics?.length) return '—';
    return s.weak_topics.slice(0, 2).join(', ') + (s.weak_topics.length > 2 ? ` +${s.weak_topics.length - 2}` : '');
  }

  const HEADERS = compact
    ? ['Reg No.', 'Risk', 'Prediction', 'Attendance', 'Score', 'Trend', 'Reason', 'Action', '']
    : ['Reg No.', 'Subject', 'Risk', 'Prediction', 'Conf.', 'Attendance', 'Score', 'Assignments', 'Trend', 'Reason', 'Recommended Action', 'Multi-Fail', 'Weak Skills', 'Weak Topics', ''];

  return (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: "12px", overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
      {/* Header */}
      <div style={{ padding: "12px 20px", borderBottom: "1px solid #E2E8F0", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#F8FAFC" }}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          <h3 style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.08em" }}>{title}</h3>
        </div>
        <span style={{ fontSize: "11px", color: "#94A3B8" }}>{students.length} students</span>
      </div>

      {students.length === 0 ? (
        <div style={{ padding: "48px", textAlign: "center" }}>
          <p style={{ color: "#94A3B8", fontSize: "14px" }}>No students found</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" style={{ minWidth: compact ? 700 : 1300 }}>
              <thead>
                <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" }}>
                  {HEADERS.map(h => (
                    <th key={h} style={{ padding: "10px 12px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#94A3B8", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sliced.map((s, i) => (
                  <tr
                    key={s.register_no + i}
                    style={{ borderBottom: '1px solid #F1F5F9', cursor: 'pointer' }} onMouseEnter={(e) => (e.currentTarget as HTMLTableRowElement).style.background = '#F8FAFC'} onMouseLeave={(e) => (e.currentTarget as HTMLTableRowElement).style.background = '#fff'}
                    onClick={() => onSelect?.(s)}
                  >
                    {/* Register No */}
                    <td className="px-3 py-2.5">
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#0F172A" }}>{s.register_no}</span>
                    </td>

                    {/* Subject (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        <span style={{ fontSize: "12px", color: "#64748B" }}>{s.primary_subject}</span>
                      </td>
                    )}

                    {/* Risk level */}
                    <td className="px-3 py-2.5">
                      <span className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap',
                        s.risk_level === 'High' ? 'bg-red-50 text-red-700 border border-red-200' :
                        s.risk_level === 'Medium' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        'bg-green-50 text-green-700 border border-green-200'
                      )}>{s.risk_level}</span>
                    </td>

                    {/* Prediction */}
                    <td className="px-3 py-2.5">
                      <span className={cn('text-xs font-bold font-mono', s.prediction === 'PASS' ? 'text-green-600' : 'text-red-600')}>
                        {s.prediction}
                      </span>
                    </td>

                    {/* Confidence (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        <span style={{ fontSize: "12px", color: "#94A3B8" }}>{Math.round(s.confidence * 100)}%</span>
                      </td>
                    )}

                    {/* Attendance */}
                    <td className="px-3 py-2.5">
                      <span className={cn('text-xs font-mono font-semibold', s.avg_attendance < 75 ? 'text-red-600' : 'text-slate-700')}>
                        {s.avg_attendance}%
                      </span>
                    </td>

                    {/* Test Score */}
                    <td className="px-3 py-2.5">
                      <span className={cn('text-xs font-mono font-semibold', s.avg_test_score < 50 ? 'text-red-600' : 'text-slate-700')}>
                        {s.avg_test_score}%
                      </span>
                    </td>

                    {/* Assignments (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        <span className={cn('text-xs font-mono font-semibold', s.avg_assignments < 60 ? 'text-red-600' : 'text-slate-700')}>
                          {s.avg_assignments}%
                        </span>
                      </td>
                    )}

                    {/* Feature 6: Trend */}
                    <td className="px-3 py-2.5">
                      <span className={cn('text-[10px] font-bold flex items-center gap-1 whitespace-nowrap',
                        s.trendLabel === 'Improving' ? 'text-green-600' :
                        s.trendLabel === 'Declining' ? 'text-red-600' : 'text-slate-400'
                      )}>
                        {s.trendLabel === 'Improving' && <TrendingUp className="w-3 h-3" />}
                        {s.trendLabel === 'Declining' && <TrendingDown className="w-3 h-3" />}
                        {s.trendLabel === 'Stable' && <Minus className="w-3 h-3" />}
                        {s.trendLabel}
                      </span>
                    </td>

                    {/* Feature 1: Explainable AI — Reason summary */}
                    <td className="px-3 py-2.5 max-w-[160px]">
                      {s.reasons.length > 0 ? (
                        <span style={{ fontSize: '11px', color: '#DC2626', lineHeight: '1.4' }}>
                          {reasonSummary(s)}
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#94A3B8' }}>No issues</span>
                      )}
                    </td>

                    {/* Feature 2: Recommended Action */}
                    <td className="px-3 py-2.5 max-w-[180px]">
                      {s.interventions.length > 0 && (
                        <div>
                          <span className={cn(
                            'text-[9px] font-bold uppercase px-1.5 py-0.5 rounded mr-1',
                            s.interventions[0].priority === 'High' ? 'bg-red-50 text-red-700' :
                            s.interventions[0].priority === 'Medium' ? 'bg-amber-50 text-amber-700' :
                            'bg-slate-100 text-slate-600'
                          )}>
                            {s.interventions[0].priority}
                          </span>
                          <span style={{ fontSize: '11px', color: '#374151' }}>{topAction(s)}</span>
                        </div>
                      )}
                    </td>

                    {/* Feature 3: Multi-subject failure (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        {s.multi_subject_fail ? (
                          <div>
                            <span style={{ fontSize: "11px", color: "#DC2626", fontWeight: 700 }}>
                              {s.failed_subjects.length} subjects
                            </span>
                            <span style={{ fontSize: "10px", color: "#FCA5A5" }}>
                              {s.failed_subjects.slice(0, 2).join(', ')}{s.failed_subjects.length > 2 ? '…' : ''}
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: "11px", color: "#94A3B8" }}>—</span>
                        )}
                      </td>
                    )}

                    {/* Feature 4: Weak Skills (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        <span style={{ fontSize: "11px", color: "#D97706" }}>
                          {weakSkills(s)}
                        </span>
                      </td>
                    )}

                    {/* Feature 5: Weak Topics (full mode only) */}
                    {!compact && (
                      <td className="px-3 py-2.5">
                        <span style={{ fontSize: "11px", color: "#7C3AED" }}>
                          {weakTopics(s)}
                        </span>
                      </td>
                    )}

                    {/* Row arrow */}
                    <td className="px-3 py-2.5">
                      <ExternalLink size={14} style={{ color: "#CBD5E1" }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-[#0d2137]">
              <p className="text-[11px] text-slate-500">
                Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, students.length)} of {students.length}
              </p>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
                  className="p-1.5 rounded-lg border border-[#1a3a5c] text-slate-400 hover:text-white disabled:opacity-30 transition-colors">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 py-1 text-xs text-slate-400 font-mono">{page + 1} / {totalPages}</span>
                <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page === totalPages - 1}
                  className="p-1.5 rounded-lg border border-[#1a3a5c] text-slate-400 hover:text-white disabled:opacity-30 transition-colors">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
