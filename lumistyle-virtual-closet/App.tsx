
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Layout from './components/Layout';
import CameraCapture from './components/CameraCapture';
import { ClothingItem, AppState, OutfitSuggestion, ShoppingItem } from './types';
import { analyzeClothingImage, generateOutfitSuggestions, generateOutfitImage } from './services/geminiService';

const bodyShapes = [
  'Hourglass',
  'Pear (Triangle)',
  'Apple (Round)',
  'Rectangle (Straight)',
  'Inverted Triangle',
  'Athletic',
  'Petite',
  'Tall/Lanky'
];

const App: React.FC = () => {
  const [view, setView] = useState<AppState>(AppState.HOME);
  const [wardrobe, setWardrobe] = useState<ClothingItem[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [outfits, setOutfits] = useState<OutfitSuggestion[]>([]);
  const [referencePrompt, setReferencePrompt] = useState('');
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [bodyShape, setBodyShape] = useState<string>('');
  const [newItemText, setNewItemText] = useState('');
  const [enhancedImages, setEnhancedImages] = useState<{ [key: number]: string }>({});
  const [isEnhancing, setIsEnhancing] = useState<{ [key: number]: boolean }>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize from local storage
  useEffect(() => {
    const savedWardrobe = localStorage.getItem('lumi_wardrobe');
    const savedShape = localStorage.getItem('lumi_body_shape');
    const savedShopping = localStorage.getItem('lumi_shopping_list');
    
    if (savedWardrobe) setWardrobe(JSON.parse(savedWardrobe));
    if (savedShape) setBodyShape(savedShape);
    if (savedShopping) setShoppingList(JSON.parse(savedShopping));
  }, []);

  const saveToWardrobe = (item: ClothingItem) => {
    const newWardrobe = [item, ...wardrobe];
    setWardrobe(newWardrobe);
    localStorage.setItem('lumi_wardrobe', JSON.stringify(newWardrobe));
  };

  const saveShoppingList = (list: ShoppingItem[]) => {
    setShoppingList(list);
    localStorage.setItem('lumi_shopping_list', JSON.stringify(list));
  };

  const addToShoppingList = (text: string) => {
    const newItem: ShoppingItem = {
      id: Date.now().toString(),
      text,
      completed: false,
      addedAt: Date.now()
    };
    saveShoppingList([newItem, ...shoppingList]);
  };

  const toggleShoppingItem = (id: string) => {
    const newList = shoppingList.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    );
    saveShoppingList(newList);
  };

  const removeShoppingItem = (id: string) => {
    const newList = shoppingList.filter(item => item.id !== id);
    saveShoppingList(newList);
  };

  const handleBodyShapeChange = (shape: string) => {
    setBodyShape(shape);
    localStorage.setItem('lumi_body_shape', shape);
  };

  const handleCapture = async (image: string) => {
    setIsLoading(true);
    setView(AppState.WARDROBE);
    try {
      const analysis = await analyzeClothingImage(image);
      const newItem: ClothingItem = {
        id: Date.now().toString(),
        imageUrl: image,
        category: analysis.category || 'Uncategorized',
        color: analysis.color || 'Unknown',
        description: analysis.description || 'No description',
        subCategory: analysis.subCategory
      };
      saveToWardrobe(newItem);
    } catch (err) {
      alert("Analysis failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferenceImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const generateOutfits = async (occasion: string = 'Casual Daily') => {
    if (wardrobe.length < 2) {
      alert("Add at least 2 items to your wardrobe first!");
      return;
    }
    setIsLoading(true);
    setEnhancedImages({});
    try {
      const suggestions = await generateOutfitSuggestions(
        wardrobe, 
        occasion, 
        'Clear sky, 24°C', 
        referencePrompt,
        referenceImage || undefined,
        bodyShape
      );
      setOutfits(suggestions);
      setView(AppState.PLANNER);
    } catch (err) {
      alert("Failed to generate outfits.");
    } finally {
      setIsLoading(false);
    }
  };

  const enhanceOutfit = async (index: number) => {
    if (isEnhancing[index] || enhancedImages[index]) return;
    
    const outfit = outfits[index];
    const wardrobeItems = outfit.items.map(id => wardrobe.find(i => i.id === id)?.description).filter(Boolean);
    const combinedDesc = `Owned: ${wardrobeItems.join(', ')}. Added: ${outfit.toBuy.join(', ')}. Accessories: ${outfit.accessories.join(', ')}.`;
    
    setIsEnhancing(prev => ({ ...prev, [index]: true }));
    try {
      const imageUrl = await generateOutfitImage(combinedDesc);
      if (imageUrl) {
        setEnhancedImages(prev => ({ ...prev, [index]: imageUrl }));
      }
    } catch (err) {
      console.error("Enhancement failed", err);
    } finally {
      setIsEnhancing(prev => ({ ...prev, [index]: false }));
    }
  };

  const groupedWardrobe = useMemo(() => {
    const groups: { [key: string]: ClothingItem[] } = {};
    wardrobe.forEach(item => {
      const category = item.category || 'Other';
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(item);
    });
    return groups;
  }, [wardrobe]);

  const renderContent = () => {
    switch (view) {
      case AppState.HOME:
        return (
          <div className="px-6 py-8">
            <div className="bg-slate-900 rounded-3xl p-8 text-white mb-8 relative overflow-hidden">
               <div className="relative z-10">
                 <h2 className="text-3xl font-light brand-font mb-2">Morning, Style</h2>
                 <p className="text-slate-400 text-sm mb-6">Your personal lookbook is ready.</p>
                 <button 
                   onClick={() => setView(AppState.PLANNER)}
                   className="bg-white text-slate-900 px-6 py-3 rounded-full text-sm font-bold shadow-lg transition-transform hover:scale-105"
                 >
                   Plan My Outfit
                 </button>
               </div>
               <div className="absolute top-0 right-0 w-32 h-32 bg-slate-800 rounded-full -mr-10 -mt-10 blur-2xl opacity-50"></div>
            </div>

            <section className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-lg text-slate-800">Closet Highlights</h3>
                <button onClick={() => setView(AppState.WARDROBE)} className="text-sm text-slate-500 hover:text-slate-900 transition-colors">See All</button>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-4 -mx-6 px-6 no-scrollbar">
                {wardrobe.length === 0 ? (
                  <div className="w-full p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center text-slate-400">
                    Your closet is empty. Start adding items!
                  </div>
                ) : (
                  wardrobe.slice(0, 8).map(item => (
                    <div key={item.id} className="min-w-[140px] h-[180px] bg-slate-50 rounded-2xl overflow-hidden shadow-sm">
                      <img src={item.imageUrl} alt={item.description} className="w-full h-full object-cover" />
                    </div>
                  ))
                )}
              </div>
            </section>

            <section>
              <h3 className="font-semibold text-lg text-slate-800 mb-4">Style Trends</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="aspect-[4/5] bg-slate-100 rounded-2xl overflow-hidden relative group cursor-pointer" onClick={() => { setReferencePrompt("Minimalist high-fashion look"); setView(AppState.PLANNER); }}>
                  <img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=400" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent p-4 flex items-end">
                    <span className="text-white text-xs font-medium uppercase">High Street</span>
                  </div>
                </div>
                <div className="aspect-[4/5] bg-slate-100 rounded-2xl overflow-hidden relative group cursor-pointer" onClick={() => { setReferencePrompt("Clean minimalist aesthetic"); setView(AppState.PLANNER); }}>
                  <img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=400" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent p-4 flex items-end">
                    <span className="text-white text-xs font-medium uppercase">Minimalist</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        );

      case AppState.WARDROBE:
        return (
          <div className="px-6 py-8">
            <div className="flex justify-between items-end mb-8">
              <div>
                <h2 className="brand-font text-3xl text-slate-900">Digital Closet</h2>
                <p className="text-slate-500 text-sm">{wardrobe.length} pieces curated</p>
              </div>
              <button 
                onClick={() => setView(AppState.CAMERA)}
                className="bg-slate-900 text-white p-3 rounded-xl hover:bg-slate-800 transition-colors shadow-lg"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
            </div>

            {wardrobe.length === 0 ? (
               <div className="flex flex-col items-center justify-center h-64 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                <p className="text-slate-400">Empty closet.</p>
                <button onClick={() => setView(AppState.CAMERA)} className="text-slate-900 font-bold mt-2">Add First Item</button>
              </div>
            ) : (
              <div className="space-y-10">
                {(Object.entries(groupedWardrobe) as [string, ClothingItem[]][]).map(([category, items]) => (
                  <div key={category} className="category-folder">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-slate-600" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1H2V6zm0 3v7a2 2 0 002 2h12a2 2 0 002-2V9H2z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 capitalize leading-none mb-1">{category}</h3>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{items.length} {items.length === 1 ? 'item' : 'items'}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      {items.map(item => (
                        <div key={item.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 flex flex-col group">
                          <div className="aspect-square relative overflow-hidden">
                            <img src={item.imageUrl} alt={item.description} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                          </div>
                          <div className="p-3 bg-white">
                            <div className="text-sm font-semibold text-slate-800 truncate">{item.subCategory || item.color}</div>
                            <div className="text-[10px] text-slate-400 italic mt-1 line-clamp-1">{item.description}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case AppState.PLANNER:
        return (
          <div className="px-6 py-8">
            <h2 className="brand-font text-3xl text-slate-900 mb-2">Style Planner</h2>
            <p className="text-slate-500 text-sm mb-6">Describe your vibe or upload a reference look.</p>
            
            <div className="mb-8 space-y-6">
              <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Your Body Shape</h3>
                  <a 
                    href="https://www.calculator.net/body-type-calculator.html" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-[10px] text-blue-600 hover:underline font-medium"
                  >
                    this is how u calculate bodyshape
                  </a>
                </div>
                <select 
                  value={bodyShape}
                  onChange={(e) => handleBodyShapeChange(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="">Select your shape (optional)</option>
                  {bodyShapes.map(shape => (
                    <option key={shape} value={shape}>{shape}</option>
                  ))}
                </select>
              </div>

              <div className="relative group">
                <textarea 
                  value={referencePrompt}
                  onChange={(e) => setReferencePrompt(e.target.value)}
                  placeholder="E.g. 'Cozy street style with gold jewelry'..."
                  className="w-full h-32 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all resize-none"
                />
              </div>

              <div className="flex items-center gap-4">
                {!referenceImage ? (
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 border-2 border-dashed border-slate-300 rounded-2xl text-slate-500 text-sm font-medium hover:bg-slate-200 hover:border-slate-400 transition-all"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Add Reference Photo
                  </button>
                ) : (
                  <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-100 group">
                    <img src={referenceImage} className="w-full h-full object-cover" />
                    <button 
                      onClick={() => setReferenceImage(null)}
                      className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                    <div className="absolute inset-0 bg-black/20 pointer-events-none flex items-end p-3">
                      <span className="text-[10px] text-white uppercase font-bold tracking-widest">Visual Reference Added</span>
                    </div>
                  </div>
                )}
                <input 
                  ref={fileInputRef}
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={handleReferenceImageUpload}
                />
              </div>

              <button 
                onClick={() => generateOutfits()}
                className="w-full bg-slate-900 text-white py-4 rounded-full font-bold shadow-xl transition-transform active:scale-95"
              >
                Generate Personalized Looks
              </button>
            </div>

            {outfits.length > 0 && (
              <div className="space-y-8">
                <h3 className="font-bold text-slate-900 text-lg uppercase tracking-widest flex items-center gap-2">
                  <span className="w-8 h-[1px] bg-slate-300"></span>
                  AI Recommendations
                </h3>
                {outfits.map((outfit, idx) => (
                  <div key={idx} className="bg-white rounded-[2rem] p-6 shadow-xl border border-slate-100 relative overflow-hidden">
                    <div className="mb-4">
                      <h3 className="text-2xl brand-font text-slate-900 mb-1">{outfit.name}</h3>
                      <p className="text-xs text-slate-400 uppercase tracking-widest">{outfit.occasion}</p>
                    </div>
                    
                    <div className="mb-6">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">From Your Closet</p>
                      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                        {outfit.items.map(itemId => {
                          const item = wardrobe.find(i => i.id === itemId);
                          return item ? (
                            <div key={itemId} className="min-w-[120px] h-[150px] rounded-2xl overflow-hidden bg-slate-50 border border-slate-100">
                              <img src={item.imageUrl} className="w-full h-full object-cover" />
                            </div>
                          ) : null;
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Accessories</p>
                        <ul className="space-y-1">
                          {outfit.accessories.map((acc, i) => (
                            <li key={i} className="text-xs text-slate-700 flex items-center gap-2 italic">
                              <span className="w-1 h-1 bg-slate-400 rounded-full"></span> {acc}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex flex-col justify-center">
                         <p className="text-xs text-slate-600 leading-relaxed italic">
                          "{outfit.reasoning}"
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <button 
                        onClick={() => enhanceOutfit(idx)}
                        className={`text-sm font-bold flex items-center gap-2 transition-all ${enhancedImages[idx] ? 'text-blue-600' : 'text-slate-900 hover:text-slate-600'}`}
                      >
                        Outfit can be even better if...
                        {isEnhancing[idx] && (
                          <div className="w-3 h-3 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
                        )}
                      </button>

                      {enhancedImages[idx] && (
                        <div className="mt-4 animate-in fade-in slide-in-from-top-4 duration-700">
                          <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-900 aspect-[3/4] bg-slate-50">
                            <img src={enhancedImages[idx]} className="w-full h-full object-cover" alt="Enhanced styling suggestion" />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 to-transparent p-6">
                               <p className="text-white text-xs font-bold uppercase tracking-widest mb-2 opacity-70">Stylist's Dream Configuration</p>
                               <div className="flex flex-wrap gap-2">
                                  {outfit.toBuy.map((item, i) => (
                                    <button 
                                      key={i}
                                      onClick={() => addToShoppingList(item)}
                                      className="bg-white/20 backdrop-blur-md text-white text-[10px] py-1 px-3 rounded-full hover:bg-white/40 transition-colors flex items-center gap-1"
                                    >
                                      + {item}
                                    </button>
                                  ))}
                               </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case AppState.SHOPPING:
        return (
          <div className="px-6 py-8">
            <h2 className="brand-font text-3xl text-slate-900 mb-2">Shopping Needs</h2>
            <p className="text-slate-500 text-sm mb-8">Never forget what you came for.</p>

            <div className="flex gap-2 mb-10">
              <input 
                type="text" 
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (addToShoppingList(newItemText), setNewItemText(''))}
                placeholder="Add item (e.g. White Linen Shirt)"
                className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button 
                onClick={() => { if(newItemText) { addToShoppingList(newItemText); setNewItemText(''); } }}
                className="bg-slate-900 text-white px-6 rounded-2xl font-bold shadow-lg"
              >
                Add
              </button>
            </div>

            <div className="space-y-3">
              {shoppingList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 opacity-30 text-center grayscale">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                   </svg>
                   <p className="text-sm">Your list is clear.</p>
                </div>
              ) : (
                shoppingList.map(item => (
                  <div 
                    key={item.id} 
                    className={`flex items-center gap-4 p-5 rounded-3xl border transition-all ${item.completed ? 'bg-slate-50 border-transparent opacity-60' : 'bg-white border-slate-100 shadow-sm'}`}
                  >
                    <button 
                      onClick={() => toggleShoppingItem(item.id)}
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${item.completed ? 'bg-green-500 border-green-500' : 'border-slate-200'}`}
                    >
                      {item.completed && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>}
                    </button>
                    <span className={`flex-1 text-sm font-medium ${item.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                      {item.text}
                    </span>
                    <button 
                      onClick={() => removeShoppingItem(item.id)}
                      className="text-slate-300 hover:text-red-500 p-2 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative">
      <Layout activeState={view} onNavigate={setView}>
        {renderContent()}
      </Layout>

      {view === AppState.CAMERA && (
        <CameraCapture 
          onClose={() => setView(AppState.HOME)}
          onCapture={handleCapture}
        />
      )}

      {isLoading && (
        <div className="fixed inset-0 z-[60] bg-white/95 backdrop-blur-md flex flex-col items-center justify-center">
          <div className="w-24 h-24 relative mb-8">
            <div className="absolute inset-0 border-2 border-slate-100 rounded-full"></div>
            <div className="absolute inset-0 border-t-2 border-slate-900 rounded-full animate-spin"></div>
            <div className="absolute inset-4 border-b-2 border-slate-400 rounded-full animate-spin-reverse opacity-50"></div>
          </div>
          <p className="brand-font text-2xl text-slate-900 tracking-tight animate-pulse">
            LumiStyle AI
          </p>
          <p className="mt-2 text-slate-400 text-xs uppercase tracking-[0.3em] font-medium">
            Styling Your Session
          </p>
        </div>
      )}

      <style>{`
        .animate-spin-reverse {
          animation: spin-reverse 1.5s linear infinite;
        }
        @keyframes spin-reverse {
          from { transform: rotate(0deg); }
          to { transform: rotate(-360deg); }
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slide-in-from-top {
          from { transform: translateY(-20px); }
          to { transform: translateY(0); }
        }
        .animate-in {
          animation: fade-in 0.5s ease-out, slide-in-from-top 0.5s ease-out;
        }
      `}</style>
    </div>
  );
};

export default App;
