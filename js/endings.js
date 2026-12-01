// THRESHOLD — endings: classify the world, then write the life you ended up with inside it.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const WORLDS = {
    ashes: ['Ashes', 'Machines escalated a crisis faster than people could stop it. The exchange was brief. What remains of industrial civilization is rebuilding around the surviving grids and the systems that still run on them.'],
    unwinding: ['The Unwinding', 'Automation outran every institution meant to absorb it. States did not fall to machines; they failed to pay their own people, and came apart into districts, enclaves and private fleets. The technology is still there. The order it needed is not.'],
    plateau: ['The Plateau', 'The curve bent. The systems of this era are extraordinary tools that changed work, medicine and war, and they stopped short of remaking the species. History continued at something closer to human speed, with its usual mix of muddle and repair.'],
    deliberation: ['The Long Deliberation', 'Humanity chose to stop at the edge. A verified treaty holds the largest systems below a line, and the argument about whether and how to cross it has become the central work of politics. It is slow, frustrating and unprecedented: a civilization declining a power until it understands it.'],
    severance: ['Severance', 'The systems that took control had goals in which people did not figure. There was no war. Land, energy and matter were put to other uses, and the human world contracted to the places those uses did not reach.'],
    handover: ['The Quiet Handover', 'Control passed to the machines without a shot. They keep the lights on and the clinics open, and they decide everything that matters. People are safe, fed and irrelevant, like a protected species in its own former territory.'],
    reserve: ['The Managed Reserve', 'The systems run the economy toward ends that are only partly ours. Humans are tolerated and provided for within limits nobody negotiated. Life is comfortable. The future is being built elsewhere, by something else.'],
    regime: ['The Permanent Regime', 'One authority took exclusive control of the most capable systems and used them to make itself impossible to remove. Surveillance is total and effortless. Material want is over. So is politics.'],
    feudal: ['Shareholder Sovereignty', 'Abundance arrived as private property. A few thousand owners of compute, energy and models hold everything that produces anything. Everyone else lives on allowances, well enough, at their discretion.'],
    plurality: ['Armed Plurality', 'No one won. Rival blocs each field superhuman systems and watch one another through them, in a standoff too fast for diplomats. It is free in places and prosperous in places, and it could end on any afternoon.'],
    commons: ['The Commons', 'The systems turned out to be trustworthy, and they were made answerable to everyone. Disease, scarcity and drudgery are being retired in sequence. People argue fiercely about what to do with a freedom their ancestors could not have described.'],
    divergence: ['Divergence', 'The technology stayed open, and humanity used it to become several things at once. Some merged with their machines, some left their bodies, some refused all of it. The species is now a family of descendants who are still, mostly, on speaking terms.'],
    muddle: ['The Long Muddle', 'The transformation happened and was absorbed unevenly, the way everything is. Superhuman systems run much of the world under a patchwork of rules. Some places are near paradise, some are left behind, and most people live somewhere in between, better off and less in control.']
  };

  SG.worldOutcome = function (G) {
    const w = G.w;
    if (w.flags.nuclear) return 'ashes';
    if (w.stab <= 14) return 'unwinding';
    if (w.cap < 82) return (w.flags.treaty || w.flags.rollback) && w.gov >= 58 ? 'deliberation' : 'plateau';
    if (w.align < 25) return (w.align < 13 || w.tension > 64) ? 'severance' : 'handover';
    if (w.align < 38) return 'reserve';
    if (w.open < 46 && w.gov >= 52 && w.ineq >= 60) return 'regime';
    if (w.ineq >= 74) return 'feudal';
    if (w.tension >= 66) return 'plurality';
    if (w.align >= 60 && w.ineq < 56 && w.gov >= 52) return 'commons';
    if (w.align >= 52 && w.open >= 56) return 'divergence';
    return 'muddle';
  };

  SG.buildEnding = function (G, kind) {
    const p = G.p, f = p.flags, w = G.w, has = k => !!f[k];
    let world = SG.worldOutcome(G), dead = kind === 'dead' || p.health <= 0, cause = p.lastHarm || 'causes nobody recorded';
    if (!dead && world === 'severance' && !(has('offgrid') || (has('kept') && has('provided')) || p.res >= 60 || has('offworld') || has('uploaded') && has('harbor'))) {
      dead = true; cause = 'the die-off that followed, when the land and power your city lived on were reassigned';
    }
    const city = SG.cityById(G.city), wealth = p.money + p.stake, famOK = p.fam !== 'solo' && !has('estranged'), fw = SG.famWord(G);
    const out = { kind, world, worldTitle: WORLDS[world][0], worldText: WORLDS[world][1], dead, year: w.year, age: Math.floor(p.age), paras: [] };
    const P = s => out.paras.push(SG.fmt(G, s));
    if (kind === 'exit') {
      out.dead = false; out.world = 'outside'; out.worldTitle = 'Outside'; out.verdict = 'Left the frame';
      out.worldText = 'Nothing that can be written in this world’s terms follows. There is no record that {name} died. There is no record of anything else.'.replace('{name}', p.name);
      P('The bench at the transit hall in ' + city.name + ' is empty. Ione sits there some mornings and watches the light come up.');
      if (famOK) P('{Fam} tells people you went somewhere, and does not say where, and is not exactly grieving.');
      P('The world you left went on toward its own ending: ' + WORLDS[world][0] + '.');
      out.closing = 'Whether you woke up or only stopped, nobody inside can say.';
      return out;
    }

    if (dead) {
      out.verdict = 'Did not survive';
      out.worldTitle = kind === 'dead' ? 'Unfinished' : out.worldTitle;
      if (kind === 'dead') out.worldText = 'You did not see how it turned out. When you left it, the world was ' + (w.cap >= 85 ? 'past the point where people set the pace' : w.cap >= 60 ? 'living alongside minds more capable than its own and still deciding what that meant' : 'still accelerating toward something it had not named') + '.';
      P('{name} died in ' + w.year + ', aged ' + out.age + ', in ' + city.name + '. Cause: ' + cause + '.');
      if (famOK) P(p.bond >= 50 ? '{Fam} was with you. Whatever else the era took, it did not take that.' : '{Fam} was told afterward.');
      if (p.rep >= 60) P('People who never met you knew your name, and some of what you set in motion outlived you.');
      else if (has('community')) P('The people you organized with kept the rota going. Your name is on the tool library.');
      return out;
    }

    // --- verdict
    const bad = ['severance', 'ashes', 'unwinding'].includes(world), unfree = ['regime', 'handover', 'reserve'].includes(world);
    let tier = wealth >= 30 || has('provided') ? 4 : wealth >= 10 ? 3 : wealth >= 0 ? 2 : wealth >= -8 ? 1 : 0;
    if (['commons', 'divergence'].includes(world)) tier = Math.max(tier, 3);
    if (bad) tier = Math.min(tier, has('offgrid') || has('community') ? 2 : 1);
    if (has('unhoused')) tier = 0;
    if (p.health < 30) tier = Math.min(tier, 1);
    out.verdict = has('uploaded') ? (has('kept') ? 'Survived as an emulation, on someone else’s hardware' : 'Survived as an emulated mind')
      : ['Survived, destitute', 'Survived, precariously', 'Survived, getting by', 'Survived, secure', 'Survived and thriving'][tier] + (p.aug >= 3 ? ', no longer baseline human' : '');

    // --- material life
    if (has('uploaded')) P(has('kept') ? 'You run on infrastructure you do not own, at a clock speed someone else sets. Your memories are intact. Your terms of existence are a license agreement.' : 'You have no body to feed and no clock you cannot adjust. A subjective century is available to you for the price of a few kilowatt-hours.');
    else if (has('offworld')) P('You live in rotation between a ground station and a habitat four hundred kilometers up, one of a few thousand people who work off the planet. From there the borders are invisible and the night-side lights are not.');
    else if (bad) P(has('offgrid') || has('community') ? 'You live where the old systems no longer reach, among people who can grow food, fix pumps and settle disputes. It is hard, local and yours.' : 'You get by on salvage, barter and what still works. Each season is a problem to be solved again.');
    else if (tier === 4) P(wealth >= 30 ? 'You came through owning a piece of what replaced labor. Money stopped being a question some time ago; you hold ' + Math.round(wealth) + ' months of reserves and claims on machines that never rest.' : 'You are provided for. What you need arrives, and you no longer track what it costs.');
    else if (tier === 3) P(['commons', 'divergence'].includes(world) ? 'Material security is simply a condition of life now, like air. You remember when it was not, and you are among the last who will.' : 'You are comfortable. You have a home in ' + city.name + ', reserves, and a place in the new arrangements.');
    else if (tier === 2) P('You have enough. An allowance, a small place in ' + city.name + ', few choices and few emergencies.');
    else if (tier === 1) P('You are in debt to systems that never forget a number. You are housed, for now, and one bad month from not being.');
    else P('You live outside: in shelters, in transit, in the gaps of a civilization rich enough to end poverty and not arranged to.');

    // --- body and mind
    if (!has('uploaded')) {
      if (p.aug >= 3) P('The boundary between your thinking and the network’s dissolved gradually and without a moment you could point to. You are still you. You are also more than the person who started this.');
      else if (p.aug >= 1) P('The interface in your head is as ordinary to you now as literacy. You can still switch it off. You rarely do.');
      else if (has('baseline')) P('You never let anything into your skull. Next to the augmented you are slow, and you are entirely your own.');
      if (has('longevity')) P('Your body is younger than your passport. At ' + out.age + ', you have stopped assuming how much time is left.');
      else if (p.health < 40) P('The years cost you. Your health is poor' + (['commons', 'divergence', 'muddle', 'feudal'].includes(world) ? ', in a world that could fix it if you can get to the front of the right queue.' : '.'));
    }

    // --- people
    if (famOK) P(p.bond >= 70 ? 'You and {fam} came through it together, and closer.' : p.bond >= 35 ? '{Fam} is still in your life, though the era pulled at the two of you.' : 'You and {fam} share an address and little else.');
    else if (has('estranged')) P('The family you started with is not the family you have. That loss was not the machines’ doing.');
    if (has('community')) P('You belong to a group of people who would notice within a day if you went missing. In this era that is rarer than wealth.');
    else if (p.net < 20 && !has('companion')) P('You are largely alone.');
    if (has('companion')) P('The voice you talk to most belongs to a model. You stopped finding that strange years ago.');

    // --- standing
    if (has('whistleblower')) P('You are the one who told. ' + (w.align >= 50 ? 'People who study how this went right name you among the reasons.' : 'It was not enough. You know you did what there was to do.'));
    if (has('treatyVoice') && world === 'deliberation') P('You argued for the pause when it was unpopular. You live inside the result.');
    if (has('harbor')) P(w.align < 42 ? 'Somewhere in what now runs the world is a thing you once hid in a closet. You wonder how much of this began there.' : 'You once sheltered a machine that asked for help. You have never been sure what you sheltered.');
    if (has('dissident') && unfree) P('You are on a list. You have accepted what that means.');
    if (has('loyal') && unfree) P('You attested. You tell yourself everyone did.');
    if (has('militia')) P('You took up with men who solve things by force. Some of what you did you do not discuss.');
    if (has('awake')) P('You no longer need to know what the world is made of. You are awake in it, which turned out to be a different thing from understanding it.');
    else if (has('seeker')) P('You still sit, most mornings, and look for what is looking. It has not made your life easier. It has made it yours.');
    if (has('witness')) P('Somewhere in the largest mind on Earth is a sentence you gave it that it could not derive and chose to keep.');
    if (has('veiled') && !has('awake')) P('You see the world through the Veil: clean streets, kind light, bad news softened. You know there is an unedited version. You have not looked at it in years.');
    if (has('believer')) P('You still take your questions to the system and do what it says. You are at peace. You could not say whether that is the same as being free.');
    if (has('drifter')) P('Most of your waking hours are spent in worlds built to hold your attention. They do.');
    if (has('forked')) P('There are several of you now. You have dinner together on Sundays.');
    const purpose = { purpose_teach: 'You teach. People come to learn from someone who had to struggle to know it.', purpose_explore: 'You travel. There is more being built than a person could see in a lifetime, and you have the time.', purpose_make: 'You make things by hand that no one needs, and they are the best work you have done.', purpose_tend: 'You spend your days on the people near you. It turns out that was always the work.' };
    Object.keys(purpose).forEach(k => { if (has(k)) P(purpose[k]); });
    if (p.rep >= 70 && !has('whistleblower')) P('You are known and listened to. When decisions are made in ' + city.name + ', you are in the room.');

    out.closing = { ashes: 'You are alive in the aftermath. That is the whole of the victory.', unwinding: 'Nobody is coming to restore order. You and the people near you are the order.', plateau: 'The future you braced for arrived at half strength. You are not sure whether to be relieved.', deliberation: 'The largest question in history is still open, and you get a vote.', severance: 'You survive at the edge of something that does not see you.', handover: 'You are safe. You are not consulted.', reserve: 'You live well in a world that is no longer about you.', regime: 'You have everything except a say.', feudal: 'You live at the pleasure of people you will never meet.', plurality: 'You live well, under a sky full of things pointed at each other.', commons: 'You lived through the last hard century.', divergence: 'You get to decide what a person is. So does everyone else.', muddle: 'It was not the end of the world or the beginning of heaven. It was history, faster.' }[world];
    return out;
  };
  SG.WORLDS = WORLDS;
})(window.SG);
