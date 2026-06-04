# Technical Summary: Hydraulic Press Prototype

## 1. Environment & Module Architecture
*   **Vanilla ES Modules:** Instead of using a bundler like Webpack or Vite (which require Node.js/NPM), the project is structured as pure ES modules (`<script type="module">`). 
*   **Zero-Install Dependencies:** `Three.js` and `lil-gui` (the modern successor to `dat.GUI`) are imported directly via `jsdelivr` CDNs. This allows the app to run completely statelessly in the browser.
*   **Local Python Server:** To bypass strict CORS policies for ES modules, I wrote `serve.py` which uses Python's built-in `http.server`. I explicitly injected a registry fix (`mimetypes.add_type('application/javascript', '.js')`) to ensure your macOS environments serve `.js` files with the correct MIME type, which prevents silent browser blocking.

## 2. Input Logic (CPS Tracking)
*   I attached a global `keydown` event listener that pushes the `performance.now()` timestamp of every keystroke into an array. 
*   On every frame, a filter function discards timestamps older than 1000ms. The length of this array gives a hyper-accurate, real-time Keystrokes-Per-Second (CPS) value regardless of which keys are being pressed.

## 3. Physics & The "Mash" Mechanic
*   The `pressVelocityY` variable dynamically seeks a target velocity derived from the CPS (`-(cps * 1.5) * crushSpeedMultiplier`). 
*   I used a simple interpolation formula `pressVelocityY += (target - current) * friction * delta` to smoothly accelerate the press downward as you type, and instantly retract it back to the ceiling if your CPS drops to 0.

## 4. Collision & The "Morph" (Three.js)
*   **AABB Collision:** I used simple 1D Axis-Aligned Bounding Box math on the Y-axis. During the render loop, the code constantly checks if the bottom plane of the press (`position.y - height/2`) is less than or equal to the top plane of the phone.
*   **The Crush:** Upon intersection, the phone's `scale.y` is abruptly set to `0.05`. Because Three.js scales from the center of the mesh, I simultaneously mathematically re-position the phone slightly lower on the Y-axis so it stays flush with the floor, and lock the press's height to the top of the newly flattened phone.

## 5. Visual "Juice" (Camera Shake & Particles)
*   **Camera Shake:** I mapped a random `(x, y, z)` translation offset to the camera using a `currentShake` amplitude variable. This amplitude multiplies itself against a `cameraShakeDecay` coefficient (e.g. `0.9`) every frame, creating a smooth exponential decay back to rest.
*   **Particle Engine:** I built a lightweight array-based particle system. On collision, it spawns a set number of small emissive cubes (`MeshStandardMaterial`). Each particle gets a randomized outward radial trajectory (using `sine` and `cosine` for `x/z` axes) and an upward `y` burst. 
*   In the render loop, gravity is subtracted from their Y-velocity every frame `(velocity.y -= gravity * dt)`. When they hit the floor (`y < 0.05`), their Y-velocity is inverted and dampened to simulate a bounce.

## 6. Control Panel Integration
*   The `lil-gui` library points directly to a single `params` object in memory. Since variables like `params.gravity` and `params.crushSpeedMultiplier` are referenced natively in the `requestAnimationFrame` render loop, moving a slider instantly alters the game's math on the very next frame without any complex state management.
