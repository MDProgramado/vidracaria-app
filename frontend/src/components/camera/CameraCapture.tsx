import React, { useRef, useState, useCallback } from 'react';

interface CameraCaptureProps {
  onCapture: (file: File) => void;
  onCancel: () => void;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      setError('Não foi possível acessar a câmera: ' + err.message);
    }
  }, []);

  React.useEffect(() => {
    startCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [startCamera]); // stream is intentionally omitted to avoid loops

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Add Date/Time Stamp
    const now = new Date();
    const timestamp = now.toLocaleString('pt-BR');
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(10, canvas.height - 40, 250, 30);
    
    ctx.font = '16px Arial';
    ctx.fillStyle = 'white';
    ctx.fillText(timestamp, 20, canvas.height - 20);

    // Compress to JPEG
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `medicao_${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
        
        // Stop camera
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
      }
    }, 'image/jpeg', 0.85); // 85% quality
  };

  if (error) {
    return (
      <div className="bg-red-50 p-6 rounded-xl text-center">
        <p className="text-red-600 mb-4">{error}</p>
        <p className="text-sm text-gray-600 mb-4">Fallback: Tire uma foto usando a câmera do celular e faça o upload abaixo.</p>
        <input 
          type="file" 
          accept="image/*" 
          capture="environment"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              onCapture(e.target.files[0]);
            }
          }}
          className="block w-full text-sm text-gray-500
            file:mr-4 file:py-2 file:px-4
            file:rounded-full file:border-0
            file:text-sm file:font-semibold
            file:bg-blue-50 file:text-blue-700
            hover:file:bg-blue-100"
        />
        <button onClick={onCancel} className="mt-6 text-gray-500 underline">Voltar</button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col">
      <div className="flex-1 relative">
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          className="absolute inset-0 w-full h-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" />
      </div>
      
      <div className="bg-black pb-8 pt-4 px-6 flex justify-between items-center">
        <button 
          onClick={onCancel}
          className="text-white px-4 py-2"
        >
          Cancelar
        </button>
        
        <button 
          onClick={handleCapture}
          className="w-16 h-16 bg-white rounded-full border-4 border-gray-300 flex items-center justify-center focus:outline-none active:scale-95 transition-transform"
        >
          <div className="w-12 h-12 bg-white rounded-full border-2 border-black" />
        </button>
        
        <div className="w-20" /> {/* Spacer for flex balance */}
      </div>
    </div>
  );
};
