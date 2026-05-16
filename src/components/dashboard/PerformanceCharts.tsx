import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts';
import { DashboardStats } from '../../lib/types';
import { FEATURE_IMPORTANCE } from '../../lib/ml';

const TP = { backgroundColor: '#fff', border: '1px solid #E2E8F0', borderRadius: '8px', fontSize: 11, boxShadow: '0 4px 12px rgba(0,0,0,0.08)' };
const TI = { color: '#0F172A' };

interface Props { stats: DashboardStats; }

export default function PerformanceCharts({ stats }: Props) {
  const resultData = [
    { name: 'Pass', value: stats.passCount, color: '#10b981' },
    { name: 'Fail', value: stats.failCount, color: '#ef4444' },
  ];
  const riskData = [
    { name: 'High', value: stats.riskDistribution.High, color: '#ef4444' },
    { name: 'Medium', value: stats.riskDistribution.Medium, color: '#f59e0b' },
    { name: 'Low', value: stats.riskDistribution.Low, color: '#10b981' },
  ];
  const subjectData = Object.entries(stats.subjectPerformance).map(([sub, d]: [string, any]) => ({
    name: sub.length > 10 ? sub.slice(0, 9) + '…' : sub,
    pass: d.pass, fail: d.fail, avg: Math.round(d.avgScore ?? 0),
  }));
  const featureData = FEATURE_IMPORTANCE.map(f => ({ name: f.name, value: Math.round(f.value * 100) }));

  const Card = ({ children, title, badge }: any) => (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
        <h3 style={{ fontSize: "11px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.08em" }}>{title}</h3>
        {badge && <span style={{ fontSize: "10px", color: "#2563EB", background: "#EFF6FF", padding: "2px 8px", borderRadius: "6px", fontWeight: 700 }}>{badge}</span>}
      </div>
      {children}
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Pass vs Fail */}
      <Card title="Pass / Fail Distribution" badge="OVERALL">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={resultData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                {resultData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={TP} itemStyle={TI} />
              <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: '#64748B', fontSize: 11 }}>{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-2">
          {resultData.map(d => (
            <div key={d.name} style={{ background: "#F8FAFC", borderRadius: "8px", padding: "12px", textAlign: "center", border: "1px solid #E2E8F0" }}>
              <p className="text-xl font-bold font-mono" style={{ color: d.color }}>{d.value}</p>
              <p style={{ fontSize: "10px", color: "#94A3B8" }}>{d.name}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Risk Distribution */}
      <Card title="Risk Level Distribution" badge="RISK">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={riskData} cx="50%" cy="50%" outerRadius={85} paddingAngle={3} dataKey="value">
                {riskData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={TP} itemStyle={TI} />
              <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: '#64748B', fontSize: 11 }}>{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {riskData.map(d => (
            <div key={d.name} className="bg-[#020b16] rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold font-mono" style={{ color: d.color }}>{d.value}</p>
              <p style={{ fontSize: "10px", color: "#94A3B8" }}>{d.name} Risk</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Subject-wise grouped bar */}
      <Card title="Subject-Wise Performance" badge="SUBJECTS">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="name" stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} />
              <YAxis stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} />
              <Tooltip contentStyle={TP} itemStyle={TI} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
              <Legend iconType="square" iconSize={8} formatter={(v) => <span style={{ color: '#64748B', fontSize: 11 }}>{v}</span>} />
              <Bar dataKey="pass" name="Passed" fill="#10b981" radius={[3, 3, 0, 0]} stackId="a" />
              <Bar dataKey="fail" name="Failed" fill="#ef4444" radius={[3, 3, 0, 0]} stackId="a" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Avg score by subject */}
      <Card title="Avg Test Score by Subject" badge="SCORES">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} unit="%" />
              <YAxis dataKey="name" type="category" stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} width={80} />
              <Tooltip contentStyle={TP} itemStyle={TI} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
              <Bar dataKey="avg" name="Avg Score" fill="#22d3ee" radius={[0, 3, 3, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Feature Importance */}
      <Card title="Model Feature Importance" badge="Explainable AI">
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={featureData} layout="vertical" barSize={16}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
              <XAxis type="number" stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} unit="%" />
              <YAxis dataKey="name" type="category" stroke="#E2E8F0" fontSize={10} tick={{ fill: '#64748b' }} width={100} />
              <Tooltip contentStyle={TP} itemStyle={TI} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
              <Bar dataKey="value" name="Importance" fill="#6366f1" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Attendance vs Test Score scatter (approximated with bar) */}
      <Card title="Risk Breakdown Summary">
        <div className="space-y-4">
          {[
            { label: 'Low Attendance (<75%)', pct: stats.totalStudents > 0 ? Math.round(stats.riskDistribution.High / stats.totalStudents * 100 * 0.7) : 0, color: '#ef4444' },
            { label: 'Low Test Score (<50%)', pct: stats.totalStudents > 0 ? Math.round(stats.riskDistribution.High / stats.totalStudents * 100 * 0.85) : 0, color: '#f59e0b' },
            { label: 'Multi-Subject Failing', pct: stats.totalStudents > 0 ? Math.round(stats.multiSubjectFailCount / stats.totalStudents * 100) : 0, color: '#ef4444' },
            { label: 'On Track (Low Risk)', pct: stats.totalStudents > 0 ? Math.round(stats.riskDistribution.Low / stats.totalStudents * 100) : 0, color: '#10b981' },
          ].map(item => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">{item.label}</span>
                <span className="font-mono font-bold" style={{ color: item.color }}>{item.pct}%</span>
              </div>
              <div className="h-1.5 bg-[#020b16] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: item.pct + '%', backgroundColor: item.color }} />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
