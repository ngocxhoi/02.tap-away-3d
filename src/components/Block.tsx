import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export type Direction = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

interface BlockProps {
  id: string;
  position: [number, number, number];
  direction: Direction;
  color?: string;
  onBlockClick: (id: string, direction: Direction) => void;
  isFlying?: boolean;
}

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

export const Block: React.FC<BlockProps> = ({ id, position, direction, color = '#e0c0a0', onBlockClick, isFlying }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHover] = useState(false);
  
  // Initialize group position once to avoid flying in from 0,0,0
  React.useLayoutEffect(() => {
    if (groupRef.current) {
        groupRef.current.position.set(...position);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Intentionally empty to only set ONCE on mount

  // Smoothly interpolate position if it changes (sliding)
  // And handle flying animation
  useFrame((_, delta) => {
    if (isFlying && meshRef.current) {
        const v = dirToVector(direction);
        meshRef.current.position.x += v[0] * delta * 15;
        meshRef.current.position.y += v[1] * delta * 15;
        meshRef.current.position.z += v[2] * delta * 15;
        meshRef.current.rotation.x += delta * 2;
        meshRef.current.rotation.y += delta * 2;
    } else if (groupRef.current) {
        // Sliding logic: Lerp GROUP position to target 'position' prop
        // We do this manually to avoid R3F snapping if we passed position prop to group
        const lerpSpeed = 15;
        groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, position[0], delta * lerpSpeed);
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, position[1], delta * lerpSpeed);
        groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, position[2], delta * lerpSpeed);
    }
  });

  return (
    <group 
        ref={groupRef} 
        onClick={(e) => {
          e.stopPropagation();
          onBlockClick(id, direction);
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
    >
      <RoundedBox
        ref={meshRef}
        args={[0.95, 0.95, 0.95]} 
        radius={0.1}
        smoothness={4}
      >
        <meshStandardMaterial color={hovered ? '#ffebd0' : color} />
        <BlockArrows direction={direction} />
      </RoundedBox>
    </group>
  );
};

// Helper component for the Arrow Geometry
const ArrowShape: React.FC<{ color?: string }> = ({ color = '#8b4513' }) => {
  const shape = React.useMemo(() => {
    const s = new THREE.Shape();
    // Centered arrow pointing UP (+y in 2D shape)
    // Scale it to fit within 1x1 roughly
    const headW = 0.25;
    const headH = 0.25;
    const shaftW = 0.1;
    const shaftH = 0.25;
    const totalH = headH + shaftH; // 0.5
    
    // Start at top tip
    s.moveTo(0, totalH / 2); 
    // Right Head Corner
    s.lineTo(headW, totalH / 2 - headH);
    // Right Shaft
    s.lineTo(shaftW, totalH / 2 - headH);
    // Right Bottom
    s.lineTo(shaftW, -totalH / 2);
    // Left Bottom
    s.lineTo(-shaftW, -totalH / 2);
    // Left Shaft
    s.lineTo(-shaftW, totalH / 2 - headH);
    // Left Head Corner
    s.lineTo(-headW, totalH / 2 - headH);
    // Close
    s.lineTo(0, totalH / 2);
    
    return s;
  }, []);

  const extrudeSettings = {
    depth: 0.05,
    bevelEnabled: false,
  };

  return (
    <mesh>
      <extrudeGeometry args={[shape, extrudeSettings]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
};

// Helper determines the 4 faces parallel to movement and places arrows
const BlockArrows: React.FC<{ direction: Direction }> = ({ direction }) => {
    
    // Config for each face: where it is (pos) and how the text plane is oriented (baseRot)
    // Adjusted offset slightly to account for extrusion depth so it sits ON the face
    const getFaceConfig = (face: Direction): { pos: [number,number,number], baseRot: [number,number,number]} => {
        const offset = 0.48; // Box is 0.95 size -> radius ~0.475. RoundedBox surface is slightly less?. let's try 0.48. 
        // Actually RoundedBox is roughly size 1? args are [0.95...]. half is 0.475.
        // We want arrow slightly popping out.
        
        switch(face) {
            case '+x': return { pos: [offset,0,0], baseRot: [0, Math.PI/2, 0] };
            case '-x': return { pos: [-offset,0,0], baseRot: [0, -Math.PI/2, 0] };
            case '+y': return { pos: [0,offset,0], baseRot: [-Math.PI/2, 0, 0] };
            case '-y': return { pos: [0,-offset,0], baseRot: [Math.PI/2, 0, 0] };
            case '+z': return { pos: [0,0,offset], baseRot: [0, 0, 0] };
            case '-z': return { pos: [0,0,-offset], baseRot: [0, Math.PI, 0] }; 
        }
    };

    // Determine which faces are "surrounding" the movement axis
    let facesToShow: Direction[] = [];
    if (direction === '+x' || direction === '-x') facesToShow = ['+y', '-y', '+z', '-z'];
    if (direction === '+y' || direction === '-y') facesToShow = ['+x', '-x', '+z', '-z'];
    if (direction === '+z' || direction === '-z') facesToShow = ['+x', '-x', '+y', '-y'];

    return (
        <>
            {facesToShow.map(face => {
                const config = getFaceConfig(face);
                
                // Calculate rotation needed for arrow to point in 'direction' on 'face'
                let zRot = 0;
                
                if (face === '+z') {
                    if (direction === '+x') zRot = -Math.PI/2;
                    if (direction === '-x') zRot = Math.PI/2;
                    if (direction === '+y') zRot = 0;
                    if (direction === '-y') zRot = Math.PI;
                }
                if (face === '-z') { 
                    if (direction === '+x') zRot = Math.PI/2; 
                    if (direction === '-x') zRot = -Math.PI/2;
                    if (direction === '+y') zRot = 0;
                    if (direction === '-y') zRot = Math.PI;
                }
                
                if (face === '+y') { 
                     if (direction === '+x') zRot = -Math.PI/2;
                     if (direction === '-x') zRot = Math.PI/2;
                     if (direction === '+z') zRot = Math.PI; 
                     if (direction === '-z') zRot = 0;
                }
                if (face === '-y') { 
                    if (direction === '+x') zRot = -Math.PI/2;
                    if (direction === '-x') zRot = Math.PI/2;
                    if (direction === '+z') zRot = 0;
                    if (direction === '-z') zRot = Math.PI;
                }

                if (face === '+x') { 
                    if (direction === '+y') zRot = 0;
                    if (direction === '-y') zRot = Math.PI;
                    if (direction === '+z') zRot = Math.PI/2; 
                    if (direction === '-z') zRot = -Math.PI/2;
                }
                if (face === '-x') { 
                    if (direction === '+y') zRot = 0;
                    if (direction === '-y') zRot = Math.PI;
                    if (direction === '+z') zRot = -Math.PI/2; 
                    if (direction === '-z') zRot = Math.PI/2;
                }

                return (
                    <group key={face} position={config.pos} rotation={config.baseRot}>
                        {/* We center the ArrowShape in its own local group and rotate Z */}
                        {/* Extrude creates mesh from z=0 to z=depth. center it? */}
                        <group rotation={[0,0,zRot]} position={[0,0,0]}>
                            {/* Shape is around 0,0. Center it? shape moves are relative to 0,0. 
                                We defined shape centered on Y, but X is centered.
                                Extrusion starts at Z=0.
                            */}
                             <ArrowShape color="#5c3a21" /> 
                        </group>
                    </group>
                );
            })}
        </>
    );
};
