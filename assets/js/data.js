/* ==========================================================================
   Wave Fitness — business details and plans
   This is the only file to edit when prices, plans, phone or hours change.

   !! SAMPLE PLANS AND PRICES !!
   Everything under `plans` is a stand-in until the official Wave Fitness
   price list is added. Prices are MRP in Nepali rupees (whole numbers).
   ========================================================================== */
window.WAVE_DATA = {
  business: {
    name: 'Wave Fitness',
    whatsapp: '97716639324',            // number WhatsApp orders go to: country code + number, no "+" or spaces
    phone: '+97716639324',              // used for "Call" links
    phoneDisplay: '01-6639324',
    mapsUrl: 'https://maps.app.goo.gl/BxS12iwKQA46Q1Lx9',
    lat: 27.673499,
    lng: 85.3764225,
    tiktok: 'https://www.tiktok.com/@wave.physical.fit',
    tiktokHandle: '@wave.physical.fit',
    timeZone: 'Asia/Kathmandu',
    opens: 5,                           // 5 am (24-hour clock)
    closes: 20,                         // 8 pm
    closedDays: [6]                     // 0 = Sunday … 6 = Saturday
  },

  // The one-tap button at the top of the Gym page adds this plan + length.
  // It is also the plan and length the home page's Membership section opens on.
  heroPick: { plan: 'gym', option: '1m' },

  // Coaches shown on the home page under "Meet our coaches".
  // The section stays hidden while this list is empty. Example:
  //   { name: 'Coach name', role: { en: 'Head coach', ne: 'मुख्य कोच' }, photo: 'assets/img/coach-1.jpg' },
  coaches: [],

  // Filter chips on the Gym page, in this order.
  categories: [
    { id: 'gym',   name: { en: 'Gym',               ne: 'जिम' } },
    { id: 'zumba', name: { en: 'Zumba',             ne: 'जुम्बा' } },
    { id: 'combo', name: { en: 'Gym + Zumba',       ne: 'जिम + जुम्बा' } },
    { id: 'pt',    name: { en: 'Personal training', ne: 'पर्सनल ट्रेनिङ' } }
  ],

  // Each plan: options are the lengths a member can pick (the "subscription").
  // featured: true → shown on the home page (first three).
  plans: [
    {
      id: 'gym',
      category: 'gym',
      featured: true,
      short: { en: 'gym', ne: 'जिम' },
      name: { en: 'Gym Membership', ne: 'जिम सदस्यता' },
      desc: {
        en: 'The full gym floor — machines, free weights and coach guidance.',
        ne: 'पूरा जिम फ्लोर — मेसिन, फ्री वेट र कोचको मार्गदर्शन।'
      },
      includes: {
        en: ['All equipment', 'Changing room', 'Coach guidance'],
        ne: ['सबै उपकरण', 'चेन्जिङ रुम', 'कोचको मार्गदर्शन']
      },
      options: [
        { id: '1m',  months: 1,  price: 2000 },
        { id: '3m',  months: 3,  price: 5500 },
        { id: '6m',  months: 6,  price: 10000 },
        { id: '12m', months: 12, price: 18000 }
      ]
    },
    {
      id: 'zumba',
      category: 'zumba',
      short: { en: 'Zumba', ne: 'जुम्बा' },
      name: { en: 'Zumba', ne: 'जुम्बा' },
      desc: {
        en: 'Group Zumba classes in our own Zumba hall.',
        ne: 'हाम्रै जुम्बा हलमा सामूहिक जुम्बा कक्षा।'
      },
      includes: {
        en: ['Zumba classes', 'Zumba hall', 'Changing room'],
        ne: ['जुम्बा कक्षा', 'जुम्बा हल', 'चेन्जिङ रुम']
      },
      options: [
        { id: '1m', months: 1, price: 2500 },
        { id: '3m', months: 3, price: 7000 }
      ]
    },
    {
      id: 'gym-zumba',
      category: 'combo',
      featured: true,
      short: { en: 'Gym + Zumba', ne: 'जिम + जुम्बा' },
      name: { en: 'Gym + Zumba', ne: 'जिम + जुम्बा' },
      desc: {
        en: 'Lift on the gym floor and dance in the Zumba hall — one plan.',
        ne: 'जिममा वेट, जुम्बा हलमा डान्स — एउटै प्लानमा।'
      },
      includes: {
        en: ['All equipment', 'Zumba classes', 'Changing room'],
        ne: ['सबै उपकरण', 'जुम्बा कक्षा', 'चेन्जिङ रुम']
      },
      options: [
        { id: '1m', months: 1, price: 3500 },
        { id: '3m', months: 3, price: 9500 },
        { id: '6m', months: 6, price: 18000 }
      ]
    },
    {
      id: 'pt',
      category: 'pt',
      featured: true,
      short: { en: 'personal training', ne: 'पर्सनल ट्रेनिङ' },
      name: { en: 'Personal Training', ne: 'पर्सनल ट्रेनिङ' },
      desc: {
        en: 'One-to-one coaching with a plan built around your goal.',
        ne: 'तपाईंको लक्ष्यअनुसार योजनासहित एक-एक कोचिङ।'
      },
      includes: {
        en: ['Your own coach', 'Workout plan made for you', 'Full gym access'],
        ne: ['आफ्नै कोच', 'तपाईंका लागि तालिम योजना', 'पूरा जिम प्रयोग']
      },
      options: [
        { id: '1m', months: 1, price: 8000 },
        { id: '3m', months: 3, price: 22000 }
      ]
    }
  ]
};
