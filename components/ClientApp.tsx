'use client';
import dynamic from 'next/dynamic';
// The app depends on the visitor's clock, voice and saved settings, so it is drawn in the browser only.
const App = dynamic(() => import('./App'), { ssr: false, loading: () => <div style={{ minHeight: '100vh' }} /> });
export default function ClientApp() { return <App />; }
