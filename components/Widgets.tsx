import React from 'react';
import { LineChart, Line, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { EmotionLog, HealthData, Task } from '../types';
import { Activity, Moon, ListCheck, HeartPulse } from 'lucide-react';

interface HealthWidgetProps {
  data: HealthData[];
}

export const HealthWidget: React.FC<HealthWidgetProps> = ({ data }) => {
  return (
    <div className="bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-700 w-full">
      <div className="flex items-center gap-2 mb-4">
        <Activity className="text-emerald-400" size={20} />
        <h3 className="text-lg font-semibold text-slate-200">Activity & Health</h3>
      </div>
      <div className="h-40 w-full" style={{ minHeight: '160px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
             <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px' }} 
                itemStyle={{ color: '#e2e8f0' }}
                cursor={{ stroke: '#475569' }}
             />
            <Line type="monotone" dataKey="steps" stroke="#10b981" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#10b981' }} />
            <Line type="monotone" dataKey="heartRate" stroke="#f43f5e" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#f43f5e' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-400">
        <span>Steps: {data[data.length - 1]?.steps || 0}</span>
        <span>HR: {data[data.length - 1]?.heartRate || 0} bpm</span>
      </div>
    </div>
  );
};

interface SleepWidgetProps {
  data: HealthData[];
}

export const SleepWidget: React.FC<SleepWidgetProps> = ({ data }) => {
   return (
    <div className="bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-700 w-full">
      <div className="flex items-center gap-2 mb-4">
        <Moon className="text-indigo-400" size={20} />
        <h3 className="text-lg font-semibold text-slate-200">Sleep Analysis</h3>
      </div>
      <div className="h-40 w-full" style={{ minHeight: '160px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px' }} 
                itemStyle={{ color: '#e2e8f0' }}
                cursor={{ fill: '#334155', opacity: 0.4 }}
             />
            <Bar dataKey="sleepHours" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
       <div className="mt-2 text-xs text-slate-400">
        Last Night: {data[data.length - 1]?.sleepHours || 0} hrs
      </div>
    </div>
  );
};

interface EmotionWidgetProps {
  logs: EmotionLog[];
}

export const EmotionWidget: React.FC<EmotionWidgetProps> = ({ logs }) => {
  return (
    <div className="bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-700 w-full">
      <div className="flex items-center gap-2 mb-4">
        <HeartPulse className="text-pink-400" size={20} />
        <h3 className="text-lg font-semibold text-slate-200">Emotional Resonance</h3>
      </div>
      <div className="space-y-3 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
        {logs.length === 0 ? (
          <p className="text-slate-500 text-sm">No emotions logged yet.</p>
        ) : (
          logs.slice().reverse().map((log) => (
            <div key={log.id} className="flex justify-between items-center bg-slate-700/50 p-2 rounded">
              <span className="capitalize text-slate-300">{log.emotion}</span>
              <div className="flex items-center gap-2">
                 <div className="w-16 h-1 bg-slate-600 rounded-full overflow-hidden">
                    <div 
                        className="h-full bg-pink-500" 
                        style={{ width: `${(log.intensity / 10) * 100}%` }}
                    />
                 </div>
                 <span className="text-xs text-slate-400">{new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface TasksWidgetProps {
  tasks: Task[];
  onComplete: (id: string) => void;
}

export const TasksWidget: React.FC<TasksWidgetProps> = ({ tasks, onComplete }) => {
  return (
    <div className="bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-700 col-span-1 md:col-span-2 lg:col-span-1 w-full">
      <div className="flex items-center gap-2 mb-4">
        <ListCheck className="text-blue-400" size={20} />
        <h3 className="text-lg font-semibold text-slate-200">Tasks & Automation</h3>
      </div>
      <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
        {tasks.filter(t => !t.completed).length === 0 ? (
          <p className="text-slate-500 text-sm">All caught up.</p>
        ) : (
          tasks.filter(t => !t.completed).map((task) => (
            <div key={task.id} className="flex items-center justify-between bg-slate-700/50 p-3 rounded group hover:bg-slate-700 transition-colors">
              <div className="flex flex-col">
                 <span className="text-slate-200 text-sm">{task.title}</span>
                 {task.time && <span className="text-slate-400 text-xs">{task.time}</span>}
              </div>
              <button 
                onClick={() => onComplete(task.id)}
                className="opacity-0 group-hover:opacity-100 bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded text-xs hover:bg-emerald-500/30 transition-all"
              >
                Done
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};