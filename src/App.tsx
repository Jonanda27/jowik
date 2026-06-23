import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, useGLTF, useAnimations } from '@react-three/drei'
import { EffectComposer, Outline, Selection, Select } from '@react-three/postprocessing'
import { useEffect, useRef, useState, useMemo } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { WorldEnvironment } from './World'
import { gameStore } from './store'

function BulletsManager() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((_, delta) => {
    if (!meshRef.current) return
    const speed = 60 * delta // Peluru sangat cepat
    let count = 0
    
    for (let i = 0; i < gameStore.bullets.length; i++) {
      const b = gameStore.bullets[i]
      if (!b.active) continue
      
      b.position.addScaledVector(b.direction, speed)
      
      // Deteksi tabrakan dengan Dino raksasa (posisi x=0, z=-80, tinggi 0-80)
      if (b.position.x > -25 && b.position.x < 25 &&
          b.position.y > 0 && b.position.y < 90 &&
          b.position.z > -100 && b.position.z < -60) {
        b.active = false
        gameStore.damageDino(5) // Kurangi darah 5% per tembakan
        continue
      }
      
      // Hapus peluru jika sudah terlalu jauh
      if (b.position.length() > 400) {
        b.active = false
        continue
      }
      
      dummy.position.copy(b.position)
      dummy.scale.set(0.4, 0.4, 0.4) // Ukuran peluru
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(count, dummy.matrix)
      count++
    }
    
    meshRef.current.count = count
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 200]}>
      <sphereGeometry args={[1, 16, 16]} />
      {/* Warna kuning menyala tanpa terpengaruh bayangan/cahaya */}
      <meshBasicMaterial color="#ffea00" toneMapped={false} />
    </instancedMesh>
  )
}

function usePlayerControls() {
  const [movement, setMovement] = useState({
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    run: false,
  })

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': setMovement((m) => ({ ...m, forward: true })); break
        case 'KeyS':
        case 'ArrowDown': setMovement((m) => ({ ...m, backward: true })); break
        case 'KeyA':
        case 'ArrowLeft': setMovement((m) => ({ ...m, left: true })); break
        case 'KeyD':
        case 'ArrowRight': setMovement((m) => ({ ...m, right: true })); break
        case 'Space': setMovement((m) => ({ ...m, jump: true })); break
        case 'ShiftLeft':
        case 'ShiftRight': setMovement((m) => ({ ...m, run: true })); break
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': setMovement((m) => ({ ...m, forward: false })); break
        case 'KeyS':
        case 'ArrowDown': setMovement((m) => ({ ...m, backward: false })); break
        case 'KeyA':
        case 'ArrowLeft': setMovement((m) => ({ ...m, left: false })); break
        case 'KeyD':
        case 'ArrowRight': setMovement((m) => ({ ...m, right: false })); break
        case 'Space': setMovement((m) => ({ ...m, jump: false })); break
        case 'ShiftLeft':
        case 'ShiftRight': setMovement((m) => ({ ...m, run: false })); break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('keyup', handleKeyUp)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  return movement
}

