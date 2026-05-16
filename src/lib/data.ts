import { Subject } from './types';
import { StudentInput } from './ml';

const SUBJECTS: Subject[] = ['Math', 'Science', 'English', 'Computer Science'];

export function generateSyntheticData(count: number = 300): StudentInput[] {
  const students: StudentInput[] = [];

  for (let i = 0; i < count; i++) {
    const regNo = `EDU2026${String(i + 1).padStart(4, '0')}`;
    const numSubjects = Math.random() < 0.5 ? 2 : Math.random() < 0.7 ? 3 : 1;
    const shuffled = [...SUBJECTS].sort(() => Math.random() - 0.5).slice(0, numSubjects);

    const rand = Math.random();
    let baseAtt: number, baseTest: number, baseAssign: number, studyH: number;
    let skillBase: number;

    if (rand < 0.38) {
      // High performers
      baseAtt = 82 + Math.floor(Math.random() * 18);
      baseTest = 72 + Math.floor(Math.random() * 28);
      baseAssign = 80 + Math.floor(Math.random() * 20);
      studyH = 10 + Math.floor(Math.random() * 10);
      skillBase = 70 + Math.floor(Math.random() * 25);
    } else if (rand < 0.65) {
      // At risk
      baseAtt = 62 + Math.floor(Math.random() * 22);
      baseTest = 42 + Math.floor(Math.random() * 25);
      baseAssign = 52 + Math.floor(Math.random() * 28);
      studyH = 4 + Math.floor(Math.random() * 8);
      skillBase = 50 + Math.floor(Math.random() * 25);
    } else {
      // Struggling
      baseAtt = 35 + Math.floor(Math.random() * 32);
      baseTest = 20 + Math.floor(Math.random() * 30);
      baseAssign = 22 + Math.floor(Math.random() * 38);
      studyH = 1 + Math.floor(Math.random() * 5);
      skillBase = 30 + Math.floor(Math.random() * 30);
    }

    const subjects = shuffled.map(sub => ({
      subject: sub,
      attendance: Math.max(0, Math.min(100, baseAtt + Math.floor(Math.random() * 12 - 6))),
      test_score: Math.max(0, Math.min(100, baseTest + Math.floor(Math.random() * 14 - 7))),
      assignments: Math.max(0, Math.min(100, baseAssign + Math.floor(Math.random() * 12 - 6))),
      test_scores_raw: [
        Math.max(0, Math.min(100, baseTest - 8 + Math.floor(Math.random() * 10))),
        Math.max(0, Math.min(100, baseTest - 4 + Math.floor(Math.random() * 10))),
        Math.max(0, Math.min(100, baseTest + Math.floor(Math.random() * 10))),
        Math.max(0, Math.min(100, baseTest + 2 + Math.floor(Math.random() * 8))),
      ],
      syllabus_coverage: Math.max(30, Math.min(100, 50 + baseTest * 0.4 + Math.floor(Math.random() * 20))),
    }));

    const avgTest = Math.round(subjects.reduce((a, s) => a + s.test_score, 0) / subjects.length);

    const weakTopics: string[] = [];
    if (avgTest < 50) {
      const topics = ['Algebra', 'Trigonometry', 'Organic Chemistry', 'Grammar', 'Algorithms'];
      weakTopics.push(...topics.slice(0, 1 + Math.floor(Math.random() * 2)));
    }

    students.push({
      register_no: regNo,
      primary_subject: shuffled[0],
      avg_attendance: baseAtt,
      avg_test_score: avgTest,
      avg_assignments: baseAssign,
      study_hours: studyH,
      skills: {
        writing: Math.max(0, Math.min(100, skillBase + Math.floor(Math.random() * 20 - 10))),
        presentation: Math.max(0, Math.min(100, skillBase + Math.floor(Math.random() * 20 - 10))),
        communication: Math.max(0, Math.min(100, skillBase + Math.floor(Math.random() * 20 - 10))),
        problem_solving: Math.max(0, Math.min(100, skillBase + Math.floor(Math.random() * 20 - 10))),
        teamwork: Math.max(0, Math.min(100, skillBase + Math.floor(Math.random() * 20 - 10))),
      },
      syllabus_coverage: Math.max(30, Math.min(100, 50 + avgTest * 0.35 + Math.floor(Math.random() * 20))),
      weak_topics: weakTopics,
      subjects,
    });
  }

  return students;
}
