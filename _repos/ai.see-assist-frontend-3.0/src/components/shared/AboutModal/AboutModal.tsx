import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import './AboutModal.css';
import { useTranslation } from 'react-i18next';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface VersionData {
  version: string;
  commitHash: string;
  buildDate: string;
  generatedAt: string;
  changelog: {
    summary: string;
    changes: {
      features: string[];
      fixes: string[];
      performance: string[];
    };
  };
}

const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const [versionData, setVersionData] = useState<VersionData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setIsLoading(true);
    fetch('/version.json')
      .then(res => {
        if (!res.ok) {
          throw new Error('not found');
        }
        return res.json() as Promise<VersionData>;
      })
      .then(data => {
        setVersionData(data);
      })
      .catch(() => {
        // Silent fail — works offline and in dev without a version file
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const changelog = versionData?.changelog;

  const hasChangeList =
    changelog &&
    (changelog.changes.features.length > 0 ||
      changelog.changes.fixes.length > 0 ||
      changelog.changes.performance.length > 0);

  return (
    <div
      className="about-modal-overlay"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      <div className="about-modal">
        <button
          type="button"
          className="about-modal-close"
          onClick={onClose}
          aria-label={t('about.close')}
        >
          <X size={24} />
        </button>
        <h2 id="about-modal-title" className="about-modal-title">
          {t('about.title')}
        </h2>
        <div className="about-modal-content">
          {isLoading ? (
            <>
              {[72, 48, 88].map((w, i) => (
                <div key={i} className="about-modal-row">
                  <span className="about-modal-skeleton about-modal-skeleton--label" />
                  <span
                    className="about-modal-skeleton about-modal-skeleton--value"
                    style={{ width: w }}
                  />
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="about-modal-row">
                <span className="about-modal-label">
                  {t('about.stackVersion')}
                </span>
                <span className="about-modal-value">
                  {versionData?.version ?? '—'}
                </span>
              </div>
              <div className="about-modal-row">
                <span className="about-modal-label">{t('about.commit')}</span>
                <span className="about-modal-value about-modal-mono">
                  {versionData?.commitHash ?? '—'}
                </span>
              </div>
              <div className="about-modal-row">
                <span className="about-modal-label">
                  {t('about.buildDate')}
                </span>
                <span className="about-modal-value">
                  {versionData?.buildDate ?? '—'}
                </span>
              </div>
            </>
          )}

          {changelog?.summary && (
            <div className="about-modal-changelog">
              <h3 className="about-modal-changelog-title">
                {t('about.whatsNew', { version: versionData?.version })}
              </h3>
              <p className="about-modal-changelog-summary">
                {changelog.summary}
              </p>

              {hasChangeList && (
                <div className="about-modal-changelog-lists">
                  {changelog.changes.features.length > 0 && (
                    <div className="about-modal-changelog-section">
                      <span className="about-modal-changelog-category about-modal-changelog-category--feat">
                        {t('about.changelogNew', 'New')}
                      </span>
                      <ul className="about-modal-changelog-list">
                        {changelog.changes.features.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {changelog.changes.fixes.length > 0 && (
                    <div className="about-modal-changelog-section">
                      <span className="about-modal-changelog-category about-modal-changelog-category--fix">
                        {t('about.changelogFixed', 'Fixed')}
                      </span>
                      <ul className="about-modal-changelog-list">
                        {changelog.changes.fixes.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {changelog.changes.performance.length > 0 && (
                    <div className="about-modal-changelog-section">
                      <span className="about-modal-changelog-category about-modal-changelog-category--perf">
                        {t('about.changelogPerformance', 'Performance')}
                      </span>
                      <ul className="about-modal-changelog-list">
                        {changelog.changes.performance.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <p className="about-modal-copyright">
            {t('about.copyright', {
              year: new Date().getFullYear(),
              defaultValue: '© {{year}} AI.SEE. All rights reserved.',
            })}
          </p>
        </div>
        <button
          type="button"
          className="about-modal-button-close"
          onClick={onClose}
        >
          {t('about.close')}
        </button>
      </div>
    </div>
  );
};

export default AboutModal;
