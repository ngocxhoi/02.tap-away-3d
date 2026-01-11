import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, Environment } from '@react-three/drei';
import { Level } from './Level';

export const GameScene: React.FC<{ onMistakeUpdate: (m: number) => void }> = ({ onMistakeUpdate }) => {
  return (
    <Canvas shadows>
      <OrthographicCamera makeDefault position={[20, 20, 20]} zoom={60} />
      <OrbitControls target={[0, 0, 0]} />
      
      <ambientLight intensity={0.7} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]} />
      <Environment preset="city" />

      <Level onMistakeUpdate={onMistakeUpdate} />
    </Canvas>
  );
};
