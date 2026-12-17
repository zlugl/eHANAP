import { useMemo } from 'react';
import { EmployerProfile } from '../types';
import {
  EmployerVerificationState,
  evaluateEmployerVerification,
} from '../utils/verificationExpiry';

/**
 * Reusable hook exposing dynamic 1-year smart-renewal verification status,
 * countdown days, government exemption, and soft-pause flags for an employer.
 */
export function useEmployerVerification(
  employer?: Partial<EmployerProfile> | null
): EmployerVerificationState {
  return useMemo(() => evaluateEmployerVerification(employer), [employer]);
}
