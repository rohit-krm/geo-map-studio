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
  "ladakh": "लद्दाख",
  "chandigarh": "चंडीगढ़",
  "puducherry": "पुदुचेरी",
  "andaman & nicobar island": "अंडमान और निकोबार",
  "andaman and nicobar islands": "अंडमान और निकोबार",
  "dadra & nagar haveli": "दादरा और नगर हवेली",
  "daman & diu": "दमन और दीव",
  "lakshadweep": "लक्षद्वीप"
};

const HINDI_DISTRICTS = {
  // ================= JAUNPUR TEHSILS & VIDHAN SABHA CONSTITUENCIES =================
  "jaunpur": "जौनपुर",
  "jaunpur sadar": "जौनपुर सदर",
  "sadar": "सदर",
  "machhlishahr": "मछलीशहर",
  "machhali shahr": "मछलीशहर",
  "machhalishahr": "मछलीशहर",
  "shahganj": "शाहगंज",
  "mariyahu": "मड़ियाहूं",
  "mariahu": "मड़ियाहूं",
  "badlapur": "बदलापुर",
  "kerakat": "केराकत",
  "malhani": "मल्हनी",
  "mungra badshahpur": "मुंगरा बादशाहपुर",
  "zafrabad": "जफराबाद",
  "jafarabad": "जफराबाद",

  // ================= UTTAR PRADESH DISTRICTS =================
  "agra": "आगरा",
  "aligarh": "अलीगढ़",
  "allahabad": "प्रयागराज",
  "prayagraj": "प्रयागराज",
  "ambedkar nagar": "अंबेडकर नगर",
  "ambedkarnagar": "अंबेडकर नगर",
  "amethi": "अमेठी",
  "amroha": "अमरोहा",
  "jyotiba phule nagar": "अमरोहा",
  "auraiya": "औरैया",
  "azamgarh": "आजमगढ़",
  "baghpat": "बागपत",
  "bagpat": "बागपत",
  "bahraich": "बहराइच",
  "ballia": "बलिया",
  "balrampur": "बलरामपुर",
  "banda": "बांदा",
  "bara banki": "बाराबंकी",
  "barabanki": "बाराबंकी",
  "bareilly": "बरेली",
  "basti": "बस्ती",
  "bhadohi": "भदोही",
  "sant ravidas nagar": "भदोही",
  "sant ravidas nagar (bhadohi)": "भदोही",
  "sant ravidas nagar bhadohi": "भदोही",
  "bijnor": "बिजनौर",
  "budaun": "बदायूं",
  "badaun": "बदायूं",
  "bulandshahr": "बुलंदशहर",
  "bulandshahar": "बुलंदशहर",
  "chandauli": "चंदौली",
  "chitrakoot": "चित्रकूट",
  "deoria": "देवरिया",
  "etah": "एटा",
  "etawah": "इटावा",
  "faizabad": "अयोध्या",
  "ayodhya": "अयोध्या",
  "farrukhabad": "फर्रुखाबाद",
  "fatehpur": "फतेहपुर",
  "firozabad": "फिरोजाबाद",
  "gautam buddha nagar": "गौतम बुद्ध नगर",
  "gautam budh nagar": "गौतम बुद्ध नगर",
  "ghaziabad": "गाजियाबाद",
  "ghazipur": "गाजीपुर",
  "gonda": "गोंडा",
  "gorakhpur": "गोरखपुर",
  "hamirpur": "हमीरपुर",
  "hapur": "हापुड़",
  "hardoi": "हरदोई",
  "hathras": "हाथरस",
  "mahamaya nagar": "हाथरस",
  "jalaun": "जालौन",
  "jhansi": "झांसी",
  "kannauj": "कन्नौज",
  "kanpur dehat": "कानपुर देहात",
  "ramabai nagar": "कानपुर देहात",
  "kanpur nagar": "कानपुर नगर",
  "kanshiram nagar": "कासगंज",
  "kansiram nagar": "कासगंज",
  "kasganj": "कासगंज",
  "kaushambi": "कौशांबी",
  "kheri": "लखीमपुर खीरी",
  "lakhimpur kheri": "लखीमपुर खीरी",
  "kushinagar": "कुशीनगर",
  "kushi nagar": "कुशीनगर",
  "lalitpur": "ललितपुर",
  "lucknow": "लखनऊ",
  "maharajganj": "महाराजगंज",
  "mahrajganj": "महाराजगंज",
  "mahoba": "महोबा",
  "mainpuri": "मैनपुरी",
  "mathura": "मथुरा",
  "mau": "मऊ",
  "meerut": "मेरठ",
  "mirzapur": "मिर्जापुर",
  "moradabad": "मुरादाबाद",
  "muzaffarnagar": "मुजफ्फरनगर",
  "pilibhit": "पीलीभीत",
  "pratapgarh": "प्रतापगढ़",
  "rae bareli": "रायबरेली",
  "raebareli": "रायबरेली",
  "rampur": "रामपुर",
  "saharanpur": "सहारनपुर",
  "sambhal": "संभल",
  "sant kabir nagar": "संत कबीर नगर",
  "shahjahanpur": "शाहजहांपुर",
  "shamli": "शामली",
  "shrawasti": "श्रावस्ती",
  "shravasti": "श्रावस्ती",
  "siddharthnagar": "सिद्धार्थनगर",
  "siddharth nagar": "सिद्धार्थनगर",
  "sitapur": "सीतापुर",
  "sonbhadra": "सोनभद्र",
  "sultanpur": "सुल्तानपुर",
  "unnao": "उन्नाव",
  "varanasi": "वाराणसी",

  // ================= MADHYA PRADESH =================
  "agar malwa": "आगर मालवा",
  "alirajpur": "अलीराजपुर",
  "anuppur": "अनूपपुर",
  "ashoknagar": "अशोकनगर",
  "ashok nagar": "अशोकनगर",
  "balaghat": "बालाघाट",
  "barwani": "बड़वानी",
  "betul": "बैतूल",
  "bhind": "भिंड",
  "bhopal": "भोपाल",
  "burhanpur": "बुरहानपुर",
  "chhatarpur": "छतरपुर",
  "chhindwara": "छिंदवाड़ा",
  "damoh": "दमोह",
  "datia": "दतिया",
  "dewas": "देवास",
  "dhar": "धार",
  "dindori": "डिंडोरी",
  "east nimar": "खंडवा",
  "khandwa": "खंडवा",
  "guna": "गुना",
  "gwalior": "ग्वालियर",
  "harda": "हरदा",
  "hoshangabad": "नर्मदापुरम",
  "narmadapuram": "नर्मदापुरम",
  "indore": "इंदौर",
  "jabalpur": "जबलपुर",
  "jhabua": "झाबुआ",
  "katni": "कटनी",
  "west nimar": "खरगोन",
  "khargone": "खरगोन",
  "mandla": "मंडला",
  "mandsaur": "मंदसौर",
  "morena": "मुरैना",
  "narsimhapur": "नरसिंहपुर",
  "narsinghpur": "नरसिंहपुर",
  "neemuch": "नीमच",
  "niwari": "निवाड़ी",
  "panna": "पन्ना",
  "raisen": "रायसेन",
  "rajgarh": "राजगढ़",
  "ratlam": "रतलाम",
  "rewa": "रीवा",
  "sagar": "सागर",
  "satna": "सतना",
  "sehore": "सीहोर",
  "seoni": "सिवनी",
  "shahdol": "शहडोल",
  "shajapur": "शाजापुर",
  "sheopur": "श्योपुर",
  "shivpuri": "शिवपुरी",
  "sidhi": "सीधी",
  "singrauli": "सिंगरौली",
  "tikamgarh": "टीकमगढ़",
  "ujjain": "उज्जैन",
  "umaria": "उमरिया",
  "vidisha": "विदिशा",

  // ================= BIHAR =================
  "araria": "अररिया",
  "arwal": "अरवल",
  "aurangabad": "औरंगाबाद",
  "banka": "बांका",
  "begusarai": "बेगूसराय",
  "bhagalpur": "भागलपुर",
  "bhojpur": "भोजपुर",
  "buxar": "बक्सर",
  "darbhanga": "दरभंगा",
  "purba champaran": "पूर्वी चंपारण",
  "east champaran": "पूर्वी चंपारण",
  "gaya": "गया",
  "gopalganj": "गोपालगंज",
  "jamui": "जमुई",
  "jehanabad": "जहानाबाद",
  "kaimur": "कैमूर",
  "kaimur (bhabua)": "कैमूर",
  "katihar": "कटिहार",
  "khagaria": "खगड़िया",
  "kishanganj": "किशनगंज",
  "lakhisarai": "लखीसराय",
  "madhepura": "मधेपुरा",
  "madhubani": "मधुबनी",
  "munger": "मुंगेर",
  "muzaffarpur": "मुजफ्फरपुर",
  "nalanda": "नालंदा",
  "nawada": "नवादा",
  "pashchim champaran": "पश्चिमी चंपारण",
  "west champaran": "पश्चिमी चंपारण",
  "patna": "पटना",
  "purnia": "पूर्णिया",
  "rohtas": "रोहतास",
  "saharsa": "सहरसा",
  "samastipur": "समस्तीपुर",
  "saran": "सारण",
  "sheikhpura": "शेखपुरा",
  "sheohar": "शिवहर",
  "sitamarhi": "सीतामढ़ी",
  "siwan": "सीवान",
  "supaul": "सुपौल",
  "vaishali": "वैशाली",

  // ================= RAJASTHAN, UTTARAKHAND, CHHATTISGARH, JHARKHAND & OTHERS =================
  "ajmer": "अजमेर", "alwar": "अलवर", "banswara": "बांसवाड़ा", "baran": "बारां",
  "barmer": "बाड़मेर", "bharatpur": "भरतपुर", "bhilwara": "भीलवाड़ा", "bikaner": "बीकानेर",
  "bundi": "बूंदी", "chittorgarh": "चित्तौड़गढ़", "churu": "चूरू", "dausa": "दौसा",
  "dholpur": "धौलपुर", "dungarpur": "डूंगरपुर", "hanumangarh": "हनुमानगढ़", "jaipur": "जयपुर",
  "jaisalmer": "जैसलमेर", "jalore": "जालोर", "jhalawar": "झालावाड़", "jhunjhunu": "झुंझुनू",
  "jodhpur": "जोधपुर", "karauli": "करौली", "kota": "कोटा", "nagaur": "नागौर",
  "pali": "पाली", "rajsamand": "राजसमंद", "sawai madhopur": "सवाई माधोपुर", "sikar": "सीकर",
  "sirohi": "सिरोही", "ganganagar": "श्रीगंगानगर", "sri ganganagar": "श्रीगंगानगर",
  "tonk": "टोंक", "udaipur": "उदयपुर",
  "almora": "अल्मोड़ा", "bageshwar": "बागेश्वर", "chamoli": "चमोली", "champawat": "चंपावत",
  "dehradun": "देहरादून", "haridwar": "हरिद्वार", "hardwar": "हरिद्वार", "nainital": "नैनीताल",
  "pauri garhwal": "पौड़ी गढ़वाल", "garhwal": "पौड़ी गढ़वाल", "pithoragarh": "पिथौरागढ़",
  "rudraprayag": "रुद्रप्रयाग", "tehri garhwal": "टिहरी गढ़वाल", "udham singh nagar": "उधम सिंह नगर",
  "uttarkashi": "उत्तरकाशी",
  "raipur": "रायपुर", "bilaspur": "बिलासपुर", "durg": "दुर्ग", "korba": "कोरबा",
  "raigarh": "रायगढ़", "rajnandgaon": "राजनांदगांव", "bastar": "बस्तर", "surguja": "सरगुजा",
  "ranchi": "रांची", "dhanbad": "धनबाद", "bokaro": "बोकारो", "deoghar": "देवघर",
  "hazaribagh": "हजारीबाग", "giridih": "गिरिडीह", "palamu": "पलामू", "dumka": "दुमका",
  "mumbai": "मुंबई", "mumbai suburban": "मुंबई उपनगर", "pune": "पुणे", "nagpur": "नागपुर",
  "nashik": "नासिक", "thane": "ठाणे", "ahmedabad": "अहमदाबाद", "surat": "सूरत",
  "vadodara": "वडोदरा", "rajkot": "राजकोट", "gurugram": "गुरुग्राम", "gurgaon": "गुरुग्राम",
  "faridabad": "फरीदाबाद", "amritsar": "अमृतसर", "ludhiana": "लुधियाना", "new delhi": "नई दिल्ली"
};

function transliterateToHindi(englishText) {
  if (!englishText) return "";

  const cleanFull = englishText.trim().toLowerCase().replace(/\s+/g, " ");
  if (HINDI_DISTRICTS[cleanFull]) return HINDI_DISTRICTS[cleanFull];

  const noParens = cleanFull.replace(/\([^)]*\)/g, "").trim().replace(/\s+/g, " ");
  if (HINDI_DISTRICTS[noParens]) return HINDI_DISTRICTS[noParens];

  const insideParensMatch = cleanFull.match(/\(([^)]+)\)/);
  if (insideParensMatch) {
    const inside = insideParensMatch[1].trim();
    if (HINDI_DISTRICTS[inside]) return HINDI_DISTRICTS[inside];
  }

  const words = noParens.split(" ");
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
      let matchedV = null;
      for (let len of [2, 1]) {
        const vsub = w.slice(i, i + len);
        if (matras[vsub] !== undefined) { matchedV = vsub; break; }
      }
      if (matchedV) {
        res += matras[matchedV];
        i += matchedV.length;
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
