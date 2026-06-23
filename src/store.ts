import * as THREE from 'three'

export type Bullet = {
  id: number
  position: THREE.Vector3
  direction: THREE.Vector3
  active: boolean
}

export const gameStore = {
  dinoHealth: 100,
  bullets: [] as Bullet[],
  bulletIdCounter: 0,
  currentAimDirection: new THREE.Vector3(0, 0, -1),
  
  // Sistem kapasitas peluru
  ammo: 30,
  maxAmmo: 30,
  isReloading: false,
  
  listeners: new Set<() => void>(),
  
  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  },
  
  emit() {
    this.listeners.forEach((fn) => fn())
  },
  
  shoot(position: THREE.Vector3, direction: THREE.Vector3) {
    if (this.dinoHealth <= 0 || this.isReloading || this.ammo <= 0) return // Tidak bisa tembak jika mati atau sedang reload
    
    this.bullets.push({
      id: this.bulletIdCounter++,
      position: position.clone(),
      direction: direction.clone().normalize(),
      active: true
    })
    
    // Kurangi peluru
    this.ammo--
    if (this.ammo <= 0) {
      this.isReloading = true
      // Auto reload setelah 2 detik
      setTimeout(() => {
        this.ammo = this.maxAmmo
        this.isReloading = false
        this.emit()
      }, 2000)
    }
    
    this.emit() // Trigger UI update (seperti tampilan sisa peluru)
  },
  
  damageDino(amount: number) {
    this.dinoHealth = Math.max(0, this.dinoHealth - amount)
    this.emit() // Memberitahu UI untuk update bar darah
  }
}
