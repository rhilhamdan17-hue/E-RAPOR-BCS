import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ActionFeedbackProvider} from './context/ActionFeedbackContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ActionFeedbackProvider>
    <App />
  </ActionFeedbackProvider>
);
