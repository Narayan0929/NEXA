import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Tool } from "@google/genai";
import { Mic, MicOff, Video, VideoOff, Settings, Power, Wifi, Bluetooth } from 'lucide-react';
import Visualizer from './components/Visualizer';
import { HealthWidget, SleepWidget, EmotionWidget, TasksWidget } from './components/Widgets';
import { 
    UserSettings, Task, EmotionLog, HealthData, ConnectionState 
} from './types';
import { setAlarmTool, createReminderTool, logEmotionTool, searchWebTool } from './utils/toolDefinitions';
import { decodeAudioData, createPcmBlob, base64ToUint8Array } from './utils/audioUtils';

// Define initial mock data
const INITIAL_HEALTH_DATA: HealthData[] = [
    { steps: 2500, sleepHours: 6.5, heartRate: 72 },
    { steps: 5600, sleepHours: 7.2, heartRate: 68 },
    { steps: 8900, sleepHours: 6.8, heartRate: 75 },
    { steps: 3200, sleepHours: 5.5, heartRate: 80 },
    { steps: 10500, sleepHours: 8.0, heartRate: 65 },
];

// Helper to check for API Key
const API_KEY = process.env.API_KEY;

export default function App() {
  // State
  const [settings, setSettings] = useState<UserSettings>({
    aiName: "NEXA",
    userName: "User",
    permissions: {
      storage: true,
      camera: false,
      microphone: false,
      location: true
    },
    language: "en-US"
  });

  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [emotionLogs, setEmotionLogs] = useState<EmotionLog[]>([]);
  const [healthData] = useState<HealthData[]>(INITIAL_HEALTH_DATA);
  
  // Visualizer State
  const [audioLevel, setAudioLevel] = useState(0);
  const [mode, setMode] = useState<'listening' | 'speaking' | 'thinking' | 'idle'>('idle');

  // Refs for Audio/Video
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null); // To store the active session
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Google GenAI Instance
  // Created lazily when needed to ensure API key presence
  const aiRef = useRef<GoogleGenAI | null>(null);

  // --- Core Functions ---

  const handleToolCall = useCallback(async (functionCalls: any[]) => {
    const responses: any[] = [];
    
    for (const call of functionCalls) {
      const { name, args, id } = call;
      let result = { result: "ok" };

      console.log(`Executing tool: ${name}`, args);

      switch (name) {
        case 'setAlarm':
          const newAlarm: Task = {
            id: Date.now().toString(),
            title: `Alarm: ${args.label || 'Wake Up'}`,
            type: 'alarm',
            time: args.time,
            completed: false
          };
          setTasks(prev => [...prev, newAlarm]);
          result = { result: `Alarm set for ${args.time}` };
          break;

        case 'createReminder':
          const newReminder: Task = {
            id: Date.now().toString(),
            title: args.task,
            type: 'reminder',
            time: args.time,
            completed: false
          };
          setTasks(prev => [...prev, newReminder]);
          result = { result: `Reminder created: ${args.task}` };
          break;

        case 'logEmotion':
          const newLog: EmotionLog = {
            id: Date.now().toString(),
            emotion: args.emotion,
            intensity: args.intensity,
            timestamp: Date.now(),
            note: args.notes
          };
          setEmotionLogs(prev => [...prev, newLog]);
          result = { result: `Logged emotion: ${args.emotion}` };
          break;

        case 'searchWeb':
             if (aiRef.current) {
                 try {
                    const searchRes = await aiRef.current.models.generateContent({
                        model: "gemini-2.5-flash",
                        contents: [{ role: 'user', parts: [{ text: args.query }] }],
                        config: {
                          tools: [{googleSearch: {}}]
                        }
                    });
                    const searchAnswer = searchRes.text;
                    result = { result: searchAnswer || "No results found." };
                 } catch (e) {
                     console.error("Search failed", e);
                     result = { result: "I could not complete the web search at this moment." };
                 }
             }
             break;
      }
      
      responses.push({
        id: id,
        name: name,
        response: result
      });
    }
    
    // Send tool response back to model
    if (sessionRef.current && responses.length > 0) {
      sessionRef.current.sendToolResponse({
        functionResponses: responses
      });
    }
  }, []);

  const startSession = async () => {
    if (!API_KEY) {
      alert("API Key is missing!");
      return;
    }

    try {
      setConnectionState(ConnectionState.CONNECTING);
      
      // Initialize Audio Context
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ac = new AudioContextClass({ sampleRate: 24000 });
      audioContextRef.current = ac;
      
      // Get Input Stream
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      streamRef.current = stream;

      // Initialize GenAI
      const ai = new GoogleGenAI({ apiKey: API_KEY });
      aiRef.current = ai;

      const tools: Tool[] = [{
          functionDeclarations: [setAlarmTool, createReminderTool, logEmotionTool, searchWebTool]
      }];

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          systemInstruction: `You are ${settings.aiName}, a caring, emotional, and highly intelligent AI companion. 
          Your goal is to support ${settings.userName} in their daily life. 
          Be proactive, empathetic, and efficient. 
          Use the available tools to set alarms, reminders, and log user emotions.
          If the user is stressed, offer calming advice. 
          If the user is happy, celebrate with them.
          Always speak in a natural, conversational tone.`,
          tools: tools,
        },
        callbacks: {
          onopen: () => {
             setConnectionState(ConnectionState.CONNECTED);
             setMode('listening');
             
             // Setup Audio Input Stream
             const source = ac.createMediaStreamSource(stream);
             const processor = ac.createScriptProcessor(4096, 1, 1);
             
             processor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                // Calculate volume for visualizer
                let sum = 0;
                for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
                const rms = Math.sqrt(sum / inputData.length);
                setAudioLevel(prev => Math.max(0.1, prev * 0.8 + rms * 2.0)); // Smooth visualization

                const pcmBlob = createPcmBlob(inputData);
                
                // IMPORTANT: Send input only when session is ready
                sessionPromise.then(session => {
                   session.sendRealtimeInput({ media: pcmBlob });
                });
             };
             
             source.connect(processor);
             processor.connect(ac.destination);
          },
          onmessage: async (message) => {
             // Handle Tool Calls
             if (message.toolCall) {
                handleToolCall(message.toolCall.functionCalls);
             }

             // Handle Audio Output
             const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
             if (base64Audio) {
               setMode('speaking');
               const ac = audioContextRef.current;
               if (!ac) return;

               try {
                 const audioData = base64ToUint8Array(base64Audio);
                 const buffer = await decodeAudioData(audioData, ac);
                 
                 const source = ac.createBufferSource();
                 source.buffer = buffer;
                 
                 const gainNode = ac.createGain();
                 gainNode.gain.value = 1.0;
                 
                 source.connect(gainNode);
                 gainNode.connect(ac.destination);
                 
                 // Schedule playback
                 const currentTime = ac.currentTime;
                 const startTime = Math.max(nextStartTimeRef.current, currentTime);
                 source.start(startTime);
                 nextStartTimeRef.current = startTime + buffer.duration;
                 
                 sourcesRef.current.add(source);
                 source.onended = () => {
                    sourcesRef.current.delete(source);
                    if (sourcesRef.current.size === 0) setMode('listening');
                 };
               } catch (err) {
                 console.error("Audio decoding error:", err);
               }
             }

             // Check interruptions
             if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => s.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                setMode('listening');
             }
          },
          onclose: () => {
             setConnectionState(ConnectionState.DISCONNECTED);
             setMode('idle');
          },
          onerror: (e) => {
             console.error("Session Error", e);
             setConnectionState(ConnectionState.ERROR);
             setMode('idle');
          }
        }
      });
      
      // Store session for tool responses
      sessionPromise.then(s => sessionRef.current = s);

    } catch (error) {
      console.error("Failed to start session:", error);
      setConnectionState(ConnectionState.ERROR);
    }
  };

  const stopSession = () => {
     // Close Audio Context
     if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
     }
     
     // Stop Streams
     if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
     }
     
     // Close Session (Not directly exposed in all SDK versions, relying on disconnect/cleanup)
     // Since we can't explicitly close the socket easily from the promise wrapper without keeping the socket object,
     // we rely on reloading or simply cutting the audio processing to "stop" it effectively in this demo context.
     // Ideally, ai.live.connect returns an object with a close method if awaited? 
     // The provided types don't show a close method on the promise result, but the callback 'onclose' exists.
     // We will just reset state here.
     setConnectionState(ConnectionState.DISCONNECTED);
     setMode('idle');
     setAudioLevel(0);
     window.location.reload(); // Hard reset for cleanliness in this demo scope
  };
  
  // Video Streaming Logic (Simulated "Looking")
  useEffect(() => {
    let interval: number;
    if (settings.permissions.camera && connectionState === ConnectionState.CONNECTED && sessionRef.current) {
         // Setup Video if not already
         const startVideo = async () => {
             try {
                 const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                 if (videoRef.current) {
                     videoRef.current.srcObject = videoStream;
                     videoRef.current.play();
                 }
                 
                 // Frame loop
                 const ctx = canvasRef.current?.getContext('2d');
                 interval = window.setInterval(async () => {
                     if (!videoRef.current || !canvasRef.current || !ctx) return;
                     
                     canvasRef.current.width = videoRef.current.videoWidth / 4; // Low res for speed
                     canvasRef.current.height = videoRef.current.videoHeight / 4;
                     ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
                     
                     const base64Data = canvasRef.current.toDataURL('image/jpeg', 0.5).split(',')[1];
                     
                     if (sessionRef.current) {
                         sessionRef.current.sendRealtimeInput({
                             media: { mimeType: 'image/jpeg', data: base64Data }
                         });
                     }
                 }, 1000); // Send 1 fps to not overwhelm

             } catch (e) {
                 console.error("Camera access failed", e);
             }
         };
         startVideo();
    }
    return () => clearInterval(interval);
  }, [settings.permissions.camera, connectionState]);

  // --- UI Components ---

  const completeTask = (id: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: true } : t));
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 font-sans overflow-hidden relative">
      
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
         <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-500/10 rounded-full blur-[100px]" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-500/10 rounded-full blur-[100px]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
        
        {/* Left Panel: Dashboard */}
        <div className="lg:col-span-1 min-w-0 space-y-6 flex flex-col h-full overflow-y-auto pb-20 lg:pb-0">
          <header className="flex justify-between items-center mb-4">
            <div>
               <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                 {settings.aiName}
               </h1>
               <p className="text-slate-400 text-sm">Always On. Always Ready.</p>
            </div>
            <div className="flex gap-2">
                 {/* Simulated status icons */}
                 <Wifi size={16} className="text-emerald-500" />
                 <Bluetooth size={16} className="text-blue-500" />
            </div>
          </header>

          <HealthWidget data={healthData} />
          <SleepWidget data={healthData} />
          <TasksWidget tasks={tasks} onComplete={completeTask} />
        </div>

        {/* Center Panel: The AI Core */}
        <div className="lg:col-span-1 min-w-0 flex flex-col items-center justify-center min-h-[500px] relative">
           
           {/* Visualizer */}
           <div className="relative w-full aspect-square flex items-center justify-center">
              <Visualizer isActive={mode !== 'idle'} volume={audioLevel} mode={mode} />
              
              {/* Status Badge */}
              <div className={`absolute bottom-10 px-4 py-1 rounded-full text-xs font-medium tracking-wider uppercase backdrop-blur-md border ${
                  connectionState === ConnectionState.CONNECTED 
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300' 
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              }`}>
                  {connectionState === ConnectionState.CONNECTED ? `System Online • ${mode}` : 'System Offline'}
              </div>
           </div>

           {/* Controls */}
           <div className="flex items-center gap-6 mt-8">
              <button 
                onClick={() => setSettings(prev => ({ ...prev, permissions: { ...prev.permissions, camera: !prev.permissions.camera } }))}
                className={`p-4 rounded-full transition-all ${settings.permissions.camera ? 'bg-slate-700 text-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.3)]' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}
              >
                 {settings.permissions.camera ? <Video size={24} /> : <VideoOff size={24} />}
              </button>

              <button 
                onClick={connectionState === ConnectionState.CONNECTED ? stopSession : startSession}
                className={`p-8 rounded-full transition-all transform hover:scale-105 active:scale-95 shadow-2xl ${
                    connectionState === ConnectionState.CONNECTED
                    ? 'bg-rose-500/20 text-rose-500 border-2 border-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.4)]'
                    : 'bg-cyan-500/20 text-cyan-500 border-2 border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.4)]'
                }`}
              >
                  {connectionState === ConnectionState.CONNECTED ? <Power size={32} /> : <Mic size={32} />}
              </button>

              <button className="p-4 rounded-full bg-slate-800 text-slate-500 hover:bg-slate-700 hover:text-slate-200 transition-all">
                 <Settings size={24} />
              </button>
           </div>
           
           {/* Hidden Video Elements for Processing */}
           <video ref={videoRef} className="hidden" autoPlay playsInline muted />
           <canvas ref={canvasRef} className="hidden" />

        </div>

        {/* Right Panel: Context & Logs */}
        <div className="lg:col-span-1 min-w-0 space-y-6 flex flex-col h-full overflow-y-auto pb-20 lg:pb-0">
           <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
              <h3 className="text-slate-300 font-medium mb-2">Context Awareness</h3>
              <div className="flex flex-wrap gap-2">
                 <span className="px-2 py-1 bg-slate-700 rounded text-xs text-slate-400">Home</span>
                 <span className="px-2 py-1 bg-slate-700 rounded text-xs text-slate-400">Night Time</span>
                 <span className="px-2 py-1 bg-slate-700 rounded text-xs text-slate-400">WiFi: Strong</span>
                 <span className="px-2 py-1 bg-slate-700 rounded text-xs text-slate-400">Battery: 85%</span>
              </div>
           </div>

           <EmotionWidget logs={emotionLogs} />
           
           <div className="flex-1 bg-slate-800/30 rounded-xl border border-slate-700 p-4 relative overflow-hidden">
               <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent opacity-50 pointer-events-none" />
               <h3 className="text-slate-300 font-medium mb-4">System Log</h3>
               <div className="space-y-2 text-xs font-mono text-slate-500 h-full overflow-y-auto pb-8">
                   <p>[SYSTEM] Boot sequence initialized...</p>
                   <p>[SYSTEM] Sensors active.</p>
                   {connectionState === ConnectionState.CONNECTED && <p className="text-emerald-500">[NETWORK] Live connection established.</p>}
                   {tasks.length > 0 && <p className="text-blue-400">[TASK] {tasks.length} active tasks scheduled.</p>}
                   {emotionLogs.length > 0 && <p className="text-pink-400">[EMOTION] Detected user sentiment change.</p>}
               </div>
           </div>
        </div>

      </div>
    </div>
  );
}