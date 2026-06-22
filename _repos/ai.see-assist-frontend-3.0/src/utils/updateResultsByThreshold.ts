// import { ICanvasData } from '../types/canvas.interface';
// import { queryClient } from '../main';
// import { IMAGES_KEY } from '../constsants/constants';
// import { getMaxConfidence } from './getMaxConfidence';
//
export const updateResultsByThreshold = (_thresholdValue: number) => {
  //   queryClient.setQueryData<ICanvasData[][]>([IMAGES_KEY], prev => {
  //     if (!prev) {
  //       return prev;
  //     }
  //
  //     return prev.map(group => {
  //       const maxConf = getMaxConfidence(group) || 0;
  //
  //       const inspectionResult = maxConf < thresholdValue ? 'OK' : 'NOK';
  //
  //       return group.map(item => ({
  //         ...item,
  //         metadata: {
  //           ...item.metadata,
  //           inspection_result: inspectionResult,
  //         },
  //       }));
  //     });
  //   });
};
