import React from 'react';
import './DropdownHumanDefectsModal.css';

interface DropdownHumanDefectsModalProps {
  humanDefectTypes: string[];
  selectedDefects: string[];
  onCheckboxChange: (defectClassValue: string) => void;
  onSend: () => void;
  onCancel: () => void;
}

const DropdownHumanDefectsModal: React.FC<DropdownHumanDefectsModalProps> = ({
  humanDefectTypes,
  selectedDefects,
  onCheckboxChange,
  onSend,
  onCancel,
}) => {
  return (
    <div className="dropdown-defect-classes">
      {humanDefectTypes.map((defect, index) => (
        <label key={index} className="defect-class-input">
          <input
            type="checkbox"
            value={defect}
            checked={selectedDefects.includes(defect)}
            onChange={() => onCheckboxChange(defect)}
          />
          {defect}
        </label>
      ))}
      <div className="dropdown-buttons">
        <button className="send-cancel-button" onClick={onSend}>
          Send
        </button>
        <button className="send-cancel-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default DropdownHumanDefectsModal;