function PlayerCharacter({ controlsRef }: { controlsRef: React.RefObject<OrbitControlsImpl | null> }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF('/Soldier.glb')
  const { actions } = useAnimations(animations, group)
  
  const { forward, backward, left, right, jump, run } = usePlayerControls()
  const [currentAction, setCurrentAction] = useState('Idle')

  const velocityY = useRef(0)
  const gravity = -15
  const jumpForce = 6
  const previousTarget = useRef(new THREE.Vector3(0, 1, 0))

  useEffect(() => {
    const handleShoot = (e: MouseEvent | KeyboardEvent) => {
      // Bisa ditembak dengan Klik Kiri (button 0) ATAU menekan tombol 'F'
      const isMouseClick = e.type === 'mousedown' && (e as MouseEvent).button === 0
      const isKeyPress = e.type === 'keydown' && (e as KeyboardEvent).code === 'KeyF'
      
      if (!isMouseClick && !isKeyPress) return
      if (!group.current) return
      
      const firePos = new THREE.Vector3().copy(group.current.position)
      firePos.y += 1.3
      
      // Mengambil arah bidikan dari sudut pandang kamera (Third Person Shooter)
      const fireDir = gameStore.currentAimDirection.clone()
      
      gameStore.shoot(firePos, fireDir)
    }

    window.addEventListener('mousedown', handleShoot)
    window.addEventListener('keydown', handleShoot)
    return () => {
      window.removeEventListener('mousedown', handleShoot)
      window.removeEventListener('keydown', handleShoot)
    }
  }, [])

  useEffect(() => {
    scene.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) {
        const mesh = object as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        
        // Ubah material standar robot menjadi Toon Material agar bergaya anime
        if (mesh.material) {
          const oldMat = mesh.material as THREE.MeshStandardMaterial
          mesh.material = new THREE.MeshToonMaterial({
            color: oldMat.color,
            map: oldMat.map,
          })
        }
      }
    })
  }, [scene])

  useEffect(() => {
    if (actions) {
      // Coba jalankan animasi sesuai state, atau fallback ke animasi pertama yang ada
      let action = actions[currentAction]
      if (!action && Object.keys(actions).length > 0) {
        action = actions[Object.keys(actions)[0]]
      }

      if (action) {
        action.reset().fadeIn(0.2).play()
        
        if (currentAction === 'Jump') {
          action.setLoop(THREE.LoopOnce, 1)
          action.clampWhenFinished = true
        } else {
          action.setLoop(THREE.LoopRepeat, Infinity)
        }

        return () => { action.fadeOut(0.2) }
      }
    }
  }, [currentAction, actions])

  const walkDirection = new THREE.Vector3()
  const rotateAngle = new THREE.Vector3(0, 1, 0)
  const rotateQuarternion = new THREE.Quaternion()
  
  useFrame((state, delta) => {
    if (!group.current) return

    const isMoving = forward || backward || left || right
    const isGrounded = group.current.position.y <= 0
    
    if (jump && isGrounded) velocityY.current = jumpForce

    velocityY.current += gravity * delta
    group.current.position.y += velocityY.current * delta

    if (group.current.position.y <= 0) {
      group.current.position.y = 0
      velocityY.current = 0
    }

    let nextAction = 'Idle'
    if (!isGrounded) nextAction = 'Jump'
    else if (isMoving) nextAction = run ? 'Run' : 'Walk'
    
    if (currentAction !== nextAction) setCurrentAction(nextAction)

    if (isMoving) {
      // Kecepatan lari (10) dan jalan (4)
      const velocity = (run ? 10 : 4) * delta
      walkDirection.set(0, 0, 0)
      const cameraYRotation = Math.atan2(
        state.camera.position.x - group.current.position.x,
        state.camera.position.z - group.current.position.z
      )

      if (forward) {
        walkDirection.x += Math.sin(cameraYRotation + Math.PI)
        walkDirection.z += Math.cos(cameraYRotation + Math.PI)
      }
      if (backward) {
        walkDirection.x += Math.sin(cameraYRotation)
        walkDirection.z += Math.cos(cameraYRotation)
      }
      if (left) {
        walkDirection.x += Math.sin(cameraYRotation - Math.PI / 2)
        walkDirection.z += Math.cos(cameraYRotation - Math.PI / 2)
      }
      if (right) {
        walkDirection.x += Math.sin(cameraYRotation + Math.PI / 2)
        walkDirection.z += Math.cos(cameraYRotation + Math.PI / 2)
      }

      walkDirection.normalize()
      // Tambahkan Math.PI (180 derajat) karena model Soldier menghadap ke arah yang berlawanan dari sumbu Z bawaan
      const angle = Math.atan2(walkDirection.x, walkDirection.z) + Math.PI
      rotateQuarternion.setFromAxisAngle(rotateAngle, angle)
      group.current.quaternion.slerp(rotateQuarternion, 0.2)
      group.current.position.addScaledVector(walkDirection, velocity)
    }

    const currentTarget = new THREE.Vector3(
      group.current.position.x,
      group.current.position.y + 1,
      group.current.position.z
    )

    const diff = new THREE.Vector3().subVectors(currentTarget, previousTarget.current)
    state.camera.position.add(diff)
    previousTarget.current.copy(currentTarget)

    // Simpan arah pandang kamera secara global agar tembakan selalu akurat ke depan layar
    const aimDir = new THREE.Vector3().subVectors(group.current.position, state.camera.position)
    aimDir.y = 0
    aimDir.normalize()
    gameStore.currentAimDirection.copy(aimDir)

    if (controlsRef.current) {
      controlsRef.current.target.copy(currentTarget)
      controlsRef.current.update()
    }
  })

  return (
    <group ref={group} position={[0, 0, 0]} dispose={null}>
      <primitive object={scene} scale={[1.5, 1.5, 1.5]} position={[0, 0, 0]} />
    </group>
  )
}

