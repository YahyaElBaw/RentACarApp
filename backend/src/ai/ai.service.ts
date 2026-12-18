import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { SettingService } from '../setting/setting.service';
import { GoogleGenAI } from '@google/genai';

export interface DocImageInput {
  base64?: string;
  url?: string;
  mimeType?: string;
}

export interface DocumentClassification {
  index: number;
  type: 'cinFront' | 'cinBack' | 'licenseFront' | 'licenseBack' | 'passport' | 'unknown';
  confidence?: number;
}

export interface ExtractedClientData {
  firstName?: string;
  lastName?: string;
  birthday?: string;
  lieuNaissance?: string;
  nationality?: string;
  cin?: string;
  cinDate?: string;
  idCardType?: 'cin' | 'passport' | 'carte_sejour';
  drivingLicense?: string;
  licenseDate?: string;
  lieuPermis?: string;
  address?: string;
}

export interface AiExtractionResult {
  success: boolean;
  classifications: DocumentClassification[];
  clientData: ExtractedClientData;
  rawText?: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly settingService: SettingService) {}

  private async getApiKey(): Promise<string> {
    try {
      const settings = await this.settingService.getSettings();
      if (settings?.geminiApiKey?.trim()) {
        return settings.geminiApiKey.trim();
      }
    } catch (err) {
      this.logger.warn(`Failed to read geminiApiKey from settings: ${err}`);
    }

    const envKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (envKey?.trim()) return envKey.trim();

    try {
      const fs = require('fs');
      const path = require('path');
      const envPath = path.resolve(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        const match = content.match(/GEMINI_API_KEY\s*=\s*(["']?)([^"'\r\n]+)\1/);
        if (match && match[2]?.trim()) {
          process.env.GEMINI_API_KEY = match[2].trim();
          return match[2].trim();
        }
      }
    } catch (e) {
      // ignore
    }

    throw new BadRequestException(
      'Clé API Google Gemini introuvable. Veuillez renseigner GEMINI_API_KEY dans votre fichier .env ou dans les Paramètres du système.',
    );
  }

  async extractClientDocuments(images: DocImageInput[]): Promise<AiExtractionResult> {
    if (!images || images.length === 0) {
      throw new BadRequestException('Au moins une image de document est requise.');
    }

    const apiKey = await this.getApiKey();

    if (!apiKey || apiKey.length < 15) {
      throw new BadRequestException(
        'Clé API Google Gemini non valide. Obtenez une clé valide gratuitement sur https://aistudio.google.com.',
      );
    }

    // Prepare clean base64 data for each image
    const preparedImages: Array<{ base64: string; mimeType: string }> = [];

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      let base64 = item.base64 || '';
      let mimeType = item.mimeType || 'image/jpeg';

      if (!base64 && item.url) {
        try {
          const fetchRes = await fetch(item.url);
          if (!fetchRes.ok) {
            throw new Error(`HTTP ${fetchRes.status}`);
          }
          const buf = await fetchRes.arrayBuffer();
          base64 = Buffer.from(buf).toString('base64');
          const headerType = fetchRes.headers.get('content-type');
          if (headerType && headerType.includes('image')) {
            mimeType = headerType.split(';')[0];
          }
        } catch (fetchErr) {
          this.logger.warn(`Could not fetch image at index ${i} (${item.url}): ${fetchErr}`);
          continue;
        }
      }

      if (base64.includes(';base64,')) {
        const parts = base64.split(';base64,');
        if (parts[0].includes('data:')) {
          mimeType = parts[0].replace('data:', '');
        }
        base64 = parts[1];
      }

      if (base64.trim()) {
        preparedImages.push({
          base64: base64.trim(),
          mimeType: mimeType || 'image/jpeg',
        });
      }
    }

    if (preparedImages.length === 0) {
      throw new BadRequestException('Impossible de lire les images fournies.');
    }

    const systemPrompt = `Tu es un expert d'élite en OCR documentaire et analyse de pièces d'identité tunisiennes et internationales pour les agences de location de voitures.
Tu reçois ${preparedImages.length} image(s) (numérotées index 0 à ${preparedImages.length - 1}).

IMPORTANT SUR LES DOCUMENTS TUNISIENS :
1. Carte d'Identité Nationale (CIN) :
   - Recto : Porte la mention "الجمهورية التونسية - بطاقة التعريف الوطنية", la photo d'identité, le Nom (اللقب), le Prénom (الاسم), la Date de naissance (تاريخ الولادة), le Lieu de naissance (مكان الولادة), le numéro CIN (8 chiffres).
   - Verso : Porte la date de délivrance (بتاريخ), l'adresse / domicile (العنوان / القاطن بـ), et la profession.
2. Permis de Conduire :
   - Recto : "الجمهورية التونسية - رخصة سياقة - RÉPUBLIQUE TUNISIENNE - PERMIS DE CONDUIRE", photo, nom, prénom, numéro de permis (ex: 01/123456 ou 8 chiffres), date d'obtention/validation, lieu de délivrance.
   - Verso : Tableau des catégories de véhicules (A, B, C, D, etc.).
3. Passeport : Page principale avec photo, nom, prénom, numéro de passeport, nationalité, date de naissance, dates d'émission et d'expiration.

TES MISSIONS :
1. CLASSIFICATION DE CHAQUE IMAGE :
   Pour chaque index d'image (de 0 à ${preparedImages.length - 1}), détermine son type parmi :
   - "cinFront" (Recto CIN avec photo)
   - "cinBack" (Verso CIN avec adresse / date délivrance)
   - "licenseFront" (Recto Permis avec photo et catégories)
   - "licenseBack" (Verso Permis avec tableau des catégories)
   - "passport" (Page principale passeport)
   - "unknown" (autre document ou non reconnaissable)

2. EXTRACTION DES DONNÉES DU CLIENT :
   Rassemble toutes les informations visibles sur l'ensemble des images pour former le profil client :
   - firstName : Prénom en alphabet latin (ex: "Ahmed", "Mohamed"). Si écrit en arabe, traduis/transcris fidèlement en alphabet français/latin.
   - lastName : Nom de famille en majuscules (ex: "BEN ALI", "TRABELSI").
   - birthday : Date de naissance au format standard ISO "YYYY-MM-DD" (ex: "1993-04-12").
   - lieuNaissance : Lieu de naissance (ex: "Tunis", "Djerba", "Sfax", "Médenine").
   - nationality : Nationalité (ex: "Tunisienne"). Par défaut "Tunisienne" si c'est une CIN tunisienne.
   - cin : Numéro de la CIN (8 chiffres) ou numéro de passeport.
   - cinDate : Date d'émission/délivrance de la CIN au format "YYYY-MM-DD".
   - idCardType : "passport" si passeport, sinon "cin".
   - drivingLicense : Numéro du permis de conduire (ex: "01/123456" ou 8 chiffres).
   - licenseDate : Date d'obtention ou de validation du permis au format "YYYY-MM-DD".
   - lieuPermis : Ville ou gouvernorat de délivrance du permis (ex: "Tunis", "Médenine").
   - address : Adresse complète de résidence telle qu'inscrite au verso de la CIN ou sur le permis.

FORMAT DE RÉPONSE STRICT :
Tu dois renvoyer UNIQUEMENT un objet JSON valide, sans balises Markdown, sans texte d'introduction ni de conclusion, sous cette forme :
{
  "classifications": [
    { "index": 0, "type": "cinFront", "confidence": 0.98 }
  ],
  "clientData": {
    "firstName": "...",
    "lastName": "...",
    "birthday": "...",
    "lieuNaissance": "...",
    "nationality": "...",
    "cin": "...",
    "cinDate": "...",
    "idCardType": "cin",
    "drivingLicense": "...",
    "licenseDate": "...",
    "lieuPermis": "...",
    "address": "..."
  }
}`;

    // Try current verified responsive models in order
    const candidateModels = [
      process.env.GEMINI_MODEL,
      'gemini-flash-lite-latest',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.1-flash-lite-preview',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
    ].filter(Boolean) as string[];

    let lastError: any = null;

    for (const model of candidateModels) {
      try {
        const result = await this.callGeminiWithSdkOrRest(apiKey, model, systemPrompt, preparedImages);
        if (result) {
          return result;
        }
      } catch (err: any) {
        this.logger.warn(`Gemini model ${model} failed: ${err.message || err}`);
        lastError = err;
        // Continue to fallback model if 404 or unsupported
      }
    }

    throw new InternalServerErrorException(
      `Échec de l'analyse documentaire par IA : ${lastError?.message || 'Erreur inconnue'}`,
    );
  }

  private async callGeminiWithSdkOrRest(
    apiKey: string,
    model: string,
    prompt: string,
    images: Array<{ base64: string; mimeType: string }>,
  ): Promise<AiExtractionResult | null> {
    try {
      // 1. Try GoogleGenAI SDK
      const ai = new GoogleGenAI({ apiKey });

      const contents = [
        prompt,
        ...images.map((img) => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64,
          },
        })),
      ];

      const response: any = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });

      const responseText = response.text || '';
      return this.parseJsonResponse(responseText);
    } catch (sdkError: any) {
      this.logger.debug(`SDK call failed (${sdkError.message}), trying direct REST fallback for model ${model}`);
      return this.callGeminiRestFallback(apiKey, model, prompt, images);
    }
  }

  private async callGeminiRestFallback(
    apiKey: string,
    model: string,
    prompt: string,
    images: Array<{ base64: string; mimeType: string }>,
  ): Promise<AiExtractionResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const parts: any[] = [{ text: prompt }];
    for (const img of images) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.base64,
        },
      });
    }

    const payload = {
      contents: [{ parts }],
      generationConfig: {
        response_mime_type: 'application/json',
        temperature: 0.1,
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      try {
        const errJson = JSON.parse(errText);
        if (
          errJson.error?.message?.includes('API key not valid') ||
          errJson.error?.details?.some((d: any) => d.reason === 'API_KEY_INVALID')
        ) {
          throw new BadRequestException(
            'Clé API Google Gemini invalide. Utilisez une clé Google AI Studio ("AIzaSy...") ou Vertex AI Express ("AQ....").',
          );
        }
        throw new Error(errJson.error?.message || `Erreur API Google (${res.status})`);
      } catch (parseErr: any) {
        if (parseErr instanceof BadRequestException) throw parseErr;
        throw new Error(`Google API: ${parseErr.message || errText}`);
      }
    }

    const data: any = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Aucune réponse générée par le modèle.');
    }

    return this.parseJsonResponse(text);
  }

  private parseJsonResponse(rawText: string): AiExtractionResult {
    try {
      let clean = rawText.trim();
      if (clean.startsWith('```json')) {
        clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (clean.startsWith('```')) {
        clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsed = JSON.parse(clean);

      const classifications: DocumentClassification[] = Array.isArray(parsed.classifications)
        ? parsed.classifications
        : [];

      const clientData: ExtractedClientData = parsed.clientData || {};

      // Normalize date strings if necessary (YYYY-MM-DD)
      const dateKeys: ('birthday' | 'cinDate' | 'licenseDate')[] = ['birthday', 'cinDate', 'licenseDate'];
      for (const k of dateKeys) {
        if (clientData[k]) {
          const d = new Date(clientData[k] as string);
          if (!isNaN(d.getTime())) {
            clientData[k] = d.toISOString().split('T')[0];
          }
        }
      }

      return {
        success: true,
        classifications,
        clientData,
        rawText,
      };
    } catch (parseErr) {
      this.logger.error(`Failed to parse AI JSON response: ${rawText}`, parseErr);
      throw new Error('Format de réponse invalide reçu du modèle IA.');
    }
  }
}
