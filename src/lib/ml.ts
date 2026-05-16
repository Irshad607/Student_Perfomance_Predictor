import {
  PredictionResult, SubjectResult, RiskReason, Intervention,
  RiskLevel, Result, Subject, TrendLabel, SkillScores, InterventionStatus
} from './types';

export const FEATURE_IMPORTANCE = [
  { name: 'Test Score', value: 0.38 },
  { name: 'Attendance', value: 0.30 },
  { name: 'Assignments', value: 0.18 },
  { name: 'Skill Scores', value: 0.08 },
  { name: 'Study Hours', value: 0.04 },
  { name: 'Syllabus Coverage', value: 0.02 },
];

function weightedScore(
  attendance: number,
  testScore: number,
  assignments: number,
  skillAvg: number,
  studyHours: number,
  syllabus: number
): number {
  return (
    testScore * 0.38 +
    attendance * 0.30 +
    assignments * 0.18 +
    skillAvg * 0.08 +
    Math.min(studyHours, 10) * 5 * 0.04 +
    syllabus * 0.02
  );
}

function getRiskLevel(score: number): RiskLevel {
  if (score < 38) return 'High';
  if (score < 52) return 'Medium';
  return 'Low';
}

function avgSkills(skills: SkillScores): number {
  const vals = Object.values(skills);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function buildReasons(
  attendance: number,
  testScore: number,
  assignments: number,
  skills: SkillScores,
  syllabus: number,
  failedSubjects: string[],
  trendLabel: TrendLabel
): RiskReason[] {
  const reasons: RiskReason[] = [];

  if (attendance < 75) {
    reasons.push({
      category: 'attendance',
      message: `Low attendance (${attendance}% — below 75% threshold)`,
      severity: attendance < 60 ? 'High' : 'Medium',
      value: attendance,
      threshold: 75,
    });
  }
  if (testScore < 50) {
    reasons.push({
      category: 'test_score',
      message: `Low average test score (${testScore}% — below 50%)`,
      severity: testScore < 35 ? 'High' : 'Medium',
      value: testScore,
      threshold: 50,
    });
  }
  if (assignments < 60) {
    reasons.push({
      category: 'assignments',
      message: `Incomplete assignments (${assignments}% completion — below 60%)`,
      severity: assignments < 40 ? 'High' : 'Medium',
      value: assignments,
      threshold: 60,
    });
  }
  if (skills.writing < 50 || skills.presentation < 50) {
    reasons.push({
      category: 'skills',
      message: `Weak skill scores: Writing (${skills.writing}%), Presentation (${skills.presentation}%)`,
      severity: 'Medium',
    });
  }
  if (syllabus < 70) {
    reasons.push({
      category: 'syllabus',
      message: `Low syllabus coverage (${syllabus}% — risk of topic gaps)`,
      severity: syllabus < 50 ? 'High' : 'Medium',
      value: syllabus,
      threshold: 70,
    });
  }
  if (failedSubjects.length >= 2) {
    reasons.push({
      category: 'multi_fail',
      message: `Failing in ${failedSubjects.length} subjects: ${failedSubjects.join(', ')}`,
      severity: 'High',
    });
  }
  if (trendLabel === 'Declining') {
    reasons.push({
      category: 'trend',
      message: 'Performance trend is declining over recent tests',
      severity: 'Medium',
    });
  }
  return reasons;
}

function buildInterventions(
  attendance: number,
  testScore: number,
  assignments: number,
  skills: SkillScores,
  syllabus: number,
  failedSubjects: string[],
  prediction: Result
): Intervention[] {
  const intv: Intervention[] = [];
  let id = 0;

  if (attendance < 75) {
    intv.push({
      id: `i${id++}`,
      action: `Attend all scheduled classes — current attendance ${attendance}% must reach ≥75%`,
      priority: attendance < 60 ? 'High' : 'Medium',
      status: 'Assigned',
      category: 'attendance',
    });
  }
  if (testScore < 50) {
    intv.push({
      id: `i${id++}`,
      action: 'Schedule weekly subject review sessions with subject teacher',
      priority: 'High',
      status: 'Assigned',
      category: 'academic',
    });
  }
  if (assignments < 60) {
    intv.push({
      id: `i${id++}`,
      action: 'Complete all pending assignments within 2 weeks — tracked by teacher',
      priority: assignments < 40 ? 'High' : 'Medium',
      status: 'Assigned',
      category: 'academic',
    });
  }
  if (failedSubjects.length > 0) {
    failedSubjects.slice(0, 3).forEach(sub => {
      intv.push({
        id: `i${id++}`,
        action: `Enroll in ${sub} remedial class — subject-specific intensive support`,
        subject: sub,
        priority: 'High',
        status: 'Assigned',
        category: 'remedial',
      });
    });
  }
  if (skills.writing < 50) {
    intv.push({
      id: `i${id++}`,
      action: 'Join writing workshop — practice 2 essays per week',
      priority: 'Medium',
      status: 'Assigned',
      category: 'skills',
    });
  }
  if (skills.presentation < 50) {
    intv.push({
      id: `i${id++}`,
      action: 'Join presentation skills session — participate in weekly group talks',
      priority: 'Medium',
      status: 'Assigned',
      category: 'skills',
    });
  }
  if (syllabus < 70) {
    intv.push({
      id: `i${id++}`,
      action: 'Cover syllabus gaps with self-study plan — review flagged weak topics',
      priority: 'Medium',
      status: 'Assigned',
      category: 'academic',
    });
  }
  if (prediction === 'FAIL' || intv.length > 2) {
    intv.push({
      id: `i${id++}`,
      action: 'Schedule bi-weekly 1:1 mentoring sessions with academic advisor',
      priority: 'High',
      status: 'Assigned',
      category: 'mentoring',
    });
  }
  if (intv.length === 0) {
    intv.push({
      id: `i${id++}`,
      action: 'Maintain current performance — consider peer mentoring opportunities',
      priority: 'Low',
      status: 'Assigned',
      category: 'mentoring',
    });
  }
  return intv;
}

export interface StudentInput {
  register_no: string;
  primary_subject?: Subject;
  avg_attendance: number;
  avg_test_score: number;
  avg_assignments: number;
  study_hours: number;
  skills?: Partial<SkillScores>;
  syllabus_coverage?: number;
  weak_topics?: string[];
  subjects?: Array<{
    subject: Subject;
    attendance: number;
    test_score: number;
    assignments: number;
    test_scores_raw?: number[];
    syllabus_coverage?: number;
  }>;
}

export function predictStudent(input: StudentInput): PredictionResult {
  const skills: SkillScores = {
    writing: input.skills?.writing ?? 65,
    presentation: input.skills?.presentation ?? 65,
    communication: input.skills?.communication ?? 65,
    problem_solving: input.skills?.problem_solving ?? 65,
    teamwork: input.skills?.teamwork ?? 65,
  };
  const syllabus = input.syllabus_coverage ?? 80;
  const skillAvg = avgSkills(skills);

  // Build subject results
  const subjectResults: SubjectResult[] = (input.subjects ?? [
    {
      subject: input.primary_subject ?? 'Math',
      attendance: input.avg_attendance,
      test_score: input.avg_test_score,
      assignments: input.avg_assignments,
      test_scores_raw: [],
      syllabus_coverage: syllabus,
    }
  ]).map(s => {
    const raw = s.test_scores_raw ?? [];
    const sc = weightedScore(s.attendance, s.test_score, s.assignments, skillAvg, input.study_hours, s.syllabus_coverage ?? syllabus);
    return {
      subject: s.subject,
      prediction: sc >= 50 ? 'PASS' : 'FAIL',
      risk_level: getRiskLevel(sc),
      test_score: s.test_score,
      attendance: s.attendance,
      assignments: s.assignments,
      syllabus_coverage: s.syllabus_coverage ?? syllabus,
      test_scores_raw: raw,
    } as SubjectResult;
  });

  const failedSubjects = subjectResults.filter(s => s.prediction === 'FAIL').map(s => s.subject);
  const multiSubjectFail = failedSubjects.length >= 2;

  // Overall composite
  const composite = weightedScore(
    input.avg_attendance,
    input.avg_test_score,
    input.avg_assignments,
    skillAvg,
    input.study_hours,
    syllabus
  );

  const prediction: Result = composite >= 50 ? 'PASS' : 'FAIL';
  const confidence = Math.min(Math.abs(composite - 50) / 45 + 0.55, 0.98);
  const risk_level = getRiskLevel(composite);

  // Trend
  const testScores = subjectResults.flatMap(s => s.test_scores_raw.length > 0 ? s.test_scores_raw : [s.test_score]);
  const testTrend = testScores.length >= 3
    ? testScores.slice(-4)
    : [
        input.avg_test_score + (Math.random() * 8 - 4),
        input.avg_test_score + (Math.random() * 8 - 4),
        input.avg_test_score + (Math.random() * 6 - 3),
        input.avg_test_score,
      ].map(v => Math.max(0, Math.min(100, v)));

  const attTrend = [
    input.avg_attendance + (Math.random() * 6 - 3),
    input.avg_attendance + (Math.random() * 6 - 3),
    input.avg_attendance + (Math.random() * 4 - 2),
    input.avg_attendance,
  ].map(v => Math.max(0, Math.min(100, v)));

  const lastDiff = testTrend[testTrend.length - 1] - testTrend[0];
  const trendLabel: TrendLabel = lastDiff > 5 ? 'Improving' : lastDiff < -5 ? 'Declining' : 'Stable';

  const reasons = buildReasons(
    input.avg_attendance, input.avg_test_score, input.avg_assignments,
    skills, syllabus, failedSubjects, trendLabel
  );
  const interventions = buildInterventions(
    input.avg_attendance, input.avg_test_score, input.avg_assignments,
    skills, syllabus, failedSubjects, prediction
  );

  return {
    register_no: input.register_no,
    primary_subject: input.primary_subject ?? subjectResults[0]?.subject ?? 'Math',
    prediction,
    confidence,
    risk_level,
    avg_attendance: input.avg_attendance,
    avg_test_score: input.avg_test_score,
    avg_assignments: input.avg_assignments,
    study_hours: input.study_hours,
    skills,
    subjects: subjectResults,
    reasons,
    interventions,
    test_trend: testTrend.map(v => Math.round(v * 10) / 10),
    attendance_trend: attTrend.map(v => Math.round(v * 10) / 10),
    trendLabel,
    failed_subjects: failedSubjects,
    multi_subject_fail: multiSubjectFail,
    syllabus_coverage: syllabus,
    weak_topics: input.weak_topics ?? [],
  };
}

export function batchPredict(inputs: StudentInput[]): PredictionResult[] {
  return inputs.map(predictStudent);
}
