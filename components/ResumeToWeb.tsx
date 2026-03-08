
import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";

interface ExtractedData {
  name: string;
  title: string;
  summary: string;
  skills: string[];
  education: any[];
  experience: any[];
  achievements: string[];
  goals: string;
  contact: any;
}

interface UploadedFile {
  data: string;
  mimeType: string;
  name: string;
  preview?: string;
}

const ResumeToWeb: React.FC = () => {
  const [step, setStep] = useState(0); // 0: Input, 1: Summary/Questions, 2: Generating, 3: Result
  const [cvText, setCvText] = useState('');
  const [modificationPrompt, setModificationPrompt] = useState('');
  const [refinementInput, setRefinementInput] = useState('');
  const [profilePicUrl, setProfilePicUrl] = useState('');
  const [profilePicFile, setProfilePicFile] = useState<UploadedFile | null>(null);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [designPrefs, setDesignPrefs] = useState({
    colorScheme: 'Dark',
    customHex: '',
    style: 'Corporate',
    font: 'Modern'
  });
  const [generatedCode, setGeneratedCode] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const profilePicInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError("File is too large. Maximum size is 10MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const fullBase64 = ev.target?.result as string;
      const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      
      setUploadedFile({
        data: fullBase64.split(',')[1],
        mimeType: mime,
        name: file.name,
        preview: mime.startsWith('image/') ? fullBase64 : undefined
      });
      setCvText(''); 
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleProfilePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const fullBase64 = ev.target?.result as string;
      setProfilePicFile({
        data: fullBase64,
        mimeType: file.type,
        name: file.name,
        preview: fullBase64
      });
      setProfilePicUrl('');
    };
    reader.readAsDataURL(file);
  };

  const extractAndModify = async () => {
    if (!cvText.trim() && !uploadedFile) {
      setError("Please provide a resume file or text.");
      return;
    }
    setLoading(true);
    setError(null);
    
    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) throw new Error("API configuration is missing.");

      const ai = new GoogleGenAI({ apiKey });
      
      // Explicit prompt for "Previous Resume Update"
      const prompt = `Act as an expert Career Consultant and Resume Editor.
      TASK: 
      1. Extract all data from the "Source Resume" provided.
      2. APPLY THESE UPDATES: "${modificationPrompt || 'No specific changes requested, just extract as is.'}"
      
      If the user asked to change a job title, add a skill, or rewrite a section, you MUST prioritize their instructions over the text in the original resume.
      
      Output ONLY valid JSON:
      {
        "name": "string",
        "title": "string",
        "summary": "string (updated/polished)",
        "skills": ["array", "of", "strings"],
        "education": [{"degree": "...", "institute": "...", "year": "..."}],
        "experience": [{"role": "...", "company": "...", "duration": "...", "description": "..."}],
        "achievements": ["string"],
        "goals": "string",
        "contact": {"email": "...", "phone": "...", "linkedin": "...", "github": "..."}
      }`;

      let contents: any;
      if (uploadedFile) {
        contents = {
          parts: [
            { inlineData: { data: uploadedFile.data, mimeType: uploadedFile.mimeType } },
            { text: prompt }
          ]
        };
      } else {
        contents = {
          parts: [{ text: `${prompt}\n\nSource Resume Content:\n${cvText}` }]
        };
      }

      const result = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents,
        config: { responseMimeType: 'application/json' }
      });

      const parsedData = JSON.parse(result.text || '{}');
      setExtractedData(parsedData);
      setStep(1);
    } catch (err: any) {
      setError(`Processing Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const refineDataAI = async () => {
    if (!refinementInput.trim()) return;
    setRefining(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const prompt = `You are a Resume Polish Bot. 
      Current Resume Data: ${JSON.stringify(extractedData)}
      
      User wants to refine/change: "${refinementInput}"
      
      Update the JSON fields. If they ask to "shorten", "add", or "modify", do exactly that. 
      Return ONLY the updated JSON.`;

      const result = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });

      setExtractedData(JSON.parse(result.text || '{}'));
      setRefinementInput('');
    } catch (err) {
      alert("Refinement failed. Try a different instruction.");
    } finally {
      setRefining(false);
    }
  };

  const generatePortfolio = async () => {
    setLoading(true);
    setStep(2);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const finalImgSrc = profilePicFile ? "##USER_PROFILE_PHOTO##" : (profilePicUrl || 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?q=80&w=300&h=300&auto=format&fit=crop');

      const prompt = `
        Create a high-end, responsive, single-file HTML portfolio website for:
        ${JSON.stringify(extractedData)}
        
        Design Specifications:
        - Primary Color: ${designPrefs.colorScheme === 'Custom' ? designPrefs.customHex : designPrefs.colorScheme === 'Dark' ? '#0B1C2D' : designPrefs.colorScheme === 'Emerald' ? '#19C37D' : '#F7F9FC'}
        - Theme Mode: ${designPrefs.colorScheme}
        - Visual Style: ${designPrefs.style}
        - Typography: ${designPrefs.font}
        - Profile Image: ${finalImgSrc}

        Guidelines:
        1. Clean, grid-based sections (Hero, About, Skills, Experience, Projects/Achievements, Contact).
        2. Mobile-first CSS.
        3. Use simple fade-in animations.
        4. If Image is ##USER_PROFILE_PHOTO##, leave it as is in the src attribute.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt
      });

      let code = response.text || '';
      code = code.replace(/```html/gi, '').replace(/```/gi, '').trim();
      if (profilePicFile) code = code.split("##USER_PROFILE_PHOTO##").join(profilePicFile.data);
      setGeneratedCode(code);
      setStep(3);
    } catch (err: any) {
      setError(`Site Building Error: ${err.message}`);
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  const downloadFile = () => {
    const blob = new Blob([generatedCode], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `portfolio_${extractedData?.name.toLowerCase().replace(/\s/g, '_') || 'site'}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {step === 0 && (
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 space-y-8">
          <div className="space-y-2 text-center">
            <h3 className="text-2xl font-black text-navy uppercase tracking-tighter italic">Update Previous Resume</h3>
            <p className="text-sm text-gray-400">Upload your old CV and tell the AI what to change or modernize.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-10">
            {/* Left Column: Source Input */}
            <div className="space-y-6">
               <div className="space-y-3">
                 <label className="text-[10px] font-black text-navy uppercase tracking-widest flex items-center gap-2">
                   <span className="w-2 h-2 bg-emerald rounded-full"></span> 1. Provide Previous CV
                 </label>
                 <div 
                    onClick={() => fileInputRef.current?.click()} 
                    className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all relative min-h-[150px] ${uploadedFile ? 'border-emerald bg-emerald/5' : 'border-gray-200 hover:border-emerald hover:bg-emerald/5'}`}
                 >
                  {uploadedFile && (
                    <button onClick={(e) => { e.stopPropagation(); setUploadedFile(null); }} className="absolute top-4 right-4 w-7 h-7 bg-white border rounded-full flex items-center justify-center text-red-500 shadow-sm z-10 hover:bg-red-50">✕</button>
                  )}
                  <div className="text-4xl">{uploadedFile ? '📄' : '📁'}</div>
                  <span className="text-[11px] font-bold text-navy text-center px-4 block truncate w-full italic">
                    {uploadedFile ? uploadedFile.name : 'Upload PDF / JPG / PNG'}
                  </span>
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".pdf,image/*" />
                </div>
               </div>

               <div className="space-y-3">
                 <label className="text-[10px] font-black text-navy uppercase tracking-widest flex items-center gap-2">
                   <span className="w-2 h-2 bg-emerald rounded-full"></span> 2. Request Changes
                 </label>
                 <textarea
                  value={modificationPrompt}
                  onChange={(e) => setModificationPrompt(e.target.value)}
                  className="w-full h-32 p-5 bg-navy/[0.02] border border-navy/10 rounded-[2rem] outline-none focus:ring-2 focus:ring-emerald text-[11px] font-medium leading-relaxed italic placeholder:text-gray-300"
                  placeholder="Tell the AI what to do. Examples:
- Change my role to 'Creative Director'
- Add that I just learned Cloud AWS
- Rewrite the summary to be more bold
- Remove my very first job in 2010..."
                />
               </div>
            </div>

            {/* Right Column: Identity & Extra */}
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-navy uppercase tracking-widest flex items-center gap-2">
                   <span className="w-2 h-2 bg-emerald rounded-full"></span> 3. Identity Photo
                </label>
                <div 
                  onClick={() => profilePicInputRef.current?.click()} 
                  className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all relative min-h-[150px] ${profilePicFile ? 'border-emerald bg-emerald/5' : 'border-gray-200 hover:border-emerald hover:bg-emerald/5'}`}
                >
                  {profilePicFile && (
                    <button onClick={(e) => { e.stopPropagation(); setProfilePicFile(null); }} className="absolute top-4 right-4 w-7 h-7 bg-white border rounded-full flex items-center justify-center text-red-500 shadow-sm z-10 hover:bg-red-50">✕</button>
                  )}
                  {profilePicFile?.preview ? (
                    <img src={profilePicFile.preview} className="w-20 h-20 object-cover rounded-full shadow-lg border-2 border-emerald" alt="Me" />
                  ) : (
                    <div className="text-4xl">👤</div>
                  )}
                  <span className="text-[11px] font-bold text-navy">{profilePicFile ? 'Identity Set' : 'Select From Gallery'}</span>
                  <input type="file" ref={profilePicInputRef} onChange={handleProfilePhotoChange} className="hidden" accept="image/*" />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Alternative: Paste CV Text</p>
                <textarea
                  value={cvText}
                  onChange={(e) => { setCvText(e.target.value); setUploadedFile(null); }}
                  className="w-full h-28 p-4 bg-offwhite border border-gray-100 rounded-2xl outline-none text-[10px] resize-none font-mono"
                  placeholder="Paste your resume text here instead..."
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-[10px] font-black text-center uppercase tracking-widest">
              ⚠️ {error}
            </div>
          )}

          <button 
            onClick={extractAndModify} 
            disabled={(!cvText.trim() && !uploadedFile) || loading} 
            className="w-full py-6 gradient-btn text-white font-black rounded-[2rem] shadow-2xl hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50 uppercase tracking-[0.2em] text-xs"
          >
            {loading ? 'MODERNIZING RESUME...' : 'ANALYZE & APPLY CHANGES'}
          </button>
        </div>
      )}

      {step === 1 && extractedData && (
        <div className="grid md:grid-cols-2 gap-8 animate-fadeIn">
          {/* Data Preview */}
          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 space-y-6">
            <h3 className="text-xl font-black text-navy uppercase tracking-tight italic">Content Check</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-5 bg-emerald/5 rounded-3xl border border-emerald/10">
                <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center overflow-hidden border shadow-sm">
                   {profilePicFile ? <img src={profilePicFile.preview} className="w-full h-full object-cover" /> : <span className="text-2xl">👤</span>}
                </div>
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase">{extractedData.name || 'Anonymous'}</p>
                  <p className="font-bold text-navy text-lg leading-tight">{extractedData.title || 'New Professional'}</p>
                </div>
              </div>
              <div className="p-5 bg-offwhite rounded-3xl border border-gray-100">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 italic">Professional Bio</p>
                <p className="text-[11px] text-navy leading-relaxed font-medium">{extractedData.summary}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 bg-navy text-white rounded-2xl text-center shadow-lg">
                  <p className="text-2xl font-black text-emerald">{extractedData.skills?.length || 0}</p>
                  <p className="text-[9px] font-black uppercase tracking-widest opacity-60">Tech Skills</p>
                </div>
                <div className="p-4 bg-emerald text-white rounded-2xl text-center shadow-lg">
                  <p className="text-2xl font-black text-navy">{extractedData.experience?.length || 0}</p>
                  <p className="text-[9px] font-black uppercase tracking-widest opacity-60">Milestones</p>
                </div>
              </div>
            </div>
          </div>

          {/* Controls & AI Refine */}
          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 flex flex-col justify-between">
            <div className="space-y-6">
              <h3 className="text-xl font-black text-navy uppercase tracking-tight italic">AI Fine-Tuning</h3>
              
              {/* Interactive Refine Box */}
              <div className="p-6 bg-navy text-white rounded-[2rem] space-y-4 shadow-xl border-t-4 border-emerald">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald rounded-full animate-pulse"></div>
                  <p className="text-[9px] font-black uppercase tracking-widest">Live AI Editor</p>
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={refinementInput}
                    onChange={(e) => setRefinementInput(e.target.value)}
                    placeholder="e.g. 'Make my title more senior'..."
                    className="flex-1 bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-xs outline-none focus:bg-white/20 transition-all placeholder:text-white/30"
                  />
                  <button 
                    onClick={refineDataAI} 
                    disabled={refining || !refinementInput.trim()} 
                    className="bg-emerald text-navy px-6 py-3 rounded-2xl text-[10px] font-black hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-emerald/20 disabled:opacity-50"
                  >
                    {refining ? '...' : 'APPLY'}
                  </button>
                </div>
                <p className="text-[8px] text-gray-400 italic font-medium">Chat with your data to fix any extraction mistakes or update specific points.</p>
              </div>

              {/* Design Selectors */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Color Palette</label>
                  <div className="flex flex-wrap gap-2">
                    {['Dark', 'Emerald', 'Light'].map(c => (
                      <button key={c} onClick={() => setDesignPrefs({...designPrefs, colorScheme: c})} className={`flex-1 py-3 rounded-xl text-[9px] font-black transition-all border ${designPrefs.colorScheme === c ? 'bg-navy text-white border-navy shadow-lg' : 'bg-offwhite text-gray-400 border-gray-100 hover:border-emerald'}`}>{c}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Visual Tone</label>
                  <div className="flex flex-wrap gap-2">
                    {['Creative', 'Corporate', 'Minimal'].map(s => (
                      <button key={s} onClick={() => setDesignPrefs({...designPrefs, style: s})} className={`flex-1 py-3 rounded-xl text-[9px] font-black transition-all border ${designPrefs.style === s ? 'bg-navy text-white border-navy shadow-lg' : 'bg-offwhite text-gray-400 border-gray-100 hover:border-emerald'}`}>{s}</button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button 
              onClick={generatePortfolio} 
              disabled={loading} 
              className="w-full py-6 bg-navy text-white font-black rounded-[2rem] shadow-2xl hover:bg-black active:scale-95 transition-all mt-8 uppercase tracking-[0.2em] text-xs"
            >
              GENERATE PORTFOLIO WEBSITE
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-8 animate-fadeIn text-center">
          <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border border-gray-100 space-y-8">
            <div className="text-7xl mx-auto drop-shadow-2xl">🚀</div>
            <div className="space-y-2">
              <h3 className="text-3xl font-black text-navy uppercase italic tracking-tighter">Site Deployment Ready</h3>
              <p className="text-gray-400 max-w-sm mx-auto text-[11px] font-medium leading-relaxed">Your professional portfolio has been modernized, coded, and is ready for the world.</p>
            </div>
            
            <div className="flex flex-col md:flex-row gap-4 justify-center pt-4">
              <button onClick={downloadFile} className="py-5 px-14 bg-emerald text-white font-black rounded-[2rem] shadow-2xl shadow-emerald/20 flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all uppercase tracking-widest text-xs">📥 DOWNLOAD INDEX.HTML</button>
              <button onClick={() => { navigator.clipboard.writeText(generatedCode); alert("Site code copied to clipboard!"); }} className="py-5 px-14 bg-navy text-white font-black rounded-[2rem] shadow-2xl shadow-navy/20 flex items-center justify-center gap-2 hover:bg-black active:scale-95 transition-all uppercase tracking-widest text-xs">📋 COPY SOURCE CODE</button>
            </div>

            <div className="p-8 bg-emerald/[0.03] rounded-[2.5rem] border border-emerald/10 text-left mt-6">
              <h5 className="text-[10px] font-black text-navy uppercase tracking-[0.3em] mb-4 flex items-center gap-2 italic">
                <span className="w-3 h-3 bg-emerald rounded-full"></span> 
                NEXT STEPS
              </h5>
              <ol className="text-[11px] text-gray-500 space-y-4 list-decimal ml-5 font-medium leading-relaxed">
                <li>Download your <code className="bg-white px-2 py-0.5 rounded border text-navy font-bold">index.html</code> file.</li>
                <li>Double-click the file to preview your brand locally.</li>
                <li>Upload to <strong>GitHub Pages</strong> or <strong>Netlify</strong> for instant global hosting.</li>
              </ol>
            </div>
          </div>
          <button onClick={() => setStep(0)} className="text-[9px] font-black text-gray-400 hover:text-navy uppercase underline tracking-[0.4em] transition-all">START A NEW PROJECT</button>
        </div>
      )}
    </div>
  );
};

export default ResumeToWeb;
