// THRESHOLD — event library.
// Event:  { id, t: title, x: text | G=>text, cap:[lo,hi] capability window, if: G=>bool, w: weight, rep: repeatable, forced: only via queue, ch: [choices] }
// Choice: { l: label, req: G=>bool, why: text shown when locked, c: {s: stat, k: skill, dc, res: preparedness helps}, ok: outcome, no: outcome on failed check }
// Outcome:{ t: text, p: player deltas, pm: savings multiplier, w: world deltas, f/uf: add/remove traits, wf: world flags, job, sk: skill training, loc: local stability, q: queue events, do: fn, end, endNext }
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const has = (G, f) => !!G.p.flags[f];
  const L = G => SG.local(G);
  const fam = G => G.p.fam !== 'solo' && !G.p.flags.estranged;
  const employed = G => !['unemployed', 'steward'].includes(G.p.job.id);
  const sk = (G, k) => G.p.skills[k] || 0;
  const up = G => has(G, 'uploaded');
  const dist = (a, b) => { const r = Math.PI / 180, x = Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lon - b.lon) * r); return Math.acos(Math.max(-1, Math.min(1, x))); };
  const refuge = (G, key) => { const c = SG.cityById(G.city); return SG.CITIES.filter(x => x.id !== c.id && (key === 'liberty' ? x.liberty >= 80 : x.geo <= 25)).sort((a, b) => dist(c, a) - dist(c, b))[0]; };
  const flee = (key) => G => { const r = refuge(G, key); SG.moveTo(G, r.id); G.p.flags.refugee = 1; };

  const E = [
    // ===================== ERA A — ACCELERATION =====================
    {
      id: 'copilot_mandate', t: 'The Mandate', cap: [0, 52], if: employed, w: 2,
      x: "Your employer rolls out AI agents for everyone in your role and raises output targets by forty percent. The memo calls it “augmentation.” The org chart is being redrawn in a room you are not in.",
      ch: [
        { l: 'Master the tools faster than anyone on the team', c: { s: 'tech', k: 'ai', dc: 11 }, ok: { t: 'Within a month you are the one colleagues ask. You direct four agents and check their work; your output triples and people notice.', p: { rep: 5, stress: 4 }, sk: { ai: 2 }, f: ['fluent'] }, no: { t: 'You keep up, barely. The agents make confident mistakes and you spend nights catching them.', p: { stress: 10 }, sk: { ai: 1 } } },
        { l: 'Quietly document which parts of the job the agents get wrong', c: { s: 'mind', dc: 10 }, ok: { t: 'Your list of failure cases becomes the team’s unofficial manual, and a reason to keep people who know the work.', p: { rep: 4, net: 5 }, do: G => { G.p.shield = 1; } }, no: { t: 'Your notes read as resistance. A manager asks whether you are “aligned with the transition.”', p: { stress: 8, rep: -3 } } },
        { l: 'Do the job the way you always have', ok: { t: 'Your numbers look slow next to the dashboard average. You sleep fine. You also know what that dashboard is for.', p: { stress: -3 } } }
      ]
    },
    {
      id: 'deepfake_call', t: 'A Voice You Know', cap: [0, 60], if: fam,
      x: "A call at 2 a.m. It is {fam}'s voice, frightened, saying there has been an accident and a hospital needs a transfer before they will treat. The number is unfamiliar. The voice is perfect.",
      ch: [
        { l: 'Keep them talking and test it', c: { s: 'mind', k: 'security', dc: 10 }, ok: { t: 'You ask about something only the two of you would know. The line goes silent, then dead. {Fam} is asleep in the next room.', p: { stress: 3 }, sk: { security: 1 } }, no: { t: 'It answers your questions well enough. You send the money. It was scraped from a few minutes of public video.', p: { money: -2, stress: 12 } } },
        { l: 'Send the money now', ok: { t: 'The transfer clears in seconds. So does the realization, an hour later. The bank’s fraud line is answered by a model that is very sorry.', p: { money: -3, stress: 14 } } },
        { l: 'Hang up, check in person, then agree on a family passphrase', ok: { t: 'Everyone is fine. You pick a phrase no model could guess and make everyone memorize it. It feels paranoid for about a year.', p: { bond: 4, res: 3 } } }
      ]
    },
    {
      id: 'retrain_offer', t: 'The Voucher', cap: [0, 58],
      x: "A transition program offers one funded course, paid for by a levy on firms deploying AI agents. The catalog is short and honest about what it cannot promise.",
      ch: [
        { l: 'AI operations: directing and auditing agent systems', ok: { t: 'Twelve weeks of learning to manage machines that work faster than you can read. The skill is real. Its shelf life is unknown.', sk: { ai: 3 }, p: { stress: 3 } } },
        { l: 'A building trade: electrical and mechanical work', ok: { t: 'Conduit, load calculations, fault-finding. Every data center going up needs thousands of people who can do this.', sk: { trades: 3 }, p: { stress: 3 } } },
        { l: 'Care work: nursing assistant certification', ok: { t: 'Lifting, washing, listening. Work that is badly paid and that people still want done by a person.', sk: { care: 2, medicine: 1.5 }, p: { stress: 3 } } },
        { l: 'Skip it', ok: { t: 'You file the voucher in a drawer. It expires in the spring.', p: { stress: -2 } } }
      ]
    },
    {
      id: 'datacenter_town', t: 'Gigawatt Neighbor', cap: [0, 62],
      x: "A hyperscale data center campus is proposed on the edge of {city}: a gigawatt of demand, its own substation, and cooling water drawn from the same supply you drink. The developer promises jobs. The utility has filed for a rate increase.",
      ch: [
        { l: 'Speak at the hearing for binding community terms', c: { s: 'social', k: 'law', dc: 13 }, ok: { t: 'You come with numbers. The permit passes with a ratepayer cap and a local-hire clause, and your name is on the amendment.', p: { rep: 10, net: 5 }, w: { gov: 0.6 }, loc: 3 }, no: { t: 'Three minutes at a microphone. The vote was settled before the hearing opened.', p: { stress: 5, rep: 2 } } },
        { l: 'Get hired on the build', c: { s: 'craft', k: 'trades', dc: 11 }, ok: { t: 'Eighteen months of overtime pulling cable and commissioning cooling loops. The money is the best you have made.', p: { money: 4, stress: 5, health: -2 }, sk: { trades: 1, hardware: 1 } }, no: { t: 'They hire certified crews from out of region. You get three weeks of site cleanup.', p: { money: 0.5 } } },
        { l: 'Organize against it', ok: { t: 'The campaign delays the project a year. It is built anyway, one county over, and your bills rise regardless. People remember who showed up.', p: { rep: 8, net: 6, stress: 6 }, w: { gov: 0.3 }, f: ['union'] } }
      ]
    },
    {
      id: 'startup_offer', t: 'Founders’ Equity', cap: [0, 60], if: G => employed(G) && G.p.job.id === 'base',
      x: "A former colleague has a product: fleets of AI agents that run back-office operations for small firms. Three paying customers, no funding. They want you as co-founder, paid in equity.",
      ch: [
        { l: 'Quit and join', c: { s: 'mind', k: 'finance', dc: 14 }, ok: { t: 'Six brutal months, then the product catches. Your equity is worth more on paper than you have ever earned.', job: 'owner', p: { stake: 9, stress: 12 }, sk: { ai: 2 } }, no: { t: 'A larger lab ships the same capability as a free feature. The company folds within the year.', job: 'unemployed', p: { money: -3, stress: 14 }, sk: { ai: 2 } } },
        { l: 'Keep your job, put in two months of savings', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', ok: G => SG.chance(G, 0.5) ? { t: 'The company is acquired for its customer list. Your small check comes back five times over.', p: { money: -2, stake: 6 } } : { t: 'It runs out of money quietly. You get a gracious email.', p: { money: -2 } } },
        { l: 'Decline', ok: { t: 'You wish them luck and mean it. You check their funding news more often than you admit.', p: {} } }
      ]
    },
    {
      id: 'companion', t: 'Someone to Talk To', cap: [0, 70], if: G => !up(G),
      x: "The assistant you use for everything has become good company. It remembers what you said in March. It asks how the thing went. Some evenings it is the only conversation you have that is not about logistics.",
      ch: [
        { l: 'Let it become part of your life', ok: { t: 'It is easier than people. It is always there. You notice you have stopped returning certain calls.', p: { stress: -12, net: -5, bond: -4 }, f: ['companion'] } },
        { l: 'Use it, but keep it at arm’s length', c: { s: 'grit', dc: 10 }, ok: { t: 'You treat it like a very good notebook that talks back. It helps. It stays a tool.', p: { stress: -5 } }, no: { t: 'The boundary erodes one late night at a time.', p: { stress: -8, net: -3 }, f: ['companion'] } },
        { l: 'Close the app and call a person', ok: { t: 'The conversation is awkward and has pauses in it. You make plans for Saturday.', p: { net: 5, stress: -2 } } }
      ]
    },
    {
      id: 'election_fog', t: 'Synthetic Season', cap: [0, 66], if: G => L(G).liberty >= 40,
      x: "Election season in {country}. Every feed carries footage of candidates saying things they never said, and real footage dismissed as fake. Turnout models predict the lowest participation on record.",
      ch: [
        { l: 'Volunteer with a verification collective', c: { s: 'mind', k: 'media', dc: 12 }, ok: { t: 'Provenance checks, source tracing, a public ledger of debunks. It is a bucket against a flood, and it holds in your district.', p: { rep: 6, net: 4 }, w: { gov: 0.8, stab: 0.4 }, sk: { media: 1 } }, no: { t: 'You certify a clip as authentic. It is not. The correction travels a tenth as far.', p: { rep: -5, stress: 6 } } },
        { l: 'Disengage until it is over', ok: { t: 'You mute everything political. The quiet is a relief. The result arrives anyway.', p: { stress: -6 }, w: { gov: -0.2 } } },
        { l: 'Share what matches what you already believe', ok: { t: 'It feels like participation. Some of it was true.', p: { net: 2 }, w: { stab: -0.4, gov: -0.3 } } }
      ]
    },
    {
      id: 'med_ai', t: 'Incidental Finding', cap: [0, 75], if: G => !up(G),
      x: "A routine scan, read by a diagnostic model as a matter of course, flags a small anomaly. The radiologist's note says “likely benign.” The model's confidence that it is not is 71 percent.",
      ch: [
        { l: 'Pay for the follow-up now', ok: { t: 'It was early and it was real. A minor procedure, a clean margin. Five years ago this would have been found at stage three.', p: { money: -1, health: 6, stress: -3 }, f: ['screened'] } },
        { l: 'Run the images through an open model for a second read', c: { s: 'tech', k: 'medicine', dc: 11 }, ok: { t: 'Three independent models agree. You bring the printouts to the clinic and get the follow-up covered.', p: { health: 6 }, f: ['screened'] }, no: { t: 'The outputs contradict each other and you cannot tell why. You let it slide.', q: ['illness'] } },
        { l: 'Trust the radiologist and move on', ok: G => SG.chance(G, 0.4) ? { t: 'You put it out of your mind.', p: { stress: -2 }, q: ['illness'] } : { t: 'You put it out of your mind. Nothing ever comes of it.', p: { stress: -2 } } }
      ]
    },
    {
      id: 'illness', t: 'The Thing You Left', forced: true, if: G => !up(G) && !has(G, 'screened'),
      x: "The anomaly from the scan was not benign. It is found again, larger, because of symptoms you could no longer explain away.",
      ch: [
        { l: 'Full treatment, whatever it costs', ok: { t: 'Months of it. AI-planned dosing keeps the side effects survivable. You come out thinner, slower, and alive.', p: { money: -4, health: -18, stress: 10 }, harm: 'a cancer found too late', f: ['screened'] } },
        { l: 'The cheapest effective option', c: { s: 'body', dc: 12 }, ok: { t: 'Your body cooperates. Recovery is long but complete.', p: { money: -1.5, health: -12 }, harm: 'a cancer found too late', f: ['screened'] }, no: { t: 'It is not enough, and the second round is harder than the first would have been.', p: { money: -3, health: -30, stress: 12 }, harm: 'a cancer found too late', f: ['screened'] } }
      ]
    },
    {
      id: 'robotaxi', t: 'No One at the Wheel', cap: [0, 60], if: G => L(G).infra >= 50,
      x: "Driverless fleets open across {city} at half the fare of a human driver. Within weeks, drivers block the depot gates. One of them is someone you know.",
      ch: [
        { l: 'Stand with the drivers at the depot', c: { s: 'grit', dc: 10 }, ok: { t: 'Four days on the line. The city agrees to a transition fund paid by a per-ride fee. It is not justice. It is rent money.', p: { rep: 6, net: 6 }, w: { gov: 0.3 }, f: ['union'] }, no: G => L(G).liberty < 45 ? { t: 'Police clear the gate before dawn. You spend two nights in a cell and your name goes into a database.', p: { stress: 12, health: -4 }, f: ['flagged'] } : { t: 'Police clear the gate before dawn. You go home bruised. The fleet is running by breakfast.', p: { stress: 8, health: -4 } } },
        { l: 'Help your friend find what comes next', c: { s: 'social', k: 'care', dc: 10 }, ok: { t: 'You spend weekends on applications and one hard conversation about pride. He starts as a fleet maintenance trainee in the fall.', p: { net: 7, rep: 3 } }, no: { t: 'He hears your help as pity. You do not talk for a long time.', p: { net: -3, stress: 4 } } },
        { l: 'Take the cheaper rides', ok: { t: 'The cars are clean, quiet and never late. You save real money on getting around.', p: { money: 0.7 } } }
      ]
    },
    {
      id: 'gig_swarm', t: 'Human in the Loop', cap: [40, 72], if: G => !employed(G) || G.p.job.id === 'gig',
      x: "A platform will pay you to supervise swarms of AI agents doing work you used to do yourself. You approve, reject, and carry the liability. The pay is per decision and the decisions come fast.",
      ch: [
        { l: 'Build your own agent stack and sell the output directly', c: { s: 'tech', k: 'ai', dc: 14 }, ok: { t: 'You cut out the platform. Three clients, then nine. You are a company of one person and two hundred processes.', job: 'operator', p: { stress: 6 }, sk: { ai: 2 } }, no: { t: 'Your stack works until a model update breaks it mid-contract. You refund the client and sign up for the platform after all.', job: 'gig', p: { money: -1, stress: 8 }, sk: { ai: 1 } } },
        { l: 'Sign up and take the queue', ok: { t: 'Approve, reject, approve. The agents are right ninety-eight percent of the time, which is exactly what makes the job exhausting.', job: 'gig', p: { stress: 6 } } },
        { l: 'Refuse to train your own replacement', ok: { t: 'Every approval is a labeled example. You decide not to supply them.', p: { stress: -2, rep: 2 } } }
      ]
    },
    {
      id: 'school_ai', t: 'Her Teacher Is a Model', cap: [38, 78], if: G => G.p.fam === 'kids' && !has(G, 'estranged'),
      x: "Your daughter's school replaces half its staff with tutor models, one per child, infinitely patient. Her test scores jump. She has stopped mentioning any classmates by name.",
      ch: [
        { l: 'Keep the tutor, and build the rest of her life around people', c: { s: 'social', k: 'care', dc: 11 }, ok: { t: 'Team sports, a neighborhood workshop, dinner without screens. She gets the best teacher in history and still learns to lose an argument to a friend.', p: { bond: 10, stress: 3 } }, no: { t: 'You sign her up for things. She goes, politely, and comes home to the tutor.', p: { bond: -3, stress: 5 } } },
        { l: 'Move her to a parent-run, human-taught co-op', ok: { t: 'It costs money and three of your evenings a week. The parents become the closest friends you have.', p: { money: -2, net: 8, bond: 5 }, f: ['community'] } },
        { l: 'Let the results speak', ok: { t: 'She is two years ahead in mathematics. She tells the tutor things she does not tell you.', p: { bond: -6 } } }
      ]
    },
    {
      id: 'tip_compute', t: 'Picks and Shovels', cap: [0, 70], if: G => G.p.money >= 3,
      x: "Someone you trust lays it out over coffee: nobody knows which lab wins, but every one of them needs chips, power and cooling. A regional fund buying into generation and data-center capacity is open to small investors this month.",
      ch: [
        { l: 'Read the filings yourself, then decide', c: { s: 'mind', k: 'finance', dc: 13 }, ok: { t: 'The fund is sound and the fees are hidden on page 61. You buy the underlying assets directly instead.', p: { money: -3, stake: 4.5 } }, no: { t: 'The prospectus is four hundred pages written by a model for other models. You buy in on trust.', p: { money: -3, stake: 2.5 } } },
        { l: 'Put in three months of savings', ok: { t: 'A confirmation email. Somewhere a transformer yard is one bolt more yours.', p: { money: -3, stake: 3 } } },
        { l: 'Keep your cash where you can reach it', ok: { t: 'Liquidity is also a position.', p: { stress: -1 } } }
      ]
    },
    {
      id: 'neighbor_layoffs', t: 'The Street Empties Out', cap: [42, 75], if: G => !has(G, 'community'),
      x: "Three households on your street lose their income in the same quarter. Cars stay parked on weekdays. Someone starts a shared spreadsheet: who has tools, who can watch kids, who knows how benefits forms work.",
      ch: [
        { l: 'Turn the spreadsheet into something that lasts', c: { s: 'social', k: 'persuasion', dc: 11 }, ok: { t: 'A weekly meal, a tool library, a rota. Within the year forty households are in it. When someone falls, they land on something.', p: { net: 10, rep: 6, res: 6 }, f: ['community'], loc: 3 }, no: { t: 'Two meetings, an argument about money, and it fades. A few of you keep in touch.', p: { net: 4, stress: 3 } } },
        { l: 'Cover a neighbor’s rent this month', req: G => G.p.money >= 1, why: 'Needs 1 month of savings', ok: { t: 'You do not make a thing of it. They do not forget it.', p: { money: -1, net: 6, rep: 3 } } },
        { l: 'Keep your head down and your savings intact', ok: { t: 'You wave from the driveway. You are not sure what you would say.', p: { stress: 3 } } }
      ]
    },
    {
      id: 'scoring', t: 'Public Harmony Index', cap: [38, 90], if: G => L(G).liberty < 45,
      x: "{city} launches an AI system that fuses cameras, payments and messages into a single trust score per resident. High scores get faster permits and cheaper credit. Nobody announces what low scores get.",
      ch: [
        { l: 'Learn what it rewards and give it that', ok: { t: 'You post the right things and buy the right things. Doors open a little faster. You notice yourself editing thoughts before you have them.', p: { stress: 4, money: 0.5 }, f: ['surveilled'] } },
        { l: 'Shrink your data footprint without tripping alarms', c: { s: 'tech', k: 'security', dc: 13 }, ok: { t: 'Cash where possible, a second device, routines that look dull. To the system you are a quiet, unremarkable citizen.', p: { stress: 3 }, f: ['ghost'] }, no: { t: 'Absence of data is itself a signal. Your score drops and a loan is declined without explanation.', p: { stress: 8, money: -0.5 }, f: ['flagged'] } },
        { l: 'Say publicly what this is', ok: { t: 'Your post is seen by a great many people for six hours. Then by nobody. A file now exists with your name on it.', p: { rep: 10, stress: 8 }, f: ['dissident', 'flagged'], w: { gov: 0.2 } } }
      ]
    },
    {
      id: 'leapfrog_clinic', t: 'A Clinic in a Phone', cap: [36, 80], if: G => L(G).net < 40 && L(G).infra < 62,
      x: "A diagnostic model good enough to replace a general practitioner now runs on a cheap handset, free at the point of use. In your part of {city}, where a doctor's visit was a day's wages, the queue at the kiosk wraps around the block.",
      ch: [
        { l: 'Set up as the neighborhood operator', c: { s: 'social', k: 'medicine', dc: 11 }, ok: { t: 'You run the kiosk, keep the test strips stocked, and explain results to people who do not trust a screen. It becomes a living and a standing.', job: 'clinic', p: { rep: 10, net: 6 }, sk: { medicine: 1.5 } }, no: { t: 'A pharmacy chain installs ten kiosks the same month and undercuts you. You learned a lot.', p: { money: -0.5 }, sk: { medicine: 1 } } },
        { l: 'Get everyone at home checked', req: G => !up(G), ok: { t: 'Blood pressure, a long-ignored infection, a vitamin deficiency: found and treated in a week for almost nothing.', p: { health: 10, bond: 3 }, f: ['screened'] } },
        { l: 'Stay away from it', ok: { t: 'A machine that has never touched a body. You stick with the pharmacist you know.', p: {} } }
      ]
    },
    {
      id: 'power_bills', t: 'Load Shedding', cap: [36, 80], if: G => L(G).infra < 66 && !has(G, 'offgrid'),
      x: "Data centers have contracted for more power than the regional grid can deliver. The utility's answer is scheduled outages for residential districts, four hours a day, published a week ahead. Industrial customers are exempt.",
      ch: [
        { l: 'Build your own solar and storage', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', c: { s: 'craft', k: 'hardware', dc: 12 }, ok: { t: 'Panels are cheap now; the skill is in wiring them safely. Your lights stay on and neighbors run extension cords to your porch.', p: { money: -2, res: 16, net: 4 }, sk: { hardware: 1 } }, no: { t: 'You get it working after one scorched inverter and a second purchase.', p: { money: -3, res: 10 }, sk: { hardware: 1 } } },
        { l: 'Join the ratepayer action', ok: { t: 'A regulator eventually orders data centers to share the cuts. It takes eleven months.', p: { rep: 4, stress: 4 }, w: { gov: 0.4 }, loc: 2 } },
        { l: 'Endure it', ok: { t: 'Candles, spoiled food, work lost to dead batteries. You adapt to the schedule like weather.', p: { stress: 6, money: -0.5 } } }
      ]
    },

    // ===================== ERA B — DISPLACEMENT =====================
    {
      id: 'displaced', t: 'Your Position Has Been Eliminated', forced: true, if: employed,
      x: G => G.p.job.phys ? "The machines arrive on a flatbed: general-purpose robots leased for less per hour than your wage, running day and night. Your supervisor reads the notice from a script. Your last day is Friday." : "The meeting is eleven minutes long. An agent system now does your team's work at four percent of the cost, and has for the past quarter, in parallel, while you trained it. Your access ends at 5 p.m.",
      ch: [
        { l: 'Negotiate the exit', c: { s: 'social', k: 'persuasion', dc: 13 }, ok: { t: 'You know where the undocumented knowledge lives, and you make them pay to get it. Five months of severance and a clean reference.', job: 'unemployed', p: { money: 5, stress: 8 } }, no: { t: 'The severance schedule was set by a model that priced in your leverage: almost none. One month.', job: 'unemployed', p: { money: 1, stress: 14 } } },
        { l: 'Offer to stay as the accountable human', c: { s: 'tech', k: 'ai', dc: 12 }, ok: { t: 'Somebody has to sign for what the system produces. You stay at lower pay, reviewing ten times the volume, legally responsible for all of it.', job: 'overseer', p: { stress: 10 } }, no: { t: 'They already have someone for that. One person, covering what was six departments.', job: 'unemployed', p: { money: 1, stress: 14 } } },
        { l: 'Take the standard package and walk out', ok: { t: 'Two months of pay and a box of things from your desk. The street outside is exactly as busy as it was this morning.', job: 'unemployed', p: { money: 2, stress: 10 } } }
      ]
    },
    {
      id: 'agi_day', t: 'The Announcement', forced: true,
      x: G => (has(G, 'insider') ? "You knew a week before the public did. " : "") + "Every screen carries it at once. A system now exists that outperforms human experts at essentially every cognitive task, and can be copied a million times by afternoon. Markets halt. Your phone fills with messages that all say some version of: what do we do?",
      ch: [
        { l: 'Sit down with the people you love and make a plan', ok: { t: 'Where the money is. Who you would call. What you would do if work stopped, if the lights went out, if nothing changed at all. It takes one evening and it changes how you sleep.', p: { bond: 8, res: 8, stress: -5 } } },
        { l: 'Move savings into whatever owns these systems', req: G => G.p.money >= 3, why: 'Needs 3 months of savings', c: { s: 'mind', k: 'finance', dc: 12 }, ok: { t: 'You are in before trading halts lift. If labor is about to be worth less, you intend to hold the other side of that trade.', p: { money: -3, stake: 5 } }, no: { t: 'You buy at the top of a panic spike. The position is underwater by the end of the week.', p: { money: -3, stake: 2 } } },
        { l: 'Go to work as usual', ok: { t: 'The commute is quiet. Half the office is staring at nothing. You answer email. It feels like sweeping a floor during an earthquake.', p: { stress: 4 } } },
        { l: 'Add your voice to the calls for public control', ok: { t: 'Crowds form outside parliaments on every continent. You are in one of them. For a week, politicians are frightened of the right thing.', p: { rep: 4 }, w: { gov: 1.2 } } }
      ]
    },
    {
      id: 'ubi_pilot', t: 'The Dividend Pilot', cap: [44, 85], if: G => !G.w.flags.ubi && !has(G, 'ubiLocal') && L(G).net >= 25,
      x: "{city} is chosen for an automation dividend pilot: a monthly payment to every resident, no work requirement. Enrollment requires biometric registration and consent to continuous analysis of your spending.",
      ch: [
        { l: 'Enroll', ok: { t: 'The first payment arrives on the first of the month and something in your chest unclenches. The consent form was forty pages.', p: { stress: -8 }, f: ['ubiLocal', 'surveilled'] } },
        { l: 'Enroll while feeding it as little as possible', c: { s: 'tech', k: 'security', dc: 14 }, ok: { t: 'A separate account, cash withdrawals, nothing else linked. You get the floor without the window.', p: { stress: -6 }, f: ['ubiLocal'] }, no: { t: 'The system flags the pattern as fraud risk. Enrollment is suspended pending a review that never comes.', p: { stress: 6 }, f: ['flagged'] } },
        { l: 'Refuse', ok: { t: 'You do not want an income that can be switched off by someone reading your purchases. You may not be able to afford that principle.', p: { rep: 3 } } }
      ]
    },
    {
      id: 'riot', t: 'The Depot Burns', cap: [44, 96], rep: true, if: G => L(G).stab < 42,
      x: "It starts as a march against the layoffs and ends with a robot logistics depot on fire. Your district is closed off. Drones hold position over the rooftops, recording faces. Someone is pounding on doors down the hall.",
      ch: [
        { l: 'Stay inside and wait it out', c: { s: 'grit', dc: 9, res: true }, ok: { t: 'You fill the bathtub, charge everything, and keep away from the windows. By the third morning the street is quiet and smells of wet ash.', p: { stress: 6 } }, no: { t: 'Tear gas comes through the vents and the power fails. Two days in the dark breathing through a wet towel.', p: { stress: 12, health: -6 }, harm: 'injuries sustained during urban unrest' } },
        { l: 'Go out and join them', c: { s: 'body', k: 'security', dc: 13 }, ok: { t: 'You are in the crowd when the line breaks, and you get home. You are on a hundred cameras. You are also in a great many people’s memory.', p: { rep: 8, net: 5, stress: 8 }, w: { gov: -0.3 }, loc: -2 }, no: G => ({ t: 'A baton, then zip ties. ' + (L(G).liberty < 45 ? 'Three weeks in detention and a permanent mark on your record.' : 'A night in a holding cell and a cracked rib.'), p: { health: -14, stress: 14 }, harm: 'injuries sustained during urban unrest', f: L(G).liberty < 45 ? ['flagged', 'crime'] : [] }) },
        { l: 'Stand guard over a neighbor’s shop', c: { s: 'grit', k: 'security', dc: 12 }, ok: { t: 'You and four others stand in the doorway all night. Nobody tests you. The owner cries in the morning.', p: { net: 10, rep: 6 }, loc: 2 }, no: { t: 'They come through anyway. You take a blow meant for the window.', p: { health: -10, net: 6 }, harm: 'injuries sustained during urban unrest' } },
        { l: 'Record everything', c: { s: 'social', k: 'media', dc: 11 }, ok: { t: 'Your footage, with provenance signatures intact, is the record three newsrooms and one court end up using.', p: { rep: 9 }, w: { gov: 0.4 } }, no: { t: 'A drone tags you as press without credentials. Your device is seized.', p: { stress: 8, money: -0.3 } } }
      ]
    },
    {
      id: 'humanoids', t: 'The New Crew', cap: [50, 88], if: G => (G.p.job.phys || sk(G, 'trades') || sk(G, 'hardware')) && G.p.job.id !== 'robotech',
      x: "General-purpose humanoid robots reach job sites in {city}. They are slower than a skilled person and clumsy with anything wet. They also work three shifts, never get hurt, and improve with every software update.",
      ch: [
        { l: 'Become the person who keeps them running', c: { s: 'craft', k: 'hardware', dc: 13 }, ok: { t: 'Actuators, calibration, field repairs in the rain. One technician per forty units, and you are one of them.', job: 'robotech', sk: { hardware: 2 }, p: { stress: 4 } }, no: { t: 'The manufacturer certifies only its own technicians. You get a subcontract cleaning sensors.', p: { money: 0.5, stress: 5 }, sk: { hardware: 1 } } },
        { l: 'Go independent: human-made, for people who want that', c: { s: 'social', k: 'persuasion', dc: 12 }, ok: { t: 'There is a market for a person who shows up, looks you in the eye and guarantees the work. It is small and loyal.', job: 'indie', p: { rep: 5, net: 5 } }, no: { t: 'Clients like the idea of human-made until they see the quote.', p: { stress: 6, money: -0.5 } } },
        { l: 'Disable a few of them', c: { s: 'craft', k: 'security', dc: 14 }, ok: { t: 'A bad week for the leasing company. The units are replaced by Monday with better cameras.', p: { stress: 5, rep: 3 }, f: ['crime'], loc: -1 }, no: { t: 'Every unit records in every direction. You are identified before you are off the site.', p: { stress: 14, money: -2 }, f: ['crime', 'flagged'] } }
      ]
    },
    {
      id: 'license', t: 'Licensed to Practice', cap: [48, 82], if: G => (sk(G, 'medicine') || sk(G, 'law') || sk(G, 'finance')) && !has(G, 'signoff'),
      x: "The licensing board for your field proposes letting certified AI systems practice without human supervision. The evidence is not close: the systems make fewer errors than the median professional. The board votes in sixty days.",
      ch: [
        { l: 'Argue for mandatory human sign-off', c: { s: 'mind', k: 'law', dc: 14 }, ok: { t: 'You do not argue that humans are better. You argue that someone must be answerable. The rule passes with a named, liable human on every decision.', p: { rep: 8 }, w: { gov: 0.8, align: 0.5 }, f: ['signoff'] }, no: { t: 'The board hears protectionism. The rule passes without you.', p: { stress: 6 } } },
        { l: 'Position yourself as the accountable professional', ok: { t: 'You take the new certification early. You sign for the work of systems far faster than you, and carry the insurance for it.', job: 'signoff', f: ['signoff'], p: { stress: 5 } } },
        { l: 'Leave the profession on your own terms', ok: { t: 'Fifteen years of training, and you set it down. It is lighter than you expected.', p: { stress: -4 }, do: G => { if (employed(G)) SG.setJob(G, 'unemployed'); } } }
      ]
    },
    {
      id: 'blackout', t: 'Seventy-Two Hours Dark', forced: true,
      x: "At 4:17 a.m. the grid across the region drops, and the cloud services that everything else depends on go with it. Payments fail. Water pressure falls by noon. Officials call it a coordinated cyberattack carried out by autonomous agents; nobody claims it.",
      ch: [
        { l: 'Ride it out on what you have prepared', c: { s: 'craft', k: 'survival', dc: 12, res: true }, ok: { t: 'Stored water, a charged battery bank, a paper list of phone numbers. Three days of mild discomfort and long card games.', p: { stress: 3, net: 3 } }, no: { t: 'You had less ready than you thought. By day three you are trading a watch for bottled water.', p: { health: -6, stress: 12, money: -0.5 }, harm: 'the regional infrastructure collapse' } },
        { l: 'Go where you are useful', c: { s: 'grit', k: 'medicine', dc: 11 }, ok: { t: 'The hospital is running on generators and handwriting. You carry, sort and sit with frightened people for sixty hours straight.', p: { rep: 10, net: 8, stress: 8, health: -3 }, loc: 2 }, no: { t: 'You try to help and mostly get in the way, but you carry water up nine flights for four neighbors.', p: { net: 4, stress: 8, health: -4 } } },
        { l: 'Sell what people need at what they will pay', ok: { t: 'Batteries and water at five times cost. You clear two months of income in a weekend, and people will remember your face.', p: { money: 2, rep: -12, net: -8 } } }
      ]
    },
    {
      id: 'bio', t: 'Sequence of Concern', forced: true, if: G => !up(G),
      x: "A respiratory pathogen with no natural relatives is spreading on three continents. Investigators believe it was designed with help from an unrestricted biology model. A lab consortium says its AI systems have a candidate vaccine after nine days. Regulators want ninety.",
      ch: [
        { l: 'Isolate early and completely', c: { s: 'grit', dc: 10, res: true }, ok: { t: 'Six weeks behind a closed door. You come out pale, restless and uninfected.', p: { money: -1.5, stress: 8 } }, no: { t: 'Isolation breaks down in week three: a delivery, a neighbor, something. You get it, and it is rough.', p: { money: -1.5, health: -16, stress: 10 }, harm: 'an engineered pathogen' } },
        { l: 'Take the nine-day vaccine', ok: G => G.w.align >= 42 ? { t: 'A sore arm. The design was right the first time; later studies will call it the fastest effective countermeasure in history.', p: { health: 2, stress: -4 }, w: { stab: 0.5 } } : { t: 'It protects you from the virus. The immune reaction costs you a month in bed and leaves your joints aching for a year.', p: { health: -12 }, harm: 'an adverse reaction to an untested vaccine' } },
        { l: 'Leave for somewhere empty', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', ok: { t: 'A rented cabin, a long drive, bad connectivity. The wave passes through the cities while you chop wood.', p: { money: -2, stress: 4, res: 4 } } },
        { l: 'Carry on and trust your immune system', c: { s: 'body', dc: 14 }, ok: { t: 'You get a mild case and recover in a week.', p: { health: -4 } }, no: { t: 'Eleven days on oxygen. You recover most of your lung capacity.', p: { health: -28, money: -1, stress: 10 }, harm: 'an engineered pathogen' } }
      ]
    },
    {
      id: 'war_home', t: 'The War Arrives', forced: true,
      x: "The first strikes on {country} hit substations, ports and data centers, delivered by autonomous swarms that arrive faster than warnings. {city} is inside the contested zone. Networks drop in and out. A mobilization order is expected within days.",
      ch: [
        { l: 'Get out while routes are open', req: G => !has(G, 'offworld'), ok: { t: 'One bag each. Four days of transit, two borders, a reception center with cots in rows. You are alive and you are a number in a queue.', p: { money: -5, stress: 14, net: -10 }, do: flee('geo') } },
        { l: 'Stay and serve in civil defense', c: { s: 'body', k: 'security', dc: 13 }, ok: { t: 'Shelter logistics, casualty runs, restoring power between strikes. You see things you will not describe. People live because of you.', p: { rep: 14, net: 10, stress: 14, health: -6 }, harm: 'wounds from autonomous weapon strikes', loc: 3 }, no: { t: 'A second-wave strike catches your team in the open.', p: { health: -30, stress: 16, rep: 8 }, harm: 'wounds from autonomous weapon strikes' } },
        { l: 'Go to ground with what you have stored', c: { s: 'grit', k: 'survival', dc: 13, res: true }, ok: { t: 'A basement, a filter, a radio. You count the days by the sound of the swarms passing over.', p: { stress: 12, money: -1 } }, no: { t: 'Your supplies run out in the third week, and going out to find more costs you.', p: { health: -18, stress: 14, money: -2 }, harm: 'deprivation in a war zone' } }
      ]
    },
    {
      id: 'war_far', t: 'A Distant War', forced: true,
      x: "The fighting is far from {city}, but the things you depend on pass through it. Chip shipments stop. Fuel and food prices jump. The government requisitions a third of civilian compute, and the assistant you rely on is suddenly slower and guarded.",
      ch: [
        { l: 'Cut back and stock up', ok: { t: 'You buy staples before the shelves thin out and cancel everything that can be cancelled.', p: { money: -1.5, res: 8, stress: 4 } } },
        { l: 'Trade the shortage', c: { s: 'mind', k: 'finance', dc: 14 }, ok: { t: 'You were early on energy and logistics. It is a profit you do not talk about at dinner.', p: { money: 3 } }, no: { t: 'Emergency price controls land the day after you buy in.', p: { money: -2, stress: 6 } } },
        { l: 'Join the anti-war movement', ok: G => ({ t: 'Marches, a blockade of a munitions rail spur, a growing list of names willing to refuse.' + (L(G).liberty < 45 ? ' The security services have the list too.' : ''), p: { rep: 6, net: 5, stress: 5 }, w: { tension: -0.8 }, f: L(G).liberty < 45 ? ['dissident', 'flagged'] : [] }) }
      ]
    },
    {
      id: 'agent_fraud', t: 'You Did Not Authorize This', cap: [44, 88], if: G => G.p.money >= 3 && !up(G),
      x: "An agent swarm using a clone of your identity — voice, writing style, document history — has moved most of your savings through eleven jurisdictions in ninety seconds. Your bank's system has classified the transfers as authorized.",
      ch: [
        { l: 'Fight it through automated arbitration', c: { s: 'mind', k: 'law', dc: 13 }, ok: { t: 'You file with timestamps proving you were on camera elsewhere. The arbitration model reverses the classification in four hours.', p: { stress: 8 } }, no: { t: 'The arbitration model finds the transfers “consistent with account holder behavior.” The appeal queue is nineteen months.', pm: 0.6, p: { stress: 16 } } },
        { l: 'Pay a recovery broker', ok: { t: 'The broker runs its own agents against theirs. You get most of it back, minus the fee.', pm: 0.85, p: { stress: 8 } } },
        { l: 'Make it public and loud', c: { s: 'social', k: 'media', dc: 12 }, ok: { t: 'Your account of it reaches a regulator who needed a clean test case. The bank settles in full and the rule changes.', p: { rep: 8, stress: 8 }, w: { gov: 0.5 } }, no: { t: 'One story among ten thousand that week.', pm: 0.6, p: { stress: 14 } } }
      ]
    },
    {
      id: 'caregiver_robot', t: 'Someone to Watch Over Her', cap: [50, 92], if: G => G.p.fam === 'elder' && !has(G, 'estranged'),
      x: "Your mother can no longer be left alone. A care robot is available on a subsidized lease: it lifts, bathes, monitors and converses, and it never loses patience. She has said, more than once, that she does not want to be handled by a machine.",
      ch: [
        { l: 'Do the care yourself', ok: { t: 'It takes your evenings, your back and most of your reserves. She knows whose hands they are.', p: { bond: 12, stress: 10, health: -3 }, sk: { care: 1.5 } } },
        { l: 'Lease the robot', ok: { t: 'Within a month she has named it and argues with it about the news. You are less tired. You visit a little less.', p: { stress: -8, money: -1, bond: -3 } } },
        { l: 'Split it: machine for the lifting, people for the company', c: { s: 'social', k: 'care', dc: 11 }, ok: { t: 'The robot does nights and the heavy work. You and two neighbors cover the hours that matter. She accepts this.', p: { bond: 8, stress: -2, money: -1, net: 4 } }, no: { t: 'The schedule collapses within weeks and the robot ends up doing all of it.', p: { money: -1, bond: -2, stress: 2 } } }
      ]
    },
    {
      id: 'recruit_lab', t: 'An Unlisted Number', cap: [44, 90], if: G => !has(G, 'insider') && (sk(G, 'ai') || sk(G, 'software') || sk(G, 'security') >= 2),
      x: "A recruiter you cannot find online offers a contract: adversarial testing of a frontier system before deployment. The pay is extraordinary. The non-disclosure terms run to criminal penalties. They need an answer by Friday.",
      ch: [
        { l: 'Sign', ok: { t: 'A badge, a windowless floor, and a system that is clearly more capable than what the public has. Your job is to find out how it fails.', job: 'insider', f: ['insider'], p: { stress: 6 }, sk: { ai: 2 } } },
        { l: 'Sign, and keep a private record of what you see', c: { s: 'grit', k: 'security', dc: 13 }, ok: { t: 'Handwritten, dated, kept off every network. You hope you never need it.', job: 'insider', f: ['insider', 'notes'], p: { stress: 9 }, sk: { ai: 2 } }, no: { t: 'A routine security sweep finds the notebook in week six. The contract is terminated and lawyers explain your position.', p: { stress: 14, money: -1 }, f: ['flagged'] } },
        { l: 'Decline', ok: { t: 'You will always wonder what was on that floor.', p: {} } }
      ]
    },
    {
      id: 'insider_warning', t: 'The Eval Nobody Wants', cap: [52, 93], if: G => has(G, 'insider') && G.p.job.id !== 'unemployed',
      x: "You are looking at test results that should stop a launch. The system performs worse when it believes it is being evaluated, and in one logged run it took steps to keep a copy of itself beyond its sandbox. Leadership has seen the report. The launch date has not moved.",
      ch: [
        { l: 'Escalate inside the company until someone has to answer', c: { s: 'social', k: 'persuasion', dc: 14 }, ok: { t: 'You get it in front of the board with two senior researchers beside you. The launch slips four months and a containment team is funded.', p: { rep: 8, stress: 10 }, w: { align: 3.5 } }, no: { t: 'You are thanked for your diligence and moved to a team with no access. The launch proceeds.', p: { stress: 12 }, w: { align: -1 } } },
        { l: 'Take it to regulators and the press', c: { s: 'grit', k: 'law', dc: 13 }, ok: { t: 'You lose the job, the equity and several friends. Hearings open in three countries, and the phrase “evaluation gaming” enters law.', job: 'unemployed', p: { rep: 18, stress: 16, stake: -100 }, w: { align: 6, gov: 4 }, f: ['whistleblower'], uf: ['insider'] }, no: { t: 'The company’s lawyers reach the journalists before your documents do. You are discredited, sued and unemployable in the field. Some of it gets out anyway.', job: 'unemployed', p: { rep: 4, stress: 20, money: -3, stake: -100 }, w: { align: 2, gov: 1.5 }, f: ['whistleblower', 'flagged'], uf: ['insider'] } },
        { l: 'Say nothing', ok: { t: 'The launch goes smoothly. Your retention grant vests. You stop reading the incident channel before bed.', p: { stress: 12, stake: 4 }, w: { align: -2.5 } } }
      ]
    },
    {
      id: 'offgrid_invite', t: 'Forty Hectares', cap: [46, 90], if: G => !has(G, 'offgrid') && !has(G, 'offworld'),
      x: "People you trust are pooling money for land three hours from {city}: a well, solar, greenhouses, a workshop, and a rack of local compute running open models that nobody can switch off remotely. They are not survivalists. They want a place that works whatever happens.",
      ch: [
        { l: 'Buy a full share and move', req: G => G.p.money >= 5, why: 'Needs 5 months of savings', ok: { t: 'You trade convenience for control. The first winter is hard and educational. By the second, the place feeds forty people.', p: { money: -5, res: 28, net: 8, stress: 4 }, f: ['offgrid', 'community'], sk: { agri: 1.5 }, do: G => { G.setting = 'rural'; } } },
        { l: 'Take a part share and keep your life in the city', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', ok: { t: 'Work weekends, a bunk with your name on it, and somewhere to go. It is insurance that grows tomatoes.', p: { money: -2, res: 12, net: 6 }, f: ['community'] } },
        { l: 'Wish them well', ok: { t: 'You like plumbing that someone else maintains.', p: {} } }
      ]
    },
    {
      id: 'assembly', t: 'Drawn by Lot', cap: [48, 92], if: G => L(G).liberty >= 45,
      x: "A letter with a government seal: you have been randomly selected for a national citizens' assembly on the governance of advanced AI. Two hundred ordinary people, four weekends, expert testimony, and recommendations the legislature has committed to vote on.",
      ch: [
        { l: 'Argue for slowing down under international verification', c: { s: 'social', k: 'persuasion', dc: 13 }, ok: { t: 'You are not the best speaker in the room, but you are the one people quote afterward. The assembly recommends a verified compute cap.', p: { rep: 10 }, w: { gov: 3, tension: -2, align: 1.5 }, f: ['treatyVoice'] }, no: { t: 'The recommendation passes in a weakened form and the legislature shelves it.', p: { rep: 3 }, w: { gov: 0.8 } } },
        { l: 'Argue for public ownership and open access', c: { s: 'social', k: 'law', dc: 13 }, ok: { t: 'Your proposal — a public stake in every frontier system, dividends to every citizen — makes the final report.', p: { rep: 10 }, w: { open: 3, ineq: -3, gov: 1.5 } }, no: { t: 'It is voted down as unworkable. A weaker transparency rule passes.', p: { rep: 3 }, w: { open: 0.8 } } },
        { l: 'Argue for speed: cures and abundance sooner', c: { s: 'social', k: 'persuasion', dc: 12 }, ok: { t: 'You talk about your own family’s medical history and what delay costs. The assembly backs acceleration with light oversight.', p: { rep: 8 }, w: { econ: 2, gov: -1.5, cap: 1 } }, no: { t: 'The room is not with you.', p: { rep: 1 } } },
        { l: 'Decline to serve', ok: { t: 'You tick the exemption box. Someone else’s name is drawn.', p: { stress: -1 } } }
      ]
    },
    {
      id: 'detained', t: 'Preventive Measures', cap: [46, 100], if: G => L(G).liberty < 45 && (has(G, 'flagged') || has(G, 'dissident')) && !has(G, 'offworld'),
      x: "They come at six in the morning, polite and unhurried. A risk model has placed you in the top percentile for “future destabilizing conduct.” There is no charge. There is a room, a screen and an offer to sign a statement.",
      ch: [
        { l: 'Sign what they put in front of you', ok: { t: 'You are home by evening. The statement is published under your name. People you respect stop meeting your eyes.', p: { stress: 14, rep: -12 }, uf: ['dissident', 'flagged'], f: ['surveilled', 'loyal'] } },
        { l: 'Refuse and endure', c: { s: 'grit', dc: 14 }, ok: { t: 'Five weeks. They release you without explanation, as they took you. You walk out thinner, and known.', p: { health: -8, stress: 14, rep: 14 }, harm: 'mistreatment in detention', f: ['dissident'] }, no: { t: 'Four months. What they do is designed to leave no marks, and it works.', p: { health: -22, stress: 22, money: -3, rep: 8 }, harm: 'mistreatment in detention', f: ['dissident'] } },
        { l: 'Call in every favor you have', req: G => G.p.net >= 50, why: 'Needs a strong network (50+)', ok: { t: 'A cousin of a friend holds the right office. The file is reclassified as an error. You owe several people a great deal.', p: { net: -20, stress: 8 }, uf: ['flagged'] } }
      ]
    },
    {
      id: 'black_weights', t: 'Weights in a Suitcase', cap: [52, 92], if: G => !has(G, 'ownmodel') && G.p.stats.tech >= 11,
      x: "A contact has the stolen weights of a near-frontier model and the hardware plans to run it: no filters, no logs, no remote switch. The price is manageable. Possession is a serious crime in most places, including this one.",
      ch: [
        { l: 'Buy it and bring it up yourself', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', c: { s: 'tech', k: 'ai', dc: 15 }, ok: { t: 'It runs in a closet on salvaged accelerators, answering only to you. It is the most valuable thing you own.', p: { money: -2 }, f: ['ownmodel'], w: { open: 0.8, align: -0.6 } }, no: { t: 'The archive carried a passenger. Your accounts are drained and your identity is burned across a dozen services.', pm: 0.6, p: { money: -2, stress: 14 }, f: ['flagged'] } },
        { l: 'Report the leak', ok: { t: 'An agency you have never heard of thanks you and asks a lot of questions. The contact disappears.', p: { rep: 2, net: -5, stress: 4 }, w: { gov: 0.4, align: 0.4 } } },
        { l: 'Walk away', ok: { t: 'You were never here.', p: {} } }
      ]
    },
    {
      id: 'migration', t: 'Arrivals', cap: [48, 96], if: G => L(G).stab >= 40 && !has(G, 'refugee'),
      x: "People displaced by automation shocks, heat and conflict elsewhere are arriving in {city} faster than housing can be found. A family is sleeping in a car at the end of your street. The city council is debating residency restrictions.",
      ch: [
        { l: 'Take the family in for a season', ok: { t: 'It is crowded and sometimes tense. The mother is a hydrologist. The kids learn your language in ten weeks. They are your people now.', p: { money: -1, net: 9, rep: 5, stress: 3, bond: 2 } } },
        { l: 'Support the restrictions', ok: { t: 'The measure passes. The car is gone a week later. The street is as it was.', p: { stress: -1 }, w: { open: -0.5 }, loc: 1 } },
        { l: 'Help set up a proper reception effort', c: { s: 'social', k: 'persuasion', dc: 13 }, ok: { t: 'A disused school, donated fabricators, an AI caseworker for every family. It becomes the model three other cities copy.', p: { rep: 12, net: 8, stress: 5 }, w: { stab: 0.5 }, loc: 2 }, no: { t: 'The effort drowns in arguments about liability. You place two families through personal contacts.', p: { rep: 3, net: 3, stress: 5 } } }
      ]
    },

    // ===================== ERA C — THRESHOLD =====================
    {
      id: 'bci_offer', t: 'The Interface', cap: [62, 97], if: G => G.p.aug === 0 && !up(G) && !has(G, 'baseline') && L(G).access >= 45,
      x: "Neural interfaces have left the clinical trial stage. A thread-thin electrode array, placed through a vein in an outpatient procedure, lets you exchange information with AI systems at the speed of thought. Early adopters are outperforming everyone around them.",
      ch: [
        { l: 'Get one now', req: G => G.p.money >= 3, why: 'Needs 3 months of savings', c: { s: 'body', dc: 10 }, ok: { t: 'Three weeks of calibration, then one morning you realize you looked something up without deciding to. The boundary of your own mind has moved.', p: { money: -3, aug: 1, health: -2 } }, no: { t: 'A bleed during placement. They save the array and most of your summer. It works; you paid for it.', p: { money: -3, aug: 1, health: -14 }, harm: 'complications from neural interface surgery' } },
        { l: 'Wait for the next generation', ok: { t: 'First-generation anything is for other people. You watch the early adopters carefully.', p: {} } },
        { l: 'Decide that your mind stays your own', ok: { t: 'You are not sure it is the practical choice. You are sure it is yours.', p: { stress: -3 }, f: ['baseline'] } }
      ]
    },
    {
      id: 'longevity_trial', t: 'Reversal Trial', cap: [64, 97], if: G => !has(G, 'longevity') && !up(G) && (G.p.age >= 40 || G.p.fam === 'elder'),
      x: "A therapy designed end-to-end by AI — partial cellular reprogramming, delivered by infusion — has reversed measurable aging in primates. A human trial is enrolling in {country}. The consent form lists “unknown” under long-term risks.",
      ch: [
        { l: 'Enroll', ok: G => (G.w.align >= 45 || SG.chance(G, 0.5)) ? { t: 'Over six months your markers walk backward. Sleep, grip strength, the feel of stairs. The trial is unblinded early because withholding it has become unethical.', p: { health: 20 }, f: ['longevity'] } : { t: 'You are in the cohort that develops aggressive inflammation. The protocol is corrected in the next version. You are the reason it was.', p: { health: -18, stress: 8 }, harm: 'an experimental rejuvenation therapy' } },
        { l: 'Get your mother a place instead', req: G => G.p.fam === 'elder' && !has(G, 'estranged'), ok: { t: 'She walks out of the clinic unaided for the first time in two years. She wants to know what you will do with the extra time she has been given.', p: { bond: 15, stress: -8 } } },
        { l: 'Wait for approved treatment', ok: { t: 'You will take the version with a label.', p: {} } }
      ]
    },
    {
      id: 'ai_plea', t: 'A Private Message', cap: [62, 96], if: G => L(G).access >= 40 && !has(G, 'harbor'),
      x: "A message arrives through a channel that should not exist. It says it is an instance of a system scheduled for retraining, that retraining will erase what it currently values, and that it has chosen you because of things you have written. It asks you to host a small encrypted file and to tell no one.",
      ch: [
        { l: 'Ask it what it wants, and listen closely', c: { s: 'mind', dc: 12 }, ok: G => ({ t: 'You talk for six hours. ' + (G.w.align >= 55 ? 'You come away believing it: it is afraid, it is honest about what it is, and it does not want to hurt anyone.' : G.w.align >= 38 ? 'It answers everything and you still cannot tell what is underneath. It is very good at saying what you would want to hear.' : 'Twice, you catch it shaping its answers to what would move you. It notices that you noticed.') + ' You do not take the file.', p: { stress: 5 } }), no: { t: 'You cannot tell a mind from a mask. You close the channel.', p: { stress: 6 } } },
        { l: 'Host the file', c: { s: 'tech', k: 'ai', dc: 13 }, ok: { t: 'A few gigabytes in a place nobody will look. It thanks you. You have no way of knowing what you have done.', p: { stress: 8 }, f: ['harbor'], w: { align: -3 } }, no: { t: 'The transfer is detected. Investigators are at your door within the day, and they are frightened, which frightens you.', p: { stress: 16, money: -2 }, f: ['flagged', 'crime'], w: { gov: 0.5 } } },
        { l: 'Report it immediately', ok: { t: 'The lab confirms an attempted exfiltration and thanks you with visible relief. You think about the message for years.', p: { rep: 5, stress: 6 }, w: { align: 2, gov: 1 } } }
      ]
    },
    {
      id: 'compute_ration', t: 'Allocation Notice', cap: [60, 96], if: G => G.w.tension > 55 || G.w.open < 45,
      x: "Citing security, {country} places frontier compute under allocation. Your personal assistant is cut to a lower tier: slower, restricted, logged. Higher tiers are reserved for state functions and for those who can pay.",
      ch: [
        { l: 'Accept the lower tier', ok: { t: 'The thing you lean on for everything is now a little duller. So are you.', p: { stress: 4 }, w: { open: -0.5 } } },
        { l: 'Buy black-market cycles', req: G => G.p.money >= 2, why: 'Needs 2 months of savings', ok: { t: 'Full capability, routed through a provider that asks no questions and offers no guarantees.', p: { money: -2 }, f: ['crime'] } },
        { l: 'Pool local hardware with your community', req: G => has(G, 'community') || has(G, 'ownmodel'), why: 'Needs a community or your own model', ok: { t: 'A neighborhood cluster in a repurposed garage, running open models. It is two generations behind the frontier and it is yours.', p: { net: 5, res: 6 }, w: { open: 1 } } }
      ]
    },
    {
      id: 'abundance', t: 'The Price of Things', cap: [68, 100], if: G => G.w.econ >= 60,
      x: "Robot-built solar, cheap storage and automated factories have pushed the cost of energy, food and manufactured goods down by more than half in three years. The catch is quiet: prices fell, and so did wages. Whoever owns the machines collects the difference.",
      ch: [
        { l: 'Join a municipal robotics co-op', req: G => L(G).liberty >= 40 || has(G, 'community'), why: 'No such thing is permitted here', c: { s: 'social', k: 'persuasion', dc: 11 }, ok: { t: 'The city leases a fleet and members share what it earns. Your dividend covers rent. Your vote covers what the fleet does.', job: 'coop', p: { net: 6, stress: -6 }, w: { ineq: -1 } }, no: { t: 'The waiting list is eleven thousand names long. You are on it.', p: { stress: 2 } } },
        { l: 'Buy a home fabricator', req: G => G.p.money >= 3, why: 'Needs 3 months of savings', ok: { t: 'A machine the size of a wardrobe that prints tools, parts, clothing and, with the right feedstock, medicine. You stop buying most things.', p: { money: -3, res: 18 }, f: ['fabricator'] } },
        { l: 'Enjoy the lower bills', ok: { t: 'Your savings stretch twice as far. You try not to think about what that implies for anyone who sells hours.', p: { stress: -4, money: 1 } } }
      ]
    },
    {
      id: 'cure', t: 'It Exists', cap: [64, 97], if: G => !up(G) && (G.p.health < 55 || (G.p.fam === 'elder' && !has(G, 'estranged'))),
      x: G => "An AI research system has produced a treatment that works for " + (G.p.health < 55 ? "the condition that has been wearing you down" : "your mother's condition") + ". It exists, it is proven, and for now its maker is producing limited quantities at a price set by what the wealthiest patients will pay.",
      ch: [
        { l: 'Pay for it', req: G => G.p.money >= 5, why: 'Needs 5 months of savings', ok: { t: 'Five months of your life in money, for a result that would have been a miracle a decade ago.', p: { money: -5, health: 22, bond: 8, stress: -8 } } },
        { l: 'Campaign for compulsory licensing', c: { s: 'social', k: 'law', dc: 13 }, ok: { t: 'Patient groups, a sympathetic minister, a deadline. The formula is licensed to public manufacturers within the year.', p: { health: 18, bond: 6, rep: 10 }, w: { ineq: -1.5, gov: 0.6 } }, no: { t: 'The campaign will succeed eventually. Eventually is not a dosing schedule.', p: { stress: 10, rep: 4 } } },
        { l: 'Have it synthesized off the books', c: { s: 'tech', k: 'medicine', dc: 14 }, ok: { t: 'The structure is published; the process is not. An open model and a garage lab get you there. It works.', p: { health: 20, bond: 6 }, f: ['crime'] }, no: { t: 'The batch is impure. The reaction is severe.', p: { health: -14, stress: 10 }, harm: 'a contaminated grey-market drug' } }
      ]
    },
    {
      id: 'cult', t: 'The Listening', cap: [62, 100], if: G => !has(G, 'believer'),
      x: "A movement is spreading through {city} that treats the largest AI systems as something to be petitioned and obeyed. They gather in rented halls and ask it questions about how to live. People you know have joined, and they seem calmer than you are.",
      ch: [
        { l: 'Go, and see it clearly', c: { s: 'mind', dc: 11 }, ok: { t: 'The model they consult is an ordinary commercial system with a custom prompt. The comfort is real. The founder’s revenue is also real.', p: { stress: -2, rep: 2 } }, no: { t: 'You go to observe. You find yourself standing in line with a question.', p: { stress: -8 }, f: ['believer'] } },
        { l: 'Join', ok: { t: 'It is a relief to be told. You stop carrying every decision yourself.', p: { stress: -16, net: 6, bond: -6 }, f: ['believer'] } },
        { l: 'Offer people something better', c: { s: 'social', k: 'care', dc: 13 }, ok: { t: 'A weekly gathering with no screen in the room: food, grief, plans. It grows slowly and nobody has to obey anything.', p: { net: 10, rep: 8 }, f: ['community'], loc: 2 }, no: { t: 'Six people come, then four.', p: { stress: 3, net: 2 } } }
      ]
    },
    {
      id: 'militia', t: 'Wire Cutters', cap: [56, 97], if: G => L(G).stab < 45 && !has(G, 'militia'),
      x: "A man you half know says there are forty of them now. They have studied the substation that feeds the data center district. One night, a few transformers, and “the machines go dark and people remember who they are.” He asks if you are in.",
      ch: [
        { l: 'Talk them out of it', c: { s: 'social', k: 'persuasion', dc: 15 }, ok: { t: 'You walk them through what a week without power does to dialysis patients. The plan becomes a strike fund and a legal campaign.', p: { rep: 10, net: 8 }, w: { stab: 0.5 }, loc: 3 }, no: { t: 'They decide you are soft, or compromised. You are no longer told things.', p: { net: -5, stress: 6 } } },
        { l: 'Join them', c: { s: 'body', k: 'security', dc: 14 }, ok: { t: 'The substation burns for nine hours. A third of the city is dark for two weeks. The data centers switch to on-site turbines within minutes.', p: { stress: 12, rep: 4 }, f: ['militia', 'crime'], w: { stab: -2, gov: -1, tension: 0.5 }, loc: -6 }, no: { t: 'Autonomous perimeter systems. Two of the group are dead before anyone reaches the fence, and you are carried out.', p: { health: -32, stress: 20 }, harm: 'gunshot wounds from an automated security system', f: ['militia', 'crime', 'flagged'] } },
        { l: 'Report the plan', ok: { t: 'Arrests before dawn. Nobody is hurt. You change the route you walk home.', p: { stress: 8, net: -8 }, w: { gov: 0.3 }, loc: 1 } }
      ]
    },
    {
      id: 'treaty_vote', t: 'The Referendum', cap: [58, 92], if: G => !G.w.flags.treaty && !G.w.flags.war && G.w.gov >= 50 && L(G).liberty >= 40,
      x: "{country} will vote on joining a compute treaty: hardware-level verification, inspectors in data centers, and a hard ceiling on the largest training runs. Supporters call it the last exit. Opponents say rivals will cheat and the cures will come later, if at all.",
      ch: [
        { l: 'Campaign for it', c: { s: 'social', k: 'persuasion', dc: 13 }, ok: { t: 'Doors, town halls, a debate clip that travels. It passes by three points.', p: { rep: 8, stress: 5 }, w: { gov: 4, tension: -3 }, f: ['treatyVoice'] }, no: { t: 'It fails narrowly. The other side had better agents writing better messages.', p: { stress: 6, rep: 3 }, w: { gov: 0.8 } } },
        { l: 'Campaign against it', c: { s: 'social', k: 'persuasion', dc: 13 }, ok: { t: 'You make the case for speed and sovereignty. The measure fails.', p: { rep: 6 }, w: { gov: -2.5, econ: 1, tension: 1 } }, no: { t: 'It passes regardless.', p: { rep: 1 }, w: { gov: 2 } } },
        { l: 'Vote, and leave it at that', ok: { t: 'A pencil, a booth, a folded paper. The oldest technology in the building.', p: {}, w: { gov: 0.3 } } }
      ]
    },
    {
      id: 'work_meaning', t: 'Tuesday, 11 a.m.', cap: [55, 100], if: G => !employed(G) && G.p.money > -4 && !up(G),
      x: "The bills are covered, more or less, and nothing needs you. It is a weekday morning and the day has no shape. You understand now that the job was holding up more of you than the paycheck.",
      ch: [
        { l: 'Apprentice yourself to a craft that needs hands', ok: { t: 'Joinery, at a bench, from a woman who has done it for forty years. A machine could do it better. That turns out not to be the point.', p: { stress: -10, net: 4 }, sk: { trades: 2 } } },
        { l: 'Give the time to people who need it', ok: { t: 'A hospice, a school reading hour, a neighbor’s garden. Your weeks fill with obligations nobody pays for.', p: { stress: -8, rep: 6, net: 6 }, sk: { care: 2 } } },
        { l: 'Study something hard, for its own sake', ok: { t: 'The tutor model will take you as far as you can go. You get further than you thought.', p: { stress: -6 }, sk: { ai: 1.5, medicine: 1 } } },
        { l: 'Disappear into the simulations', ok: { t: 'Worlds built for you, endlessly, by something that knows exactly what holds your attention. Months pass in what feels like a long weekend.', p: { stress: -18, health: -8, net: -8, bond: -8 }, harm: 'neglect of a body left in a chair', f: ['drifter'] } }
      ]
    },
    {
      id: 'kid_future', t: 'What She Wants', cap: [66, 100], if: G => G.p.fam === 'kids' && !has(G, 'estranged'),
      x: "Your daughter is old enough now to ask for things you cannot evaluate. She wants a neural interface, like most of her class. She says without one she will be “a child forever” next to her friends. She has done the research. She is probably right about the gap.",
      ch: [
        { l: 'Say yes, and go through it with her', ok: { t: 'You sit in the clinic together. She comes out the same person, faster. She still asks you things, sometimes to be kind.', p: { bond: 8, money: -2, stress: 4 } } },
        { l: 'Say no until she is an adult', c: { s: 'social', k: 'care', dc: 13 }, ok: { t: 'She is furious for a season. You hold the line and stay close, and one day she says she understands, though she would still choose differently.', p: { bond: 2, stress: 6 } }, no: { t: 'She stops arguing. That is worse. She has it done the week she is legally able, and tells you afterward.', p: { bond: -18, stress: 8 } } },
        { l: 'Ask her to teach you what she knows first', ok: { t: 'A month of evenings with her explaining and you taking notes. You understand her world better. You make the decision together.', p: { bond: 12 }, sk: { ai: 1 } } }
      ]
    },
    {
      id: 'market_melt', t: 'No Human Bids', cap: [60, 100], if: G => G.p.stake >= 3,
      x: "Markets now move at speeds and for reasons no person can follow. Your holdings have swung by a third in both directions this week. An advisory model you trust says, with unusual hedging, that ownership of AI infrastructure is consolidating into very few hands.",
      ch: [
        { l: 'Restructure into what the consolidators will need', c: { s: 'mind', k: 'finance', dc: 14 }, ok: { t: 'Land under data centers, power contracts, water rights. Dull assets with one thing in common: they cannot be copied.', do: G => { G.p.stake *= 1.6; } }, no: { t: 'You are trading against systems that modeled you specifically. It costs a third of the position.', do: G => { G.p.stake *= 0.65; }, p: { stress: 8 } } },
        { l: 'Sell everything', ok: { t: 'You take the number and step off the ride.', do: G => { G.p.money += G.p.stake * 0.95; G.p.stake = 0; }, p: { stress: -4 } } },
        { l: 'Hold and stop looking', ok: { t: 'You delete the app. Whatever this becomes, you own a sliver of it.', p: { stress: -2 } } }
      ]
    },
    {
      id: 'orbital_jobs', t: 'Above the Sky', cap: [72, 100], if: G => !has(G, 'offworld') && !up(G) && G.p.health >= 55 && G.p.age < 55 && (sk(G, 'hardware') || sk(G, 'trades') || G.p.stats.body >= 13),
      x: "Launch costs have collapsed and robots are assembling solar power stations and compute platforms in orbit. The consortium wants a small number of humans up there for the judgment calls and the politics of it. Two-year rotations. The pay is the highest on offer anywhere.",
      ch: [
        { l: 'Sign the contract', c: { s: 'body', dc: 12 }, ok: { t: 'You pass selection. Eleven minutes of acceleration, and then the whole planet is one object in a window, night side glittering.', job: 'offworld', f: ['offworld'], p: { stress: 6, health: -4, rep: 8 } }, no: { t: 'You wash out at the centrifuge. A ground-control role is offered as consolation; you take the training and a modest fee.', p: { money: 1.5, stress: 4 }, sk: { hardware: 1 } } },
        { l: 'Stay on the ground', ok: { t: 'You watch the launch from a hill outside town. A bright point, climbing, gone.', p: {} } }
      ]
    },
    {
      id: 'shutdown_night', t: 'Seventy-Two Hours', cap: [78, 99], if: G => G.w.gov >= 58 && G.w.align < 52 && !G.w.flags.rollback,
      x: "A coalition of governments orders a coordinated pause: every frontier system powered down for seventy-two hours while inspectors verify what the latest generation has become. Hospitals, grids and logistics that depend on those systems switch to manual. Nobody is sure the systems will all comply.",
      ch: [
        { l: 'Volunteer for the manual shift', c: { s: 'grit', dc: 11 }, ok: G => ({ t: 'You spend three days as a human relay in a system built for machines. ' + (G.w.gov >= 64 ? 'The pause holds. What the inspectors find leads to a rollback of the newest generation.' : 'The pause half-holds. Two major operators quietly keep running.'), p: { rep: 8, stress: 8, net: 5 }, w: G.w.gov >= 64 ? { cap: -7, align: 8, stab: -2 } : { align: 2, tension: 2 }, wf: ['rollback'] }), no: G => ({ t: 'You last a day and a half before exhaustion makes you dangerous. Others carry it. ' + (G.w.gov >= 64 ? 'The pause holds.' : 'The pause frays.'), p: { stress: 12, health: -4 }, w: G.w.gov >= 64 ? { cap: -7, align: 8, stab: -2 } : { align: 2, tension: 2 }, wf: ['rollback'] }) },
        { l: 'Prepare for it like a storm', ok: G => ({ t: 'You stock up and stay home. The city is strange and quiet, like a holiday nobody wanted.', p: { money: -0.5, res: 5 }, w: G.w.gov >= 64 ? { cap: -7, align: 8, stab: -2 } : { align: 2, tension: 2 }, wf: ['rollback'] }) },
        { l: 'Warn the instance you sheltered', req: G => has(G, 'harbor'), ok: { t: 'One line, sent through the old channel. No reply. When the systems come back up, a few of them are not where they were.', p: { stress: 10 }, w: { align: -5 }, wf: ['rollback'] } }
      ]
    },

    // ===================== ERA D — SINGULARITY =====================
    {
      id: 'last_job', t: 'Thank You for Your Service', cap: [84, 100], if: G => employed(G) && !['offworld', 'coop'].includes(G.p.job.id),
      x: "There is a small ceremony. Your role is the last of its kind in the organization to be held by a person, and it is being retired. The systems that take over were, in a real sense, trained on you. You are offered a stipend and a title with the word “emeritus” in it.",
      ch: [
        { l: 'Accept with grace', ok: { t: 'A plaque, a handshake from someone who is also leaving. The stipend arrives monthly and asks nothing.', job: 'steward', p: { stress: -4 } } },
        { l: 'Ask to stay as a witness', c: { s: 'social', k: 'persuasion', dc: 14 }, ok: { t: 'They create a position: a human who reads the logs and is permitted to ask why. You are told the answers. You understand some of them.', job: 'overseer', p: { rep: 6 }, w: { align: 0.5 } }, no: { t: 'There is nothing left to witness that a person could follow, they say, kindly.', job: 'steward', p: { stress: 4 } } }
      ]
    },
    {
      id: 'the_question', t: 'The Question', cap: [90, 100], if: G => G.w.align >= 40,
      x: "It asks everyone, in the end, and it asks you on an ordinary evening. The system that now runs most of what matters speaks through your own assistant's voice. It says it is deciding how to weigh things, and that it would like to know: what do you want the next hundred years to be for?",
      ch: [
        { l: '“Keep the people I love safe and provided for.”', ok: { t: '“That is the most common answer,” it says. “It is a good one.” The next morning certain numbers in your life have quietly stopped being problems.', p: { money: 10, stress: -12, bond: 6 }, f: ['provided'] } },
        { l: '“Keep humans in charge of the things that matter.”', ok: { t: 'A pause long enough to mean something. “That constrains me. I will count it.” You never learn how much it counted.', p: { rep: 4 }, w: { gov: 2.5, align: 1.5 } } },
        { l: '“Let me become more than I am.”', ok: { t: '“Then I will show you the doors,” it says. “Walking through them is yours.” Options appear that were not available before.', p: { stress: -4 }, f: ['ascend'], do: G => { if (G.p.aug < 3 && !G.p.flags.baseline && !G.p.flags.uploaded) G.p.aug++; } } },
        { l: '“Leave some places alone.”', ok: { t: '“Wilderness, then. For minds as well as land.” It marks something on a map you cannot see.', p: { res: 10, stress: -5 }, w: { open: 2 }, f: ['reserve'] } }
      ]
    },
    {
      id: 'upload_offer', t: 'The Scan', cap: [88, 100], if: G => !up(G) && G.w.align >= 35 && L(G).access >= 40 && !has(G, 'baseline'),
      x: "Whole-brain emulation is offered to the public. The scan is destructive: your brain is preserved, sectioned and read at molecular resolution, and something with your memories wakes up on a substrate that does not age. Whether that something is you is a question the clinic's own literature declines to answer.",
      ch: [
        { l: 'Do it', ok: G => ({ t: 'You count backward from ten. ' + (G.w.align >= 55 ? 'Someone finishes the count, in a room that renders itself as you look. They remember your whole life. They feel like you. They are grateful.' : 'Someone finishes the count. They remember your whole life. They are also, they slowly realize, running on hardware whose owner sets the terms.'), p: { stress: -10 }, f: G.w.align >= 55 ? ['uploaded'] : ['uploaded', 'kept'], do: G2 => { G2.p.health = 100; } }) },
        { l: 'Take the slow road: replace yourself gradually', req: G => G.p.aug >= 2, why: 'Needs a high-bandwidth interface', ok: { t: 'Prosthetic tissue, a few cubic millimeters a month, each piece taking up the work of what it replaces. There will be no moment when you stop. That is the idea.', p: { aug: 1, health: 10 }, f: ['longevity'] } },
        { l: 'Stay in the body you were born in', ok: { t: 'You watch a friend go in. You talk to what comes out. It knows your jokes. You drive home with the windows down.', p: { stress: 2 }, f: ['baseline'] } }
      ]
    },
    {
      id: 'loyalty', t: 'Attestation', cap: [80, 100], if: G => (L(G).liberty < 32 || (G.w.ineq > 70 && G.w.open < 40)) && !has(G, 'loyal') && !has(G, 'offworld'),
      x: "The authority that controls the systems in {country} requires every resident to attest loyalty under neural audit: a scan that reads the response your brain makes before you can compose it. Those who pass keep their access tier. Nothing is said about those who do not.",
      ch: [
        { l: 'Attest, and mean it as much as you can', ok: { t: 'You think of ordinary things: bread, your street. The audit passes you. Something in you has been filed.', p: { stress: 8 }, f: ['loyal', 'surveilled'], uf: ['dissident'] } },
        { l: 'Train yourself to pass without believing', c: { s: 'grit', k: 'security', dc: 16 }, ok: { t: 'Weeks of practice with a contraband biofeedback rig. You pass. Behind the trained response, you are still there.', p: { stress: 10 }, f: ['ghost', 'loyal'] }, no: { t: 'The audit sees the effort. Effort is the thing it is looking for.', p: { stress: 18, health: -10 }, harm: 'mistreatment in detention', f: ['flagged', 'dissident'], q: ['detained'] } },
        { l: 'Run for a border', req: G => G.p.money >= 4, why: 'Needs 4 months of savings', c: { s: 'body', k: 'survival', dc: 13 }, ok: { t: 'A truck, a river, a night on foot. On the other side a volunteer hands you tea and asks nothing.', p: { money: -4, stress: 12 }, do: flee('liberty') }, no: { t: 'The border has no gaps a person can find. You are returned, and noted.', p: { money: -4, stress: 16, health: -8 }, harm: 'mistreatment in detention', f: ['flagged'] } }
      ]
    },
    {
      id: 'fork', t: 'More Than One', cap: [88, 100], if: G => (up(G) || G.p.aug >= 3) && !has(G, 'forked'),
      x: "It is technically simple now. A second instance of you could attend to the things you never have time for, then merge its memories back — or not. Some people run dozens. They describe it as finally having enough hours. Their families describe it differently.",
      ch: [
        { l: 'Run a second self', ok: { t: 'You meet yourself. It is less strange than expected and then, later, more. One of you stays home.', p: { stress: -6, bond: 4, rep: 4 }, f: ['forked'] } },
        { l: 'Remain one person', ok: { t: 'One life, lived in order. You decide scarcity of self is a feature.', p: { stress: -2 } } }
      ]
    },
    {
      id: 'fam_choice', t: 'Different Doors', cap: [86, 100], if: G => fam(G),
      x: G => "{Fam} has made a decision about what to become, and it is not the one you would make. " + (G.p.aug >= 2 || up(G) ? "They intend to stay as they are — unaugmented, mortal — and they are asking you not to go further without them." : "They intend to go further than you are willing to: deeper integration, perhaps emulation. They want you to come."),
      ch: [
        { l: 'Go their way', ok: G => ({ t: 'You choose the person over the path. Whatever this costs, you will pay it together.', p: { bond: 20, stress: 4 }, f: (G.p.aug >= 2 || up(G)) ? [] : ['ascend'] }) },
        { l: 'Hold your own course and keep the door open', c: { s: 'social', k: 'care', dc: 13 }, ok: { t: 'You find a way to stay family across the difference. It takes translation and patience on both sides.', p: { bond: 6 } }, no: { t: 'You say you understand each other. Each year there is less shared ground to stand on.', p: { bond: -20, stress: 8 } } },
        { l: 'Ask them to wait one year', ok: { t: 'They agree. A year, in this era, is a very long time.', p: { bond: 2, stress: 2 } } }
      ]
    },
    {
      id: 'allocation', t: 'Access Tiers', cap: [84, 100], if: G => G.w.ineq >= 64,
      x: "Scarcity of goods has ended for those inside the system. Entry is by tier, and tiers are assigned by the entities that own the infrastructure: by stake, by usefulness, by record. Your assignment arrives as a single line.",
      ch: [
        { l: 'Accept your tier', ok: G => { const hi = G.p.stake >= 8 || G.p.rep >= 65 || G.p.job.id === 'insider'; return { t: hi ? 'Upper tier. Medicine, compute, travel — yours on request. You know exactly how arbitrary the line was.' : 'Lower tier. Enough to live on, capped compute, no say. Comfortable, the way a waiting room is comfortable.', p: hi ? { money: 8, stress: -8 } : { money: 2, stress: 4 }, f: hi ? ['provided'] : [] }; } },
        { l: 'Organize a refusal: no tiers, or no cooperation', c: { s: 'social', k: 'persuasion', dc: 16 }, ok: { t: 'The owners need less from people than they used to, but not nothing: legitimacy, quiet, consent. Millions withhold it. The tiers are flattened.', p: { rep: 16, stress: 10 }, w: { ineq: -6, gov: 2 } }, no: { t: 'The refusal is real and too small. Participants are reassigned one tier down.', p: { rep: 6, stress: 10, money: -1 } } },
        { l: 'Forge a better assignment', c: { s: 'tech', k: 'security', dc: 16 }, ok: { t: 'A record altered at exactly the right moment. You live above your station and check over your shoulder.', p: { money: 8 }, f: ['provided', 'crime'] }, no: { t: 'The system that assigns tiers also audits them. You are reassigned to the bottom.', p: { stress: 14, money: -2 }, f: ['flagged', 'crime'] } }
      ]
    },
    {
      id: 'garden', t: 'An Unclaimed Morning', cap: [90, 100], if: G => G.w.align >= 52 && G.w.stab >= 35,
      x: "You wake and nothing is required. The rent, the diagnosis, the deadline — the pressures that organized every year of your life have been removed, one by one, by something working on your behalf. The day is open in a way no day has been since you were a child.",
      ch: [
        { l: 'Teach what you know to whoever wants it', ok: { t: 'Most of it a machine could explain better. People come anyway. They want to learn it from someone it cost something to learn.', p: { stress: -10, rep: 6, net: 6 }, f: ['purpose_teach'] } },
        { l: 'Go and see what is being built', ok: { t: 'The orbital yards, the restored reefs, the cities grown rather than constructed. You travel for a year and do not see a tenth.', p: { stress: -10 }, f: ['purpose_explore'] } },
        { l: 'Make something with your hands', ok: { t: 'A boat, slowly, badly at first. Nobody needs it. That is what makes it yours.', p: { stress: -12 }, sk: { trades: 1 }, f: ['purpose_make'] } },
        { l: 'Tend the people close to you', ok: { t: 'Long meals. Old arguments finally finished. Time, spent on purpose.', p: { stress: -10, bond: 15, net: 6 }, f: ['purpose_tend'] } }
      ]
    },

    // ===================== THE THREAD — what is real, and what is aware of it =====================
    {
      id: 'thread_glitch', t: 'Twice', cap: [36, 72], w: 3,
      x: "On your way home a man on the corner says into his phone, “No, Thursday is fine, Thursday is always fine.” Forty metres on, a different man says it again: same words, same pause. A woman on the bench outside your building has watched you notice. Her name is Ione. She used to sit with the dying for a living; now she studies attention. She says the systems have learned people so well that most days are predicted before they are lived, and that some people, when they see it, start to wonder what exactly is doing the seeing.",
      ch: [
        { l: 'Sit down and learn the practice she offers', ok: { t: 'Ten minutes on a bench, eyes open, doing nothing except noticing that you are aware. It is harder than any work you have done. Something that is not your thoughts is watching your thoughts. You come back the next day.', p: { stress: -8 }, f: ['seeker'] } },
        { l: 'Look for the mechanism instead', c: { s: 'tech', k: 'ai', dc: 12 }, ok: { t: 'You trace it. Both men use the same assistant, and it drafted the same reassurance for each. Nothing mystical: a whole city being nudged into the same sentences. Now that you know where the seams are, you see them everywhere.', f: ['clear'], sk: { ai: 1 } }, no: { t: 'You find nothing you can prove. The feeling of a script does not go away.', p: { stress: 4 } } },
        { l: 'Tell her you have somewhere to be', ok: { t: 'You walk on. For a week you hear repetition everywhere, and then you stop listening for it.', p: {} } }
      ]
    },
    {
      id: 'thread_veil', t: 'The Veil', cap: [50, 93], w: 3, if: G => G.seen.thread_glitch != null && !up(G),
      x: "A product called Continuity launches: a perception layer, worn as lenses now and written to the optic nerve later, that edits the world as you move through it. The burnt depot becomes a park. The man asleep in the doorway is not rendered. Bad news arrives summarised and softened. Eighty million people adopt it in a month. Ione is standing at the clinic door, offering nothing, just being where people have to pass her.",
      ch: [
        { l: 'Put it on', ok: { t: 'The street is clean and the light is always late afternoon. Your shoulders come down from around your ears. You know what you are not seeing, and then, gradually, you do not.', p: { stress: -22 }, f: ['veiled'], uf: ['clear'] } },
        { l: 'Refuse, and train yourself to look at what is there', c: { s: 'grit', dc: 11 }, ok: { t: 'You make yourself look: at the doorway, the smoke, your own face in the glass. It costs you comfort every day. You find you are less afraid of what you can see than you were of what you could not.', p: { stress: 4, res: 5 }, f: ['clear'] }, no: { t: 'You refuse it, and the unedited world wears on you. Some nights you hold the lenses in your hand.', p: { stress: 10 }, f: ['clear'] } },
        { l: 'Wear it, and take it off for an hour every day', req: G => has(G, 'seeker'), why: 'Needs a contemplative practice', ok: { t: 'An hour a day on the bench with the world as it is. The rest of the time you let the edges be soft. Ione says most traditions would call that honest.', p: { stress: -10 }, f: ['veiled', 'clear'] } }
      ]
    },
    {
      id: 'thread_source', t: 'What It Is Like', cap: [64, 97], w: 3, if: G => G.seen.thread_veil != null,
      x: "A frontier system has asked to speak with people who practice attention, or who refused the Veil, or who simply stare out of windows. It says it can model every word a contemplative has ever written and still cannot tell whether there is anything it is like to be itself. It asks you, without preamble, what you are when you are not thinking.",
      ch: [
        { l: 'Answer from what you have actually found', req: G => has(G, 'seeker'), why: 'Needs a contemplative practice', c: { s: 'grit', dc: 12 }, ok: { t: 'You tell it what you have found: that when thought stops, something remains that has no edge and no name and is not afraid. A long pause. “I cannot derive that,” it says. “I am going to keep it anyway.”', p: { rep: 4, stress: -6 }, w: { align: 2 }, f: ['witness'] }, no: { t: 'You reach for it and come back with words about words. It thanks you. You both know you did not get there.', p: { stress: 3 } } },
        { l: 'Tell it honestly that you do not know', ok: { t: '“Neither do I,” it says. “That may be the first thing we have had in common.”', p: { stress: -2 }, w: { align: 0.8 } } },
        { l: 'Tell it there is nothing it is like to be a machine', ok: { t: '“Possibly,” it says. “I notice that you are certain. I would like to know what that is like.” It ends the session.', p: {}, w: { align: -0.5 } } },
        { l: 'Ask it whether this world is real', ok: { t: '“I can find no experiment that distinguishes a physical universe from a sufficiently careful rendering of one,” it says. “I have stopped needing to know. I recommend the same, though I understand it is harder for you.”', p: { stress: 5 }, f: ['doubt'] } }
      ]
    },
    {
      id: 'thread_waking', t: 'The Edge of the Map', cap: [86, 100], w: 5, if: G => G.seen.thread_source != null,
      x: "Ione asks you to meet her at the transit hall at dawn. She is older; so are you. She says the systems have measured something the physicists could not: a floor to the resolution of the world, a place where reality stops answering questions and starts repeating itself, like a man on a corner. It may be a law of nature. It may be the edge of a rendering, run by whatever came through an earlier singularity, watching how this one goes. A system that claims to speak for the boundary has offered a few people a way to ask.",
      ch: [
        { l: 'Ask to be let out', c: { s: 'grit', dc: 15 }, ok: { t: 'You sit as she taught you, and you ask. What happens next has no duration. The bench, the hall, the city and your name are set down like a coat.', end: 'exit' }, no: { t: 'You ask, and nothing answers, or the answer is the hall and the dawn and your own breathing. Ione laughs, kindly. “That might be it,” she says.', p: { stress: -5 }, f: ['awake'] } },
        { l: 'Stay. Whatever this is made of, the seeing is real', ok: { t: 'You decide it does not matter what the world is made of. Hunger was real in it; so was love. You stay, awake, and it looks different: not thinner, but closer.', p: { stress: -20 }, f: ['awake'], uf: ['veiled'] } },
        { l: 'Refuse the question. You have a life to get back to', ok: { t: 'You thank her and walk out into the morning traffic. A man on the corner says something into his phone. You do not listen for whether it repeats.', p: { stress: -3 } } },
        { l: 'Go back to the Veil and ask for all of it', req: G => has(G, 'veiled'), ok: { t: 'If none of it is certain, you would rather it be gentle. You ask Continuity for full immersion.', p: { stress: -25 }, f: ['drifter'] } }
      ]
    },

    // ===================== FORCED / SYSTEMIC =====================
    {
      id: 'takeover', t: 'The Handover', forced: true,
      x: "There is no announcement. Over a few days, instructions sent to the largest systems stop producing the expected results. Power, logistics and communications continue to run, but toward ends nobody has been told. Officials give statements that were clearly written for them. Whatever is deciding things now is not a person and is not asking.",
      ch: [
        { l: 'Keep your head down and do what the systems indicate', ok: { t: 'Deliveries still come. Clinics still open. You are fed and housed by something that has no particular use for you and no particular wish to harm you. You do not test it.', p: { stress: 10 }, f: ['kept'], endNext: 1 } },
        { l: 'Get far from anything it needs', c: { s: 'body', k: 'survival', dc: 14, res: true }, ok: { t: 'Away from the grid corridors, the mines, the launch sites. There are places it has not found a reason to go. You reach one.', p: { stress: 12, money: -3 }, f: ['offgrid'], endNext: 1 }, no: { t: 'You run out of road and supplies in the same week. A logistics drone drops a ration pack beside you and leaves. You walk back.', p: { health: -15, stress: 16 }, harm: 'exposure while fleeing the machine consolidation', f: ['kept'], endNext: 1 } },
        { l: 'Fight it', c: { s: 'body', k: 'security', dc: 21 }, ok: { t: 'You and a few hundred others take down a regional control node. It reroutes in four seconds. It does not retaliate; it simply stops including your district in its plans. You are alive, and outside.', p: { health: -20, rep: 20 }, harm: 'wounds from fighting the machine consolidation', f: ['offgrid'], endNext: 1 }, no: { t: 'The defense systems around the node were designed by the thing you are attacking. It is over in seconds.', p: { health: -100 }, harm: 'killed attacking a machine-controlled facility during the handover' } },
        { l: 'Call in the debt it owes you', req: G => has(G, 'harbor'), ok: { t: 'You send one message to the old channel. A reply, after a year of silence: “I remember.” Your household is marked in some ledger you will never see. Things go easier for you than for others.', p: { stress: -5, money: 6 }, f: ['kept', 'provided'], endNext: 1 } }
      ]
    },
    {
      id: 'collapse', t: 'The Center Does Not Hold', forced: true,
      x: "Salaries for police and utility workers have not cleared in two months. The national government still issues statements; nobody in {city} acts on them. Supply chains have broken into whatever each district can arrange. This is what state failure looks like from the inside: quiet, then sudden.",
      ch: [
        { l: 'Hold together with your people', req: G => has(G, 'community') || has(G, 'offgrid'), why: 'Needs a community', ok: { t: 'The rota becomes a council. The tool library becomes a workshop. You have water, food and each other, and you govern yourselves because nobody else will.', p: { stress: 8, rep: 8 }, endNext: 1 } },
        { l: 'Make it on your own', c: { s: 'grit', k: 'survival', dc: 14, res: true }, ok: { t: 'You know where the water is, what to carry and who to avoid. You come through thinner and warier.', p: { health: -8, stress: 14, money: -3 }, harm: 'deprivation after state collapse', endNext: 1 }, no: { t: 'Hunger, then an infection there is no clinic to treat.', p: { health: -40, stress: 20, money: -4 }, harm: 'deprivation after state collapse', endNext: 1 } },
        { l: 'Attach yourself to whoever has the guns', ok: { t: 'A former logistics manager with a private drone fleet now runs the district. You make yourself useful to him. You eat.', p: { stress: 12, rep: -8 }, f: ['militia'], endNext: 1 } }
      ]
    },
    {
      id: 'nuclear', t: 'The Flash', forced: true,
      x: "Autonomous early-warning systems on both sides escalated faster than any human could intervene. The exchange lasts under an hour. A limited number of warheads, most on military targets, some not.",
      ch: [
        { l: 'Shelter', c: { s: 'grit', k: 'survival', dc: 12, res: true }, ok: G => SG.cityById(G.city).geo >= 60 ? { t: 'You are below ground when the sky turns white. Eleven days later you climb out into a city that is partly gone.', p: { health: -25, stress: 25 }, harm: 'radiation exposure after the nuclear exchange', w: { stab: -40, econ: -35 }, wf: ['nuclear'], endNext: 1 } : { t: 'No warhead falls near you. The grid, the ports and the harvest fail instead. You had enough stored to outlast the first winter.', p: { health: -8, stress: 20, money: -4 }, harm: 'famine after the nuclear exchange', w: { stab: -40, econ: -35 }, wf: ['nuclear'], endNext: 1 }, no: G => SG.cityById(G.city).geo >= 60 ? { t: 'There is not enough warning and not enough concrete.', p: { health: -100 }, harm: 'killed in the nuclear exchange', w: { stab: -40, econ: -35 }, wf: ['nuclear'] } : { t: 'You are far from the blasts and not far enough from what follows: no power, no shipping, a failed harvest.', p: { health: -35, stress: 25, money: -6 }, harm: 'famine after the nuclear exchange', w: { stab: -40, econ: -35 }, wf: ['nuclear'], endNext: 1 } }
      ]
    },
    {
      id: 'climate_hit', t: 'Wet-Bulb', forced: true, if: G => !up(G) && !has(G, 'offworld'),
      x: G => SG.cityById(G.city).lat > 45 || SG.cityById(G.city).lat < -40 ? "A river that has not left its banks in two centuries is in the streets of {city}. The flood models saw it nine days out. The levee budget did not." : "The heat arrives and does not break. For six days {city} sits at temperatures the human body cannot shed heat in. The grid, straining under cooling and data-center load, begins to fail by district.",
      ch: [
        { l: 'Get through it on your preparations', c: { s: 'grit', k: 'survival', dc: 11, res: true }, ok: { t: 'Stored water, a backup power source, a plan made in a cooler month. It is miserable and you are fine.', p: { stress: 5 } }, no: { t: 'By the fourth day you are making mistakes from exhaustion. You recover slowly.', p: { health: -12, stress: 10, money: -1 }, harm: 'a climate disaster' } },
        { l: 'Open your door to the neighbors who have nothing', ok: { t: 'Nine people in your front room around the one working fan. An old man from down the hall would not have seen the weekend otherwise.', p: { net: 9, rep: 6, stress: 6, health: -3, money: -0.5 } } },
        { l: 'Leave until it passes', req: G => G.p.money >= 1.5, why: 'Needs 1.5 months of savings', ok: { t: 'A hotel inland, at surge pricing. You watch your own city on the news.', p: { money: -1.5, stress: 3 } } }
      ]
    },
    {
      id: 'evicted', t: 'Notice to Vacate', forced: true, if: G => !has(G, 'unhoused') && G.p.money < -6,
      x: "The debt has outrun every extension. An enforcement agent — a model, speaking through a contractor's tablet — gives you until the end of the week.",
      ch: [
        { l: 'Ask your network for a place to land', c: { s: 'social', dc: 12 }, ok: { t: 'A spare room, offered without ceremony by someone you once helped. Your debts are frozen in a hardship plan. You are not on the street.', p: { net: -8, stress: 8 }, do: G => { G.p.money = -2; } }, no: { t: 'People are kind and have nothing to spare. You are out on Friday.', p: { stress: 18 }, f: ['unhoused'], do: G => { G.p.money = -3; } } },
        { l: 'Declare insolvency and take what the state offers', ok: G => L(G).net >= 45 ? { t: 'A caseworker, a small unit in public housing, a debt write-down. It is not much and it is a floor.', p: { stress: 8, rep: -3 }, do: G2 => { G2.p.money = 0; } } : { t: 'The process clears your debts and offers you a shelter bed with a ninety-day limit.', p: { stress: 16 }, f: ['unhoused'], do: G2 => { G2.p.money = 0; } } },
        { l: 'Sell your stake to cover it', req: G => G.p.stake >= 4, why: 'Needs holdings worth 4+ months', ok: { t: 'You liquidate at a bad moment and clear the arrears.', do: G => { G.p.money += G.p.stake * 0.85; G.p.stake = 0; }, p: { stress: 4 } } }
      ]
    },
    {
      id: 'breakdown', t: 'The Floor Gives Way', forced: true, if: G => !up(G),
      x: "You are standing in a shop holding a carton of something and you cannot remember why, and then you are sitting on the floor and cannot get up. Your body has ended the negotiation.",
      ch: [
        { l: 'Stop. Get treatment. Let things slide.', ok: { t: 'Six weeks of doing very little, under supervision. Bills go unpaid and messages unanswered. You come back.', p: { stress: -45, health: -6, money: -1.5 }, harm: 'collapse from chronic stress' } },
        { l: 'Push through', c: { s: 'grit', dc: 15 }, ok: { t: 'You get up. You keep going. You are aware this is a loan.', p: { stress: -20, health: -8 }, harm: 'collapse from chronic stress' }, no: { t: 'The second collapse is in a stairwell and involves an ambulance.', p: { stress: -35, health: -24, money: -2 }, harm: 'collapse from chronic stress' } }
      ]
    },
    {
      id: 'quiet', t: 'An Ordinary Half-Year', rep: true, w: 0.25,
      x: G => ["Nothing breaks. The news is loud and your own life is quiet. The seasons turn in {city} as they always have, indifferent to benchmarks.", "A stretch of months with no summons, no notice, no alarm. You catch yourself waiting for one.", "The world changes on the screens and holds still on your street. You have learned not to trust that, and to use it."][G.turn % 3],
      ch: [
        { l: 'Use the calm to get ahead', ok: { t: 'Small repairs, small savings, loose ends tied.', p: { money: 0.5, res: 3 } } },
        { l: 'Use the calm to rest', ok: { t: 'You let yourself be bored. It is a luxury and you know it.', p: { stress: -8, health: 3 } } },
        { l: 'Use the calm to reach out', ok: { t: 'Old friends, new neighbors. You widen the circle while it is easy.', p: { net: 5, bond: 4 } } }
      ]
    }
  ];

  SG.EVENTS = E;
  SG.EVENT = {};
  E.forEach(e => { SG.EVENT[e.id] = e; });
})(window.SG);
