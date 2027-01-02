/* Worshiply content: mosques, events, interests and age groups.
   Mosque and event details for MCGP come from themuslimcenter.org and its flyers. Never make up a time.
   Anything marked `sample: true` still has a detail to confirm with the mosque. */
window.MH_DATA = {
  // Tips for the Worshiply team (support.html), not for a mosque. Paste the team's Buy Me a Coffee, Ko-fi or similar
  // https:// link here. While it's empty, the page says tips aren't open yet.
  team: { supportUrl: "" },
  mosques: [
    {
      id: "mcgp",
      name: "Muslim Center of Greater Princeton",
      short: "MCGP",
      address: "2030 Old Trenton Rd, West Windsor Township, NJ 08550",
      lat: 40.2813, lng: -74.5704,
      phone: "(609) 336-7602",
      email: "Admin@Themuslimcenter.org",
      website: "https://themuslimcenter.org",
      donateUrl: "https://themuslimcenter.org/donate",
      values: "Unity • Compassion • Peace",
      about: "A mosque, youth center, and community center open to all.",
      // About page (about.html). From themuslimcenter.org/about-3 and /ourscholars. Bios stay on the mosque's own
      // site (url); never write a bio or title the mosque hasn't published.
      story: "A diverse community center in Central New Jersey. Our values are driven by the Islamic faith, and we give much of our time and resources to the youth.",
      aboutUrl: "https://www.themuslimcenter.org/about-3",
      scholars: [
        { name: "Shaykha Abeer Mahmoud Mohamed", role: "Scholar", url: "https://www.themuslimcenter.org/about-8-2", book: "https://www.themuslimcenter.org/booking-calendar/shaykha-abeer", bookNote: "15-minute session" },
        { name: "Shaykh Ismael Essa", role: "Scholar", url: "https://www.themuslimcenter.org/shaykhismaelessa" },
        { name: "Imam Fode Drame", role: "Visiting scholar", visiting: true },
        { name: "Sh Yousef Bakeer", role: "Visiting scholar", visiting: true },
        { name: "Imam Adeyinka Mendes", role: "Visiting scholar", visiting: true },
        { name: "Imam Nisar Chaudhry", role: "Visiting scholar", visiting: true }
      ],
      features: ["Five daily prayers", "Jumu'ah", "Sisters' prayer area", "Youth center", "Basketball court", "Free medical clinic", "Weekend school", "Parking"],
      pillars: [
        { t: "Faith", d: "Five daily prayers, Jummah, Family Friday Night, Taraweeh, guest speakers, and Quran reading circles." },
        { t: "Community", d: "Interfaith activities, community service, Hunger Van, Ramadan Iftar, Free Medical Clinic, and food drives." },
        { t: "Education", d: "Weekend School (KG–9), adult education, Sisters Quran class, post-Isha halaqa, Fajr micro halaqa, and Quran Academy." },
        { t: "Youth", d: "Young Muslims Group, basketball court, game room, youth lectures, cook-off, and youth iftar." }
      ],
      education: [
        { t: "MCGP Weekend School", d: "Weekend school for KG–9: Quran, Arabic, and Islamic studies.", url: "https://mcgpschool.org" },
        { t: "Garden of Knowledge", d: "Adult education in classical Islamic sciences: Arabic, fiqh, aqeedah, Quran, and hadith.", url: "https://themuslimcenter.org/gardenofknowledge" },
        { t: "Tarteel Academy", d: "Quran programs, including Hifz.", url: "https://tarteelmcgp.org" },
        { t: "Resources", d: "Learning resources from the center.", url: "https://themuslimcenter.org/resources" }
      ],
      services: [
        { t: "Book a session with our scholars", url: "https://themuslimcenter.org/book-online" },
        { t: "Cemetery", url: "https://themuslimcenter.org/cemetery" },
        { t: "MCGP Free Clinic", url: "https://themuslimcenter.org/mcgp-free-clinic" },
        { t: "Social Work", url: "https://mcgpfreeclinic.org/socialwork" },
        { t: "Social Services", url: "https://mcgpsocialservices.org" },
        { t: "Hunger Van", url: "https://themuslimcenter.org/hunger-van" },
        { t: "Hall Bookings", url: "https://themuslimcenter.org/hall-bookings" },
        { t: "Youth", url: "https://themuslimcenter.org/youth" },
        { t: "Volunteer", url: "https://themuslimcenter.org/volunteer" },
        { t: "Careers", url: "https://themuslimcenter.org/jobs" },
        { t: "Ramadan", url: "https://themuslimcenter.org/ramadan-1" },
        { t: "Parking", url: "https://themuslimcenter.org/parking" },
        { t: "Muhsen Needs Assessment Survey", url: "https://www.muhsen.org/need-survey" }
      ],
      // Get involved page (involved.html). From themuslimcenter.org/volunteer and mcgpsocialservices.org.
      volunteer: { url: "https://mcgp.link/Volunteer", t: "Join the MCGP Volunteers WhatsApp group", d: "Hear about the latest chances to help out at events, programs, and special projects." },
      socialServices: {
        t: "MCGP Social Services",
        d: "Confidential financial assistance, based on Islamic principles, for community members facing hardship. Each request is looked at case by case.",
        url: "https://mcgpsocialservices.org",
        who: ["The poor and needy", "Those in debt", "Medical hardship", "Stranded travelers", "Reconciliation and new Muslims"],
        steps: ["Download and fill in the application form on the Social Services website.", "The team usually replies within 2–3 business days.", "A decision is made and you're told the outcome."],
        note: "Can't open the online form? Contact the MCGP office."
      },
      help: [
        { t: "MCGP Free Clinic", d: "The center's free medical clinic.", url: "https://themuslimcenter.org/mcgp-free-clinic", icon: "heart" },
        { t: "Social work", d: "Social work services through the free clinic.", url: "https://mcgpfreeclinic.org/socialwork", icon: "users" },
        { t: "Hunger Van", d: "Meals for neighbors in need.", url: "https://themuslimcenter.org/hunger-van", icon: "hand" }
      ],
      // Booking page (book.html). MCGP isn't managed on Worshiply yet, so its page points to MCGP's own hall bookings page.
      bookingUrl: "https://themuslimcenter.org/hall-bookings",
      // Friday khutbah times from MCGP's flyer, for 1 January to 19 February 2027. They stop showing after jumuahUntil.
      jumuah: ["12:15", "13:30", "14:30"],
      jumuahUntil: "2027-02-19",
      contacts: [
        { t: "General", v: "Admin@Themuslimcenter.org" },
        { t: "Programs", v: "programming@themuslimcenter.org" },
        { t: "Clinic", v: "clinic@themuslimcenter.org" },
        { t: "Garden of Knowledge", v: "garden@themuslimcenter.org" }
      ],
      social: [
        { t: "Instagram", url: "https://www.instagram.com/themuslimcenter_nj" },
        { t: "Facebook", url: "https://www.facebook.com/mcgpnj" },
        { t: "YouTube", url: "https://www.youtube.com/@mcgpnj" }
      ],
      // Donate page (donate.html). Each opens the mosque's own payment page, linked from themuslimcenter.org/donate.
      taxExempt: true,
      causes: [
        { id: "general", t: "Masjid operations", d: "Where MCGP suggests giving: it goes to the most urgent needs.", url: "https://payments.madinaapps.com/mcgp/e8e1c5a9-6961-11ed-8091-0a5309febefe" },
        { id: "zakat", t: "Zakat", d: "For zakat only.", url: "https://payments.madinaapps.com/mcgp/e8e17a24-6961-11ed-8091-0a5309febefe" },
        { id: "sadaqah", t: "Sadaqah", d: "Voluntary charity, any amount.", url: "https://payments.madinaapps.com/mcgp/e8e17e7b-6961-11ed-8091-0a5309febefe" },
        { id: "stocks", t: "Donate stocks", d: "Tell MCGP about a gift of shares.", url: "https://www.cognitoforms.com/MCGP1/StockDonationInformation" }
      ]
    }
  ],

  interests: [
    { id: "faith", t: "Quran & Faith", icon: "book" },
    { id: "learning", t: "Classes & Learning", icon: "grad" },
    { id: "youth", t: "Youth", icon: "star" },
    { id: "sports", t: "Sports & Fitness", icon: "ball" },
    { id: "family", t: "Family", icon: "users" },
    { id: "sisters", t: "Sisters", icon: "flower" },
    { id: "service", t: "Service & Charity", icon: "hand" },
    { id: "social", t: "Social & Fun", icon: "smile" },
    { id: "business", t: "Business & Careers", icon: "briefcase" }
  ],

  ageGroups: [
    { id: "kids", t: "Kids", d: "Under 13", min: 4, max: 12 },
    { id: "teens", t: "Teens", d: "13–17", min: 13, max: 17 },
    { id: "young", t: "Young adults", d: "18–25", min: 18, max: 25 },
    { id: "adults", t: "Adults", d: "26–59", min: 26, max: 59 },
    { id: "seniors", t: "Seniors", d: "60+", min: 60, max: 120 }
  ],

  /* Event fields:
     date | recur {days:[0-6 Sun-Sat], from, to, every:1|2}
     start "HH:MM" + end "HH:MM" OR after:"fajr|dhuhr|maghrib|isha" + mins (duration)
     No end (or openEnd: true): the mosque gave only a start, so the page shows only the start.
     ages [min,max], audience: all | sisters | brothers | girls
     routine: true for daily or weekly things that would crowd the calendar; the events list shows only the next one
     sample: true when something isn't confirmed; the card then shows "Check details" and the details say "Confirm with the mosque."
     MCGP's events below were copied from its website and flyers on 1 January 2027. Programs it lists without a day and
     time (halaqas, Family Friday Night, Hunger Van shifts and others) are left out until it publishes them. */
  events: [
    { id: "jumuah", title: "Jumu'ah Prayer & Khutbah", recur: { days: [5], from: "2027-01-01", to: "2027-02-19" }, start: "12:15", routine: true, ages: [0, 120], audience: "all", interests: ["faith"], cost: "", place: "MCGP", desc: "Every Friday. Three khutbahs: 12:15 PM, 1:30 PM and 2:30 PM." },
    { id: "ascent", title: "Ascent of the Beloved: Reflecting on the Night Journey", date: "2027-01-01", start: "20:15", end: "21:00", ages: [0, 120], audience: "all", interests: ["faith", "learning"], cost: "No registration", place: "Main musalla", desc: "With Mufti Yusuf Hussain, right after Isha. All are welcome." },
    { id: "men-of-dawn", title: "Men of Dawn", recur: { days: [0, 1, 2, 3, 4, 5, 6], from: "2027-01-03", to: "2027-01-31" }, start: "06:30", routine: true, ages: [11, 18], audience: "brothers", interests: ["youth", "faith"], cost: "", place: "Musalla-1", desc: "Every day, January 3–31: a Fajr challenge for middle and high school boys, led by Ustadh Ameen Ahmed. Monthly prizes and weekend breakfast." },
    { id: "mc2-careers", title: "MC² Professional Networking & Growth", recur: { days: [0], from: "2027-01-03", to: "2027-01-31" }, start: "11:00", end: "13:00", sample: true, ages: [18, 120], audience: "all", interests: ["business", "learning"], cost: "Limited spots, apply first", place: "The Muslim Center Campus", desc: "Navigating the job market in 2027: job search, resumes, referrals, LinkedIn and interviews. With Saud Zafar. Check which building before you go." },
    { id: "mc2-persuasion", title: "Prophetic Persuasion & Convincing Communications", recur: { days: [0], from: "2027-01-03", to: "2027-01-31" }, start: "13:00", sample: true, ages: [11, 18], audience: "all", interests: ["youth", "learning"], cost: "Limited spots, apply first", place: "The Muslim Center Campus", desc: "Pitches, interviews and tough conversations, for middle and high school. With Dean Alam. Check which building before you go." },
    { id: "mc2-ai", title: "AI with Ihsan Series", recur: { days: [0], from: "2027-01-03", to: "2027-01-17" }, start: "14:00", end: "16:00", sample: true, ages: [14, 120], audience: "all", interests: ["learning", "business", "youth"], cost: "Limited spots, apply first", place: "The Muslim Center Campus", desc: "Three weeks on using AI as a thought partner, for high school, college and professionals. Check which building before you go." },
    { id: "seerah", title: "Journey with the Prophet ﷺ: Family Seerah Series", recur: { days: [2], from: "2026-12-01", to: "2027-02-02" }, start: "18:30", end: "19:30", sample: true, ages: [8, 14], audience: "all", interests: ["family", "faith", "youth"], cost: "No registration", place: "Main musalla", desc: "Weekly with Ustadh Ameen Ahmed. Ages 8–14, parents welcome." },
    { id: "hikam", title: "Awakening the Heart: Ibn Ata Allah's Hikam", recur: { days: [2], from: "2026-12-15", to: "2027-02-02" }, start: "20:15", sample: true, ages: [13, 120], audience: "all", interests: ["faith", "learning"], cost: "No registration", place: "Main musalla", desc: "A weekly series with Shaykh Yousef Bakeer, right after Isha at MCGP, around 8:15 PM. All are welcome." },
    { id: "hijabista", title: "Hijabista", recur: { days: [3], from: "2026-09-23", to: "2027-05-26", every: 2 }, start: "18:00", end: "20:00", ages: [8, 13], audience: "girls", interests: ["youth", "sisters", "faith"], cost: "Register at mcgp.link/Hijabista", place: "MCGP", desc: "A program for girls ages 8–10 and 11–13 on Islamic identity and love for hijab. Coordinator: Quratulain \"Annie\" Hassan." },
    { id: "book-club", title: "Sisters Book Club: A Light of Her Own", recur: { days: [3], from: "2026-10-07", to: "2027-06-30", every: 2 }, start: "11:00", end: "13:00", ages: [16, 120], audience: "sisters", interests: ["sisters", "social", "learning"], cost: "", place: "MP1", desc: "Every other Wednesday. All ladies welcome, and bring a friend." },
    { id: "shariah", title: "Wisdom of Shariah", recur: { days: [4], from: "2026-10-01", to: "2027-06-24", every: 2 }, start: "20:00", end: "21:00", ages: [16, 120], audience: "all", interests: ["learning", "faith"], cost: "Register at mcgp.link/WisdomOfShariah", place: "Musalla-1", desc: "Every other Thursday with Shaykh Yusuf Hussain. All are welcome." },
    { id: "western-academy", title: "Pursuit of Knowledge as a Muslim in the Western Academy", date: "2027-01-08", start: "19:00", ages: [16, 120], audience: "all", interests: ["learning"], cost: "", place: "Diwan Collective, 379 Princeton-Hightstown Road, Building #2, East Windsor, NJ 08512", desc: "Reflections from the social sciences, with Dr. Mustafa Hussein." },
    { id: "quran-night", title: "9th Annual Qur'an Night", date: "2027-01-08", start: "20:00", end: "22:00", ages: [0, 120], audience: "all", interests: ["faith", "family"], cost: "Free · registration required", place: "Musalla-1", desc: "Tarteel Academy, with Shaykh Fouad Elkassas and Shaykh Hassan Saleh. Babysitting available. Questions: tarteel@themuslimcenter.org." },
    { id: "islamic-fiction", title: "Is Islamic Fiction Possible?", date: "2027-01-16", start: "14:00", ages: [16, 120], audience: "all", interests: ["learning", "social"], cost: "", place: "Diwan Collective, 379 Princeton-Hightstown Road, Building #2, East Windsor, NJ 08512", desc: "The Islamic novel between scripture and world literature. A talk by PhD candidate Ahmed Elbenni." },
    { id: "ramadan-kickoff", title: "Kickoff to Ramadan: A Family Festival & Bazaar", date: "2027-01-17", start: "15:00", end: "19:00", ages: [0, 120], audience: "all", interests: ["family", "social", "youth"], cost: "$5 per child suggested · register at mcgp.link/ramadankickoff", place: "MCGP", desc: "Story time, crafts, nasheeds, a kids' bazaar and food trucks. Proceeds support the Weekend School's Islamic library." },
    { id: "fundraiser", title: "MCGP Annual Fundraiser Dinner", date: "2027-01-30", start: "18:00", end: "21:00", ages: [13, 120], audience: "all", interests: ["service", "social"], cost: "$25 · register at mcgp.link/fundraiser2027", place: "MCGP", desc: "With Imam Yousef Bakeer and keynote speaker Dr. Altaf Hussain." }
  ]
};
