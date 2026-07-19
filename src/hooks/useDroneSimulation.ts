import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  DroneState, PIDControllers, WindConfig, DroneCustomization, 
  Mpu6050Data, MqttMessage, ConsoleLog 
} from '../types';

// Default parameters
const DEFAULT_PID: PIDControllers = {
  roll: { kp: 1.5, ki: 0.1, kd: 0.4 },
  pitch: { kp: 1.5, ki: 0.1, kd: 0.4 },
  yaw: { kp: 2.0, ki: 0.05, kd: 0.2 },
};

const DEFAULT_WIND: WindConfig = {
  intensity: 0,
  direction: 0, // degrees
  turbulence: 1,
};

const DEFAULT_CUSTOMIZATION: DroneCustomization = {
  frameColor: '#334155', // slate-700
  propellerColor: '#ef4444', // red-500
  ledColor: '#10b981', // emerald-500
  modelType: 'X',
  weight: 1.2, // kg
};

export function useDroneSimulation() {
  // State for UI updates (throttled/derived from refs)
  const [uiState, setUiState] = useState<DroneState>({
    roll: 0, pitch: 0, yaw: 0,
    rollRate: 0, pitchRate: 0, yawRate: 0,
    x: 0, y: 1.5, z: 0,
    vx: 0, vy: 0, vz: 0,
    motorSpeeds: [0, 0, 0, 0],
    targetRoll: 0, targetPitch: 0, targetYaw: 0,
    throttle: 0,
    isArmed: false,
    autoLevel: true,
  });

  const [mpuData, setMpuData] = useState<Mpu6050Data>({
    accelX: 0, accelY: 1.0, accelZ: 0,
    gyroX: 0, gyroY: 0, gyroZ: 0,
    temp: 28.5,
  });

  const [pid, setPid] = useState<PIDControllers>(DEFAULT_PID);
  const [wind, setWind] = useState<WindConfig>(DEFAULT_WIND);
  const [customization, setCustomization] = useState<DroneCustomization>(DEFAULT_CUSTOMIZATION);
  const [testStand, setTestStand] = useState<boolean>(true); // Start locked in test stand for safety/easy tuning!
  const [mqttMessages, setMqttMessages] = useState<MqttMessage[]>([]);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLog[]>([]);
  const [mqttConnected, setMqttConnected] = useState<boolean>(true);
  const [brokerConnected, setBrokerConnected] = useState<boolean>(false);
  const [brokerUrl, setBrokerUrl] = useState<string>('broker.hivemq.com');

  // Simulation state stored in refs to bypass React render cycle overhead (ensures stable 60 FPS)
  const droneRef = useRef<DroneState>({
    roll: 0, pitch: 0, yaw: 0,
    rollRate: 0, pitchRate: 0, yawRate: 0,
    x: 0, y: 1.5, z: 0,
    vx: 0, vy: 0, vz: 0,
    motorSpeeds: [0, 0, 0, 0],
    targetRoll: 0, targetPitch: 0, targetYaw: 0,
    throttle: 0,
    isArmed: false,
    autoLevel: true,
  });

  const mpuRef = useRef<Mpu6050Data>({
    accelX: 0, accelY: 1.0, accelZ: 0,
    gyroX: 0, gyroY: 0, gyroZ: 0,
    temp: 28.5,
  });

  const pidRef = useRef<PIDControllers>(DEFAULT_PID);
  const windRef = useRef<WindConfig>(DEFAULT_WIND);
  const testStandRef = useRef<boolean>(true);
  const customizationRef = useRef<DroneCustomization>(DEFAULT_CUSTOMIZATION);

  // PID calculations persistent state
  const prevErrors = useRef({ roll: 0, pitch: 0, yaw: 0 });
  const errorSums = useRef({ roll: 0, pitch: 0, yaw: 0 });

  // Mouse/touch dragging interaction state
  const isDraggingRef = useRef<boolean>(false);
  const dragStartAnglesRef = useRef({ roll: 0, pitch: 0 });

  // Log counter helper
  const logIdCounter = useRef(0);
  const addConsoleLog = useCallback((tag: ConsoleLog['tag'], message: string, type: ConsoleLog['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString('id-ID', { hour12: false });
    const logId = `${Date.now()}-${logIdCounter.current++}`;
    setConsoleLogs((prev) => {
      // Limit to last 100 entries to prevent memory bloating
      const newLogs = [...prev, { id: logId, timestamp, tag, type, message }];
      return newLogs.slice(-100);
    });
  }, []);

  const clearLogs = useCallback(() => {
    setConsoleLogs([]);
    addConsoleLog('ESP32', 'Console logs cleared.');
  }, [addConsoleLog]);

  // MQTT Message helper
  const msgIdCounter = useRef(0);
  const addMqttMessage = useCallback((topic: string, payload: string, direction: 'in' | 'out') => {
    const timestamp = new Date().toLocaleTimeString('id-ID', { hour12: false });
    const id = `${Date.now()}-${msgIdCounter.current++}`;
    setMqttMessages((prev) => {
      const newList = [{ id, topic, payload, timestamp, direction }, ...prev];
      return newList.slice(0, 50); // limit to last 50
    });
  }, []);

  // Sync state helpers
  useEffect(() => {
    pidRef.current = pid;
  }, [pid]);

  useEffect(() => {
    windRef.current = wind;
  }, [wind]);

  useEffect(() => {
    testStandRef.current = testStand;
    addConsoleLog('ESP32', `Mode flight controller: ${testStand ? 'Tethered Test Stand (Locked XYZ)' : 'Free Flight Mode (Unlocks 3D Space)'}`);
  }, [testStand, addConsoleLog]);

  useEffect(() => {
    customizationRef.current = customization;
  }, [customization]);

  // Initial ESP32 Startup sequence
  useEffect(() => {
    addConsoleLog('WIFI', 'Connecting to SSID: Drone_Sim_AP...');
    setTimeout(() => {
      addConsoleLog('WIFI', 'SSID Connected. IP: 192.168.1.154');
      addConsoleLog('MPU6050', 'Initializing I2C connection on SDA=GPIO21, SCL=GPIO22...');
      setTimeout(() => {
        addConsoleLog('MPU6050', 'MPU6050 sensor connection successful! Gyro and Accelerometer calibration starting...');
        addConsoleLog('MPU6050', 'Calibration done. Offsets applied: Accel X/Y/Z (-14, 52, 16300), Gyro X/Y/Z (12, -4, 2)');
        addConsoleLog('MQTT', 'Connecting to MQTT Broker: localhost:1883...');
        addConsoleLog('ESP32', 'Initializing 4 PWM channels for ESCs (Pin 13, 12, 14, 27)...');
        addConsoleLog('PID', 'PID Flight Controller task running on Dual Core (Core 1). Cycle time: 2500us (400Hz)');
        setMqttConnected(true);
      }, 800);
    }, 600);
  }, [addConsoleLog]);

  // Simulate remote commands sent via MQTT
  const handleIncomingMqtt = useCallback((topic: string, message: string) => {
    addMqttMessage(topic, message, 'in');
    
    try {
      const data = JSON.parse(message);
      
      if (topic === 'esp32/drone/cmd') {
        if (data.command === 'ARM') {
          droneRef.current.isArmed = true;
          setUiState(prev => ({ ...prev, isArmed: true }));
          addConsoleLog('ESP32', 'Received MQTT Cmd: ARM', 'info');
          addConsoleLog('ESP32', 'Flight Controller ARMED! Propellers spinning at idle speed.');
        } else if (data.command === 'DISARM') {
          droneRef.current.isArmed = false;
          setUiState(prev => ({ ...prev, isArmed: false }));
          addConsoleLog('ESP32', 'Received MQTT Cmd: DISARM', 'warn');
          addConsoleLog('ESP32', 'Flight Controller DISARMED.');
        } else if (data.command === 'RESET') {
          // Reset positioning
          droneRef.current.x = 0;
          droneRef.current.y = testStandRef.current ? 1.5 : 0.15;
          droneRef.current.z = 0;
          droneRef.current.vx = 0;
          droneRef.current.vy = 0;
          droneRef.current.vz = 0;
          droneRef.current.roll = 0;
          droneRef.current.pitch = 0;
          droneRef.current.yaw = 0;
          droneRef.current.rollRate = 0;
          droneRef.current.pitchRate = 0;
          droneRef.current.yawRate = 0;
          errorSums.current = { roll: 0, pitch: 0, yaw: 0 };
          prevErrors.current = { roll: 0, pitch: 0, yaw: 0 };
          addConsoleLog('ESP32', 'Received MQTT Cmd: RESET system coordinates.', 'info');
        } else if (data.throttle !== undefined) {
          const t = Math.max(0, Math.min(100, Number(data.throttle)));
          droneRef.current.throttle = t;
          setUiState(prev => ({ ...prev, throttle: t }));
          addConsoleLog('ESP32', `Received MQTT Throttle: ${t}%`);
        } else if (data.targetRoll !== undefined || data.targetPitch !== undefined || data.targetYaw !== undefined) {
          if (data.targetRoll !== undefined) droneRef.current.targetRoll = Math.max(-45, Math.min(45, Number(data.targetRoll)));
          if (data.targetPitch !== undefined) droneRef.current.targetPitch = Math.max(-45, Math.min(45, Number(data.targetPitch)));
          if (data.targetYaw !== undefined) droneRef.current.targetYaw = Number(data.targetYaw) % 360;
          setUiState(prev => ({ 
            ...prev, 
            targetRoll: droneRef.current.targetRoll,
            targetPitch: droneRef.current.targetPitch,
            targetYaw: droneRef.current.targetYaw 
          }));
          addConsoleLog('ESP32', `Received MQTT Target Attitude: R=${droneRef.current.targetRoll} P=${droneRef.current.targetPitch} Y=${droneRef.current.targetYaw}`);
        }
      } 
      else if (topic === 'esp32/drone/pid') {
        const axis = data.axis as 'roll' | 'pitch' | 'yaw';
        if (axis && pid[axis]) {
          const updatedSettings = {
            kp: data.kp !== undefined ? Number(data.kp) : pid[axis].kp,
            ki: data.ki !== undefined ? Number(data.ki) : pid[axis].ki,
            kd: data.kd !== undefined ? Number(data.kd) : pid[axis].kd,
          };
          
          setPid(prev => ({
            ...prev,
            [axis]: updatedSettings
          }));
          addConsoleLog('PID', `Updated PID MQTT [${axis.toUpperCase()}]: Kp=${updatedSettings.kp.toFixed(2)}, Ki=${updatedSettings.ki.toFixed(2)}, Kd=${updatedSettings.kd.toFixed(2)}`, 'info');
        }
      }
      else if (topic === 'esp32/drone/wind') {
        if (data.intensity !== undefined) {
          setWind(prev => ({
            ...prev,
            intensity: Math.max(0, Math.min(10, Number(data.intensity)))
          }));
        }
        if (data.direction !== undefined) {
          setWind(prev => ({
            ...prev,
            direction: Number(data.direction) % 360
          }));
        }
      }
    } catch (e) {
      addConsoleLog('MQTT', 'Failed parsing incoming payload JSON: ' + message, 'error');
    }
  }, [pid, addMqttMessage, addConsoleLog]);

  // Main simulated physics + PID flight control loop
  // This calculates attitude corrections, updates MPU6050 sensor data, applies wind torques, etc.
  const tickSimulation = useCallback((dt: number) => {
    const d = droneRef.current;
    const p = pidRef.current;
    const w = windRef.current;
    const stands = testStandRef.current;

    // 1. SIMULATE EXTERNAL DISTURBANCES (WIND)
    // Wind adds torque (due to aerodynamic asymmetry) and translation force
    let windTorqueX = 0;
    let windTorqueY = 0;
    let windTorqueZ = 0;
    let windForceX = 0;
    let windForceZ = 0;

    if (w.intensity > 0) {
      const radDir = (w.direction * Math.PI) / 180;
      // Wind vector
      const windBaseForceX = Math.sin(radDir) * w.intensity * 0.12;
      const windBaseForceZ = Math.cos(radDir) * w.intensity * 0.12;

      // Add turbulence/gusts using sine frequencies
      const time = Date.now() * 0.002;
      const noise = 1 + Math.sin(time) * 0.4 * w.turbulence + Math.sin(time * 3.5) * 0.2 * w.turbulence;
      
      windForceX = windBaseForceX * noise;
      windForceZ = windBaseForceZ * noise;

      // Wind torque disturbance
      windTorqueX = Math.sin(time * 2.1) * w.intensity * 0.08 * w.turbulence;
      windTorqueY = Math.cos(time * 0.7) * w.intensity * 0.04 * w.turbulence;
      windTorqueZ = Math.cos(time * 1.8) * w.intensity * 0.08 * w.turbulence;
    }

    // 2. SIMULATE FLIGHT CONTROLLER PID LOOP (IF ARMED)
    let m1Speed = 0;
    let m2Speed = 0;
    let m3Speed = 0;
    let m4Speed = 0;

    if (d.isArmed) {
      // Standard PID Loop
      // Calculate errors (Setpoint - Process Variable)
      const errorRoll = d.targetRoll - d.roll;
      const errorPitch = d.targetPitch - d.pitch;
      const errorYaw = d.targetYaw - d.yaw;

      // Sum error for Integral part (with Windup Protection limit)
      const maxInteg = 25.0; // clamp
      errorSums.current.roll = Math.max(-maxInteg, Math.min(maxInteg, errorSums.current.roll + errorRoll * dt));
      errorSums.current.pitch = Math.max(-maxInteg, Math.min(maxInteg, errorSums.current.pitch + errorPitch * dt));
      errorSums.current.yaw = Math.max(-maxInteg, Math.min(maxInteg, errorSums.current.yaw + errorYaw * dt));

      // Calculate Derivative
      const dRoll = dt > 0 ? (errorRoll - prevErrors.current.roll) / dt : 0;
      const dPitch = dt > 0 ? (errorPitch - prevErrors.current.pitch) / dt : 0;
      const dYaw = dt > 0 ? (errorYaw - prevErrors.current.yaw) / dt : 0;

      // Save previous errors
      prevErrors.current.roll = errorRoll;
      prevErrors.current.pitch = errorPitch;
      prevErrors.current.yaw = errorYaw;

      // PID Outputs
      const outputRoll = (p.roll.kp * errorRoll) + (p.roll.ki * errorSums.current.roll) + (p.roll.kd * dRoll);
      const outputPitch = (p.pitch.kp * errorPitch) + (p.pitch.ki * errorSums.current.pitch) + (p.pitch.kd * dPitch);
      const outputYaw = (p.yaw.kp * errorYaw) + (p.yaw.ki * errorSums.current.yaw) + (p.yaw.kd * dYaw);

      // ESC mixing logic for Quadcopter Quad-X configuration:
      // M1: Front Right (CCW) -> yaw is CCW, roll/pitch depends on direction
      // M2: Rear Right (CW)
      // M3: Rear Left (CCW)
      // M4: Front Left (CW)
      // Correct motor balancing matrix:
      m1Speed = d.throttle - outputPitch - outputRoll + outputYaw; // Front Right
      m2Speed = d.throttle + outputPitch - outputRoll - outputYaw; // Rear Right
      m3Speed = d.throttle + outputPitch + outputRoll + outputYaw; // Rear Left
      m4Speed = d.throttle - outputPitch + outputRoll - outputYaw; // Front Left

      // Propeller spin is idle if throttle is extremely low but armed
      const idleSpeed = 15;
      m1Speed = Math.max(idleSpeed, Math.min(100, m1Speed));
      m2Speed = Math.max(idleSpeed, Math.min(100, m2Speed));
      m3Speed = Math.max(idleSpeed, Math.min(100, m3Speed));
      m4Speed = Math.max(idleSpeed, Math.min(100, m4Speed));
    } else {
      // Disarmed -> motors off
      errorSums.current = { roll: 0, pitch: 0, yaw: 0 };
      prevErrors.current = { roll: 0, pitch: 0, yaw: 0 };
    }

    d.motorSpeeds = [m1Speed, m2Speed, m3Speed, m4Speed];

    // 3. PHYSICAL ATTITUDE PHYSICS (ANGULAR ACCELERATION)
    // Motor difference creates angular torques
    // scale factor representing mechanical torque power:
    const rollTorqueFactor = 0.5;
    const pitchTorqueFactor = 0.5;
    const yawTorqueFactor = 0.3;

    // Torques from motor speeds
    const rollTorque = ((d.motorSpeeds[2] + d.motorSpeeds[3]) - (d.motorSpeeds[0] + d.motorSpeeds[1])) * rollTorqueFactor;
    const pitchTorque = ((d.motorSpeeds[1] + d.motorSpeeds[2]) - (d.motorSpeeds[0] + d.motorSpeeds[3])) * pitchTorqueFactor;
    const yawTorque = ((d.motorSpeeds[0] + d.motorSpeeds[2]) - (d.motorSpeeds[1] + d.motorSpeeds[3])) * yawTorqueFactor;

    // Apply angular drag/damping (viscous drag of air resistance)
    const angularDrag = 3.5; // drag coefficient
    
    // Update angular rates of change (acceleration = torque / moment_of_inertia)
    if (!isDraggingRef.current) {
      d.rollRate += (rollTorque + windTorqueX - d.rollRate * angularDrag) * dt;
      d.pitchRate += (pitchTorque + windTorqueY - d.pitchRate * angularDrag) * dt;
      d.yawRate += (yawTorque + windTorqueZ - d.yawRate * angularDrag) * dt;

      // Update orientation angles (integrate rate)
      d.roll += d.rollRate * dt;
      d.pitch += d.pitchRate * dt;
      d.yaw += d.yawRate * dt;

      // Constrain roll and pitch slightly to avoid impossible upside down orientations in simple simulator
      d.roll = Math.max(-85, Math.min(85, d.roll));
      d.pitch = Math.max(-85, Math.min(85, d.pitch));
      // Keep yaw wrapping correctly 0 - 360
      d.yaw = (d.yaw + 360) % 360;
    }

    // 4. TRANSLATIONAL POSITION PHYSICS
    if (stands) {
      // Locked in Test Stand -> position is fixed
      d.x = 0;
      d.y = 1.5; // lock at 1.5m high
      d.z = 0;
      d.vx = 0;
      d.vy = 0;
      d.vz = 0;
    } else {
      // Free Flight Mode
      // Calculate total upward thrust vector aligned with local UP vector
      const totalThrustMagnitude = (d.motorSpeeds[0] + d.motorSpeeds[1] + d.motorSpeeds[2] + d.motorSpeeds[3]) * 0.055; // scaling
      
      // Calculate acceleration vectors based on pitch, roll, and yaw angles
      const rRad = (d.roll * Math.PI) / 180;
      const pRad = (d.pitch * Math.PI) / 180;
      const yRad = (d.yaw * Math.PI) / 180;

      // Up vector component coordinates derived from Euler angles
      // Local Drone UP vector:
      const localUpX = Math.sin(rRad) * Math.cos(pRad);
      const localUpY = Math.cos(rRad) * Math.cos(pRad);
      const localUpZ = -Math.sin(pRad);

      // Global coordinates: Rotate local thrust direction by global yaw
      const globalThrustX = localUpX * Math.cos(yRad) - localUpZ * Math.sin(yRad);
      const globalThrustY = localUpY;
      const globalThrustZ = localUpX * Math.sin(yRad) + localUpZ * Math.cos(yRad);

      // Forces
      const gravity = 9.81 * customizationRef.current.weight * 1.5; // exaggerated slightly for tight game feel
      const droneThrustForceX = globalThrustX * totalThrustMagnitude;
      const droneThrustForceY = globalThrustY * totalThrustMagnitude;
      const droneThrustForceZ = globalThrustZ * totalThrustMagnitude;

      // Aerodynamic damping on translation
      const translationalDrag = 0.5;

      // Net accelerations (Force / Mass)
      const ax = (droneThrustForceX + windForceX - d.vx * translationalDrag) / customizationRef.current.weight;
      const ay = (droneThrustForceY - gravity - d.vy * translationalDrag) / customizationRef.current.weight;
      const az = (droneThrustForceZ + windForceZ - d.vz * translationalDrag) / customizationRef.current.weight;

      // Integrate velocity
      d.vx += ax * dt;
      d.vy += ay * dt;
      d.vz += az * az >= 0 ? az * dt : az * dt; // integrate safely

      // Integrate position
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;

      // Collision with ground (floor is at Y = 0.15)
      const minHeight = 0.15;
      if (d.y < minHeight) {
        d.y = minHeight;
        d.vy = 0;
        // Bounce dampening
        d.vx *= 0.5;
        d.vz *= 0.5;
        // Leveling slightly upon heavy ground impact
        if (d.isArmed && d.throttle < 20) {
          d.roll *= 0.8;
          d.pitch *= 0.8;
        }
      }

      // Boundaries to prevent flying into infinity
      const boxSize = 15;
      d.x = Math.max(-boxSize, Math.min(boxSize, d.x));
      d.z = Math.max(-boxSize, Math.min(boxSize, d.z));
      d.y = Math.min(10, d.y); // ceiling at 10m
    }

    // 5. UPDATE MPU6050 SIMULATED IMU SENSOR DATA
    // Accel shows linear acceleration + gravity vector rotated into local frame
    // For a stationary level drone, accelZ ~ 1G (scaled as 1.0 or 9.8m/s^2), accelX/Y = 0
    const rR = (d.roll * Math.PI) / 180;
    const pR = (d.pitch * Math.PI) / 180;

    // Simulate raw gravity component projections
    const accelX_raw = -Math.sin(pR);
    const accelY_raw = Math.sin(rR) * Math.cos(pR);
    const accelZ_raw = Math.cos(rR) * Math.cos(pR);

    // Add some noise + high frequency motor vibrations based on throttle!
    const vibrationScale = d.isArmed ? (d.throttle / 100) * 0.05 : 0;
    const vibX = (Math.random() - 0.5) * vibrationScale;
    const vibY = (Math.random() - 0.5) * vibrationScale;
    const vibZ = (Math.random() - 0.5) * vibrationScale;

    mpuRef.current = {
      accelX: parseFloat((accelX_raw + vibX).toFixed(3)),
      accelY: parseFloat((accelY_raw + vibY).toFixed(3)),
      accelZ: parseFloat((accelZ_raw + vibZ).toFixed(3)),
      // Gyroscopes read rates in deg/s directly
      gyroX: parseFloat((d.rollRate + (Math.random() - 0.5) * vibrationScale * 100).toFixed(1)),
      gyroY: parseFloat((d.pitchRate + (Math.random() - 0.5) * vibrationScale * 100).toFixed(1)),
      gyroZ: parseFloat((d.yawRate + (Math.random() - 0.5) * vibrationScale * 100).toFixed(1)),
      temp: parseFloat((24.0 + (d.isArmed ? 4.5 * (d.throttle / 100) : 0) + Math.random() * 0.1).toFixed(1)),
    };
  }, [pid]);

  // Handle dragging states
  const startDragInteraction = useCallback(() => {
    isDraggingRef.current = true;
    dragStartAnglesRef.current = { roll: droneRef.current.roll, pitch: droneRef.current.pitch };
  }, []);

  const updateDragInteraction = useCallback((newRoll: number, newPitch: number) => {
    if (!isDraggingRef.current) return;
    droneRef.current.roll = newRoll;
    droneRef.current.pitch = newPitch;
    droneRef.current.rollRate = 0;
    droneRef.current.pitchRate = 0;
    // reset sums so PID doesn't wind up heavily during manual hold
    errorSums.current.roll = 0;
    errorSums.current.pitch = 0;
  }, []);

  const endDragInteraction = useCallback(() => {
    isDraggingRef.current = false;
    addConsoleLog('MPU6050', `Manual override drag ended. Target attitude stabilization resuming.`);
  }, [addConsoleLog]);

  // Slow loop for UI and MQTT publication (runs at 10Hz to avoid clogging browser & React rendering)
  useEffect(() => {
    let tickCount = 0;
    const slowInterval = setInterval(() => {
      // Sync state to React so UI can render dials/graphs
      setUiState({ ...droneRef.current });
      setMpuData({ ...mpuRef.current });

      tickCount++;

      // Publish MQTT Telemetry every 1.5 seconds if armed, or every 3 seconds if idle
      const telemetryPeriod = droneRef.current.isArmed ? 15 : 30; // at 10Hz, this is 1.5s or 3s
      if (tickCount % telemetryPeriod === 0) {
        const d = droneRef.current;
        const m = mpuRef.current;
        
        const payload = JSON.stringify({
          armed: d.isArmed,
          roll: parseFloat(d.roll.toFixed(1)),
          pitch: parseFloat(d.pitch.toFixed(1)),
          yaw: parseFloat(d.yaw.toFixed(1)),
          batt: parseFloat((11.8 - (d.isArmed ? 0.8 * (d.throttle / 100) : 0)).toFixed(2)), // simulated LiPo battery drop
          temp: m.temp,
          accel: [m.accelX, m.accelY, m.accelZ],
          motors: d.motorSpeeds.map(s => Math.round(s)),
        });

        addMqttMessage('esp32/drone/telemetry', payload, 'out');
      }
    }, 100);

    return () => clearInterval(slowInterval);
  }, [addMqttMessage]);

  // Set armed state helper
  const armDrone = useCallback((armed: boolean) => {
    droneRef.current.isArmed = armed;
    setUiState(prev => ({ ...prev, isArmed: armed }));
    
    if (armed) {
      addConsoleLog('ESP32', 'Manual UI Request: ARM');
      addConsoleLog('ESP32', 'Flight Controller ARMED! Standard safety checks completed.');
    } else {
      addConsoleLog('ESP32', 'Manual UI Request: DISARM');
      addConsoleLog('ESP32', 'Flight Controller DISARMED.');
    }
  }, [addConsoleLog]);

  // Set throttle
  const setThrottle = useCallback((t: number) => {
    const newVal = Math.max(0, Math.min(100, t));
    droneRef.current.throttle = newVal;
    setUiState(prev => ({ ...prev, throttle: newVal }));
  }, []);

  // Update PID manual tuning
  const updatePidManual = useCallback((axis: 'roll' | 'pitch' | 'yaw', field: 'kp' | 'ki' | 'kd', val: number) => {
    setPid(prev => {
      const updated = {
        ...prev,
        [axis]: {
          ...prev[axis],
          [field]: Math.max(0, parseFloat(val.toFixed(2)))
        }
      };
      return updated;
    });
    addConsoleLog('PID', `UI manual tune [${axis.toUpperCase()}]: ${field.toUpperCase()} = ${val.toFixed(2)}`);
  }, [addConsoleLog]);

  // Update targets manually
  const setAttitudeTargets = useCallback((roll: number, pitch: number, yaw: number) => {
    droneRef.current.targetRoll = roll;
    droneRef.current.targetPitch = pitch;
    droneRef.current.targetYaw = yaw;
    setUiState(prev => ({ 
      ...prev, 
      targetRoll: roll,
      targetPitch: pitch,
      targetYaw: yaw 
    }));
  }, []);

  return {
    droneState: uiState,
    mpuData,
    pid,
    wind,
    customization,
    testStand,
    mqttMessages,
    consoleLogs,
    mqttConnected,
    brokerConnected,
    brokerUrl,
    setBrokerConnected,
    setBrokerUrl,
    setTestStand,
    setWind,
    setCustomization,
    armDrone,
    setThrottle,
    updatePidManual,
    setAttitudeTargets,
    clearLogs,
    addConsoleLog,
    handleIncomingMqtt,
    
    // Low level loop API hooks for Babylon
    tickSimulation,
    startDragInteraction,
    updateDragInteraction,
    endDragInteraction,
    isDragging: () => isDraggingRef.current,
  };
}
