export type FallbackFaqItem = {
  q: string
  must?: string[]
  keywords: string[]
  negative?: string[]
  answerEn: string
  answerAr: string
}

const STOPWORDS = new Set([
  'please',
  'plz',
  'the',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'at',
  'and',
  'or',
  'is',
  'are',
  'am',
  'be',
  'what',
  'how',
  'when',
  'where',
  'why',
  'who',
  'i',
  'you',
  'we',
  'they',
  'it',
  'this',
  'that',
  'my',
  'your',
  'our',
  'their',
  'ما',
  'ماذا',
  'كيف',
  'هل',
  'متى',
  'اين',
  'أين',
  'عن',
  'في',
  'على',
  'مع',
  'انا',
  'أنا',
  'اريد',
  'أريد',
  'هذا',
  'هذه',
])

const FAQ: FallbackFaqItem[] = [
  {
    q: 'What are the pillars of Hajj?',
    must: ['hajj', 'الحج'],
    keywords: [
      'pillars of hajj',
      'hajj pillars',
      'اركان الحج',
      'أركان الحج',
      'كيف اقوم بالحج',
      'كيف أحج',
      'خطوات الحج',
    ],
    answerEn:
      'The pillars of Hajj are: Ihram, standing at Arafah, Tawaf Al-Ifadah, and Sa’i between Safa and Marwah.',
    answerAr:
      'أركان الحج هي: الإحرام، الوقوف بعرفة، طواف الإفاضة، والسعي بين الصفا والمروة.',
  },
  {
    q: 'How do I perform Umrah?',
    must: ['umrah', 'العمرة', 'عمره', 'عمرة'],
    keywords: [
      'perform umrah',
      'umrah steps',
      'how do i perform umrah',
      'كيف اعتمر',
      'كيف أعتمر',
      'خطوات العمرة',
      'طريقة العمرة',
    ],
    answerEn:
      'The main steps of Umrah are: enter Ihram from the Miqat, perform Tawaf around the Kaaba, perform Sa’i between Safa and Marwah, then shave or trim the hair.',
    answerAr:
      'خطوات العمرة الأساسية هي: الإحرام من الميقات، ثم الطواف حول الكعبة، ثم السعي بين الصفا والمروة، ثم الحلق أو التقصير.',
  },
  {
    q: 'What is Ihram?',
    must: ['ihram', 'الإحرام', 'الاحرام'],
    keywords: [
      'what is ihram',
      'ihram',
      'prohibitions of ihram',
      'ما هو الاحرام',
      'ما هو الإحرام',
      'محظورات الاحرام',
      'محظورات الإحرام',
    ],
    answerEn:
      'Ihram is the state of worship entered with intention for Hajj or Umrah. Common prohibitions include perfume, cutting hair or nails, and marital relations.',
    answerAr:
      'الإحرام هو نية الدخول في النسك للحج أو العمرة. ومن أشهر محظوراته: التطيب بعد الإحرام، وقص الشعر أو الأظافر، والعلاقة الزوجية.',
  },
  {
    q: 'What should I do on the Day of Arafah?',
    must: ['arafah', 'عرفة', 'عرفه'],
    keywords: [
      'day of arafah',
      'arafah',
      'what should i do on the day of arafah',
      'يوم عرفة',
      'يوم عرفه',
      'ماذا افعل في عرفة',
      'ماذا أفعل في عرفة',
    ],
    answerEn:
      'On the Day of Arafah, pilgrims remain in Arafah from after noon until sunset, focusing on du’a, remembrance, and worship before moving to Muzdalifah.',
    answerAr:
      'في يوم عرفة يبقى الحاج في عرفة من بعد الزوال حتى غروب الشمس، ويكثر من الدعاء والذكر والعبادة، ثم ينطلق بعد الغروب إلى مزدلفة.',
  },
  {
    q: 'How do I throw the Jamarat?',
    must: ['jamarat', 'الجمرات'],
    keywords: [
      'jamarat',
      'stoning',
      'jamrah',
      'كيف ارمي الجمرات',
      'كيف أرمي الجمرات',
      'رمي الجمرات',
    ],
    answerEn:
      'On the 10th of Dhul-Hijjah, pilgrims throw 7 pebbles at Jamrat Al-Aqabah. During the days of Tashreeq, they throw 7 pebbles at each of the three Jamarat.',
    answerAr:
      'في اليوم العاشر من ذي الحجة يرمي الحاج جمرة العقبة بسبع حصيات، وفي أيام التشريق يرمي الجمرات الثلاث، كل جمرة بسبع حصيات.',
  },
  {
    q: 'How do I book a package?',
    must: ['book', 'reservation', 'حجز'],
    keywords: [
      'book trip',
      'book package',
      'reservation',
      'reserve package',
      'كيف احجز',
      'كيف أحجز',
      'حجز باقة',
      'حجز رحلة',
    ],
    answerEn:
      'To create a reservation, open the Packages section, choose the package that fits you, and complete the reservation flow from the package details.',
    answerAr:
      'لإنشاء حجز، افتح قسم الباقات، ثم اختر الباقة المناسبة لك، وبعدها أكمل خطوات الحجز من تفاصيل الباقة.',
  },
  {
    q: 'How do I pay with PayPal?',
    must: ['paypal', 'payment', 'الدفع', 'بايبال'],
    keywords: [
      'paypal',
      'pay reservation',
      'payment',
      'how do i pay with paypal',
      'كيف ادفع',
      'كيف أدفع',
      'الدفع بالبايبال',
      'الدفع عبر بايبال',
    ],
    answerEn:
      'To pay, go to My Profile, open My Reservations, choose your reservation, and start PayPal checkout from the payment action there.',
    answerAr:
      'للدفع، انتقل إلى الملف الشخصي، ثم افتح حجوزاتي، واختر الحجز المطلوب، وبعدها ابدأ الدفع عبر PayPal من زر الدفع داخل الحجز.',
  },
  {
    q: 'How do I cancel a reservation?',
    must: ['cancel', 'reservation', 'الغاء', 'إلغاء'],
    keywords: [
      'cancel reservation',
      'cancel booking',
      'كيف الغي الحجز',
      'كيف ألغي الحجز',
      'إلغاء الحجز',
      'الغاء الحجز',
    ],
    negative: ['hajj', 'umrah', 'ihram', 'arafah', 'jamarat'],
    answerEn:
      'To cancel a reservation, open My Profile, go to My Reservations, select the reservation, and use the available cancel action if it is still allowed.',
    answerAr:
      'لإلغاء الحجز، افتح الملف الشخصي ثم حجوزاتي، واختر الحجز المطلوب، وبعدها استخدم خيار الإلغاء إذا كان ما يزال متاحًا.',
  },
  {
    q: 'Can I review a package or hotel?',
    must: ['review', 'rating', 'تقييم'],
    keywords: [
      'review',
      'rating',
      'can i review a hotel',
      'can i review a package',
      'هل استطيع التقييم',
      'هل أستطيع التقييم',
      'تقييم الفندق',
      'تقييم الباقة',
    ],
    answerEn:
      'Package reviews are display-only. Hotel reviews can be submitted only after completing a reservation that includes that hotel.',
    answerAr:
      'تقييمات الباقات للعرض فقط. أما تقييم الفندق فيمكن إضافته فقط بعد إتمام حجز يشمل هذا الفندق.',
  },
]

