import React from 'react';
import {
  LayoutDashboard, Users, AlertTriangle, BarChart3,
  Upload, LogOut, GraduationCap, UserSearch,
  BrainCircuit, MessageSquare, ChevronRight
} from 'lucide-react';
import { User } from '../../lib/auth';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  user?: User;
  alertCount?: number;
}

const NAV_ITEMS = [
  { id: 'home',      label: 'Dashboard',       icon: LayoutDashboard },
  { id: 'registry',  label: 'Student Registry', icon: Users },
  { id: 'alerts',    label: 'Risk Alerts',       icon: AlertTriangle,  badge: true },
  { id: 'student',   label: 'Student Detail',    icon: UserSearch,     hidden: true },
  { id: 'analytics', label: 'Analytics',         icon: BarChart3 },
  { id: 'predict',   label: 'Single Predict',    icon: BrainCircuit },
  { id: 'upload',    label: 'Upload Dataset',    icon: Upload },
  { id: 'chatbot',   label: 'AI Assistant',      icon: MessageSquare },
];

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, onLogout, user, alertCount = 0 }) => {
  const visible = NAV_ITEMS.filter(n => !n.hidden || n.id === activeTab);

  return (
    <div style={{
      width: '230px',
      height: '100vh',
      background: '#0F172A',
      borderRight: '1px solid rgba(255,255,255,0.06)',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      left: 0,
      top: 0,
      zIndex: 50,
      fontFamily: "'Plus Jakarta Sans', sans-serif",
    }}>
      {/* Brand */}
      <div style={{
        padding: '20px 18px 16px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '34px', height: '34px',
            background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
            borderRadius: '10px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(37,99,235,0.35)',
            flexShrink: 0,
          }}>
            <GraduationCap size={18} color="#fff" />
          </div>
          <div>
            <p style={{ color: '#F1F5F9', fontWeight: 800, fontSize: '16px', margin: 0, letterSpacing: '-0.2px' }}>
              EduAlert
            </p>
            <p style={{ color: '#475569', fontSize: '10px', margin: 0, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Intelligence Platform
            </p>
          </div>
        </div>
      </div>

      {/* Nav label */}
      <div style={{ padding: '16px 18px 6px' }}>
        <p style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
          Navigation
        </p>
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: '4px 10px', overflowY: 'auto' }}>
        {visible.map(item => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 10px',
                borderRadius: '8px',
                border: 'none',
                background: isActive ? 'rgba(37,99,235,0.15)' : 'transparent',
                cursor: 'pointer',
                textAlign: 'left',
                marginBottom: '2px',
                position: 'relative',
                transition: 'background 0.15s',
                fontFamily: 'inherit',
              }}
              onMouseEnter={(e) => {
                if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)';
              }}
              onMouseLeave={(e) => {
                if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              }}
            >
              {isActive && (
                <div style={{
                  position: 'absolute', left: 0, top: '20%', bottom: '20%',
                  width: '3px', borderRadius: '0 3px 3px 0',
                  background: '#2563EB',
                }} />
              )}
              <item.icon
                size={15}
                color={isActive ? '#60A5FA' : '#64748B'}
                style={{ flexShrink: 0 }}
              />
              <span style={{
                fontSize: '13px',
                fontWeight: 600,
                color: isActive ? '#E2E8F0' : '#94A3B8',
                flex: 1,
              }}>
                {item.label}
              </span>
              {(item as any).badge && alertCount > 0 && (
                <span style={{
                  fontSize: '10px', fontWeight: 800,
                  background: '#DC2626',
                  color: '#fff',
                  padding: '1px 6px',
                  borderRadius: '99px',
                  minWidth: '18px',
                  textAlign: 'center',
                }}>
                  {alertCount > 99 ? '99+' : alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User panel */}
      <div style={{
        padding: '12px 10px',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px',
          background: 'rgba(255,255,255,0.04)',
          borderRadius: '10px',
          marginBottom: '8px',
          border: '1px solid rgba(255,255,255,0.06)',
        }}>
          <div style={{
            width: '32px', height: '32px',
            borderRadius: '8px',
            background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '11px', fontWeight: 800, color: '#fff',
            flexShrink: 0,
          }}>
            {user?.avatar ?? 'FA'}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ fontSize: '12px', fontWeight: 700, color: '#E2E8F0', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name ?? 'Faculty'}
            </p>
            <p style={{ fontSize: '11px', color: '#64748B', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.department ?? 'Teacher'}
            </p>
          </div>
        </div>
        <button
          onClick={onLogout}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 10px',
            borderRadius: '8px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: 700,
            color: '#64748B',
            transition: 'all 0.15s',
            fontFamily: 'inherit',
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(220,38,38,0.1)';
            (e.currentTarget as HTMLButtonElement).style.color = '#F87171';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
            (e.currentTarget as HTMLButtonElement).style.color = '#64748B';
          }}
        >
          <LogOut size={13} />
          Sign Out
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
