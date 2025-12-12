import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  isActive: boolean;
  volume: number; // 0 to 1
  mode: 'listening' | 'speaking' | 'thinking' | 'idle';
}

const Visualizer: React.FC<VisualizerProps> = ({ isActive, volume, mode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let tick = 0;

    const render = () => {
      tick++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      
      // Dynamic color based on mode
      let color = '100, 116, 139'; // Slate 500 (idle)
      if (mode === 'listening') color = '56, 189, 248'; // Sky 400
      else if (mode === 'speaking') color = '168, 85, 247'; // Purple 500
      else if (mode === 'thinking') color = '234, 179, 8'; // Yellow 500

      // Base radius
      let baseRadius = 40;
      if (isActive) baseRadius = 50 + volume * 50;

      // Draw glow
      const gradient = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.5, centerX, centerY, baseRadius * 2);
      gradient.addColorStop(0, `rgba(${color}, 0.8)`);
      gradient.addColorStop(1, `rgba(${color}, 0)`);
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius * 2, 0, Math.PI * 2);
      ctx.fill();

      // Draw core
      ctx.fillStyle = `rgba(${color}, 1)`;
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius * 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Draw animated rings if active
      if (isActive || mode === 'thinking') {
        ctx.strokeStyle = `rgba(${color}, 0.5)`;
        ctx.lineWidth = 2;
        
        for (let i = 0; i < 3; i++) {
          const ringRadius = baseRadius + (Math.sin(tick * 0.05 + i) * 10) + (volume * 20);
          ctx.beginPath();
          ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [isActive, volume, mode]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={300} 
      className="w-full max-w-[300px] h-auto mx-auto"
    />
  );
};

export default Visualizer;