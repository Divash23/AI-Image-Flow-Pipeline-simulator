import React, { useState, useCallback, useEffect, useRef } from 'react';
import HMILayout from '../components/HMILayout/HMILayout';
import './Home.css';
import '../queries/images.query';
import { useUploadImage } from '../queries/uploadImage.query';
import { toast } from 'react-toastify';
import { useSequenceSelectorStore } from '../store/sequenceSelectorStore';
import { useTranslation } from 'react-i18next';

const Home: React.FC = () => {
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const { mutate: uploadImage, isPending } = useUploadImage();
  const { isSequenceSelectorOpen } = useSequenceSelectorStore();
  const { t } = useTranslation();

  const handleDragEnter = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isSequenceSelectorOpen) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      dragCounter.current++;
      if (dragCounter.current === 1) {
        setIsDragging(true);
      }
    },
    [isSequenceSelectorOpen]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      dragCounter.current = 0;

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const files = Array.from(e.dataTransfer.files);
        const imageFiles = files.filter(file => file.type.startsWith('image/'));

        if (imageFiles.length === 0) {
          toast.error(t('home.upload.imagesOnly'));
          return;
        }

        imageFiles.forEach(file => {
          uploadImage(file, {
            onSuccess: () => {
              toast.success(t('home.upload.success', { name: file.name }));
            },
            onError: error => {
              toast.error(
                t('home.upload.error', {
                  name: file.name,
                  error:
                    error instanceof Error
                      ? error.message
                      : t('home.upload.unknownError'),
                })
              );
            },
          });
        });
      }
    },
    [uploadImage, t]
  );

  useEffect(() => {
    return () => {
      setIsDragging(false);
      dragCounter.current = 0;
    };
  }, []);

  return (
    <div
      className={`home-hmi-wrapper ${isDragging ? 'dragging' : ''} ${isPending ? 'uploading' : ''}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && !isSequenceSelectorOpen && (
        <div className="drag-overlay">
          <div className="drag-message">
            <span>{t('home.upload.dropImages')}</span>
          </div>
        </div>
      )}
      <HMILayout />
    </div>
  );
};

export default Home;
