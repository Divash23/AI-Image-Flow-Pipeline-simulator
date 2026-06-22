import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  useActiveParameters,
  useSubmitParameters,
} from '../../../queries/componentParameters.query';
import {
  ParameterDefinition,
  ParameterValues,
} from '../../../types/componentParameters.interface';
import './ComponentParametersBar.css';

const STORAGE_KEY = 'component-parameter-values';

const loadFromStorage = (): ParameterValues => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

const saveToStorage = (values: ParameterValues) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
  } catch {
    // ignore storage errors
  }
};

export const ComponentParametersBar: React.FC = () => {
  const { t } = useTranslation();
  const [formValues, setFormValues] =
    useState<ParameterValues>(loadFromStorage);
  const [hasChanges, setHasChanges] = useState(false);
  const hasRestoredRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const { data, isLoading } = useActiveParameters();

  const { mutate: submitParameters, isPending: isSubmitting } =
    useSubmitParameters({
      onSuccess: () => {
        toast.success(
          t('settings.componentParameters.submitSuccess', 'Parameters applied')
        );
        saveToStorage(formValues);
        setHasChanges(false);
      },
      onError: (error: Error) => {
        const axiosError = error as import('axios').AxiosError<{
          errors?: string[];
        }>;
        const validationErrors = axiosError?.response?.data?.errors;
        if (validationErrors && Array.isArray(validationErrors)) {
          validationErrors.forEach((err: string) => toast.error(err));
        } else {
          toast.error(
            t(
              'settings.componentParameters.submitError',
              'Failed to apply parameters'
            )
          );
        }
      },
    });

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  // Initialize form values — prefer localStorage, then active params, then defaults
  useEffect(() => {
    if (data?.schema?.parameters) {
      const stored = loadFromStorage();
      const initial: ParameterValues = {};
      data.schema.parameters.forEach((param: ParameterDefinition) => {
        if (stored[param.id] !== undefined) {
          initial[param.id] = stored[param.id];
        } else if (data.parameters && data.parameters[param.id] !== undefined) {
          initial[param.id] = data.parameters[param.id];
        } else if (param.defaultValue !== undefined) {
          initial[param.id] = param.defaultValue;
        } else if (param.type === 'checkbox') {
          initial[param.id] = false;
        } else {
          initial[param.id] = '';
        }
      });
      setFormValues(initial);
      // Re-submit to backend once on load so active parameters are restored after page refresh
      if (Object.keys(stored).length > 0 && !hasRestoredRef.current) {
        hasRestoredRef.current = true;
        // Apply type conversion before submitting (same as handleApply)
        const cleaned: ParameterValues = {};
        data.schema.parameters.forEach((param: ParameterDefinition) => {
          const val = stored[param.id];
          if (val !== undefined && val !== '') {
            if (param.type === 'number' && typeof val === 'string') {
              const num = parseFloat(val as string);
              if (!isNaN(num)) cleaned[param.id] = num;
            } else {
              cleaned[param.id] = val;
            }
          }
        });
        submitParameters(cleaned);
      }
    }
  }, [data]);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll);
      const observer = new ResizeObserver(checkScroll);
      observer.observe(el);
      return () => {
        el.removeEventListener('scroll', checkScroll);
        observer.disconnect();
      };
    }
  }, [checkScroll, data]);

  // Don't render if loading, disabled, or no parameters defined
  if (
    isLoading ||
    !data?.schema?.enabled ||
    !data?.schema?.parameters?.length
  ) {
    return null;
  }

  const handleValueChange = (
    paramId: string,
    value: string | number | boolean
  ) => {
    setFormValues(prev => ({ ...prev, [paramId]: value }));
    setHasChanges(true);
  };

  const handleApply = () => {
    if (!data?.schema?.parameters) {
      return;
    }

    const cleanedValues: ParameterValues = {};
    data.schema.parameters.forEach((param: ParameterDefinition) => {
      const val = formValues[param.id];
      if (val !== undefined && val !== '') {
        if (param.type === 'number' && typeof val === 'string') {
          const num = parseFloat(val);
          if (!isNaN(num)) {
            cleanedValues[param.id] = num;
          }
        } else {
          cleanedValues[param.id] = val;
        }
      }
    });
    submitParameters(cleanedValues);
  };

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    el.scrollBy({
      left: direction === 'left' ? -120 : 120,
      behavior: 'smooth',
    });
  };

  const hasValue = (paramId: string) => {
    const val = formValues[paramId];
    return val !== undefined && val !== '' && val !== false;
  };

  const renderField = (param: ParameterDefinition) => {
    switch (param.type) {
      case 'dropdown':
        return (
          <div
            className={`floating-field ${hasValue(param.id) ? 'has-value' : ''}`}
          >
            <select
              id={`param-${param.id}`}
              value={(formValues[param.id] as string) || ''}
              onChange={e => handleValueChange(param.id, e.target.value)}
            >
              <option value="" hidden></option>
              {param.options?.map(opt => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <label htmlFor={`param-${param.id}`}>{param.label}</label>
          </div>
        );

      case 'number':
        return (
          <div
            className={`floating-field ${hasValue(param.id) ? 'has-value' : ''}`}
          >
            <input
              id={`param-${param.id}`}
              type="number"
              value={(formValues[param.id] as string | number) ?? ''}
              onChange={e => handleValueChange(param.id, e.target.value)}
              placeholder=" "
            />
            <label htmlFor={`param-${param.id}`}>{param.label}</label>
          </div>
        );

      case 'checkbox':
        return (
          <div className="checkbox-field-inline">
            <input
              type="checkbox"
              id={`param-${param.id}`}
              checked={Boolean(formValues[param.id])}
              onChange={e => handleValueChange(param.id, e.target.checked)}
            />
            <label htmlFor={`param-${param.id}`}>{param.label}</label>
          </div>
        );

      case 'text':
      default:
        return (
          <div
            className={`floating-field ${hasValue(param.id) ? 'has-value' : ''}`}
          >
            <input
              id={`param-${param.id}`}
              type="text"
              value={(formValues[param.id] as string) || ''}
              onChange={e => handleValueChange(param.id, e.target.value)}
              placeholder=" "
            />
            <label htmlFor={`param-${param.id}`}>{param.label}</label>
          </div>
        );
    }
  };

  return (
    <div className="component-parameters-bar">
      {canScrollLeft && (
        <button
          className="param-scroll-btn"
          onClick={() => scroll('left')}
          aria-label={t('componentParameters.scrollLeft')}
        >
          ‹
        </button>
      )}
      <div className="param-fields-scroll" ref={scrollRef}>
        {data.schema.parameters.map((param: ParameterDefinition) => (
          <React.Fragment key={param.id}>{renderField(param)}</React.Fragment>
        ))}
      </div>
      {canScrollRight && (
        <button
          className="param-scroll-btn"
          onClick={() => scroll('right')}
          aria-label={t('componentParameters.scrollRight')}
        >
          ›
        </button>
      )}
      <button
        className="param-apply-btn"
        onClick={handleApply}
        disabled={isSubmitting || !hasChanges}
      >
        {isSubmitting
          ? t('settings.componentParameters.submitting', 'Applying...')
          : t('settings.componentParameters.submit', 'Apply')}
      </button>
    </div>
  );
};

export default ComponentParametersBar;
