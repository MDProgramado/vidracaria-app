import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EdgesGeometry, PMREMGenerator, type Group } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface GlassSceneProps {
  /** 0 no topo da página, 1 quando a abertura saiu da tela (escrito pela rolagem). */
  progress: MutableRefObject<number>;
}

// Placa de vidro temperado 1.200 × 2.100 mm, com a aresta esverdeada do vidro comum.
const LARGURA = 1.6;
const ALTURA = 2.8;
const ESPESSURA = 0.06;

/** Reflexos do vidro: um ambiente de estúdio gerado na hora, sem baixar arquivo. */
function Ambiente() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const alvo = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = alvo.texture;
    return () => {
      scene.environment = null;
      alvo.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Placa({ progress }: GlassSceneProps) {
  const grupo = useRef<Group>(null);
  const geometria = useMemo(() => new RoundedBoxGeometry(LARGURA, ALTURA, ESPESSURA, 4, 0.012), []);
  const arestas = useMemo(() => new EdgesGeometry(geometria, 15), [geometria]);

  useEffect(
    () => () => {
      geometria.dispose();
      arestas.dispose();
    },
    [geometria, arestas],
  );

  useFrame((state, delta) => {
    const g = grupo.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const p = progress.current;
    // Respiro lento (camada ambiente) + giro guiado pela rolagem (camada principal).
    const alvoY = Math.sin(t * 0.35) * 0.32 + p * 1.1;
    const alvoX = Math.sin(t * 0.22) * 0.06 - p * 0.35;
    const suavizar = Math.min(1, delta * 3);
    g.rotation.y += (alvoY - g.rotation.y) * suavizar;
    g.rotation.x += (alvoX - g.rotation.x) * suavizar;
    g.position.y = Math.sin(t * 0.5) * 0.06 + p * 0.9;
  });

  return (
    <group ref={grupo}>
      <mesh geometry={geometria}>
        <meshPhysicalMaterial
          color="#ffffff"
          transmission={1}
          roughness={0.04}
          thickness={0.35}
          ior={1.52}
          attenuationColor="#86cdb8"
          attenuationDistance={3.5}
          clearcoat={1}
          clearcoatRoughness={0.05}
          envMapIntensity={1.2}
        />
      </mesh>
      <lineSegments geometry={arestas}>
        <lineBasicMaterial color="#86cdb8" />
      </lineSegments>
    </group>
  );
}

// Linhas de fundo: o vidro só "aparece" quando refrata alguma coisa atrás dele.
function Grade() {
  const linhas = Array.from({ length: 9 }, (_, i) => i - 4);
  return (
    <group position={[0, 0, -1.6]}>
      {linhas.map((i) => (
        <mesh key={`v${i}`} position={[i * 0.55, 0, 0]}>
          <planeGeometry args={[0.008, 8]} />
          <meshBasicMaterial color="#2c4a4d" />
        </mesh>
      ))}
      {linhas.map((i) => (
        <mesh key={`h${i}`} position={[0, i * 0.55, 0]}>
          <planeGeometry args={[8, 0.008]} />
          <meshBasicMaterial color="#2c4a4d" />
        </mesh>
      ))}
    </group>
  );
}

export default function GlassScene({ progress }: GlassSceneProps) {
  const caixa = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(true);

  // Fora da tela, a cena para de desenhar (economiza bateria no celular).
  useEffect(() => {
    const el = caixa.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([entrada]) => setVisivel(entrada.isIntersecting));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={caixa} className="absolute inset-0" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={visivel ? 'always' : 'never'}
        camera={{ position: [0, 0, 6.2], fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <Ambiente />
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <Grade />
        <Placa progress={progress} />
      </Canvas>
    </div>
  );
}
