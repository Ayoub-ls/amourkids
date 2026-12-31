// Each pair is [Algerian Daridja, French]. Samples only. Live records come from Supabase.
export const topics = [
  ["الكل", "Tout"],
  ["الرسم والإبداع", "Créativité"],
  ["اللغة والكلام", "Langage"],
  ["التركيب والتركيز", "Construction"],
  ["الحركة", "Motricité"],
];
export const products = [
  [
    "lamp",
    1,
    2900,
    4,
    9,
    ["بروجكتور الرسم", "Projecteur de dessin"],
    [
      "يحطّ الورقة تحت الضوء، يتبع الخطوط ويكمّل الرسمة بالألوان اللي يحبّها.",
      "Posez la feuille sous la lumière. Votre enfant suit les contours et choisit ses couleurs.",
    ],
    [
      "خلّيه يختار رسمة وبعدها جرّبوا ترسموها مع بعض بلا ضو.",
      "Choisissez un motif ensemble et essayez ensuite de le reproduire sans lumière.",
    ],
  ],
  [
    "book",
    2,
    7900,
    3,
    7,
    ["الكتاب الناطق", "Livre parlant"],
    [
      "يشوف الصورة، يضغط عليها ويسمع الكلمة. يقدر يعاودها معاك على راحتو.",
      "Une image, une pression et le mot se fait entendre. Votre enfant peut le répéter avec vous à son rythme.",
    ],
    [
      "قوليلو «وين راه الأسد؟» واستنّايه يلقاه ويضغط عليه.",
      "Demandez « Où est le lion ? » et laissez-le le retrouver puis appuyer dessus.",
    ],
    "book-vsl.mp4",
    14400,
  ],
  [
    "tiles",
    3,
    3800,
    5,
    10,
    ["لعبة التركيب المغناطيسية", "Constructions magnétiques"],
    [
      "يركّب المثلثات والمربعات ويبني ديار وأشكال على حساب خيالو.",
      "Des triangles et des carrés à assembler pour inventer des maisons et des formes.",
    ],
    [
      "ابنيو دار صغيرة مع بعض، ومن بعد جرّبوا تزيدولها طابق.",
      "Construisez une petite maison ensemble, puis ajoutez un étage.",
    ],
  ],
  [
    "camera",
    1,
    4900,
    5,
    10,
    ["كاميرا الطباعة الفورية", "Appareil photo instantané"],
    [
      "يختار واش يصوّر، يطبع الصورة ويحكيلك الحكاية اللي وراها.",
      "Votre enfant cadre la scène, imprime sa photo et vous raconte son histoire.",
    ],
    [
      "خيّري لون وخليه يصوّر ثلاث حوايج من الدار بنفس اللون.",
      "Choisissez une couleur et cherchez trois objets de cette couleur à photographier.",
    ],
  ],
  [
    "cars",
    4,
    2600,
    3,
    6,
    ["سباق السيارات الخشبي", "Circuit de voitures en bois"],
    [
      "يحطّ السيارة من الفوق ويتبعها بعينيه وهي تهبط من طريق لطريق.",
      "Une petite voiture à placer en haut du circuit et à suivre du regard à chaque virage.",
    ],
    [
      "قبل ما يطلق السيارة سقسيه وين راح توصل.",
      "Avant de lâcher la voiture, demandez-lui où elle va arriver.",
    ],
  ],
].map(
  (
    [
      id,
      topic,
      price,
      min_age,
      max_age,
      title,
      description,
      tip,
      video = null,
      pair_price = null,
    ],
    position,
  ) => ({
    id,
    topic,
    price,
    pair_price,
    min_age,
    max_age,
    title,
    description,
    tip,
    position,
    images: [id + "-0.webp", id + "-1.webp"],
    video,
  }),
);
const wilayas =
  "أدرار/Adrar|الشلف/Chlef|الأغواط/Laghouat|أم البواقي/Oum El Bouaghi|باتنة/Batna|بجاية/Béjaïa|بسكرة/Biskra|بشار/Béchar|البليدة/Blida|البويرة/Bouira|تمنراست/Tamanrasset|تبسة/Tébessa|تلمسان/Tlemcen|تيارت/Tiaret|تيزي وزو/Tizi Ouzou|الجزائر/Alger|الجلفة/Djelfa|جيجل/Jijel|سطيف/Sétif|سعيدة/Saïda|سكيكدة/Skikda|سيدي بلعباس/Sidi Bel Abbès|عنابة/Annaba|قالمة/Guelma|قسنطينة/Constantine|المدية/Médéa|مستغانم/Mostaganem|المسيلة/M’Sila|معسكر/Mascara|ورقلة/Ouargla|وهران/Oran|البيض/El Bayadh|إليزي/Illizi|برج بوعريريج/Bordj Bou Arréridj|بومرداس/Boumerdès|الطارف/El Tarf|تندوف/Tindouf|تيسمسيلت/Tissemsilt|الوادي/El Oued|خنشلة/Khenchela|سوق أهراس/Souk Ahras|تيبازة/Tipaza|ميلة/Mila|عين الدفلى/Aïn Defla|النعامة/Naâma|عين تموشنت/Aïn Témouchent|غرداية/Ghardaïa|غليزان/Relizane|تيميمون/Timimoun|برج باجي مختار/Bordj Badji Mokhtar|أولاد جلال/Ouled Djellal|بني عباس/Béni Abbès|عين صالح/In Salah|عين قزام/In Guezzam|تقرت/Touggourt|جانت/Djanet|المغير/El M’Ghair|المنيعة/El Meniaa|أفلو/Aflou|بريكة/Barika|القنطرة/El Kantara|بئر العاتر/Bir El Ater|العريشة/El Aricha|قصر الشلالة/Ksar Chellala|عين وسارة/Aïn Oussera|مسعد/Messaad|قصر البخاري/Ksar El Boukhari|بوسعادة/Boussaâda|الأبيض سيدي الشيخ/El Abiodh Sidi Cheikh";
export const zones = wilayas.split("|").map((v, i) => ({
  code: String(i + 1).padStart(2, "0"),
  title: v.split("/"),
  home: i >= 58 ? null : i === 15 ? 400 : 650,
  desk: i >= 58 ? null : i === 15 ? 250 : 450,
  quote_by_phone: i >= 58,
}));
export const demo = { demo: true, products, zones, media: "/media/" };
export function lineTotal({ price, pair_price, qty }) {
  return pair_price == null
    ? price * qty
    : Math.floor(qty / 2) * pair_price + (qty % 2) * price;
}
export const demoKey = "amour-admin-demo-v1";
export function mediaPath(file, base) {
  return (__BUNDLED_MEDIA__.includes(file) ? "/media/" : base) + file;
}
export function previewCatalog() {
  try {
    const saved = JSON.parse(localStorage.getItem(demoKey));
    if (saved)
      return {
        ...demo,
        products: saved.products.filter((p) => p.active && p.stock > 0),
        zones: saved.zones.filter((z) => z.active),
      };
  } catch {}
  return demo;
}
export { phoneNumber } from "../supabase/functions/amour-checkout/validate.js";
