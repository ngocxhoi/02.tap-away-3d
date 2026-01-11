import React, { useState, useCallback } from 'react';
import { Block, type Direction } from './Block';
import { Html } from '@react-three/drei';
import { v4 as uuidv4 } from 'uuid';

interface BlockData {
  id: string;
  position: [number, number, number];
  direction: Direction;
  isFlying: boolean;
}

const generateLevel = (size: number): BlockData[] => {
  const blocks: BlockData[] = [];
  const start = -Math.floor(size / 2);
  const end = Math.floor(size / 2);

  for (let x = start; x <= end; x++) {
    for (let y = start; y <= end; y++) {
      for (let z = start; z <= end; z++) {
        // Random direction
        const dirs: Direction[] = ['+x', '-x', '+y', '-y', '+z', '-z'];
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        
        blocks.push({
          id: uuidv4(),
          position: [x, y, z],
          direction: dir,
          isFlying: false,
        });
      }
    }
  }
  return blocks;
};

const dirToVector = (dir: Direction): [number, number, number] => {
  switch (dir) {
    case '+x': return [1, 0, 0];
    case '-x': return [-1, 0, 0];
    case '+y': return [0, 1, 0];
    case '-y': return [0, -1, 0];
    case '+z': return [0, 0, 1];
    case '-z': return [0, 0, -1];
  }
};

