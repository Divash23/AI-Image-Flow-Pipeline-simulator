import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './styles.css';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { Analyzer } from './components/Analyzer';
import { useHubStatus } from './hooks/useHubStatus';

type TabId = 'dashboard' | 'analyzer';

const queryClient = new QueryClient();

function AppContent() {
    const [activeTab, setActiveTab] = useState<TabId>('dashboard');
    const { data: status } = useHubStatus();

    return (
        <>
            <Header
                activeTab={activeTab}
                onTabChange={setActiveTab}
                connected={status?.zeromq.connected ?? false}
            />
            <div className={`view-container${activeTab === 'dashboard' ? ' active-view' : ''}`}>
                <Dashboard status={status ?? null} />
            </div>
            <div className={`view-container${activeTab === 'analyzer' ? ' active-view' : ''}`}>
                <Analyzer />
            </div>
        </>
    );
}

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <AppContent />
        </QueryClientProvider>
    );
}

export default App;