export const quickQuestions = [
  'What are the pillars of Hajj?',
  'How do I perform Umrah?',
  'How do I pay with PayPal?',
  'كيف أحجز باقة؟',
  'هل أستطيع تقييم فندق؟',
]

export const welcomeMessage =
  "Hi! I'm your Hajj & Umrah assistant. Ask about rituals, packages, hotels, reservations, or payments."

function normalize(text: string) {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(text: string) {
  const normalized = normalize(text)
  if (!normalized) return []

  return normalized
    .split(' ')
    .map((word) => word.trim())
    .filter((word) => word.length >= 2 && !STOPWORDS.has(word))
}

function tokenOverlapScore(userTokens: string[], itemTokens: string[]) {
  const userSet = new Set(userTokens)
  const itemSet = new Set(itemTokens)

  let intersection = 0
  for (const token of userSet) {
    if (itemSet.has(token)) {
      intersection++
    }
  }

  const union = userSet.size + itemSet.size - intersection

  return union === 0 ? 0 : intersection / union
}

function containsArabic(text: string) {
  return /[\u0600-\u06FF]/.test(text)
}

function bestMatch(userText: string) {
  const userTokens = tokenize(userText)
  const raw = normalize(userText)

  if (!raw) return null

  let best: { score: number; item: FallbackFaqItem | null } = {
    score: 0,
    item: null,
  }

  for (const item of FAQ) {
    const questionTokens = tokenize(item.q)
    const keywordTokens = item.keywords.flatMap(tokenize)
    let score = 0

    if (item.must?.length) {
      const hasRequiredMatch = item.must.some((entry) =>
        raw.includes(normalize(entry)),
      )
      score += hasRequiredMatch ? 2.5 : -2
    }

    for (const keyword of item.keywords) {
      const normalizedKeyword = normalize(keyword)
      if (normalizedKeyword && raw.includes(normalizedKeyword)) {
        score += 2.2
      }
    }

    const overlap = Math.max(
      tokenOverlapScore(userTokens, questionTokens),
      tokenOverlapScore(userTokens, keywordTokens),
    )
    score += overlap * 3

    if (item.negative?.length) {
      for (const negativeWord of item.negative) {
        const normalizedNegativeWord = normalize(negativeWord)
        if (normalizedNegativeWord && raw.includes(normalizedNegativeWord)) {
          score -= 2.5
        }
      }
    }

    if (score > best.score) {
      best = { score, item }
    }
  }

  return best.score >= 2.4 ? best.item : null
}

export function buildFallbackReply(userText: string): string {
  const normalizedText = normalize(userText)
  const isArabic = containsArabic(userText)

  const greetings = [
    'hi',
    'hello',
    'hey',
    'good morning',
    'good evening',
    'مرحبا',
    'اهلا',
    'أهلا',
    'السلام عليكم',
  ]

  const thanks = ['thanks', 'thank you', 'thx', 'شكرا', 'شكراً', 'مشكور']

  if (greetings.some((value) => normalizedText.includes(normalize(value)))) {
    return isArabic
      ? 'أهلًا بك. اسألني عن الحج أو العمرة أو الباقات أو الفنادق أو طريقة استخدام الموقع.'
      : 'Welcome! Ask me anything about Hajj, Umrah, packages, hotels, or how to use the website.'
  }

  if (thanks.some((value) => normalizedText.includes(normalize(value)))) {
    return isArabic
      ? 'على الرحب والسعة. إذا احتجت أي شيء آخر فأنا هنا.'
      : "You're welcome. If you need anything else, I'm here."
  }

  const matched = bestMatch(userText)
  if (matched) {
    return isArabic ? matched.answerAr : matched.answerEn
  }

  return isArabic
    ? 'لم أفهم السؤال بالكامل. جرّب أن تسأل عن خطوات الحج، العمرة، الباقات، الحجوزات، الدفع عبر PayPal، أو تقييمات الفنادق.'
    : "I couldn't fully understand your question. Try asking about Hajj steps, Umrah, packages, reservations, PayPal payment, or hotel reviews."
}
