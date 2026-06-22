import React from 'react';

interface IconProps {
  opacity: boolean;
}
const SendButtonIcon: React.FC<IconProps> = ({ opacity }) => {
  return (
    <div>
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g opacity={opacity ? '0.2' : '1'}>
          <circle cx="10" cy="10" r="10" fill="#0090D4" />
          <path
            d="M9.99992 5.83301V14.1663M9.99992 5.83301L6.66659 8.95801M9.99992 5.83301L13.3333 8.95801"
            stroke="white"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
};

export default SendButtonIcon;
