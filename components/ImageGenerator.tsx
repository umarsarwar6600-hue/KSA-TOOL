
import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_PROMPT_A } from '../constants';
import { ImageResult } from '../types';

type AspectRatio = "1:1" | "9:16" | "16:9";

const ImageGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [removeBg, setRemoveBg] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setUploadedImage(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateImage = async () => {
    if (!prompt.trim() && !uploadedImage) return;
    setLoading(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const contentsParts: any[] = [{ text: prompt || "A professional high-quality image." }];
      if (uploadedImage) {
        contentsParts.push({
          inlineData: {
            data: uploadedImage.split(',')[1],
            mimeType: 'image/png'
          }
        });
      }

      // Step 1: Logic optimization using Gemini 3 Flash
      const optimizerResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: contentsParts },
        config: {
          systemInstruction: SYSTEM_PROMPT_A,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              optimizedPrompt: { type: Type.STRING },
              suggestions: { type: Type.STRING }
            },
            required: ['optimizedPrompt', 'suggestions']
          }
        }
      });

      const optimization = JSON.parse(optimizerResponse.text || '{}');

      // Step 2: Image Generation
      let finalPrompt = optimization.optimizedPrompt;
      if (removeBg) {
        finalPrompt += " Ensure the subject is on a pure, solid white background for easy extraction.";
      }

      const finalParts: any[] = [{ text: finalPrompt }];
      if (uploadedImage) {
        finalParts.push({
          inlineData: {
            data: uploadedImage.split(',')[1],
            mimeType: 'image/png'
          }
        });
      }

      const imageResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: finalParts },
        config: {
          imageConfig: { 
            aspectRatio: aspectRatio 
          }
        }
      });

      let imageUrl = '';
      for (const part of imageResponse.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        }
      }

      // Optional Step 3: Auto-Remove Background if toggled
      if (imageUrl && removeBg) {
        const bgRemovalResponse = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [
              { inlineData: { data: imageUrl.split(',')[1], mimeType: 'image/png' } },
              { text: "Remove the background of this image completely and return only the subject on a transparent-ready pure white background." }
            ]
          }
        });
        for (const part of bgRemovalResponse.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          }
        }
      }

      if (!imageUrl) throw new Error("No image data returned. Ensure your API key is valid.");

      setResult({
        url: imageUrl,
        suggestion: optimization.suggestions,
        originalPrompt: prompt
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred. Please check your API usage limits.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <div className="md:col-span-2 space-y-6">
            <div>
              <label className="block text-sm font-bold uppercase tracking-wider text-gray-500 mb-2">
                Describe your vision
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. A realistic coffee mug mockup on a wooden table with morning sunlight..."
                className="w-full h-32 p-4 bg-offwhite border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald outline-none transition-all resize-none text-lg"
              />
            </div>
            
            <div className="flex flex-wrap gap-8">
              <div>
                <label className="block text-sm font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Image Ratio
                </label>
                <div className="flex gap-3">
                  {(["1:1", "9:16", "16:9"] as AspectRatio[]).map((ratio) => (
                    <button
                      key={ratio}
                      onClick={() => setAspectRatio(ratio)}
                      className={`px-6 py-2 rounded-lg font-bold text-sm transition-all border ${
                        aspectRatio === ratio 
                        ? 'bg-navy text-white border-navy' 
                        : 'bg-white text-gray-500 border-gray-200 hover:border-emerald'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Post-Processing
                </label>
                <button
                  onClick={() => setRemoveBg(!removeBg)}
                  className={`flex items-center gap-3 px-6 py-2 rounded-lg font-bold text-sm transition-all border ${
                    removeBg 
                    ? 'bg-emerald/10 text-emerald border-emerald' 
                    : 'bg-white text-gray-500 border-gray-200 hover:border-emerald'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${removeBg ? 'bg-emerald border-emerald' : 'border-gray-300'}`}>
                    {removeBg && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                  </span>
                  REMOVE BACKGROUND
                </button>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col">
            <label className="block text-sm font-bold uppercase tracking-wider text-gray-500 mb-2">
              Reference Image
            </label>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`flex-1 border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden min-h-[150px] ${uploadedImage ? 'border-emerald' : 'border-gray-200 hover:border-emerald hover:bg-emerald/5'}`}
            >
              {uploadedImage ? (
                <img src={uploadedImage} alt="Uploaded" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center p-4">
                  <span className="text-3xl mb-2 block">📁</span>
                  <span className="text-xs font-semibold text-gray-400">Upload Reference</span>
                </div>
              )}
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
            </div>
          </div>
        </div>

        <button
          onClick={generateImage}
          disabled={loading || (!prompt.trim() && !uploadedImage)}
          className="w-full gradient-btn text-white font-bold py-4 px-8 rounded-xl shadow-lg disabled:opacity-50 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          {loading ? 'GENERATING...' : 'GENERATE IMAGE'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100 font-medium">
          {error}
        </div>
      )}

      {result && (
        <div className="grid md:grid-cols-2 gap-8 animate-fadeIn">
          <div className="bg-white p-2 rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <img src={result.url} alt="Generated" className="w-full h-auto rounded-xl object-cover" />
          </div>
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-emerald/10">
              <h3 className="text-navy font-bold mb-3 flex items-center gap-2">✨ AI Improvements</h3>
              <div className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap italic bg-offwhite p-4 rounded-lg border border-gray-100">
                {result.suggestion}
              </div>
            </div>
            <div className="flex gap-4">
              <a 
                href={result.url} 
                download="generated-image.png" 
                className="flex-1 gradient-btn text-white font-bold py-3 rounded-xl text-center shadow-md"
              >
                Download Image
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageGenerator;
