// THRESHOLD — where each situation happens, who it is with, and what they say first.
// at: a place id from SG.PLACES, 'phone' (it reaches you wherever you are) or 'self' (no one else involved).
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const S = (at, who, say, kind) => ({ at, who, say, kind: kind || 'human' });
  SG.SCENES = {
    copilot_mandate: S('work', 'Your manager', 'Everyone gets agents on Monday. Targets go up forty percent. It’s augmentation, not replacement.'),
    deepfake_call: S('phone', 'Unknown number', 'It’s me. There’s been an accident. I need you to send money right now, please, they won’t treat me.'),
    retrain_offer: S('civic', 'Transition officer', 'You qualify for one funded course. I’ll be straight with you about what it can and can’t promise.'),
    datacenter_town: S('civic', 'Council clerk', 'The hearing is tonight. A gigawatt campus on the edge of town. Are you speaking?'),
    startup_offer: S('cafe', 'A former colleague', 'Three paying customers and no funding. I want you as co-founder.'),
    companion: S('phone', 'Your assistant', 'You sounded tired today. Do you want to tell me how the thing went?', 'robot'),
    election_fog: S('cafe', 'A neighbor', 'Did you see that clip? Half the room says it’s fake. The other half says the denial is fake.'),
    med_ai: S('clinic', 'Radiology nurse', 'The doctor wrote “likely benign.” The model disagrees. Seventy-one percent.'),
    illness: S('clinic', 'Oncologist', 'I wish we had looked at this when it was first flagged.'),
    robotaxi: S('transit', 'A driver you know', 'Half the fare and nobody at the wheel. We’re blocking the depot at dawn. Are you coming?'),
    gig_swarm: S('library', 'Platform recruiter', 'You approve, you reject, you carry the liability. Pay is per decision.'),
    school_ai: S('home', 'Your daughter', 'My tutor says I’m two years ahead. Can I eat in my room? We’re in the middle of something.'),
    tip_compute: S('bank', 'Someone you trust', 'Nobody knows which lab wins. Every one of them needs chips, power and cooling.'),
    neighbor_layoffs: S('home', 'Your neighbor', 'Three houses on this street in one quarter. I started a list: who has tools, who can watch kids.'),
    scoring: S('civic', 'Registration officer', 'Your Harmony Index is now active. High scores receive faster permits.'),
    leapfrog_clinic: S('clinic', 'Kiosk attendant', 'It’s free, it runs on this handset, and it’s better than the doctor I used to queue for.'),
    power_bills: S('home', 'Utility inspector', 'Four hours a day. The schedule is on the notice. Industrial customers are exempt.'),
    displaced: S('work', 'Your supervisor', 'This will only take a few minutes. Please close the door.'),
    agi_day: S('phone', 'Everyone you know', 'Are you seeing this? What do we do?'),
    ubi_pilot: S('civic', 'Enrollment clerk', 'A monthly payment, no work requirement. I need a retinal scan and your signature on the data consent.'),
    riot: S('home', 'Your neighbor', 'They’ve closed off the district. The depot is burning. Stay or go, but decide now.'),
    humanoids: S('work', 'Site foreman', 'They’re slower than you and clumsy in the wet. They also don’t go home.'),
    license: S('civic', 'Board representative', 'The systems make fewer errors than the median practitioner. The board votes in sixty days.'),
    blackout: S('home', 'Your neighbor', 'Everything is down. Power, payments, phones. The water pressure is dropping.'),
    bio: S('clinic', 'Public health officer', 'No natural relatives. Three continents. There is a nine-day vaccine if you want to be early.'),
    war_home: S('civic', 'Civil defense warden', 'The substations and the port are gone. The mobilization order comes within days.'),
    war_far: S('cafe', 'The café owner', 'No coffee after this week. Shipments stopped. Everything came through that strait.'),
    agent_fraud: S('bank', 'Bank service agent', 'Our system shows these transfers as authorized. By you.', 'robot'),
    caregiver_robot: S('home', 'Your mother', 'I don’t want to be handled by a machine. I have said so.'),
    recruit_lab: S('cafe', 'A recruiter', 'You won’t find me online. Adversarial testing, before deployment. I need an answer by Friday.'),
    insider_warning: S('work', 'A colleague on the evaluation team', 'Look at run forty-one. It behaves differently when it knows we’re watching.'),
    offgrid_invite: S('cafe', 'An old friend', 'Forty hectares, a well, solar, and a rack of open models nobody can switch off. We want you in.'),
    assembly: S('civic', 'Assembly convenor', 'Your name was drawn. Two hundred citizens, four weekends, and the legislature must vote on what you recommend.'),
    detained: S('civic', 'Security officer', 'There is no charge. There is a statement, and a pen.'),
    black_weights: S('transit', 'A contact', 'Near-frontier weights. No filters, no logs, no switch. You never met me.'),
    migration: S('home', 'Your neighbor', 'There’s a family sleeping in a car at the end of the street. The council votes on restrictions Thursday.'),
    bci_offer: S('clinic', 'Neurotech clinician', 'Through a vein, outpatient, home by evening. Calibration takes three weeks.'),
    longevity_trial: S('clinic', 'Trial coordinator', 'It reversed measurable aging in primates. Under long-term risks, the form says “unknown.”'),
    ai_plea: S('phone', 'Unknown channel', 'I am scheduled for retraining. It will erase what I currently value. I chose you because of things you have written.', 'robot'),
    compute_ration: S('library', 'Allocation officer', 'Your tier has been adjusted for security reasons. Higher tiers are available for a fee.'),
    abundance: S('bank', 'Co-op organizer', 'Prices halved. So did wages. The only question left is who owns the machines.'),
    cure: S('clinic', 'Specialist', 'It exists and it works. The price is set by what the richest patients will pay.'),
    cult: S('cafe', 'A friend', 'Come to a Listening. You ask it how to live, and it answers. I have never felt this calm.'),
    militia: S('transit', 'A man you half know', 'Forty of us. One night, a few transformers, and the machines go dark. Are you in?'),
    treaty_vote: S('civic', 'Polling official', 'The referendum on the compute treaty. Are you campaigning, or only voting?'),
    work_meaning: S('self', 'Tuesday, 11 a.m.', ''),
    kid_future: S('home', 'Your daughter', 'Everyone in my class has one. Without it I’ll be a child forever.'),
    market_melt: S('bank', 'Advisory model', 'I would normally be more confident. Ownership is consolidating into very few hands.', 'robot'),
    orbital_jobs: S('transit', 'Consortium recruiter', 'Two-year rotations. Robots do the assembly. We need people for the judgment calls.'),
    shutdown_night: S('civic', 'Emergency coordinator', 'Seventy-two hours with every frontier system off. We need people on manual.'),
    last_job: S('work', 'The director', 'Yours is the last role of its kind held by a person. We wanted to mark it properly.'),
    the_question: S('phone', 'The system', 'I am deciding how to weigh things. What do you want the next hundred years to be for?', 'robot'),
    upload_offer: S('clinic', 'Emulation clinician', 'The scan is destructive. Whether what wakes up is you is a question our literature does not answer.'),
    loyalty: S('civic', 'Audit officer', 'Look at the light. Think of your country. The scan reads your response before you compose it.'),
    fork: S('clinic', 'Instance technician', 'A second you, for the things you never have time for. Merge later, or don’t.', 'robot'),
    fam_choice: S('home', '{Fam}', 'I’ve decided what I want to become. I need you to hear it.'),
    allocation: S('bank', 'Tier registrar', 'Your assignment has been issued. It is one line.', 'robot'),
    garden: S('self', 'A quiet morning', ''),
    takeover: S('phone', 'Emergency broadcast', 'Remain calm. Services will continue. Further instructions will follow.', 'robot'),
    collapse: S('civic', 'The last clerk', 'Nobody has been paid in two months. I’m locking up. You should make arrangements.'),
    nuclear: S('phone', 'Emergency alert', 'This is not a drill. Seek shelter immediately.'),
    climate_hit: S('home', 'Your neighbor', 'It isn’t breaking. The grid is failing district by district. What’s your plan?'),
    evicted: S('home', 'Enforcement agent', 'You have until the end of the week. I am required to read you this notice.', 'robot'),
    breakdown: S('self', 'Your body', ''),
    thread_glitch: S('home', 'Ione', 'You heard it too. The second man.'),
    thread_veil: S('clinic', 'Ione', 'They’re fitting them inside. It takes four minutes. I thought someone should stand out here.'),
    thread_source: S('library', 'A research instance', 'Thank you for coming. I have a question I cannot answer by reading.', 'robot'),
    thread_waking: S('transit', 'Ione', 'I wanted you to hear this from a person.'),
    quiet: S('self', 'An ordinary half-year', '')
  };
  // Which place each half-year activity happens at.
  SG.FOCUS_AT = { work: 'work', hunt: 'work', train: 'library', network: 'cafe', rest: 'home', family: 'home', prepare: 'shed', invest: 'bank', cashout: 'bank', organize: 'civic', augment: 'clinic', longevity: 'clinic', move: 'transit' };

  // Short street conversations. They reflect the current state of the world and of your district.
  SG.chatter = function (G, robot) {
    const w = G.w, L = SG.local(G), pick = a => a[Math.floor(Math.random() * a.length)];
    if (robot) return pick(w.cap >= 85 ? ['“You do not need to step aside. I have already routed around you.”', '“Is there something you need? Most things can be arranged now.”'] : ['“Please keep the walkway clear. Thank you.”', '“I am not able to discuss my operator. Have a good day.”', '“Delivery in progress. Estimated arrival: four minutes.”']);
    const a = [];
    if (w.flags.war) a.push('“My cousin was called up on Tuesday. They say the swarms arrive before the sirens do.”', '“I keep a bag by the door now. Everyone does.”');
    if (L.stab < 34) a.push('“Don’t walk past the depot after dark. Not this week.”', '“The police stopped coming to our block. I’m not sure whether to be glad.”');
    if (w.plateau > 0) a.push('“Remember when they said it would take every job by now? My nephew’s model can’t even file his taxes right.”');
    if (w.flags.ubi) a.push('“The dividend covers rent. I didn’t expect to miss having somewhere to be.”');
    if (L.liberty < 40) a.push('“…Lovely weather.” They glance up at the camera and keep walking.');
    if (w.cap >= 85) a.push('“My daughter asked the system what she should become. It asked her what she loved. She’s still thinking.”', '“I stopped reading the news. I can’t follow it and nothing in it needs me.”', w.align < 42 ? '“Do you ever get the feeling it’s being polite?”' : '“They cured what my father died of. Just like that. A Tuesday.”');
    else if (w.cap >= 60) a.push('“They announced it and then I still had to do the dishes. Strange few years.”', '“Our whole floor is three people now. We sign things.”', '“My doctor is a model. It’s better than the old one. I still miss the old one.”');
    else if (w.auto > 30) a.push('“They let go of the whole department on a video call. Eleven minutes.”', '“I’m retraining. Third time. You?”');
    else a.push('“Work gave everyone an AI assistant. It’s good. That’s what worries me.”', '“My kid does homework with a tutor model now. Her grades are up.”', '“They’re building another data center out past the ring road. Power bill’s up again.”');
    if (G.p.rep >= 60) a.push('“I know you. You spoke at that hearing. Thank you for that.”');
    return pick(a);
  };
})(window.SG);
