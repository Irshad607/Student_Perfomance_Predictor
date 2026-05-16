import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail, Lock, Eye, EyeOff, AlertCircle,
  UserPlus, LogIn, GraduationCap, Building2, ShieldCheck, User
} from 'lucide-react';
import { authenticate, registerUser, saveSession, User as AuthUser } from '../../lib/auth';

interface FieldProps {
  label: string;
  id: string;
  type?: string;
  value: string;
  onChange: (val: string) => void;
  onClearError: (id: string) => void;
  onSubmit: () => void;
  error?: string;
  placeholder?: string;
  hasIcon?: boolean;
  hasRight?: boolean;
  children?: React.ReactNode;
}

const FormField: React.FC<FieldProps> = ({
  label, id, type = 'text', value, onChange,
  onClearError, onSubmit, error, placeholder,
  hasIcon, hasRight, children,
}) => (
  <div className="space-y-1.5">
    <label htmlFor={id} style={{ color: '#374151', fontSize: '13px', fontWeight: 600 }} className="block">
      {label}
    </label>
    <div className="relative">
      {children}
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={type === 'password' ? 'current-password' : type === 'email' ? 'email' : 'off'}
        onChange={(e) => { onChange(e.target.value); onClearError(id); }}
        onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); }}
        style={{
          width: '100%',
          background: error ? '#FFF5F5' : '#F9FAFB',
          border: `1.5px solid ${error ? '#FCA5A5' : '#E5E7EB'}`,
          borderRadius: '10px',
          padding: `10px ${hasRight ? '40px' : '14px'} 10px ${hasIcon ? '40px' : '14px'}`,
          fontSize: '14px',
          color: '#111827',
          outline: 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
        }}
        onFocus={(e) => {
          e.target.style.borderColor = error ? '#F87171' : '#2563EB';
          e.target.style.boxShadow = error ? '0 0 0 3px #FEE2E2' : '0 0 0 3px #DBEAFE';
          e.target.style.background = '#fff';
        }}
        onBlur={(e) => {
          e.target.style.borderColor = error ? '#FCA5A5' : '#E5E7EB';
          e.target.style.boxShadow = 'none';
          e.target.style.background = error ? '#FFF5F5' : '#F9FAFB';
        }}
      />
    </div>
    {error && (
      <p style={{ color: '#DC2626', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <AlertCircle size={12} /> {error}
      </p>
    )}
  </div>
);

type Mode = 'login' | 'register';
interface LoginPageProps { onLogin: (user: AuthUser) => void; }

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [mode, setMode]                       = useState<Mode>('login');
  const [email, setEmail]                     = useState('');
  const [password, setPassword]               = useState('');
  const [name, setName]                       = useState('');
  const [department, setDepartment]           = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw]                   = useState(false);
  const [error, setError]                     = useState('');
  const [success, setSuccess]                 = useState('');
  const [loading, setLoading]                 = useState(false);
  const [fieldErrors, setFieldErrors]         = useState<Record<string, string>>({});

  const clearFieldError = useCallback((id: string) => {
    setFieldErrors(prev => {
      if (!prev[id]) return prev;
      const next = { ...prev }; delete next[id]; return next;
    });
    setError('');
  }, []);

  const clearForm = () => {
    setEmail(''); setPassword(''); setName(''); setDepartment('');
    setConfirmPassword(''); setError(''); setSuccess(''); setFieldErrors({});
  };

  const switchMode = (m: Mode) => { setMode(m); clearForm(); };

  const validateLogin = (): boolean => {
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Enter a valid email';
    if (!password) errs.password = 'Password is required';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateRegister = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Full name is required';
    if (!department.trim()) errs.department = 'Department is required';
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Enter a valid email';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'Minimum 6 characters';
    if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleLogin = async () => {
    if (!validateLogin()) return;
    setLoading(true); setError('');
    await new Promise(r => setTimeout(r, 700));
    const user = authenticate(email, password);
    setLoading(false);
    if (!user) { setError('Incorrect email or password. Please try again.'); return; }
    saveSession(user);
    onLogin(user);
  };

  const handleRegister = async () => {
    if (!validateRegister()) return;
    setLoading(true); setError(''); setSuccess('');
    await new Promise(r => setTimeout(r, 800));
    const result = registerUser(email, password, name, department);
    setLoading(false);
    if (!result.success) { setError(result.error ?? 'Registration failed.'); return; }
    setSuccess('Account created! Signing you in…');
    await new Promise(r => setTimeout(r, 700));
    saveSession(result.user!);
    onLogin(result.user!);
  };

  const handleSubmit = mode === 'login' ? handleLogin : handleRegister;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #EFF6FF 0%, #F8FAFC 50%, #F0F9FF 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
    }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '52px', height: '52px',
            background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
            borderRadius: '14px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 12px',
            boxShadow: '0 8px 24px rgba(37,99,235,0.25)',
          }}>
            <GraduationCap size={26} color="#fff" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.3px' }}>
            EduAlert
          </h1>
          <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0', fontWeight: 500 }}>
            Academic Intelligence Platform
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: '#fff',
          borderRadius: '16px',
          border: '1px solid #E2E8F0',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)',
          overflow: 'hidden',
        }}>

          {/* Tabs */}
          <div style={{
            display: 'flex',
            borderBottom: '1px solid #F1F5F9',
          }}>
            {(['login', 'register'] as Mode[]).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                style={{
                  flex: 1,
                  padding: '14px 16px',
                  fontSize: '13px',
                  fontWeight: 700,
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  color: mode === m ? '#2563EB' : '#94A3B8',
                  borderBottom: mode === m ? '2px solid #2563EB' : '2px solid transparent',
                  transition: 'all 0.15s',
                  marginBottom: '-1px',
                }}
              >
                {m === 'login' ? <LogIn size={14} /> : <UserPlus size={14} />}
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {/* Form body */}
          <div style={{ padding: '28px' }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                {/* Error / success banners */}
                {error && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '12px 14px',
                    background: '#FEF2F2', border: '1px solid #FECACA',
                    borderRadius: '10px', marginBottom: '20px',
                  }}>
                    <AlertCircle size={15} color="#DC2626" style={{ flexShrink: 0 }} />
                    <p style={{ fontSize: '13px', color: '#DC2626', margin: 0 }}>{error}</p>
                  </div>
                )}
                {success && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '12px 14px',
                    background: '#F0FDF4', border: '1px solid #BBF7D0',
                    borderRadius: '10px', marginBottom: '20px',
                  }}>
                    <ShieldCheck size={15} color="#16A34A" style={{ flexShrink: 0 }} />
                    <p style={{ fontSize: '13px', color: '#16A34A', margin: 0 }}>{success}</p>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {mode === 'register' && (
                    <>
                      <FormField
                        label="Full Name" id="name" value={name}
                        onChange={setName} onClearError={clearFieldError}
                        onSubmit={handleSubmit} error={fieldErrors.name}
                        placeholder="Dr. Priya Sharma" hasIcon
                      >
                        <User size={15} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                      </FormField>
                      <FormField
                        label="Department" id="department" value={department}
                        onChange={setDepartment} onClearError={clearFieldError}
                        onSubmit={handleSubmit} error={fieldErrors.department}
                        placeholder="Computer Science" hasIcon
                      >
                        <Building2 size={15} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                      </FormField>
                    </>
                  )}

                  <FormField
                    label="Email Address" id="email" type="email" value={email}
                    onChange={setEmail} onClearError={clearFieldError}
                    onSubmit={handleSubmit} error={fieldErrors.email}
                    placeholder="you@school.edu" hasIcon
                  >
                    <Mail size={15} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                  </FormField>

                  <FormField
                    label="Password" id="password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={setPassword} onClearError={clearFieldError}
                    onSubmit={handleSubmit} error={fieldErrors.password}
                    placeholder={mode === 'login' ? 'Your password' : 'Min. 6 characters'}
                    hasIcon hasRight
                  >
                    <Lock size={15} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                    <button
                      type="button"
                      onClick={() => setShowPw(p => !p)}
                      style={{ position: 'absolute', right: '13px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 0, display: 'flex' }}
                    >
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </FormField>

                  {mode === 'register' && (
                    <FormField
                      label="Confirm Password" id="confirmPassword" type="password"
                      value={confirmPassword} onChange={setConfirmPassword}
                      onClearError={clearFieldError} onSubmit={handleSubmit}
                      error={fieldErrors.confirmPassword}
                      placeholder="Repeat password" hasIcon
                    >
                      <Lock size={15} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                    </FormField>
                  )}

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading}
                    style={{
                      width: '100%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      padding: '12px',
                      background: loading ? '#93C5FD' : 'linear-gradient(135deg, #2563EB, #1D4ED8)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '10px',
                      fontSize: '14px',
                      fontWeight: 700,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      boxShadow: loading ? 'none' : '0 4px 12px rgba(37,99,235,0.3)',
                      marginTop: '4px',
                      transition: 'all 0.15s',
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => { if (!loading) (e.target as HTMLButtonElement).style.boxShadow = '0 6px 16px rgba(37,99,235,0.4)'; }}
                    onMouseLeave={(e) => { if (!loading) (e.target as HTMLButtonElement).style.boxShadow = '0 4px 12px rgba(37,99,235,0.3)'; }}
                  >
                    {loading ? (
                      <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    ) : mode === 'login' ? (
                      <LogIn size={15} />
                    ) : (
                      <UserPlus size={15} />
                    )}
                    {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Footer */}
        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '12px', color: '#94A3B8' }}>
          For authorized faculty and administrators only
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
