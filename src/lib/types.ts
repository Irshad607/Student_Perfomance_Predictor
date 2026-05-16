// Core Enums
export type RiskLevel = 'Low' | 'Medium' | 'High';
export type Result = 'PASS' | 'FAIL';
export type Subject = 'Math' | 'Science' | 'English' | 'Computer Science';
export type TrendLabel = 'Improving' | 'Stable' | 'Declining';
export type InterventionStatus = 'Assigned' | 'In Progress' | 'Done';
export type InterventionPriority = 'High' | 'Medium' | 'Low';

// Auth - User is defined in auth.ts, re-exported here for convenience
export type { User } from './auth';

// Skill scores
export interface SkillScores {
  writing: number;
  presentation: number;
  communication: number;
  problem_solving: number;
  teamwork: number;
}

// Per-subject result
export interface SubjectResult {
  subject: Subject;
  prediction: Result;
  risk_level: RiskLevel;
  test_score: number;
  attendance: number;
  assignments: number;
  syllabus_coverage: number;
  test_scores_raw: number[];
}

// Risk reason for explainability
export interface RiskReason {
  category: 'attendance' | 'test_score' | 'assignments' | 'skills' | 'syllabus' | 'multi_fail' | 'trend';
  message: string;
  severity: RiskLevel;
  value?: number;
  threshold?: number;
}

// Intervention action
export interface Intervention {
  id: string;
  action: string;
  subject?: string;
  priority: InterventionPriority;
  status: InterventionStatus;
  category: 'attendance' | 'academic' | 'skills' | 'mentoring' | 'remedial';
}

// Main student prediction result
export interface PredictionResult {
  register_no: string;
  primary_subject: Subject;
  prediction: Result;
  confidence: number;
  risk_level: RiskLevel;
  avg_attendance: number;
  avg_test_score: number;
  avg_assignments: number;
  study_hours: number;
  skills: SkillScores;
  subjects: SubjectResult[];
  reasons: RiskReason[];
  interventions: Intervention[];
  test_trend: number[];
  attendance_trend: number[];
  trendLabel: TrendLabel;
  failed_subjects: string[];
  multi_subject_fail: boolean;
  syllabus_coverage: number;
  weak_topics: string[];
}

// Dashboard stats
export interface DashboardStats {
  totalStudents: number;
  passCount: number;
  failCount: number;
  riskDistribution: { High: number; Medium: number; Low: number };
  subjectPerformance: Record<string, { pass: number; fail: number; total: number; avgScore: number }>;
  avgAttendance: number;
  avgTestScore: number;
  avgAssignments: number;
  multiSubjectFailCount: number;
  featureImportance: { name: string; value: number }[];
}

// File upload tracking
export interface UploadedFile {
  type: 'attendance' | 'marks' | 'assignments' | 'skills' | 'syllabus';
  name: string;
  rows: number;
  columns: string[];
  status: 'ready' | 'processing' | 'done' | 'error';
  error?: string;
}

// Data quality report
export interface DataQualityReport {
  totalInputRows: number;
  processedRows: number;
  droppedRows: number;
  nullsFilled: number;
  duplicatesRemoved: number;
  outliersClamped: number;
  formatFixes: number;
  warnings: string[];
  steps: string[];
  modelAccuracy: number;
}

// Legacy compat
export interface Student {
  register_number: string;
  subject: Subject;
  attendance: number;
  assignments: number;
  test_score: number;
  study_hours: number;
}

