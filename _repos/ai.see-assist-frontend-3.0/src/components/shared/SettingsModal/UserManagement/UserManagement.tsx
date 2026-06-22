import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, Plus, Shield, User } from 'lucide-react';
import { toast } from 'react-toastify';
import { usePasswordValidation } from '../../../../hooks/usePasswordValidation';
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
} from '../../../../queries/users.query';
import {
  useAuthSettings,
  useUpdateAuthSettings,
} from '../../../../queries/authSettings.query';
import {
  usePasswordPolicy,
  useUpdatePasswordPolicy,
} from '../../../../queries/authPolicy.query';
import { AuthUser } from '../../../../types/auth';
import { SettingsMenuItem } from '../types';
import { useAuthStore } from '../../../../store/authStore';
import { SessionTimeoutSettings } from './SessionTimeoutSettings/SessionTimeoutSettings';
import { PasswordPolicySettings } from './PasswordPolicySettings/PasswordPolicySettings';
import { UserListSection } from './UserListSection/UserListSection';
import {
  UserFormSection,
  UserFormData,
} from './UserFormSection/UserFormSection';
import './UserManagement.css';

const UserManagement: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAuthStore();
  const { data: users, isLoading, error } = useUsers();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();
  const { data: authSettings } = useAuthSettings();
  const updateAuthSettings = useUpdateAuthSettings();
  const { data: passwordPolicy } = usePasswordPolicy();
  const updatePasswordPolicy = useUpdatePasswordPolicy();

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [formData, setFormData] = useState<UserFormData>({
    username: '',
    password: '',
    role: 'user',
  });
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const passwordValidation = usePasswordValidation(
    formData.password,
    passwordPolicy
  );

  const resetForm = () => {
    setFormData({ username: '', password: '', role: 'user' });
    setEditingUser(null);
    setShowForm(false);
  };

  const handleEdit = (user: AuthUser) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      password: '',
      role: user.role,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingUser) {
        await updateUser.mutateAsync({
          id: editingUser.id,
          data: {
            username:
              formData.username !== editingUser.username
                ? formData.username
                : undefined,
            password: formData.password || undefined,
            role:
              formData.role !== editingUser.role ? formData.role : undefined,
          },
        });
      } else {
        await createUser.mutateAsync(formData);
      }
      resetForm();
    } catch (error: unknown) {
      // Display backend validation errors (fallback if client validation missed something)
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error(t('auth.users.saveError', 'Failed to save user'));
      }
    }
  };

  if (isLoading) {
    return (
      <div className="user-management-loading">
        {t('common.loading', 'Loading...')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="user-management-error">
        {t('auth.users.loadError', 'Failed to load users')}
      </div>
    );
  }

  return (
    <div className="user-management">
      {currentUser && (
        <div className="current-user-card">
          <div className="current-user-avatar">
            <User size={24} />
          </div>
          <div className="current-user-info">
            <div className="current-user-name">{currentUser.username}</div>
            <div className="current-user-role-badge">
              {currentUser.role === 'admin' && <Shield size={12} />}
              <span>
                {currentUser.role === 'admin'
                  ? t('auth.users.roleAdmin', 'Admin')
                  : t('auth.users.roleUser', 'User')}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="user-management-header">
        <h2>{t('auth.users.title', 'User Management')}</h2>
        <button
          className="add-user-button"
          onClick={() => setShowForm(true)}
          disabled={showForm}
        >
          <Plus size={16} />
          {t('auth.users.addUser', 'Add User')}
        </button>
      </div>

      <UserFormSection
        showForm={showForm}
        editingUser={editingUser}
        formData={formData}
        setFormData={setFormData}
        passwordValidation={passwordValidation}
        onSubmit={handleSubmit}
        onCancel={resetForm}
        isSubmitting={createUser.isPending || updateUser.isPending}
      />

      <UserListSection
        users={users}
        onEdit={handleEdit}
        onDelete={async userId => {
          await deleteUser.mutateAsync(userId);
        }}
        deleteConfirm={deleteConfirm}
        setDeleteConfirm={setDeleteConfirm}
        isDeleting={deleteUser.isPending}
      />

      <SessionTimeoutSettings
        authSettings={authSettings}
        onUpdateTimeout={minutes =>
          updateAuthSettings.mutate({ sessionTimeoutMinutes: minutes })
        }
        isPending={updateAuthSettings.isPending}
      />

      <PasswordPolicySettings
        passwordPolicy={passwordPolicy}
        onUpdatePolicy={policy => updatePasswordPolicy.mutate(policy)}
        isPending={updatePasswordPolicy.isPending}
      />
    </div>
  );
};

export const userManagementMenuItem: SettingsMenuItem = {
  id: 'users',
  title: 'Users',
  icon: Users,
  description: 'Manage user accounts and permissions',
  content: { sections: [] },
};

export default UserManagement;
