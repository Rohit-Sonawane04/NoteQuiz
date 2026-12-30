/**
 * Centralized Freemium Subscription Plan & Usage Limit Configuration
 * Single source of truth for pricing, monthly allowances, comparison table, and FAQs.
 * Do NOT scatter hardcoded plan prices or limits across UI components.
 */

export const PLAN_IDS = {
  FREE: "free",
  PLUS: "plus",
  PRO: "pro"
};

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    currency: "₹",
    billingPeriod: "forever",
    badge: "All Features Unlocked",
    recommended: false,
    description: "All NoteQuiz study, quiz, mock exam, PDF, and analytics features are completely unlocked.",
    ctaLabel: "Active",
    limits: {
      aiQuiz: 999,
      pdfAnalysis: 999,
      mockTests: 999,
      flashcards: 9999,
      mistakesLimit: 9999,
      revisionExports: 999,
      maxWords: 5000,
      maxPdfPages: 25,
      maxQuestions: 15,
      assertionReason: true,
      detailedAnalytics: true,
      advancedRecommendations: true,
      adsEnabled: false
    },
    highlights: [
      "Unlimited subjects, units & topics",
      "MCQs, Flashcards & Assertion-Reason unlocked",
      "5, 10, or 15 questions per quiz",
      "Up to 5,000 words & 25-page typed PDFs",
      "Timed Mock Examinations",
      "Full Performance Analytics & Smart Mistake Notebook",
      "Printable A4 revision PDF exports",
      "Completely ad-free study workspace"
    ]
  },
  plus: {
    id: "plus",
    name: "NoteQuiz Plus",
    price: 99,
    currency: "₹",
    billingPeriod: "/month",
    badge: "Recommended",
    recommended: true,
    description: "Ideal for semester exam prep with higher limits and full mistake review.",
    ctaLabel: "Select Plus (Demo)",
    limits: {
      aiQuiz: 25,
      pdfAnalysis: 15,
      mockTests: 10,
      flashcards: 200,
      mistakesLimit: 200,
      revisionExports: 10,
      maxWords: 3000,
      maxPdfPages: 12,
      maxQuestions: 15,
      assertionReason: true,
      detailedAnalytics: true,
      advancedRecommendations: false,
      adsEnabled: false
    },
    highlights: [
      "Everything in Free Plan",
      "25 AI quiz generations / month",
      "15 PDF analyses / month (up to 12 pages)",
      "10 Mock Examinations / month",
      "Up to 200 flashcards",
      "Detailed subject & unit performance analytics",
      "Up to 200 mistakes in Smart Mistake Notebook",
      "10 printable revision PDF exports / month",
      "Ad-free focused study workspace"
    ]
  },
  pro: {
    id: "pro",
    name: "NoteQuiz Pro",
    price: 199,
    currency: "₹",
    billingPeriod: "/month",
    badge: "Best for Toppers",
    recommended: false,
    description: "Maximum AI capacity, advanced weak-topic analysis, and exam simulations.",
    ctaLabel: "Select Pro (Demo)",
    limits: {
      aiQuiz: 100,
      pdfAnalysis: 50,
      mockTests: 40,
      flashcards: 1000,
      mistakesLimit: 1000,
      revisionExports: 50,
      maxWords: 5000,
      maxPdfPages: 25,
      maxQuestions: 15,
      assertionReason: true,
      detailedAnalytics: true,
      advancedRecommendations: true,
      adsEnabled: false
    },
    highlights: [
      "Everything in NoteQuiz Plus",
      "100 AI quiz generations / month",
      "50 PDF analyses / month (up to 25 pages)",
      "40 Mock Examinations / month",
      "1,000+ flashcards capacity",
      "Detailed weak-topic detection & insights",
      "Personalized AI study recommendations",
      "50 exportable revision PDF reports / month",
      "Priority access to new exam features"
    ]
  }
};

export const PLAN_ORDER = ["free", "plus", "pro"];

export const FEATURE_LABELS = {
  aiQuiz: "AI Quiz Generations",
  pdfAnalysis: "PDF Analyses",
  mockTests: "Mock Examinations",
  flashcards: "Flashcard Capacity",
  mistakesLimit: "Smart Mistake Notebook",
  revisionExports: "Revision PDF Exports"
};

export const COMPARISON_ROWS = [
  { feature: "Subjects, Units & Topics", free: "Unlimited", plus: "Unlimited", pro: "Unlimited" },
  { feature: "AI Quiz Generations / month", free: "3", plus: "25", pro: "100" },
  { feature: "PDF Analysis / month", free: "2 (up to 3 pg)", plus: "15 (up to 12 pg)", pro: "50 (up to 25 pg)" },
  { feature: "Max Notes Length", free: "1,000 words", plus: "3,000 words", pro: "5,000 words" },
  { feature: "Mock Examinations / month", free: "1", plus: "10", pro: "40" },
  { feature: "Flashcards", free: "Up to 20", plus: "Up to 200", pro: "Up to 1,000" },
  { feature: "Assertion-Reason Mode", free: "Locked", plus: "Included", pro: "Included" },
  { feature: "Smart Mistake Notebook", free: "First 10", plus: "Up to 200", pro: "Up to 1,000" },
  { feature: "Performance Analytics", free: "Basic", plus: "Detailed", pro: "Detailed + Weak Topics" },
  { feature: "Revision PDF Exports / month", free: "1", plus: "10", pro: "50" },
  { feature: "Study Workspace Ads", free: "Shown", plus: "Ad-free", pro: "Ad-free" }
];

export const SUBSCRIPTION_FAQS = [
  {
    q: "Can I use NoteQuiz for free?",
    a: "Yes. You can organize unlimited subjects, units, and topics, store study materials, and try AI quiz generation, PDF analysis, mock exams, flashcards, and mistake tracking for free every month—no credit card required."
  },
  {
    q: "Can I try premium tools before subscribing?",
    a: "Yes! NoteQuiz follows a Try Before You Buy model. Every core tool includes a genuine free monthly allowance so you can experience its value before upgrading."
  },
  {
    q: "What happens when my free limit is reached?",
    a: "Your existing subjects, materials, history, and progress stay fully accessible. Only creating additional items beyond your monthly allowance pauses until the next monthly reset or until you upgrade."
  },
  {
    q: "Can I cancel my subscription?",
    a: "Yes. In a live subscription setup, you can cancel anytime and keep paid access until the end of your billing period, after which your account smoothly returns to the Free plan."
  },
  {
    q: "Will my subjects and notes be deleted after expiry?",
    a: "Never. All subjects, units, topics, study materials, quiz history, and mistake notebook entries are preserved even after downgrading to Free."
  },
  {
    q: "Can I upgrade or downgrade my plan?",
    a: "Yes. You can switch between Free, NoteQuiz Plus, and NoteQuiz Pro at any time. In this frontend MVP demo mode, plan switches are clearly marked as demo previews until backend Razorpay verification is connected."
  }
];

export function getPlanConfig(planId) {
  return PLANS[planId] || PLANS.free;
}

export function getNextRecommendedPlan(currentPlanId) {
  if (currentPlanId === "free") return PLANS.plus;
  if (currentPlanId === "plus") return PLANS.pro;
  return PLANS.pro;
}
