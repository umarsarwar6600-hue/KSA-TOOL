
import React, { useState, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";

type TraceProfile = 'logo' | 'illustration' | 'silhouette' | 'text';
type DetailLevel = 'low' | 'medium' | 'high' | 'ultra';

const VectorGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [svgCode, setSvgCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<TraceProfile>('logo');
  const [detail, setDetail] = useState<DetailLevel>('high');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setUploadedImage(ev.target.result);
        setSvgCode(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateVector = async () => {
    if (!prompt.trim() && !uploadedImage) return;
    setLoading(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const profileContext = {
        logo: "Focus on clean, symmetrical paths, sharp corners, and solid brand colors. Minimize anchor points while maintaining perfect curves.",
        illustration: "Capture artistic details, use layered fills, and maintain complex color transitions. High fidelity reconstruction.",
        silhouette: "Ignore internal details. Focus solely on the outer boundary path with extreme precision. Solid black/monochrome output.",
        text: "Prioritize font-like precision. Ensure letters have sharp edges and internal 'holes' (counters) are correctly subtracted."
      }[profile];

      const systemInstruction = `You are the KSA POWER-TRACE ENGINE. You convert raster pixels or text descriptions into PRODUCTION-READY SVG files.

RULES:
1. OUTPUT ONLY RAW SVG CODE. No markdown, no text, no backticks.
2. USE HIGH-DENSITY PATH DATA. Use complex 'd' attributes with 'C' (curveto) and 'S' (smooth curveto) commands for absolute smoothness.
3. VIEWBOX: Always use a responsive 'viewBox' (e.g., 0 0 1000 1000).
4. VALIDITY: Must include 'xmlns="http://www.w3.org/2000/svg"'.
5. TRACING LOGIC: If an image is provided, reconstruct its visual essence as if using Adobe Illustrator's 'High Fidelity Photo' trace.
6. PRECISION: Current detail level is ${detail}. For 'ultra', use maximum coordinate precision (3 decimal places).
7. PROFILE: Use the following style logic: ${profileContext}.`;

      const contentsParts: any[] = [];
      if (uploadedImage) {
        contentsParts.push({
          inlineData: {
            data: uploadedImage.split(',')[1],
            mimeType: 'image/png'
          }
        });
        contentsParts.push({ 
          text: `PERFORM POWER-TRACE. Convert this image into a professional SVG. 
          Specific instruction: ${prompt || "Reconstruct the image as a high-quality vector."}
          Fidelity level: ${detail}. Profile: ${profile}.` 
        });
      } else {
        contentsParts.push({ 
          text: `GENERATE ORIGINAL VECTOR. Create a professional SVG based on: ${prompt}. 
          Style: ${profileContext}. Detail: ${detail}.` 
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: { parts: contentsParts },
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.1, // Minimum temperature for maximum path precision
        }
      });

      let rawText = response.text || '';
      
      // Powerful Cleaning Logic
      let cleanCode = rawText
        .replace(/```svg/gi, '')
        .replace(/```xml/gi, '')
        .replace(/```/gi, '')
        .trim();
      
      const svgStart = cleanCode.toLowerCase().indexOf('<svg');
      const svgEnd = cleanCode.toLowerCase().lastIndexOf('</svg>');
      
      if (svgStart !== -1 && svgEnd !== -1) {
        cleanCode = cleanCode.substring(svgStart, svgEnd + 6);
      }

      if (!cleanCode.startsWith('<svg')) {
        throw new Error("Tracing engine returned incomplete data. Please try a higher detail setting.");
      }

      setSvgCode(cleanCode);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Trace failed. The image might be too complex for the current profile.");
    } finally {
      setLoading(false);
    }
  };

  const downloadSvg = () => {
    if (!svgCode) return;
    const blob = new Blob([svgCode], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ksa-power-trace-${Date.now()}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="grid md:grid-cols-2 gap-8">
        {/* Input & Control Panel */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="font-bold text-sm uppercase tracking-widest text-gray-500 mb-6 flex items-center justify-between">
              Engine Configuration
              <span className="bg-emerald/10 text-emerald text-[10px] px-2 py-1 rounded">PRO MODE</span>
            </h3>
            
            <div className="space-y-6">
              {/* Profile Selection */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 mb-3 uppercase tracking-wider">Trace Profile</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['logo', 'illustration', 'silhouette', 'text'] as TraceProfile[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setProfile(p)}
                      className={`py-3 px-4 rounded-xl text-xs font-bold uppercase transition-all border ${
                        profile === p 
                        ? 'bg-navy text-white border-navy shadow-md' 
                        : 'bg-offwhite text-gray-400 border-gray-100 hover:border-emerald'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Detail Slider (Simulated via Buttons) */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 mb-3 uppercase tracking-wider">Path Fidelity (Detail)</label>
                <div className="flex gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as DetailLevel[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDetail(d)}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${
                        detail === d ? 'bg-emerald text-white' : 'bg-offwhite text-gray-300'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-50">
                <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase">Custom Prompting</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Sharp edges, 4 colors only, transparent background..."
                  className="w-full h-20 p-3 bg-offwhite border border-gray-200 rounded-xl focus:ring-1 focus:ring-emerald outline-none text-sm transition-all resize-none"
                />
              </div>

              {/* File Drop */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${uploadedImage ? 'border-emerald bg-emerald/5' : 'border-gray-200 hover:border-emerald'}`}
              >
                {uploadedImage ? (
                  <div className="relative group">
                    <img src={uploadedImage} className="max-h-24 rounded-lg shadow-lg" alt="Source" />
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                       <span className="text-white text-[10px] font-bold">REPLACE IMAGE</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-10 h-10 bg-offwhite rounded-full flex items-center justify-center text-gray-400">📁</div>
                    <span className="text-[11px] font-bold text-gray-500 uppercase">Upload Raster for Tracing</span>
                  </>
                )}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
              </div>
            </div>

            <button
              onClick={generateVector}
              disabled={loading || (!prompt.trim() && !uploadedImage)}
              className="w-full mt-8 py-5 gradient-btn text-white font-black rounded-2xl shadow-xl disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-3"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                  CALCULATING PATHS...
                </>
              ) : (
                <>
                  <span className="text-xl">⚡</span>
                  START POWER TRACE
                </>
              )}
            </button>
            
            {error && (
              <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-xl text-xs font-bold border border-red-100 animate-shake">
                ⚠️ {error}
              </div>
            )}
          </div>
        </div>

        {/* Output & Preview Panel */}
        <div className="flex flex-col gap-6">
          <div className="bg-white p-2 rounded-3xl shadow-2xl border border-gray-100 flex flex-col h-full overflow-hidden">
            <div className="p-4 border-b border-gray-50 flex justify-between items-center bg-white">
              <h3 className="font-bold text-xs uppercase tracking-widest text-navy">Vector Canvas</h3>
              {svgCode && (
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                </div>
              )}
            </div>
            
            <div className="flex-1 bg-offwhite flex items-center justify-center min-h-[500px] relative p-12 transparency-grid">
              {svgCode ? (
                <div 
                  className="w-full h-full flex items-center justify-center svg-render-container"
                  dangerouslySetInnerHTML={{ __html: svgCode }}
                />
              ) : (
                <div className="text-center opacity-10">
                  <div className="text-8xl mb-4 grayscale">📐</div>
                  <p className="text-sm font-black uppercase tracking-widest">Awaiting Input</p>
                </div>
              )}
              
              {loading && (
                <div className="absolute inset-0 bg-white/90 backdrop-blur-md flex flex-col items-center justify-center gap-6 z-10">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-emerald/20 rounded-full"></div>
                    <div className="w-16 h-16 border-4 border-emerald border-t-transparent rounded-full animate-spin absolute top-0"></div>
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-black text-navy uppercase tracking-[0.2em] block mb-1">Vector Reconstruction</span>
                    <span className="text-[10px] text-gray-500 font-mono animate-pulse">Processing Bezier Coordinates...</span>
                  </div>
                </div>
              )}
            </div>

            {svgCode && (
              <div className="p-6 bg-white border-t border-gray-50">
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={downloadSvg}
                    className="py-4 bg-emerald text-white font-black rounded-2xl shadow-lg hover:shadow-emerald/20 hover:brightness-105 transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    📥 SAVE AS .SVG
                  </button>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(svgCode);
                      alert("SVG Source copied to clipboard!");
                    }}
                    className="py-4 bg-navy text-white font-black rounded-2xl shadow-lg hover:bg-black transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    📋 COPY CODE
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      <style>{`
        .svg-render-container svg {
          width: 100%;
          height: 100%;
          max-width: 100%;
          max-height: 100%;
          filter: drop-shadow(0 10px 20px rgba(0,0,0,0.1));
        }
        .transparency-grid {
          background-image: 
            linear-gradient(45deg, #eef1f5 25%, transparent 25%), 
            linear-gradient(-45deg, #eef1f5 25%, transparent 25%), 
            linear-gradient(45deg, transparent 75%, #eef1f5 75%), 
            linear-gradient(-45deg, transparent 75%, #eef1f5 75%);
          background-size: 24px 24px;
          background-position: 0 0, 0 12px, 12px -12px, -12px 0px;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake { animation: shake 0.2s ease-in-out 0s 2; }
      `}</style>
    </div>
  );
};

export default VectorGenerator;
