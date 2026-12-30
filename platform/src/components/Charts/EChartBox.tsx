import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { ThemeMode } from '../../types/genesis';

interface EChartBoxProps {
  option: echarts.EChartsOption;
  height?: number | string;
  theme?: ThemeMode;
  className?: string;
  onChartReady?: (instance: echarts.ECharts) => void;
}

export const EChartBox: React.FC<EChartBoxProps> = ({
  option,
  height = 280,
  theme = 'dark',
  className = '',
  onChartReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const instance = echarts.init(el, theme === 'dark' ? 'dark' : undefined, {
      renderer: 'canvas',
    });
    chartRef.current = instance;
    if (onChartReady) onChartReady(instance);

    const observer = new ResizeObserver(() => {
      instance.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(
        {
          backgroundColor: 'transparent',
          ...option,
        },
        { notMerge: true }
      );
    }
  }, [option, theme]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: '100%',
        height: typeof height === 'number' ? `${height}px` : height,
      }}
    />
  );
};
