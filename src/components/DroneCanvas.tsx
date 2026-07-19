import React, { useEffect, useRef } from 'react';
import { 
  Engine, Scene, Vector3, Color3, Color4, StandardMaterial, 
  MeshBuilder, HemisphericLight, DirectionalLight, ArcRotateCamera, 
  Quaternion, ParticleSystem, Texture, TransformNode, PointerEventTypes,
  Mesh, LinesMesh, ActionManager
} from '@babylonjs/core';
import { DroneState, WindConfig, DroneCustomization, Mpu6050Data } from '../types';

interface DroneCanvasProps {
  droneState: DroneState;
  mpuData: Mpu6050Data;
  wind: WindConfig;
  customization: DroneCustomization;
  testStand: boolean;
  tickSimulation: (dt: number) => void;
  startDragInteraction: () => void;
  updateDragInteraction: (roll: number, pitch: number) => void;
  endDragInteraction: () => void;
  isDragging: () => boolean;
}

export const DroneCanvas: React.FC<DroneCanvasProps> = ({
  droneState,
  mpuData,
  wind,
  customization,
  testStand,
  tickSimulation,
  startDragInteraction,
  updateDragInteraction,
  endDragInteraction,
  isDragging,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const droneNodeRef = useRef<TransformNode | null>(null);
  const standNodeRef = useRef<TransformNode | null>(null);
  const windParticlesRef = useRef<ParticleSystem | null>(null);

  // Materials refs for live customization
  const frameMatRef = useRef<StandardMaterial | null>(null);
  const propMatRef = useRef<StandardMaterial | null>(null);
  const ledMatRef = useRef<StandardMaterial | null>(null);

  // Propellers rotation meshes
  const propMeshesRef = useRef<Mesh[]>([]);

  // Drag interaction trackers
  const isPointerDownRef = useRef(false);
  const initialPointerPosRef = useRef({ x: 0, y: 0 });
  const initialDroneAnglesRef = useRef({ roll: 0, pitch: 0 });

  // Stable refs to prevent stale closures and unnecessary re-initialization of the 3D Engine
  const droneStateRef = useRef(droneState);
  const mpuDataRef = useRef(mpuData);
  const customizationRef = useRef(customization);
  const tickSimulationRef = useRef(tickSimulation);
  const startDragInteractionRef = useRef(startDragInteraction);
  const updateDragInteractionRef = useRef(updateDragInteraction);
  const endDragInteractionRef = useRef(endDragInteraction);
  const isDraggingRef = useRef(isDragging);

  // Synchronously update refs on every render
  droneStateRef.current = droneState;
  mpuDataRef.current = mpuData;
  customizationRef.current = customization;
  tickSimulationRef.current = tickSimulation;
  startDragInteractionRef.current = startDragInteraction;
  updateDragInteractionRef.current = updateDragInteraction;
  endDragInteractionRef.current = endDragInteraction;
  isDraggingRef.current = isDragging;

  // Update customization live
  useEffect(() => {
    if (frameMatRef.current) {
      frameMatRef.current.diffuseColor = Color3.FromHexString(customization.frameColor);
    }
    if (propMatRef.current) {
      propMatRef.current.diffuseColor = Color3.FromHexString(customization.propellerColor);
    }
    if (ledMatRef.current) {
      ledMatRef.current.emissiveColor = Color3.FromHexString(customization.ledColor);
      ledMatRef.current.diffuseColor = Color3.FromHexString(customization.ledColor);
    }
  }, [customization]);

  // Handle test stand visibility
  useEffect(() => {
    if (standNodeRef.current) {
      standNodeRef.current.setEnabled(testStand);
    }
  }, [testStand]);

  // Handle Wind Particle System updates
  useEffect(() => {
    const system = windParticlesRef.current;
    if (!system) return;

    if (wind.intensity === 0) {
      system.stop();
    } else {
      if (!system.isStarted()) {
        system.start();
      }
      
      // Calculate wind direction vector in global space (X-Z plane)
      const rad = (wind.direction * Math.PI) / 180;
      const windX = Math.sin(rad);
      const windZ = Math.cos(rad);

      // Map intensity to speed and rate
      system.direction1 = new Vector3(windX - 0.2, -0.05, windZ - 0.2);
      system.direction2 = new Vector3(windX + 0.2, 0.05, windZ + 0.2);
      
      system.minSpeed = wind.intensity * 0.8;
      system.maxSpeed = wind.intensity * 1.5;
      
      system.emitRate = wind.intensity * 30;
    }
  }, [wind]);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize Babylon Engine and Scene
    const engine = new Engine(canvasRef.current, true, { preserveDrawingBuffer: true, stencil: true });
    const scene = new Scene(engine);
    sceneRef.current = scene;

    // Background color - beautiful dark ambient gray
    scene.clearColor = new Color4(0.08, 0.09, 0.12, 1.0);

    // Create Camera
    const camera = new ArcRotateCamera(
      'camera1',
      -Math.PI / 4,
      Math.PI / 3,
      3.8, // radius
      new Vector3(0, 1.3, 0), // target
      scene
    );
    camera.attachControl(canvasRef.current, true);
    camera.lowerRadiusLimit = 1.5;
    camera.upperRadiusLimit = 10;
    camera.wheelPrecision = 40;

    // Create Lights
    const hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.55;
    hemiLight.groundColor = new Color3(0.15, 0.15, 0.2);

    const dirLight = new DirectionalLight('dirLight', new Vector3(-1, -2, -1), scene);
    dirLight.position = new Vector3(3, 6, 3);
    dirLight.intensity = 0.75;

    // --- MATERIALS SETUP ---
    const frameMat = new StandardMaterial('frameMat', scene);
    frameMat.diffuseColor = Color3.FromHexString(customization.frameColor);
    frameMat.specularColor = new Color3(0.3, 0.3, 0.3);
    frameMat.specularPower = 32;
    frameMatRef.current = frameMat;

    const propMat = new StandardMaterial('propMat', scene);
    propMat.diffuseColor = Color3.FromHexString(customization.propellerColor);
    propMat.specularColor = new Color3(0.4, 0.4, 0.4);
    propMatRef.current = propMat;

    const ledMat = new StandardMaterial('ledMat', scene);
    ledMat.diffuseColor = Color3.FromHexString(customization.ledColor);
    ledMat.emissiveColor = Color3.FromHexString(customization.ledColor);
    ledMatRef.current = ledMat;

    const metalMat = new StandardMaterial('metalMat', scene);
    metalMat.diffuseColor = new Color3(0.6, 0.6, 0.65);
    metalMat.specularColor = new Color3(0.8, 0.8, 0.8);
    metalMat.roughness = 0.2;

    const pcbMat = new StandardMaterial('pcbMat', scene);
    pcbMat.diffuseColor = new Color3(0.05, 0.35, 0.15); // Classic PCB Green
    pcbMat.specularColor = new Color3(0.2, 0.2, 0.2);

    const chipMat = new StandardMaterial('chipMat', scene);
    chipMat.diffuseColor = new Color3(0.1, 0.1, 0.12); // ESP32 core
    chipMat.specularColor = new Color3(0.4, 0.4, 0.4);

    const pinsMat = new StandardMaterial('pinsMat', scene);
    pinsMat.diffuseColor = new Color3(0.8, 0.6, 0.1); // Golden GPIO pins

    const floorMat = new StandardMaterial('floorMat', scene);
    floorMat.diffuseColor = new Color3(0.12, 0.14, 0.18);
    floorMat.specularColor = new Color3(0.05, 0.05, 0.05);

    // --- ENVIRONMENT ---
    // Ground Grid Line styling
    const ground = MeshBuilder.CreateGround('ground', { width: 30, height: 30 }, scene);
    ground.material = floorMat;
    ground.position.y = 0;

    // Ground target circle marking launchpad
    const pad = MeshBuilder.CreateDisc('pad', { radius: 1.5, tessellation: 32 }, scene);
    pad.rotation.x = Math.PI / 2;
    pad.position.y = 0.005;
    const padMat = new StandardMaterial('padMat', scene);
    padMat.diffuseColor = new Color3(0.18, 0.22, 0.3);
    padMat.emissiveColor = new Color3(0.05, 0.08, 0.15);
    pad.material = padMat;

    // --- CREATE DRONE NODES ---
    const droneRoot = new TransformNode('droneRoot', scene);
    droneNodeRef.current = droneRoot;
    droneRoot.position.set(droneState.x, droneState.y, droneState.z);

    // Drone central plate
    const hub = MeshBuilder.CreateCylinder('hub', { height: 0.08, diameter: 0.32, tessellation: 16 }, scene);
    hub.parent = droneRoot;
    hub.material = frameMat;

    // ESP32 PCB Core (visual board mounted on spacer pillars)
    const espPCB = MeshBuilder.CreateBox('espPCB', { width: 0.14, height: 0.006, depth: 0.2 }, scene);
    espPCB.parent = droneRoot;
    espPCB.position.y = 0.05;
    espPCB.material = pcbMat;

    // ESP32 Chip plate on top
    const espChip = MeshBuilder.CreateBox('espChip', { width: 0.07, height: 0.012, depth: 0.09 }, scene);
    espChip.parent = espPCB;
    espChip.position.set(0, 0.009, 0.02);
    espChip.material = chipMat;

    // ESP32 Metal RF shield cover
    const rfShield = MeshBuilder.CreateBox('rfShield', { width: 0.05, height: 0.015, depth: 0.05 }, scene);
    rfShield.parent = espPCB;
    rfShield.position.set(0, 0.01, -0.04);
    rfShield.material = metalMat;

    // MPU6050 Module on top (small blue pcb, I2C connections)
    const mpuPCB = MeshBuilder.CreateBox('mpuPCB', { width: 0.06, height: 0.006, depth: 0.06 }, scene);
    mpuPCB.parent = droneRoot;
    mpuPCB.position.set(0, 0.07, -0.05);
    const mpuPCBMat = new StandardMaterial('mpuPCBMat', scene);
    mpuPCBMat.diffuseColor = new Color3(0.0, 0.4, 0.65); // MPU Blue
    mpuPCB.material = mpuPCBMat;

    const mpuSensor = MeshBuilder.CreateBox('mpuSensor', { width: 0.02, height: 0.01, depth: 0.02 }, scene);
    mpuSensor.parent = mpuPCB;
    mpuSensor.position.y = 0.008;
    mpuSensor.material = chipMat;

    // Connecting wires (simple cylinders simulating SDA, SCL, VCC, GND)
    for (let i = -1.5; i <= 1.5; i += 1) {
      if (i === 0) continue;
      const wire = MeshBuilder.CreateCylinder(`wire_${i}`, { height: 0.03, diameter: 0.003 }, scene);
      wire.parent = droneRoot;
      wire.position.set(i * 0.015, 0.06, -0.05);
      const wireMat = new StandardMaterial('wireMat', scene);
      wireMat.diffuseColor = i < 0 ? new Color3(0.8, 0.1, 0.1) : new Color3(0.1, 0.1, 0.8);
      wire.material = wireMat;
    }

    // Drone Arms configuration (X configuration or Plus)
    const armThickness = 0.02;
    const armLength = 0.5;

    const arm1 = MeshBuilder.CreateCylinder('arm1', { height: armLength, diameter: armThickness }, scene);
    arm1.parent = droneRoot;
    arm1.rotation.z = Math.PI / 2;
    arm1.rotation.y = Math.PI / 4;
    arm1.material = frameMat;

    const arm2 = MeshBuilder.CreateCylinder('arm2', { height: armLength, diameter: armThickness }, scene);
    arm2.parent = droneRoot;
    arm2.rotation.z = Math.PI / 2;
    arm2.rotation.y = -Math.PI / 4;
    arm2.material = frameMat;

    // Motors & Propellers assembly
    const motorRadius = 0.025;
    const motorHeight = 0.04;
    
    // Positions of 4 motors in X layout:
    // M1: Front-Right (F+, R+) -> local x > 0, z > 0
    // M2: Rear-Right (F-, R+) -> local x > 0, z < 0
    // M3: Rear-Left (F-, R-) -> local x < 0, z < 0
    // M4: Front-Left (F+, R-) -> local x < 0, z > 0
    const dDist = armLength / 2; // radius of motor center
    const motorOffsets = [
      { x: dDist, z: dDist, isCCW: true },  // Motor 1 (FR)
      { x: dDist, z: -dDist, isCCW: false }, // Motor 2 (BR)
      { x: -dDist, z: -dDist, isCCW: true }, // Motor 3 (BL)
      { x: -dDist, z: dDist, isCCW: false },  // Motor 4 (FL)
    ];

    propMeshesRef.current = [];

    motorOffsets.forEach((offset, idx) => {
      // Motor Canister
      const mCan = MeshBuilder.CreateCylinder(`motor_${idx}`, { height: motorHeight, diameter: motorRadius * 2 }, scene);
      mCan.parent = droneRoot;
      mCan.position.set(offset.x, 0.02, offset.z);
      mCan.material = metalMat;

      // Small blinking status indicator LED underneath each motor
      const led = MeshBuilder.CreateSphere(`led_${idx}`, { diameter: 0.015 }, scene);
      led.parent = mCan;
      led.position.y = -0.022;
      led.material = ledMat;

      // Propeller Hub (center point)
      const propHub = MeshBuilder.CreateCylinder(`propHub_${idx}`, { height: 0.012, diameter: 0.016 }, scene);
      propHub.parent = droneRoot;
      propHub.position.set(offset.x, 0.045, offset.z);
      propHub.material = propMat;

      // Register propeller mesh for rotational updates in physics tick
      propMeshesRef.current.push(propHub);

      // Propeller Blades (2 thin boxes spanning outwards)
      const blade1 = MeshBuilder.CreateBox(`blade1_${idx}`, { width: 0.22, height: 0.002, depth: 0.016 }, scene);
      blade1.parent = propHub;
      blade1.rotation.y = 0.15 * (offset.isCCW ? 1 : -1); // pitch twist

      const blade2 = MeshBuilder.CreateBox(`blade2_${idx}`, { width: 0.22, height: 0.002, depth: 0.016 }, scene);
      blade2.parent = propHub;
      blade2.rotation.y = Math.PI + 0.15 * (offset.isCCW ? 1 : -1);
    });

    // Make drone center interactive/hoverable for manual dragging
    hub.actionManager = new ActionManager(scene);
    
    // --- TEST STAND ASSEMBLY (TETHER) ---
    const standRoot = new TransformNode('standRoot', scene);
    standNodeRef.current = standRoot;
    standRoot.setEnabled(testStand);

    const baseDisk = MeshBuilder.CreateCylinder('baseDisk', { height: 0.04, diameter: 0.8 }, scene);
    baseDisk.parent = standRoot;
    baseDisk.position.y = 0.02;
    baseDisk.material = metalMat;

    // Standing rod
    const verticalRod = MeshBuilder.CreateCylinder('verticalRod', { height: 1.48, diameter: 0.035 }, scene);
    verticalRod.parent = standRoot;
    verticalRod.position.y = 0.74;
    verticalRod.material = metalMat;

    // Ball Joint pivot assembly on top
    const ballJoint = MeshBuilder.CreateSphere('ballJoint', { diameter: 0.08 }, scene);
    ballJoint.parent = standRoot;
    ballJoint.position.y = 1.48;
    const goldMat = new StandardMaterial('goldMat', scene);
    goldMat.diffuseColor = new Color3(0.85, 0.65, 0.15);
    goldMat.specularColor = new Color3(0.9, 0.9, 0.9);
    ballJoint.material = goldMat;

    // --- WIND PARTICLES SYSTEM ---
    // Beautiful aerodynamic wind streamline visualizers blowing in 3D Space
    const windSystem = new ParticleSystem('windParticles', 300, scene);
    windParticlesRef.current = windSystem;

    // Sparkle texture
    windSystem.particleTexture = new Texture('https://assets.babylonjs.com/textures/flare.png', scene);
    
    // Emit boundary box: wind flows from windward side
    windSystem.emitter = new Vector3(-3, 1.5, -3); // starting offset
    windSystem.minEmitBox = new Vector3(-3, 0.5, -3);
    windSystem.maxEmitBox = new Vector3(3, 3.5, 3);

    // Color gradient
    windSystem.color1 = new Color4(0.4, 0.7, 1.0, 0.15); // soft cyan-blue
    windSystem.color2 = new Color4(0.6, 0.8, 1.0, 0.05);
    windSystem.colorDead = new Color4(1.0, 1.0, 1.0, 0.0);

    windSystem.minSize = 0.01;
    windSystem.maxSize = 0.035;

    windSystem.minLifeTime = 0.8;
    windSystem.maxLifeTime = 1.8;

    // Gravity: wind has slight lift or sink, let's keep it horizontal
    windSystem.gravity = new Vector3(0, 0, 0);

    if (wind.intensity > 0) {
      windSystem.start();
    }

    // --- INTERACTIVE DRAG-TO-TILT PHYSICS CONTROLS ---
    // Enables physical interaction where dragging with the mouse tilts the drone,
    // feeding telemetry directly into MPU6050 accelerometer/gyro, letting the 
    // active ESP32 PID Flight Controller fight back or realign.
    scene.onPointerObservable.add((pointerInfo) => {
      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERDOWN:
          if (pointerInfo.pickInfo && pointerInfo.pickInfo.hit) {
            const pickedMesh = pointerInfo.pickInfo.pickedMesh;
            // Check if user picked any part of the drone
            if (pickedMesh && (pickedMesh === hub || pickedMesh.isDescendantOf(droneRoot))) {
              camera.detachControl(); // Lock camera orbit rotation
              isPointerDownRef.current = true;
              startDragInteractionRef.current();

              initialPointerPosRef.current = {
                x: scene.pointerX,
                y: scene.pointerY
              };
              initialDroneAnglesRef.current = {
                roll: droneStateRef.current.roll,
                pitch: droneStateRef.current.pitch
              };
            }
          }
          break;

        case PointerEventTypes.POINTERUP:
          if (isPointerDownRef.current) {
            isPointerDownRef.current = false;
            endDragInteractionRef.current();
            camera.attachControl(canvasRef.current, true); // Restore orbit control
          }
          break;

        case PointerEventTypes.POINTERMOVE:
          if (isPointerDownRef.current && isDraggingRef.current()) {
            const dx = scene.pointerX - initialPointerPosRef.current.x;
            const dy = scene.pointerY - initialPointerPosRef.current.y;

            // Simple responsive screen-space angle displacement mapping
            // Moving mouse left-right rotates roll, moving up-down rotates pitch
            const sensitivity = 0.35;
            const targetRoll = initialDroneAnglesRef.current.roll + (dx * sensitivity);
            const targetPitch = initialDroneAnglesRef.current.pitch + (dy * sensitivity);

            // Constraint boundaries
            const clampedRoll = Math.max(-55, Math.min(55, targetRoll));
            const clampedPitch = Math.max(-55, Math.min(55, targetPitch));

            updateDragInteractionRef.current(clampedRoll, clampedPitch);
          }
          break;
      }
    });

    // --- ANIMATION FRAME TICK / RENDER LOOP ---
    // Links Babylon.js clock tick directly to our custom ESP32 Flight Controller 
    // solver with exact delta timings.
    scene.registerBeforeRender(() => {
      // dt in seconds
      const dt = engine.getDeltaTime() / 1000;
      const cappedDt = Math.min(0.04, dt); // clamp to prevent explosive integration leaps on tab suspension

      // Tick the physical solver inside our React hook
      tickSimulationRef.current(cappedDt);

      const state = droneStateRef.current;

      // Fetch fresh positions from simulated state
      const rootPos = droneRoot.position;
      rootPos.x = state.x;
      rootPos.y = state.y;
      rootPos.z = state.z;

      // Set drone rotation angles (Roll, Pitch, Yaw)
      // Convert degrees to radians
      const rollRad = (state.roll * Math.PI) / 180;
      const pitchRad = (state.pitch * Math.PI) / 180;
      const yawRad = (state.yaw * Math.PI) / 180;

      // Rotate using high-fidelity Quaternion yaw-pitch-roll rotation matrix
      droneRoot.rotationQuaternion = Quaternion.RotationYawPitchRoll(yawRad, pitchRad, rollRad);

      // Rotate Propellers visually based on active motor Speeds
      // Propeller rotational rate is proportional to motor speeds
      propMeshesRef.current.forEach((mesh, idx) => {
        const speed = state.motorSpeeds[idx];
        if (speed > 0) {
          const isCCW = motorOffsets[idx].isCCW;
          const direction = isCCW ? 1 : -1;
          // Angular displacement step
          mesh.rotation.y += speed * 0.45 * direction * cappedDt;
        }
      });

      // Simple heartbeat LED blinking sequence based on Wifi/Telemetry state
      const pulse = Math.sin(Date.now() * 0.008);
      if (ledMatRef.current) {
        if (state.isArmed) {
          // Glow intensely when armed
          ledMatRef.current.emissiveColor = Color3.FromHexString(customizationRef.current.ledColor).scale(1.2 + pulse * 0.3);
        } else {
          // Blink soft beat when disarmed
          const blinkOn = Math.floor(Date.now() / 350) % 2 === 0;
          ledMatRef.current.emissiveColor = Color3.FromHexString(customizationRef.current.ledColor).scale(blinkOn ? 0.9 : 0.08);
        }
      }
    });

    engine.runRenderLoop(() => {
      scene.render();
    });

    let active = true;
    // Handle Window resizing fluidly
    const resizeObserver = new ResizeObserver(() => {
      if (!active) return;
      requestAnimationFrame(() => {
        if (!active) return;
        engine.resize();
      });
    });
    resizeObserver.observe(canvasRef.current);

    // Cleanup Babylon environment on unmount
    return () => {
      active = false;
      resizeObserver.disconnect();
      engine.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-full rounded overflow-hidden border border-slate-800 bg-slate-950 shadow-lg">
      {/* 3D Canvas rendering window */}
      <canvas ref={canvasRef} className="w-full h-full outline-none block" id="babylon_simulation_canvas" />

      {/* Floating telemetry HUD overlay */}
      <div className="absolute top-3 left-3 p-2.5 rounded bg-slate-950/90 backdrop-blur-md border border-slate-800 text-[10px] font-mono text-slate-300 space-y-1 select-none pointer-events-none z-10">
        <div className="flex items-center gap-1.5 border-b border-slate-800 pb-1 mb-1">
          <span className={`w-2 h-2 rounded-full ${droneState.isArmed ? 'bg-red-500 animate-pulse' : 'bg-slate-500'}`} />
          <span className="font-bold text-slate-200 uppercase tracking-wider text-[9px]">FC TELEMETRY HUD: {droneState.isArmed ? 'ARMED' : 'DISARMED'}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
          <div>ROLL: <span className={Math.abs(droneState.roll) > 15 ? 'text-amber-400 font-bold' : 'text-cyan-400'}>{droneState.roll.toFixed(1)}°</span></div>
          <div>PITCH: <span className={Math.abs(droneState.pitch) > 15 ? 'text-amber-400 font-bold' : 'text-cyan-400'}>{droneState.pitch.toFixed(1)}°</span></div>
          <div>YAW: <span className="text-pink-400">{droneState.yaw.toFixed(0)}°</span></div>
          <div>THROTTLE: <span className="text-emerald-400">{Math.round(droneState.throttle)}%</span></div>
          <div>ALTITUDE: <span className="text-violet-400">{droneState.y.toFixed(2)}M</span></div>
          <div>IMU TEMP: <span className="text-orange-400">{mpuData.temp.toFixed(1)}°C</span></div>
        </div>
        {isDragging() && (
          <div className="mt-1 text-center text-[8px] text-amber-500 font-bold uppercase tracking-wider bg-amber-500/10 py-0.5 rounded border border-amber-500/20 animate-pulse">
            Manual Override Dragging
          </div>
        )}
      </div>

      {/* Instructional prompt */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-slate-950/85 backdrop-blur-sm border border-slate-850 text-[9px] font-mono text-slate-400 text-center select-none pointer-events-none z-10 tracking-wide uppercase">
        💡 <span className="text-slate-200 font-bold">DRAG DRONE</span> TO INJECT MPU6050 OVERRIDES | DRAG BACKGROUND TO ORBIT CAMERA
      </div>
    </div>
  );
};
