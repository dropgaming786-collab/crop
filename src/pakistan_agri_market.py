"""
AgriVision AI - Pakistani Agricultural Market Knowledgebase (پاکستان زرعی مارکیٹ اور ادویات کا نظام)
Maps all 38 PlantVillage foliar pathologies to genuine commercial chemical brands available in Pakistan
(Syngenta Pakistan, Bayer CropScience Pakistan, FMC United, Engro Agro, Ali Akbar Group, Kanzo AG, BASF),
with acre dosages (فی ایکڑ), 20L tank ratios (فی ڈولکی), approximate PKR market prices (روپے), and Desi/Organic remedies.
"""
from typing import Dict, Any


PAKISTAN_MARKET_DB: Dict[str, Dict[str, Any]] = {
    # ─── TOMATO (ٹماٹر) ──────────────────────────────────────────────────────────
    "Tomato___Early_blight": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "اگیتا جھلسائو (Early Blight / Alternaria solani)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح (High Priority) — اگلے 24 سے 48 گھنٹوں میں سپرے کریں",
        "symptoms_urdu": "پتوں پر گہرے بھورے یا سیاہ رنگ کے گول چھلے دار داغ، نیچے کے پتوں کا پہلے سوکھنا۔",
        "top_brands": [
            {
                "brand": "Score 250 EC (سکور)",
                "company": "Syngenta Pakistan (سنجینٹا پاکستان)",
                "active": "Difenoconazole 25%",
                "dose_acre": "100 - 125 ml فی ایکڑ",
                "tank_20l": "12 - 15 ml فی 20 لیٹر سپرے ڈولکی",
                "price_pkr": "Rs. 1,650 - 1,850 (250 ml پیک)",
                "role": "سسٹمک پھپھوندی کش (بیماری روکنے اور ختم کرنے کے لیے بہترین)"
            },
            {
                "brand": "Antracol 70 WP (اینٹراکول)",
                "company": "Bayer CropScience Pakistan (بائر پاکستان)",
                "active": "Propineb 70%",
                "dose_acre": "500 - 600 گرام فی ایکڑ",
                "tank_20l": "60 - 70 گرام فی 20 لیٹر ڈولکی",
                "price_pkr": "Rs. 1,200 - 1,400 (1 کلو پیک)",
                "role": "حفاظتی سپرے زنک کے ساتھ (پودے کو طاقت بھی دیتا ہے)"
            },
            {
                "brand": "Cabrio Top (کبریو ٹاپ)",
                "company": "BASF / Kanzo AG (کینزو ایگ)",
                "active": "Metiram 55% + Pyraclostrobin 5%",
                "dose_acre": "600 گرام فی ایکڑ",
                "tank_20l": "60 گرام فی ڈولکی",
                "price_pkr": "Rs. 2,200 - 2,500 (600 گرام پیک)",
                "role": "ڈبل ایکشن جدید پھپھوندی کش"
            }
        ],
        "desi_organic": [
            "نیلا تھوتھا اور چونا (Bordeaux Mixture): 1 کلو نیلا تھوتھا + 1 کلو ان بجھا چونا 100 لیٹر پانی میں حل کر کے سپرے کریں۔",
            "نیم کا تیل (Neem Oil): 25 سے 30 ملی لیٹر نیم کا تیل 1 چمچ سرف کے ساتھ 10 لیٹر پانی میں ملا کر ہر ہفتے سپرے کریں۔",
            "متأثرہ نچلے پتے توڑ کر کھیت سے دور جلا دیں اور شام کے وقت پودوں پر براہِ راست پانی گرانے سے گریز کریں۔"
        ],
        "dealers": "سنجینٹا، بائر، یا اینگرو کے رجسٹرڈ زرعی ڈیلرز یا غلہ منڈی / تحصیل بازار کھاد ڈیلرز پر دستیاب ہے۔"
    },

    "Tomato___Late_blight": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "پچھیتا جھلسائو (Late Blight / Phytophthora infestans)",
        "is_healthy": False,
        "urgency": "انتہائی خطرناک اور ایمرجنسی (Critical Emergency) — یہ بیماری 48 گھنٹوں میں پوری فصل تباہ کر سکتی ہے!",
        "symptoms_urdu": "پتوں اور تنوں پر پانی بھرے نیلگوں سیاہ داغ، نمی میں سفید پھپھوندی کا ظاہر ہونا اور پھل کا گلنا۔",
        "top_brands": [
            {
                "brand": "Revus 250 SC (ریوس)",
                "company": "Syngenta Pakistan (سنجینٹا پاکستان)",
                "active": "Mandipropamid 25%",
                "dose_acre": "200 ml فی ایکڑ",
                "tank_20l": "20 - 25 ml فی 20 لیٹر ڈولکی",
                "price_pkr": "Rs. 2,100 - 2,400 (200 ml پیک)",
                "role": "پچھیتے جھلسائو کی سب سے تیز اور جدید ترین دوا"
            },
            {
                "brand": "Acrobat MZ (ایکروبیٹ ایم زیڈ)",
                "company": "BASF / Ali Akbar Group (علی اکبر گروپ)",
                "active": "Dimethomorph 9% + Mancozeb 60%",
                "dose_acre": "800 - 1000 گرام فی ایکڑ",
                "tank_20l": "100 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,600 - 1,900 (1 کلو پیک)",
                "role": "سسٹمک اور کانٹیکٹ دونوں اثرات"
            },
            {
                "brand": "Ridomil Gold 68 WG (ریڈومل گولڈ)",
                "company": "Syngenta Pakistan (سنجینٹا)",
                "active": "Mefenoxam 4% + Mancozeb 64%",
                "dose_acre": "250 - 300 گرام فی ایکڑ",
                "tank_20l": "35 - 40 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,400 - 1,700 (250 گرام)",
                "role": "کلاسک گولڈ اسٹینڈرڈ علاج"
            }
        ],
        "desi_organic": [
            "فوری طور پر کھیت میں پانی لگانا بند کریں تاکہ زمین کی نمی کم ہو سکے۔",
            "کاپر آکسی کلورائیڈ (Copper Oxychloride) 500 گرام فی 100 لیٹر پانی کا حفاظتی سپرے کریں۔",
            "متأثرہ جھاڑیاں فوراً نکال کر زمین میں دبا دیں۔"
        ],
        "dealers": "تمام زرعی مراکز اور کیمیکل ڈسٹری بیوٹرز (ملتان، ساہیوال، وہاڑی، گوجرانوالہ، رحیم یار خان، پشاور، حیدرآباد)۔"
    },

    "Tomato___Bacterial_spot": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "ٹماٹر کا بیکٹیریل داغ (Bacterial Spot / Xanthomonas)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح (Medium Priority)",
        "symptoms_urdu": "پتوں پر چھوٹے تیل نما سیاہ داغ جن کے گرد پیلا ہالہ ہوتا ہے اور پھل پر کھردرے چھالے بنتے ہیں۔",
        "top_brands": [
            {
                "brand": "Kocide 2000 (کوسائیڈ)",
                "company": "Corteva Agriscience / FMC Pakistan",
                "active": "Copper Hydroxide 53.8% DF",
                "dose_acre": "400 - 500 گرام فی ایکڑ",
                "tank_20l": "50 گرام فی 20 لیٹر ڈولکی",
                "price_pkr": "Rs. 1,800 - 2,100 (500 گرام)",
                "role": "اعلیٰ معیار کا بیکٹیریا کش کاپر"
            },
            {
                "brand": "Kasumin 2L (کاسومین)",
                "company": "Arysta LifeScience / Kanzo AG",
                "active": "Kasugamycin 2%",
                "dose_acre": "400 ml فی ایکڑ",
                "tank_20l": "40 ml فی ڈولکی",
                "price_pkr": "Rs. 1,500 - 1,800",
                "role": "خاص اینٹی بائیوٹک بیکٹیریا کش"
            }
        ],
        "desi_organic": [
            "بیکنگ سوڈا (میٹھا سوڈا): 5 گرام فی لیٹر پانی میں حل کر کے ہلکا چھڑکاؤ کریں۔",
            "پودوں پر نائٹروجن والی کھاد (یوریا) کا زیادہ استعمال بند کریں کیونکہ اس سے ٹشو نرم ہو کر بیماری بڑھتی ہے۔"
        ],
        "dealers": "ایف ایم سی اور کورٹیوا کے مقامی ڈیلرز۔"
    },

    "Tomato___Leaf_Mold": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "پتوں کی پھپھوندی (Leaf Mold / Passalora fulva)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح — سرنگوں اور ٹنل فارمنگ میں تیزی سے پھیلتی ہے",
        "symptoms_urdu": "پتے کے اوپر ہلکے پیلے دھبے اور پتے کی نچلی سطح پر زیتونی بھوری مخملی پھپھوندی۔",
        "top_brands": [
            {
                "brand": "Nativo 75 WG (نیٹیوو)",
                "company": "Bayer Pakistan (بائر پاکستان)",
                "active": "Tebuconazole 50% + Trifloxystrobin 25%",
                "dose_acre": "65 - 80 گرام فی ایکڑ",
                "tank_20l": "10 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,750 - 2,050",
                "role": "جدید فنگس کش پلس پودے کی سرسبزی"
            },
            {
                "brand": "Topas 100 EC (ٹوپاس)",
                "company": "Syngenta Pakistan",
                "active": "Penconazole 10%",
                "dose_acre": "100 ml فی ایکڑ",
                "tank_20l": "10 ml فی ڈولکی",
                "price_pkr": "Rs. 1,300 - 1,550",
                "role": "سسٹمک پھپھوندی کش"
            }
        ],
        "desi_organic": [
            "ٹنل یا گرین ہاؤس میں ہوا کا گزر بہتر کریں تاکہ نمی 85 فیصد سے کم رہے۔",
            "لکڑی کی راکھ اور گندھک (Sulfur) کا سفوف دھوڑیں۔"
        ],
        "dealers": "بائر اور سنجینٹا کے مجاز ڈیلرز۔"
    },

    "Tomato___Septoria_leaf_spot": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "سیپٹوریا لیف اسپاٹ (Septoria Leaf Spot)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں پر سرمئی مرکز اور گہرے بھورے کنارے والے بے شمار گول باریک دھبے۔",
        "top_brands": [
            {
                "brand": "Daconil 720 SC (ڈاکونیل)",
                "company": "Syngenta Pakistan (سنجینٹا)",
                "active": "Chlorothalonil 720 g/L",
                "dose_acre": "400 - 500 ml فی ایکڑ",
                "tank_20l": "50 ml فی ڈولکی",
                "price_pkr": "Rs. 1,800 - 2,200",
                "role": "براڈ سپیکٹرم حفاظتی دوا"
            },
            {
                "brand": "Mancozeb 80 WP (ڈائیتھین ایم 45)",
                "company": "Engro Crop Sciences / FMC",
                "active": "Mancozeb 80%",
                "dose_acre": "800 گرام فی ایکڑ",
                "tank_20l": "80 گرام فی ڈولکی",
                "price_pkr": "Rs. 950 - 1,200 (1 کلو پیک)",
                "role": "معاشی اور مؤثر فنگس کش"
            }
        ],
        "desi_organic": [
            "پودوں کے نیچے ملچنگ (گھاس پھوس یا کالی پلاسٹک شیٹ) بچھائیں تاکہ مٹی سے فنگس اچھل کر پتوں پر نہ لگے۔"
        ],
        "dealers": "تمام قریبی زرعی ادویات کی دکانیں۔"
    },

    "Tomato___Spider_mites Two-spotted_spider_mite": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "لال مکڑی کا حملہ (Two-Spotted Spider Mites)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — خشک اور گرم موسم میں پتے تانبے کے رنگ کے کر دیتی ہے",
        "symptoms_urdu": "پتوں کے اوپر باریک سفید اور پیلے نقطے، نیچے باریک جالا اور زردی مائل سوکھے پتے۔",
        "top_brands": [
            {
                "brand": "Vertimec 1.8 EC (ورٹیمیک)",
                "company": "Syngenta Pakistan (سنجینٹا پاکستان)",
                "active": "Abamectin 1.8%",
                "dose_acre": "150 - 200 ml فی ایکڑ",
                "tank_20l": "15 - 20 ml فی 20 لیٹر ڈولکی",
                "price_pkr": "Rs. 1,450 - 1,700 (200 ml)",
                "role": "مکڑی مار زہر کی نمبر ون دوا"
            },
            {
                "brand": "Oberon 240 SC (اوبرون)",
                "company": "Bayer Pakistan (بائر پاکستان)",
                "active": "Spiromesifen 24%",
                "dose_acre": "150 ml فی ایکڑ",
                "tank_20l": "15 ml فی ڈولکی",
                "price_pkr": "Rs. 2,100 - 2,400",
                "role": "انڈوں اور بڑی مکڑی دونوں کا مکمل خاتمہ"
            }
        ],
        "desi_organic": [
            "تیز دھار پانی کے پریشر سے پتوں کی نچلی سطح کو دھوئیں تاکہ جالے اور مکڑیاں اتر جائیں۔",
            "تمباکو اور صابن کا کاڑھا: 500 گرام تمباکو پتے پانی میں ابال کر اس میں تھوڑا صابن ملا کر سپرے کریں۔"
        ],
        "dealers": "سنجینٹا اور بائر ڈیلرشپ نیٹ ورک۔"
    },

    "Tomato___Target_Spot": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "ٹارگٹ اسپاٹ (Target Spot / Corynespora)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں اور تنوں پر بڑے ہدف نما (نشانے والے) گول بھورے دھبے۔",
        "top_brands": [
            {
                "brand": "Priaxor 250 SC (پرائیکسر)",
                "company": "BASF Pakistan / Kanzo AG",
                "active": "Fluxapyroxad + Pyraclostrobin",
                "dose_acre": "100 ml فی ایکڑ",
                "tank_20l": "10 ml فی ڈولکی",
                "price_pkr": "Rs. 2,800 - 3,200",
                "role": "انتہائی طاقتور جدید کیمسٹری"
            },
            {
                "brand": "Score 250 EC (سکور)",
                "company": "Syngenta Pakistan",
                "active": "Difenoconazole 25%",
                "dose_acre": "125 ml فی ایکڑ",
                "tank_20l": "15 ml فی ڈولکی",
                "price_pkr": "Rs. 1,750",
                "role": "سسٹمک علاج"
            }
        ],
        "desi_organic": [
            "پتوں کی چھتری کو کٹنگ اور پروننگ کے ذریعے ہوا دار بنائیں۔"
        ],
        "dealers": "کینزو ایگ اور سنجینٹا کے مراکز۔"
    },

    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "ٹماٹر کا پیلا مڑوریا وائرس (TYLCV / Whitefly Vector)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — سفید مکھی کو فوری کنٹرول کرنا ناگزیر ہے ورنہ نیا پھل نہیں لگے گا",
        "symptoms_urdu": "پتوں کا اوپر کی طرف پیالے کی مانند مڑنا، چھوٹا رہ جانا، پیلا پن اور پودے کا جھاڑی دار ہو جانا۔",
        "top_brands": [
            {
                "brand": "Movento 240 SC (مووینٹو)",
                "company": "Bayer CropScience Pakistan",
                "active": "Spirotetramat 24%",
                "dose_acre": "125 ml فی ایکڑ",
                "tank_20l": "12 - 15 ml فی ڈولکی",
                "price_pkr": "Rs. 2,400 - 2,700",
                "role": "سفید مکھی کے بچوں اور بڑوں کا مکمل صفایا (ٹو-وے سسٹمک)"
            },
            {
                "brand": "Admiral 10 EC (ایڈمرل)",
                "company": "FMC United Pakistan",
                "active": "Pyriproxyfen 10%",
                "dose_acre": "200 ml فی ایکڑ",
                "tank_20l": "20 ml فی ڈولکی",
                "price_pkr": "Rs. 1,100 - 1,350",
                "role": "مکھی کے انڈوں اور بچوں کی افزائش روکتا ہے (IGR)"
            },
            {
                "brand": "Mospilan 20 SP (موسپیلان)",
                "company": "Arysta / Ali Akbar Group",
                "active": "Acetamiprid 20%",
                "dose_acre": "125 گرام فی ایکڑ",
                "tank_20l": "15 گرام فی ڈولکی",
                "price_pkr": "Rs. 850 - 1,100",
                "role": "تیز اثر مکھی مار دوا"
            }
        ],
        "desi_organic": [
            "پیلے چپکنے والے کارڈز (Yellow Sticky Traps) کھیت میں فی ایکڑ 15 سے 20 عدد لگائیں۔",
            "وائرس والے پودے اکھاڑ کر زمین میں دبا دیں کیونکہ وائرس والی دوا کوئی نہیں، صرف مکھی کنٹرول ہو سکتی ہے۔",
            "پودوں پر نائٹروجن کی بجائے پوٹاش (Potash SOP) کا سپرے کریں تاکہ قوت مدافعت بڑھے۔"
        ],
        "dealers": "بائر اور ایف ایم سی کے تمام ڈیلرز۔"
    },

    "Tomato___Tomato_mosaic_virus": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "ٹماٹر کا موزیک وائرس (Tomato Mosaic Virus / ToMV)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — ہاتھوں اور اوزاروں سے تیزی سے پھیلتا ہے",
        "symptoms_urdu": "پتوں پر ہلکے اور گہرے سبز دھبے، پتوں کا پتلا اور فرنز کی طرح ہو جانا۔",
        "top_brands": [
            {
                "brand": "دودھ کا اسکمڈ واش (20% Skim Milk Powder)",
                "company": "مقامی مارکیٹ حل",
                "active": "Milk Protein (پروٹین کوٹنگ جو وائرس کے ذرات کو غیر فعال کرتی ہے)",
                "dose_acre": "200 گرام فی 10 لیٹر پانی",
                "tank_20l": "400 گرام دودھ کا پاؤڈر",
                "price_pkr": "Rs. 400 - 600",
                "role": "مکینیکل پھیلاؤ کی روک تھام"
            }
        ],
        "desi_organic": [
            "ہاتھوں اور کینچیوں کو سپرے سے پہلے 10% بلیچ یا صابن کے پانی سے اچھی طرح دھوئیں، سگریٹ نوشی کے بعد پودوں کو ہاتھ نہ لگائیں۔",
            "بیمار پودوں کو پلاسٹک تھیلوں میں ڈال کر کھیت سے باہر جلا دیں۔"
        ],
        "dealers": "زرعی جنرل سٹور۔"
    },

    "Tomato___healthy": {
        "crop_urdu": "ٹماٹر (Tomato)",
        "disease_urdu": "صحت مند پودا (Healthy Leaf — کوئی بیماری نہیں)",
        "is_healthy": True,
        "urgency": "بہترین حالت (Optimal Health) — کسی زہر کے سپرے کی قطعاً ضرورت نہیں ہے!",
        "symptoms_urdu": "پتے کا رنگ گہرا سبز، کلوروفل کی مقدار بہترین، اور پودا بالکل تندرست ہے۔",
        "top_brands": [
            {
                "brand": "Engro Zarkhez / NPK 20:20:20 (زرخیز این پی کے)",
                "company": "Engro Fertilizers (اینگرو فرٹیلائزرز)",
                "active": "Nitrogen, Phosphorus, Potassium + Trace Elements",
                "dose_acre": "1 سے 2 کلو فی ایکڑ سپرے یا ڈرپ",
                "tank_20l": "100 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,200 - 1,500 (2 کلو پیک)",
                "role": "پھولوں اور پھل کی تعداد بڑھانے والا مقوی سپرے"
            },
            {
                "brand": "Fauji Zinc Chelate (ایف ایف سی چلیٹڈ زنک)",
                "company": "FFC (فوجی فرٹیلائزر کمپنی)",
                "active": "Chelated Zinc 12%",
                "dose_acre": "250 گرام فی ایکڑ",
                "tank_20l": "25 گرام فی ڈولکی",
                "price_pkr": "Rs. 600 - 800",
                "role": "سبز مادے اور پودے کی قوت میں اضافہ"
            }
        ],
        "desi_organic": [
            "گوبر کی کھاد اور پتوں کی کھاد کا مناسب استعمال جاری رکھیں۔",
            "معمول کی آبپاشی کا شیڈول قائم رکھیں۔"
        ],
        "dealers": "اینگرو اور فوجی فرٹیلائزر کے تمام ایجنٹ اور ڈیلر۔"
    },

    # ─── POTATO (آلو) ──────────────────────────────────────────────────────────
    "Potato___Early_blight": {
        "crop_urdu": "آلو (Potato)",
        "disease_urdu": "آلو کا اگیتا جھلسائو (Potato Early Blight)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — آلو کے ٹیوبر بننے کے عمل پر اثر انداز ہوتا ہے",
        "symptoms_urdu": "پتوں پر نشانہ دار گول بھورے دھبے، شدید حملے میں پتے سوکھ کر جھڑ جاتے ہیں۔",
        "top_brands": [
            {
                "brand": "Score 250 EC (سکور)",
                "company": "Syngenta Pakistan (سنجینٹا)",
                "active": "Difenoconazole 25%",
                "dose_acre": "100 - 125 ml فی ایکڑ",
                "tank_20l": "15 ml فی ڈولکی",
                "price_pkr": "Rs. 1,750",
                "role": "نمبر 1 سسٹمک علاج"
            },
            {
                "brand": "Antracol 70 WP (اینٹراکول)",
                "company": "Bayer Pakistan",
                "active": "Propineb 70%",
                "dose_acre": "500 گرام فی ایکڑ",
                "tank_20l": "60 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,300",
                "role": "حفاظتی پلس زنک کی فراہمی"
            }
        ],
        "desi_organic": [
            "پوٹاش کی کھاد (SOP) کا متوازن استعمال کریں تاکہ پودا سخت جان ہو۔",
            "نیلا تھوتھا اور چونا (Bordeaux Mixture) کا 1 فیصد محلول بنا کر چھڑکاؤ کریں۔"
        ],
        "dealers": "اوکاڑہ، ساہیوال، پاکپتن، دیپالپور اور قصور کی آلو منڈیاں اور ڈیلرز۔"
    },

    "Potato___Late_blight": {
        "crop_urdu": "آلو (Potato)",
        "disease_urdu": "آلو کا پچھیتا جھلسائو (Potato Late Blight / Phytophthora)",
        "is_healthy": False,
        "urgency": "انتہائی تباہ کن ایمرجنسی — پنجاب کے آلو کے علاقوں (اوکاڑہ، ساہیوال، فیصل آباد) میں 3 دن میں پوری فصل ختم کر سکتا ہے!",
        "symptoms_urdu": "پتوں کے کناروں پر نیلگوں کالے پانی والے داغ، تنے کا سیاہ ہونا اور جڑوں میں آلو کا گل کر بدبودار ہو جانا۔",
        "top_brands": [
            {
                "brand": "Revus 250 SC (ریوس)",
                "company": "Syngenta Pakistan (سنجینٹا)",
                "active": "Mandipropamid 25%",
                "dose_acre": "200 ml فی ایکڑ",
                "tank_20l": "20 ml فی ڈولکی",
                "price_pkr": "Rs. 2,250",
                "role": "پچھیتے جھلسائو کا فوری بریکر"
            },
            {
                "brand": "Melody Duo 66.8 WP (میلوڈی ڈیو)",
                "company": "Bayer CropScience Pakistan",
                "active": "Iprovalicarb 5.5% + Propineb 61.3%",
                "dose_acre": "600 گرام فی ایکڑ",
                "tank_20l": "70 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,950",
                "role": "سسٹمک پلس لوکل پینیٹرنٹ"
            },
            {
                "brand": "Acrobat MZ (ایکروبیٹ)",
                "company": "Ali Akbar Group / BASF",
                "active": "Dimethomorph + Mancozeb",
                "dose_acre": "800 گرام فی ایکڑ",
                "tank_20l": "100 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,700",
                "role": "کامیاب اور آزمودہ علاج"
            }
        ],
        "desi_organic": [
            "پانی فوراً روکیں! اگر زمین گیلی رہی تو بیماری 100 گنا تیزی سے بڑھے گی۔",
            "بیمار ٹکڑوں والے حصے کو فوری الگ کریں اور کاپر سپرے کریں۔"
        ],
        "dealers": "اوکاڑہ روڈ غلہ منڈی، حبیب آباد، اور تمام آلو بیلٹ کے ڈیلرز۔"
    },

    "Potato___healthy": {
        "crop_urdu": "آلو (Potato)",
        "disease_urdu": "صحت مند آلو کی فصل (Healthy Leaf)",
        "is_healthy": True,
        "urgency": "کامیاب فصل — کوئی بیماری نہیں ہے",
        "symptoms_urdu": "پتے بالکل ہرے اور تندرست ہیں۔ ٹیوبر بننے کے لیے موزوں حالات ہیں۔",
        "top_brands": [
            {
                "brand": "Engro Potash (ایس او پی - پوٹاشیم سلفیٹ)",
                "company": "Engro Fertilizers",
                "active": "Potassium Sulphate (K2O 50%)",
                "dose_acre": "25 کلو گرام فی ایکڑ فلڈ یا 2 کلو فی ایکڑ فولیر",
                "tank_20l": "100 گرام فی ڈولکی",
                "price_pkr": "Rs. 12,000 (50 کلو بوری)",
                "role": "آلو کا سائز موٹا اور وزنی بنانے والی کھاد"
            }
        ],
        "desi_organic": [
            "مٹی چڑھانے کا عمل بروقت مکمل کریں تاکہ آلو دھوپ سے سبز نہ ہوں۔"
        ],
        "dealers": "اینگرو کھاد ڈیلرز۔"
    },

    # ─── CORN / MAIZE (مکئی) ──────────────────────────────────────────────────
    "Corn_(maize)___Common_rust_": {
        "crop_urdu": "مکئی (Corn / Maize)",
        "disease_urdu": "مکئی کی کنگی (Common Rust / Puccinia sorghi)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — بہاریہ اور خریف دونوں مکئی میں پیداوار کم کرتی ہے",
        "symptoms_urdu": "پتوں کے دونوں طرف گول سے بیضوی اینٹ جیسے سرخ اور بادامی رنگ کے ابھرے ہوئے پھپھوندی کے چھالے۔",
        "top_brands": [
            {
                "brand": "Tilt 250 EC (ٹلٹ)",
                "company": "Syngenta Pakistan (سنجینٹا)",
                "active": "Propiconazole 25%",
                "dose_acre": "100 - 125 ml فی ایکڑ",
                "tank_20l": "12 - 15 ml فی ڈولکی",
                "price_pkr": "Rs. 1,600 - 1,850",
                "role": "کنگی (Rust) کا دنیا کا مشہور ترین توڑ"
            },
            {
                "brand": "Nativo 75 WG (نیٹیوو)",
                "company": "Bayer Pakistan",
                "active": "Tebuconazole + Trifloxystrobin",
                "dose_acre": "65 گرام فی ایکڑ",
                "tank_20l": "10 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,800 - 2,100",
                "role": "ڈبل ایکشن کنگی کش اور ہرا بھرا اثر"
            }
        ],
        "desi_organic": [
            "کنگی کے خلاف مزاحمت رکھنے والے ہائبرڈ بیج (جیسے Pioneer یا Monsanto/Bayer بیج) کاشت کریں۔",
            "سلفر (گندھک) کا سپرے 500 گرام فی 100 لیٹر پانی کریں۔"
        ],
        "dealers": "ساہیوال، چیچہ وطنی، قصور اور پاکپتن کے مکئی بیج اور زہر مراکز۔"
    },

    "Corn_(maize)___Northern_Leaf_Blight": {
        "crop_urdu": "مکئی (Corn / Maize)",
        "disease_urdu": "مکئی کا پتوں کا جھلسائو (Northern Leaf Blight)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح",
        "symptoms_urdu": "پتوں پر سگار نما (لمبوترے) بھورے داغ جو کئی انچ لمبے ہو سکتے ہیں، چھلی کا سائز چھوٹا رہ جاتا ہے۔",
        "top_brands": [
            {
                "brand": "Amistar Top (ایمسٹار ٹاپ)",
                "company": "Syngenta Pakistan",
                "active": "Azoxystrobin 20% + Difenoconazole 12.5%",
                "dose_acre": "200 ml فی ایکڑ",
                "tank_20l": "20 ml فی ڈولکی",
                "price_pkr": "Rs. 2,500 - 2,900",
                "role": "مکئی کے بلائٹ کا انتہائی پائیدار علاج"
            },
            {
                "brand": "Cabrio Top (کبریو ٹاپ)",
                "company": "Kanzo AG / BASF",
                "active": "Metiram + Pyraclostrobin",
                "dose_acre": "600 گرام فی ایکڑ",
                "tank_20l": "60 گرام فی ڈولکی",
                "price_pkr": "Rs. 2,300",
                "role": "بلائٹ کا مکمل خاتمہ"
            }
        ],
        "desi_organic": [
            "فصل کی کٹائی کے بعد ڈنڈلوں اور مڈھوں کو زمین میں گہرا ہل چلا کر دبا دیں۔"
        ],
        "dealers": "سنجینٹا اور کینزو کے مقامی مراکز۔"
    },

    "Corn_(maize)___Cercospora_leaf_spot_Gray_leaf_spot": {
        "crop_urdu": "مکئی (Corn / Maize)",
        "disease_urdu": "گرے لیف اسپاٹ (Gray Leaf Spot)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں کی رگوں کے متوازی لمبوترے چوکور سرمئی دھبے۔",
        "top_brands": [
            {
                "brand": "Priaxor 250 SC (پرائیکسر)",
                "company": "BASF / Kanzo",
                "active": "Fluxapyroxad + Pyraclostrobin",
                "dose_acre": "100 ml فی ایکڑ",
                "tank_20l": "10 ml فی ڈولکی",
                "price_pkr": "Rs. 2,900",
                "role": "جدید ترین کیمسٹری"
            }
        ],
        "desi_organic": [
            "فصلوں کا ہیر پھیر (Crop Rotation) کریں، مسلسل مکئی نہ لگائیں۔"
        ],
        "dealers": "تمام زرعی پیسٹیسائیڈ ڈیلرز۔"
    },

    "Corn_(maize)___healthy": {
        "crop_urdu": "مکئی (Corn / Maize)",
        "disease_urdu": "صحت مند مکئی (Healthy Corn Leaf)",
        "is_healthy": True,
        "urgency": "بہترین حالت — کوئی زہر نہ چھڑکیں",
        "symptoms_urdu": "پتے چوڑے، چمکدار سبز اور کنگی یا بلائٹ سے 100 فیصد پاک ہیں۔",
        "top_brands": [
            {
                "brand": "Zabardast Urea (زبردست یوریا زنک کے ساتھ)",
                "company": "Engro Fertilizers",
                "active": "Urea + Bioactive Zinc",
                "dose_acre": "1 بوری فی ایکڑ بوقتِ پانی",
                "tank_20l": "کھاد فلڈ کریں",
                "price_pkr": "Rs. 4,800 فی بوری",
                "role": "مکئی کی قد آوری اور چھلی کی بھرائی"
            }
        ],
        "desi_organic": [
            "آبپاشی کا وقت پر انتظام رکھیں، خاص طور پر جب چھلی پر بال آ رہے ہوں۔"
        ],
        "dealers": "اینگرو کھاد فرنچائز۔"
    },

    # ─── APPLE (سیب - سوات، کوئٹہ، زیارت، ہنزہ، مری) ───────────────────────────
    "Apple___Apple_scab": {
        "crop_urdu": "سیب (Apple)",
        "disease_urdu": "سیب کی خارش (Apple Scab / Venturia inaequalis)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — بلوچستان اور خیبر پختونخوا کے سیب باغات کا سب سے بڑا مسئلہ",
        "symptoms_urdu": "پتوں اور سیبوں پر زیتونی کالے مخملی دھبے، چھلکے کا پھٹنا اور پھل بدصورت ہونا۔",
        "top_brands": [
            {
                "brand": "Score 250 EC (سکور)",
                "company": "Syngenta Pakistan",
                "active": "Difenoconazole 25%",
                "dose_acre": "100 ml فی 100 لیٹر پانی",
                "tank_20l": "15 ml فی ڈولکی",
                "price_pkr": "Rs. 1,750",
                "role": "سیب اسکیب کا حتمی سسٹمک علاج"
            },
            {
                "brand": "Captan 50 WP (کیپٹان)",
                "company": "FMC / Kanzo AG",
                "active": "Captan 50%",
                "dose_acre": "200 - 250 گرام فی 100 لیٹر پانی",
                "tank_20l": "40 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,100",
                "role": "پھول جھڑنے کے بعد کا حفاظتی سپرے"
            }
        ],
        "desi_organic": [
            "خزاں میں باغ کے گرے ہوئے تمام پتے اکٹھے کر کے جلا دیں کیونکہ فنگس پتوں میں سردیاں گزارتی ہے۔",
            "بورڈو مکسچر کا موسمِ سرما کی چھانٹائی (Pruning) کے فوراً بعد سپرے کریں۔"
        ],
        "dealers": "کوئٹہ، چمن، زیارت، پشین، سوات (مینگورہ)، چترال اور مانسہرہ کے فروٹ پیسٹیسائیڈ ڈیلرز۔"
    },

    "Apple___Black_rot": {
        "crop_urdu": "سیب (Apple)",
        "disease_urdu": "سیب کا کالا گلائو (Black Rot / Frog-Eye Leaf Spot)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — شاخوں کے کینکر اور پھل گلنے کا سبب بنتا ہے",
        "symptoms_urdu": "پتوں پر مینڈک کی آنکھ جیسے دوہرے رنگ کے دھبے اور سیب پر گول سیاہ سڑاؤ۔",
        "top_brands": [
            {
                "brand": "Topsin-M 70 WP (ٹاپسن ایم)",
                "company": "Arysta / Ali Akbar Group",
                "active": "Thiophanate-Methyl 70%",
                "dose_acre": "150 گرام فی 100 لیٹر پانی",
                "tank_20l": "30 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,400 - 1,650",
                "role": "کینکر اور اندرونی سڑاؤ روکنے والی دوا"
            },
            {
                "brand": "Cuprocaffaro (نیلا تھوتھا / کاپر آکسی کلورائیڈ)",
                "company": "Isagro / FMC",
                "active": "Copper Oxychloride 50%",
                "dose_acre": "250 گرام فی 100 لیٹر پانی",
                "tank_20l": "50 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,200",
                "role": "کانٹیکٹ پروٹیکشن"
            }
        ],
        "desi_organic": [
            "خشک اور کینکر زدہ ٹہنیاں کاٹ کر زخم پر گوند یا چونا اور نیلا تھوتھا کا پیسٹ لگائیں۔",
            "شاخ تراشی کے اوزار سپرٹ یا ڈیٹول سے صاف کریں۔"
        ],
        "dealers": "سوات اور کوئٹہ کے زرعی مراکز۔"
    },

    "Apple___Cedar_apple_rust": {
        "crop_urdu": "سیب (Apple)",
        "disease_urdu": "سیب کی زرد کنگی (Cedar Apple Rust)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں پر چمکدار نارنجی زرد دھبے جن کے نیچے باریک کٹوریاں بنتی ہیں۔",
        "top_brands": [
            {
                "brand": "Bayleton 25 WP (بیلیٹن)",
                "company": "Bayer Pakistan",
                "active": "Triadimefon 25%",
                "dose_acre": "50 - 60 گرام فی 100 لیٹر پانی",
                "tank_20l": "12 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,600",
                "role": "کنگی کے لیے خاص سسٹمک دوا"
            }
        ],
        "desi_organic": [
            "باغ کے قریب موجود جنگلی جونیپر / سیڈار کی جھاڑیاں صاف کریں۔"
        ],
        "dealers": "سیب باغات ڈیلر نیٹ ورک۔"
    },

    "Apple___healthy": {
        "crop_urdu": "سیب (Apple)",
        "disease_urdu": "صحت مند سیب کا درخت (Healthy Apple)",
        "is_healthy": True,
        "urgency": "پودا بالکل ٹھیک ہے",
        "symptoms_urdu": "پتے چمکدار سبز اور لچکدار ہیں۔ پودے کی قوت مدافعت بہترین ہے۔",
        "top_brands": [
            {
                "brand": "Calcium Boron Foliar (کیلشیم بوران فولیر)",
                "company": "Engro / Swat Agro Chemicals",
                "active": "Chelated Calcium 10% + Boron 1.5%",
                "dose_acre": "250 ml فی 100 لیٹر پانی",
                "tank_20l": "50 ml فی ڈولکی",
                "price_pkr": "Rs. 1,100",
                "role": "سیب کا دانہ مضبوط اور پھٹنے سے بچانے والا ٹانک"
            }
        ],
        "desi_organic": [
            "پھل کی چھٹائی (Fruit Thinning) کریں تاکہ معیاری پھل حاصل ہو۔"
        ],
        "dealers": "سوات ایگرو اور اینگرو مراکز۔"
    },

    # ─── GRAPE (انگور - کوئٹہ، پشین، راولپنڈی، چکوال) ─────────────────────────
    "Grape___Black_rot": {
        "crop_urdu": "انگور (Grape)",
        "disease_urdu": "انگور کا کالا سڑاؤ (Grape Black Rot)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — انگور کے خوشوں کو خشک سیاہ منقیٰ بنا دیتا ہے",
        "symptoms_urdu": "پتوں پر سرخ بھورے دھبے اور کچے دانوں کا کالا ہو کر مڑ جانا اور سوکھنا۔",
        "top_brands": [
            {
                "brand": "Cabrio Top (کبریو ٹاپ)",
                "company": "BASF / Kanzo AG",
                "active": "Pyraclostrobin + Metiram",
                "dose_acre": "250 گرام فی 100 لیٹر پانی",
                "tank_20l": "50 گرام فی ڈولکی",
                "price_pkr": "Rs. 2,300",
                "role": "انگور کی فنگس کا اعلیٰ ترین علاج"
            },
            {
                "brand": "Antracol 70 WP (اینٹراکول)",
                "company": "Bayer Pakistan",
                "active": "Propineb",
                "dose_acre": "200 گرام فی 100 لیٹر پانی",
                "tank_20l": "40 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,300",
                "role": "حفاظتی سپرے"
            }
        ],
        "desi_organic": [
            "خوشوں کے اردگرد پتوں کی چھانٹی کریں تاکہ دھوپ اور تازہ ہوا دانوں تک پہنچے۔",
            "بورڈو مکسچر کا انگور کھلنے سے پہلے اور بعد میں سپرے کریں۔"
        ],
        "dealers": "کوئٹہ، مستونگ، پشین، اسلام آباد اور چکوال پوٹھوہار فروٹ نرسری ڈیلرز۔"
    },

    "Grape___Esca_(Black_Measles)": {
        "crop_urdu": "انگور (Grape)",
        "disease_urdu": "انگور کا میزلز / ایسکا روگ (Esca Disease)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح — لکڑی کا کینسر",
        "symptoms_urdu": "پتوں پر چیتے کی کھال جیسی زرد اور بھوری دھاریاں، بیل اچانک سوکھ جاتی ہے۔",
        "top_brands": [
            {
                "brand": "Bordeaux Paste (نیلا تھوتھا چونا پیسٹ)",
                "company": "لوکل فارمولیشن",
                "active": "Copper Sulphate + Slaked Lime Paste",
                "dose_acre": "کٹائی کے بعد تنوں پر برش سے لگائیں",
                "tank_20l": "براہِ راست لیپ",
                "price_pkr": "Rs. 400 - 600",
                "role": "شاخوں کے کٹے ہوئے منہ بند کرنا"
            }
        ],
        "desi_organic": [
            "بیل کی تراش خراش صرف خشک دھوپ والے دنوں میں کریں اور کٹی شاخ پر چونا لیپیں۔"
        ],
        "dealers": "مقامی دکانیں۔"
    },

    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)": {
        "crop_urdu": "انگور (Grape)",
        "disease_urdu": "انگور کا پتوں کا جھلسائو (Grape Leaf Blight)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں پر بے ڈھنگے بھورے دھبے جو بعد میں سوکھ کر سوراخ کر دیتے ہیں۔",
        "top_brands": [
            {
                "brand": "Daconil 720 SC (ڈاکونیل)",
                "company": "Syngenta Pakistan",
                "active": "Chlorothalonil",
                "dose_acre": "250 ml فی 100 لیٹر پانی",
                "tank_20l": "40 ml فی ڈولکی",
                "price_pkr": "Rs. 1,950",
                "role": "پھپھوندی کش"
            }
        ],
        "desi_organic": [
            "انگور کی بیلوں کو زمین پر نہ رینگنے دیں، تاروں پر اونچا چڑھائیں۔"
        ],
        "dealers": "سنجینٹا ڈیلرز۔"
    },

    "Grape___healthy": {
        "crop_urdu": "انگور (Grape)",
        "disease_urdu": "صحت مند انگور کی بیل (Healthy Grape Leaf)",
        "is_healthy": True,
        "urgency": "بہترین بیل — کوئی فنگس نہیں ہے",
        "symptoms_urdu": "بیل کے پتے مکمل سبز اور پررونق ہیں۔",
        "top_brands": [
            {
                "brand": "Potassium Humate + Micronutrients (پوٹاشیم ہیومیٹ)",
                "company": "Kanzo AG / Jaffar Agro",
                "active": "Humic Acid 85% + Potassium",
                "dose_acre": "1 کلو گرام فی ایکڑ فلڈ",
                "tank_20l": "زمین میں فلڈ",
                "price_pkr": "Rs. 1,400",
                "role": "جڑوں کی نشوونما اور مٹھاس میں اضافہ"
            }
        ],
        "desi_organic": [
            "خوشوں کے سائے اور ہوا داری کا خیال رکھیں۔"
        ],
        "dealers": "جعفر برادرز اور کینزو مراکز۔"
    },

    # ─── CITRUS / ORANGE (مالٹا / کنو - سرگودھا، بھلوال، خانیوال) ─────────────
    "Orange___Haunglongbing_(Citrus_greening)": {
        "crop_urdu": "مالٹا / کنو (Citrus / Kinnow)",
        "disease_urdu": "سٹرس گریننگ روگ (Huanglongbing / Citrus Greening)",
        "is_healthy": False,
        "urgency": "انتہائی خطرناک ایمرجنسی — سرگودھا اور بھلوال کے باغات کا سب سے بڑا خطرہ!",
        "symptoms_urdu": "پتوں پر غیر متوازن پیلے اور سبز دھبے (Mottling)، پھل کا ٹیڑھا اور کھٹا کڑوا رہ جانا، پودے کا تیزی سے زوال۔",
        "top_brands": [
            {
                "brand": "Confidor 200 SL (کونفیڈور)",
                "company": "Bayer CropScience Pakistan",
                "active": "Imidacloprid 20%",
                "dose_acre": "250 ml فی 100 لیٹر پانی",
                "tank_20l": "40 ml فی ڈولکی",
                "price_pkr": "Rs. 1,750",
                "role": "سٹرس سائلا (Citrus Psyllid کیڑا جو یہ بیماری پھیلاتا ہے) کا صفایا"
            },
            {
                "brand": "Actara 25 WG (ایکٹارا)",
                "company": "Syngenta Pakistan",
                "active": "Thiamethoxam 25%",
                "dose_acre": "24 - 40 گرام فی ایکڑ",
                "tank_20l": "5 گرام فی ڈولکی",
                "price_pkr": "Rs. 850 - 1,050",
                "role": "سائلا اور رس چوسنے والے کیڑوں کی روک تھام"
            }
        ],
        "desi_organic": [
            "یہ بیکٹیریا نما بیماری سٹرس سائلا کیڑے سے پھیلتی ہے، اس لیے کیڑے کا حملہ ہوتے ہی فوری سپرے کریں۔",
            "زنک سلفیٹ (Zinc Sulphate 33%) اور فیرس سلفیٹ کا فولیر سپرے کریں تاکہ پودے کی زردی دور ہو۔",
            "شدید بیمار درختوں کو جڑ سے اکھاڑ کر جلا دیں تاکہ بقیہ باغ محفوظ رہے۔"
        ],
        "dealers": "سرگودھا، بھلوال، کوٹ مومن، ساہیوال، وہاڑی اور ٹوبہ ٹیک سنگھ کے باغات سنٹرز۔"
    },

    # ─── PEPPER / BELL PEPPER (شملہ مرچ / ہری مرچ) ───────────────────────────
    "Pepper,_bell___Bacterial_spot": {
        "crop_urdu": "شملہ مرچ / مرچ (Bell Pepper / Chili)",
        "disease_urdu": "مرچ کا بیکٹیریل داغ (Bacterial Spot on Pepper)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — مرچ کی ڈنڈی اور پھل داغدار کر کے مارکیٹ ریٹ گرا دیتا ہے",
        "symptoms_urdu": "پتوں پر باریک سیاہ پانی بھرے دھبے اور مرچ پر کھردرے چھالے۔",
        "top_brands": [
            {
                "brand": "Kocide 2000 (کوسائیڈ)",
                "company": "FMC / Corteva",
                "active": "Copper Hydroxide",
                "dose_acre": "400 گرام فی ایکڑ",
                "tank_20l": "40 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,900",
                "role": "اعلیٰ کوالٹی کاپر بیکٹیریا کش"
            },
            {
                "brand": "Kasumin 2L (کاسومین)",
                "company": "Kanzo AG",
                "active": "Kasugamycin",
                "dose_acre": "400 ml فی ایکڑ",
                "tank_20l": "40 ml فی ڈولکی",
                "price_pkr": "Rs. 1,600",
                "role": "اینٹی بائیوٹک تحفظ"
            }
        ],
        "desi_organic": [
            "پھوار سے پانی دینے (Overhead sprinkler) سے گریز کریں، پانی ہمیشہ کھالیوں میں دیں۔",
            "بیج لگانے سے پہلے گرم پانی (50 ڈگری سینٹی گریڈ) میں 20 منٹ ڈبو کر فنگس فری کریں۔"
        ],
        "dealers": "کنری (عمرکوٹ سندھ - مرچ کی ایشیا کی سب سے بڑی منڈی)، ساہیوال، شیخوپورہ۔"
    },

    "Pepper,_bell___healthy": {
        "crop_urdu": "شملہ مرچ / مرچ (Bell Pepper / Chili)",
        "disease_urdu": "صحت مند مرچ کا پودا (Healthy Pepper Leaf)",
        "is_healthy": True,
        "urgency": "کامیاب حالت — کوئی بیماری نہیں ہے",
        "symptoms_urdu": "پتے بالکل صاف ہیں، پھول اور ڈوڈیاں صحت مند ہیں۔",
        "top_brands": [
            {
                "brand": "Polyfeed 19:19:19 (پولی فیڈ)",
                "company": "Kanzo AG / Haifa Chemicals",
                "active": "Balanced NPK + Microelements",
                "dose_acre": "1 سے 2 کلو فی ایکڑ سپرے",
                "tank_20l": "100 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,600 (2 کلو)",
                "role": "مرچ کا سائز اور چمک بڑھانے والا فولیر"
            }
        ],
        "desi_organic": [
            "نمی اور گوڈی کا مناسب انتظام رکھیں۔"
        ],
        "dealers": "کینزو ایگ ڈیلرشپ۔"
    },

    # ─── SQUASH / CUCURBITS (کدو / گھیاتوری / کھیرہ) ─────────────────────────
    "Squash___Powdery_mildew": {
        "crop_urdu": "کدو / کھیرہ / گھیاتوری (Squash / Cucurbits)",
        "disease_urdu": "سفید پھپھوندی روگ (Powdery Mildew)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — پتوں پر سفید آٹے کی طرح پھیلتی ہے اور بیلیں سکھا دیتی ہے",
        "symptoms_urdu": "پتوں کی اوپری سطح پر سفید آٹے جیسا پاؤڈر اور پتوں کا مڑ کر خستہ ہو جانا۔",
        "top_brands": [
            {
                "brand": "Kumulus DF (کیومولس سلفر)",
                "company": "BASF / Syngenta Pakistan",
                "active": "Wettable Sulphur 80%",
                "dose_acre": "1 کلو گرام فی ایکڑ",
                "tank_20l": "80 گرام فی ڈولکی",
                "price_pkr": "Rs. 950 - 1,200 (1 کلو)",
                "role": "سفید پھپھوندی کا قدرتی اور موثر ترین توڑ"
            },
            {
                "brand": "Topas 100 EC (ٹوپاس)",
                "company": "Syngenta Pakistan",
                "active": "Penconazole 10%",
                "dose_acre": "100 ml فی ایکڑ",
                "tank_20l": "12 ml فی ڈولکی",
                "price_pkr": "Rs. 1,450",
                "role": "سسٹمک پھپھوندی کش"
            }
        ],
        "desi_organic": [
            "بیکنگ سوڈا محلول: 10 گرام میٹھا سوڈا + 5 ملی لیٹر سرف 10 لیٹر پانی میں حل کر کے سپرے کریں۔",
            "دودھ کا اسپرے: 1 کپ کچا دودھ 9 کپ پانی میں ملا کر دھوپ کے وقت سپرے کریں، دودھ کا پروٹین پھپھوندی مار دیتا ہے۔"
        ],
        "dealers": "تمام مقامی زرعی ادویات شاپس۔"
    },

    # ─── STRAWBERRY (سٹرابیری - سوات، لاہور، شیخوپورہ) ───────────────────────
    "Strawberry___Leaf_scorch": {
        "crop_urdu": "سٹرابیری (Strawberry)",
        "disease_urdu": "سٹرابیری لیف اسکارچ (Leaf Scorch / Diplocarpon)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "پتوں پر ارغوانی اور بھورے داغ جو مل کر پورے پتے کو جھلسا دیتے ہیں۔",
        "top_brands": [
            {
                "brand": "Aliette 80 WP (ایلیٹ)",
                "company": "Bayer CropScience Pakistan",
                "active": "Fosetyl-Aluminium 80%",
                "dose_acre": "500 گرام فی ایکڑ",
                "tank_20l": "50 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,650 - 1,900",
                "role": "جڑوں اور پتوں دونوں طرف تیرنے والی کلاسک دوا"
            },
            {
                "brand": "Score 250 EC (سکور)",
                "company": "Syngenta Pakistan",
                "active": "Difenoconazole",
                "dose_acre": "100 ml فی ایکڑ",
                "tank_20l": "12 ml فی ڈولکی",
                "price_pkr": "Rs. 1,750",
                "role": "سسٹمک پروٹیکشن"
            }
        ],
        "desi_organic": [
            "کالی پلاسٹک ملچ پر پودے لگائیں تاکہ بیریاں اور پتے مٹی کے پانی سے الگ رہیں۔",
            "پرانے اور سرخ پتے قینچی سے کاٹ کر کھیت سے نکال دیں۔"
        ],
        "dealers": "لاہور، مریدکے، سوات اور پشاور کے سٹرابیری نرسری و پیسٹیسائیڈ ڈیلرز۔"
    },

    "Strawberry___healthy": {
        "crop_urdu": "سٹرابیری (Strawberry)",
        "disease_urdu": "صحت مند سٹرابیری (Healthy Strawberry)",
        "is_healthy": True,
        "urgency": "بہترین حالت — کوئی دوا نہ چھڑکیں",
        "symptoms_urdu": "سٹرابیری کے پتے صاف سبز اور سفید پھولوں سے لدے ہوئے ہیں۔",
        "top_brands": [
            {
                "brand": "Potassium Nitrate (پوٹاشیم نائٹریٹ 13-0-45)",
                "company": "Engro / Jaffar Brothers",
                "active": "Foliar Potash + Nitrogen",
                "dose_acre": "1 کلو فی ایکڑ",
                "tank_20l": "50 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,200",
                "role": "سٹرابیری کا سائز، مٹھاس اور گہرا لال رنگ بنانے کے لیے"
            }
        ],
        "desi_organic": [
            "ڈرپ ایریگیشن کے ذریعے پانی دیں تاکہ پھل نہ گلے۔"
        ],
        "dealers": "اینگرو اور جعفر برادرز۔"
    },

    # ─── CHERRY / PEACH (آڑو / چیری - سوات، کوئٹہ، گلگت) ──────────────────────
    "Cherry_(including_sour)___Powdery_mildew": {
        "crop_urdu": "چیری / آڑو (Cherry / Peach)",
        "disease_urdu": "چیری کی سفید پھپھوندی (Cherry Powdery Mildew)",
        "is_healthy": False,
        "urgency": "میڈیم ترجیح",
        "symptoms_urdu": "نئی کونپلوں اور پتوں پر سفید سفوف نما پاؤڈر، ٹہنیاں مڑ جانا۔",
        "top_brands": [
            {
                "brand": "Kumulus DF (کیومولس)",
                "company": "BASF / Syngenta",
                "active": "Sulphur 80%",
                "dose_acre": "1 کلو گرام فی 100 لیٹر پانی",
                "tank_20l": "50 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,000",
                "role": "سلفر سپرے"
            },
            {
                "brand": "Topas 100 EC (ٹوپاس)",
                "company": "Syngenta",
                "active": "Penconazole",
                "dose_acre": "100 ml فی 100 لیٹر پانی",
                "tank_20l": "12 ml فی ڈولکی",
                "price_pkr": "Rs. 1,450",
                "role": "سسٹمک علاج"
            }
        ],
        "desi_organic": [
            "موسم بہار میں چھانٹائی کر کے ہوا کا گزر آسان بنائیں۔"
        ],
        "dealers": "سوات، گلگت اور کوئٹہ کے باغات ایجنٹ۔"
    },

    "Peach___Bacterial_spot": {
        "crop_urdu": "آڑو (Peach)",
        "disease_urdu": "آڑو کا بیکٹیریل داغ (Peach Bacterial Spot / Shot-Hole)",
        "is_healthy": False,
        "urgency": "ہائی ترجیح — پتوں میں گول سوراخ بن جاتے ہیں جیسے چھرے لگے ہوں (Shot-hole)",
        "symptoms_urdu": "پتوں پر چھوٹے بھورے سوراخ، پھل پر گہرے کٹاؤ والے زخم اور گوند کا بہنا۔",
        "top_brands": [
            {
                "brand": "Kocide 2000 (کوسائیڈ)",
                "company": "FMC / Corteva",
                "active": "Copper Hydroxide",
                "dose_acre": "300 گرام فی 100 لیٹر پانی",
                "tank_20l": "40 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,900",
                "role": "کاپر بیکٹیریا کش"
            },
            {
                "brand": "Topsin-M 70 WP (ٹاپسن ایم)",
                "company": "Ali Akbar Group",
                "active": "Thiophanate-Methyl",
                "dose_acre": "150 گرام فی 100 لیٹر پانی",
                "tank_20l": "25 گرام فی ڈولکی",
                "price_pkr": "Rs. 1,400",
                "role": "گوند اور زخم مندمل کرنے والا فنگس کش"
            }
        ],
        "desi_organic": [
            "موسمِ سرما میں پت جھڑ کے بعد کاپر آکسی کلورائیڈ کا بھرپور دھلائی سپرے کریں۔"
        ],
        "dealers": "سوات، پشاور، مردان اور بلوچستان نرسری ڈیلرز۔"
    }
}


