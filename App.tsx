
import React, { useState } from 'react';
import ImageGenerator from './components/ImageGenerator';
import ImageProcessor from './components/ImageProcessor';
import VectorGenerator from './components/VectorGenerator';
import InvoiceCreator from './components/InvoiceCreator';
import ResumeToWeb from './components/ResumeToWeb';
import { AppTab } from './types';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('generator');

  return (
    <div className="min-h-screen flex flex-col font-sans text-navy">
      {/* Top Bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between sticky top-0 z-50 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <span className="text-emerald">KSA</span> AUTOMATION
          </h1>
          <p className="text-xs text-gray-500 font-medium">Created by Umar Raza</p>
        </div>
        
        <div className="flex bg-offwhite p-1 rounded-xl border border-gray-200 mt-4 md:mt-0 overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setActiveTab('generator')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'generator' ? 'bg-white shadow-sm text-navy' : 'text-gray-400 hover:text-navy'}`}
          >
            🖼 GENERATOR
          </button>
          <button 
            onClick={() => setActiveTab('processor')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'processor' ? 'bg-white shadow-sm text-navy' : 'text-gray-400 hover:text-navy'}`}
          >
            🛠 PROCESSOR
          </button>
          <button 
            onClick={() => setActiveTab('vectorizer')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'vectorizer' ? 'bg-white shadow-sm text-navy' : 'text-gray-400 hover:text-navy'}`}
          >
            📐 VECTORIZER
          </button>
          <button 
            onClick={() => setActiveTab('invoicer')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'invoicer' ? 'bg-white shadow-sm text-navy' : 'text-gray-400 hover:text-navy'}`}
          >
            📄 INVOICER
          </button>
          <button 
            onClick={() => setActiveTab('portfolio')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'portfolio' ? 'bg-white shadow-sm text-navy' : 'text-gray-400 hover:text-navy'}`}
          >
            💼 PORTFOLIO
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-12">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold mb-2">
            {activeTab === 'generator' ? 'Image Generator' : 
             activeTab === 'processor' ? 'Image Toolkit' : 
             activeTab === 'vectorizer' ? 'Vector Studio' : 
             activeTab === 'invoicer' ? 'Invoice Creator AI' : 'Resume Portfolio AI'}
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            {activeTab === 'generator' 
              ? 'Create high-quality mockups, professional photography, and visual assets.'
              : activeTab === 'processor' 
              ? 'Remove backgrounds, upscale for print, and export in multiple formats.'
              : activeTab === 'vectorizer'
              ? 'Convert pixels or text into high-fidelity SVG vectors.'
              : activeTab === 'invoicer'
              ? 'Professional digital invoice generator for Etsy sellers and creative freelancers.'
              : 'Turn your CV into a professional, mobile-ready portfolio website in seconds.'}
          </p>
        </div>
        
        <div className="animate-fadeIn">
          {activeTab === 'generator' && <ImageGenerator />}
          {activeTab === 'processor' && <ImageProcessor />}
          {activeTab === 'vectorizer' && <VectorGenerator />}
          {activeTab === 'invoicer' && <InvoiceCreator />}
          {activeTab === 'portfolio' && <ResumeToWeb />}
        </div>
      </main>

      {/* Footer */}
      <footer className="p-8 text-center text-gray-400 text-sm border-t border-gray-100 mt-12">
        <p>&copy; {new Date().getFullYear()} KSA AUTOMATION. All Rights Reserved.</p>
        <p className="mt-2 text-xs italic">Optimized for Gemini Pro & Flash Engineering.</p>
      </footer>
    </div>
  );
};

export default App;