function AmmoHUD() {
  const [ammo, setAmmo] = useState(30)
  const [isReloading, setIsReloading] = useState(false)

  useEffect(() => {
    // Sinkronisasi dengan status gameStore
    const unsubscribe = gameStore.subscribe(() => {
      setAmmo(gameStore.ammo)
      setIsReloading(gameStore.isReloading)
    })
    // Panggil sekali untuk memastikan state awal sama dengan store
    setAmmo(gameStore.ammo)
    setIsReloading(gameStore.isReloading)
    return () => {
      unsubscribe()
    }
  }, [])

  return (
    <div style={{
      position: 'absolute',
      bottom: '30px',
      right: '30px',
      color: isReloading ? '#ff3333' : '#ffea00',
      fontFamily: 'monospace',
      fontSize: '28px',
      fontWeight: 'bold',
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      padding: '10px 20px',
      borderRadius: '8px',
      border: `2px solid ${isReloading ? '#ff3333' : '#ffea00'}`,
      textShadow: '2px 2px 0px #000',
      pointerEvents: 'none',
      userSelect: 'none',
      zIndex: 1000
    }}>
      {isReloading ? 'RELOADING...' : `AMMO: ${ammo} / 30`}
    </div>
  )
}

function App() {
  const controlsRef = useRef<OrbitControlsImpl>(null)

  return (
    <div className="canvas-container" style={{ position: 'relative', width: '100vw', height: '100vh' }} onContextMenu={(e) => e.preventDefault()}>
      <Canvas shadows camera={{ position: [0, 3, 7], fov: 50 }}>
        {/* Mengganti langit realistis dengan warna solid tosca ala komik */}
        <color attach="background" args={['#63b5b1']} />
        
        {/* Pencahayaan keras untuk efek toon shader */}
        <ambientLight intensity={0.8} />
        <directionalLight 
          position={[20, 30, 10]} 
          intensity={1.5} 
          castShadow 
          shadow-mapSize={[2048, 2048]}
        />

        <Selection>
          <EffectComposer autoClear={false}>
            {/* Outline Hitam Tebal di sekitar karakter dan dunia */}
            <Outline blur visibleEdgeColor={0x000000} hiddenEdgeColor={0x000000} edgeStrength={50} width={2000} />
          </EffectComposer>
          
          <Select enabled>
            <PlayerCharacter controlsRef={controlsRef} />
            <BulletsManager />
            <WorldEnvironment />
          </Select>
        </Selection>

        <OrbitControls 
          ref={controlsRef}
          makeDefault 
          enablePan={true}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={2}
          maxDistance={25}
        />
      </Canvas>
      
      {/* Tampilan Sisa Peluru UI (Heads Up Display) */}
      <AmmoHUD />
    </div>
  )
}

export default App
