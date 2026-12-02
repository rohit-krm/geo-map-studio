const HINDI_STATES = {
  "andhra pradesh": "आंध्र प्रदेश",
  "arunachal pradesh": "अरुणाचल प्रदेश",
  "assam": "असम",
  "bihar": "बिहार",
  "chhattisgarh": "छत्तीसगढ़",
  "goa": "गोवा",
  "gujarat": "गुजरात",
  "haryana": "हरियाणा",
  "himachal pradesh": "हिमाचल प्रदेश",
  "jharkhand": "झारखंड",
  "karnataka": "कर्नाटक",
  "kerala": "केरल",
  "madhya pradesh": "मध्य प्रदेश",
  "maharashtra": "महाराष्ट्र",
  "manipur": "मणिपुर",
  "meghalaya": "मेघालय",
  "mizoram": "मिजोरम",
  "nagaland": "नागालैंड",
  "odisha": "ओडिशा",
  "orissa": "ओडिशा",
  "punjab": "पंजाब",
  "rajasthan": "राजस्थान",
  "sikkim": "सिक्किम",
  "tamil nadu": "तमिलनाडु",
  "telangana": "तेलंगाना",
  "tripura": "त्रिपुरा",
  "uttar pradesh": "उत्तर प्रदेश",
  "uttarakhand": "उत्तराखंड",
  "uttaranchal": "उत्तराखंड",
  "west bengal": "पश्चिम बंगाल",
  "delhi": "दिल्ली",
  "nct of delhi": "दिल्ली",
  "jammu & kashmir": "जम्मू और कश्मीर",
  "jammu and kashmir": "जम्मू और कश्मीर",
  "ladakh": "लद्दाख"
};

