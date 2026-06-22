import { ICanvasData } from '../types/canvas.interface';
import { HumanDefects } from '../types/updateInspection.interface';
import { queryClient } from '../main';
import { IMAGES_KEY } from '../constants/constants';

export const updateQueryData = (
  current: ICanvasData,
  defects: HumanDefects[],
  selectedPinDefect: string
) => {
  queryClient.setQueryData<ICanvasData[][]>([IMAGES_KEY], prev => {
    if (!prev) {
      return prev;
    }

    return prev.map((group: ICanvasData[]) => {
      // sets humanDefects to the specific object with captureId and componentId
      const updatedGroup = group.map(item => {
        if (
          item.metadata.componentId === current.metadata.componentId &&
          item.metadata.captureId === current.metadata.captureId
        ) {
          return {
            ...item,
            metadata: {
              ...item.metadata,
              humanDefects: defects,
            },
          };
        }
        return item;
      });

      // updates the manualInspectionResult for all items in the group with the same componentId
      return updatedGroup.map(item => {
        if (item.metadata.componentId === current.metadata.componentId) {
          const updatedManual = [
            ...(item.metadata.manualInspectionResult || []),
            selectedPinDefect,
          ];

          return {
            ...item,
            metadata: {
              ...item.metadata,
              manualInspectionResult: [...new Set(updatedManual)],
            },
          };
        }
        return item;
      });
    });
  });
};
