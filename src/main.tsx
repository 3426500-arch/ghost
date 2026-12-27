import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ShroudGhostDemoPage} from './components/ShroudGhostDemoPage.tsx';
import './index.css';

const pathname = window.location.pathname;
const demoParam = new URLSearchParams(window.location.search).get('demo');
const isShroudGhostDemo =
  /^\/shroud[-_]ghost[-_]demo(\.html)?\/?$/i.test(pathname) ||
  demoParam === 'shroud' ||
  demoParam === 'shroud_ghost';

createRoot(document.getElementById('root')!).render(
  isShroudGhostDemo ? <ShroudGhostDemoPage /> : <App />,
);