const HINDI_DISTRICTS = {
  // Madhya Pradesh (All Census 2011 + Modern Names)
  "alirajpur": "अलीराजपुर", "anuppur": "अनूपपुर", "ashoknagar": "अशोकनगर",
  "balaghat": "बालाघाट", "barwani": "बड़वानी", "betul": "बैतूल",
  "bhind": "भिंड", "bhopal": "भोपाल", "burhanpur": "बुरहानपुर",
  "chhatarpur": "छतरपुर", "chhindwara": "छिंदवाड़ा", "damoh": "दमोह",
  "datia": "दतिया", "dewas": "देवास", "dhar": "धार",
  "dindori": "डिंडोरी", "east nimar": "खंडवा", "khandwa": "खंडवा",
  "guna": "गुना", "gwalior": "ग्वालियर", "harda": "हरदा",
  "hoshangabad": "नर्मदापुरम", "narmadapuram": "नर्मदापुरम", "indore": "इंदौर",
  "jabalpur": "जबलपुर", "jhabua": "झाबुआ", "katni": "कटनी",
  "west nimar": "खरगोन", "khargone": "खरगोन", "mandla": "मंडला",
  "mandsaur": "मंदसौर", "morena": "मुरैना", "narsimhapur": "नरसिंहपुर",
  "narsinghpur": "नरसिंहपुर", "neemuch": "नीमच", "panna": "पन्ना",
  "raisen": "रायसेन", "rajgarh": "राजगढ़", "ratlam": "रतलाम",
  "rewa": "रीवा", "sagar": "सागर", "satna": "सतना",
  "sehore": "सीहोर", "seoni": "सिवनी", "shahdol": "शहडोल",
  "shajapur": "शाजापुर", "sheopur": "श्योपुर", "shivpuri": "शिवपुरी",
  "sidhi": "सीधी", "singrauli": "सिंगरौली", "tikamgarh": "टीकमगढ़",
  "ujjain": "उज्जैन", "umaria": "उमरिया", "vidisha": "विदिशा",
  "agar malwa": "आगर मालवा", "niwari": "निवाड़ी",

  // Uttar Pradesh (All Major & Census 2011 Districts)
  "agra": "आगरा", "aligarh": "अलीगढ़", "allahabad": "प्रयागराज", "prayagraj": "प्रयागराज",
  "ambedkar nagar": "अंबेडकर नगर", "amethi": "अमेठी", "amroha": "अमरोहा",
  "auraiya": "औरैया", "azamgarh": "आजमगढ़", "baghpat": "बागपत",
  "bahraich": "बहराइच", "ballia": "बलिया", "balrampur": "बलरामपुर",
  "banda": "बांदा", "barabanki": "बाराबंकी", "bareilly": "बरेली",
  "basti": "बस्ती", "bhadohi": "भदोही", "sant ravidas nagar": "भदोही",
  "bijnor": "बिजनौर", "budaun": "बदायूं", "bulandshahr": "बुलंदशहर",
  "chandauli": "चंदौली", "chitrakoot": "चित्रकूट", "deoria": "देवरिया",
  "etah": "एटा", "etawah": "इटावा", "faizabad": "अयोध्या", "ayodhya": "अयोध्या",
  "farrukhabad": "फर्रुखाबाद", "fatehpur": "फतेहपुर", "firozabad": "फिरोजाबाद",
  "gautam buddha nagar": "गौतम बुद्ध नगर", "ghaziabad": "गाजियाबाद", "ghazipur": "गाजीपुर",
  "gonda": "गोंडा", "gorakhpur": "गोरखपुर", "hamirpur": "हमीरपुर",
  "hapur": "हापुड़", "hardoi": "हरदोई", "hathras": "हाथरस",
  "mahamaya nagar": "हाथरस", "jalaun": "जालौन", "jaunpur": "जौनपुर",
  "jhansi": "झांसी", "jyotiba phule nagar": "अमरोहा", "kannauj": "कन्नौज",
  "kanpur dehat": "कानपुर देहात", "kanpur nagar": "कानपुर नगर", "kanshiram nagar": "कासगंज",
  "kasganj": "कासगंज", "kaushambi": "कौशांबी", "kheri": "लखीमपुर खीरी",
  "lakhimpur kheri": "लखीमपुर खीरी", "kushinagar": "कुशीनगर", "lalitpur": "ललितपुर",
  "lucknow": "लखनऊ", "maharajganj": "महाराजगंज", "mahoba": "महोबा",
  "mainpuri": "मैनपुरी", "mathura": "मथुरा", "mau": "मऊ",
  "meerut": "मेरठ", "mirzapur": "मिर्जापुर", "moradabad": "मुरादाबाद",
  "muzaffarnagar": "मुजफ्फरनगर", "pilibhit": "पीलीभीत", "pratapgarh": "प्रतापगढ़",
  "rae bareli": "रायबरेली", "raebareli": "रायबरेली", "rampur": "रामपुर",
  "saharanpur": "सहारनपुर", "sambhal": "संभल", "sant kabir nagar": "संत कबीर नगर",
  "shahjahanpur": "शाहजहांपुर", "shamli": "शामली", "shrawasti": "श्रावस्ती",
  "shravasti": "श्रावस्ती", "siddharthnagar": "सिद्धार्थनगर", "sitapur": "सीतापुर",
  "sonbhadra": "सोनभद्र", "sultanpur": "सुल्तानपुर", "unnao": "उन्नाव",
  "varanasi": "वाराणसी",

  // Bihar & Rajasthan & Maharashtra Popular Districts
  "patna": "पटना", "gaya": "गया", "bhagalpur": "भागलपुर", "muzaffarpur": "मुजफ्फरपुर",
  "purnia": "पूर्णिया", "darbhanga": "दरभंगा", "bihar sharif": "नालंदा", "nalanda": "नालंदा",
  "rohtas": "रोहतास", "saran": "सारण", "siwan": "सीवान", "gopalganj": "गोपालगंज",
  "vaishali": "वैशाली", "samastipur": "समस्तीपुर", "begusarai": "बेगूसराय", "munger": "मुंगेर",
  "bhojpur": "भोजपुर", "buxar": "बक्सर", "kaimur": "कैमूर", "aurangabad": "औरंगाबाद",
  "nawada": "नवादा", "jamui": "जमुई", "banka": "बांका", "khagaria": "खगड़िया",
  "madhepura": "मधेपुरा", "saharsa": "सहरसा", "supaul": "सुपौल", "araria": "अररिया",
  "kishanganj": "किशनगंज", "katihar": "कटिहार", "madhubani": "मधुबनी", "sitamarhi": "सीतामढ़ी",
  "sheohar": "शिवहर", "purba champaran": "पूर्वी चंपारण", "pashchim champaran": "पश्चिमी चंपारण",
  "jehanabad": "जहानाबाद", "arwal": "अरवल", "lakhisarai": "लखीसराय", "sheikhpura": "शेखपुरा",
  "jaipur": "जयपुर", "jodhpur": "जोधपुर", "udaipur": "उदयपुर", "kota": "कोटा",
  "ajmer": "अजमेर", "bikaner": "बीकानेर", "alwar": "अलवर", "bharatpur": "भरतपुर",
  "sikar": "सीकर", "pali": "पाली", "barmer": "बाड़मेर", "jaisalmer": "जैसलमेर",
  "mumbai": "मुंबई", "pune": "पुणे", "nagpur": "नागपुर", "nashik": "नासिक", "thane": "ठाणे"
};

