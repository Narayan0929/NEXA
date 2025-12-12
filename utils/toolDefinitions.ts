import { FunctionDeclaration, Type } from "@google/genai";

export const setAlarmTool: FunctionDeclaration = {
  name: "setAlarm",
  description: "Sets an alarm for a specific time with an optional label.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      time: { type: Type.STRING, description: "Time for the alarm (e.g., '07:00 AM')" },
      label: { type: Type.STRING, description: "Label for the alarm" }
    },
    required: ["time"]
  }
};

export const createReminderTool: FunctionDeclaration = {
  name: "createReminder",
  description: "Creates a reminder for a task.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      task: { type: Type.STRING, description: "The task content" },
      time: { type: Type.STRING, description: "When to remind" }
    },
    required: ["task"]
  }
};

export const logEmotionTool: FunctionDeclaration = {
  name: "logEmotion",
  description: "Logs the user's current emotional state.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      emotion: { type: Type.STRING, description: "The emotion detected or stated (e.g., happy, stressed)" },
      intensity: { type: Type.NUMBER, description: "Intensity from 1 to 10" },
      notes: { type: Type.STRING, description: "Additional context about the emotion" }
    },
    required: ["emotion", "intensity"]
  }
};

export const searchWebTool: FunctionDeclaration = {
    name: "searchWeb",
    description: "Search the web for real-time information, news, or facts.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            query: { type: Type.STRING, description: "The search query" }
        },
        required: ["query"]
    }
}
