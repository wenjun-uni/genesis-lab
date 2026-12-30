import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { useGenesisStore } from '../store/useGenesisStore';

vi.mock('../components/Charts/EChartBox', () => ({
  EChartBox: () => <div data-testid="mock-echart" />,
}));

describe('GENESIS Application Integration Tests', () => {
  beforeEach(() => {
    useGenesisStore.setState({
      showIntro: false,
      language: 'zh',
      activeModule: 'overview',
      currentYear: 2025,
      mapDimension: '2d',
    });
  });

  it('boots in Simplified Chinese by default and displays core brand & modules', () => {
    render(<App />);
    expect(screen.getByText('GENESIS')).toBeInTheDocument();
    expect(screen.getByText('创世纪')).toBeInTheDocument();
    expect(screen.getByText('全球总览')).toBeInTheDocument();
    expect(screen.getByText('政策实验室')).toBeInTheDocument();
  });

  it('toggles language smoothly between Simplified Chinese and English', () => {
    render(<App />);
    const langBtn = screen.getByLabelText('Language Switch');
    fireEvent.click(langBtn);
    expect(screen.getByText('Global Overview')).toBeInTheDocument();
    expect(screen.getByText('Policy Laboratory')).toBeInTheDocument();
    fireEvent.click(langBtn);
    expect(screen.getByText('全球总览')).toBeInTheDocument();
  });

  it('steps timeline forward and backward with consistent state updates', () => {
    render(<App />);
    const forwardBtn = screen.getByLabelText('推演一年');
    fireEvent.click(forwardBtn);
    expect(useGenesisStore.getState().currentYear).toBe(2026);
    const backBtn = screen.getByLabelText('回退一年');
    fireEvent.click(backBtn);
    expect(useGenesisStore.getState().currentYear).toBe(2025);
  });

  it('switches across modules including Policy Lab, Scenarios, AI Analyst, Reports, and Settings', () => {
    render(<App />);
    fireEvent.click(screen.getByText('政策实验室'));
    expect(screen.getByText(/人类文明政策实验室/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('未来情景对比'));
    expect(screen.getByText(/20种预设情景/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('AI文明分析师'));
    expect(screen.getAllByText(/本地数据分析模式/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText('数据报告中心'));
    expect(screen.getByText(/数据报告中心与多格式导出/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('系统设置'));
    expect(screen.getByText(/源码中不包含任何硬编码API密钥/)).toBeInTheDocument();
  });
});
