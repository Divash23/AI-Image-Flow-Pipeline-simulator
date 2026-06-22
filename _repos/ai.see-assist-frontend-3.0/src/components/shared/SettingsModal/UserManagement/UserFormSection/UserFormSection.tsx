import React from 'react';
import { useTranslation } from 'react-i18next';
import { PasswordRequirements } from '../../../../shared/PasswordRequirements';
import { AuthUser, UserRole } from '../../../../../types/auth';
import './UserFormSection.css';

export interface UserFormData {
  username: string;
  password: string;
  role: UserRole;
}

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

interface UserFormSectionProps {
  showForm: boolean;
  editingUser: AuthUser | null;
  formData: UserFormData;
  setFormData: React.Dispatch<React.SetStateAction<UserFormData>>;
  passwordValidation: PasswordValidationResult;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onCancel: () => void;
  isSubmitting: boolean;
}

export const UserFormSection: React.FC<UserFormSectionProps> = ({
  showForm,
  editingUser,
  formData,
  setFormData,
  passwordValidation,
  onSubmit,
  onCancel,
  isSubmitting,
}) => {
  const { t } = useTranslation();

  if (!showForm) {
    return null;
  }

  return (
    <form onSubmit={onSubmit} className="user-form">
      <h3>
        {editingUser
          ? t('auth.users.editUser', 'Edit User')
          : t('auth.users.newUser', 'New User')}
      </h3>

      <div className="form-row">
        <label>{t('auth.users.username', 'Username')}</label>
        <input
          type="text"
          value={formData.username}
          onChange={e => setFormData({ ...formData, username: e.target.value })}
          required
          disabled={editingUser?.isSystemUser}
        />
      </div>

      <div className="form-row">
        <label>{t('auth.users.password', 'Password')}</label>
        <input
          type="password"
          value={formData.password}
          onChange={e => setFormData({ ...formData, password: e.target.value })}
          required={!editingUser}
          placeholder={
            editingUser
              ? t(
                  'auth.users.passwordPlaceholder',
                  'Leave empty to keep current'
                )
              : ''
          }
        />
        {formData.password && (
          <PasswordRequirements validation={passwordValidation} />
        )}
      </div>

      <div className="form-row">
        <label>{t('auth.users.role', 'Role')}</label>
        <select
          value={formData.role}
          onChange={e =>
            setFormData({ ...formData, role: e.target.value as UserRole })
          }
          disabled={editingUser?.isSystemUser}
        >
          <option value="user">{t('auth.users.roleUser', 'User')}</option>
          <option value="admin">{t('auth.users.roleAdmin', 'Admin')}</option>
        </select>
      </div>

      <div className="form-actions">
        <button type="button" className="cancel-button" onClick={onCancel}>
          {t('common.buttons.cancel', 'Cancel')}
        </button>
        <button
          type="submit"
          className="submit-button"
          disabled={
            isSubmitting ||
            (formData.password !== '' && !passwordValidation.isValid)
          }
        >
          {editingUser
            ? t('common.buttons.save', 'Save')
            : t('common.buttons.create', 'Create')}
        </button>
      </div>
    </form>
  );
};
