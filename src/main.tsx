import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
// tema "mesa de controle" (só aparência). Para voltar ao visual anterior, apague a linha abaixo.
import './styles/tema-mesa-de-controle.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
