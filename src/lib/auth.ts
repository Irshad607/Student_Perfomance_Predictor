import { User } from './types';

const USERS_KEY = 'edualert_users_v2';
const SESSION_KEY = 'edualert_session_v2';
const SESSION_TIME_KEY = 'edualert_session_time';
const SESSION_TTL = 8 * 60 * 60 * 1000; // 8 hours

// Seed default users into localStorage if none exist
function seedDefaultUsers(): Record<string, { password: string; user: User }> {
  const defaults: Record<string, { password: string; user: User }> = {
    'teacher@school.com': {
      password: '1234',
      user: {
        id: 'usr_001',
        email: 'teacher@school.com',
        name: 'Dr. Priya Sharma',
        role: 'Teacher',
        department: 'Computer Science',
        avatar: 'PS',
        createdAt: Date.now(),
      }
    },
    'admin@school.com': {
      password: 'admin123',
      user: {
        id: 'usr_002',
        email: 'admin@school.com',
        name: 'Principal R. Kumar',
        role: 'Admin',
        department: 'Administration',
        avatar: 'RK',
        createdAt: Date.now(),
      }
    },
    'math@school.com': {
      password: '1234',
      user: {
        id: 'usr_003',
        email: 'math@school.com',
        name: 'Prof. Anita Verma',
        role: 'Teacher',
        department: 'Mathematics',
        avatar: 'AV',
        createdAt: Date.now(),
      }
    },
  };
  try {
    const existing = localStorage.getItem(USERS_KEY);
    if (!existing) {
      localStorage.setItem(USERS_KEY, JSON.stringify(defaults));
    }
    return JSON.parse(localStorage.getItem(USERS_KEY)!) as Record<string, { password: string; user: User }>;
  } catch {
    return defaults;
  }
}

function getUsers(): Record<string, { password: string; user: User }> {
  try {
    const stored = localStorage.getItem(USERS_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return seedDefaultUsers();
}

export function authenticate(email: string, password: string): User | null {
  const users = getUsers();
  const entry = users[email.toLowerCase().trim()];
  if (!entry) return null;
  if (entry.password !== password) return null;
  return entry.user;
}

export function registerUser(
  email: string,
  password: string,
  name: string,
  department: string
): { success: boolean; error?: string; user?: User } {
  if (!email || !password || !name || !department) {
    return { success: false, error: 'All fields are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: 'Invalid email address.' };
  }
  if (password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters.' };
  }
  const users = getUsers();
  const emailKey = email.toLowerCase().trim();
  if (users[emailKey]) {
    return { success: false, error: 'An account with this email already exists.' };
  }
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const user: User = {
    id: 'usr_' + Math.random().toString(36).substr(2, 8),
    email: emailKey,
    name: name.trim(),
    role: 'Teacher',
    department: department.trim(),
    avatar: initials,
    createdAt: Date.now(),
  };
  users[emailKey] = { password, user };
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {}
  return { success: true, user };
}

export function saveSession(user: User): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    sessionStorage.setItem(SESSION_TIME_KEY, Date.now().toString());
  } catch {}
}

export function getSession(): User | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const loginTime = parseInt(sessionStorage.getItem(SESSION_TIME_KEY) || '0');
    if (Date.now() - loginTime > SESSION_TTL) {
      clearSession();
      return null;
    }
    return JSON.parse(stored) as User;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_TIME_KEY);
  } catch {}
}

export function getDemoCredentials() {
  return [
    { email: 'teacher@school.com', password: '1234', name: 'Dr. Priya Sharma', role: 'Teacher' },
    { email: 'admin@school.com', password: 'admin123', name: 'Principal R. Kumar', role: 'Admin' },
    { email: 'math@school.com', password: '1234', name: 'Prof. Anita Verma', role: 'Teacher' },
  ];
}

// Initialize on import
seedDefaultUsers();
