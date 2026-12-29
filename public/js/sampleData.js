/**
 * Sample biology notes (~200 words) and Milestone 1 mock quiz generator.
 * Used for one-click "Try with Sample Notes" and local static preview
 * when Netlify Functions are not running.
 */

export const SAMPLE_BIOLOGY_NOTES = `Photosynthesis and Cellular Respiration are two vital energy-converting processes in living organisms. Photosynthesis takes place inside chloroplasts of green plant cells and algae. The green pigment chlorophyll absorbs sunlight, primarily in the blue and red wavelengths. Using solar energy, plants convert carbon dioxide and water into glucose and release oxygen as a byproduct. This process occurs in two stages: the light-dependent reactions happen in the thylakoid membranes and produce ATP and NADPH, while the light-independent Calvin cycle occurs in the stroma and fixes carbon dioxide into sugar.

Cellular respiration occurs in almost all eukaryotic cells, primarily inside the mitochondria, often called the powerhouse of the cell. It breaks down glucose in the presence of oxygen to release usable cellular energy in the form of ATP, producing carbon dioxide and water as waste products. Aerobic respiration involves three major stages: glycolysis in the cytoplasm, the Krebs cycle in the mitochondrial matrix, and the electron transport chain along the inner mitochondrial membrane. Notably, the products of photosynthesis—glucose and oxygen—serve as the reactants for cellular respiration, creating a balanced ecological cycle essential for sustaining life on Earth.`;