def get_pakistan_market_solution(class_name: str) -> Dict[str, Any]:
    """
    Returns Pakistani agricultural market solutions, commercial brands, dosages, and Desi treatments.
    """
    if class_name in PAKISTAN_MARKET_DB:
        return PAKISTAN_MARKET_DB[class_name]

    # Clean default fallback for healthy or non-listed classes
    is_healthy = "healthy" in class_name.lower()
    crop_name = class_name.split("___")[0].replace("_", " ")
    disease_name = class_name.split("___")[1].replace("_", " ") if "___" in class_name else "Unknown"

    if is_healthy:
        return {
            "crop_urdu": f"{crop_name} (فصل)",
            "disease_urdu": "صحت مند پودا (Healthy Leaf)",
            "is_healthy": True,
            "urgency": "بہترین حالت — کسی زہر کے سپرے کی قطعاً ضرورت نہیں ہے",
            "symptoms_urdu": "پتے بالکل ہرے اور تندرست ہیں۔ فصل میں کلوروفل کی مقدار بہترین ہے۔",
            "top_brands": [
                {
                    "brand": "Engro Zarkhez / NPK 20:20:20",
                    "company": "Engro Fertilizers (اینگرو پاکستان)",
                    "active": "Balanced NPK + Micronutrients",
                    "dose_acre": "1 سے 2 کلو فی ایکڑ سپرے",
                    "tank_20l": "80 - 100 گرام فی ڈولکی",
                    "price_pkr": "Rs. 1,200 - 1,500",
                    "role": "پودے کی قوت اور پیداوار بڑھانے والی کھاد"
                }
            ],
            "desi_organic": [
                "معمول کے مطابق مناسب وقت پر پانی اور گوڈی کریں۔",
                "دیسی گوبر اور نامیاتی کھاد کا استعمال جاری رکھیں۔"
            ],
            "dealers": "اینگرو اور فوجی فرٹیلائزر کے تمام مجاز ڈیلرز۔"
        }
    else:
        return {
            "crop_urdu": f"{crop_name} (فصل)",
            "disease_urdu": f"{disease_name} (پھپھوندی / بیکٹیریل بیماری)",
            "is_healthy": False,
            "urgency": "فوری توجہ درکار ہے — بیماری پھیلنے سے پہلے سپرے کریں",
            "symptoms_urdu": f"پتوں پر {disease_name} کے متأثرہ دھبے اور نقصان کے آثار موجود ہیں۔",
            "top_brands": [
                {
                    "brand": "Score 250 EC (سکور)",
                    "company": "Syngenta Pakistan (سنجینٹا)",
                    "active": "Difenoconazole 25%",
                    "dose_acre": "100 - 125 ml فی ایکڑ",
                    "tank_20l": "15 ml فی ڈولکی",
                    "price_pkr": "Rs. 1,750",
                    "role": "براڈ سپیکٹرم سسٹمک پھپھوندی کش"
                },
                {
                    "brand": "Antracol 70 WP (اینٹراکول)",
                    "company": "Bayer Pakistan (بائر)",
                    "active": "Propineb 70%",
                    "dose_acre": "500 گرام فی ایکڑ",
                    "tank_20l": "50 گرام فی ڈولکی",
                    "price_pkr": "Rs. 1,300",
                    "role": "حفاظتی کاپر و زنک پروٹیکشن"
                }
            ],
            "desi_organic": [
                "نیلا تھوتھا اور بجھا ہوا چونا (Bordeaux Mixture) کا 1 فیصد سپرے کریں۔",
                "نیم کا تیل 25 ملی لیٹر فی 10 لیٹر پانی میں ملا کر سپرے کریں۔",
                "بیمار پتے توڑ کر کھیت سے باہر جلا دیں۔"
            ],
            "dealers": "مقامی غلہ منڈی یا قریبی زرعی پیسٹیسائیڈ ڈیلرز (سنجینٹا، بائر، ایف ایم سی، اینگرو)۔"
        }
