import React, { Suspense, useMemo, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows, Environment, Float } from "@react-three/drei";
import * as THREE from "three";
import {
  DEFAULT_AVATAR_CONFIG,
  SKIN_TONES,
  HAIR_COLORS,
  EYE_COLORS,
  OUTFIT_COLORS,
  type FullAvatarConfig,
} from "./SVGAvatarParts";
import { cn } from "@/lib/utils";

type AvatarConfigLike = Partial<FullAvatarConfig> & Record<string, unknown>;

function resolveColors(cfg: FullAvatarConfig) {
  const skin = SKIN_TONES.find((s) => s.id === cfg.skinTone)?.color ?? "#D4A574";
  const hair = HAIR_COLORS.find((h) => h.id === cfg.hairColor)?.color ?? "#6B3A2A";
  const eye = EYE_COLORS.find((e) => e.id === cfg.eyeColor)?.color ?? "#5D4037";
  const outfit = OUTFIT_COLORS.find((o) => o.id === cfg.outfitColor)?.color ?? "#3B82F6";
  return { skin, hair, eye, outfit };
}

function darken(hex: string, amount: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, (n >> 16) - amount);
  const g = Math.max(0, ((n >> 8) & 0xff) - amount);
  const b = Math.max(0, (n & 0xff) - amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function Character({
  config,
  reacting,
}: {
  config: FullAvatarConfig;
  reacting?: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const bounce = useRef(0);
  const colors = useMemo(() => resolveColors(config), [config]);
  const hairStyle = config.hairStyle || "short";
  const accessory = config.accessory || "none";

  useEffect(() => {
    if (reacting) bounce.current = 1;
  }, [reacting]);

  useFrame((_, dt) => {
    if (!group.current) return;
    const t = performance.now() / 1000;
    group.current.position.y = Math.sin(t * 1.6) * 0.03;
    if (bounce.current > 0) {
      bounce.current = Math.max(0, bounce.current - dt * 1.8);
      const k = Math.sin((1 - bounce.current) * Math.PI);
      group.current.scale.setScalar(1 + k * 0.08);
      group.current.position.y += k * 0.15;
    } else {
      group.current.scale.setScalar(1);
    }
  });

  const skinMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: colors.skin, roughness: 0.55, metalness: 0.05 }),
    [colors.skin],
  );
  const hairMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: colors.hair, roughness: 0.7, metalness: 0.05 }),
    [colors.hair],
  );
  const outfitMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: colors.outfit, roughness: 0.45, metalness: 0.1 }),
    [colors.outfit],
  );
  const eyeWhite = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 }),
    [],
  );
  const eyeIris = useMemo(
    () => new THREE.MeshStandardMaterial({ color: colors.eye, roughness: 0.25, metalness: 0.15 }),
    [colors.eye],
  );
  const pupilMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#111111" }), []);
  const shoeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: darken(colors.outfit, 60), roughness: 0.6 }),
    [colors.outfit],
  );
  const crownMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#EAB308", metalness: 0.8, roughness: 0.25 }),
    [],
  );

  return (
    <group ref={group} position={[0, -0.85, 0]}>
      <mesh position={[-0.18, 0.35, 0]} material={outfitMat} castShadow>
        <capsuleGeometry args={[0.09, 0.35, 6, 12]} />
      </mesh>
      <mesh position={[0.18, 0.35, 0]} material={outfitMat} castShadow>
        <capsuleGeometry args={[0.09, 0.35, 6, 12]} />
      </mesh>
      <mesh position={[-0.18, 0.06, 0.04]} material={shoeMat} castShadow>
        <boxGeometry args={[0.16, 0.08, 0.24]} />
      </mesh>
      <mesh position={[0.18, 0.06, 0.04]} material={shoeMat} castShadow>
        <boxGeometry args={[0.16, 0.08, 0.24]} />
      </mesh>

      <mesh position={[0, 0.95, 0]} material={outfitMat} castShadow>
        <capsuleGeometry args={[0.28, 0.45, 8, 16]} />
      </mesh>

      <mesh position={[-0.42, 0.95, 0]} rotation={[0, 0, 0.25]} material={skinMat} castShadow>
        <capsuleGeometry args={[0.07, 0.38, 6, 12]} />
      </mesh>
      <mesh position={[0.42, 0.95, 0]} rotation={[0, 0, -0.25]} material={skinMat} castShadow>
        <capsuleGeometry args={[0.07, 0.38, 6, 12]} />
      </mesh>

      <mesh position={[0, 1.32, 0]} material={skinMat} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.12, 16]} />
      </mesh>

      <mesh position={[0, 1.58, 0]} material={skinMat} castShadow>
        <sphereGeometry args={[0.28, 32, 32]} />
      </mesh>

      <group position={[0, 1.6, 0.22]}>
        <mesh position={[-0.09, 0.02, 0]} material={eyeWhite}>
          <sphereGeometry args={[0.055, 16, 16]} />
        </mesh>
        <mesh position={[-0.09, 0.02, 0.04]} material={eyeIris}>
          <sphereGeometry args={[0.03, 12, 12]} />
        </mesh>
        <mesh position={[-0.09, 0.02, 0.055]} material={pupilMat}>
          <sphereGeometry args={[0.015, 10, 10]} />
        </mesh>
        <mesh position={[0.09, 0.02, 0]} material={eyeWhite}>
          <sphereGeometry args={[0.055, 16, 16]} />
        </mesh>
        <mesh position={[0.09, 0.02, 0.04]} material={eyeIris}>
          <sphereGeometry args={[0.03, 12, 12]} />
        </mesh>
        <mesh position={[0.09, 0.02, 0.055]} material={pupilMat}>
          <sphereGeometry args={[0.015, 10, 10]} />
        </mesh>
      </group>

      <mesh position={[0, 1.48, 0.25]} rotation={[0.2, 0, 0]}>
        <torusGeometry args={[0.06, 0.012, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#c45c6a" roughness={0.5} />
      </mesh>

      {hairStyle !== "none" && (
        <group position={[0, 1.72, 0]}>
          {hairStyle === "afro" ? (
            <mesh material={hairMat} castShadow>
              <sphereGeometry args={[0.34, 24, 24]} />
            </mesh>
          ) : hairStyle === "mohawk" ? (
            <mesh position={[0, 0.12, 0]} material={hairMat} castShadow>
              <boxGeometry args={[0.1, 0.35, 0.28]} />
            </mesh>
          ) : hairStyle === "spiky" ? (
            <>
              {[-0.12, 0, 0.12].map((x) => (
                <mesh key={x} position={[x, 0.12, 0]} material={hairMat} castShadow>
                  <coneGeometry args={[0.06, 0.22, 6]} />
                </mesh>
              ))}
            </>
          ) : hairStyle === "bun" ? (
            <>
              <mesh position={[0, -0.05, -0.05]} material={hairMat} castShadow>
                <sphereGeometry args={[0.26, 20, 16, 0, Math.PI * 2, 0, Math.PI / 1.6]} />
              </mesh>
              <mesh position={[0, 0.18, -0.05]} material={hairMat} castShadow>
                <sphereGeometry args={[0.1, 16, 16]} />
              </mesh>
            </>
          ) : hairStyle === "long" || hairStyle === "wavy" || hairStyle === "braids" ? (
            <>
              <mesh position={[0, -0.02, -0.02]} material={hairMat} castShadow>
                <sphereGeometry args={[0.3, 24, 18, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
              </mesh>
              <mesh position={[-0.22, -0.25, -0.05]} material={hairMat} castShadow>
                <capsuleGeometry args={[0.07, 0.35, 4, 10]} />
              </mesh>
              <mesh position={[0.22, -0.25, -0.05]} material={hairMat} castShadow>
                <capsuleGeometry args={[0.07, 0.35, 4, 10]} />
              </mesh>
            </>
          ) : (
            <mesh position={[0, -0.02, -0.02]} material={hairMat} castShadow>
              <sphereGeometry args={[0.29, 24, 18, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
            </mesh>
          )}
        </group>
      )}

      {(accessory === "glasses" || accessory === "roundglasses") && (
        <group position={[0, 1.6, 0.26]}>
          <mesh position={[-0.09, 0, 0]}>
            <torusGeometry args={[0.07, 0.01, 8, 20]} />
            <meshStandardMaterial color="#222" metalness={0.4} roughness={0.3} />
          </mesh>
          <mesh position={[0.09, 0, 0]}>
            <torusGeometry args={[0.07, 0.01, 8, 20]} />
            <meshStandardMaterial color="#222" metalness={0.4} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.08, 8]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </group>
      )}
      {accessory === "sunglasses" && (
        <group position={[0, 1.6, 0.26]}>
          <mesh position={[-0.09, 0, 0]}>
            <boxGeometry args={[0.12, 0.07, 0.02]} />
            <meshStandardMaterial color="#111" metalness={0.6} roughness={0.2} />
          </mesh>
          <mesh position={[0.09, 0, 0]}>
            <boxGeometry args={[0.12, 0.07, 0.02]} />
            <meshStandardMaterial color="#111" metalness={0.6} roughness={0.2} />
          </mesh>
        </group>
      )}
      {accessory === "crown" && (
        <mesh position={[0, 1.95, 0]} material={crownMat} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 0.12, 6]} />
        </mesh>
      )}
      {accessory === "halo" && (
        <mesh position={[0, 2.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.02, 8, 24]} />
          <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.6} />
        </mesh>
      )}
      {(accessory === "cap" || accessory === "beanie") && (
        <mesh position={[0, 1.82, 0]} material={outfitMat} castShadow>
          <sphereGeometry args={[0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      )}
    </group>
  );
}

function Scene({
  config,
  reacting,
  autoRotate,
}: {
  config: FullAvatarConfig;
  reacting?: boolean;
  autoRotate?: boolean;
}) {
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 6, 4]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2, -2]} intensity={0.35} />
      <Float speed={1.2} rotationIntensity={0.05} floatIntensity={0.15}>
        <Character config={config} reacting={reacting} />
      </Float>
      <ContactShadows position={[0, -0.85, 0]} opacity={0.45} scale={4} blur={2.4} far={2} />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.85}
        autoRotate={autoRotate}
        autoRotateSpeed={1.4}
        target={[0, 0.15, 0]}
      />
      <Environment preset="city" />
    </>
  );
}