const BASE_MCQ_ITEMS = [
  {
    id: 1,
    question: "Where does photosynthesis take place inside green plant cells and algae?",
    options: ["Mitochondria", "Chloroplasts", "Cytoplasm", "Ribosomes"],
    correctIndex: 1,
    explanation: "Photosynthesis takes place inside the chloroplasts of green plant cells and algae.",
    flashcardFront: "Where does photosynthesis occur in plant cells?",
    flashcardBack: "Inside the chloroplasts of green plant cells and algae."
  },
  {
    id: 2,
    question: "Which pigment absorbs sunlight primarily in the blue and red wavelengths?",
    options: ["Hemoglobin", "Melanin", "Chlorophyll", "Carotene"],
    correctIndex: 2,
    explanation: "The green pigment chlorophyll absorbs sunlight, primarily in blue and red wavelengths.",
    flashcardFront: "Which pigment absorbs blue and red sunlight?",
    flashcardBack: "Chlorophyll, the green pigment inside chloroplasts."
  },
  {
    id: 3,
    question: "Which stage of photosynthesis happens in the thylakoid membranes?",
    options: ["Glycolysis", "Calvin cycle", "Krebs cycle", "Light-dependent reactions"],
    correctIndex: 3,
    explanation: "Light-dependent reactions happen in the thylakoid membranes and produce ATP and NADPH.",
    flashcardFront: "Where do light-dependent reactions occur?",
    flashcardBack: "In the thylakoid membranes, producing ATP and NADPH."
  },
  {
    id: 4,
    question: "What is the main site of the light-independent Calvin cycle?",
    options: ["Stroma", "Mitochondrial matrix", "Thylakoid membrane", "Inner mitochondrial membrane"],
    correctIndex: 0,
    explanation: "The Calvin cycle occurs in the stroma and fixes carbon dioxide into sugar.",
    flashcardFront: "Where does the Calvin cycle take place?",
    flashcardBack: "In the stroma, where it fixes CO2 into sugar."
  },
  {
    id: 5,
    question: "Which gas is released as a byproduct of photosynthesis?",
    options: ["Carbon dioxide", "Nitrogen", "Oxygen", "Methane"],
    correctIndex: 2,
    explanation: "Plants convert CO2 and water into glucose and release oxygen as a byproduct.",
    flashcardFront: "What gas is released as a byproduct of photosynthesis?",
    flashcardBack: "Oxygen (O2)."
  },
  {
    id: 6,
    question: "Which organelle is commonly called the powerhouse of the cell?",
    options: ["Chloroplast", "Nucleus", "Mitochondria", "Golgi apparatus"],
    correctIndex: 2,
    explanation: "Cellular respiration occurs primarily inside the mitochondria, called the powerhouse of the cell.",
    flashcardFront: "Which organelle is the powerhouse of the cell?",
    flashcardBack: "Mitochondria, the primary site of cellular respiration."
  },
  {
    id: 7,
    question: "Where does glycolysis occur during aerobic respiration?",
    options: ["Stroma", "Cytoplasm", "Thylakoid membranes", "Mitochondrial matrix"],
    correctIndex: 1,
    explanation: "Aerobic respiration begins with glycolysis taking place in the cytoplasm.",
    flashcardFront: "Where does glycolysis happen?",
    flashcardBack: "In the cytoplasm."
  },
  {
    id: 8,
    question: "Where does the Krebs cycle take place?",
    options: ["Cytoplasm", "Stroma", "Mitochondrial matrix", "Outer membrane"],
    correctIndex: 2,
    explanation: "The Krebs cycle occurs inside the mitochondrial matrix.",
    flashcardFront: "Where does the Krebs cycle occur?",
    flashcardBack: "In the mitochondrial matrix."
  },
  {
    id: 9,
    question: "Where is the electron transport chain located in aerobic respiration?",
    options: ["Thylakoid membrane", "Inner mitochondrial membrane", "Cytoplasm", "Cell wall"],
    correctIndex: 1,
    explanation: "The electron transport chain operates along the inner mitochondrial membrane.",
    flashcardFront: "Location of the electron transport chain?",
    flashcardBack: "Along the inner mitochondrial membrane."
  },
  {
    id: 10,
    question: "Which two products of photosynthesis serve as reactants for cellular respiration?",
    options: ["ATP and NADPH", "Carbon dioxide and water", "Glucose and oxygen", "Oxygen and NADPH"],
    correctIndex: 2,
    explanation: "Glucose and oxygen from photosynthesis serve as reactants for cellular respiration.",
    flashcardFront: "Which photosynthesis products fuel cellular respiration?",
    flashcardBack: "Glucose and oxygen."
  },
  {
    id: 11,
    question: "What are the waste products of cellular respiration?",
    options: ["Glucose and oxygen", "Carbon dioxide and water", "ATP and glucose", "Oxygen and water"],
    correctIndex: 1,
    explanation: "Cellular respiration produces carbon dioxide and water as waste products.",
    flashcardFront: "Waste products of cellular respiration?",
    flashcardBack: "Carbon dioxide and water."
  },
  {
    id: 12,
    question: "What molecules are produced during light-dependent reactions?",
    options: ["Glucose and oxygen", "ATP and NADPH", "CO2 and water", "Pyruvate and NADH"],
    correctIndex: 1,
    explanation: "The light-dependent reactions produce ATP and NADPH in the thylakoid membranes.",
    flashcardFront: "Outputs of light-dependent reactions?",
    flashcardBack: "ATP and NADPH."
  },
  {
    id: 13,
    question: "What does the Calvin cycle fix into sugar?",
    options: ["Oxygen", "Water", "Carbon dioxide", "ATP"],
    correctIndex: 2,
    explanation: "The Calvin cycle fixes carbon dioxide into sugar inside the stroma.",
    flashcardFront: "What gas does the Calvin cycle fix into sugar?",
    flashcardBack: "Carbon dioxide."
  },
  {
    id: 14,
    question: "In which form is usable cellular energy released during respiration?",
    options: ["NADPH", "ATP", "Glucose", "Chlorophyll"],
    correctIndex: 1,
    explanation: "Respiration breaks down glucose to release usable energy in the form of ATP.",
    flashcardFront: "Usable cellular energy currency released by respiration?",
    flashcardBack: "ATP (adenosine triphosphate)."
  },
  {
    id: 15,
    question: "How many major stages are involved in aerobic respiration according to the notes?",
    options: ["Two", "Three", "Four", "Five"],
    correctIndex: 1,
    explanation: "Aerobic respiration involves three major stages: glycolysis, Krebs cycle, and electron transport chain.",
    flashcardFront: "How many major stages are in aerobic respiration?",
    flashcardBack: "Three: glycolysis, Krebs cycle, and electron transport chain."
  }
];

const AR_OPTIONS = [
  "Both A and R are true, and R correctly explains A.",
  "Both A and R are true, but R does not correctly explain A.",
  "A is true, but R is false.",
  "A is false, but R is true."
];

