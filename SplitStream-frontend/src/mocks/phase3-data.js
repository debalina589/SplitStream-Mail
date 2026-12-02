// src/mocks/data.js — appended Phase 3 seed data (feedback items, model versions, workers)

// 25 feedback items for review queue (seeded at module level)
const NOW_FB = Date.now();
const agoFb = (ms) => NOW_FB - ms;

function makeFeedbackItem(id, overrides) {
  return {
    id,
    jobId: `j${id.replace('fb', '')}`,
    submittedBy: 'u2', // different user by default
    submittedAt: new Date(agoFb(Math.random() * 7 * 86400_000)).toISOString(),
    language: 'en',
    subject: 'Sample subject',
    body: 'Sample body text for review.',
    modelPrediction: { label: 'spam', probability: 0.91 },
    userSuggestion: 'not_spam',
    comment: 'This is not spam — it is a legitimate newsletter.',
    status: 'pending',
    topFeatures: [
      { term: 'prize', contribution: 2.1 },
      { term: 'free', contribution: 1.5 },
      { term: 'urgent', contribution: 1.2 },
    ],
    linkSummary: 'no_links',
    ...overrides,
  };
}

export const sampleFeedbackItems = [
  // English — model said spam, user says not_spam
  makeFeedbackItem('fb1', { language: 'en', subject: 'Monthly newsletter from TechCorp', body: 'Here is your monthly newsletter with updates.', modelPrediction: { label: 'spam', probability: 0.88 }, userSuggestion: 'not_spam', comment: 'This is a legitimate newsletter I subscribed to.' }),
  makeFeedbackItem('fb2', { language: 'en', subject: 'Invoice #5678 from ACME', body: 'Please find your invoice attached.', modelPrediction: { label: 'spam', probability: 0.82 }, userSuggestion: 'not_spam', comment: 'This is a real invoice from our supplier.' }),
  makeFeedbackItem('fb3', { language: 'en', subject: 'Meeting agenda for tomorrow', body: 'Team standup at 10am tomorrow.', modelPrediction: { label: 'spam', probability: 0.75 }, userSuggestion: 'not_spam', comment: 'Internal team email, not spam.' }),
  makeFeedbackItem('fb4', { language: 'en', subject: 'Free report download', body: 'Download our free industry report now.', modelPrediction: { label: 'not_spam', probability: 0.21 }, userSuggestion: 'spam', comment: 'This is unsolicited marketing mail.' }),
  makeFeedbackItem('fb5', { language: 'en', subject: 'Urgent: prize claim', body: 'You have won. Claim your prize urgently.', modelPrediction: { label: 'not_spam', probability: 0.18 }, userSuggestion: 'spam', comment: 'Obvious prize scam.' }),

  // Bengali — model said spam, user says not_spam
  makeFeedbackItem('fb6', { language: 'bn', subject: 'সাপ্তাহিক নিউজলেটার', body: 'আমাদের সাপ্তাহিক আপডেট পড়ুন।', modelPrediction: { label: 'spam', probability: 0.86 }, userSuggestion: 'not_spam', comment: 'আমি সাবস্ক্রাইব করেছিলাম।' }),
  makeFeedbackItem('fb7', { language: 'bn', subject: 'বিল পাঠানো হলো', body: 'আপনার বিল সংযুক্ত করা হয়েছে।', modelPrediction: { label: 'spam', probability: 0.79 }, userSuggestion: 'not_spam', comment: 'এটি আমার সরবরাহকারীর বৈধ চালান।' }),
  makeFeedbackItem('fb8', { language: 'bn', subject: 'সভার সময়সূচী', body: 'আগামীকাল সকাল ১০টায় সভা।', modelPrediction: { label: 'spam', probability: 0.71 }, userSuggestion: 'not_spam', comment: 'অভ্যন্তরীণ দলের ইমেইল।' }),
  makeFeedbackItem('fb9', { language: 'bn', subject: 'বিনামূল্যে ডাউনলোড', body: 'আমাদের বিনামূল্যে রিপোর্ট ডাউনলোড করুন।', modelPrediction: { label: 'not_spam', probability: 0.22 }, userSuggestion: 'spam', comment: 'অযাচিত বিপণন মেইল।' }),
  makeFeedbackItem('fb10', { language: 'bn', subject: 'পুরস্কার জরুরি দাবি', body: 'আপনি জিতেছেন। জরুরিভাবে দাবি করুন।', modelPrediction: { label: 'not_spam', probability: 0.17 }, userSuggestion: 'spam', comment: 'স্পষ্ট পুরস্কার কেলেঙ্কারি।' }),

  // Hindi — model said spam, user says not_spam
  makeFeedbackItem('fb11', { language: 'hi', subject: 'साप्ताहिक समाचार पत्र', body: 'हमारा साप्ताहिक अपडेट पढ़ें।', modelPrediction: { label: 'spam', probability: 0.84 }, userSuggestion: 'not_spam', comment: 'मैंने सदस्यता ली थी।' }),
  makeFeedbackItem('fb12', { language: 'hi', subject: 'चालान भेजा गया', body: 'आपका चालान संलग्न किया गया है।', modelPrediction: { label: 'spam', probability: 0.76 }, userSuggestion: 'not_spam', comment: 'यह हमारे आपूर्तिकर्ता का वैध चालान है।' }),
  makeFeedbackItem('fb13', { language: 'hi', subject: 'बैठक का कार्यक्रम', body: 'कल सुबह 10 बजे बैठक।', modelPrediction: { label: 'spam', probability: 0.68 }, userSuggestion: 'not_spam', comment: 'आंतरिक टीम ईमेल।' }),
  makeFeedbackItem('fb14', { language: 'hi', subject: 'मुफ्त डाउनलोड', body: 'हमारी मुफ्त रिपोर्ट डाउनलोड करें।', modelPrediction: { label: 'not_spam', probability: 0.24 }, userSuggestion: 'spam', comment: 'अनचाही विपणन मेल।' }),
  makeFeedbackItem('fb15', { language: 'hi', subject: 'पुरस्कार तत्काल दावा', body: 'आपने जीता। तुरंत दावा करें।', modelPrediction: { label: 'not_spam', probability: 0.19 }, userSuggestion: 'spam', comment: 'स्पष्ट पुरस्कार घोटाला।' }),

  // Self-review test item (submittedBy = 'u1', the mock logged-in user)
  makeFeedbackItem('fb16', { language: 'en', subject: 'My own reported email', body: 'This is the email I reported myself.', modelPrediction: { label: 'spam', probability: 0.90 }, userSuggestion: 'not_spam', comment: 'I think this is not spam.', submittedBy: 'u1' }),

  // More mixed items
  makeFeedbackItem('fb17', { language: 'en', subject: 'Subscription renewal notice', body: 'Your annual subscription is due for renewal.', modelPrediction: { label: 'spam', probability: 0.80 }, userSuggestion: 'not_spam', status: 'approved', comment: 'Legitimate billing notice.' }),
  makeFeedbackItem('fb18', { language: 'en', subject: 'Exclusive member offer', body: 'As a member, you get this exclusive deal.', modelPrediction: { label: 'not_spam', probability: 0.25 }, userSuggestion: 'spam', status: 'rejected', comment: 'Spam offer.' }),
  makeFeedbackItem('fb19', { language: 'bn', subject: 'সদস্যপদ নবায়নের বিজ্ঞপ্তি', body: 'আপনার বার্ষিক সদস্যপদ নবায়নের সময় এসেছে।', modelPrediction: { label: 'spam', probability: 0.78 }, userSuggestion: 'not_spam', comment: 'বৈধ বিলিং নোটিশ।' }),
  makeFeedbackItem('fb20', { language: 'hi', subject: 'सदस्यता नवीनीकरण सूचना', body: 'आपकी वार्षिक सदस्यता नवीनीकरण के लिए है।', modelPrediction: { label: 'spam', probability: 0.77 }, userSuggestion: 'not_spam', comment: 'वैध बिलिंग नोटिस।' }),
  makeFeedbackItem('fb21', { language: 'en', subject: 'Security alert from your bank', body: 'We detected unusual activity. Click to verify.', modelPrediction: { label: 'not_spam', probability: 0.23 }, userSuggestion: 'spam', comment: 'Phishing attempt, definitely spam.' }),
  makeFeedbackItem('fb22', { language: 'en', subject: 'Product shipment update', body: 'Your order has shipped. Track it here.', modelPrediction: { label: 'spam', probability: 0.73 }, userSuggestion: 'not_spam', comment: 'Real order confirmation.' }),
  makeFeedbackItem('fb23', { language: 'bn', subject: 'পণ্য চালানের আপডেট', body: 'আপনার অর্ডার পাঠানো হয়েছে।', modelPrediction: { label: 'spam', probability: 0.70 }, userSuggestion: 'not_spam', comment: 'বাস্তব অর্ডার নিশ্চিতকরণ।' }),
  makeFeedbackItem('fb24', { language: 'hi', subject: 'उत्पाद शिपमेंट अपडेट', body: 'आपका ऑर्डर भेज दिया गया है।', modelPrediction: { label: 'spam', probability: 0.69 }, userSuggestion: 'not_spam', comment: 'वास्तविक ऑर्डर पुष्टि।' }),
  makeFeedbackItem('fb25', { language: 'en', subject: 'Win a free iPhone now', body: 'Limited time: win a free phone. Click here!', modelPrediction: { label: 'not_spam', probability: 0.20 }, userSuggestion: 'spam', comment: 'Obvious spam/scam.' }),
];

