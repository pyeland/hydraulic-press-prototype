import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GUI } from 'https://cdn.jsdelivr.net/npm/lil-gui@0.19/+esm';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333333);
scene.fog = new THREE.Fog(0x333333, 10, 50);

// Camera setup
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
const baseCameraPos = new THREE.Vector3(0, 8, 25);
camera.position.copy(baseCameraPos);
camera.lookAt(0, 2, 0);

// Renderer setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 2.5);
directionalLight.position.set(10, 20, 10);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.width = 1024;
directionalLight.shadow.mapSize.height = 1024;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 50;
const d = 10;
directionalLight.shadow.camera.left = -d;
directionalLight.shadow.camera.right = d;
directionalLight.shadow.camera.top = d;
directionalLight.shadow.camera.bottom = -d;
scene.add(directionalLight);

// Floor
const floorGeom = new THREE.PlaneGeometry(100, 100);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9, metalness: 0.1 });
const floor = new THREE.Mesh(floorGeom, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Phone Placeholder
const phoneWidth = 3;
const phoneHeight = 0.2;
const phoneDepth = 5;
const phoneGeom = new THREE.BoxGeometry(phoneWidth, phoneHeight, phoneDepth);
const phoneMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.2, metalness: 0.1 });
const phone = new THREE.Mesh(phoneGeom, phoneMat);
phone.position.y = phoneHeight / 2; 
phone.castShadow = true;
phone.receiveShadow = true;
scene.add(phone);

// Press Placeholder
const pressWidth = 5;
const pressHeight = 4;
const pressDepth = 5;
const pressGeom = new THREE.BoxGeometry(pressWidth, pressHeight, pressDepth);
const pressMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.4, metalness: 0.1 });
const press = new THREE.Mesh(pressGeom, pressMat);
const pressStartY = 10;
press.position.y = pressStartY;
press.castShadow = true;
press.receiveShadow = true;
scene.add(press);

// GUI Params
const params = {
    crushSpeedMultiplier: 2.0,
    cameraShakeIntensity: 1.0,
    cameraShakeDecay: 0.9,
    gravity: 30.0,
    sparkCount: 150,
    particleVelocity: 15.0,
    reset: () => resetSimulation()
};

const gui = new GUI({ title: "Director's Control Panel" });
gui.add(params, 'crushSpeedMultiplier', 0.1, 10.0).name('Crush Speed Mult');
gui.add(params, 'cameraShakeIntensity', 0.1, 5.0).name('Shake Amplitude');
gui.add(params, 'cameraShakeDecay', 0.8, 0.99).name('Shake Decay');
gui.add(params, 'gravity', 5.0, 100.0).name('Gravity');
gui.add(params, 'sparkCount', 10, 1000).step(1).name('Spark Count');
gui.add(params, 'particleVelocity', 1.0, 50.0).name('Particle Velocity');
gui.add(params, 'reset').name('Reset Scenario');

// CPS Tracking
let keystrokes = [];
const CPS_WINDOW = 1000;
window.addEventListener('keydown', (e) => {
    if (!e.repeat) {
        keystrokes.push(performance.now());
    }
});
function getCPS(now) {
    keystrokes = keystrokes.filter(t => now - t < CPS_WINDOW);
    return keystrokes.length;
}

// Particle System
let particles = [];
const particleGeom = new THREE.BoxGeometry(0.1, 0.1, 0.1);
const particleMat = new THREE.MeshStandardMaterial({ 
    color: 0xffaa00, 
    emissive: 0xff5500,
    emissiveIntensity: 1
});

function spawnParticles(impactPoint, impactVelocity = 10.0) {
    // Spark count scales with smash intensity
    const count = Math.floor(params.sparkCount * (1.0 + impactVelocity * 0.05));
    for (let i = 0; i < count; i++) {
        const p = new THREE.Mesh(particleGeom, particleMat);
        
        // Sparks ONLY originate exactly from the contact point
        p.position.copy(impactPoint);
        
        const angle = Math.random() * Math.PI * 2;
        // Spark velocity scales with smash intensity
        const speed = (Math.random() * 0.5 + 0.5) * params.particleVelocity * (1.0 + impactVelocity * 0.02);
        const upward = (Math.random() * 0.5 + 0.5) * params.particleVelocity * (1.0 + impactVelocity * 0.02);
        
        p.userData = {
            velocity: new THREE.Vector3(
                Math.cos(angle) * speed,
                upward,
                Math.sin(angle) * speed
            ),
            life: 1.0 + Math.random() * 1.0
        };
        p.castShadow = true;
        scene.add(p);
        particles.push(p);
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.userData.velocity.y -= params.gravity * dt;
        p.position.addScaledVector(p.userData.velocity, dt);
        p.userData.life -= dt;
        
        if (p.position.y < 0.05) {
            p.position.y = 0.05;
            p.userData.velocity.y *= -0.3; // bounce
            p.userData.velocity.x *= 0.8; // friction
            p.userData.velocity.z *= 0.8;
        }
        
        if (p.userData.life <= 0) {
            scene.remove(p);
            particles.splice(i, 1);
        } else {
            p.scale.setScalar(p.userData.life);
        }
    }
}

