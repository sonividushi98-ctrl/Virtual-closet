
import { GoogleGenAI, Type } from "@google/genai";
import { ClothingItem, OutfitSuggestion } from "../types";

// Always use the process.env.API_KEY directly as per guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeClothingImage = async (base64Image: string): Promise<Partial<ClothingItem>> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image.split(',')[1],
            },
          },
          {
            text: "Analyze this clothing item. Identify its category (e.g., Tops, Bottoms, Outerwear, Shoes, Accessories), sub-category (e.g., T-shirt, Jeans, Blazer), primary color, and a brief style description. Return the result in valid JSON format.",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            subCategory: { type: Type.STRING },
            color: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["category", "color", "description"],
        },
      },
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Error analyzing image:", error);
    throw error;
  }
};

export const generateOutfitSuggestions = async (
  wardrobe: ClothingItem[],
  occasion: string,
  weather: string,
  referenceIdea?: string,
  referenceImage?: string,
  bodyShape?: string
): Promise<OutfitSuggestion[]> => {
  try {
    const wardrobeContext = wardrobe.map(item => ({
      id: item.id,
      description: `${item.color} ${item.subCategory || item.category}: ${item.description}`
    }));

    const promptText = `You are a high-end fashion stylist. Based on this wardrobe: ${JSON.stringify(wardrobeContext)}, 
      suggest 3 stylish outfits for a "${occasion}" occasion in "${weather}" weather. 
      
      ${bodyShape ? `The user has a "${bodyShape}" body shape. Suggest items and styling techniques (e.g., tucking, layering, specific silhouettes) that are particularly flattering for this shape.` : ''}
      ${referenceIdea ? `The user provided this reference/style text idea to follow: "${referenceIdea}"` : ''}
      ${referenceImage ? `The user also provided an image as a visual reference for the desired style/aesthetic. Use it as inspiration for patterns, silhouettes, and mood.` : ''}
      
      For each outfit, provide:
      1. A name.
      2. The list of owned item IDs used (MUST be from the provided wardrobe).
      3. A list of specific minimal accessories (jewelry like necklaces, bracelets, or hats/caps) that would complement the look.
      4. A "To Buy" list of items NOT in the wardrobe that would make this outfit significantly better.
      5. Reasoning for the choices, specifically mentioning how it flatters their ${bodyShape || 'style'}.
      
      Ensure combinations are color-coordinated and appropriate.`;

    const parts: any[] = [{ text: promptText }];
    
    if (referenceImage) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: referenceImage.split(',')[1],
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              occasion: { type: Type.STRING },
              items: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
              },
              accessories: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              toBuy: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              reasoning: { type: Type.STRING },
            },
            required: ["name", "items", "accessories", "toBuy", "reasoning"],
          },
        },
      },
    });

    return JSON.parse(response.text || '[]');
  } catch (error) {
    console.error("Error generating outfits:", error);
    return [];
  }
};

export const generateOutfitImage = async (outfitDescription: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `High-quality fashion lookbook photography of a complete outfit. The outfit includes: ${outfitDescription}. Minimalist background, high fashion aesthetic, natural lighting.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "3:4"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Error generating outfit image:", error);
    return null;
  }
};
