import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { liftCover } from './lib/boot';
import './index.css';
import './styles/design-tokens.css';
import './styles/home-landing.css';
import './styles/motion.css';
import './styles/home-open.css';
import './styles/prize-showcase.css';

createRoot(document.getElementById('root')!).render(<App />);
void liftCover();