// Phonetic fallback transliterator for any remaining Indian place names
function transliterateToHindi(englishText) {
  if (!englishText) return "";
  const clean = englishText.trim().toLowerCase().replace(/\s+/g, " ");
  if (HINDI_DISTRICTS[clean]) return HINDI_DISTRICTS[clean];

  // Fallback syllabic Hindi transliterator so nothing stays in English
  const words = clean.split(" ");
  return words.map(word => {
    if (HINDI_DISTRICTS[word]) return HINDI_DISTRICTS[word];
    return phoneticWordToHindi(word);
  }).join(" ");
}

function phoneticWordToHindi(w) {
  const consonants = {
    'ksh': 'क्ष', 'gya': 'ज्ञ', 'shr': 'श्र', 'chh': 'छ',
    'kh': 'ख', 'gh': 'घ', 'ch': 'च', 'jh': 'झ',
    'th': 'थ', 'dh': 'ध', 'ph': 'फ', 'bh': 'भ', 'sh': 'श',
    'k': 'क', 'g': 'ग', 'c': 'क', 'j': 'ज', 't': 'ट', 'd': 'ड',
    'n': 'न', 'p': 'प', 'f': 'फ', 'b': 'ब', 'm': 'म',
    'y': 'य', 'r': 'र', 'l': 'ल', 'v': 'व', 'w': 'व', 's': 'स', 'h': 'ह'
  };
  const matras = {
    'aa': 'ा', 'a': '', 'ee': 'ी', 'i': 'ि', 'oo': 'ू', 'u': 'ु',
    'ai': 'ै', 'e': 'े', 'au': 'ौ', 'o': 'ो'
  };
  const indepVowels = {
    'aa': 'आ', 'a': 'अ', 'ee': 'ई', 'i': 'इ', 'oo': 'ऊ', 'u': 'उ',
    'ai': 'ऐ', 'e': 'ए', 'au': 'औ', 'o': 'ओ'
  };

  let res = "";
  let i = 0;
  while (i < w.length) {
    let matchedC = null;
    for (let len of [3, 2, 1]) {
      const sub = w.slice(i, i + len);
      if (consonants[sub]) { matchedC = sub; break; }
    }
    if (matchedC) {
      res += consonants[matchedC];
      i += matchedC.length;
      // Check following vowel
      let matchedV = null;
      for (let len of [2, 1]) {
        const vsub = w.slice(i, i + len);
        if (matras[vsub] !== undefined) { matchedV = vsub; break; }
      }
      if (matchedV) {
        res += matras[matchedV];
        i += matchedV.length;
      } else if (i < w.length && !/[aeiou]/.test(w[i])) {
        // Halant only if needed, keep clean readable Hindi
      }
    } else {
      let matchedIV = null;
      for (let len of [2, 1]) {
        const vsub = w.slice(i, i + len);
        if (indepVowels[vsub]) { matchedIV = vsub; break; }
      }
      if (matchedIV) {
        res += indepVowels[matchedIV];
        i += matchedIV.length;
      } else {
        i++;
      }
    }
  }
  return res || w;
}

function getHindiStateName(st) {
  const low = (st || "").trim().toLowerCase();
  return HINDI_STATES[low] || transliterateToHindi(st);
}
