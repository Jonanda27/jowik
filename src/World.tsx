import { useMemo, useState, useEffect } from 'react'
import * as THREE from 'three'
import { useGLTF, Clone, Html } from '@react-three/drei'
import { gameStore } from './store'

// Komponen Bos Dinosaurus dengan Bar Darah
function DinosaurBoss({ position, rotation, scale, scene }: any) {
  const [health, setHealth] = useState(100)

  useEffect(() => {
    // Langganan pembaruan dari gameStore
    const unsubscribe = gameStore.subscribe(() => {
      setHealth(gameStore.dinoHealth)
    })
    return () => {
      unsubscribe()
    }
  }, [])

  if (health <= 0) {
    return null // Dinosaurus mati dan menghilang
  }

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Clone object={scene} castShadow receiveShadow />
      
      {/* Bar Darah 2D yang melayang di koordinat 3D tepat di atas kepalanya */}
      <Html position={[0, 4, 0]} center>
        <div style={{
          width: '150px',
          height: '15px',
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          border: '2px solid white',
          borderRadius: '10px',
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${health}%`,
            height: '100%',
            backgroundColor: '#ff2a2a',
            transition: 'width 0.2s ease-out'
          }} />
        </div>
      </Html>
    </group>
  )
}

// Komponen 3D Rumpun Rumput (beberapa helai rumput menyilang)
function GrassTuft({ position, scale, rotationY }: any) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={[scale, scale, scale]}>
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, 0.2]} castShadow receiveShadow>
        <coneGeometry args={[0.05, 1, 3]} />
        <meshToonMaterial color="#68a85e" />
      </mesh>
      <mesh position={[0.15, 0.4, 0.1]} rotation={[0.2, 0.5, 0.5]} castShadow receiveShadow>
        <coneGeometry args={[0.04, 0.8, 3]} />
        <meshToonMaterial color="#558a4d" />
      </mesh>
      <mesh position={[-0.15, 0.3, -0.1]} rotation={[-0.1, -0.5, -0.4]} castShadow receiveShadow>
        <coneGeometry args={[0.04, 0.6, 3]} />
        <meshToonMaterial color="#7cc970" />
      </mesh>
    </group>
  )
}

export function WorldEnvironment() {
  const { scene: houseScene } = useGLTF('/LittlestTokyo.glb')
  const { scene: flowerScene } = useGLTF('/Flower.glb')
  const { scene: trexScene } = useGLTF('/T-REX-animated.glb')

  const [roadTexture, grassTexture] = useMemo(() => {
    const roadCanvas = document.createElement('canvas')
    roadCanvas.width = 512
    roadCanvas.height = 512
    const ctx = roadCanvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#2c2e33'
      ctx.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 20000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#1f2024' : '#383b42'
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(240, 0, 32, 150)
      ctx.fillRect(240, 256, 32, 150)
    }
    const rTex = new THREE.CanvasTexture(roadCanvas)
    rTex.wrapS = THREE.RepeatWrapping
    rTex.wrapT = THREE.RepeatWrapping
    rTex.repeat.set(1, 40)
    rTex.magFilter = THREE.NearestFilter

    const grassCanvas = document.createElement('canvas')
    grassCanvas.width = 256
    grassCanvas.height = 256
    const gCtx = grassCanvas.getContext('2d')
    if (gCtx) {
      gCtx.fillStyle = '#4c6e50'
      gCtx.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 5000; i++) {
        gCtx.fillStyle = Math.random() > 0.5 ? '#436147' : '#557a5a'
        gCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3)
      }
    }
    const gTex = new THREE.CanvasTexture(grassCanvas)
    gTex.wrapS = THREE.RepeatWrapping
    gTex.wrapT = THREE.RepeatWrapping
    gTex.repeat.set(50, 50)

    return [rTex, gTex]
  }, [])

  const dinosaurs = useMemo(() => {
    const items = []
    // Hanya 1 ekor dinosaurus raksasa di tengah jalan (di depan karakter)
    const x = 0 // Tepat di tengah jalan aspal
    const z = -80 // Agak jauh di depan karakter agar tidak tertimpa saat mulai
    
    const scaleVal = 40 // Ukuran T-Rex bergaya Godzilla, melampaui ukuran gedung
    const rotationY = Math.PI // Diputar agar menghadap ke arah pemain
    
    items.push({ x, z, scale: [scaleVal, scaleVal, scaleVal], rotation: [0, rotationY, 0] })
    
    return items
  }, [])

  const grassTufts = useMemo(() => {
    const items = []
    for (let i = 0; i < 500; i++) {
      let x = (Math.random() - 0.5) * 300
      if (Math.abs(x) < 12) {
        x = x > 0 ? x + 12 : x - 12
      }
      const z = (Math.random() - 0.5) * 340
      
      const scale = 0.5 + Math.random() * 1.2
      const rotationY = Math.random() * Math.PI
      
      items.push({ x, z, scale, rotationY })
    }
    return items
  }, [])

  const flowers = useMemo(() => {
    const items = []
    for (let i = 0; i < 300; i++) {
      // Taruh bunga di rerumputan secara acak
      let x = (Math.random() - 0.5) * 300
      // Hindari menaruh bunga di tengah jalan raya (X antara -12 dan 12)
      if (Math.abs(x) < 12) {
        x = x > 0 ? x + 12 : x - 12
      }
      const z = (Math.random() - 0.5) * 340
      
      const scaleVal = 1 + Math.random() * 2 // Bunga ukuran bervariasi
      const rotationY = Math.random() * Math.PI * 2
      
      items.push({ x, z, scale: [scaleVal, scaleVal, scaleVal], rotation: [0, rotationY, 0] })
    }
    return items
  }, [])

  const houses = useMemo(() => {
    const items = []
    // Tambah jumlahnya menjadi 10 blok agar jalannya terasa padat
    for (let i = 0; i < 10; i++) {
      const isRightSide = i % 2 === 0
      
      // Jarak dari tengah jalan
      const x = isRightSide ? 35 : -35
      
      // Kurangi jarak Z drastis (dari 200 menjadi 65) agar bangunan-bangunan raksasa ini saling berdampingan rapat
      const z = -130 + Math.floor(i / 2) * 65
      
      const rotationY = isRightSide ? -Math.PI / 2 : Math.PI / 2
      
      items.push({ 
        x, z, scale: [0.12, 0.12, 0.12], 
        rotation: [0, rotationY, 0]
      })
    }
    return items
  }, [])

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[350, 350]} />
        <meshToonMaterial map={grassTexture} /> 
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[20, 350]} />
        <meshToonMaterial map={roadTexture} />
      </mesh>

      {houses.map((h, i) => (
        <group key={`house-group-${i}`} position={[h.x, 0, h.z]} rotation={h.rotation as any} scale={h.scale as any}>
          {/* Tidak di-inject warna agar tekstur asli modelnya terlihat */}
          <Clone object={houseScene} castShadow receiveShadow />
        </group>
      ))}

      {/* Render Bunga-bunga realistis yang tersebar */}
      {flowers.map((f, i) => (
        <group key={`flower-${i}`} position={[f.x, 0, f.z]} rotation={f.rotation as any} scale={f.scale as any}>
          <Clone object={flowerScene} castShadow receiveShadow />
        </group>
      ))}

      {/* Render Rumpun Rumput 3D */}
      {grassTufts.map((g, i) => (
        <GrassTuft key={`grass-${i}`} position={[g.x, 0, g.z]} scale={g.scale} rotationY={g.rotationY} />
      ))}

      {/* Render Dinosaurus */}
      {dinosaurs.map((d, i) => (
        <DinosaurBoss 
          key={`trex-${i}`} 
          position={[d.x, 0, d.z]} 
          rotation={d.rotation} 
          scale={d.scale} 
          scene={trexScene} 
        />
      ))}
    </group>
  )
}
