
import React, { useState, useMemo, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";

interface InvoiceItem {
  name: string;
  qty: number;
  price: number;
}

interface InvoiceData {
  businessName: string;
  tagline: string;
  invoiceNumber: string;
  date: string;
  clientName: string;
  clientAddress: string;
  items: InvoiceItem[];
  tax: number;
  discount: number;
  currency: string;
  paymentMethod: string;
  dueDate: string;
  notes: string;
  style: string;
  format: string;
}

const TEMPLATES = [
  { id: 'Minimal', name: 'Minimalist', desc: 'Clean, simple, high whitespace.', icon: '🏳️' },
  { id: 'Modern', name: 'Modern Glass', desc: 'Emerald gradients & rounded corners.', icon: '🌿' },
  { id: 'Corporate', name: 'Blue Corporate', desc: 'Strict grid, professional blue tone.', icon: '💼' },
  { id: 'Creative', name: 'Bold Creative', desc: 'High contrast, vibrant typography.', icon: '🎨' },
  { id: 'Freelance', name: 'Sidebar Dark', desc: 'Sleek sidebar layout for makers.', icon: '🚀' },
];

const InvoiceCreator: React.FC = () => {
  const [step, setStep] = useState(0); 
  const [data, setData] = useState<InvoiceData>({
    businessName: '',
    tagline: '',
    invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
    date: new Date().toISOString().split('T')[0],
    clientName: '',
    clientAddress: '',
    items: [{ name: '', qty: 1, price: 0 }],
    tax: 0,
    discount: 0,
    currency: 'USD',
    paymentMethod: 'Bank Transfer',
    dueDate: '',
    notes: '',
    style: 'Minimal',
    format: 'PDF'
  });
  
  const [analysisMode, setAnalysisMode] = useState<'wizard' | 'image' | 'excel'>('wizard');
  const [aiSuggestions, setAiSuggestions] = useState<string>('');
  const [excelGuide, setExcelGuide] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [processingExport, setProcessingExport] = useState(false);
  
  const excelUploadRef = useRef<HTMLInputElement>(null);
  const imageReplicateRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(() => {
    const subtotal = data.items.reduce((acc, item) => acc + (item.qty * item.price), 0);
    const discountVal = (subtotal * data.discount) / 100;
    const taxableAmount = subtotal - discountVal;
    const taxVal = (taxableAmount * data.tax) / 100;
    const grandTotal = taxableAmount + taxVal;
    return { subtotal, discountVal, taxVal, grandTotal };
  }, [data.items, data.discount, data.tax]);

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const newItems = [...data.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setData({ ...data, items: newItems });
  };

  const addItem = () => setData({ ...data, items: [...data.items, { name: '', qty: 1, price: 0 }] });
  const removeItem = (index: number) => {
    if (data.items.length > 1) {
      setData({ ...data, items: data.items.filter((_, i) => i !== index) });
    }
  };

  const downloadPDF = async () => {
    const element = document.getElementById('invoice-render');
    if (!element) return;
    setProcessingExport(true);
    try {
      // @ts-ignore
      const canvas = await html2canvas(element, { 
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL("image/jpeg", 1.0);
      // @ts-ignore
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });
      pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
      pdf.save(`invoice_${data.invoiceNumber}.pdf`);
    } catch (err) {
      console.error("PDF export failed", err);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      setProcessingExport(false);
    }
  };

  const downloadImage = async () => {
    const element = document.getElementById('invoice-render');
    if (!element) return;
    setProcessingExport(true);
    try {
      // @ts-ignore
      const canvas = await html2canvas(element, { 
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });
      const image = canvas.toDataURL("image/png", 1.0);
      const link = document.createElement('a');
      link.href = image;
      link.download = `invoice_${data.invoiceNumber}.png`;
      link.click();
    } catch (err) {
      console.error("Image export failed", err);
      alert("Failed to generate image.");
    } finally {
      setProcessingExport(false);
    }
  };

  const handleImageReplicate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      setAnalysisMode('image');
      
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
        const analysisPrompt = `
          Analyze the attached invoice image and return valid JSON with:
          businessName, tagline, invoiceNumber, date, clientName, clientAddress, 
          items (array of {name, qty, price}), tax, discount, currency, paymentMethod, dueDate, notes.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [
            { inlineData: { data: base64.split(',')[1], mimeType: file.type } },
            { text: analysisPrompt }
          ],
          config: { responseMimeType: "application/json" }
        });

        const extracted = JSON.parse(response.text || '{}');
        setData(prev => ({ ...prev, ...extracted }));
        setStep(7);
      } catch (err) {
        console.error("Analysis error:", err);
        setStep(1);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateInvoice = async () => {
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const prompt = `
        Act as an Advanced AI Invoice Designer and Excel Expert. 
        Data: ${data.businessName}, ${data.style}, Items: ${JSON.stringify(data.items)}.
        Generate:
        1. Professional Terms & Conditions/Thank You.
        2. Precise Excel instructions: Grid mapping, Formula (=QTY*PRICE), and print settings.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });

      const fullText = response.text || "";
      const sections = fullText.split(/2\.|EXCEL/i);
      setAiSuggestions(sections[0].trim());
      setExcelGuide(sections[1]?.trim() || "Formula: =QTY*PRICE");
      setStep(16);
    } catch (err) {
      console.error(err);
      setStep(16);
    } finally {
      setLoading(false);
    }
  };

  const downloadExcel = () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <style>
          .header { font-size: 18pt; font-weight: bold; color: #0B1C2D; }
          .label { color: #888; font-size: 9pt; text-transform: uppercase; font-weight: bold; }
          .table-header { background-color: #0B1C2D; color: #ffffff; font-weight: bold; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="4" class="header">${data.businessName}</td></tr>
          <tr><td colspan="4">${data.tagline}</td></tr>
          <tr><td colspan="4">&nbsp;</td></tr>
          <tr><td class="label">Invoice No:</td><td>${data.invoiceNumber}</td><td class="label" align="right">Date:</td><td align="right">${data.date}</td></tr>
          <tr><td class="label">Client:</td><td>${data.clientName}</td><td class="label" align="right">Due:</td><td align="right">${data.dueDate}</td></tr>
          <tr><td colspan="4" class="table-header">Items</td></tr>
          ${data.items.map(item => `
            <tr>
              <td>${item.name}</td>
              <td align="center">${item.qty}</td>
              <td align="right">${item.price}</td>
              <td align="right">=(B${data.items.indexOf(item)+7}*C${data.items.indexOf(item)+7})</td>
            </tr>
          `).join('')}
          <tr><td colspan="3" align="right">Subtotal</td><td align="right">${totals.subtotal}</td></tr>
          <tr><td colspan="3" align="right">Grand Total</td><td align="right" style="font-weight:bold">${data.currency} ${totals.grandTotal}</td></tr>
        </table>
      </body>
      </html>
    `;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoice_${data.invoiceNumber}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const nextStep = () => setStep(prev => prev + 1);
  const prevStep = () => setStep(prev => prev - 1);

  const renderStep = () => {
    if (step === 0) {
      return (
        <div className="space-y-8 animate-fadeIn">
          <div className="text-center mb-10">
            <h3 className="text-2xl font-black text-navy mb-2">AI Invoice Designer & Excel Expert</h3>
            <p className="text-gray-500 text-sm">Create from templates, image replication, or manual entry.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div onClick={() => imageReplicateRef.current?.click()} className="p-6 border-2 border-dashed border-emerald/40 bg-emerald/5 rounded-3xl flex flex-col items-center justify-center text-center cursor-pointer hover:border-emerald hover:bg-emerald/10 transition-all gap-3">
              <span className="text-3xl">📸</span>
              <div><h4 className="font-black text-emerald uppercase text-xs tracking-widest">Replicate from Image</h4><p className="text-[10px] text-gray-400 mt-1">AI clones a sample invoice</p></div>
              <input type="file" ref={imageReplicateRef} onChange={handleImageReplicate} className="hidden" accept="image/*" />
            </div>
            {TEMPLATES.map((t) => (
              <button key={t.id} onClick={() => { setData({ ...data, style: t.id }); setAnalysisMode('wizard'); setStep(1); }} className="group p-6 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-xl hover:border-emerald transition-all text-left flex flex-col gap-4">
                <div className="w-12 h-12 bg-offwhite rounded-2xl flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">{t.icon}</div>
                <div><h4 className="font-black text-navy uppercase text-xs tracking-widest">{t.name}</h4><p className="text-[10px] text-gray-400 mt-1">{t.desc}</p></div>
              </button>
            ))}
            <div onClick={() => excelUploadRef.current?.click()} className="p-6 border-2 border-dashed border-gray-200 rounded-3xl flex flex-col items-center justify-center text-center cursor-pointer hover:border-emerald hover:bg-emerald/5 transition-all gap-3">
              <span className="text-3xl">📊</span>
              <div><h4 className="font-black text-navy uppercase text-xs tracking-widest">Upload Custom Excel</h4><p className="text-[10px] text-gray-400 mt-1">Use your own spreadsheet layout</p></div>
              <input type="file" ref={excelUploadRef} className="hidden" accept=".xlsx,.csv" />
            </div>
          </div>
        </div>
      );
    }

    switch (step) {
      case 1: return <Question label="1. Business Name" value={data.businessName} onChange={v => setData({ ...data, businessName: v })} onNext={nextStep} onPrev={() => setStep(0)} />;
      case 2: return <Question label="2. Tagline" value={data.tagline} onChange={v => setData({ ...data, tagline: v })} onNext={nextStep} onPrev={prevStep} />;
      case 3: return <Question label="3. Invoice #" value={data.invoiceNumber} onChange={v => setData({ ...data, invoiceNumber: v })} onNext={nextStep} onPrev={prevStep} />;
      case 4: return <Question label="4. Date" type="date" value={data.date} onChange={v => setData({ ...data, date: v })} onNext={nextStep} onPrev={prevStep} />;
      case 5: return <Question label="5. Client Name" value={data.clientName} onChange={v => setData({ ...data, clientName: v })} onNext={nextStep} onPrev={prevStep} />;
      case 6: return <Question label="6. Client Address" type="textarea" value={data.clientAddress} onChange={v => setData({ ...data, clientAddress: v })} onNext={nextStep} onPrev={prevStep} />;
      case 7: return (
        <div className="space-y-4 animate-fadeIn">
          <label className="block text-sm font-bold text-gray-500 uppercase">7. Items List</label>
          <div className="max-h-60 overflow-y-auto space-y-3">
            {data.items.map((item, i) => (
              <div key={i} className="flex gap-2 items-end bg-offwhite p-3 rounded-lg border">
                <div className="flex-1"><span className="text-[10px] font-bold">ITEM</span><input className="w-full p-2 text-sm border" value={item.name} onChange={e => updateItem(i, 'name', e.target.value)} /></div>
                <div className="w-16"><span className="text-[10px] font-bold">QTY</span><input type="number" className="w-full p-2 text-sm border" value={item.qty} onChange={e => updateItem(i, 'qty', Number(e.target.value))} /></div>
                <div className="w-24"><span className="text-[10px] font-bold">PRICE</span><input type="number" className="w-full p-2 text-sm border" value={item.price} onChange={e => updateItem(i, 'price', Number(e.target.value))} /></div>
                <button onClick={() => removeItem(i)} className="bg-red-50 text-red-400 p-2 rounded">✕</button>
              </div>
            ))}
          </div>
          <button onClick={addItem} className="text-xs font-bold text-emerald">+ Add New Item</button>
          <div className="flex gap-4 pt-4"><button onClick={() => setStep(analysisMode === 'image' ? 0 : 6)} className="flex-1 py-3 bg-gray-100 font-bold rounded-xl">Back</button><button onClick={nextStep} className="flex-1 py-3 bg-navy text-white font-bold rounded-xl">Next</button></div>
        </div>
      );
      case 8: return <Question label="8. Tax (%)" type="number" value={data.tax.toString()} onChange={v => setData({ ...data, tax: Number(v) })} onNext={nextStep} onPrev={prevStep} />;
      case 9: return <Question label="9. Discount (%)" type="number" value={data.discount.toString()} onChange={v => setData({ ...data, discount: Number(v) })} onNext={nextStep} onPrev={prevStep} />;
      case 10: return <Question label="10. Currency" value={data.currency} onChange={v => setData({ ...data, currency: v })} onNext={nextStep} onPrev={prevStep} />;
      case 11: return <Question label="11. Method" value={data.paymentMethod} onChange={v => setData({ ...data, paymentMethod: v })} onNext={nextStep} onPrev={prevStep} />;
      case 12: return <Question label="12. Due" type="date" value={data.dueDate} onChange={v => setData({ ...data, dueDate: v })} onNext={nextStep} onPrev={prevStep} />;
      case 13: return <Question label="13. Notes" type="textarea" value={data.notes} onChange={v => setData({ ...data, notes: v })} onNext={nextStep} onPrev={prevStep} />;
      case 14: return (
        <div className="space-y-4">
          <label className="block text-sm font-bold uppercase">14. Finalizing Layout</label>
          <div className="p-6 bg-offwhite border rounded-3xl flex items-center gap-4">
            <div className="text-2xl">{TEMPLATES.find(t => t.id === data.style)?.icon}</div>
            <div><h5 className="text-xs font-black uppercase">{data.style} Mode</h5><p className="text-[10px] text-gray-400">Expert Logic Enabled</p></div>
          </div>
          <div className="flex gap-4"><button onClick={prevStep} className="flex-1 py-3 bg-gray-100 font-bold rounded-xl">Back</button><button onClick={nextStep} className="flex-1 py-3 bg-navy text-white font-bold rounded-xl">Next</button></div>
        </div>
      );
      case 15: return (
        <div className="space-y-6 text-center animate-fadeIn">
          <span className="text-4xl block">🤖</span>
          <h3 className="text-xl font-black text-navy">Ready for Export</h3>
          <p className="text-xs text-gray-500">I have prepared the visual PDF formatting and technical Excel formulas.</p>
          <div className="flex gap-4"><button onClick={prevStep} className="flex-1 py-4 bg-gray-100 font-bold rounded-2xl">Back</button><button onClick={generateInvoice} className="flex-1 py-4 bg-emerald text-white font-black rounded-2xl shadow-xl">GENERATE PREVIEW</button></div>
        </div>
      );
      case 16: return (
        <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto pb-20">
          <div id="invoice-render" className={`bg-white shadow-2xl p-8 md:p-12 min-h-[800px] flex flex-col font-sans transition-all duration-500 ${data.style.toLowerCase().replace(/\s/g, '-')}-style`}>
            <div className="flex justify-between gap-8 mb-12">
              <div className="max-w-xs">
                <h1 className={`text-3xl font-black uppercase ${data.style === 'Corporate' ? 'text-blue-900' : data.style === 'Modern' ? 'text-emerald' : 'text-navy'}`}>{data.businessName || "BRAND"}</h1>
                <p className="text-xs text-gray-400 mt-1 uppercase tracking-widest">{data.tagline}</p>
              </div>
              <div className="text-right">
                <h2 className="text-4xl font-black text-gray-100 uppercase select-none opacity-50">INVOICE</h2>
                <div className="text-[10px] font-bold text-gray-500 uppercase mt-2">
                  <p>NO: {data.invoiceNumber}</p><p>DATE: {data.date}</p><p>DUE: {data.dueDate}</p>
                </div>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-8 mb-12 border-y py-8">
              <div><h4 className="text-[10px] font-black uppercase text-gray-400 mb-2">From</h4><div className="text-sm font-bold text-navy"><p>{data.businessName}</p></div></div>
              <div><h4 className="text-[10px] font-black uppercase text-gray-400 mb-2">To</h4><div className="text-sm font-bold text-navy"><p className="text-base">{data.clientName || "Client"}</p><p className="font-medium text-gray-500 mt-1">{data.clientAddress}</p></div></div>
            </div>
            <div className="flex-1">
              <table className="w-full text-left border-collapse">
                <thead><tr className="text-[10px] font-black uppercase text-gray-400 border-b"><th className="py-4 px-2">Description</th><th className="py-4 px-2 text-center">Qty</th><th className="py-4 px-2 text-right">Price</th><th className="py-4 px-2 text-right">Total</th></tr></thead>
                <tbody>{data.items.map((item, i) => (
                    <tr key={i} className="border-b text-sm font-bold text-navy"><td className="py-4 px-2">{item.name}</td><td className="py-4 px-2 text-center">{item.qty}</td><td className="py-4 px-2 text-right">{item.price}</td><td className="py-4 px-2 text-right">{data.currency} {(item.qty * item.price).toLocaleString()}</td></tr>
                  ))}</tbody>
              </table>
            </div>
            <div className="mt-12 flex flex-col md:flex-row justify-between gap-12">
              <div className="flex-1 max-w-sm"><h4 className="text-[10px] font-black uppercase text-gray-400 mb-2">Terms & Notes</h4><div className="text-[10px] text-gray-500 italic bg-offwhite p-4 rounded-xl border"><div className="whitespace-pre-wrap">{aiSuggestions}</div></div></div>
              <div className="w-full md:w-64 space-y-3">
                <div className="flex justify-between text-xs font-bold text-gray-400 uppercase"><span>Subtotal</span><span>{data.currency} {totals.subtotal.toLocaleString()}</span></div>
                <div className={`flex justify-between p-4 rounded-xl mt-4 ${data.style === 'Corporate' ? 'bg-blue-900 text-white' : data.style === 'Modern' ? 'bg-emerald text-white' : 'bg-navy text-white shadow-lg'}`}>
                  <span className="font-black uppercase text-[10px]">Total Due</span><span className="text-lg font-black">{data.currency} {totals.grandTotal.toLocaleString()}</span>
                </div>
              </div>
            </div>
            <div className="mt-20 text-center border-t pt-8"><p className="text-[10px] font-black uppercase text-gray-300">Generated by KSA Automation AI</p></div>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl border print:hidden text-center space-y-6">
             <p className="text-sm font-black text-navy uppercase tracking-widest">Download Your Professional Invoice</p>
             <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
               <button onClick={downloadPDF} disabled={processingExport} className="py-4 bg-navy text-white font-black rounded-2xl flex flex-col items-center gap-1 hover:brightness-110 transition-all disabled:opacity-50">
                 <span className="text-xl">{processingExport ? '⌛' : '📄'}</span><span className="text-[10px] uppercase">{processingExport ? 'Saving...' : 'Download PDF'}</span>
               </button>
               <button onClick={downloadExcel} className="py-4 bg-emerald text-white font-black rounded-2xl flex flex-col items-center gap-1 hover:brightness-110 transition-all">
                 <span className="text-xl">📊</span><span className="text-[10px] uppercase">Download Excel</span>
               </button>
               <button onClick={downloadImage} disabled={processingExport} className="py-4 bg-amber-400 text-white font-black rounded-2xl flex flex-col items-center gap-1 hover:brightness-110 transition-all disabled:opacity-50">
                 <span className="text-xl">{processingExport ? '⌛' : '🖼️'}</span><span className="text-[10px] uppercase">{processingExport ? 'Capturing...' : 'Download Image'}</span>
               </button>
               <button onClick={() => setStep(0)} className="py-4 bg-white border text-gray-400 font-black rounded-2xl flex flex-col items-center gap-1 hover:bg-gray-50 transition-all">
                 <span className="text-xl">🔄</span><span className="text-[10px] uppercase">New Invoice</span>
               </button>
            </div>
            <div className="p-4 bg-offwhite rounded-xl text-left border">
              <h5 className="text-[10px] font-black uppercase text-emerald underline mb-2">AI Formula Guide for Excel:</h5>
              <p className="font-mono text-[9px] text-gray-500 whitespace-pre-wrap">{excelGuide}</p>
            </div>
          </div>
          <style>{`
            @media print {
              body * { visibility: hidden; background-color: white !important; -webkit-print-color-adjust: exact; }
              #root, main, header, footer, .print\\:hidden { display: none !important; }
              #invoice-render, #invoice-render * { visibility: visible; }
              #invoice-render { 
                position: absolute; left: 0; top: 0; width: 100%; height: auto; 
                margin: 0; padding: 40px; border: none !important; box-shadow: none !important;
                background-color: white !important;
              }
            }
            .minimal-style { font-family: 'Inter', sans-serif; }
            .corporate-style { border-top: 12px solid #1e3a8a; }
            .modern-style { border-radius: 40px; }
            .freelance-style { border-left: 24px solid #0B1C2D; }
          `}</style>
        </div>
      );
    }
  };

  return (
    <div className="w-full">
      <div className={`mx-auto ${step < 16 ? 'max-w-4xl bg-white p-8 rounded-3xl shadow-sm border min-h-[450px]' : ''}`}>
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24">
            <div className="relative"><div className="w-16 h-16 border-4 border-emerald/20 rounded-full"></div><div className="w-16 h-16 border-4 border-emerald border-t-transparent rounded-full animate-spin absolute top-0"></div></div>
            <p className="text-xs font-black uppercase tracking-widest animate-pulse">Processing Automation...</p>
          </div>
        ) : renderStep()}
      </div>
    </div>
  );
};

const Question: React.FC<{ label: string; value: string; placeholder?: string; type?: string; onChange: (v: string) => void; onNext: () => void; onPrev?: () => void; }> = ({ label, value, placeholder, type = 'text', onChange, onNext, onPrev }) => (
  <div className="space-y-6 animate-fadeIn max-w-2xl mx-auto">
    <label className="block text-sm font-black text-navy uppercase tracking-widest">{label}</label>
    {type === 'textarea' ? (
      <textarea value={value} onChange={e => onChange(e.target.value)} className="w-full h-32 p-5 bg-offwhite border rounded-2xl outline-none focus:ring-2 focus:ring-emerald text-lg" placeholder={placeholder || "Details..."} />
    ) : (
      <input type={type} value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => e.key === 'Enter' && onNext()} autoFocus className="w-full p-5 bg-offwhite border rounded-2xl outline-none focus:ring-2 focus:ring-emerald text-xl font-bold" placeholder={placeholder || "..."} />
    )}
    <div className="flex gap-4 pt-6">{onPrev && <button onClick={onPrev} className="flex-1 py-4 bg-gray-50 text-gray-400 font-bold rounded-2xl">BACK</button>}<button onClick={onNext} className="flex-1 py-4 bg-navy text-white font-black rounded-2xl shadow-xl">CONTINUE</button></div>
  </div>
);

export default InvoiceCreator;