export interface AvatarShowcase3DProps {
  avatar?: string;
  avatarConfig?: AvatarConfigLike | null;
  size?: number;
  className?: string;
  autoRotate?: boolean;
  rankGlow?: string;
  interactive?: boolean;
  reacting?: boolean;
  showPlatform?: boolean;
  showHint?: boolean;
}

const AvatarShowcase3D: React.FC<AvatarShowcase3DProps> = ({
  avatarConfig,
  size = 280,
  className,
  autoRotate = true,
  rankGlow,
  interactive = true,
  reacting = false,
  showHint = true,
}) => {
  const config = useMemo<FullAvatarConfig>(() => {
    const base = { ...DEFAULT_AVATAR_CONFIG };
    if (avatarConfig && typeof avatarConfig === "object") {
      return { ...base, ...(avatarConfig as Partial<FullAvatarConfig>) };
    }
    return base;
  }, [avatarConfig]);

  const height = Math.max(220, size + 40);
  const glow = rankGlow || "hsl(var(--primary))";

  return (
    <div className={cn("relative flex flex-col items-center justify-center select-none", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[48%] h-[55%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-35"
        style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 70%)` }}
      />
      <div
        className="relative z-10 w-full overflow-hidden rounded-3xl"
        style={{ height, maxWidth: 360 }}
        role={interactive ? "img" : undefined}
        aria-label="3D avatar. Drag to orbit."
      >
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.6, 3.2], fov: 38 }}
          gl={{ antialias: true, alpha: true }}
          style={{ width: "100%", height: "100%", background: "transparent" }}
        >
          <Suspense fallback={null}>
            <Scene config={config} reacting={reacting} autoRotate={autoRotate && interactive} />
          </Suspense>
        </Canvas>
      </div>
      {showHint && (
        <p className="mt-2 text-[11px] font-medium tracking-wide text-muted-foreground/80">
          Drag to orbit · Real 3D avatar
        </p>
      )}
    </div>
  );
};

export default AvatarShowcase3D;