// Camera Shake
let currentShake = 0;
function updateCameraShake() {
    if (currentShake > 0.01) {
        const offsetX = (Math.random() - 0.5) * currentShake;
        const offsetY = (Math.random() - 0.5) * currentShake;
        const offsetZ = (Math.random() - 0.5) * currentShake;
        camera.position.set(
            baseCameraPos.x + offsetX,
            baseCameraPos.y + offsetY,
            baseCameraPos.z + offsetZ
        );
        currentShake *= params.cameraShakeDecay;
    } else {
        camera.position.copy(baseCameraPos);
        currentShake = 0;
    }
    camera.lookAt(0, 2, 0);
}

// ==========================================
// NEW PHYSICS & STATE MACHINE
// ==========================================

let pressVelocityY = 0;
let pressBounceTimer = 0;

let phoneVelocity = new THREE.Vector3(0,0,0);
let phoneAngularVelocity = new THREE.Vector3(0,0,0);
let phoneScale = new THREE.Vector3(1, 1, 1);

// Splinters
let splinters = [];
const splinterGeom = new THREE.BoxGeometry(0.3, 0.3, 0.3);
const splinterMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.2, metalness: 0.1 });

function spawnSplinters(impactPoint, impactVelocity = 10.0) {
    // Splinter count scales with smash intensity (more debris over time)
    const baseCount = Math.floor(Math.random() * 5) + 5;
    const extraCount = Math.floor(impactVelocity * 0.5);
    const count = baseCount + extraCount;
    
    for (let i = 0; i < count; i++) {
        const s = new THREE.Mesh(splinterGeom, splinterMat);
        s.position.copy(impactPoint);
        
        // Spread across phone surface
        s.position.x += (Math.random() - 0.5) * phoneWidth * phoneScale.x;
        s.position.z += (Math.random() - 0.5) * phoneDepth * phoneScale.z;
        
        // Size varies from tiny dust to large chunks
        const scale = Math.random() * 0.5 + 0.1;
        s.scale.set(scale, scale, scale);
        
        const angle = Math.random() * Math.PI * 2;
        // Speed of splinters also scales with smash
        const speed = Math.random() * (5 + impactVelocity * 0.5);
        
        s.userData = {
            velocity: new THREE.Vector3(
                Math.cos(angle) * speed,
                Math.random() * (5 + impactVelocity * 0.3), // Upward pop
                Math.sin(angle) * speed
            ),
            angularVelocity: new THREE.Vector3(
                (Math.random() - 0.5) * 30,
                (Math.random() - 0.5) * 30,
                (Math.random() - 0.5) * 30
            )
        };
        s.castShadow = true;
        s.receiveShadow = true;
        scene.add(s);
        splinters.push(s); // Permanent debris
    }
}

function updateSplinters(dt) {
    for (let i = 0; i < splinters.length; i++) {
        const s = splinters[i];
        if (s.userData.velocity.lengthSq() > 0.01) {
            s.userData.velocity.y -= params.gravity * dt;
            s.position.addScaledVector(s.userData.velocity, dt);
            
            s.rotation.x += s.userData.angularVelocity.x * dt;
            s.rotation.y += s.userData.angularVelocity.y * dt;
            s.rotation.z += s.userData.angularVelocity.z * dt;
            
            // Floor collision
            if (s.position.y < 0.15 * s.scale.y) {
                s.position.y = 0.15 * s.scale.y;
                if (s.userData.velocity.y < 0) {
                    s.userData.velocity.y *= -0.4;
                    if (Math.abs(s.userData.velocity.y) < 1.0) {
                        s.userData.velocity.y = 0;
                    }
                }
                s.userData.velocity.x *= 0.6; // friction
                s.userData.velocity.z *= 0.6;
                s.userData.angularVelocity.multiplyScalar(0.6);
            }
        }
    }
}

function triggerImpact(impactPoint, impactVelocity) {
    // Camera shake scales with impact velocity
    currentShake = params.cameraShakeIntensity * (1.0 + impactVelocity * 0.05);
    
    // 1. Splinter / Crumple the phone
    phoneScale.x = Math.max(0.1, phoneScale.x * 0.95);
    phoneScale.y = Math.max(0.05, phoneScale.y * 0.85); 
    phoneScale.z = Math.max(0.1, phoneScale.z * 0.95);
    phone.scale.copy(phoneScale);
    
    // 2. Pop the phone up and give it some spin (hard object bouncing)
    phoneVelocity.y = 5.0 + (impactVelocity * 0.2); 
    phoneVelocity.x = (Math.random() - 0.5) * (impactVelocity * 0.2);
    phoneVelocity.z = (Math.random() - 0.5) * (impactVelocity * 0.2);
    
    phoneAngularVelocity.x = (Math.random() - 0.5) * (10.0 + impactVelocity * 0.5);
    phoneAngularVelocity.y = (Math.random() - 0.5) * (10.0 + impactVelocity * 0.5);
    phoneAngularVelocity.z = (Math.random() - 0.5) * (10.0 + impactVelocity * 0.5);
    
    // 3. Spawn visual effects
    spawnParticles(impactPoint, impactVelocity);
    spawnSplinters(impactPoint, impactVelocity);
}

