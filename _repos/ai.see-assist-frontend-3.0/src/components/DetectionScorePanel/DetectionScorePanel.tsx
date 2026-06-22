/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useRef, useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { useTranslation } from 'react-i18next';
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';
import './DetectionScorePanel.css';
import { ExpandChartIcon } from '../../assets/icons/ExpandChartIcon';
import { CollapseIcon } from '../../assets/icons/CollapseIcon';
import { ScriptableScaleContext } from 'chart.js/dist/types';
import { getMaxConfidence } from '../../utils/getMaxConfidence';
import { queryClient } from '../../main';
import { THRESHOLD_KEY } from '../../constants/constants';
import { useThreshold } from '../../hooks/useThreshold';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import { useConfigStore } from '../../store/configStore';

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  annotationPlugin
);

interface Props {
  onFullScreenChange: () => void;
  isFullScreen: boolean;
}

export const DetectionScorePanel: React.FC<Props> = ({
  isFullScreen,
  onFullScreenChange,
}) => {
  const { t } = useTranslation();
  const { componentResults: components = [] } = useComponentResultsStore();
  const chartRef = useRef<ChartJS<'bar'>>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const { data: thresholdValue } = useThreshold();
  const [threshold, setThreshold] = useState<number>(thresholdValue);
  const [yPosition, setYPosition] = useState('');
  const { getConfigValue } = useConfigStore();

  const safeComponents = [...(components || [])].reverse();

  const data = {
    labels: safeComponents.map(item => `Component: ${item.componentId}`),
    datasets: [
      {
        data: safeComponents.map(component => getMaxConfidence(component)),
        backgroundColor: safeComponents.map(component => {
          const confidence = getMaxConfidence(component);
          return confidence > threshold
            ? 'rgba(255, 99, 132, 0.6)'
            : 'rgba(75, 192, 192, 0.6)';
        }),
        borderColor: safeComponents.map(component => {
          const confidence = getMaxConfidence(component);
          return confidence > threshold
            ? 'rgba(255, 99, 132, 1)'
            : 'rgba(75, 192, 192, 1)';
        }),
        borderWidth: 1,
        borderRadius: isFullScreen ? 10 : 7,
        barThickness: isFullScreen ? 30 : 20,
      },
    ],
  };

  const updateBarColors = (threshold: number) => {
    if (!chartRef.current) {
      return;
    }

    data.datasets[0].backgroundColor = data.datasets[0].data.map(value =>
      value > threshold ? 'rgba(255, 99, 132, 0.6)' : 'rgba(75, 192, 192, 0.6)'
    );
    data.datasets[0].borderColor = data.datasets[0].data.map(value =>
      value > threshold ? 'rgba(255, 99, 132, 1)' : 'rgba(75, 192, 192, 1)'
    );
    chartRef.current.update();
  };

  const options: ChartOptions<'bar'> = {
    scales: {
      x: {
        reverse: true,
        ticks: {
          display: false,
        },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        max: isFullScreen ? 1 : undefined,
        ticks: {
          stepSize: isFullScreen ? 0.1 : 0.5,
          callback(value) {
            return Number(value).toFixed(1);
          },
        },
        grid: {
          display: true,
          color: (context: ScriptableScaleContext) => {
            if (isFullScreen) {
              const isTickOnDecimal =
                Math.round(context.tick.value * 10) % 1 === 0;
              return isTickOnDecimal ? 'rgba(211, 211, 211, 1)' : 'transparent';
            } else {
              return context.tick.value === 0.5 || context.tick.value === 1
                ? 'rgba(0, 0, 0, 0.1)'
                : 'transparent';
            }
          },
        },
      },
    },
    plugins: {
      annotation: {
        annotations: {
          thresholdLine: {
            type: 'line',
            yMin: threshold,
            yMax: threshold,
            borderColor: 'red',
            borderWidth: 3,
            label: {
              content: 'Threshold',
              position: 'start',
              backgroundColor: 'rgba(0,0,0,0)',
            },
          },
        },
      },
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          title(context) {
            const index = context[0].dataIndex;
            return `Component: ${safeComponents[index].componentId}`;
          },
          label(context) {
            const value = (context.raw as number).toFixed(2);
            return `Confidence: ${value}`;
          },
        },
      },
    },
  };

  useEffect(() => {
    if (chartRef.current) {
      const chartInstance = chartRef.current;

      const annotations =
        chartInstance.options?.plugins?.annotation?.annotations;

      if (annotations && 'selectedComponentMarker' in annotations) {
        const selectedComponentMarker =
          annotations.selectedComponentMarker as any;

        selectedComponentMarker.xValue = 5;

        requestAnimationFrame(() => {
          chartInstance.update();
        });
      }
    }
  }, [safeComponents]);

  useEffect(() => {
    if (thresholdValue !== undefined && thresholdValue !== threshold) {
      setThreshold(thresholdValue);
      updateBarColors(thresholdValue);
    }
  }, [thresholdValue, threshold]);

  const updateThreshold = (newThreshold: number) => {
    if (chartRef.current) {
      const chartInstance = chartRef.current;
      const annotations =
        chartInstance.options?.plugins?.annotation?.annotations;
      if (annotations && 'thresholdLine' in annotations) {
        const thresholdLine = annotations.thresholdLine as any;

        thresholdLine.yMin = newThreshold;
        thresholdLine.yMax = newThreshold;

        chartInstance.update();
      }
      setThreshold(newThreshold);
      updateBarColors(newThreshold);

      queryClient.setQueryData([THRESHOLD_KEY], newThreshold);
    }
  };

  useEffect(() => {
    const handle = handleRef.current;
    if (handle) {
      const onMouseMove = (e: MouseEvent) => {
        const chartPosition = chartRef.current?.canvas.getBoundingClientRect();
        if (chartPosition) {
          const y = e.clientY - chartPosition.top;
          const yMax = chartRef.current?.scales.y?.max || 1;

          const yValue = chartRef.current?.scales.y?.getValueForPixel
            ? chartRef.current?.scales.y?.getValueForPixel(y) || 0
            : 0;

          if (yValue >= 0 && yValue <= yMax) {
            updateThreshold(yValue);
            setYPosition(`${e.clientY}px`);
            // updateResultsByThreshold(yValue);

            // update the threshold value to use in the images.query.ts
            queryClient.setQueryData([THRESHOLD_KEY], yValue);
            handle.style.top = `${e.clientY}px`;
          }
        }
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };

      handle.addEventListener('mousedown', e => {
        e.preventDefault();
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
      });

      const setHandlePosition = () => {
        if (!chartRef.current) {
          return;
        }

        handle.style.top = yPosition;
      };

      setHandlePosition();
    }
  }, [threshold, isFullScreen]);

  useEffect(() => {
    updateBarColors(threshold);
  }, [safeComponents, threshold]);
  const isDetectionScoreDisabled =
    getConfigValue('VITE_DISPLAY_DETECTION_SCORE') !== 'true';
  return isDetectionScoreDisabled ? null : (
    <div className={isFullScreen ? 'full-screen' : 'score-panel-wrapper'}>
      <div className="panel-name">
        <h1>{t('detectionScores.title')}</h1>
      </div>
      <div
        className="chart-panel"
        style={
          isFullScreen
            ? { height: '85%', marginTop: '50px' }
            : { maxHeight: '120px' }
        }
      >
        <Bar
          ref={chartRef}
          data={data}
          options={options}
          className="canvas-panel"
          style={isFullScreen ? { height: '100%' } : { maxHeight: '110px' }}
        />
        {isFullScreen && (
          <div ref={handleRef} className="handle">
            {t('detectionScores.threshold')}
          </div>
        )}
      </div>
      <button className="resize-icon" onClick={onFullScreenChange}>
        {isFullScreen ? <CollapseIcon /> : <ExpandChartIcon />}
      </button>
    </div>
  );
};
