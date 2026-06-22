import React from 'react';
import { useTranslation } from 'react-i18next';
import { Edit2, Trash2, Shield, User } from 'lucide-react';
import { AuthUser } from '../../../../../types/auth';
import './UserListSection.css';

interface UserListSectionProps {
  users: AuthUser[] | undefined;
  onEdit: (user: AuthUser) => void;
  onDelete: (userId: number) => Promise<void>;
  deleteConfirm: number | null;
  setDeleteConfirm: (id: number | null) => void;
  isDeleting: boolean;
}

export const UserListSection: React.FC<UserListSectionProps> = ({
  users,
  onEdit,
  onDelete,
  deleteConfirm,
  setDeleteConfirm,
  isDeleting,
}) => {
  const { t } = useTranslation();

  const handleDelete = async (userId: number) => {
    await onDelete(userId);
    setDeleteConfirm(null);
  };

  return (
    <div className="users-list">
      {users?.map(user => (
        <div key={user.id} className="user-item">
          <div className="user-info">
            <div className="user-icon">
              {user.role === 'admin' ? (
                <Shield size={20} />
              ) : (
                <User size={20} />
              )}
            </div>
            <div className="user-details">
              <span className="user-name">{user.username}</span>
              <span className="user-role">
                {user.role === 'admin'
                  ? t('auth.users.roleAdmin', 'Admin')
                  : t('auth.users.roleUser', 'User')}
                {user.isSystemUser &&
                  ` (${t('auth.users.systemUser', 'System')})`}
              </span>
            </div>
          </div>

          <div className="user-actions">
            <button
              className="edit-button"
              onClick={() => onEdit(user)}
              title={t('common.buttons.edit', 'Edit')}
            >
              <Edit2 size={16} />
            </button>

            {!user.isSystemUser &&
              (deleteConfirm === user.id ? (
                <div className="delete-confirm">
                  <button
                    className="confirm-delete"
                    onClick={() => handleDelete(user.id)}
                    disabled={isDeleting}
                  >
                    {t('common.buttons.confirmDelete', 'Confirm')}
                  </button>
                  <button
                    className="cancel-delete"
                    onClick={() => setDeleteConfirm(null)}
                  >
                    {t('common.buttons.cancel', 'Cancel')}
                  </button>
                </div>
              ) : (
                <button
                  className="delete-button"
                  onClick={() => setDeleteConfirm(user.id)}
                  title={t('common.buttons.delete', 'Delete')}
                >
                  <Trash2 size={16} />
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
};