function resetSimulation() {
    pressVelocityY = 0;
    pressBounceTimer = 0;
    press.position.y = pressStartY;
    
    phoneScale.set(1, 1, 1);
    phone.scale.copy(phoneScale);
    phone.position.set(0, phoneHeight / 2, 0);
    phone.rotation.set(0, 0, 0);
    phoneVelocity.set(0, 0, 0);
    phoneAngularVelocity.set(0, 0, 0);
    
    currentShake = 0;
    particles.forEach(p => scene.remove(p));
    particles = [];
    splinters.forEach(s => scene.remove(s));
    splinters = [];
    keystrokes = [];
}

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    const now = performance.now();
    const cps = getCPS(now);
    
    // Press Physics
    if (pressBounceTimer > 0) {
        pressBounceTimer -= dt;
    }

    let pressForce = 0;
    if (cps > 0 && pressBounceTimer <= 0) {
        // Downward force from mashing
        pressForce = - (cps * 6.0) * params.crushSpeedMultiplier;
        pressVelocityY *= 0.95; // terminal velocity damping
    } else if (cps === 0) {
        // Return to start position smoothly
        pressForce = (pressStartY - press.position.y) * 15.0;
        pressVelocityY *= 0.8; // High friction so it settles at the top
    } else if (cps > 0 && pressBounceTimer > 0) {
        // Mashing during a bounce: apply normal gravity so it curves back down for the next strike
        pressForce = -40.0; 
    }
    
    pressVelocityY += pressForce * dt;
    press.position.y += pressVelocityY * dt;
    
    if (press.position.y > pressStartY) {
        press.position.y = pressStartY;
        if (pressVelocityY > 0) pressVelocityY = 0;
    }
    
    // Collision Detection
    const pressBottom = press.position.y - pressHeight / 2;
    const phoneTop = phone.position.y + (phoneHeight * phoneScale.y) / 2;
    
    if (pressBottom <= phoneTop && pressVelocityY < 0) {
        // Record impact velocity before changing it
        const impactVelocity = -pressVelocityY;
        
        // Snap perfectly
        press.position.y = phoneTop + pressHeight / 2; 
        
        // Bounce the press based on physics
        pressVelocityY = Math.max(8.0, impactVelocity * 0.4); 
        pressBounceTimer = 0.15; // 150ms of forced upward travel before mashing overrides
        
        // Contact point for sparks
        const impactPoint = new THREE.Vector3(phone.position.x, phoneTop, phone.position.z);
        triggerImpact(impactPoint, impactVelocity);
    }
    
    // Phone Physics Update
    phoneVelocity.y -= params.gravity * dt;
    phone.position.addScaledVector(phoneVelocity, dt);
    
    phone.rotation.x += phoneAngularVelocity.x * dt;
    phone.rotation.y += phoneAngularVelocity.y * dt;
    phone.rotation.z += phoneAngularVelocity.z * dt;
    
    // Floor collision for phone
    const currentPhoneHeight = phoneHeight * phoneScale.y;
    if (phone.position.y <= currentPhoneHeight / 2 + 0.05) {
        phone.position.y = currentPhoneHeight / 2 + 0.05;
        
        if (phoneVelocity.y < 0) {
            phoneVelocity.y *= -0.5; // bounce
            if (Math.abs(phoneVelocity.y) < 1.0) phoneVelocity.y = 0;
        }
        
        phoneVelocity.x *= 0.8; // friction
        phoneVelocity.z *= 0.8;
        phoneAngularVelocity.multiplyScalar(0.8);
        
        // Spring rotation back toward flat
        phone.rotation.x += (0 - phone.rotation.x) * 8 * dt;
        phone.rotation.z += (0 - phone.rotation.z) * 8 * dt;
    }
    
    // Boundaries to prevent phone from flying off screen
    if (Math.abs(phone.position.x) > 10) {
        phone.position.x = Math.sign(phone.position.x) * 10;
        phoneVelocity.x *= -0.5;
    }
    if (Math.abs(phone.position.z) > 10) {
        phone.position.z = Math.sign(phone.position.z) * 10;
        phoneVelocity.z *= -0.5;
    }
    
    updateParticles(dt);
    updateSplinters(dt);
    updateCameraShake();
    
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
