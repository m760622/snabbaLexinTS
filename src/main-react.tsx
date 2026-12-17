import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HomeView } from './HomeView';
import '../assets/fonts/fonts.css';
// Light theme last: must win over hardcoded dark colors
import '../assets/css/light-theme.css';
// Games/learn theme last: unified header + full light/dark color system
import '../assets/css/games-theme.css';
// iPad layout last: two/three columns at >=768px, phone untouched
import '../assets/css/ipad.css';

// Mount Home View
const homeRootElement = document.getElementById('react-root');
if (homeRootElement) {
  try {
    const homeRoot = createRoot(homeRootElement);
    homeRoot.render(
      <StrictMode>
        <HomeView />
      </StrictMode>
    );
  } catch (e) {
    console.error("[React] Failed to mount HomeView:", e);
  }
} else {
  console.error("[React] Error: Element #react-root not found!");
}