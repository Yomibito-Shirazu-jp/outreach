import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from '@google/genai';

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function POST(req: Request) {
  try {
    const { name, address } = await req.json();

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    let websiteUrl = null;
    let phoneNumber = null;

    // 1. Google Maps Places API to get website URL
    const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (mapsApiKey) {
      try {
        const query = encodeURIComponent(`${name} ${address || ''}`);
        const textSearchRes = await fetch(
          `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${query}&key=${mapsApiKey}`
        );
        const textSearchData = await textSearchRes.json();
        const placeId = textSearchData.results?.[0]?.place_id;

        if (placeId) {
          const detailsRes = await fetch(
            `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=website,formatted_phone_number&key=${mapsApiKey}`
          );
          const detailsData = await detailsRes.json();
          websiteUrl = detailsData.result?.website || null;
          phoneNumber = detailsData.result?.formatted_phone_number || null;
        }
      } catch (e) {
        console.error('Error fetching from Google Maps:', e);
      }
    }

    if (!websiteUrl) {
      return NextResponse.json({
        found: false,
        websiteUrl: null,
        message: 'Could not find a website via Google Maps.',
      });
    }

    // 2. Fetch the website and extract text
    let websiteText = '';
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(websiteUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      const html = await res.text();
      const $ = cheerio.load(html);
      
      // Basic text extraction, removing nav, footer, scripts
      $('script, style, img, video, nav, footer').remove();
      websiteText = $('body').text().replace(/\s+/g, ' ').slice(0, 15000); // Send only first 15k chars to LLM
    } catch (e) {
      console.error('Error fetching website data:', e);
    }

    // 3. Gemini: Extract email or contact page link
    let contactInfo = null;
    if (websiteText && process.env.GEMINI_API_KEY) {
      try {
        const prompt = `
          Analyze the following text extracted from a Japanese corporate website.
          Your task is to find a direct contact email address OR a URL link to their inquiry/contact form.
          If both are found, prefer the email address.
          
          Website URL: ${websiteUrl}
          
          Text content:
          ${websiteText}
          
          Return your response as a JSON object with the following format (and nothing else):
          {
            "email": "extracted email or null",
            "contactFormUrl": "extracted URL or null",
            "summary": "Short 1-sentence Japanese summary of what this company does based on the text."
          }
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                 responseMimeType: 'application/json'
            }
        });
        
        contactInfo = JSON.parse(response.text || '{}');
      } catch (e) {
        console.error('Error during LLM extraction:', e);
      }
    }

    return NextResponse.json({
      found: true,
      websiteUrl,
      phoneNumber,
      email: contactInfo?.email || null,
      contactFormUrl: contactInfo?.contactFormUrl || null,
      summary: contactInfo?.summary || null,
      message: 'Enrichment complete.',
    });

  } catch (error: Error | unknown) {
    console.error(error);
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
