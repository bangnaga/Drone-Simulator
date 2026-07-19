export interface PIDSettings {
  kp: number;
  ki: number;
  kd: number;
}

export interface PIDControllers {
  roll: PIDSettings;
  pitch: PIDSettings;
  yaw: PIDSettings;
}

export interface WindConfig {
  intensity: number; // 0 to 10 (m/s equivalent)
  direction: number; // 0 to 360 degrees
  turbulence: number; // 0 to 5
}

export interface DroneCustomization {
  frameColor: string;
  propellerColor: string;
  ledColor: string;
  modelType: 'X' | 'Plus';
  weight: number; // kg
}

export interface DroneState {
  // Current orientation (degrees)
  roll: number;
  pitch: number;
  yaw: number;
  
  // Current angular velocity (deg/s) - simulated Gyroscope
  rollRate: number;
  pitchRate: number;
  yawRate: number;

  // Current linear positions & velocities
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;

  // Motor output speeds (0 - 100% or PWM 1000 - 2000 us)
  motorSpeeds: [number, number, number, number];

  // Controller targets
  targetRoll: number;
  targetPitch: number;
  targetYaw: number;
  throttle: number; // 0 - 100%

  // Controller flags
  isArmed: boolean;
  autoLevel: boolean;
}

export interface Mpu6050Data {
  accelX: number;
  accelY: number;
  accelZ: number;
  gyroX: number;
  gyroY: number;
  gyroZ: number;
  temp: number;
}

export interface MqttMessage {
  id: string;
  topic: string;
  payload: string;
  timestamp: string;
  direction: 'in' | 'out'; // 'in' = received by ESP32, 'out' = published by ESP32
}

export interface ConsoleLog {
  id: string;
  timestamp: string;
  tag: 'ESP32' | 'MPU6050' | 'MQTT' | 'PID' | 'WIFI';
  type: 'info' | 'warn' | 'error';
  message: string;
}
