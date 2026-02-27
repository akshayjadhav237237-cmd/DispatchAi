import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const FALLBACK_TRIAGE = {
  severity: "CRITICAL",
  confidence: 75,
  assessment:
    "High-energy road traffic collision detected. Assume multi-system trauma. All units dispatched as precaution.",
  recommendedUnits: ["AMBULANCE", "FIRE", "POLICE"],
  airAmbulanceNeeded: false,
  airAmbulanceReason: "Air ambulance not auto-triggered in fallback mode.",
  hospitalPrep:
    "Activate trauma team. Prepare resuscitation bay, crossmatch 4 units blood. Alert neurosurgery and orthopaedics.",
  estimatedInjuries: ["possible head trauma", "possible chest trauma", "possible spinal injury"],
  fireRisk: false,
  extractionNeeded: true,
  hindiSummary:
    "उच्च-ऊर्जा वाली सड़क दुर्घटना का पता चला है। कृपया ट्रॉमा टीम और इमरजेंसी बे तैयार रखें।",
};

export async function analyzeIncident(incidentData) {
  const {
    gforce,
    passengers,
    engineTemp,
    speedAtImpact,
    gps,
    vehicleNumber,
  } = incidentData;

  if (!process.env.ANTHROPIC_API_KEY) {
    // eslint-disable-next-line no-console
    console.warn("[claudeService] ANTHROPIC_API_KEY not set — using fallback triage.");
    return FALLBACK_TRIAGE;
  }

  const locationSummary = gps?.lat
    ? `lat=${gps.lat}, lng=${gps.lng}${gps.address ? `, address=${gps.address}` : ""}`
    : "location unknown (Maharashtra, India)";

  const userPrompt = JSON.stringify({
    vehicleNumber: vehicleNumber || "UNKNOWN",
    gforce,
    passengers,
    engineTemp,
    speedAtImpact,
    location: locationSummary,
    country: "India",
    emergencySystem: "112",
  });

  const systemPrompt =
    "You are an AI emergency dispatcher for India's 112 emergency system. " +
    "Analyze crash sensor data and provide a concise clinical triage assessment. " +
    "Respond ONLY with a single JSON object — no markdown, no explanation, no code fences.";

  const userMessage =
    "Analyze this crash sensor data and respond ONLY with this exact JSON structure:\n\n" +
    "{\n" +
    '  "severity": "CRITICAL",\n' +
    '  "confidence": 94,\n' +
    '  "assessment": "2-3 sentence clinical assessment",\n' +
    '  "recommendedUnits": ["AMBULANCE", "FIRE", "POLICE"],\n' +
    '  "airAmbulanceNeeded": true,\n' +
    '  "airAmbulanceReason": "reason string",\n' +
    '  "hospitalPrep": "what hospital should prepare",\n' +
    '  "estimatedInjuries": ["head trauma", "chest trauma"],\n' +
    '  "fireRisk": true,\n' +
    '  "extractionNeeded": true,\n' +
    '  "hindiSummary": "Hindi translation of assessment"\n' +
    "}\n\n" +
    "Crash data:\n" +
    userPrompt;

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 500,
      temperature: 0.2,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    });

    const rawText =
      response.content
        ?.map((c) => ("text" in c ? c.text : ""))
        .join(" ")
        .trim() || "";

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // Claude may wrap in markdown fences — strip and retry
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      }
    }

    if (!parsed || typeof parsed !== "object") {
      // eslint-disable-next-line no-console
      console.warn("[claudeService] Could not parse Claude response — using fallback.");
      return FALLBACK_TRIAGE;
    }

    // Merge fallback to ensure all required fields are always present
    return { ...FALLBACK_TRIAGE, ...parsed };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[claudeService] analyzeIncident error:", err?.message || err);
    return FALLBACK_TRIAGE;
  }
}
