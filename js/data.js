// THRESHOLD — static data: places, backgrounds, attributes, skills.
// All 0–100 place parameters are MODEL ASSUMPTIONS for this scenario simulation,
// not published statistics. Coordinates are real.
window.SG = window.SG || {};
(function (SG) {
  'use strict';

  SG.STATS = [
    { id: 'body', name: 'Body', desc: 'Fitness, endurance, physical risk' },
    { id: 'mind', name: 'Mind', desc: 'Reasoning, learning speed, judgment' },
    { id: 'tech', name: 'Tech', desc: 'Fluency with machines and software' },
    { id: 'social', name: 'Social', desc: 'Persuasion, trust, reading people' },
    { id: 'grit', name: 'Grit', desc: 'Composure under pressure, adaptability' },
    { id: 'craft', name: 'Craft', desc: 'Hands-on making, fixing, growing' }
  ];

  SG.SKILLS = [
    { id: 'ai', name: 'AI Operations', stat: 'tech', desc: 'Directing, evaluating and securing AI systems' },
    { id: 'software', name: 'Software', stat: 'tech', desc: 'Building and debugging code and data systems' },
    { id: 'hardware', name: 'Electronics & Robotics', stat: 'craft', desc: 'Power, sensors, machines, repair' },
    { id: 'medicine', name: 'Medicine', stat: 'mind', desc: 'Clinical care, biology, triage' },
    { id: 'agri', name: 'Food & Agriculture', stat: 'craft', desc: 'Growing, preserving, soil and water' },
    { id: 'trades', name: 'Building Trades', stat: 'craft', desc: 'Electrical, plumbing, construction, mechanics' },
    { id: 'finance', name: 'Finance', stat: 'mind', desc: 'Markets, risk, ownership structures' },
    { id: 'law', name: 'Law & Policy', stat: 'mind', desc: 'Rules, rights, institutions, procedure' },
    { id: 'security', name: 'Security', stat: 'body', desc: 'Physical and digital threat handling' },
    { id: 'persuasion', name: 'Negotiation', stat: 'social', desc: 'Bargaining, organizing, de-escalation' },
    { id: 'care', name: 'Teaching & Care', stat: 'social', desc: 'Raising, teaching, nursing, tending people' },
    { id: 'survival', name: 'Fieldcraft', stat: 'body', desc: 'Getting by without infrastructure' },
    { id: 'media', name: 'Media', stat: 'social', desc: 'Storytelling, verification, reach' }
  ];

  // exposure: share of the role that general AI can absorb. phys: displaced by robotics (later) rather than software.
  SG.BACKGROUNDS = [
    { id: 'swe', name: 'Software engineer', job: 'Software engineer', expo: 0.8, income: 3, skill: 'software', desc: 'High pay today. Squarely in the path of code-writing systems.' },
    { id: 'ml', name: 'AI researcher', job: 'ML engineer', expo: 0.5, income: 4, skill: 'ai', flag: 'insider', desc: 'You work on the systems themselves. Inside view, inside pressure.' },
    { id: 'nurse', name: 'Nurse / clinician', job: 'Clinical nurse', expo: 0.3, income: 2, skill: 'medicine', phys: true, desc: 'Hands, judgment and presence. Hard to automate until robots can do bedside work.' },
    { id: 'trade', name: 'Electrician / trades', job: 'Electrician', expo: 0.3, income: 2, skill: 'trades', phys: true, desc: 'Data centers need you now. Humanoid robots come later.' },
    { id: 'teacher', name: 'Teacher', job: 'Teacher', expo: 0.55, income: 1.5, skill: 'care', desc: 'AI tutors are patient and free. Children still need adults.' },
    { id: 'farmer', name: 'Farmer / grower', job: 'Farmer', expo: 0.35, income: 1.5, skill: 'agri', phys: true, desc: 'You make food. Margins are thin; the land is real.' },
    { id: 'driver', name: 'Logistics / driver', job: 'Freight driver', expo: 0.8, income: 1.5, skill: 'trades', phys: true, early: true, desc: 'Autonomous fleets are already on some roads.' },
    { id: 'analyst', name: 'Finance / analyst', job: 'Financial analyst', expo: 0.85, income: 3.5, skill: 'finance', desc: 'Well paid, screen-bound, and highly automatable.' },
    { id: 'civil', name: 'Civil servant', job: 'Policy officer', expo: 0.5, income: 2, skill: 'law', desc: 'Slow institutions are a shelter and a lever.' },
    { id: 'artist', name: 'Artist / media maker', job: 'Media producer', expo: 0.7, income: 1, skill: 'media', desc: 'Generated content is infinite. An audience that knows you is not.' },
    { id: 'owner', name: 'Small business owner', job: 'Shop owner', expo: 0.45, income: 2.5, skill: 'persuasion', desc: 'You own something. You also carry all of its risk.' },
    { id: 'guard', name: 'Security / military', job: 'Security specialist', expo: 0.4, income: 2, skill: 'security', phys: true, desc: 'Trained for bad days. Drones are changing your trade too.' },
    { id: 'admin', name: 'Office / support staff', job: 'Operations coordinator', expo: 0.95, income: 1.5, skill: 'persuasion', desc: 'The first roles AI agents replace wholesale.' },
    { id: 'student', name: 'Student', job: 'Student', expo: 0.6, income: -0.5, skill: null, extraSkills: 1, desc: 'No income yet, no sunk costs either. One extra skill pick.' }
  ];

  SG.CIRCUMSTANCES = [
    { id: 'thin', name: 'Precarious', money: 2, pts: 30, desc: '2 months of savings. Hardship taught you things: 3 extra attribute points.' },
    { id: 'stable', name: 'Stable', money: 6, pts: 27, desc: '6 months of savings. Standard 27 attribute points.' },
    { id: 'rich', name: 'Affluent', money: 18, pts: 24, desc: '18 months of savings. Comfort cost you some edge: 3 fewer points.' }
  ];

  SG.FAMILY = [
    { id: 'solo', name: 'On your own', word: '', desc: 'Lowest costs, nobody to lose, nobody to lean on.' },
    { id: 'partner', name: 'Partner', word: 'your partner', desc: 'Shared costs and a second income. Someone else gets a vote.' },
    { id: 'kids', name: 'Partner and a daughter', word: 'your daughter', desc: 'Higher costs. Every choice is also about her future.' },
    { id: 'elder', name: 'Caring for your mother', word: 'your mother', desc: 'Higher costs and a health clock that is not yours.' }
  ];

  SG.SETTINGS = [
    { id: 'urban', name: 'Urban core', cost: 0, access: 0, infra: 0, stab: 0, res: 0, desc: 'Best access and services. First to feel unrest.' },
    { id: 'town', name: 'Suburb / small city', cost: -15, access: -8, infra: -5, stab: 3, res: 5, desc: 'Cheaper and calmer. Slower to get new things.' },
    { id: 'rural', name: 'Rural', cost: -35, access: -22, infra: -15, stab: 7, res: 15, desc: 'Cheapest and most self-reliant. Furthest from care and capital.' }
  ];

  // net: safety net. infra: grid/health/transport. access: frontier-AI access. liberty: civil liberties.
  // stab: local stability offset. climate: climate hazard. cost: cost of living. geo: exposure to great-power conflict.
  const C = (id, name, country, lat, lon, net, infra, access, liberty, stab, climate, cost, geo) =>
    ({ id, name, country, lat, lon, net, infra, access, liberty, stab, climate, cost, geo });
  SG.CITIES = [
    C('sf', 'San Francisco', 'United States', 37.77, -122.42, 35, 78, 95, 80, 0, 45, 95, 20),
    C('austin', 'Austin', 'United States', 30.27, -97.74, 30, 72, 85, 78, 2, 55, 65, 15),
    C('nyc', 'New York', 'United States', 40.71, -74.01, 42, 75, 88, 80, 0, 45, 92, 25),
    C('toronto', 'Toronto', 'Canada', 43.65, -79.38, 60, 80, 82, 85, 6, 25, 78, 10),
    C('cdmx', 'Mexico City', 'Mexico', 19.43, -99.13, 30, 55, 55, 60, -6, 50, 40, 15),
    C('saopaulo', 'São Paulo', 'Brazil', -23.55, -46.63, 38, 55, 55, 65, -6, 45, 42, 8),
    C('ba', 'Buenos Aires', 'Argentina', -34.6, -58.38, 40, 55, 50, 70, -8, 30, 35, 5),
    C('london', 'London', 'United Kingdom', 51.51, -0.13, 62, 80, 85, 82, 4, 25, 90, 20),
    C('berlin', 'Berlin', 'Germany', 52.52, 13.4, 75, 82, 72, 85, 6, 22, 68, 25),
    C('stockholm', 'Stockholm', 'Sweden', 59.33, 18.07, 85, 88, 78, 90, 10, 12, 75, 22),
    C('warsaw', 'Warsaw', 'Poland', 52.23, 21.01, 60, 72, 65, 75, 4, 20, 50, 40),
    C('istanbul', 'Istanbul', 'Türkiye', 41.01, 28.98, 40, 62, 55, 40, -6, 45, 42, 40),
    C('moscow', 'Moscow', 'Russia', 55.76, 37.62, 45, 68, 45, 15, -2, 15, 50, 60),
    C('cairo', 'Cairo', 'Egypt', 30.04, 31.24, 22, 45, 38, 22, -10, 75, 25, 40),
    C('lagos', 'Lagos', 'Nigeria', 6.52, 3.38, 10, 30, 35, 50, -12, 70, 28, 25),
    C('nairobi', 'Nairobi', 'Kenya', -1.29, 36.82, 15, 40, 45, 55, -8, 50, 28, 20),
    C('joburg', 'Johannesburg', 'South Africa', -26.2, 28.05, 30, 42, 48, 70, -10, 45, 35, 8),
    C('dubai', 'Dubai', 'United Arab Emirates', 25.2, 55.27, 30, 90, 80, 25, 6, 85, 80, 45),
    C('mumbai', 'Mumbai', 'India', 19.08, 72.88, 18, 45, 58, 60, -4, 80, 35, 30),
    C('bengaluru', 'Bengaluru', 'India', 12.97, 77.59, 18, 50, 72, 60, -2, 60, 32, 20),
    C('singapore', 'Singapore', 'Singapore', 1.35, 103.82, 55, 96, 90, 45, 12, 60, 92, 30),
    C('jakarta', 'Jakarta', 'Indonesia', -6.21, 106.85, 22, 45, 50, 58, -4, 85, 30, 20),
    C('shenzhen', 'Shenzhen', 'China', 22.54, 114.06, 45, 90, 82, 12, 8, 55, 60, 50),
    C('beijing', 'Beijing', 'China', 39.9, 116.41, 45, 88, 85, 8, 8, 45, 62, 50),
    C('taipei', 'Taipei', 'Taiwan', 25.03, 121.57, 60, 88, 85, 88, 6, 50, 60, 85),
    C('seoul', 'Seoul', 'South Korea', 37.57, 126.98, 55, 94, 90, 80, 4, 30, 72, 65),
    C('tokyo', 'Tokyo', 'Japan', 35.68, 139.69, 65, 95, 85, 85, 10, 45, 75, 45),
    C('sydney', 'Sydney', 'Australia', -33.87, 151.21, 62, 82, 80, 85, 8, 50, 88, 12),
    C('auckland', 'Auckland', 'New Zealand', -36.85, 174.76, 65, 78, 72, 90, 12, 22, 75, 3),
    C('reykjavik', 'Reykjavík', 'Iceland', 64.15, -21.94, 82, 85, 70, 92, 14, 10, 82, 5)
  ];
  SG.cityById = id => SG.CITIES.find(c => c.id === id);

  SG.JOBS = {
    unemployed: { id: 'unemployed', title: 'Unemployed', income: 0, expo: 0 },
    gig: { id: 'gig', title: 'Agent supervisor (gig)', income: -2.5, expo: 0.7 },
    overseer: { id: 'overseer', title: 'Human-in-the-loop reviewer', income: 0.5, expo: 0.45 },
    operator: { id: 'operator', title: 'Independent agent operator', income: 3, expo: 0.35 },
    owner: { id: 'owner', title: 'Startup co-founder', income: 0.5, expo: 0.4 },
    insider: { id: 'insider', title: 'Frontier lab evaluator', income: 5, expo: 0.3 },
    robotech: { id: 'robotech', title: 'Robot fleet technician', income: 3, expo: 0.25 },
    indie: { id: 'indie', title: 'Human-made services', income: 1.5, expo: 0.2 },
    signoff: { id: 'signoff', title: 'Accountable professional', income: 2.5, expo: 0.25 },
    clinic: { id: 'clinic', title: 'Community clinic operator', income: 1.5, expo: 0.2 },
    coop: { id: 'coop', title: 'Robotics co-op member', income: 2, expo: 0.05 },
    offworld: { id: 'offworld', title: 'Orbital construction supervisor', income: 6, expo: 0.15 },
    steward: { id: 'steward', title: 'Stipend (post-work)', income: 0.5, expo: 0 }
  };

  // Traits shown on the character sheet.
  SG.TRAITS = {
    insider: 'Lab insider', community: 'Mutual-aid network', offgrid: 'Off-grid stake', union: 'Organized labor',
    companion: 'AI companion', surveilled: 'Fully enrolled', ghost: 'Low data footprint', dissident: 'Known dissident',
    flagged: 'Risk-flagged', whistleblower: 'Whistleblower', ownmodel: 'Runs own model', harbor: 'Sheltered an AI',
    longevity: 'Rejuvenation therapy', baseline: 'Unaugmented by choice', believer: 'Believer', militia: 'Militia ties',
    uploaded: 'Emulated mind', forked: 'Runs in parallel', kept: 'Kept', loyal: 'Attested loyal', unhoused: 'Unhoused',
    refugee: 'Displaced person', offworld: 'Off-world', estranged: 'Estranged', ubiLocal: 'Basic income enrolled',
    fluent: 'AI-fluent', screened: 'Medically screened', crime: 'Criminal record', provided: 'Provisioned', drifter: 'Lives in simulations',
    seeker: 'Contemplative practice', clear: 'Sees the seams', veiled: 'Wears the Veil', awake: 'Awake', witness: 'Answered the machine',
    fabricator: 'Home fabricator', treatyVoice: 'Treaty advocate', signoff: 'Licensed sign-off'
  };
})(window.SG);
