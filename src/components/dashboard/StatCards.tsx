import React from 'react';
import { Users, CheckCircle2, XCircle, AlertTriangle, Activity, BookOpen } from 'lucide-react';
import { DashboardStats } from '../../lib/types';

interface Props { stats: DashboardStats; }

export default function StatCards({ stats }: Props) {
  const passRate = stats.totalStudents > 0 ? Math.round(stats.passCount / stats.totalStudents * 100) : 0;

  const cards = [
    {
      label: 'Total Students',
      value: stats.totalStudents,
      sub: 'Enrolled in dataset',
      icon: Users,
      iconBg: '#EFF6FF',
      iconColor: '#2563EB',
      valueColor: '#0F172A',
      accent: '#2563EB',
    },
    {
      label: 'Predicted Pass',
      value: stats.passCount,
      sub: `${passRate}% pass rate`,
      icon: CheckCircle2,
      iconBg: '#F0FDF4',
      iconColor: '#16A34A',
      valueColor: '#16A34A',
      accent: '#16A34A',
    },
    {
      label: 'Predicted Fail',
      value: stats.failCount,
      sub: `${100 - passRate}% fail rate`,
      icon: XCircle,
      iconBg: '#FEF2F2',
      iconColor: '#DC2626',
      valueColor: '#DC2626',
      accent: '#DC2626',
    },
    {
      label: 'High Risk',
      value: stats.riskDistribution.High,
      sub: `${stats.riskDistribution.Medium} medium risk`,
      icon: AlertTriangle,
      iconBg: '#FFFBEB',
      iconColor: '#D97706',
      valueColor: '#D97706',
      accent: '#D97706',
    },
    {
      label: 'Multi-Subject Fail',
      value: stats.multiSubjectFailCount,
      sub: 'Failing 2+ subjects',
      icon: BookOpen,
      iconBg: '#FEF2F2',
      iconColor: '#DC2626',
      valueColor: '#DC2626',
      accent: '#DC2626',
    },
    {
      label: 'Avg Attendance',
      value: stats.avgAttendance + '%',
      sub: stats.avgAttendance < 75 ? 'Below threshold' : 'Acceptable',
      icon: Activity,
      iconBg: stats.avgAttendance < 75 ? '#FEF2F2' : '#F0FDF4',
      iconColor: stats.avgAttendance < 75 ? '#DC2626' : '#16A34A',
      valueColor: stats.avgAttendance < 75 ? '#DC2626' : '#16A34A',
      accent: stats.avgAttendance < 75 ? '#DC2626' : '#16A34A',
    },
  ];

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
      gap: '14px',
    }}>
      {cards.map((c, i) => (
        <div key={i} style={{
          background: '#fff',
          border: '1px solid #E2E8F0',
          borderRadius: '12px',
          padding: '16px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          borderTop: `3px solid ${c.accent}`,
          transition: 'box-shadow 0.2s, transform 0.2s',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)';
          (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLDivElement).style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
          (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
        }}
        >
          <div style={{
            width: '34px', height: '34px',
            background: c.iconBg,
            borderRadius: '8px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: '12px',
          }}>
            <c.icon size={16} color={c.iconColor} />
          </div>
          <p style={{
            fontSize: '24px',
            fontWeight: 800,
            color: c.valueColor,
            margin: '0 0 2px',
            letterSpacing: '-0.5px',
          }}>
            {c.value}
          </p>
          <p style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {c.label}
          </p>
          <p style={{ fontSize: '11px', color: '#94A3B8', margin: 0 }}>
            {c.sub}
          </p>
        </div>
      ))}
    </div>
  );
}
