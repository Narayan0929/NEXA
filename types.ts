export interface Message {
  id: string;
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: number;
}

export interface Task {
  id: string;
  title: string;
  type: 'alarm' | 'reminder' | 'automation';
  time?: string;
  completed: boolean;
}

export interface EmotionLog {
  id: string;
  emotion: string;
  intensity: number; // 1-10
  timestamp: number;
  note?: string;
}

export interface UserSettings {
  aiName: string;
  userName: string;
  permissions: {
    storage: boolean;
    camera: boolean;
    microphone: boolean;
    location: boolean;
  };
  language: string;
}

export interface HealthData {
  steps: number;
  sleepHours: number;
  heartRate?: number;
}

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
}
