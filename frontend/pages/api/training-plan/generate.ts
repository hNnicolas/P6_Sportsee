import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionUser } from "@/src/server/auth";

type TrainingPlanRequest = {
  level: string; // "débutant" | "intermédiaire" | "avancé"
  goal: string; // "5km", "10km", "semi", "marathon", "libre"
  availableDays: string[]; // ex: ["lundi", "mercredi", "vendredi"]
  age?: number;
  weight?: number;
};

type TrainingPlanResponse = {
  plan: any;
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TrainingPlanResponse | { error: string }>
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Méthode non autorisée" });
  }

  if (!getSessionUser(req)) {
    return res.status(401).json({ error: "Authentification requise" });
  }

  const { level, goal, availableDays, age, weight } =
    req.body as TrainingPlanRequest;

  if (!level || !goal || !availableDays) {
    return res.status(400).json({ error: "Données manquantes" });
  }

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("Clé API OpenAI manquante dans .env.local");
    }

    const systemPrompt = `
Tu es un coach sportif virtuel expert en course à pied.
Génère un plan d'entraînement structuré au format JSON.
Niveau utilisateur : ${level}
Objectif course : ${goal}
Jours disponibles : ${availableDays.join(", ")}
${age ? `Age : ${age}` : ""} ${weight ? `Poids : ${weight} kg` : ""}
Règles :
- Fournis un plan pour chaque semaine jusqu'à la date objectif
- Pour chaque jour disponible, indique :
  - seance : endurance, fractionné ou repos
  - exercices : toujours un tableau, même si un seul exercice
    - nom : description de l'exercice
    - duree : durée de l'exercice
    - repos : durée du repos
- Ne jamais changer le type des champs
- Structure : { "plan_entrainement": { "semaine_1": { "lundi": { "seance": ..., "exercices": [{ "nom": ..., "duree": ..., "repos": ... }] } } } }, 4 semaines
- Répond uniquement en JSON valide, ASCII pour les clés, sans texte supplémentaire
`.replace(/\n/g, " ");

    const aiRes = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content:
                "Répond uniquement en JSON strict, ne rien ajouter d'autre",
            },
          ],
        }),
      }
    );

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      throw new Error(`Erreur OpenAI: ${errText}`);
    }

    const data = await aiRes.json();
    const planJSON = data.choices?.[0]?.message?.content;

    if (!planJSON) {
      throw new Error("OpenAI n'a pas renvoyé de contenu.");
    }

    console.log("Plan brut OpenAI :", planJSON);

    // Fonction utilitaire pour normaliser les clés après parsing
    function normalizeKeys(obj: any): any {
      if (Array.isArray(obj)) return obj.map(normalizeKeys);
      if (obj && typeof obj === "object") {
        const newObj: any = {};
        for (const key in obj) {
          const normalizedKey = key
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\s+/g, "_");
          newObj[normalizedKey] = normalizeKeys(obj[key]);
        }
        return newObj;
      }
      return obj;
    }

    let parsedPlan;
    try {
      parsedPlan = JSON.parse(planJSON); // Parse brut, pas de nettoyage agressif
    } catch (err) {
      console.error("JSON invalide reçu d'OpenAI :", planJSON);
      throw new Error("Le JSON retourné par OpenAI est invalide");
    }

    const plan = normalizeKeys(parsedPlan);

    res.status(200).json({ plan });
  } catch (error: any) {
    console.error("Erreur API training plan :", error);
    res.status(500).json({ error: error.message || "Erreur interne" });
  }
}
