
import React, { useState, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";

const ImageProcessor: React.FC = () => {
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [targetWidth, setTargetWidth] = useState<number>(2000);
  const [targetHeight, setTargetHeight] = useState<number>(2000);
  const [unit, setUnit] = useState<'px' | 'in'>('px');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setSourceImage(ev.target.result);
        setProcessedImage(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const processImage = async (task: 'remove-bg' | 'upscale') => {
    const imgToProcess = processedImage || sourceImage;
    if (!imgToProcess) return;
    
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const prompt = task === 'remove-bg' 
        ? "Remove the background of this image completely. Return only the subject on a pure white background. High precision edges."
        : "Upscale this image to Ultra HD quality. Remove noise, sharpen edges, and enhance textures while keeping it 100% realistic.";

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: imgToProcess.split(',')[1], mimeType: 'image/png' } },
            { text: prompt }
          ]
        }
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setProcessedImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (err) {
      console.error(err);
      alert("Error during processing. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const downloadImage = (format: 'png' | 'jpg' | 'pdf') => {
    const img = processedImage || sourceImage;
    if (!img) return;

    if (format !== 'pdf') {
      const link = document.createElement('a');
      link.href = img;
      link.download = `ksa-processed-${Date.now()}.${format}`;
      link.click();
    } else {
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(`<html><body style="margin:0;display:flex;justify-content:center;align-items:center;"><img src="${img}" style="max-width:100%; height:auto;"></body></html>`);
        setTimeout(() => {
          win.print();
          win.close();
        }, 500);
      }
    }
  };

  const setPreset = (type: 'etsy' | 'original') => {
    if (type === 'etsy') {
      setUnit('px');
      setTargetWidth(2000);
      setTargetHeight(2000);
    } else {
      // Logic for original would usually involve reading img.naturalWidth
      // We'll reset to a high standard
      setTargetWidth(3000);
      setTargetHeight(3000);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="grid md:grid-cols-2 gap-8">
        {/* Control Panel */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="font-bold text-sm uppercase tracking-widest text-gray-500 mb-4">1. Select Image</h3>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${sourceImage ? 'border-emerald bg-emerald/5' : 'border-gray-200 hover:border-emerald'}`}
            >
              {sourceImage ? (
                <div className="relative group">
                  <img src={sourceImage} className="max-h-40 rounded-lg shadow-md" alt="Source" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg transition-opacity">
                    <span className="text-white text-xs font-bold">CHANGE IMAGE</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-offwhite flex items-center justify-center text-emerald text-xl font-bold">+</div>
                  <span className="text-sm font-medium text-gray-500">Upload Asset for Processing</span>
                </>
              )}
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="font-bold text-sm uppercase tracking-widest text-gray-500 mb-4">2. Processing Options</h3>
            <div className="grid grid-cols-1 gap-3">
              <button 
                onClick={() => processImage('remove-bg')}
                disabled={!sourceImage || loading}
                className="w-full py-4 px-4 bg-navy text-white font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-black transition-all disabled:opacity-50 shadow-sm"
              >
                ✂️ REMOVE BACKGROUND
              </button>
              
              <button 
                onClick={() => processImage('upscale')}
                disabled={!sourceImage || loading}
                className="w-full py-4 px-4 bg-emerald text-white font-bold rounded-xl flex items-center justify-center gap-2 hover:brightness-95 transition-all disabled:opacity-50 shadow-sm"
              >
                🚀 ENHANCE TO ULTRA HD
              </button>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Dimensions & Export</span>
                <div className="flex gap-2">
                  <button onClick={() => setPreset('etsy')} className="text-[10px] bg-offwhite px-2 py-1 rounded border border-gray-200 text-gray-600 font-bold hover:bg-white">ETSY (2K)</button>
                  <button onClick={() => setPreset('original')} className="text-[10px] bg-offwhite px-2 py-1 rounded border border-gray-200 text-gray-600 font-bold hover:bg-white">HD (3K)</button>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 font-bold ml-1">WIDTH</span>
                  <input 
                    type="number" 
                    value={targetWidth} 
                    onChange={e => setTargetWidth(Number(e.target.value))}
                    className="w-full p-2 bg-offwhite border border-gray-200 rounded-lg text-sm font-medium outline-none focus:ring-1 focus:ring-emerald"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 font-bold ml-1">HEIGHT</span>
                  <input 
                    type="number" 
                    value={targetHeight} 
                    onChange={e => setTargetHeight(Number(e.target.value))}
                    className="w-full p-2 bg-offwhite border border-gray-200 rounded-lg text-sm font-medium outline-none focus:ring-1 focus:ring-emerald"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 font-bold ml-1">UNIT</span>
                  <select 
                    value={unit} 
                    onChange={e => setUnit(e.target.value as 'px' | 'in')}
                    className="w-full p-2 bg-offwhite border border-gray-200 rounded-lg text-sm font-bold outline-none"
                  >
                    <option value="px">PX</option>
                    <option value="in">IN</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="bg-white p-6 rounded-2xl shadow-xl border border-gray-100 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-sm uppercase tracking-widest text-gray-500">Live Preview</h3>
            {processedImage && (
              <button 
                onClick={() => setProcessedImage(null)}
                className="text-[10px] font-bold text-red-400 hover:text-red-600 uppercase"
              >
                Reset to Original
              </button>
            )}
          </div>
          
          <div className="flex-1 bg-offwhite rounded-xl border border-gray-100 flex items-center justify-center overflow-hidden min-h-[400px] relative">
            {processedImage ? (
              <img src={processedImage} className="max-w-full max-h-full object-contain animate-fadeIn" alt="Processed" />
            ) : sourceImage ? (
              <img src={sourceImage} className="max-w-full max-h-full object-contain opacity-50" alt="Preview" />
            ) : (
              <div className="text-center p-8">
                <p className="text-gray-300 text-sm italic">Upload an image to start processing.</p>
              </div>
            )}
            
            {loading && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 border-4 border-emerald border-t-transparent rounded-full animate-spin"></div>
                <span className="text-[10px] font-bold text-navy uppercase tracking-widest animate-pulse">AI is working...</span>
              </div>
            )}
          </div>

          {(processedImage || sourceImage) && (
            <div className="mt-6">
              <p className="text-[10px] font-bold text-gray-400 mb-3 uppercase tracking-widest">Download Ready</p>
              <div className="grid grid-cols-3 gap-3">
                <button 
                  onClick={() => downloadImage('png')} 
                  className="py-3 bg-emerald text-white text-xs font-bold rounded-xl hover:brightness-95 shadow-sm transition-all flex items-center justify-center gap-1"
                >
                  PNG
                </button>
                <button 
                  onClick={() => downloadImage('jpg')} 
                  className="py-3 bg-navy text-white text-xs font-bold rounded-xl hover:bg-black shadow-sm transition-all flex items-center justify-center gap-1"
                >
                  JPG
                </button>
                <button 
                  onClick={() => downloadImage('pdf')} 
                  className="py-3 bg-white border border-gray-200 text-gray-600 text-xs font-bold rounded-xl hover:bg-gray-50 shadow-sm transition-all flex items-center justify-center gap-1"
                >
                  PDF
                </button>
              </div>
              <p className="mt-4 text-[9px] text-gray-400 text-center italic">
                Optimized for Etsy and POD platforms.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageProcessor;
