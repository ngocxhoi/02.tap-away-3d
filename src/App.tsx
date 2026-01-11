import { useState } from 'react';
import { GameScene } from './components/GameScene';
import { Icon } from '@iconify/react';
import './App.css'; 

function App() {
  const [mistakes, setMistakes] = useState(0);

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleUndo = () => {
      console.log("Undo clicked");
  };

  return (
    <div className="app-container">
       <div className="ui-overlay">
          <div className="header-left">
              <h1 className="game-title">Tap Away 3D</h1>
              <div className="level-pill">Level 3</div>
              <div className="instruction-box">
                  Swipe to rotate. Tap blocks to clear them in the arrow direction.
              </div>
              <div className="mistake-box">
                  <span className="mistake-label">Mistakes</span>
                  <span className="mistake-count" style={{ color: mistakes >= 5 ? '#ff4444' : '#333' }}>
                      {mistakes} / 5
                  </span>
              </div>
          </div>
          
          <div className="header-right">
              <button className="icon-btn" onClick={handleUndo} title="Undo">
                <Icon icon="mdi:undo" width="24" height="24" />
              </button>
              <button className="icon-btn" onClick={handleRefresh} title="Restart">
                <Icon icon="mdi:refresh" width="24" height="24" />
              </button>
          </div>
       </div>
       
      <GameScene onMistakeUpdate={setMistakes} />
    </div>
  );
}

export default App;
