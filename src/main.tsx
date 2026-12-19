import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import CadenceApp from './cc/CadenceApp.tsx';
import {isCadencePath} from './cc/cadenceUtils.ts';
import './index.css';

const showCadence = isCadencePath(window.location.pathname);

createRoot(document.getElementById('root')!).render(showCadence ? <CadenceApp /> : <App />);
