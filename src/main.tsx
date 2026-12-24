import { createRoot } from 'react-dom/client';
import './index.css';
import App from '@/app/App';
import { language } from '@/shared/lib/i18n';

// For screen readers, and so browsers do not offer to translate
document.documentElement.lang = language;

createRoot(document.getElementById('root')!).render(<App />);