// Model versions seed data
export const sampleModels = [
  {
    version: 'v1',
    classifier: 'logistic_regression',
    status: 'active',
    trainedAt: new Date(Date.now() - 30 * 86400_000).toISOString(),
    deployedAt: new Date(Date.now() - 25 * 86400_000).toISOString(),
    deployState: 'idle',
    metrics: {
      en: { precision: 0.94, recall: 0.91, f1: 0.925, accuracy: 0.93, fpr: 0.06, n: 1200 },
      bn: { precision: 0.88, recall: 0.85, f1: 0.865, accuracy: 0.87, fpr: 0.12, n: 340 },
      hi: { precision: 0.91, recall: 0.88, f1: 0.895, accuracy: 0.90, fpr: 0.09, n: 480 },
    },
  },
  {
    version: 'v2',
    classifier: 'naive_bayes',
    status: 'previous',
    trainedAt: new Date(Date.now() - 60 * 86400_000).toISOString(),
    deployedAt: new Date(Date.now() - 55 * 86400_000).toISOString(),
    deployState: 'idle',
    metrics: {
      en: { precision: 0.90, recall: 0.87, f1: 0.885, accuracy: 0.89, fpr: 0.10, n: 1000 },
      bn: { precision: 0.82, recall: 0.79, f1: 0.805, accuracy: 0.82, fpr: 0.18, n: 280 },
      hi: { precision: 0.85, recall: 0.82, f1: 0.835, accuracy: 0.84, fpr: 0.15, n: 400 },
    },
  },
  {
    version: 'v3-candidate',
    classifier: 'logistic_regression',
    status: 'candidate',
    trainedAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
    deployedAt: null,
    deployState: 'idle',
    evaluationPassed: true,
    metrics: {
      en: { precision: 0.95, recall: 0.93, f1: 0.94, accuracy: 0.94, fpr: 0.05, n: 1200 },
      bn: { precision: 0.89, recall: 0.87, f1: 0.88, accuracy: 0.88, fpr: 0.11, n: 340 },
      hi: { precision: 0.86, recall: 0.84, f1: 0.85, accuracy: 0.85, fpr: 0.14, n: 480 },
    },
  },
];

// Workers seed data
export const sampleWorkers = [
  { id: 'w1', host: 'laptop-local', status: 'busy', modelVersion: 'v1', currentJobs: 2, cpuPct: 72, ramMB: 410, startedAt: new Date(Date.now() - 3 * 3600_000).toISOString() },
  { id: 'w2', host: 'laptop-local', status: 'idle', modelVersion: 'v1', currentJobs: 0, cpuPct: 15, ramMB: 310, startedAt: new Date(Date.now() - 3 * 3600_000).toISOString() },
  { id: 'w3', host: 'laptop-local', status: 'busy', modelVersion: 'v1', currentJobs: 1, cpuPct: 55, ramMB: 380, startedAt: new Date(Date.now() - 1 * 3600_000).toISOString() },
];
