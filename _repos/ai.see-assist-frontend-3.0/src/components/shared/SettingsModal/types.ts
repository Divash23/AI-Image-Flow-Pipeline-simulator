import { ElementType } from 'react';

export interface SettingsMenuItem {
  id: string;
  title: string;
  icon: ElementType;
  description: string;
  content: {
    sections: {
      title: string;
      items: {
        title: string;
        description: string;
        type: 'toggle' | 'slider' | 'select' | 'number' | 'custom';
        value?: boolean | number | string;
        options?: string[];
        min?: number;
        max?: number;
        step?: number;
        id?: string;
        disabled?: boolean;
        render?: () => JSX.Element;
      }[];
    }[];
  };
}
