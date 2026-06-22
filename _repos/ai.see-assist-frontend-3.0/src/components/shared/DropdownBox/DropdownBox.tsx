import React, { useState } from 'react';
import './DropdownBox.css';
import { CheckboxOption } from '../../../types/checkBoxOptions.interface';
import { useTranslation } from 'react-i18next';

interface DropdownBoxProps {
  checkboxOptions: CheckboxOption[];
  onChange: (options: CheckboxOption[]) => void;
}

const DropdownBox: React.FC<DropdownBoxProps> = ({
  checkboxOptions,
  onChange,
}) => {
  const { t } = useTranslation();
  const [isDropdownVisible, setIsDropdownVisible] = useState<boolean>(false);
  const [localOptions, setLocalOptions] =
    useState<CheckboxOption[]>(checkboxOptions);

  const handleCheckboxChange = (id: number) => {
    const updatedOptions = localOptions.map(option => {
      if (option.id === id) {
        return { ...option, isChecked: !option.isChecked };
      }
      return option;
    });
    setLocalOptions(updatedOptions);
  };

  const toggleDropdown = () => setIsDropdownVisible(!isDropdownVisible);

  const handleSave = () => {
    onChange(localOptions);
    setIsDropdownVisible(false);
  };

  const handleCancel = () => {
    setIsDropdownVisible(false);
    setLocalOptions(checkboxOptions);
  };

  return (
    <div className="dd-wrapper">
      <div className="input-type" onClick={toggleDropdown}>
        <p>{t('dropdown.chooseType')}</p>
        <p className="drop-arrow">&#x2304;</p>
      </div>
      {isDropdownVisible && (
        <div className="dropdown">
          {localOptions.map(option => (
            <label key={option.id}>
              <input
                type="checkbox"
                checked={option.isChecked}
                onChange={() => handleCheckboxChange(option.id)}
              />
              {option.label}
            </label>
          ))}
          <div className="button-wrapper">
            <button className="dd-button" onClick={handleCancel}>
              {t('common.cancel')}
            </button>
            <button className="dd-button dd-button-save" onClick={handleSave}>
              {t('common.save')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DropdownBox;
