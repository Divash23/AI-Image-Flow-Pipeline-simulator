import { useMemo } from 'react';
import { PasswordPolicy } from '../services/authPolicyService';

export interface PasswordValidationResult {
  isValid: boolean;
  checks: {
    minLength: { met: boolean; message: string };
    uppercase: { met: boolean; message: string } | null;
    lowercase: { met: boolean; message: string } | null;
    digit: { met: boolean; message: string } | null;
    specialChar: { met: boolean; message: string } | null;
  };
}

export const usePasswordValidation = (
  password: string,
  policy: PasswordPolicy | undefined
): PasswordValidationResult => {
  return useMemo(() => {
    if (!policy) {
      return {
        isValid: true,
        checks: {
          minLength: { met: true, message: '' },
          uppercase: null,
          lowercase: null,
          digit: null,
          specialChar: null,
        },
      };
    }

    const checks = {
      minLength: {
        met: password.length >= policy.minLength,
        message: `At least ${policy.minLength} characters`,
      },
      uppercase: policy.requireUppercase
        ? {
            met: /[A-Z]/.test(password),
            message: 'At least one uppercase letter',
          }
        : null,
      lowercase: policy.requireLowercase
        ? {
            met: /[a-z]/.test(password),
            message: 'At least one lowercase letter',
          }
        : null,
      digit: policy.requireDigit
        ? {
            met: /\d/.test(password),
            message: 'At least one digit',
          }
        : null,
      specialChar: policy.requireSpecialChar
        ? {
            met: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
            message: 'At least one special character',
          }
        : null,
    };

    const isValid = Object.values(checks).every(
      check => check === null || check.met
    );

    return { isValid, checks };
  }, [password, policy]);
};
