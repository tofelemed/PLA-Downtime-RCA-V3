import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// the theme is on <html data-theme> already: public/theme-init.js runs in <head> before this bundle
createRoot(document.getElementById("root")!).render(<App />);