export const Level: React.FC<{ onMistakeUpdate: (m: number) => void }> = ({ onMistakeUpdate }) => {
  const [blocks, setBlocks] = useState<BlockData[]>(() => generateLevel(3));
  const [gameState, setGameState] = useState<'playing' | 'won' | 'stuck' | 'lost'>('playing');
  const [mistakes, setMistakes] = useState(0);
  const MAX_MISTAKES = 5;

  // Sync mistakes to parent
  React.useEffect(() => {
    onMistakeUpdate(mistakes);
  }, [mistakes, onMistakeUpdate]);

  const checkCollision = useCallback((pos: [number, number, number], currentBlocks: BlockData[], excludeId: string) => {
      // Check if any block (except self) is at 'pos'
      return currentBlocks.some(b => 
        b.id !== excludeId && 
        !b.isFlying && 
        Math.abs(b.position[0] - pos[0]) < 0.1 &&
        Math.abs(b.position[1] - pos[1]) < 0.1 &&
        Math.abs(b.position[2] - pos[2]) < 0.1
      );
  }, []);

  // Check game status whenever blocks change
  React.useEffect(() => {
    if (gameState === 'lost') return;

    const activeBlocks = blocks.filter(b => !b.isFlying);
    
    if (activeBlocks.length === 0) {
        setGameState('won');
        return;
    }

    // Check if ANY active block can move
    let canMove = false;
    for (const block of activeBlocks) {
         const v = dirToVector(block.direction);
         const checkPos: [number, number, number] = [
            block.position[0] + v[0],
            block.position[1] + v[1],
            block.position[2] + v[2]
         ];
         if (!checkCollision(checkPos, activeBlocks, block.id)) {
             canMove = true;
             break;
         }
    }

    if (!canMove) {
        setGameState('stuck');
    } else {
        // Ensure we go back to playing if we were stuck but shuffle fixed it
        // But WAIT, if we are 'playing', we stay proper.
        if (gameState === 'stuck') setGameState('playing');
    }

  }, [blocks, checkCollision, gameState]);

  const shuffleDirections = () => {
      setBlocks(prev => prev.map(b => {
          if (b.isFlying) return b;
          const dirs: Direction[] = ['+x', '-x', '+y', '-y', '+z', '-z'];
          const newDir = dirs[Math.floor(Math.random() * dirs.length)];
          return { ...b, direction: newDir };
      }));
      setGameState('playing');
  };

  // Logic wrapper to handle mistakes and delayed state updates
  const handleBlockClickWrapper = (id: string, direction: Direction) => {
      if (gameState !== 'playing' && gameState !== 'stuck') return;

      // Access latest blocks via setState callback pattern is tricky for read-then-write logic
      // So we use the current 'blocks' from render scope for the logic check.
      // This is generally safe in standard React event handlers.
      
      const block = blocks.find(b => b.id === id);
      if (!block || block.isFlying) return;

      const v = dirToVector(direction);
      let blocked = false;
      let moveSteps = 0;
      
      const MAX_STEPS = 10;
        
      for(let i=1; i<=MAX_STEPS; i++) {
        const checkPos: [number, number, number] = [
            block.position[0] + v[0] * i,
            block.position[1] + v[1] * i,
            block.position[2] + v[2] * i
        ];
        if (checkCollision(checkPos, blocks, id)) {
            blocked = true;
            moveSteps = i - 1;
            break;
        }
      }

      // 1. Move/Fly Logic
      setBlocks(prev => {
         const bIdx = prev.findIndex(b => b.id === id);
         if (bIdx === -1) return prev;
         
         const b = prev[bIdx];

         if (!blocked) {
             // Fly away
             // Schedule cleanup
             setTimeout(() => {
                 setBlocks(curr => curr.filter(cb => cb.id !== id));
             }, 800);
             
             const newBlocks = [...prev];
             newBlocks[bIdx] = { ...b, isFlying: true };
             return newBlocks;
         } 
         else if (moveSteps > 0) {
             // Slide
             const newPos: [number, number, number] = [
                b.position[0] + v[0] * moveSteps,
                b.position[1] + v[1] * moveSteps,
                b.position[2] + v[2] * moveSteps
             ];
             const newBlocks = [...prev];
             newBlocks[bIdx] = { ...b, position: newPos };
             return newBlocks;
         }
         
         // If totally blocked, no change to blocks
         return prev;
      });

      // 2. Mistake Logic (if totally blocked)
      if (blocked && moveSteps === 0) {
          setMistakes(m => {
              const newM = m + 1;
              if (newM >= MAX_MISTAKES) setGameState('lost');
              return newM;
          });
      }
  };

  return (
    <group>
      {blocks.map(b => (
        <Block
          key={b.id}
          {...b}
          onBlockClick={handleBlockClickWrapper}
        />
      ))}
      
      {/* HUD for Mistakes removed - moved to App UI */}

      {/* Game Over / Win / Stuck Overlay */}
      {gameState !== 'playing' && (
          <Html center>
              <div style={{ 
                  background: 'rgba(255, 255, 255, 0.95)', 
                  padding: '30px', 
                  borderRadius: '20px', 
                  textAlign: 'center',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                  minWidth: '280px',
                  fontFamily: 'Nunito, sans-serif'
              }}>
                  <h2 style={{ 
                      color: gameState === 'won' ? '#4CAF50' : (gameState === 'stuck' ? '#FF9800' : '#F44336'), 
                      margin: '0 0 10px 0', 
                      fontSize: '32px' 
                  }}>
                      {gameState === 'won' ? '🎉 Level Cleared!' : (gameState === 'stuck' ? '⛔ No Moves!' : '💀 Game Over')}
                  </h2>
                  
                  {gameState === 'stuck' && <p style={{color:'#666'}}>Use the shuffle button to continue.</p>}
                  {gameState === 'lost' && <p style={{color:'#666'}}>Too many mistakes!</p>}
                  
                  <div style={{ marginTop: '20px' }}>
                    {gameState === 'stuck' ? (
                      <button 
                        onClick={shuffleDirections}
                        style={{
                            background: '#FF9800',
                            color: 'white',
                            border: 'none',
                            padding: '12px 24px',
                            borderRadius: '50px',
                            fontSize: '18px',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                        }}
                      >
                          Shuffle Arrows 🔀
                      </button>
                    ) : (
                      <button 
                        onClick={() => window.location.reload()}
                        style={{
                            background: '#2196F3',
                            color: 'white',
                            border: 'none',
                            padding: '12px 24px',
                            borderRadius: '50px',
                            fontSize: '18px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            boxShadow: '0 4px 10px rgba(33, 150, 243, 0.3)'
                        }}
                      >
                          {gameState === 'won' ? 'Next Level ▶' : 'Try Again ↺'}
                      </button>
                    )}
                  </div>
              </div>
          </Html>
      )}
    </group>
  );
};
