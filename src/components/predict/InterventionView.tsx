// Legacy component kept for compatibility - delegates to StudentDetail
import React from 'react';
import { PredictionResult } from '../../lib/types';
import StudentDetail from '../students/StudentDetail';

interface Props { student: PredictionResult; onBack?: () => void; }

const InterventionView: React.FC<Props> = ({ student, onBack }) => {
  return <StudentDetail student={student} onBack={onBack ?? (() => {})} />;
};

export default InterventionView;
