import { useRef, useImperativeHandle, forwardRef } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Trash2 } from 'lucide-react';

export interface SignaturePadRef {
  isEmpty: () => boolean;
  clear: () => void;
  toDataURL: () => string;
}

export const SignaturePad = forwardRef<SignaturePadRef>((_props, ref) => {
  const sigCanvas = useRef<SignatureCanvas>(null);

  useImperativeHandle(ref, () => ({
    isEmpty: () => sigCanvas.current?.isEmpty() || true,
    clear: () => sigCanvas.current?.clear(),
    toDataURL: () => sigCanvas.current?.toDataURL('image/png') || ''
  }));

  return (
    <div className="border-2 border-gray-300 rounded-lg bg-gray-50 relative overflow-hidden flex flex-col">
      {/* Linha guia pontilhada no meio do canvas */}
      <div className="absolute top-1/2 left-4 right-4 border-b-2 border-dashed border-gray-300 pointer-events-none" />
      
      <SignatureCanvas 
        ref={sigCanvas}
        canvasProps={{
          className: "w-full h-40 cursor-crosshair touch-none"
        }}
        backgroundColor="transparent"
        penColor="#000000"
      />
      
      <div className="absolute bottom-2 right-2">
        <button 
          type="button"
          onClick={() => sigCanvas.current?.clear()}
          className="flex items-center gap-1 bg-gray-200 text-gray-700 hover:bg-gray-300 px-3 py-1 rounded text-sm font-bold shadow-sm"
        >
          <Trash2 size={16} /> Limpar
        </button>
      </div>
    </div>
  );
});

SignaturePad.displayName = 'SignaturePad';
