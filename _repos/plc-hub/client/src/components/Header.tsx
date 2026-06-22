import { FaSliders, FaChartLine } from 'react-icons/fa6';

type TabId = 'dashboard' | 'analyzer';

interface HeaderProps {
    activeTab: TabId;
    onTabChange: (tab: TabId) => void;
    connected: boolean;
}

export function Header({ activeTab, onTabChange, connected }: HeaderProps) {
    const badgeText = connected ? 'ONLINE' : 'OFFLINE';
    const badgeClass = connected ? 'status-badge online' : 'status-badge offline';

    return (
        <header className="header">
            <div className="brand">
                AI.SEE<span>HUB</span>
            </div>
            <div className="nav-tabs">
                <button
                    className={`tab-btn${activeTab === 'dashboard' ? ' active' : ''}`}
                    onClick={() => onTabChange('dashboard')}
                >
                    <FaSliders /> I/O Dashboard
                </button>
                <button
                    className={`tab-btn${activeTab === 'analyzer' ? ' active' : ''}`}
                    onClick={() => onTabChange('analyzer')}
                >
                    <FaChartLine /> Logic Analyzer
                </button>
                {/* <button className="tab-btn">
                    <FaGear /> Config
                </button> */}
            </div>
            <div className="header-status">
                <span className={badgeClass}>{badgeText}</span>
            </div>
        </header>
    );
}
