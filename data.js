/* ==========================================================================
   SafeShield — Educational Content Dataset (Students, Senior Citizens & All)
   ========================================================================== */

window.SAFESHIELD_DATA = {
  audienceContent: {
    all: {
      badge: "All Tracks",
      title: "Stay One Step Ahead of Online Scams.",
      subtitle:
        "Clear, practical training designed for students and senior citizens. Learn how digital fraud works, practice spotting fake messages safely, and protect your accounts in minutes.",
      nextTip:
        "Start with the interactive 'Spot the Scam' simulator to test your instincts on real-world SMS and WhatsApp tricks."
    },
    student: {
      badge: "Students & Youth",
      title: "Protect Your Campus, Career & Social Accounts.",
      subtitle:
        "Tailored for college and school students: spot fake internship fees, scholarship phishing, part-time task scams, gaming skin traps, and social media hijacks.",
      nextTip:
        "Check 'Student & Job Scams' below and run a suspicious job or scholarship offer through the Message Checker."
    },
    senior: {
      badge: "Senior Citizens",
      title: "Bank, Pension & Family Safety Made Clear.",
      subtitle:
        "Designed for older adults: clear large-text guides to defeat fake KYC alerts, 'Digital Arrest' intimidation calls, pension scams, and tech-support traps.",
      nextTip:
        "Use A+ or A++ at the top for larger text, or press 'Listen' on any section to hear safety tips read aloud."
    }
  },

  scams: [
    {
      id: "upi-collect",
      title: "UPI Collect & QR Receive Fraud",
      category: "financial",
      audience: ["all", "senior", "student"],
      audienceLabel: "Students & Seniors",
      risk: "High Risk",
      summary:
        "Scammers trick you into scanning a QR code or approving a 'Collect Request' while claiming they are sending you a refund, OLX payment, or prize.",
      howItWorks:
        "Fraudsters send a payment request link or QR code and ask you to enter your UPI PIN to 'receive' money. In reality, entering your UPI PIN always authorizes money leaving your bank account.",
      example:
        "\"Sir, I am buying your old study table. Please scan this QR code and enter your UPI PIN so the ₹4,500 credits to your account.\"",
      redFlags: [
        "Anyone asking you to enter your UPI PIN to receive money or a refund.",
        "QR codes sent on WhatsApp labeled 'Receive Payment'.",
        "Buyer refuses cash or standard account number transfer and rushes you."
      ],
      whatToDo:
        "Decline the request immediately. Remember: receiving money never requires scanning a QR code or entering a PIN."
    },
    {
      id: "digital-arrest",
      title: "\"Digital Arrest\" & Fake Police Calls",
      category: "impersonation",
      audience: ["senior", "all"],
      audienceLabel: "Senior-Targeted",
      risk: "Critical Risk",
      summary:
        "Callers impersonate police, CBI, customs, or telecom officials on video calls, claiming your Aadhaar or parcel is tied to a crime unless you pay.",
      howItWorks:
        "They dress in fake uniforms, show forged arrest warrants, and keep victims isolated on Skype or WhatsApp video for hours ('digital arrest'), pressuring them to transfer savings into a 'verification account'.",
      example:
        "\"Your Courier Express parcel to Thailand contained illegal items. Stay on this video call and transfer ₹2,00,000 for verification or police will arrive in 30 minutes.\"",
      redFlags: [
        "Government or police officers demanding you stay on a live video call.",
        "Threats of immediate arrest unless you transfer money for 'verification'.",
        "Instructions not to tell family members or bank staff."
      ],
      whatToDo:
        "Hang up immediately. Real police and courts never conduct arrests over video calls or demand money to clear charges. Tell a family member and report to 1930."
    },
    {
      id: "fake-kyc",
      title: "Fake Bank KYC & SIM Block Alerts",
      category: "phishing",
      audience: ["senior", "all"],
      audienceLabel: "Senior-Targeted",
      risk: "High Risk",
      summary:
        "Urgent SMS or WhatsApp alerts warn that your bank account, electricity connection, or SIM card will be blocked tonight unless you click a link.",
      howItWorks:
        "The link opens a lookalike bank page that steals your net-banking password, card details, and OTP—or downloads a malicious APK file onto Android phones.",
      example:
        "\"Dear Customer, your Sample Bank KYC is suspended today. Click http://example-bank-kyc.invalid/update immediately to avoid account freeze.\"",
      redFlags: [
        "Shortened links or strange domains (.xyz, .top, .invalid, .info) instead of the bank's official domain.",
        "Extreme urgency ('blocked in 2 hours', 'tonight at 9 PM').",
        "Sent from a personal 10-digit mobile number instead of an official bank sender ID."
      ],
      whatToDo:
        "Never click links in urgent SMS alerts. Open your official bank app directly or call the helpline number printed on the back of your card."
    },
    {
      id: "internship-fee",
      title: "Fake Internship & Job Registration Fee",
      category: "student",
      audience: ["student", "all"],
      audienceLabel: "Student-Targeted",
      risk: "High Risk",
      summary:
        "Scammers post attractive work-from-home internships or campus jobs, then demand a 'security deposit', 'laptop fee', or 'certificate charge'.",
      howItWorks:
        "After a fake 5-minute chat interview or form, they send an offer letter with a stolen corporate logo and ask for ₹999–₹5,000 for onboarding, training kits, or ID verification.",
      example:
        "\"Congratulations! You are selected for TechCorp Remote Data Intern (₹25,000/month). Pay ₹1,499 refundable ID registration fee before 5 PM.\"",
      redFlags: [
        "Legitimate employers never ask candidates to pay money to get hired.",
        "Offer letter comes from a free webmail address rather than an official company domain.",
        "Selection happens with zero real interview."
      ],
      whatToDo:
        "Verify the opening directly on the company's official careers page or with your college placement cell. Never pay to apply or onboard."
    },
    {
      id: "task-scam",
      title: "Part-Time 'Like & Review' Task Scam",
      category: "student",
      audience: ["student", "all"],
      audienceLabel: "Student-Targeted",
      risk: "High Risk",
      summary:
        "Telegram or WhatsApp recruiters pay ₹150–₹500 at first for liking videos or rating hotels, then lure students into 'prepaid VIP tasks' that steal large sums.",
      howItWorks:
        "Small initial payouts build trust. Next, they show a fake dashboard requiring you to deposit ₹5,000, ₹20,000, or more to 'unlock' bigger commissions—then freeze withdrawals.",
      example:
        "\"Earn ₹3,000 daily liking YouTube videos! Upgrade to Merchant Task Level 2 by depositing ₹10,000 to withdraw your ₹18,000 bonus.\"",
      redFlags: [
        "Any job asking you to deposit your own money to earn commission.",
        "Unsolicited WhatsApp/Telegram job invites promising easy daily cash.",
        "Moving conversations to private Telegram groups with fake 'payout screenshots'."
      ],
      whatToDo:
        "Stop engaging and block the group immediately. Never deposit money to unlock earnings."
    },
    {
      id: "scholarship-phishing",
      title: "Fake Scholarship & Exam Fee Portals",
      category: "student",
      audience: ["student"],
      audienceLabel: "Student-Targeted",
      risk: "Medium-High Risk",
      summary:
        "Clone websites mimic government scholarship portals or university admission fee pages to collect student IDs, bank info, and processing fees.",
      howItWorks:
        "Social media ads or forwarded WhatsApp messages promise guaranteed laptops or cash grants for students, leading to lookalike forms asking for Aadhaar, bank passbook, and UPI payment.",
      example:
        "\"PM Student Free Laptop & ₹15,000 Grant 2026: Apply on student-grant-sample.invalid before midnight!\"",
      redFlags: [
        "Non-official domain (official Indian govt portals end in .gov.in or .nic.in).",
        "Promises of guaranteed money or free gadgets for all students.",
        "Requests for upfront 'processing fee' via personal UPI ID."
      ],
      whatToDo:
        "Check scholarships only through your school/college notice board or official .gov.in / .edu portals."
    },
    {
      id: "tech-support",
      title: "Screen-Sharing & Tech Support Trap",
      category: "impersonation",
      audience: ["senior", "all"],
      audienceLabel: "Senior-Targeted",
      risk: "Critical Risk",
      summary:
        "Fake customer-care numbers found on Google Maps or pop-ups ask you to install AnyDesk, TeamViewer, or QuickSupport so they can 'fix' a refund or pension issue.",
      howItWorks:
        "Once you share the 9-digit screen-sharing code, the scammer sees your screen, watches you enter passwords or PINs, or silently initiates bank transfers.",
      example:
        "\"To process your airline refund, please install AnyDesk from the Play Store and tell me the 9-digit code on your screen.\"",
      redFlags: [
        "Customer care agent asking you to download AnyDesk, TeamViewer, RustDesk, or QuickSupport.",
        "Searching helpline numbers from random ads instead of the official app/website.",
        "Asking you to log into net banking while they watch your screen."
      ],
      whatToDo:
        "Never install screen-sharing apps for strangers. Uninstall the app immediately and change your banking password if you shared access."
    },
    {
      id: "ai-voice-family",
      title: "AI Voice Clone & Family Emergency Scam",
      category: "impersonation",
      audience: ["senior", "all"],
      audienceLabel: "Senior-Targeted",
      risk: "High Risk",
      summary:
        "Scammers use short voice clips from social media to clone a grandchild's or relative's voice, calling seniors in panic asking for urgent hospital or bail money.",
      howItWorks:
        "Calling from an 'unknown number' with background noise, the cloned voice begs for immediate UPI transfer and asks you not to call their parents.",
      example:
        "\"Grandma, my phone broke and I met with a minor accident! Please send ₹35,000 to my friend's UPI right now, don't tell Mom!\"",
      redFlags: [
        "Unknown phone number paired with extreme panic and secrecy ('don't tell anyone').",
        "Request to transfer money to a stranger's account or buy gift cards.",
        "Refusal to answer a personal question or family safe word."
      ],
      whatToDo:
        "Hang up and call your family member directly on their saved phone number—or confirm with another relative using your family safe word."
    },
    {
      id: "sextortion-hijack",
      title: "Social Media Hijack & Video Blackmail",
      category: "student",
      audience: ["student", "all"],
      audienceLabel: "Students & Youth",
      risk: "High Risk",
      summary:
        "Strangers initiate friendly video calls or send 'Vote for my contest' links to steal Instagram/WhatsApp accounts, then threaten to share edited clips.",
      howItWorks:
        "Clicking a fake login link ('Help me win this college contest') steals your session, or an unknown WhatsApp video caller records your face beside explicit video and demands money.",
      example:
        "\"Hey, I need 1 vote in the campus photography contest! Log in with Instagram here to vote\" — followed by an account takeover.",
      redFlags: [
        "Unexpected video calls from unknown numbers late at night.",
        "Messages from hacked friends asking for your OTP or 'vote login' link.",
        "Threats demanding money to delete screenshots or videos."
      ],
      whatToDo:
        "Never pay blackmailers (paying leads to more demands). Enable 2FA on WhatsApp/Instagram, lock down privacy settings, block, and report to cybercrime.gov.in."
    },
    {
      id: "pension-investment",
      title: "Fake Pension Update & 'Guaranteed' Stock Tips",
      category: "financial",
      audience: ["senior", "all"],
      audienceLabel: "Senior-Targeted",
      risk: "High Risk",
      summary:
        "Fraudulent WhatsApp investment groups and fake pension officers promise doubled retirement returns or ask for OTPs to 'release life-certificate benefits'.",
      howItWorks:
        "Seniors are added to VIP stock/crypto groups showing fabricated profits, or called by someone knowing partial pension details who asks for an OTP to 'update Jeevan Pramaan / life certificate'.",
      example:
        "\"Join our SEBI-registered VIP Institutional Trading Group—guaranteed 40% monthly profit on retirement savings!\"",
      redFlags: [
        "Promises of guaranteed high returns with 'zero risk'.",
        "Requests to transfer investment funds to personal or shell-company bank accounts.",
        "Someone asking for an OTP to process pension or insurance maturity."
      ],
      whatToDo:
        "Verify any financial advisor on official regulator registries (such as SEBI) and handle pension updates only at your bank branch or official government portal."
    }
  ],

  simulatorScenarios: [
    {
      id: "sim-1",
      channel: "SMS",
      target: "Senior Citizens & Everyone",
      sender: "+91-98310-44218",
      subject: "",
      body:
        "URGENT: Your Bank Account & PAN KYC has expired today. Your debit card will be BLOCKED at 8:00 PM. Update immediately: http://bank-kyc-check.invalid/update",
      isScam: true,
      explanation:
        "This is a classic phishing SMS. Real banks do not send KYC links from personal 10-digit mobile numbers or use suspicious non-bank domains with countdown threats.",
      clues: [
        "Sender is a regular 10-digit mobile number (+91-98310...) instead of an official bank header.",
        "Suspicious domain 'bank-kyc-check.invalid' is not an official bank website.",
        "Uses fear and a fake deadline ('BLOCKED at 8:00 PM') to make you rush."
      ]
    },
    {
      id: "sim-2",
      channel: "WhatsApp",
      target: "Students & Job Seekers",
      sender: "HR Priya (Campus Hiring)",
      subject: "",
      body:
        "Hello! Your resume was shortlisted for a Remote Software & Data Intern role (Stipend ₹22,000/month). No interview required! To receive your offer letter and company laptop, please pay a refundable ₹1,250 verification fee via UPI to hr-onboarding@exampleupi within 2 hours.",
      isScam: true,
      explanation:
        "This is a fake internship fee scam. Legitimate companies never skip interviews and never ask candidates to pay a fee to get hired or receive a laptop.",
      clues: [
        "Promises high pay with 'No interview required'.",
        "Asks for an upfront ₹1,250 payment to a personal-looking UPI handle.",
        "Creates a 2-hour rush so you won't verify with your college placement cell."
      ]
    },
    {
      id: "sim-3",
      channel: "SMS",
      target: "Everyone",
      sender: "EXMBNK",
      subject: "",
      body:
        "Info: Your Credit Card statement for Nov 2026 is generated. Total due: Rs. 4,210.00. Due date: 18 Dec 2026. View in the official ExampleBank Mobile App. Never share OTP/PIN with anyone.",
      isScam: false,
      explanation:
        "This is a safe, standard informational alert. Notice it does NOT include a suspicious login link, does NOT ask for an OTP or immediate transfer, and tells you to use the official app directly.",
      clues: [
        "No external clickable phishing link—directs you to open the official app yourself.",
        "No panic or threat of instant account closure.",
        "Reminds you never to share your OTP or PIN."
      ]
    },
    {
      id: "sim-4",
      channel: "Phone / Video Call Script",
      target: "Senior Citizens",
      sender: "Unknown Number (Caller ID: 'Crime Branch')",
      subject: "",
      body:
        "\"This is Inspector Verma from Narcotics & Cyber Cell. A parcel in your name with illegal passports was seized at Mumbai Airport. Do NOT disconnect this video call and do NOT inform your family—you are under Digital Arrest. Transfer ₹1,50,000 to our RBI safe-custody account for clearance.\"",
      isScam: true,
      explanation:
        "This is a 'Digital Arrest' impersonation scam. Law enforcement never arrests people over video calls, never tells you to hide from family, and never asks for money transfers to prove innocence.",
      clues: [
        "Claims you are under 'Digital Arrest' on a video call (no such legal procedure exists).",
        "Orders secrecy ('do NOT inform your family') so nobody can warn you.",
        "Demands a money transfer to a 'safe-custody account' for clearance."
      ]
    },
    {
      id: "sim-5",
      channel: "Email",
      target: "Students",
      sender: "support@university-portal-help.com",
      subject: "Action Required: Student Email Storage Full",
      body:
        "Dear Student,\nYour university email has reached 99% capacity. All assignments and exam admit cards will bounce today. Click below to confirm your student password and keep your account active:\nhttps://campus-portal-sample.invalid/check",
      isScam: true,
      explanation:
        "This is a credential-harvesting phishing email aimed at stealing university logins. Look closely at both the sender domain and the external destination URL.",
      clues: [
        "Sender uses a generic external domain ('university-portal-help.com'), not your real college '.edu' or '.ac.in' domain.",
        "Destination link points to 'campus-portal-sample.invalid', not your real college portal.",
        "Threatens exam admit cards bouncing today to create panic."
      ]
    },
    {
      id: "sim-6",
      channel: "WhatsApp",
      target: "Everyone",
      sender: "Buyer — Marketplace",
      subject: "",
      body:
        "Hi, I want to buy your used bicycle for ₹3,500. I am sending you a payment request of ₹3,500—just tap 'Accept' and enter your UPI PIN so the money enters your bank immediately!",
      isScam: true,
      explanation:
        "This is a UPI Collect Request fraud. Entering your UPI PIN always DEDUCTS money from your bank account—it never adds money.",
      clues: [
        "Buyer asks you to enter your UPI PIN to 'receive' payment.",
        "Sends a 'Collect / Pay' prompt instead of a normal incoming transfer."
      ]
    }
  ],

  checkerSamples: {
    kyc:
      "Dear Customer, your Sample Bank KYC is expired! Update now at http://example-bank-kyc.invalid/update within 2 hours or your bank account and debit card will be blocked. Share OTP to confirm.",
    job:
      "Congrats! Selected for TechCorp Remote Intern Rs 30,000/month. Pay Rs 1,499 refundable registration fee via UPI to hr-team@exampleupi immediately. Limited slots!",
    support:
      "Your electricity bill is unpaid and power will be disconnected tonight. Call 9876501234 and install AnyDesk QuickSupport so our officer can verify your payment.",
    safe:
      "Your monthly bank e-statement is ready. Please log in to the official bank app on your phone to view it. We never ask for your PIN, CVV, or OTP."
  },

  checklistGroups: [
    {
      groupTitle: "1. Passwords & Account Locks",
      items: [
        {
          id: "chk-2fa",
          title: "Turn on 2-Factor Authentication (2FA)",
          desc: "Enabled on primary email, banking, WhatsApp (Two-Step Verification PIN), and social media."
        },
        {
          id: "chk-unique-pw",
          title: "Use strong, unique passphrases",
          desc: "Never reuse your bank or email password on shopping, gaming, or college quiz sites."
        },
        {
          id: "chk-sim-lock",
          title: "Lock your phone & SIM",
          desc: "Use a screen lock PIN/biometric and never leave banking apps logged in on shared devices."
        }
      ]
    },
    {
      groupTitle: "2. Banking, UPI & Money Habits",
      items: [
        {
          id: "chk-pin-rule",
          title: "Follow the 'PIN = Pay Out' rule",
          desc: "Remember that UPI PIN, ATM PIN, and OTP are never needed to receive money or refunds."
        },
        {
          id: "chk-limits",
          title: "Set daily card & UPI transaction limits",
          desc: "Keep daily online/international limits low in your bank app and raise them only when needed."
        },
        {
          id: "chk-alerts",
          title: "Enable instant SMS/app alerts",
          desc: "Review bank statements weekly so unauthorized charges are spotted immediately."
        }
      ]
    },
    {
      groupTitle: "3. Links, Calls & Privacy",
      items: [
        {
          id: "chk-verify-url",
          title: "Type official websites yourself",
          desc: "Avoid clicking login links inside SMS, WhatsApp forwards, or sponsored Google ads."
        },
        {
          id: "chk-no-remote",
          title: "Refuse remote-access apps for strangers",
          desc: "Never install AnyDesk, TeamViewer, or APK files sent over WhatsApp or phone calls."
        },
        {
          id: "chk-social-privacy",
          title: "Set social profiles & WhatsApp groups to private",
          desc: "Restrict who can add you to WhatsApp groups or view your photos/voice clips (prevents cloning & blackmail)."
        },
        {
          id: "chk-safe-word",
          title: "Agree on a Family Safe Word",
          desc: "Pick a secret phrase with parents, grandparents, or children to verify urgent phone emergencies."
        }
      ]
    }
  ],

  quizQuestions: [
    {
      audience: "Everyone",
      question:
        "You sell an old textbook online. The buyer sends a QR code and says: 'Scan this and enter your UPI PIN to receive ₹800.' What should you do?",
      options: [
        "Scan the code and enter the PIN quickly before it expires",
        "Refuse and cancel—entering a UPI PIN only sends money OUT of your account",
        "Enter a wrong PIN first to test if it is real",
        "Share your bank OTP instead of scanning"
      ],
      correctIndex: 1,
      explanation:
        "Correct! You never scan a QR code or enter your UPI PIN to receive money. Entering a PIN always authorizes a deduction."
    },
    {
      audience: "Senior Citizens",
      question:
        "Someone calls on WhatsApp video wearing a police uniform, claiming your Aadhaar is linked to a crime and ordering you to stay on video ('Digital Arrest') and transfer money. What is the safest action?",
      options: [
        "Stay on the call so you don't look guilty",
        "Transfer a small amount first to verify",
        "Hang up immediately, do not pay, tell a trusted family member, and report to 1930",
        "Send a photo of your Aadhaar and PAN to clear your name"
      ],
      correctIndex: 2,
      explanation:
        "Police and government agencies never conduct 'Digital Arrests' on video calls or ask for money transfers. Hang up and verify."
    },
    {
      audience: "Students",
      question:
        "A recruiter on WhatsApp offers a ₹25,000/month remote internship with no interview, asking only for a ₹999 'refundable registration fee'. What is this?",
      options: [
        "A standard corporate onboarding process",
        "A fake job/internship fee scam—real companies never charge candidates to get hired",
        "Safe as long as they send an offer letter PDF",
        "Safe if you pay using a credit card"
      ],
      correctIndex: 1,
      explanation:
        "Scammers copy company logos onto fake offer letters to steal 'registration' or 'laptop' fees. Real employers pay you; you don't pay them."
    },
    {
      audience: "Senior Citizens",
      question:
        "You call a customer care number you found at the top of a web search for a refund, and the agent asks you to install 'AnyDesk' and read out the 9-digit code. What should you do?",
      options: [
        "Install AnyDesk so they can help faster",
        "Hang up immediately—never give a stranger remote access to your phone or computer",
        "Give them the code but cover your eyes",
        "Ask them for their employee ID first and then share the code"
      ],
      correctIndex: 1,
      explanation:
        "Scammers buy fake customer-care ads and use screen-sharing apps like AnyDesk or TeamViewer to view your screen and steal banking access."
    },
    {
      audience: "Students",
      question:
        "A friend's Instagram account messages you: 'Hey, vote for me in this college contest, just log in on this link!' What could this be?",
      options: [
        "A harmless college poll",
        "Likely a hacked friend's account spreading a phishing link to steal your Instagram login too",
        "An official Instagram feature",
        "Safe if the link uses https://"
      ],
      correctIndex: 1,
      explanation:
        "Note that even scam sites can have 'https://' (a padlock). Never log into Instagram/Google on a third-party link sent in DMs; contact your friend separately first."
    },
    {
      audience: "Everyone",
      question:
        "Which website address is most likely the genuine portal for an Indian government scholarship?",
      options: [
        "http://free-laptop-grant.invalid",
        "https://grant-apply-sample.invalid",
        "https://scholarships.gov.in",
        "http://scholarship-blog.invalid"
      ],
      correctIndex: 2,
      explanation:
        "Official Indian government portals use '.gov.in' or '.nic.in'. Watch out for lookalike words placed before '.com', '.xyz', or '.blogspot.com'."
    },
    {
      audience: "Senior Citizens",
      question:
        "Someone claiming to be your grandchild calls from an unknown number sounding panicked, asking for urgent hospital money and saying 'Please don't tell Mom or Dad.' How do you verify?",
      options: [
        "Send the money immediately because it sounded like their voice",
        "Hang up and call your grandchild's real saved phone number or ask for your Family Safe Word",
        "Ask the caller to promise they aren't lying",
        "Transfer half the money now"
      ],
      correctIndex: 1,
      explanation:
        "AI voice cloning can mimic voices from short social media clips. Always hang up and verify directly on their known saved number or use a family safe word."
    },
    {
      audience: "Everyone",
      question:
        "If someone falls victim to an online financial scam and loses money, what is the smartest first step?",
      options: [
        "Wait 2–3 days to see if the money comes back",
        "Click a 'refund recovery agent' ad on social media",
        "Immediately freeze cards/UPI with the bank and report to the cybercrime helpline (1930 / cybercrime.gov.in) with transaction details",
        "Delete all messages and uninstall the bank app"
      ],
      correctIndex: 2,
      explanation:
        "Speed matters! Calling your bank and reporting to 1930 (or your national cybercrime portal) within the first hour gives authorities the best chance to freeze the scammer's account. Also beware of fake 'recovery agents' who scam victims twice."
    }
  ]
};