const BASE_AR_ITEMS = [
  {
    id: 1,
    assertion: "Chlorophyll appears green and enables plants to capture sunlight for photosynthesis.",
    reason: "Chlorophyll absorbs sunlight primarily in the blue and red wavelengths.",
    question: "Assertion (A): Chlorophyll appears green and enables plants to capture sunlight for photosynthesis. Reason (R): Chlorophyll absorbs sunlight primarily in the blue and red wavelengths.",
    options: AR_OPTIONS,
    correctIndex: 0,
    explanation: "Both statements are true, and absorbing blue/red wavelengths explains why chlorophyll captures light for photosynthesis.",
    flashcardFront: "Why can chlorophyll power photosynthesis?",
    flashcardBack: "It absorbs sunlight primarily in the blue and red wavelengths."
  },
  {
    id: 2,
    assertion: "The Calvin cycle takes place inside the stroma of the chloroplast.",
    reason: "Light-dependent reactions happen in the thylakoid membranes and produce ATP and NADPH.",
    question: "Assertion (A): The Calvin cycle takes place inside the stroma of the chloroplast. Reason (R): Light-dependent reactions happen in the thylakoid membranes and produce ATP and NADPH.",
    options: AR_OPTIONS,
    correctIndex: 1,
    explanation: "Both facts are true from the notes, but R describes the location of light reactions, not why Calvin cycle occurs in stroma.",
    flashcardFront: "Where do light reactions vs Calvin cycle happen?",
    flashcardBack: "Light reactions: thylakoid membranes. Calvin cycle: stroma."
  },
  {
    id: 3,
    assertion: "Mitochondria are often called the powerhouse of the cell.",
    reason: "Cellular respiration breaks down glucose in mitochondria to release usable energy as ATP.",
    question: "Assertion (A): Mitochondria are often called the powerhouse of the cell. Reason (R): Cellular respiration breaks down glucose in mitochondria to release usable energy as ATP.",
    options: AR_OPTIONS,
    correctIndex: 0,
    explanation: "Both are true, and producing ATP through cellular respiration explains why mitochondria are the powerhouse.",
    flashcardFront: "Why are mitochondria called the powerhouse?",
    flashcardBack: "They run cellular respiration to release usable energy as ATP."
  },
  {
    id: 4,
    assertion: "Glycolysis takes place inside the mitochondrial matrix.",
    reason: "The Krebs cycle occurs inside the mitochondrial matrix.",
    question: "Assertion (A): Glycolysis takes place inside the mitochondrial matrix. Reason (R): The Krebs cycle occurs inside the mitochondrial matrix.",
    options: AR_OPTIONS,
    correctIndex: 3,
    explanation: "A is false because glycolysis happens in the cytoplasm; R is true.",
    flashcardFront: "Where do glycolysis and Krebs cycle occur?",
    flashcardBack: "Glycolysis in cytoplasm; Krebs cycle in mitochondrial matrix."
  },
  {
    id: 5,
    assertion: "Photosynthesis and cellular respiration form a balanced ecological cycle.",
    reason: "The products of photosynthesis—glucose and oxygen—are the reactants of cellular respiration.",
    question: "Assertion (A): Photosynthesis and cellular respiration form a balanced ecological cycle. Reason (R): The products of photosynthesis—glucose and oxygen—are the reactants of cellular respiration.",
    options: AR_OPTIONS,
    correctIndex: 0,
    explanation: "Both are true and directly connected as stated in the notes.",
    flashcardFront: "How are photosynthesis and respiration linked?",
    flashcardBack: "Photosynthesis products (glucose, oxygen) are respiration reactants."
  }
];

export function buildMockQuiz({ mode = "mcq", count = 5, notes = "" }) {
  const safeCount = Math.min(Math.max(Number(count) || 5, 1), 15);
  const usingSample = !notes || notes.toLowerCase().includes("photosynthesis");

  if (mode === "assertion_reason") {
    const items = Array.from({ length: safeCount }, (_, i) => {
      const src = BASE_AR_ITEMS[i % BASE_AR_ITEMS.length];
      return { ...src, id: i + 1 };
    });
    return {
      title: usingSample
        ? "Photosynthesis & Respiration (A-R)"
        : "Study Notes Practice (Mock Preview)",
      mode: "assertion_reason",
      isMock: true,
      items
    };
  }

  const items = Array.from({ length: safeCount }, (_, i) => {
    const src = BASE_MCQ_ITEMS[i % BASE_MCQ_ITEMS.length];
    return { ...src, id: i + 1 };
  });

  return {
    title: usingSample
      ? "Photosynthesis & Cellular Respiration"
      : "Study Notes Practice (Mock Preview)",
    mode,
    isMock: true,
    items
  };
}
